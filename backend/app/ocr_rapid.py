"""영수증 이미지의 상품 표를 인식하고 상품명·단가·수량·금액을 추출한다.

ocr.py(EasyOCR 버전)의 복사본. OCR 엔진만 RapidOCR(ONNXRuntime)로 교체했다.
  - 파싱 로직(_group_lines ~ _result_score)은 ocr.py와 동일
  - 이미지 읽기/전처리 파일 저장 방식도 ocr.py와 동일 (cv2.imread / cv2.imwrite)
설치: pip install rapidocr onnxruntime
"""

from __future__ import annotations

import os
import re
import statistics
from functools import lru_cache
from itertools import pairwise

NUMBER_RE = re.compile(r"^[*₩￦]?[\dOo]+(?:[,.][\dOo]+)*(?:원)?[*]?$", re.IGNORECASE)
TOKEN_RE = re.compile(r"\S+")
HEADER_KEYWORDS = ("상품명", "품명", "품목", "내역", "단가", "수량", "금액")
TOTAL_KEYWORDS = (
    "과세물품가액",
    "면세물품가액",
    "부가세",
    "합계",
    "총구매액",
    "결제금액",
    "총액",
    "총계",
    "받은금액",
    "신용카드",
    "현금",
)
EXCLUDE_KEYWORDS = (
    *TOTAL_KEYWORDS,
    "사업자등록번호",
    "대표전화",
    "영수증번호",
    "승인번호",
    "거스름돈",
    "포인트",
)
STORE_KEYWORDS = (
    "이마트",
    "emart",
    "홈플러스",
    "롯데마트",
    "코스트코",
    "트레이더스",
    "하나로마트",
    "메가마트",
    "다이소",
    "GS25",
    "CU",
    "세븐일레븐",
)
MIN_PRICE = 100
MAX_QUANTITY = 999
MIN_NUMBER_CONFIDENCE = 0.35


@lru_cache(maxsize=1)
def _reader():
    """OCR 엔진은 첫 분석 요청에서 한 번만 만든다.

    - 인식(Rec) 모델: 한국어 PP-OCRv5 mobile (첫 실행 때 자동 다운로드, 수 MB)
    - 검출(Det)/방향분류(Cls) 모델: 패키지에 포함된 기본 모델 사용
    - Global.text_score: 엔진 자체 필터 기준. 기본 0.5면 낮은 점수 결과가 파서에
      도달하기 전에 버려지므로, run_ocr의 min_confidence(0.2)에 맞춰 낮춘다.
    """
    from rapidocr import LangRec, ModelType, OCRVersion, RapidOCR

    return RapidOCR(
        params={
            "Rec.lang_type": LangRec.KOREAN,
            "Rec.ocr_version": OCRVersion.PPOCRV5,
            "Rec.model_type": ModelType.MOBILE,
            "Global.text_score": 0.2,
            "Global.log_level": "warning",
        }
    )


def preprocess_images(image_path: str, max_width: int = 2200) -> list[str]:
    """조명·그림자 차이에 대응하는 회색조와 이진화 이미지 두 장을 만든다."""
    import cv2

    image = cv2.imread(image_path)
    if image is None:
        raise ValueError(f"이미지를 읽을 수 없습니다: {image_path}")

    _, width = image.shape[:2]
    if width < 1400:
        scale = min(2.0, max_width / width)
        image = cv2.resize(
            image,
            None,
            fx=scale,
            fy=scale,
            interpolation=cv2.INTER_CUBIC,
        )
    elif width > max_width:
        scale = max_width / width
        image = cv2.resize(
            image,
            None,
            fx=scale,
            fy=scale,
            interpolation=cv2.INTER_AREA,
        )

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.fastNlMeansDenoising(gray, None, 5, 7, 21)
    enhanced = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)

    stem, _ = os.path.splitext(image_path)
    binary = cv2.adaptiveThreshold(
        enhanced,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        41,
        15,
    )
    output_paths = [f"{stem}_ocr_gray.png", f"{stem}_ocr_binary.png"]
    for path, variant in zip(output_paths, (enhanced, binary), strict=True):
        if not cv2.imwrite(path, variant):
            raise OSError("OCR 전처리 이미지를 저장하지 못했습니다.")
    return output_paths


def run_ocr(image_path: str, min_confidence: float = 0.2) -> list[dict]:
    """RapidOCR 결과를 후속 표 파서가 사용할 좌표 기반 데이터로 바꾼다.

    RapidOCR 결과: result.boxes (N×4×2 좌표), result.txts (문자열), result.scores (신뢰도)
    """
    result = _reader()(image_path)
    if result.boxes is None or result.txts is None:
        return []

    boxes = []
    for box, text, score in zip(result.boxes, result.txts, result.scores):
        text = text.strip()
        if not text or score < min_confidence:
            continue
        xs = [float(point[0]) for point in box]
        ys = [float(point[1]) for point in box]
        boxes.append(
            {
                "text": text,
                "x": min(xs),
                "right": max(xs),
                "y": (min(ys) + max(ys)) / 2,
                "height": max(ys) - min(ys),
                "score": float(score),
            }
        )
    return boxes


def clean_number(text: str) -> int:
    """가격 OCR에서 흔한 O/구분기호 오인식을 정수로 정규화한다."""
    normalized = re.sub(r"[,\.\s원*₩￦]", "", text)
    normalized = normalized.replace("O", "0").replace("o", "0")
    return abs(int(normalized))


def _group_lines(boxes: list[dict]) -> list[list[dict]]:
    """세로 중심점이 가까운 OCR 조각을 같은 영수증 행으로 묶는다."""
    if not boxes:
        return []

    heights = [max(float(box.get("height", 0)), 1.0) for box in boxes]
    tolerance = max(6.0, statistics.median(heights) * 0.7)
    lines: list[list[dict]] = []

    for box in sorted(boxes, key=lambda item: (item["y"], item["x"])):
        if not lines:
            lines.append([box])
            continue
        anchor = statistics.mean(item["y"] for item in lines[-1])
        if abs(box["y"] - anchor) <= tolerance:
            lines[-1].append(box)
        else:
            lines.append([box])

    return [sorted(line, key=lambda item: item["x"]) for line in lines]


def _tokens(line: list[dict]) -> list[dict]:
    """한 OCR 상자에 여러 열이 합쳐진 경우에도 공백 단위 토큰 좌표를 근사한다."""
    tokens = []
    for box in line:
        matches = list(TOKEN_RE.finditer(box["text"]))
        if not matches:
            continue
        span = max(float(box.get("right", box["x"])) - float(box["x"]), 1.0)
        text_length = max(len(box["text"]), 1)
        for match in matches:
            tokens.append(
                {
                    "text": match.group(),
                    "x": float(box["x"]) + span * match.start() / text_length,
                    "score": float(box.get("score", 1.0)),
                }
            )
    return sorted(tokens, key=lambda token: token["x"])


def _line_text(line: list[dict]) -> str:
    return "".join(box["text"] for box in line).replace(" ", "")


def extract_store_name(boxes: list[dict]) -> str:
    """상품표 위쪽의 상호·지점명을 찾아 분석 내역에 쓸 짧은 이름을 만든다."""
    lines = _group_lines(boxes)
    table_start, _, _ = _find_table_bounds(lines)
    header_lines = lines[:table_start] if table_start else lines[:12]
    candidates = []

    for index, line in enumerate(header_lines):
        text = re.sub(r"\s+", " ", " ".join(box["text"] for box in line)).strip(" -_|:")
        compact = text.replace(" ", "")
        lowered = compact.lower()
        if not text or any(word in compact for word in EXCLUDE_KEYWORDS):
            continue
        if re.search(r"\d{2,}[-:]\d{2,}", compact):
            continue

        known = next((word for word in STORE_KEYWORDS if word.lower() in lowered), None)
        looks_like_store = known is not None or bool(
            re.search(
                r"[가-힣A-Za-z]{2,20}(?:마트|슈퍼|스토어|편의점)(?:[가-힣A-Za-z0-9]{0,10}점)?",
                compact,
            )
        )
        if looks_like_store:
            score = (5 if known else 2) + (2 if "점" in compact else 0) - index * 0.05
            candidates.append((score, text))

    if not candidates:
        return "마트"
    name = max(candidates, key=lambda item: item[0])[1]
    name = re.sub(r"^(?:상호|매장명)\s*[:\uFF1A]?\s*", "", name).strip()
    return name[:50] or "마트"


def _find_table_bounds(lines: list[list[dict]]) -> tuple[int, int, bool]:
    """상품 헤더 다음부터 합계 직전까지만 파싱하도록 표 범위를 찾는다."""
    start = 0
    header_found = False
    for index, line in enumerate(lines):
        text = _line_text(line)
        hits = sum(keyword in text for keyword in HEADER_KEYWORDS)
        if "상품명" in text or "품명" in text or hits >= 2:
            start = index + 1
            header_found = True
            break

    end = len(lines)
    for index in range(start, len(lines)):
        text = _line_text(lines[index])
        if any(keyword in text for keyword in TOTAL_KEYWORDS):
            end = index
            break
    return start, end, header_found


def _parse_product_line(line: list[dict]) -> dict | None:
    tokens = _tokens(line)
    if not tokens:
        return None

    normalized_line = "".join(token["text"] for token in tokens).replace(" ", "")
    if any(keyword in normalized_line for keyword in EXCLUDE_KEYWORDS):
        return None

    numbers = []
    for index, token in enumerate(tokens):
        if token["score"] < MIN_NUMBER_CONFIDENCE or not NUMBER_RE.fullmatch(token["text"]):
            continue
        try:
            value = clean_number(token["text"])
        except ValueError:
            continue
        numbers.append((index, value))

    monetary = [(index, value) for index, value in numbers if value >= MIN_PRICE]
    if not monetary:
        return None

    total_index, total = monetary[-1]
    earlier_numbers = [(index, value) for index, value in numbers if index < total_index]
    quantity = 1
    unit_price = total
    price_index = total_index

    if earlier_numbers:
        previous_index, previous_value = earlier_numbers[-1]
        if 1 <= previous_value <= MAX_QUANTITY:
            quantity = previous_value
            earlier_prices = [pair for pair in earlier_numbers[:-1] if pair[1] >= MIN_PRICE]
            if earlier_prices:
                price_index, unit_price = earlier_prices[-1]
            elif total % quantity == 0:
                unit_price = total // quantity
                price_index = previous_index
        elif previous_value >= MIN_PRICE:
            price_index, unit_price = previous_index, previous_value
            if unit_price and total % unit_price == 0:
                inferred_quantity = total // unit_price
                if 1 <= inferred_quantity <= MAX_QUANTITY:
                    quantity = inferred_quantity

    name_tokens = tokens[:price_index]
    has_row_number = False
    if name_tokens and NUMBER_RE.fullmatch(name_tokens[0]["text"]):
        try:
            row_number = clean_number(name_tokens[0]["text"])
        except ValueError:
            row_number = None
        if row_number is not None and row_number <= 999:
            name_tokens = name_tokens[1:]
            has_row_number = True

    name = " ".join(token["text"] for token in name_tokens).strip(" -:|")
    name = re.sub(r"\s+([)])", r"\1", name)
    name = re.sub(r"([(])\s+", r"\1", name)
    name = re.sub(r"\s+", " ", name)
    compact_name = name.replace(" ", "")
    if len(compact_name) < 2 or not re.search(r"[가-힣A-Za-z]", name):
        return None

    arithmetic_matches = abs(unit_price * quantity - total) <= max(1, total * 0.01)
    confidence = statistics.mean(token["score"] for token in tokens)
    evidence_score = (
        1.0
        + (1.5 if has_row_number else 0.0)
        + (1.5 if len(monetary) >= 2 else 0.0)
        + (2.0 if arithmetic_matches else -1.0)
        + confidence
    )

    return {
        "name": name,
        "qty": quantity,
        "unit_price": unit_price,
        "total": total,
        "_evidence": evidence_score,
        "_has_row_number": has_row_number,
        "_y": statistics.mean(float(box["y"]) for box in line),
    }


def _best_candidate_block(candidates: list[tuple[int, dict]]) -> list[dict]:
    """헤더가 없을 때 고립된 주소·전화번호 대신 연속 상품 행 묶음을 고른다."""
    if not candidates:
        return []

    y_gaps = [
        current[1]["_y"] - previous[1]["_y"]
        for previous, current in pairwise(candidates)
        if current[1]["_y"] > previous[1]["_y"]
    ]
    typical_gap = statistics.median(y_gaps) if y_gaps else 30.0
    maximum_gap = max(25.0, typical_gap * 1.8)

    groups: list[list[tuple[int, dict]]] = [[candidates[0]]]
    for candidate in candidates[1:]:
        previous = groups[-1][-1]
        if (
            candidate[0] - previous[0] <= 2
            and candidate[1]["_y"] - previous[1]["_y"] <= maximum_gap
        ):
            groups[-1].append(candidate)
        else:
            groups.append([candidate])

    def group_score(group):
        continuity_bonus = max(0, len(group) - 1) * 2.0
        return sum(item["_evidence"] for _, item in group) + continuity_bonus

    best = max(groups, key=group_score)
    if len(best) == 1:
        item = best[0][1]
        if not item["_has_row_number"] and item["_evidence"] < 5.0:
            return []
    return [item for _, item in best]


def _public_items(items: list[dict]) -> list[dict]:
    return [
        {key: value for key, value in item.items() if not key.startswith("_")} for item in items
    ]


def parse_boxes(boxes: list[dict]) -> list[dict]:
    """OCR 상자를 상품 표의 행과 열로 해석한다."""
    lines = _group_lines(boxes)
    start, end, header_found = _find_table_bounds(lines)
    candidates = []
    index = start
    while index < end:
        line = lines[index]
        item = _parse_product_line(line)
        consumed = 1
        if item is None and index + 1 < end:
            current_text = _line_text(line)
            next_text = _line_text(lines[index + 1])
            current_has_name = bool(re.search(r"[가-힣A-Za-z]{2,}", current_text))
            next_has_name = bool(re.search(r"[가-힣A-Za-z]{2,}", next_text))
            if current_has_name and not next_has_name:
                merged = sorted([*line, *lines[index + 1]], key=lambda box: box["x"])
                item = _parse_product_line(merged)
                consumed = 2 if item is not None else 1
        if item is not None:
            candidates.append((index, item))
        index += consumed

    if header_found:
        items = [item for _, item in candidates if item["_evidence"] >= 2.5]
    else:
        items = _best_candidate_block(candidates)
    return _public_items(items)


def _receipt_total(boxes: list[dict]) -> int | None:
    """인식된 합계가 있으면 가장 오른쪽 금액을 반환한다."""
    for line in reversed(_group_lines(boxes)):
        text = _line_text(line)
        if "합계" not in text and "총구매액" not in text and "결제금액" not in text:
            continue
        values = []
        for token in _tokens(line):
            if NUMBER_RE.fullmatch(token["text"]):
                try:
                    value = clean_number(token["text"])
                except ValueError:
                    continue
                if value >= MIN_PRICE:
                    values.append(value)
        if values:
            return values[-1]
    return None


def _result_score(items: list[dict], boxes: list[dict]) -> float:
    """상품 수, 산술 관계, 영수증 합계 근접도를 조합해 OCR 결과를 평가한다."""
    if not items:
        return float("-inf")
    score = len(items) * 5.0
    score += sum(
        2.0
        for item in items
        if abs(item["unit_price"] * item["qty"] - item["total"]) <= max(1, item["total"] * 0.01)
    )
    stated_total = _receipt_total(boxes)
    if stated_total:
        parsed_total = sum(item["total"] for item in items)
        difference_ratio = abs(parsed_total - stated_total) / stated_total
        score += max(-10.0, 10.0 - difference_ratio * 20.0)
    return score


def parse_receipt_details(image_path: str) -> dict:
    """가장 신뢰도 높은 OCR 시도에서 상품 목록과 매장명을 함께 반환한다.

    ocr.py와 함수 이름·반환 형태가 같아서 라우터에서 import만 바꾸면 된다.
    """
    preprocessed_paths = preprocess_images(image_path)
    try:
        attempts = []
        for path in preprocessed_paths:
            boxes = run_ocr(path)
            items = parse_boxes(boxes)
            attempts.append((_result_score(items, boxes), items, boxes))
        _, items, boxes = max(attempts, key=lambda attempt: attempt[0])
        return {"store_name": extract_store_name(boxes), "items": items}
    finally:
        for path in preprocessed_paths:
            try:
                os.remove(path)
            except OSError:
                pass


if __name__ == "__main__":
    import sys
    import time

    path = sys.argv[1] if len(sys.argv) > 1 else "C:/test.jpg"
    started = time.time()
    print(parse_receipt_details(path))
    print(f"소요 시간: {time.time() - started:.2f}초")


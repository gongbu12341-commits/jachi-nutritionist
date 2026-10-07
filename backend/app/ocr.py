"""영수증 이미지의 상품 표를 인식하고 상품명·단가·수량·금액을 추출한다."""

from __future__ import annotations

import os
import re
import statistics
from functools import lru_cache
from itertools import pairwise

NUMBER_RE = re.compile(r"^[*₩￦]?[\dOo]+(?:[,.][\dOo]+)*(?:원)?[*]?$", re.IGNORECASE)
TOKEN_RE = re.compile(r"\S+")
# 천 단위 쉼표에서 쪼개진 금액 조각: '8,' + '900' 또는 '8' + ',900'
SPLIT_HEAD_RE = re.compile(r"^[*₩￦]?[\dOo]{1,3}[,.]$")
SPLIT_TAIL_RE = re.compile(r"^[\dOo]{3}(?:[,.][\dOo]{3})*(?:원)?[*]?$")
SPLIT_LEAD_RE = re.compile(r"^[*₩￦]?[\dOo]{1,3}$")
SPLIT_REST_RE = re.compile(r"^[,.][\dOo]{3}(?:[,.][\dOo]{3})*(?:원)?[*]?$")
# 행 맨 앞 순번 상자. 숫자 '1'을 'T'·'ㄱ'·'l'·'|'로 읽는 경우가 잦다.
ROW_NUMBER_RE = re.compile(r"^[\dIl|Tㄱ]{1,3}$")
MISREAD_ONE_RE = re.compile(r"^[Il|Tㄱ]$")
# 받침·모음만 홀로 떨어진 조각(ㄱ, ㅣ 등)은 상품명이 될 수 없다.
JAMO_ONLY_RE = re.compile(r"^[ㄱ-ㅎㅏ-ㅣ]+$")
# 상품명 영역을 다시 읽은 결과를 받아들이는 최소 신뢰도
MIN_REREAD_CONFIDENCE = 0.6
# 사전 기반 오타 보정 대상 최소 글자 수. 2글자 단어는 비슷한 단어가 많아 잘못 고치기 쉽다.
SPELL_MIN_SYLLABLES = 3
# 용량 표기 속 숫자 오인식: 'Ikg' → '1kg', '60Og' → '600g', '5OOml' → '500ml'
UNIT_TYPO_RE = re.compile(r"(?<![A-Za-z])([\dIlOo]+)(kg|KG|Kg|mg|ml|mL|ML|g|G|l|L)(?![A-Za-z])")
# 상품명 속 용량·포장 단위: '800g', '1kg', '1L', '1망', '30구', '10개입'
# 한글에 바로 붙여 쓴 '양파1망'도 잡는다. (routers/ocr.py의 식품 사전 검색어에서도 쓴다)
AMOUNT_RE = re.compile(
    r"(?<![\d.])\d+(?:\.\d+)?\s*"
    r"(?:kg|mg|ml|g|l|개입|봉지|구|입|개|봉|팩|병|망|단|모|캔|통|포기|마리|근|판|박스|줄)"
    r"(?![A-Za-z])",
    re.IGNORECASE,
)
# 단위 뒤에 수량 칸 숫자가 붙어 읽힌 이름: '버터 1개1' → ('버터 1개', '1')
GLUED_QUANTITY_RE = re.compile(rf"(.*?(?:{AMOUNT_RE.pattern}))\s*(\d{{1,3}})", re.IGNORECASE)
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
    "총품목",
    "총수량",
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
    """무거운 OCR 모델은 첫 분석 요청에서 한 번만 불러온다."""
    import easyocr

    return easyocr.Reader(["ko", "en"], gpu=False)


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
    """EasyOCR 결과를 후속 표 파서가 사용할 좌표 기반 데이터로 바꾼다."""
    result = _reader().readtext(
        image_path,
        detail=1,
        paragraph=False,
        decoder="beamsearch",
        text_threshold=0.55,
        low_text=0.3,
        link_threshold=0.3,
        width_ths=0.9,
        add_margin=0.05,
        contrast_ths=0.05,
        adjust_contrast=0.7,
    )

    boxes = []
    for box, text, score in result:
        text = text.strip()
        if not text or score < min_confidence:
            continue
        boxes.append(box_from_quad(box, text, score))
    return boxes


def box_from_quad(quad, text: str, score: float) -> dict:
    """OCR 사각형(좌상·우상·우하·좌하)을 파서용 좌표로 바꾼다.

    휘거나 기울어진 영수증에서도 같은 행을 이어 붙일 수 있도록
    상자 왼쪽·오른쪽 변의 세로 중심(left_y/right_y)을 함께 기록한다.
    """
    points = [(float(point[0]), float(point[1])) for point in quad]
    xs = [x for x, _ in points]
    ys = [y for _, y in points]
    return {
        "text": text,
        "x": min(xs),
        "right": max(xs),
        "y": (min(ys) + max(ys)) / 2,
        "left_y": (points[0][1] + points[3][1]) / 2,
        "right_y": (points[1][1] + points[2][1]) / 2,
        "height": max(ys) - min(ys),
        "score": float(score),
    }


def clean_number(text: str) -> int:
    """가격 OCR에서 흔한 O/구분기호 오인식을 정수로 정규화한다."""
    normalized = re.sub(r"[,\.\s원*₩￦]", "", text)
    normalized = normalized.replace("O", "0").replace("o", "0")
    return abs(int(normalized))


def _box_slope(box: dict) -> float | None:
    """충분히 긴 상자에서만 글자 줄의 기울기(dy/dx)를 읽는다. 짧은 숫자 상자는 믿지 않는다."""
    width = float(box["right"]) - float(box["x"])
    if "left_y" not in box or width < max(float(box.get("height", 0)), 1.0) * 1.5:
        return None
    # 완전히 수평인 사각형은 기울기를 모르는 엔진(EasyOCR 등)의 축 정렬 상자다.
    if box["left_y"] == box["right_y"]:
        return None
    return (float(box["right_y"]) - float(box["left_y"])) / width


def _neighbor_slope(boxes: list[dict], median_height: float) -> float:
    """상자 자체에 기울기가 없을 때, 오른쪽 이웃과의 높이 차로 영수증 기울기를 추정한다.

    같은 행의 이웃은 위아래 행보다 높이 차가 작으므로, 상자마다 가장 가까운 높이의
    오른쪽 이웃을 골라 그 기울기들의 중앙값을 쓴다.
    """
    slopes = []
    for box in boxes:
        center = (float(box["x"]) + float(box["right"])) / 2
        best = None
        for other in boxes:
            if other is box or float(other["x"]) < float(box["right"]) - median_height:
                continue
            dy = float(other["y"]) - float(box["y"])
            if abs(dy) < median_height and (best is None or abs(dy) < abs(best[0])):
                best = (dy, (float(other["x"]) + float(other["right"])) / 2 - center)
        if best is not None and best[1] > 0:
            slopes.append(best[0] / best[1])
    return statistics.median(slopes) if slopes else 0.0


def _group_lines(boxes: list[dict]) -> list[list[dict]]:
    """왼쪽에서 오른쪽으로 글자 줄의 기울기를 따라가며 OCR 조각을 같은 행으로 묶는다.

    사진 속 영수증은 기울거나 종이가 휘어 있어 오른쪽 금액 열이 몇 픽셀씩 위아래로
    밀린다. 세로 중심값만 비교하면 이웃 행과 섞이므로, 행의 마지막 상자에서
    기울기를 연장한 예상 위치와 새 상자의 왼쪽 변 높이를 비교한다.
    """
    if not boxes:
        return []

    median_height = statistics.median(max(float(box.get("height", 0)), 1.0) for box in boxes)
    tolerance = max(6.0, median_height * 0.5)
    slopes = [slope for slope in map(_box_slope, boxes) if slope is not None]
    if len(slopes) >= 3:
        global_slope = statistics.median(slopes)
    else:
        global_slope = _neighbor_slope(boxes, median_height)

    def edge_y(box, side):
        if _box_slope(box) is not None:
            return float(box[f"{side}_y"])
        half_width = (float(box["right"]) - float(box["x"])) / 2
        return float(box["y"]) + global_slope * (half_width if side == "right" else -half_width)

    def left_y(box):
        return edge_y(box, "left")

    def right_y(box):
        return edge_y(box, "right")

    def line_slope(line):
        for box in reversed(line):
            slope = _box_slope(box)
            if slope is not None:
                return slope
        return global_slope

    lines: list[list[dict]] = []
    for box in sorted(boxes, key=lambda item: (item["x"], item["y"])):
        best = None
        for line in lines:
            last = line[-1]
            # 앞 상자와 가로로 크게 겹치면 위아래의 다른 행이다.
            if float(box["x"]) < float(last["right"]) - median_height:
                continue
            gap = float(box["x"]) - float(last["right"])
            predicted = right_y(last) + line_slope(line) * gap
            distance = abs(left_y(box) - predicted)
            if distance <= tolerance and (best is None or distance < best[0]):
                best = (distance, line)
        if best is None:
            lines.append([box])
        else:
            best[1].append(box)

    def line_order(line):
        # 기울기만큼 보정한 세로 위치로 위에서 아래 순서를 정한다.
        return statistics.mean(
            float(box["y"]) - global_slope * (float(box["x"]) + float(box["right"])) / 2
            for box in line
        )

    return [sorted(line, key=lambda item: item["x"]) for line in sorted(lines, key=line_order)]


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
    return _merge_split_numbers(sorted(tokens, key=lambda token: token["x"]))


def _merge_split_numbers(tokens: list[dict]) -> list[dict]:
    """쉼표 앞뒤로 쪼개진 금액 조각('8,' + '900', '8' + ',900')을 하나로 붙인다.

    OCR이 천 단위 쉼표에서 상자를 나누면 뒷조각(900)만 금액으로 잡혀
    8,900원이 900원으로 저장된다. 구분 기호가 이음매에 있을 때만 합쳐서
    수량 '1' 옆의 단가 '900' 같은 별개의 숫자는 그대로 둔다.
    """
    merged: list[dict] = []
    for token in tokens:
        previous = merged[-1] if merged else None
        if previous is not None and (
            (SPLIT_HEAD_RE.fullmatch(previous["text"]) and SPLIT_TAIL_RE.fullmatch(token["text"]))
            or (
                SPLIT_LEAD_RE.fullmatch(previous["text"]) and SPLIT_REST_RE.fullmatch(token["text"])
            )
        ):
            merged[-1] = {
                **previous,
                "text": previous["text"] + token["text"],
                "score": min(previous["score"], token["score"]),
            }
            continue
        merged.append(token)
    return merged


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


def _fix_unit_typo(match: re.Match) -> str:
    """용량 숫자 자리에 섞인 I/l/O를 1/0으로 되돌린다. 숫자가 안 되면 원문 유지."""
    amount = match.group(1).translate(str.maketrans("IlOo", "1100"))
    if not amount.isdigit() or amount.startswith("0"):
        return match.group(0)
    return amount + match.group(2)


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
    elif len(name_tokens) > 1 and MISREAD_ONE_RE.fullmatch(name_tokens[0]["text"]):
        # 순번 '1'을 'T'·'ㄱ'으로 잘못 읽은 경우
        name_tokens = name_tokens[1:]
        has_row_number = True

    # ';' 같은 잡티나 홀로 떨어진 자모('ㄱ' ← 수량 1 오인식)는 버리고,
    # '상품명 | 수량 | 단가 | 금액' 배치에서 상품명 끝에 붙은 수량 숫자(삼겹살 600g 1)를 뗀다.
    name_tokens = [
        token
        for token in name_tokens
        if re.search(r"\w", token["text"]) and not JAMO_ONLY_RE.fullmatch(token["text"])
    ]
    if len(name_tokens) >= 2 and NUMBER_RE.fullmatch(name_tokens[-1]["text"]):
        try:
            trailing_number = clean_number(name_tokens[-1]["text"])
        except ValueError:
            trailing_number = None
        if trailing_number == quantity:
            name_tokens = name_tokens[:-1]

    name = " ".join(token["text"] for token in name_tokens).strip(" -:|")
    name = UNIT_TYPO_RE.sub(_fix_unit_typo, name)
    glued = GLUED_QUANTITY_RE.fullmatch(name)
    if glued and int(glued.group(2)) == quantity:
        name = glued.group(1)
    name = correct_food_name(name)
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


@lru_cache(maxsize=1)
def _food_vocabulary() -> dict[int, frozenset[str]]:
    """식품 사전(ingredients_data.json)과 분류 키워드에서 식재료 단어를 글자 수별로 모은다."""
    import json

    from .food_categories import _CATEGORY_KEYWORDS

    words = {word.strip() for _, keywords in _CATEGORY_KEYWORDS for word in keywords}
    data_path = os.path.join(os.path.dirname(__file__), "ingredients_data.json")
    try:
        with open(data_path, encoding="utf-8") as file:
            entries = json.load(file)
    except (OSError, ValueError):
        entries = []
    for entry in entries:
        words.update(re.findall(r"[가-힣]+", str(entry.get("name", ""))))

    by_length: dict[int, set[str]] = {}
    for word in words:
        if len(word) >= SPELL_MIN_SYLLABLES and re.fullmatch(r"[가-힣]+", word):
            by_length.setdefault(len(word), set()).add(word)
    return {length: frozenset(group) for length, group in by_length.items()}


def _jamo(syllable: str) -> tuple[int, int, int]:
    """한글 음절을 (초성, 중성, 종성) 번호로 나눈다."""
    code = ord(syllable) - 0xAC00
    return code // 588, (code % 588) // 28, code % 28


def _jamo_distance(left: str, right: str, limit: int) -> int:
    """같은 글자 수의 두 한글 단어에서 서로 다른 자모 개수(limit를 넘으면 바로 중단)."""
    distance = 0
    for a, b in zip(left, right, strict=True):
        if a != b:
            distance += sum(x != y for x, y in zip(_jamo(a), _jamo(b), strict=True))
            if distance > limit:
                break
    return distance


def correct_food_name(name: str) -> str:
    """OCR이 자모 하나를 잘못 읽은 식재료 단어를 사전 단어로 고친다. ('고줏가루' → '고춧가루')

    엉뚱하게 고치지 않도록 3글자 이상 단어만, 사전에 없는 단어만,
    자모 딱 하나 차이 나는 후보가 하나뿐일 때만 바꾼다.
    """
    vocabulary = _food_vocabulary()

    def fix(match: re.Match) -> str:
        word = match.group(0)
        candidates = vocabulary.get(len(word), frozenset())
        if word in candidates:
            return word
        close = [candidate for candidate in candidates if _jamo_distance(word, candidate, 1) == 1]
        return close[0] if len(close) == 1 else word

    return re.sub(rf"[가-힣]{{{SPELL_MIN_SYLLABLES},}}", fix, name)


def _public_items(items: list[dict]) -> list[dict]:
    return [
        {key: value for key, value in item.items() if not key.startswith("_")} for item in items
    ]


def _is_row_number_box(box: dict) -> bool:
    """행 맨 앞의 좁은 순번 상자인지 본다. '1'을 'T'·'ㄱ'·'l'로 읽은 경우도 포함한다."""
    width = float(box["right"]) - float(box["x"])
    height = max(float(box.get("height", 0)), 1.0)
    return width <= height * 1.5 and bool(ROW_NUMBER_RE.fullmatch(box["text"].strip()))


def _reread_name(line: list[dict], recognize) -> list[dict]:
    """상품 행의 상품명 영역(순번 오른쪽 ~ 첫 숫자 열 왼쪽)만 잘라 다시 인식한다.

    전체 사진에서 한 번에 읽으면 글자 영역을 놓치거나('감자 1kg' 누락)
    엉뚱하게 읽는('매일우유' → '양농해') 경우가 있는데, 한 행만 잘라 읽으면
    훨씬 정확하다. 다시 읽은 결과가 기존보다 확신도가 높을 때만 바꿔 넣는다.
    recognize(x0, y0, x1, y1) → (텍스트, 신뢰도) 또는 None
    """
    boxes = sorted(line, key=lambda box: box["x"])
    start = 1 if len(boxes) > 1 and _is_row_number_box(boxes[0]) else 0
    number_start = next(
        (
            index
            for index in range(start, len(boxes))
            # 수량 '1'을 'ㄱ'·'T'로 읽은 좁은 상자도 숫자 열의 시작으로 본다.
            if NUMBER_RE.fullmatch(boxes[index]["text"].strip()) or _is_row_number_box(boxes[index])
        ),
        None,
    )
    # 순번도 상품명도 없으면 상품명 영역의 왼쪽 끝을 알 수 없다.
    if number_start is None or (start == 0 and number_start == 0):
        return line

    height = statistics.median(max(float(box.get("height", 0)), 1.0) for box in boxes)
    pad = height * 0.15
    x0 = float(boxes[start - 1]["right"]) + pad if start else float(boxes[0]["x"]) - pad
    x1 = float(boxes[number_start]["x"]) - pad
    if x1 - x0 < height:
        return line

    region = boxes[max(start - 1, 0) : number_start + 1]
    top = min(float(box["y"]) - float(box.get("height", 0)) / 2 for box in region) - pad
    bottom = max(float(box["y"]) + float(box.get("height", 0)) / 2 for box in region) + pad
    result = recognize(x0, top, x1, bottom)
    if not result:
        return line

    text, score = result[0].strip(), float(result[1])
    name_boxes = boxes[start:number_start]
    old_score = (
        statistics.mean(float(box.get("score", 1.0)) for box in name_boxes) if name_boxes else 0.0
    )
    has_name = re.search(r"[가-힣A-Za-z]{2,}", text)
    if not has_name or score < max(MIN_REREAD_CONFIDENCE, old_score):
        return line

    reread_box = {
        "text": text,
        "x": x0,
        "right": x1,
        "y": (top + bottom) / 2,
        "height": bottom - top - pad * 2,
        "score": score,
    }
    return [*boxes[:start], reread_box, *boxes[number_start:]]


def parse_boxes(boxes: list[dict], recognize=None) -> list[dict]:
    """OCR 상자를 상품 표의 행과 열로 해석한다.

    recognize를 넘기면 상품 행마다 상품명 영역을 잘라 다시 읽어 정확도를 높인다.
    """
    lines = _group_lines(boxes)
    start, end, header_found = _find_table_bounds(lines)
    if recognize is not None:
        lines = [
            _reread_name(line, recognize) if start <= index < end else line
            for index, line in enumerate(lines)
        ]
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
    """가장 신뢰도 높은 OCR 시도에서 상품 목록과 매장명을 함께 반환한다."""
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

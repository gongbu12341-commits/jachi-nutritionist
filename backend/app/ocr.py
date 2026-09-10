import re
import cv2
import easyocr

# pip install easyocr opencv-python

reader = easyocr.Reader(['ko', 'en'], gpu=False)

NUM_PATTERN = re.compile(r'^-?[\d,Oo]+원?$')  # 숫자 + O/o(0 오인식) + 콤마 + '원'
EXCLUDE_KEYWORDS = [
    "합계", "소계", "부가세", "받은금액", "받을금액", "신용카드", "현금",
    "거스름돈", "총구매액", "결제금액", "과세물품가액", "카드", "승인번호",
    "확인번호", "할인금액", "판매금액", "주문총액", "공급대가", "공급가액"
]
MIN_PRICE = 100    # 이보다 작은 금액은 상품가로 보지 않고 제외
MIN_NAME_LEN = 2   # 이보다 짧은 이름(합계/부가세 등 깨진 텍스트)은 제외
MIN_NUMBER_CONFIDENCE = 0.4  # 숫자는 이 신뢰도 이상만 인정 (이름은 필터링 안 함)


def preprocess_image(image_path: str, scale: float = 2.0) -> str:
    img = cv2.imread(image_path)
    if img is None:
        # 경로가 잘못됐거나 이미지가 아닐 때: cvtColor에서 불명확하게 죽는 것을 방지
        raise ValueError(f"이미지를 읽을 수 없습니다: {image_path}")
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    out_path = image_path.rsplit(".", 1)[0] + "_pre.jpg"
    cv2.imwrite(out_path, thresh)
    return out_path


def run_ocr(image_path: str, min_confidence: float = 0.0) -> list[dict]:
    result = reader.readtext(image_path) 

    boxes = []
    for box, text, score in result:
        if score < min_confidence:
            continue
        y_center = (box[0][1] + box[2][1]) / 2
        height = box[2][1] - box[0][1]
        x_left = box[0][0]
        boxes.append({
            "text": text.strip(),
            "x": x_left,
            "y": y_center,
            "height": height,
            "score": score,
        })

    return boxes


def clean_number(text: str) -> int:
    text = text.replace(",", "").replace("원", "")
    text = text.replace("O", "0").replace("o", "0")
    return abs(int(text))


def parse_boxes(boxes: list[dict]) -> list[dict]:
    boxes = sorted(boxes, key=lambda b: b["y"])

    if not boxes:
        return []

    avg_height = sum(b["height"] for b in boxes) / len(boxes)
    y_threshold = max(4, avg_height * 0.5)

    lines, current_line = [], []
    line_anchor_y = None

    for b in boxes:
        if line_anchor_y is None or abs(b["y"] - line_anchor_y) <= y_threshold:
            current_line.append(b)
            if line_anchor_y is None:
                line_anchor_y = b["y"]
        else:
            lines.append(current_line)
            current_line = [b]
            line_anchor_y = b["y"]

    if current_line:
        lines.append(current_line)

    items = []
    for line in lines:
        line.sort(key=lambda b: b["x"])

        name_parts = [b["text"] for b in line if not NUM_PATTERN.match(b["text"])]
        nums = [
            clean_number(b["text"])
            for b in line
            if NUM_PATTERN.match(b["text"]) and b["score"] >= MIN_NUMBER_CONFIDENCE
        ]

        if not name_parts or len(nums) < 1:
            continue

        name = " ".join(name_parts).strip()
        name_normalized = name.replace(" ", "")

        if any(kw in name_normalized for kw in EXCLUDE_KEYWORDS):
            continue
        if len(name_normalized) < MIN_NAME_LEN:
            continue

        if len(nums) >= 2:
            qty, total = nums[-2], nums[-1]
        else:
            qty, total = 1, nums[-1]

        if total < MIN_PRICE:
            continue

        unit_price = total // qty if qty != 0 else total

        items.append({
            "name": name,
            "qty": qty,
            "unit_price": unit_price,
            "total": total
        })

    return items


def parse_receipt(image_path: str, scale: float = 2.0) -> list[dict]:
    pre_path = preprocess_image(image_path, scale=scale)
    boxes = run_ocr(pre_path)
    return parse_boxes(boxes)

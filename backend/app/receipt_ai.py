"""Gemini 이미지 인식으로 영수증 품목을 구조화한다.

EasyOCR(app/ocr.py)는 글자 좌표만 주기 때문에 '껏잎'처럼 틀린 글자나
'양파 3,000x1 1.5kg망'처럼 가격이 섞인 이름을 걸러내기 어렵다.
여기서는 영수증 사진을 Gemini에게 보내 정리된 재료명·수량·금액·분류를 JSON으로 받는다.
GEMINI_API_KEY가 설정된 경우에만 사용한다. (연결 설정은 gemini.py)
"""

from __future__ import annotations

import json

from . import gemini

FOOD_CATEGORIES = ["vegetable", "fruit", "meat", "seafood", "dairy", "grain", "drink", "other"]
SUPPORTED_MEDIA_TYPES = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
# 영수증 글자를 읽기에는 긴 변 2000px이면 충분하고, 큰 사진은 전송·처리 시간만 늘린다.
MAX_IMAGE_SIDE = 2000
MAX_IMAGE_BYTES = 3_500_000

RECEIPT_SCHEMA = {
    "type": "object",
    "properties": {
        "store_name": {"type": "string"},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "quantity": {"type": "integer"},
                    "unit_price": {"type": "integer"},
                    "total_price": {"type": "integer"},
                    "category": {"type": "string", "enum": FOOD_CATEGORIES},
                },
                "required": ["name", "quantity", "unit_price", "total_price", "category"],
            },
        },
    },
    "required": ["store_name", "items"],
}

PROMPT = """한국 마트 영수증 사진입니다. 구매한 상품 목록을 추출해 주세요.

- name: 식재료함에 보여줄 짧은 일반 이름. 브랜드·용량·중량·포장 단위·가격 표기는 빼고,
  OCR처럼 글자가 뭉개졌으면 문맥상 올바른 이름으로 고쳐 주세요.
  예) "양파 3,000x1 1.5kg망" → "양파", "껏잎" → "깻잎", "CJ 햇반 210g" → "햇반",
      "돼지 앞다리 불고기용" → "돼지고기 앞다리"
- quantity / unit_price / total_price: 영수증에 적힌 수량, 단가(원), 행 금액(원).
  할인이 붙은 행은 할인 후 금액을 total_price로 써 주세요.
- category: vegetable(채소·버섯·나물), fruit, meat(육류·햄·소시지), seafood,
  dairy(유제품·달걀), grain(쌀·면·빵·떡), drink(음료·주류),
  other(양념·소스·과자·가공식품·비식품).
- 합계, 과세/면세 물품가액, 부가세, 할인 합계, 포인트, 결제 수단 줄은 상품이 아니므로 제외하세요.
- store_name: 상호와 지점명. 알 수 없으면 "마트".
"""


def _prepare_image(contents: bytes, media_type: str | None) -> tuple[bytes, str]:
    """지원하지 않는 형식이거나 너무 큰 사진은 JPEG로 줄여서 보낸다."""
    media_type = (media_type or "").lower()
    if media_type in SUPPORTED_MEDIA_TYPES and len(contents) <= MAX_IMAGE_BYTES:
        return contents, media_type

    import cv2
    import numpy as np

    image = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("이미지를 읽을 수 없습니다. JPG 또는 PNG로 올려 주세요.")
    height, width = image.shape[:2]
    scale = min(1.0, MAX_IMAGE_SIDE / max(height, width))
    if scale < 1.0:
        image = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    ok, encoded = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not ok:
        raise ValueError("이미지를 변환하지 못했습니다.")
    return encoded.tobytes(), "image/jpeg"


def parse_receipt_details(contents: bytes, media_type: str | None) -> dict:
    """app.ocr.parse_receipt_details와 같은 모양({store_name, items})을 반환한다.

    items: [{name, qty, unit_price, total, category}, ...]
    """
    from google.genai import types

    image, media_type = _prepare_image(contents, media_type)
    response = gemini.client().models.generate_content(
        model=gemini.MODEL,
        contents=[types.Part.from_bytes(data=image, mime_type=media_type), PROMPT],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_json_schema=RECEIPT_SCHEMA,
            max_output_tokens=16000,
        ),
    )

    candidate = response.candidates[0] if response.candidates else None
    if candidate is None or (response.prompt_feedback and response.prompt_feedback.block_reason):
        raise ValueError("영수증을 분석하지 못했습니다. 다른 사진으로 다시 시도해 주세요.")
    if candidate.finish_reason == types.FinishReason.MAX_TOKENS:
        raise ValueError("영수증 품목이 너무 많아 분석이 중간에 끊겼습니다.")
    try:
        data = json.loads(response.text or "")
    except json.JSONDecodeError as e:
        raise ValueError("영수증을 분석하지 못했습니다. 다른 사진으로 다시 시도해 주세요.") from e

    items = []
    for item in data["items"]:
        name = item["name"].strip()
        total = max(int(item["total_price"]), 0)
        if not name or total <= 0:
            continue
        quantity = max(int(item["quantity"]), 1)
        items.append(
            {
                "name": name,
                "qty": quantity,
                "unit_price": max(int(item["unit_price"]), 0) or total // quantity,
                "total": total,
                "category": item["category"],
            }
        )
    return {"store_name": data["store_name"].strip()[:50] or "마트", "items": items}

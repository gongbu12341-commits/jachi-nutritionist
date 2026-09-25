"""Claude 이미지 인식으로 영수증 품목을 구조화한다.

EasyOCR(app/ocr.py)는 글자 좌표만 주기 때문에 '껏잎'처럼 틀린 글자나
'양파 3,000x1 1.5kg망'처럼 가격이 섞인 이름을 걸러내기 어렵다.
여기서는 영수증 사진을 Claude에게 보내 정리된 재료명·수량·금액·분류를 JSON으로 받는다.
ANTHROPIC_API_KEY가 설정된 경우에만 사용한다.
"""

from __future__ import annotations

import base64
import json
import os
from functools import lru_cache

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-opus-5")
FOOD_CATEGORIES = ["vegetable", "fruit", "meat", "seafood", "dairy", "grain", "drink", "other"]
SUPPORTED_MEDIA_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
# Claude 이미지 입력은 긴 변 1568px 정도면 충분하고, 큰 사진은 전송·처리 시간만 늘린다.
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
                "additionalProperties": False,
            },
        },
    },
    "required": ["store_name", "items"],
    "additionalProperties": False,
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


@lru_cache(maxsize=1)
def _client():
    import anthropic

    return anthropic.Anthropic(timeout=90.0)


def is_enabled() -> bool:
    return bool(os.getenv("ANTHROPIC_API_KEY"))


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
    image, media_type = _prepare_image(contents, media_type)
    response = _client().beta.messages.create(
        model=MODEL,
        max_tokens=16000,
        # Claude가 요청을 거절하면 서버에서 대체 모델로 다시 시도한다.
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        # 단순 추출 작업이라 낮은 effort로 응답 속도를 우선한다.
        output_config={
            "effort": "low",
            "format": {"type": "json_schema", "schema": RECEIPT_SCHEMA},
        },
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": media_type,
                            "data": base64.standard_b64encode(image).decode("ascii"),
                        },
                    },
                    {"type": "text", "text": PROMPT},
                ],
            }
        ],
    )

    if response.stop_reason == "refusal":
        raise ValueError("영수증을 분석하지 못했습니다. 다른 사진으로 다시 시도해 주세요.")
    if response.stop_reason == "max_tokens":
        raise ValueError("영수증 품목이 너무 많아 분석이 중간에 끊겼습니다.")

    text = next(block.text for block in response.content if block.type == "text")
    data = json.loads(text)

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

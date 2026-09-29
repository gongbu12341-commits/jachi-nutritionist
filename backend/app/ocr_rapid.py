"""영수증 이미지의 상품 표를 인식하고 상품명·단가·수량·금액을 추출한다.

ocr.py(EasyOCR 버전)와 같은 파서를 쓰고, OCR 엔진만 RapidOCR(ONNXRuntime)로 교체했다.
  - 전처리·표 파싱 로직은 ocr.py의 함수를 그대로 가져다 쓴다(한 곳만 고치면 둘 다 반영)
  - RapidOCR은 한국어 인식이 더 정확하고 EasyOCR보다 빠르다
설치: pip install rapidocr onnxruntime
"""

from __future__ import annotations

import os
from functools import lru_cache

from .ocr import (
    _result_score,
    box_from_quad,
    extract_store_name,
    parse_boxes,
    preprocess_images,
)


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


def run_ocr(image_path: str, min_confidence: float = 0.2) -> list[dict]:
    """RapidOCR 결과를 후속 표 파서가 사용할 좌표 기반 데이터로 바꾼다.

    RapidOCR 결과: result.boxes (N x 4 x 2 좌표), result.txts (문자열), result.scores (신뢰도)
    """
    # RapidOCR은 호출 인자(use_det 등)를 엔진에 그대로 남기므로, 영역 재인식(use_det=False)
    # 뒤에도 전체 검출이 돌도록 매번 명시한다.
    result = _reader()(image_path, use_det=True, use_cls=True, use_rec=True)
    if result.boxes is None or result.txts is None:
        return []

    boxes = []
    for box, text, score in zip(result.boxes, result.txts, result.scores, strict=True):
        text = text.strip()
        if not text or score < min_confidence:
            continue
        boxes.append(box_from_quad(box, text, score))
    return boxes


def _region_recognizer(image_path: str):
    """전처리 이미지에서 지정한 영역만 잘라 인식(검출 단계 없이)하는 함수를 만든다."""
    import cv2

    image = cv2.imread(image_path)
    if image is None:
        return None
    height, width = image.shape[:2]

    def recognize(x0: float, y0: float, x1: float, y1: float):
        left, right = max(int(x0), 0), min(int(x1), width)
        top, bottom = max(int(y0), 0), min(int(y1), height)
        if right - left < 4 or bottom - top < 4:
            return None
        result = _reader()(
            image[top:bottom, left:right], use_det=False, use_cls=False, use_rec=True
        )
        if not result.txts:
            return None
        return result.txts[0], float(result.scores[0])

    return recognize


def parse_receipt_details(image_path: str) -> dict:
    """가장 신뢰도 높은 OCR 시도에서 상품 목록과 매장명을 함께 반환한다.

    ocr.py와 함수 이름·반환 형태가 같아서 라우터에서 import만 바꾸면 된다.
    상품명은 행마다 잘라서 한 번 더 읽어 전체 사진 인식의 누락·오인식을 보정한다.
    """
    preprocessed_paths = preprocess_images(image_path)
    try:
        attempts = []
        for path in preprocessed_paths:
            boxes = run_ocr(path)
            items = parse_boxes(boxes, recognize=_region_recognizer(path))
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

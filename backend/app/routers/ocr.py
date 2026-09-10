# =========================================================
# OCR(영수증 분석) API
#   POST /ocr/analyze : 영수증 이미지 업로드 → 재료/가격 추출
#                       → Food_dictionary와 이름 매칭(영양소 부여)
#                       → OCR_record 1건 생성 → { ocr_id, items } 반환
#
#   [주의] 실제 OCR은 easyocr / opencv 가 필요하다(무거운 의존성).
#          미설치 환경에서도 나머지 API(auth/inventory)는 떠야 하므로,
#          ocr 모듈은 이 파일 import 시점이 아니라 "요청이 들어올 때" 지연 import 한다.
# =========================================================
import os
import tempfile

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File

from ..database import get_conn
from ..deps import get_current_user
from ..schemas import OcrAnalyzeResponse

router = APIRouter(prefix="/ocr", tags=["ocr"])


def _match_food(cur, raw_name: str):
    """영수증에서 뽑은 재료명을 Food_dictionary와 매칭한다.

    사전(ingredients_data.json)은 "양파, 생것", "닭가슴살 패티"처럼 콤마로
    상세 구분된 이름이 많아서, 단순 포함검색으로는 엉뚱한 것이 잡힌다.
    (예: '양파' → '양파즙', '닭가슴살' → '닭가슴살 패티')
    그래서 아래 우선순위로 가장 적절한 항목을 고른다.

      1) 정확히 일치            : food_name = '양파'
      2) 대표명이 일치          : food_name = '양파, ...'  (콤마 앞부분이 키워드)
      3) 대표명이 키워드로 시작 : food_name LIKE '양파%'   (짧은 것 우선)
      4) 어디든 포함            : food_name LIKE '%양파%'  (짧은 것 우선)

    - 같은 순위 안에서는 이름이 짧을수록(=일반적인 재료일수록) 우선.
    - 매칭 실패 시 None.
    반환: dict(food_id, food_name, calories, protein, fat, carbs) 또는 None
    """
    keyword = (raw_name or "").strip()
    if not keyword:
        return None

    # 영수증 표기 → 식품사전 표기 동의어 보정
    # (사전은 '달걀'만 있는데 영수증엔 '계란'이 흔한 것처럼, 표기가 다른 경우)
    ALIASES = {
        "계란": "달걀",
        "계란말이": "달걀",
        "삼겹살": "돼지고기, 삼겹살",
        "대파": "파, 대파",
        "쪽파": "파, 쪽파",
        "청양고추": "고추, 청양고추",
        "느타리": "느타리버섯",
        "새송이": "큰느타리버섯",
        "팽이": "팽이버섯",
        "표고": "표고버섯",
    }
    keyword = ALIASES.get(keyword, keyword)

    cur.execute(
        """
        SELECT food_id, food_name, calories, protein, fat, carbs
        FROM Food_dictionary
        WHERE food_name = %s
           OR food_name LIKE %s      -- '양파, ...' (대표명 일치)
           OR food_name LIKE %s      -- '양파 ...' / '양파%'
           OR food_name LIKE %s      -- '%양파%'
        ORDER BY
          CASE
            WHEN food_name = %s              THEN 0
            WHEN food_name LIKE %s           THEN 1   -- '양파,%'
            WHEN food_name LIKE %s           THEN 2   -- '양파%'
            ELSE 3
          END ASC,
          CHAR_LENGTH(food_name) ASC
        LIMIT 1
        """,
        (
            keyword,
            f"{keyword},%",
            f"{keyword}%",
            f"%{keyword}%",
            keyword,
            f"{keyword},%",
            f"{keyword}%",
        ),
    )
    return cur.fetchone()


@router.post(
    "/analyze",
    response_model=OcrAnalyzeResponse,
    description=(
        "영수증 이미지를 업로드하면 재료명/수량/가격을 추출하고 "
        "Food_dictionary와 매칭해 영양소를 붙여 돌려줍니다. "
        "이때 OCR_record 1건이 생성되며, 그 ocr_id를 저장(/inventory/add) 시 함께 보냅니다."
    ),
)
async def analyze_receipt(
    file: UploadFile = File(..., description="영수증 사진 (image/*)"),
    user_id: int = Depends(get_current_user),
):
    # 1) OCR 엔진 지연 로드 (미설치면 503으로 명확히 안내)
    try:
        from .. import ocr as receipt_ocr  # app/ocr.py (영수증 파서 엔진)
    except Exception as e:  # noqa: BLE001 - easyocr/cv2 미설치 등
        raise HTTPException(
            status_code=503,
            detail=f"OCR 엔진을 불러올 수 없습니다. easyocr/opencv 설치가 필요합니다. ({e})",
        )

    # 2) 업로드 파일을 임시 파일로 저장
    suffix = os.path.splitext(file.filename or "")[1] or ".jpg"
    try:
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="빈 파일입니다.")
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(contents)
            tmp_path = tmp.name
    except HTTPException:
        raise
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"파일 저장 실패: {e}")

    # 3) 영수증 파싱 → [{name, qty, unit_price, total}, ...]
    try:
        parsed = receipt_ocr.parse_receipt(tmp_path)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"영수증 분석 실패: {e}")
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass

    # 4) Food_dictionary 매칭 + OCR_record 생성
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("INSERT INTO OCR_record (user_id) VALUES (%s)", (user_id,))
        ocr_id = cur.lastrowid

        items = []
        for it in parsed:
            match = _match_food(cur, it.get("name"))
            if match:
                items.append({
                    "food_id": match["food_id"],
                    "food_name": match["food_name"],
                    "custom_name": None,
                    "price": it.get("unit_price"),
                    "quantity": it.get("qty", 1),
                    "unit": "개",
                    "calories": float(match["calories"]) if match["calories"] is not None else None,
                    "protein": float(match["protein"]) if match["protein"] is not None else None,
                    "fat": float(match["fat"]) if match["fat"] is not None else None,
                    "carbs": float(match["carbs"]) if match["carbs"] is not None else None,
                })
            else:
                # 로컬 사전에 없음 → 미등록 처리 (custom_name만, 영양소 null)
                items.append({
                    "food_id": None,
                    "food_name": None,
                    "custom_name": it.get("name"),
                    "price": it.get("unit_price"),
                    "quantity": it.get("qty", 1),
                    "unit": "개",
                    "calories": None,
                    "protein": None,
                    "fat": None,
                    "carbs": None,
                })

        conn.commit()
    finally:
        cur.close()
        conn.close()

    return {"ocr_id": ocr_id, "items": items}

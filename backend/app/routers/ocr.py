# =========================================================
# OCR(영수증 분석) API
#   POST /ocr/analyze : 영수증 이미지 업로드 → 재료/가격/분류 추출
#                       → Food_dictionary와 이름 매칭(영양소 부여)
#                       → OCR_record 1건 생성 → { ocr_id, items } 반환
#
#   분석 엔진: GEMINI_API_KEY가 있으면 Gemini(app/receipt_ai.py),
#             없으면 RapidOCR(app/ocr_rapid.py)를 쓴다.
#   로컬 OCR은 무거운 의존성이라 미설치 환경에서도 나머지 API가 뜨도록
#   이 파일 import 시점이 아니라 "요청이 들어올 때" 지연 import 한다.
# =========================================================
import json
import os
import re
import tempfile

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .. import gemini, receipt_ai
from ..database import get_conn
from ..deps import get_current_user
from ..food_categories import classify_food_category, normalize_food_category
from ..ocr import AMOUNT_RE
from ..schemas import OcrAnalyzeResponse

router = APIRouter(prefix="/ocr", tags=["ocr"])
MAX_UPLOAD_BYTES = 10 * 1024 * 1024

FOOD_ALIASES = {
    "계란": "달걀",
    "달걀": "달걀",
    "닭가슴살": "닭고기, 가슴",
    "현미밥": "현미",
    "방울토마토": "방울토마토",
    "그릭요거트": "요구르트, 액상(농후), 플레인",
    "요거트": "요구르트",
    "프로틴음료": "단백질 음료",
    "청양고추": "고추, 청양고추",
    "대파": "파, 대파",
    "쪽파": "파, 쪽파",
    "삼겹살": "돼지고기, 삼겹살",
    "느타리": "느타리버섯",
    "새송이": "큰느타리버섯",
    "팽이": "팽이버섯",
    "표고": "표고버섯",
    "파스타면": "스파게티면",
    "스파게티면": "스파게티면",
    "토마토소스": "토마토 소스",
}
# 다른 단어 안에도 들어가는 짧은 이름은 용량을 뗀 이름 전체가 같을 때만 바꾼다.
# ('쌀' → 멥쌀이지만 '찹쌀'·'쌀국수'는 그대로)
EXACT_FOOD_ALIASES = {
    "쌀": "멥쌀, 백미",
    "백미": "멥쌀, 백미",
}


@router.get("/history", description="로그인한 사용자의 최근 영수증 분석 내역을 반환합니다.")
def list_ocr_history(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute(
            """
            SELECT o.ocr_id, o.store_name, o.item_count, o.total_price, o.created_at,
                   COUNT(i.id) AS saved_item_count
            FROM OCR_record o
            LEFT JOIN Inventory i ON i.ocr_id = o.ocr_id AND i.user_id = o.user_id
            WHERE o.user_id = %s
            GROUP BY o.ocr_id, o.store_name, o.item_count, o.total_price, o.created_at
            ORDER BY o.created_at DESC, o.ocr_id DESC
            LIMIT 30
            """,
            (user_id,),
        )
        items = cur.fetchall()
    finally:
        cur.close()
        conn.close()
    return {"items": items}


@router.get("/history/{ocr_id}", description="본인의 영수증 분석 당시 상품 목록을 조회합니다.")
def get_ocr_detail(ocr_id: int, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute(
            """SELECT ocr_id, store_name, created_at, item_count, total_price, result_items
               FROM OCR_record WHERE ocr_id = %s AND user_id = %s""",
            (ocr_id, user_id),
        )
        record = cur.fetchone()
        if record is None:
            raise HTTPException(404, "영수증 분석 내역을 찾을 수 없습니다.")
        snapshot = record.pop("result_items")
        record["source"] = "snapshot" if snapshot is not None else "inventory"
        if snapshot is not None:
            is_raw_json = isinstance(snapshot, (str, bytes))
            record["items"] = json.loads(snapshot) if is_raw_json else snapshot
        else:
            # 이전 버전은 분석 결과를 보관하지 않았으므로 남아 있는 식재료만 조회한다.
            cur.execute(
                """SELECT original_name, custom_name, price, total_price, quantity, unit
                   FROM Inventory WHERE ocr_id = %s AND user_id = %s ORDER BY id""",
                (ocr_id, user_id),
            )
            record["items"] = cur.fetchall()
        return record
    finally:
        cur.close()
        conn.close()


@router.delete("/history/{ocr_id}", description="본인의 분석 내역을 삭제하고 식재료는 유지합니다.")
def delete_ocr_history(ocr_id: int, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor()
    try:
        # Inventory의 fk_inv_ocr는 ON DELETE SET NULL: 식재료 자체는 유지된다.
        cur.execute(
            "DELETE FROM OCR_record WHERE ocr_id = %s AND user_id = %s",
            (ocr_id, user_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "영수증 분석 내역을 찾을 수 없습니다.")
        conn.commit()
        return {"deleted": True, "ocr_id": ocr_id}
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


def _food_search_terms(raw_name: str) -> list[str]:
    """브랜드·용량·맛 표기를 걷어내 식품 사전 검색어를 만든다."""
    normalized = re.sub(r"\s+", " ", (raw_name or "").strip())
    compact = normalized.replace(" ", "")
    terms = [target for source, target in FOOD_ALIASES.items() if source in compact]

    cleaned = re.sub(r"\([^)]*\)", " ", normalized)
    cleaned = AMOUNT_RE.sub(" ", cleaned)
    cleaned = re.sub(r"[^0-9A-Za-z가-힣 ]", " ", cleaned)
    # 용량을 뗀 뒤 끝에 남은 숫자(수량 칸이 붙어 읽힌 것)도 뗀다.
    cleaned = re.sub(r"\s+\d+$", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if cleaned:
        if cleaned in EXACT_FOOD_ALIASES:
            terms.append(EXACT_FOOD_ALIASES[cleaned])
        terms.append(cleaned)
        words = cleaned.split()
        if len(words) > 1:
            terms.extend([" ".join(words[1:]), words[-1]])

    result = []
    for term in terms:
        # 한 글자 재료명('쌀', '파', '무')은 한글 한 글자일 때만 검색어로 쓴다.
        long_enough = len(term.replace(" ", "")) >= 2 or re.fullmatch(r"[가-힣]", term)
        if long_enough and term not in result:
            result.append(term)
    return result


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
    search_terms = _food_search_terms(raw_name)
    if not search_terms:
        return None

    for keyword in search_terms:
        cur.execute(
            """
            SELECT food_id, food_name, calories, protein, fat, carbs
            FROM Food_dictionary
            WHERE food_name = %s
               OR food_name LIKE %s
               OR food_name LIKE %s
               OR food_name LIKE %s
            ORDER BY
              CASE
                WHEN food_name = %s THEN 0
                WHEN food_name LIKE %s THEN 1
                WHEN food_name LIKE %s THEN 2
                ELSE 3
              END ASC,
              -- 장 본 재료는 대부분 날것이라, 같은 순위면 '생것' 항목을 먼저 고른다.
              (food_name LIKE '%%생것%%') DESC,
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
        match = cur.fetchone()
        if match is not None:
            return match
    return None


def _analyze_with_gemini(contents: bytes, media_type: str | None) -> dict:
    try:
        return receipt_ai.parse_receipt_details(contents, media_type)
    except gemini.ERRORS as e:
        raise gemini.http_error(e, "영수증 분석") from e
    except ValueError as e:
        raise HTTPException(422, f"영수증 분석 실패: {e}") from e


def _analyze_with_local_ocr(contents: bytes, filename: str | None) -> dict:
    """GEMINI_API_KEY가 없는 개발 환경용 로컬 OCR(RapidOCR). Gemini보다 정확도가 낮다."""
    try:
        from .. import ocr_rapid as receipt_ocr  # app/ocr_rapid.py (영수증 파서 엔진)
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=(
                "OCR 엔진을 불러올 수 없습니다. "
                f"rapidocr/onnxruntime/opencv 설치가 필요합니다. ({e})"
            ),
        ) from e

    suffix = os.path.splitext(filename or "")[1] or ".jpg"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(contents)
        tmp_path = tmp.name
    try:
        return receipt_ocr.parse_receipt_details(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"영수증 분석 실패: {e}") from e
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass


@router.post(
    "/analyze",
    response_model=OcrAnalyzeResponse,
    description=(
        "영수증 이미지를 업로드하면 재료명/수량/가격을 추출하고 "
        "Food_dictionary와 매칭해 영양소를 붙여 돌려줍니다. "
        "이때 OCR_record 1건이 생성되며, 그 ocr_id를 저장(/inventory/add) 시 함께 보냅니다."
    ),
)
def analyze_receipt(
    file: UploadFile = File(..., description="영수증 사진 (image/*)"),
    user_id: int = Depends(get_current_user),
):
    # 일반 def로 두면 FastAPI가 스레드풀에서 실행하므로, 분석 중에도 다른 요청이 멈추지 않는다.
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=415, detail="이미지 파일만 업로드할 수 있습니다.")

    contents = file.file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="이미지는 10MB 이하만 업로드할 수 있습니다.")

    # 영수증 파싱 → {store_name, items: [{name, qty, unit_price, total, category?}, ...]}
    if gemini.is_enabled():
        receipt = _analyze_with_gemini(contents, file.content_type)
    else:
        receipt = _analyze_with_local_ocr(contents, file.filename)
    parsed = receipt["items"]
    store_name = receipt["store_name"]

    # 4) Food_dictionary 매칭 + OCR_record 생성
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        analyzed_total = sum(int(item.get("total") or 0) for item in parsed)
        cur.execute(
            """INSERT INTO OCR_record (user_id, store_name, item_count, total_price)
               VALUES (%s, %s, %s, %s)""",
            (user_id, store_name, len(parsed), analyzed_total),
        )
        ocr_id = cur.lastrowid

        items = []
        for it in parsed:
            match = _match_food(cur, it.get("name"))
            food_category = normalize_food_category(it.get("category")) or classify_food_category(
                it.get("name")
            )
            if match:
                items.append(
                    {
                        "food_id": match["food_id"],
                        "food_name": match["food_name"],
                        "custom_name": None,
                        "original_name": it.get("name"),
                        "price": it.get("unit_price"),
                        "total_price": it.get("total"),
                        "quantity": it.get("qty", 1),
                        "unit": "개",
                        "food_category": food_category,
                        "calories": float(match["calories"])
                        if match["calories"] is not None
                        else None,
                        "protein": float(match["protein"])
                        if match["protein"] is not None
                        else None,
                        "fat": float(match["fat"]) if match["fat"] is not None else None,
                        "carbs": float(match["carbs"]) if match["carbs"] is not None else None,
                    }
                )
            else:
                # 로컬 사전에 없음 → 미등록 처리 (custom_name만, 영양소 null)
                items.append(
                    {
                        "food_id": None,
                        "food_name": None,
                        "custom_name": it.get("name"),
                        "original_name": it.get("name"),
                        "price": it.get("unit_price"),
                        "total_price": it.get("total"),
                        "quantity": it.get("qty", 1),
                        "unit": "개",
                        "food_category": food_category,
                        "calories": None,
                        "protein": None,
                        "fat": None,
                        "carbs": None,
                    }
                )

        cur.execute(
            "UPDATE OCR_record SET result_items = %s WHERE ocr_id = %s",
            (json.dumps(items, ensure_ascii=False), ocr_id),
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()

    return {"ocr_id": ocr_id, "items": items}

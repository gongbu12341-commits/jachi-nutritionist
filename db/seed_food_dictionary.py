# =========================================================
# Food_dictionary 시드 스크립트
#   backend/app/ingredients_data.json (3천여 건)을 Food_dictionary 테이블에 적재한다.
#   - OCR 매칭(app/routers/ocr.py)과 식재료함 영양소 조인(inventory)이 실제로 동작하려면
#     이 사전 데이터가 채워져 있어야 한다. (스키마 SQL만으로는 비어 있음)
#   - JSON 필드(calorie/carb)와 DB 컬럼(calories/carbs)의 이름 차이를 매핑한다.
#
#   실행:  프로젝트 루트에서
#            python db/seed_food_dictionary.py
#          (backend/.env의 DB 접속정보 사용)
# =========================================================
import json
import os
import sys

# backend 폴더를 import 경로에 추가 → app 패키지(app.database.get_conn) 사용
BASE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.abspath(os.path.join(BASE, "..", "backend"))
sys.path.insert(0, BACKEND)

from app.database import get_conn  # noqa: E402

JSON_PATH = os.path.join(BACKEND, "app", "ingredients_data.json")
NAME_MAXLEN = 45  # Food_dictionary.food_name VARCHAR(45)


def main():
    with open(JSON_PATH, encoding="utf-8") as f:
        data = json.load(f)

    rows = []
    for x in data:
        name = (x.get("name") or "").strip()[:NAME_MAXLEN]
        if not name:
            continue
        rows.append((
            name,
            x.get("calorie"),   # JSON calorie  -> DB calories
            x.get("carb"),      # JSON carb     -> DB carbs
            x.get("fat"),
            x.get("protein"),
        ))

    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute("DELETE FROM Inventory WHERE food_id IS NOT NULL")
        cur.execute("DELETE FROM Food_dictionary")
        cur.executemany(
            "INSERT INTO Food_dictionary (food_name, calories, carbs, fat, protein) "
            "VALUES (%s, %s, %s, %s, %s)",
            rows,
        )
        conn.commit()
        cur.execute("SELECT COUNT(*) FROM Food_dictionary")
        total = cur.fetchone()[0]
    finally:
        cur.close()
        conn.close()

    print(f"OK Food_dictionary 적재 완료: {total}건")


if __name__ == "__main__":
    main()

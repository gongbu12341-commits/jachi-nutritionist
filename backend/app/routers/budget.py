# =========================================================
# 한 달 식비 예산 · 영양 조언 API
#   GET /budget/summary : 이번 달 예산·지출·하루 권장 식비·영양 비율·상황별 조언
#   PUT /budget         : 한 달 식비 예산 설정 (0 또는 null이면 해제)
#   POST /budget/reset  : 이번 달 리포트 초기화 (지출 기록 삭제, 선택 시 예산도 삭제)
#
# 지출은 Food_expense에 쌓는다. 식재료함(Inventory)에 재료를 넣을 때 함께 기록하고,
# 재료를 먹어서 지워도 이번 달 지출은 그대로 남는다.
# =========================================================
from collections import Counter

from fastapi import APIRouter, Depends

from ..budget import NUTRIENT_KEYS, build_report, month_range, now_kst
from ..database import get_conn
from ..deps import get_current_user
from ..schemas import BudgetUpdate, ReportReset

router = APIRouter(prefix="/budget", tags=["budget"])


def record_expense(cur, user_id: int, inventory_id: int, name, category: str, amount) -> None:
    """식재료함에 재료 1개를 넣을 때 지출 1건을 함께 남긴다. (같은 트랜잭션)"""
    cur.execute(
        """INSERT INTO Food_expense
               (user_id, inventory_id, item_name, food_category, amount, spent_at)
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (user_id, inventory_id, name, category, int(amount or 0), now_kst()),
    )


def sync_expense(cur, inventory_id: int) -> None:
    """식재료함에서 이름·가격·분류를 고치면 연결된 지출도 같이 고친다."""
    cur.execute(
        """UPDATE Food_expense e
           JOIN Inventory i ON e.inventory_id = i.id
           SET e.amount = COALESCE(i.total_price, i.price, 0),
               e.item_name = COALESCE(i.custom_name, i.original_name),
               e.food_category = i.food_category
           WHERE i.id = %s""",
        (inventory_id,),
    )


@router.get(
    "/summary",
    description=(
        "이번 달 식비 예산·지출·남은 예산·하루 권장 식비, 식재료함의 영양 비율, "
        "예산·영양·가성비 조언과 추천 식재료, 날짜별·분류별 지출, 분류별 보유 개수를 반환합니다."
    ),
)
def get_summary(user_id: int = Depends(get_current_user)):
    now = now_kst()
    start, end = month_range(now.date())
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("SELECT monthly_budget FROM User_budget WHERE user_id = %s", (user_id,))
        row = cur.fetchone()
        budget = row["monthly_budget"] if row else None

        cur.execute(
            """SELECT food_category, COALESCE(SUM(amount), 0) AS spent
               FROM Food_expense
               WHERE user_id = %s AND spent_at >= %s AND spent_at < %s
               GROUP BY food_category""",
            (user_id, start, end),
        )
        category_spent = {r["food_category"]: int(r["spent"]) for r in cur.fetchall()}

        cur.execute(
            """SELECT DAY(spent_at) AS day, COALESCE(SUM(amount), 0) AS spent
               FROM Food_expense
               WHERE user_id = %s AND spent_at >= %s AND spent_at < %s
               GROUP BY DAY(spent_at)""",
            (user_id, start, end),
        )
        day_spent = {int(r["day"]): int(r["spent"]) for r in cur.fetchall()}

        # 이번 달 실제 기록 요약: 가장 큰 지출 1건과 구매 건수
        cur.execute(
            """SELECT item_name, amount, spent_at
               FROM Food_expense
               WHERE user_id = %s AND spent_at >= %s AND spent_at < %s
               ORDER BY amount DESC, spent_at DESC
               LIMIT 1""",
            (user_id, start, end),
        )
        largest = cur.fetchone()
        cur.execute(
            """SELECT COUNT(*) AS n FROM Food_expense
               WHERE user_id = %s AND spent_at >= %s AND spent_at < %s AND amount > 0""",
            (user_id, start, end),
        )
        purchase_count = int(cur.fetchone()["n"])

        # 영양은 지금 식재료함에 있는 재료 기준 (식품 사전의 100g당 값 합계)
        cur.execute(
            """SELECT i.food_category, f.calories, f.carbs, f.protein, f.fat
               FROM Inventory i
               LEFT JOIN Food_dictionary f ON i.food_id = f.food_id
               WHERE i.user_id = %s""",
            (user_id,),
        )
        items = cur.fetchall()
    finally:
        cur.close()
        conn.close()

    nutrients = {key: sum(float(it[key] or 0) for it in items) for key in NUTRIENT_KEYS}
    report = build_report(
        budget=budget,
        spent=sum(category_spent.values()),
        today=now.date(),
        nutrients=nutrients,
        categories={it["food_category"] for it in items},
        category_spent=category_spent,
    )
    return {
        **report,
        "item_count": len(items),
        "category_counts": dict(Counter(it["food_category"] for it in items)),
        "category_spent": category_spent,
        "purchase_count": purchase_count,
        "shopping_days": sum(1 for amount in day_spent.values() if amount > 0),
        "largest_expense": (
            {
                "name": largest["item_name"],
                "amount": int(largest["amount"]),
                "date": largest["spent_at"].date().isoformat(),
            }
            if largest and largest["amount"] > 0
            else None
        ),
        # 1일부터 말일까지 하루 지출 (index 0 = 1일)
        "daily_spent": [day_spent.get(day, 0) for day in range(1, report["days_in_month"] + 1)],
    }


@router.put("", description="한 달 식비 예산(원)을 정합니다. 0 또는 null이면 예산을 해제합니다.")
def set_budget(body: BudgetUpdate, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor()
    try:
        if body.monthly_budget:
            cur.execute(
                """INSERT INTO User_budget (user_id, monthly_budget) VALUES (%s, %s)
                   ON DUPLICATE KEY UPDATE monthly_budget = VALUES(monthly_budget)""",
                (user_id, body.monthly_budget),
            )
        else:
            cur.execute("DELETE FROM User_budget WHERE user_id = %s", (user_id,))
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {"monthly_budget": body.monthly_budget or None}


@router.post(
    "/reset",
    description=(
        "이번 달 리포트를 초기화합니다. 이번 달 지출 기록을 모두 지우고, "
        "include_budget이 true면 한 달 예산도 지웁니다. 식재료함의 재료는 그대로 둡니다."
    ),
)
def reset_report(body: ReportReset, user_id: int = Depends(get_current_user)):
    start, end = month_range(now_kst().date())
    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute(
            "DELETE FROM Food_expense WHERE user_id = %s AND spent_at >= %s AND spent_at < %s",
            (user_id, start, end),
        )
        removed = cur.rowcount
        if body.include_budget:
            cur.execute("DELETE FROM User_budget WHERE user_id = %s", (user_id,))
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {"removed_expense_count": removed, "budget_cleared": body.include_budget}

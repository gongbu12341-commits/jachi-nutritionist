# =========================================================
# 한 달 식비 예산 · 영양 조언 API
#   GET /budget/summary : 이번 달 예산·지출·하루 권장 식비·영양 비율·상황별 조언
#   PUT /budget         : 한 달 식비 예산 설정 (0 또는 null이면 해제)
#   GET    /budget/expenses       : 이번 달 지출 기록 목록
#   PUT    /budget/expenses/{id}  : 지출 기록의 이름·금액·분류 수정
#   DELETE /budget/expenses/{id}  : 지출 기록 삭제
#
# 지출은 Food_expense에 쌓는다. 식재료함(Inventory)에 재료를 넣을 때 함께 기록하고,
# 재료를 먹어서 지워도 이번 달 지출은 그대로 남는다.
# =========================================================
from collections import Counter
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Path

from ..budget import NUTRIENT_KEYS, build_report, month_range, now_kst
from ..database import get_conn
from ..deps import get_current_user
from ..food_categories import normalize_food_category
from ..schemas import BudgetUpdate, ExpenseUpdate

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


# 지출 기록 기능(Food_expense)을 배포하기 전에 식재료함에 넣은 재료만 지출로 옮긴다.
# 그 뒤에 넣은 재료는 /inventory/add가 지출을 함께 남긴다.
EXPENSE_BACKFILL_BEFORE = datetime(2026, 10, 20, 5, 0)  # 배포 시각 (클라우드 DB는 UTC)


def _backfill_expenses(cur, user_id: int) -> None:
    """지출 기록이 하나도 없는 회원에게만, 기능 배포 전에 넣은 식재료를 지출로 한 번 옮긴다.

    회원이 지출 기록을 직접 지운 뒤에 다시 채워 넣지 않도록 조건을 좁혀 둔다.
    """
    cur.execute("SELECT 1 FROM Food_expense WHERE user_id = %s LIMIT 1", (user_id,))
    if cur.fetchone():
        return
    cur.execute(
        """INSERT INTO Food_expense
               (user_id, inventory_id, item_name, food_category, amount, spent_at)
           SELECT i.user_id, i.id, COALESCE(i.custom_name, i.original_name), i.food_category,
                  COALESCE(i.total_price, i.price, 0), i.created_at
           FROM Inventory i
           WHERE i.user_id = %s AND i.created_at < %s""",
        (user_id, EXPENSE_BACKFILL_BEFORE),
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
        _backfill_expenses(cur, user_id)
        conn.commit()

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


@router.get("/expenses", description="이번 달 지출 기록을 최근 순으로 반환합니다.")
def list_expenses(user_id: int = Depends(get_current_user)):
    start, end = month_range(now_kst().date())
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _backfill_expenses(cur, user_id)
        conn.commit()
        cur.execute(
            """SELECT expense_id, inventory_id, item_name, food_category, amount, spent_at
               FROM Food_expense
               WHERE user_id = %s AND spent_at >= %s AND spent_at < %s
               ORDER BY spent_at DESC, expense_id DESC""",
            (user_id, start, end),
        )
        items = cur.fetchall()
    finally:
        cur.close()
        conn.close()
    return {"items": items}


def _own_expense(cur, expense_id: int, user_id: int) -> None:
    cur.execute("SELECT user_id FROM Food_expense WHERE expense_id = %s", (expense_id,))
    row = cur.fetchone()
    if not row:
        raise HTTPException(404, "해당 지출 기록이 없습니다.")
    if row[0] != user_id:
        raise HTTPException(403, "본인의 지출 기록만 바꿀 수 있습니다.")


@router.put(
    "/expenses/{expense_id}",
    description="지출 기록의 이름·금액·분류를 고칩니다. 보낸 필드만 반영합니다.",
)
def update_expense(
    expense_id: int = Path(description="수정할 지출 기록 id (Food_expense.expense_id)"),
    body: ExpenseUpdate = ...,
    user_id: int = Depends(get_current_user),
):
    fields = {k: v for k, v in body.model_dump().items() if v is not None}
    if "food_category" in fields:
        fields["food_category"] = normalize_food_category(fields["food_category"])
        if fields["food_category"] is None:
            raise HTTPException(400, "지원하지 않는 식재료 카테고리입니다.")
    if not fields:
        raise HTTPException(400, "수정할 내용이 없습니다.")
    conn = get_conn()
    cur = conn.cursor()
    try:
        _own_expense(cur, expense_id, user_id)
        set_clause = ", ".join(f"{k} = %s" for k in fields)  # 키는 스키마로 제한됨(안전)
        cur.execute(
            f"UPDATE Food_expense SET {set_clause} WHERE expense_id = %s",
            (*fields.values(), expense_id),
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {"updated": True, "expense_id": expense_id}


@router.delete("/expenses/{expense_id}", description="지출 기록 1건을 지웁니다.")
def delete_expense(
    expense_id: int = Path(description="지울 지출 기록 id (Food_expense.expense_id)"),
    user_id: int = Depends(get_current_user),
):
    conn = get_conn()
    cur = conn.cursor()
    try:
        _own_expense(cur, expense_id, user_id)
        cur.execute("DELETE FROM Food_expense WHERE expense_id = %s", (expense_id,))
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {"deleted": True, "expense_id": expense_id}

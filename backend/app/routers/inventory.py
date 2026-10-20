# 식재료함 CRUD (경로를 기능별로 전부 다르게 — 방법 2)
from fastapi import APIRouter, Depends, HTTPException, Path, Query

from ..database import get_conn
from ..deps import get_current_user
from ..food_categories import classify_food_category, normalize_food_category
from ..schemas import InventoryBulkDelete, InventoryCreate, InventoryUpdate
from .budget import record_expense, sync_expense

router = APIRouter(prefix="/inventory", tags=["inventory"])


# ---- 1. 목록 조회 : GET /inventory/list ----
@router.get(
    "/list",
    description=(
        "로그인한 유저의 식재료 전체를 Food_dictionary와 조인해 영양소까지 함께 반환합니다."
    ),
)
def list_inventory(
    sort: str = Query(
        "created_at",
        description="정렬 기준. 'created_at'(최신순, 기본값) 또는 'price'(가격 낮은순).",
    ),
    user_id: int = Depends(get_current_user),
):
    order = "i.price ASC" if sort == "price" else "i.created_at DESC"  # 화이트리스트로만 정렬
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute(
            f"""
            SELECT i.id, i.food_id, f.food_name, i.custom_name, i.original_name,
                   i.price, i.total_price, i.quantity, i.unit, i.food_category,
                   f.calories, f.protein, f.fat, f.carbs,
                   i.ocr_id, i.created_at
            FROM Inventory i
            LEFT JOIN Food_dictionary f ON i.food_id = f.food_id
            WHERE i.user_id = %s
            ORDER BY {order}
        """,
            (user_id,),
        )
        items = cur.fetchall()
    finally:
        cur.close()
        conn.close()

    total_price = sum((it["total_price"] or it["price"] or 0) for it in items)
    total_cal = sum(float(it["calories"] or 0) for it in items)
    return {"items": items, "total_price": total_price, "total_calories": total_cal}


# ---- 2. 저장 : POST /inventory/add ----
@router.post(
    "/add",
    status_code=201,
    description=(
        "식재료를 한 개 이상 저장합니다. OCR 저장 시엔 여러 개를, "
        "수동 추가 시엔 한 개를 items 배열에 담아 보냅니다."
    ),
)
def add_inventory(body: InventoryCreate, user_id: int = Depends(get_current_user)):
    if not body.items:
        raise HTTPException(400, "저장할 재료가 없습니다.")
    conn = get_conn()
    cur = conn.cursor()
    try:
        for it in body.items:
            category = normalize_food_category(it.food_category) or classify_food_category(
                it.original_name, it.custom_name
            )
            cur.execute(
                """
                INSERT INTO Inventory
                    (user_id, ocr_id, food_id, original_name, price, total_price,
                     quantity, unit, custom_name, food_category)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
                (
                    user_id,
                    body.ocr_id,
                    it.food_id,
                    it.original_name or it.custom_name,
                    it.price,
                    it.total_price,
                    it.quantity,
                    it.unit,
                    it.custom_name,
                    category,
                ),
            )
            # 재료를 나중에 지워도 이번 달 식비에는 남도록 지출을 따로 기록한다.
            record_expense(
                cur,
                user_id,
                cur.lastrowid,
                it.custom_name or it.original_name,
                category,
                it.total_price if it.total_price is not None else it.price,
            )
        conn.commit()
    finally:
        cur.close()
        conn.close()
    # 프론트는 저장 후 목록을 다시 불러오므로 개수만 돌려준다
    return {"saved_count": len(body.items)}


# ---- 3. 수정 : PUT /inventory/update/{item_id} ----
@router.put(
    "/update/{item_id}",
    description=(
        "특정 식재료의 이름/가격/수량/단위를 수정합니다. "
        "보낸 필드만 반영되며, 본인 소유가 아니면 거부됩니다."
    ),
)
def update_inventory(
    item_id: int = Path(description="수정할 식재료 항목의 id (Inventory.id)"),
    body: InventoryUpdate = ...,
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
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("SELECT user_id FROM Inventory WHERE id = %s", (item_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(404, "해당 식재료가 없습니다.")
        if row["user_id"] != user_id:
            raise HTTPException(403, "본인의 식재료만 수정할 수 있습니다.")
        set_clause = ", ".join(f"{k} = %s" for k in fields)  # 키는 스키마로 제한됨(안전)
        cur.execute(f"UPDATE Inventory SET {set_clause} WHERE id = %s", (*fields.values(), item_id))
        sync_expense(cur, item_id)
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {"updated": True, "id": item_id}


# ---- 4. 선택 삭제 : POST /inventory/delete-selected ----
@router.post(
    "/delete-selected",
    description=(
        "선택한 식재료 중 로그인한 사용자가 소유한 항목을 한 번에 삭제합니다. "
        "remove_expense가 true면 그 재료의 식비 지출 기록도 함께 지웁니다."
    ),
)
def delete_selected_inventory(
    body: InventoryBulkDelete,
    user_id: int = Depends(get_current_user),
):
    item_ids = list(dict.fromkeys(body.item_ids))
    placeholders = ", ".join(["%s"] * len(item_ids))
    conn = get_conn()
    cur = conn.cursor()
    try:
        removed_expense_count = 0
        if body.remove_expense:
            # 잘못 등록한 재료: 이번 달 식비에서도 빠지도록 지출 기록을 같이 지운다.
            cur.execute(
                f"DELETE FROM Food_expense WHERE user_id = %s AND inventory_id IN ({placeholders})",
                (user_id, *item_ids),
            )
            removed_expense_count = cur.rowcount
        cur.execute(
            f"DELETE FROM Inventory WHERE user_id = %s AND id IN ({placeholders})",
            (user_id, *item_ids),
        )
        deleted_count = cur.rowcount
        conn.commit()
    finally:
        cur.close()
        conn.close()
    return {
        "deleted_count": deleted_count,
        "removed_expense_count": removed_expense_count,
        "item_ids": item_ids,
    }

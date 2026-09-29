# =========================================================
# 회원 레벨·출석 API
#   GET  /levels/me          : 내 레벨·경험치·활동별 경험치·오늘 출석 여부
#   POST /levels/attendance  : 오늘 출석 체크 (하루 1번만 경험치 지급, 여러 번 불러도 안전)
# =========================================================
from fastapi import APIRouter, Depends

from ..database import get_conn
from ..deps import get_current_user
from ..levels import EXP_PER_ATTENDANCE, exp_parts_sql, level_info

router = APIRouter(prefix="/levels", tags=["levels"])


def _my_level(cur, user_id: int) -> dict:
    parts = exp_parts_sql("%s")
    columns = ", ".join(f"{sql} AS {name}" for name, sql in parts.items())
    cur.execute(
        f"""
        SELECT {columns},
               EXISTS(SELECT 1 FROM User_attendance
                      WHERE user_id = %s AND attend_date = CURDATE()) AS attended_today
        """,
        # 하위 쿼리마다 회원 ID가 들어가는 자리(%s) 수만큼 넘긴다. (+1은 출석 여부)
        (user_id,) * (columns.count("%s") + 1),
    )
    row = cur.fetchone()
    breakdown = {name: int(row[name] or 0) for name in parts}
    return {
        **level_info(sum(breakdown.values())),
        "breakdown": breakdown,
        "attended_today": bool(row["attended_today"]),
    }


@router.get("/me", description="내 레벨, 누적 경험치, 활동별 경험치, 오늘 출석 여부를 반환합니다.")
def get_my_level(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        return _my_level(cur, user_id)
    finally:
        cur.close()
        conn.close()


@router.post(
    "/attendance",
    description="오늘 출석을 기록합니다. 경험치는 하루 한 번만 오르고 중복 지급되지 않습니다.",
)
def check_attendance(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        before = _my_level(cur, user_id)
        cur.execute(
            "INSERT IGNORE INTO User_attendance (user_id, attend_date) VALUES (%s, CURDATE())",
            (user_id,),
        )
        newly_attended = cur.rowcount == 1
        conn.commit()
        after = _my_level(cur, user_id)
        return {
            **after,
            "newly_attended": newly_attended,
            "gained_exp": EXP_PER_ATTENDANCE if newly_attended else 0,
            "leveled_up": after["level"] > before["level"],
        }
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()

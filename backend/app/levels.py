"""회원 레벨(1~5)과 경험치 규칙.

경험치는 따로 쌓아 두지 않고 실제 활동 기록(게시글·좋아요·별점·출석)에서 매번 계산한다.
  - 글을 지우면 그 글로 얻은 경험치도 함께 빠지므로, 글을 썼다 지웠다 하며 경험치를 모을 수 없다.
  - 본인이 누른 좋아요·별점은 세지 않는다.
규칙을 바꾸고 싶으면 아래 상수만 고치면 된다. (프론트의 levels.js 안내 문구도 함께 맞춘다)
"""

EXP_PER_POST = 10  # 게시글 1개 작성
EXP_PER_LIKE = 2  # 내 글이 받은 좋아요 1개
EXP_PER_STAR = {5: 5, 4: 3}  # 내 글이 받은 별점 1개 (★5, ★4만 인정)
EXP_PER_ATTENDANCE = 5  # 하루 1번 출석

# (레벨, 필요한 누적 경험치, 칭호) — 로고의 쌀알 캐릭터가 요리사로 성장한다.
LEVELS = (
    (1, 0, "새싹 쌀알"),
    (2, 50, "견습 쌀알"),
    (3, 150, "요리사 쌀알"),
    (4, 400, "셰프 쌀알"),
    (5, 1000, "마스터 셰프"),
)
MAX_LEVEL = LEVELS[-1][0]


def _star_exp_sql(alias: str) -> str:
    cases = " ".join(f"WHEN {star} THEN {exp}" for star, exp in EXP_PER_STAR.items())
    return f"CASE {alias}.star {cases} ELSE 0 END"


def exp_parts_sql(user_column: str) -> dict[str, str]:
    """user_column(예: 'p.user_id') 회원의 활동별 경험치를 구하는 하위 쿼리들.

    게시글·댓글 조회 SQL 안에 그대로 끼워 넣을 수 있도록 바깥 쿼리와 겹치지 않는
    별칭(lv_*)만 쓴다.
    """
    return {
        "post_exp": (
            f"(SELECT COUNT(*) * {EXP_PER_POST} FROM Post lv_p WHERE lv_p.user_id = {user_column})"
        ),
        "like_exp": (
            f"(SELECT COUNT(*) * {EXP_PER_LIKE} FROM Post_like lv_l"
            " JOIN Post lv_lp ON lv_lp.post_id = lv_l.post_id"
            f" WHERE lv_lp.user_id = {user_column} AND lv_l.user_id <> {user_column})"
        ),
        "rating_exp": (
            f"(SELECT COALESCE(SUM({_star_exp_sql('lv_r')}), 0) FROM Post_rating lv_r"
            " JOIN Post lv_rp ON lv_rp.post_id = lv_r.post_id"
            f" WHERE lv_rp.user_id = {user_column} AND lv_r.user_id <> {user_column})"
        ),
        "attendance_exp": (
            f"(SELECT COUNT(*) * {EXP_PER_ATTENDANCE} FROM User_attendance lv_a"
            f" WHERE lv_a.user_id = {user_column})"
        ),
    }


def exp_sql(user_column: str) -> str:
    """활동별 경험치를 모두 더한 SQL 식."""
    return "(" + " + ".join(exp_parts_sql(user_column).values()) + ")"


def level_of(exp) -> int:
    """누적 경험치로 레벨(1~5)을 구한다. 값이 없으면 1레벨."""
    exp = int(exp or 0)
    return max(level for level, required, _ in LEVELS if exp >= required)


def level_info(exp) -> dict:
    """레벨·칭호와 다음 레벨까지의 진행도를 함께 돌려준다."""
    exp = int(exp or 0)
    level = level_of(exp)
    _, current_required, title = LEVELS[level - 1]
    next_required = LEVELS[level][1] if level < MAX_LEVEL else None
    return {
        "level": level,
        "title": title,
        "exp": exp,
        "current_level_exp": current_required,
        "next_level_exp": next_required,
    }

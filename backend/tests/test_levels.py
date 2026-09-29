"""회원 레벨 계산 규칙을 DB 없이 검증한다."""

import pytest
from app.levels import LEVELS, exp_parts_sql, exp_sql, level_info, level_of


@pytest.mark.parametrize(
    ("exp", "level"),
    [(None, 1), (0, 1), (49, 1), (50, 2), (149, 2), (150, 3), (399, 3), (400, 4), (1000, 5)],
)
def test_level_follows_required_exp(exp, level):
    assert level_of(exp) == level


def test_level_info_reports_progress_to_next_level():
    assert level_info(170) == {
        "level": 3,
        "title": "요리사 쌀알",
        "exp": 170,
        "current_level_exp": 150,
        "next_level_exp": 400,
    }


def test_max_level_has_no_next_goal():
    info = level_info(99999)
    assert info["level"] == LEVELS[-1][0]
    assert info["next_level_exp"] is None


def test_exp_sql_excludes_own_likes_and_ratings():
    parts = exp_parts_sql("p.user_id")

    assert "lv_l.user_id <> p.user_id" in parts["like_exp"]
    assert "lv_r.user_id <> p.user_id" in parts["rating_exp"]
    # 바깥 쿼리 별칭(p, u, c, cm)과 겹치지 않는 lv_ 별칭만 쓴다.
    assert " p " not in exp_sql("x.user_id").replace("p.user_id", "")

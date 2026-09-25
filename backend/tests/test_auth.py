"""회원 정보 조회가 본인에게만 허용되는지 DB 없이 검증한다."""

from datetime import datetime
from types import SimpleNamespace

from app.routers.auth import get_user

ME = SimpleNamespace(
    user_id=7,
    user_name="자취생",
    user_email="me@example.com",
    created_at=datetime(2026, 9, 1),
)


def test_get_user_returns_own_info():
    result = get_user(7, current_user=ME)

    assert result["user_id"] == 7
    assert result["user_email"] == "me@example.com"


def test_get_user_rejects_other_users():
    response = get_user(8, current_user=ME)

    assert response.status_code == 403


def test_get_user_requires_login():
    response = get_user(7, current_user=None)

    assert response.status_code == 401

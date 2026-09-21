"""게시판 CRUD를 MySQL 없이 검증한다.

DB 커넥션(get_conn)을 MagicMock으로 바꿔치기하므로 실제 DB가 필요 없다.
검사 대상은 네 가지다.
    C: POST   /posts               create_post
    R: GET    /posts               get_posts
       GET    /posts/{post_id}     get_post
    U: PATCH  /posts/{post_id}     update_post
    D: DELETE /posts/{post_id}     delete_post
"""

from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from app import main
from fastapi import HTTPException

OWNER = SimpleNamespace(user_id=7)
STRANGER = SimpleNamespace(user_id=99)

POST_ROW = {
    "post_id": 7,
    "user_id": 7,
    "category_name": "맛",
    "title": "검증용 제목",
    "content": "검증용 본문",
    "author_name": "글쓴이",
    "created_at": datetime(2026, 9, 21, 10, 0, 0),
    "view_count": 12,
    "like_count": 3,
    "avg_star": 4.5,
    "rating_count": 2,
    "ingredients": '["김치", "두부"]',
    "calories": 650,
    "recipe_price": 5000,
    "image_url": "https://example.test/a.jpg",
    "comment_count": 1,
}

COMMENT_ROWS = [
    {
        "comment_id": 1,
        "user_id": 9,
        "user_name": "댓쓴이",
        "content": "잘 봤어요",
        "created_at": datetime(2026, 9, 21, 11, 0, 0),
    }
]

EDITABLE_COLUMNS = (
    "category_id",
    "title",
    "content",
    "recipe_price",
    "image_url",
    "ingredients",
    "calories",
)


def body(**overrides):
    """작성·수정 요청 body. 두 엔드포인트가 같은 형태를 받는다."""
    values = {
        "category_name": "맛",
        "title": "검증용 제목",
        "content": "검증용 본문",
        "ingredients": ["김치", "두부"],
        "recipe_price": 5000,
        "calories": 650,
        "image_url": "https://example.test/a.jpg",
    }
    values.update(overrides)
    return values


def connection(monkeypatch, fetchone=(), fetchall=()):
    """가짜 커넥션을 main.get_conn에 끼워 넣는다. fetchone은 호출 순서대로 소비된다."""
    conn = MagicMock()
    cur = conn.cursor.return_value
    cur.fetchone.side_effect = list(fetchone)
    cur.fetchall.return_value = list(fetchall)
    cur.lastrowid = 7
    monkeypatch.setattr(main, "get_conn", lambda: conn)
    return conn, cur


def executed(cur):
    return [call.args[0] for call in cur.execute.call_args_list]


def ran(cur, fragment):
    return any(fragment in sql for sql in executed(cur))


# =========================================================
# C : 작성
# =========================================================
def test_create_inserts_post_and_returns_detail(monkeypatch):
    conn, cur = connection(
        monkeypatch,
        [{"category_id": 3}, dict(POST_ROW), {"user_id": 7}, {"star": 5}],
    )
    result = main.create_post(main.PostCreate(**body()), user=OWNER)

    assert result["post_id"] == 7
    assert result["user_id"] == 7
    assert result["title"] == "검증용 제목"
    assert result["ingredients"] == ["김치", "두부"]
    assert ran(cur, "INSERT INTO Post")
    conn.commit.assert_called_once()
    conn.rollback.assert_not_called()
    conn.close.assert_called_once()


def test_create_rejects_unknown_category(monkeypatch):
    conn, cur = connection(monkeypatch, [None])
    with pytest.raises(HTTPException) as error:
        main.create_post(main.PostCreate(**body(category_name="없는분류")), user=OWNER)

    assert error.value.status_code == 400
    assert not ran(cur, "INSERT INTO Post")
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()


def test_create_validates_before_opening_connection(monkeypatch):
    opened = []
    monkeypatch.setattr(main, "get_conn", lambda: opened.append(1))
    with pytest.raises(HTTPException) as error:
        main.create_post(main.PostCreate(**body(title="가" * 46)), user=OWNER)

    assert error.value.status_code == 400
    assert not opened


# =========================================================
# R : 목록 · 상세
# =========================================================
def test_list_returns_every_post_as_list_item(monkeypatch):
    conn, _ = connection(monkeypatch, fetchall=[dict(POST_ROW), dict(POST_ROW)])
    result = main.get_posts()

    assert len(result) == 2
    assert result[0]["user_id"] == 7
    assert result[0]["comment_count"] == 1
    assert result[0]["is_hot"] is False
    assert "content" not in result[0]
    conn.close.assert_called_once()


def test_list_marks_hot_post_over_threshold(monkeypatch):
    hot = dict(POST_ROW, like_count=main.HOT_THRESHOLD)
    cold = dict(POST_ROW, like_count=main.HOT_THRESHOLD - 1)
    connection(monkeypatch, fetchall=[hot, cold])
    result = main.get_posts()

    assert result[0]["is_hot"] is True
    assert result[1]["is_hot"] is False


def test_read_increases_view_count_and_returns_comments(monkeypatch):
    conn, cur = connection(
        monkeypatch,
        [{"post_id": 7}, dict(POST_ROW), {"user_id": 7}, {"star": 5}],
        COMMENT_ROWS,
    )
    result = main.get_post(7, user=OWNER)

    assert result["content"] == "검증용 본문"
    assert result["liked"] is True
    assert result["my_star"] == 5
    assert len(result["comments"]) == 1
    assert ran(cur, "view_count = view_count + 1")
    conn.commit.assert_called_once()


def test_read_hides_personal_state_from_guests(monkeypatch):
    _, cur = connection(monkeypatch, [{"post_id": 7}, dict(POST_ROW)], COMMENT_ROWS)
    result = main.get_post(7, user=None)

    assert result["liked"] is False
    assert result["my_star"] == 0
    assert not ran(cur, "FROM Post_like WHERE")


def test_read_rejects_missing_post(monkeypatch):
    conn, _ = connection(monkeypatch, [None])
    with pytest.raises(HTTPException) as error:
        main.get_post(7, user=OWNER)

    assert error.value.status_code == 404
    conn.rollback.assert_called_once()


# =========================================================
# U : 수정
# =========================================================
def test_update_changes_every_editable_column(monkeypatch):
    conn, cur = connection(
        monkeypatch,
        [{"user_id": 7}, {"category_id": 3}, dict(POST_ROW), {"user_id": 7}, {"star": 5}],
        COMMENT_ROWS,
    )
    result = main.update_post(7, main.PostUpdate(**body()), user=OWNER)

    assert result["post_id"] == 7
    assert result["title"] == "검증용 제목"
    assert len(result["comments"]) == 1
    update = next(sql for sql in executed(cur) if "UPDATE Post" in sql)
    for column in EDITABLE_COLUMNS:
        assert f"{column} = %s" in update
    conn.commit.assert_called_once()
    conn.close.assert_called_once()


def test_update_does_not_increase_view_count(monkeypatch):
    _, cur = connection(
        monkeypatch,
        [{"user_id": 7}, {"category_id": 3}, dict(POST_ROW), None, None],
    )
    main.update_post(7, main.PostUpdate(**body()), user=OWNER)

    assert not ran(cur, "view_count = view_count + 1")


def test_update_rejects_missing_post(monkeypatch):
    conn, cur = connection(monkeypatch, [None])
    with pytest.raises(HTTPException) as error:
        main.update_post(7, main.PostUpdate(**body()), user=OWNER)

    assert error.value.status_code == 404
    assert not ran(cur, "UPDATE Post")
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()


def test_update_rejects_other_users_post(monkeypatch):
    conn, cur = connection(monkeypatch, [{"user_id": 7}])
    with pytest.raises(HTTPException) as error:
        main.update_post(7, main.PostUpdate(**body()), user=STRANGER)

    assert error.value.status_code == 403
    assert "수정" in error.value.detail
    assert not ran(cur, "UPDATE Post")
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()


def test_update_rejects_unknown_category(monkeypatch):
    conn, cur = connection(monkeypatch, [{"user_id": 7}, None])
    with pytest.raises(HTTPException) as error:
        main.update_post(7, main.PostUpdate(**body(category_name="없는분류")), user=OWNER)

    assert error.value.status_code == 400
    assert not ran(cur, "UPDATE Post")
    conn.rollback.assert_called_once()


# =========================================================
# D : 삭제
# =========================================================
def test_delete_removes_own_post(monkeypatch):
    conn, cur = connection(monkeypatch, [{"user_id": 7}])
    result = main.delete_post(7, user=OWNER)

    assert result == {"deleted": True, "post_id": 7}
    deletes = [call for call in cur.execute.call_args_list if "DELETE FROM Post" in call.args[0]]
    assert len(deletes) == 1
    assert deletes[0].args[1] == (7,)
    conn.commit.assert_called_once()
    cur.close.assert_called_once()
    conn.close.assert_called_once()


def test_delete_rejects_missing_post(monkeypatch):
    conn, cur = connection(monkeypatch, [None])
    with pytest.raises(HTTPException) as error:
        main.delete_post(7, user=OWNER)

    assert error.value.status_code == 404
    assert not ran(cur, "DELETE FROM Post")
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()


def test_delete_rejects_other_users_post(monkeypatch):
    conn, cur = connection(monkeypatch, [{"user_id": 7}])
    with pytest.raises(HTTPException) as error:
        main.delete_post(7, user=STRANGER)

    assert error.value.status_code == 403
    assert "삭제" in error.value.detail
    assert not ran(cur, "DELETE FROM Post")
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()


def test_ownership_check_locks_the_row(monkeypatch):
    _, cur = connection(monkeypatch, [{"user_id": 7}])
    main.delete_post(7, user=OWNER)

    assert ran(cur, "FOR UPDATE")


# =========================================================
# 작성과 수정이 같은 입력 규칙을 쓰는지
# =========================================================
@pytest.mark.parametrize("model", [main.PostCreate, main.PostUpdate])
@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"title": ""}, "제목은 1자에서 45자"),
        ({"title": "가" * 46}, "제목은 1자에서 45자"),
        ({"content": ""}, "본문이 비어 있거나"),
        ({"image_url": "h" * 256}, "이미지 주소는 255자"),
        ({"recipe_price": -1}, "예상 비용"),
        ({"calories": -1}, "예상 칼로리"),
        ({"ingredients": ["재료"] * 31}, "재료는 최대 30개"),
        ({"ingredients": ["가" * 21]}, "재료 이름은 20자"),
    ],
)
def test_create_and_update_share_input_rules(model, overrides, message):
    with pytest.raises(HTTPException) as error:
        main._clean_post_payload(model(**body(**overrides)))

    assert error.value.status_code == 400
    assert message in error.value.detail


def test_payload_trims_whitespace_and_drops_empty_tags():
    payload = body(title="  제목  ", content="  본문  ", ingredients=["  김치 ", "", "  "])
    title, content, ingredients = main._clean_post_payload(main.PostUpdate(**payload))

    assert title == "제목"
    assert content == "본문"
    assert ingredients == ["김치"]


# =========================================================
# HTTP 계층 : 실제 요청 경로로 상태 코드와 응답 스키마까지 확인
#   httpx가 없으면 이 구간만 건너뛴다. (pip install httpx)
# =========================================================
@pytest.fixture
def client(monkeypatch):
    pytest.importorskip("httpx", reason="HTTP 계층 검증에는 httpx가 필요합니다.")
    from fastapi.testclient import TestClient

    def build(fetchone=(), fetchall=(), user=OWNER):
        conn, cur = connection(monkeypatch, fetchone, fetchall)
        if user is not None:
            main.app.dependency_overrides[main._login_user] = lambda: user
            main.app.dependency_overrides[main._optional_user] = lambda: user
        return TestClient(main.app), conn, cur

    yield build
    main.app.dependency_overrides.clear()


def test_http_create_returns_201(client):
    api, _, _ = client([{"category_id": 3}, dict(POST_ROW), None, None])
    response = api.post("/posts", json=body())

    assert response.status_code == 201
    assert response.json()["user_id"] == 7


def test_http_list_returns_200(client):
    api, _, _ = client(fetchall=[dict(POST_ROW)])
    response = api.get("/posts")

    assert response.status_code == 200
    assert response.json()[0]["post_id"] == 7


def test_http_read_returns_200(client):
    api, _, cur = client([{"post_id": 7}, dict(POST_ROW), None, None], COMMENT_ROWS)
    response = api.get("/posts/7")

    assert response.status_code == 200
    assert response.json()["content"] == "검증용 본문"
    assert ran(cur, "view_count = view_count + 1")


def test_http_update_returns_200(client):
    api, _, _ = client(
        [{"user_id": 7}, {"category_id": 3}, dict(POST_ROW), None, None], COMMENT_ROWS
    )
    response = api.patch("/posts/7", json=body(title="바뀐 제목"))

    assert response.status_code == 200
    assert response.json()["user_id"] == 7


def test_http_delete_returns_200(client):
    api, _, _ = client([{"user_id": 7}])
    response = api.delete("/posts/7")

    assert response.status_code == 200
    assert response.json() == {"deleted": True, "post_id": 7}


def test_http_update_rejects_other_users_post(client):
    api, _, _ = client([{"user_id": 7}], user=STRANGER)
    response = api.patch("/posts/7", json=body())

    assert response.status_code == 403


def test_http_delete_rejects_other_users_post(client):
    api, _, _ = client([{"user_id": 7}], user=STRANGER)
    response = api.delete("/posts/7")

    assert response.status_code == 403


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("post", "/posts", body()),
        ("patch", "/posts/7", body()),
        ("delete", "/posts/7", None),
    ],
)
def test_http_write_actions_require_login(client, method, path, json_body):
    api, _, _ = client(user=None)
    response = getattr(api, method)(path, **({"json": json_body} if json_body else {}))

    assert response.status_code == 401


def test_http_guest_can_read_list(client):
    api, _, _ = client(fetchall=[dict(POST_ROW)], user=None)
    response = api.get("/posts")

    assert response.status_code == 200

import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from app import main
from app.main import PostCreate, RecipeDetail, RecipeIngredient, _clean_post
from fastapi import HTTPException

USER = SimpleNamespace(user_id=7)


def recipe_payload(**overrides):
    data = {
        "category_name": "가성비",
        "title": "김치볶음밥",
        "content": "냉장고 털이 메뉴",
        "ingredients": ["예전 태그"],
        "recipe_price": 5000,
        "calories": 650,
        "image_url": " https://img.example/a.jpg ",
        "recipe_detail": RecipeDetail(
            cook_time=15,
            servings=1,
            ingredients=[
                RecipeIngredient(name=" 김치 ", amount=" 1컵 "),
                RecipeIngredient(name="  ", amount="무시"),
                RecipeIngredient(name="밥", amount=""),
            ],
            steps=["김치를 볶는다", "  ", "밥을 넣는다"],
            tools=["프라이팬", ""],
        ),
    }
    data.update(overrides)
    return PostCreate(**data)


def test_recipe_detail_is_trimmed_and_ingredient_names_follow_detail():
    cleaned = _clean_post(recipe_payload())

    assert cleaned["image_url"] == "https://img.example/a.jpg"
    assert cleaned["ingredients"] == ["김치", "밥"]
    assert cleaned["recipe_detail"] == {
        "cook_time": 15,
        "servings": 1,
        "ingredients": [{"name": "김치", "amount": "1컵"}, {"name": "밥", "amount": ""}],
        "steps": ["김치를 볶는다", "밥을 넣는다"],
        "tools": ["프라이팬"],
    }


def test_free_board_drops_recipe_fields():
    cleaned = _clean_post(recipe_payload(category_name="자유게시판"))

    assert cleaned["title"] == "김치볶음밥"
    assert cleaned["recipe_price"] is None
    assert cleaned["calories"] is None
    assert cleaned["ingredients"] is None
    assert cleaned["recipe_detail"] is None


@pytest.mark.parametrize(
    "detail",
    [
        RecipeDetail(cook_time=-1),
        RecipeDetail(servings=0),
        RecipeDetail(steps=["단계"] * 31),
        RecipeDetail(ingredients=[RecipeIngredient(name="김치", amount="가" * 21)]),
    ],
)
def test_invalid_recipe_detail_is_rejected(detail):
    with pytest.raises(HTTPException) as error:
        _clean_post(recipe_payload(recipe_detail=detail))
    assert error.value.status_code == 400


def connection(monkeypatch, owner_row):
    conn = MagicMock()
    cur = conn.cursor.return_value
    cur.fetchone.return_value = owner_row
    monkeypatch.setattr(main, "get_conn", lambda: conn)
    return conn, cur


def test_delete_post_removes_own_post(monkeypatch):
    conn, cur = connection(monkeypatch, {"user_id": 7})

    assert main.delete_post(3, USER) == {"deleted": True, "post_id": 3}
    cur.execute.assert_any_call("DELETE FROM Post WHERE post_id = %s", (3,))
    conn.commit.assert_called_once()


@pytest.mark.parametrize("owner_row, status", [({"user_id": 8}, 403), (None, 404)])
def test_delete_post_rejects_other_or_missing_post(monkeypatch, owner_row, status):
    conn, cur = connection(monkeypatch, owner_row)

    with pytest.raises(HTTPException) as error:
        main.delete_post(3, USER)
    assert error.value.status_code == status
    conn.rollback.assert_called_once()
    assert not any("DELETE" in str(call.args[0]) for call in cur.execute.call_args_list)


def test_update_post_rejects_other_users_post(monkeypatch):
    _conn, cur = connection(monkeypatch, {"user_id": 8})

    with pytest.raises(HTTPException) as error:
        main.update_post(3, recipe_payload(), USER)
    assert error.value.status_code == 403
    assert not any("UPDATE Post" in str(call.args[0]) for call in cur.execute.call_args_list)


def test_update_post_saves_recipe_detail_json(monkeypatch):
    conn, cur = connection(monkeypatch, None)
    post_row = {
        "post_id": 3, "user_id": 7, "category_name": "가성비", "title": "김치볶음밥",
        "content": "냉장고 털이 메뉴", "author_name": "tester", "created_at": "2026-09-24 10:00:00",
        "view_count": 0, "recipe_price": 5000, "image_url": None, "ingredients": '["김치", "밥"]',
        "calories": 650, "recipe_detail": None, "like_count": 0, "avg_star": 0,
        "rating_count": 0, "comment_count": 0,
    }
    # 소유자 확인 → 카테고리 조회 → 수정 후 글 다시 읽기 → 내 좋아요·별점 순서로 응답한다.
    cur.fetchone.side_effect = [{"user_id": 7}, {"category_id": 4}, post_row, None, None]
    cur.fetchall.return_value = []

    result = main.update_post(3, recipe_payload(), USER)

    update_call = next(c for c in cur.execute.call_args_list if "UPDATE Post" in c.args[0])
    params = update_call.args[1]
    assert json.loads(params[5]) == ["김치", "밥"]
    assert json.loads(params[7])["steps"] == ["김치를 볶는다", "밥을 넣는다"]
    assert params[-1] == 3
    assert result["user_id"] == 7
    conn.commit.assert_called_once()

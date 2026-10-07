from datetime import datetime
from unittest.mock import MagicMock

import pytest
from app import chat_ai
from app.routers import chat
from fastapi import HTTPException

LEVEL = {"level": 2, "title": "견습 쌀알", "exp": 60}


def test_messages_start_with_user_and_end_with_question():
    history = [
        {"role": "assistant", "content": "잘린 답변"},
        {"role": "user", "content": "계란 요리 알려 줘"},
        {"role": "assistant", "content": "계란말이 어때요?"},
    ]
    messages = chat_ai.build_messages(history, "더 쉬운 건?")
    assert messages[0] == {"role": "user", "content": "계란 요리 알려 줘"}
    assert messages[-1] == {"role": "user", "content": "더 쉬운 건?"}
    assert len(messages) == 3


def test_history_is_limited_to_recent_messages():
    history = [
        {"role": "user" if i % 2 == 0 else "assistant", "content": str(i)} for i in range(50)
    ]
    messages = chat_ai.build_messages(history, "질문")
    assert len(messages) <= chat_ai.HISTORY_LIMIT + 1
    assert messages[0]["role"] == "user"
    assert messages[-2]["content"] == "49"


def test_user_context_lists_inventory():
    inventory = [
        {"custom_name": "양파", "quantity": 2, "unit": "개", "food_category": "vegetable"},
        {"food_name": "달걀", "quantity": 10, "unit": None, "calories": 75.0},
        {"custom_name": None, "food_name": None, "original_name": None},
    ]
    context = chat_ai.build_user_context("쌀알이", LEVEL, inventory)
    assert "Lv.2 견습 쌀알" in context
    assert "식재료함 (2개)" in context
    assert "- 양파, 2개, 분류: vegetable" in context
    assert "- 달걀, 10개, 75kcal" in context


def test_user_context_mentions_empty_inventory():
    assert "식재료함: 비어 있음" in chat_ai.build_user_context("쌀알이", LEVEL, [])


def connection(monkeypatch):
    conn = MagicMock()
    cur = conn.cursor.return_value
    monkeypatch.setattr(chat, "get_conn", lambda: conn)
    return conn, cur


@pytest.mark.parametrize("message", ["", "   ", "가" * 1001])
def test_rejects_empty_or_long_question(monkeypatch, message):
    conn, _ = connection(monkeypatch)
    with pytest.raises(HTTPException) as error:
        chat.send_message(chat.ChatRequest(message=message), user_id=1)
    assert error.value.status_code == 400
    conn.cursor.assert_not_called()


def test_requires_api_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    conn, _ = connection(monkeypatch)
    with pytest.raises(HTTPException) as error:
        chat.send_message(chat.ChatRequest(message="안녕"), user_id=1)
    assert error.value.status_code == 503
    conn.cursor.assert_not_called()


def test_saves_question_and_answer_only_after_reply(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    conn, cur = connection(monkeypatch)
    now = datetime(2026, 9, 30, 12, 0)
    cur.fetchall.side_effect = [
        [],  # 최근 대화
        [],  # 식재료함
        [
            {"message_id": 1, "role": "user", "content": "안녕", "created_at": now},
            {"message_id": 2, "role": "assistant", "content": "반가워요!", "created_at": now},
        ],
    ]
    cur.fetchone.return_value = {"user_name": "쌀알이", "exp": 0}
    cur.lastrowid = 1
    monkeypatch.setattr(chat_ai, "reply", lambda history, question, context: "반가워요!")

    result = chat.send_message(chat.ChatRequest(message=" 안녕 "), user_id=7)

    inserts = [c.args[1] for c in cur.execute.call_args_list if "INSERT" in c.args[0]]
    assert inserts == [(7, "user", "안녕"), (7, "assistant", "반가워요!")]
    assert [m["role"] for m in result["messages"]] == ["user", "assistant"]
    assert result["messages"][0]["created_at"] == now.isoformat()
    conn.commit.assert_called_once()


def test_nothing_saved_when_ai_fails(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    _, cur = connection(monkeypatch)
    cur.fetchall.return_value = []
    cur.fetchone.return_value = {"user_name": "쌀알이", "exp": 0}

    def fail(*_):
        raise ValueError("이 질문에는 답변하기 어려워요.")

    monkeypatch.setattr(chat_ai, "reply", fail)
    with pytest.raises(HTTPException) as error:
        chat.send_message(chat.ChatRequest(message="안녕"), user_id=7)
    assert error.value.status_code == 422
    assert not [c for c in cur.execute.call_args_list if "INSERT" in c.args[0]]


def gemini_response(text="답변", block_reason=None, candidates=True):
    response = MagicMock()
    response.text = text
    response.prompt_feedback = MagicMock(block_reason=block_reason) if block_reason else None
    response.candidates = [MagicMock(finish_reason="STOP")] if candidates else []
    return response


def fake_client(monkeypatch, response):
    client = MagicMock()
    client.models.generate_content.return_value = response
    monkeypatch.setattr(chat_ai.gemini, "client", lambda: client)
    return client.models.generate_content


def test_reply_sends_history_with_gemini_roles(monkeypatch):
    generate = fake_client(monkeypatch, gemini_response(" 계란말이 어때요? "))
    history = [
        {"role": "user", "content": "계란 요리"},
        {"role": "assistant", "content": "스크램블!"},
    ]
    assert chat_ai.reply(history, "다른 건?", "사용자 정보: 테스트") == "계란말이 어때요?"

    kwargs = generate.call_args.kwargs
    assert [c.role for c in kwargs["contents"]] == ["user", "model", "user"]
    assert kwargs["contents"][-1].parts[0].text == "다른 건?"
    assert kwargs["config"].system_instruction.endswith("사용자 정보: 테스트")


@pytest.mark.parametrize(
    "response",
    [gemini_response(text=None, block_reason="SAFETY"), gemini_response(candidates=False)],
)
def test_reply_raises_when_blocked(monkeypatch, response):
    fake_client(monkeypatch, response)
    with pytest.raises(ValueError):
        chat_ai.reply([], "질문", "")


def test_quota_error_becomes_429(monkeypatch):
    from google.genai import errors

    def over_quota(*_):
        raise errors.ClientError(
            429, {"error": {"message": "quota", "status": "RESOURCE_EXHAUSTED"}}
        )

    monkeypatch.setattr(chat_ai, "reply", over_quota)
    with pytest.raises(HTTPException) as error:
        chat._ask_gemini([], "질문", "")
    assert error.value.status_code == 429

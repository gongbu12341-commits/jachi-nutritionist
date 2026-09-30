# =========================================================
# 챗봇 API (로그인 필요, 대화 기록은 Chat_message 테이블에 저장)
#   GET    /chat/history : 내 대화 기록 (오래된 순)
#   POST   /chat         : 질문을 보내고 챗봇 답변을 받는다. 질문과 답변을 함께 저장한다.
#   DELETE /chat/history : 내 대화 기록 전체 삭제
# =========================================================
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from .. import chat_ai
from ..database import get_conn
from ..deps import get_current_user
from ..levels import exp_sql, level_info

router = APIRouter(prefix="/chat", tags=["chat"])

MAX_QUESTION_LENGTH = 1000
HISTORY_PAGE = 100  # 화면에 보여 주는 최근 대화 수


class ChatRequest(BaseModel):
    message: str


def _clean_message(row: dict) -> dict:
    created_at = row["created_at"]
    if isinstance(created_at, datetime):
        created_at = created_at.isoformat()
    return {
        "message_id": row["message_id"],
        "role": row["role"],
        "content": row["content"],
        "created_at": str(created_at),
    }


def _recent_messages(cur, user_id: int, limit: int) -> list[dict]:
    """최근 limit개를 오래된 순으로 돌려준다."""
    cur.execute(
        """
        SELECT message_id, role, content, created_at FROM Chat_message
        WHERE user_id = %s ORDER BY message_id DESC LIMIT %s
    """,
        (user_id, limit),
    )
    return [_clean_message(row) for row in reversed(cur.fetchall())]


def _user_context(cur, user_id: int) -> str:
    cur.execute(
        f"SELECT u.user_name, {exp_sql('u.user_id')} AS exp FROM User u WHERE u.user_id = %s",
        (user_id,),
    )
    user = cur.fetchone()
    if user is None:
        raise HTTPException(401, "다시 로그인해 주세요.")
    cur.execute(
        """
        SELECT f.food_name, i.custom_name, i.original_name, i.quantity, i.unit,
               i.food_category, f.calories
        FROM Inventory i
        LEFT JOIN Food_dictionary f ON i.food_id = f.food_id
        WHERE i.user_id = %s
        ORDER BY i.created_at DESC
    """,
        (user_id,),
    )
    return chat_ai.build_user_context(
        user["user_name"], level_info(int(user["exp"] or 0)), cur.fetchall()
    )


def _ask_gemini(history: list[dict], question: str, context: str) -> str:
    import httpx
    from google.genai import errors

    try:
        return chat_ai.reply(history, question, context)
    except errors.APIError as e:
        # 잘못된 API 키는 400(API_KEY_INVALID) 또는 401/403으로 온다.
        if e.code in (401, 403) or (e.code == 400 and "API_KEY" in str(e)):
            raise HTTPException(503, "챗봇 AI(Gemini)의 API 키가 올바르지 않습니다.") from e
        if e.code == 429:
            raise HTTPException(
                429, "챗봇 무료 사용량을 넘었어요. 잠시 후(또는 내일) 다시 시도해 주세요."
            ) from e
        if e.code == 404:
            raise HTTPException(
                503, f"챗봇 AI 모델({chat_ai.MODEL})을 찾을 수 없습니다. GEMINI_MODEL을 확인하세요."
            ) from e
        raise HTTPException(
            502, "챗봇 AI에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."
        ) from e
    except httpx.HTTPError as e:
        raise HTTPException(
            502, "챗봇 AI에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."
        ) from e
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@router.get("/history", description="내 챗봇 대화 기록(최근 100개)을 오래된 순으로 반환합니다.")
def get_history(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        return {"messages": _recent_messages(cur, user_id, HISTORY_PAGE)}
    finally:
        cur.close()
        conn.close()


@router.post(
    "",
    description=(
        "질문을 보내면 식재료함·레벨 정보를 참고한 챗봇 답변을 돌려줍니다. "
        "답변을 받은 경우에만 질문과 답변을 함께 저장합니다."
    ),
)
def send_message(body: ChatRequest, user_id: int = Depends(get_current_user)):
    question = body.message.strip()
    if not question or len(question) > MAX_QUESTION_LENGTH:
        raise HTTPException(400, f"질문은 1자에서 {MAX_QUESTION_LENGTH}자 사이로 입력해 주세요.")
    if not chat_ai.is_enabled():
        raise HTTPException(503, "챗봇을 사용하려면 서버에 GEMINI_API_KEY를 설정해야 합니다.")

    # AI 답변을 기다리는 동안 DB 연결을 붙잡지 않도록, 읽기와 저장을 나눠서 연결한다.
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        history = _recent_messages(cur, user_id, chat_ai.HISTORY_LIMIT)
        context = _user_context(cur, user_id)
    finally:
        cur.close()
        conn.close()

    answer = _ask_gemini(history, question, context)

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        saved = []
        for role, content in (("user", question), ("assistant", answer)):
            cur.execute(
                "INSERT INTO Chat_message (user_id, role, content) VALUES (%s, %s, %s)",
                (user_id, role, content),
            )
            saved.append(cur.lastrowid)
        cur.execute(
            """
            SELECT message_id, role, content, created_at FROM Chat_message
            WHERE message_id IN (%s, %s) ORDER BY message_id
        """,
            tuple(saved),
        )
        messages = [_clean_message(row) for row in cur.fetchall()]
        conn.commit()
        return {"messages": messages}
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


@router.delete("/history", description="내 챗봇 대화 기록을 모두 지웁니다.")
def clear_history(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute("DELETE FROM Chat_message WHERE user_id = %s", (user_id,))
        conn.commit()
        return {"deleted": cur.rowcount}
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()

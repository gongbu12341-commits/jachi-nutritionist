"""자취영양사 챗봇. Gemini에게 대화 기록과 사용자의 식재료함·레벨 정보를 보내 답변을 받는다.

도구 호출 없이 한 번의 요청으로 답한다. 필요한 사용자 정보(식재료함, 레벨)는
매 요청마다 시스템 안내문 뒤쪽에 붙여 보낸다.
GEMINI_API_KEY(또는 GOOGLE_API_KEY)가 설정된 경우에만 사용한다. 영수증 분석(receipt_ai.py)은
따로 Claude를 쓴다.
"""

from __future__ import annotations

import os
from functools import lru_cache

# Gemini API 무료 등급에서 쓸 수 있는 가볍고 빠른 모델. 다른 모델은 GEMINI_MODEL로 바꾼다.
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
HISTORY_LIMIT = 20  # Gemini에게 함께 보내는 최근 대화 수(질문+답변 합산)
INVENTORY_LIMIT = 80  # 식재료함이 아주 길면 최근 항목만 보낸다.

SYSTEM_PROMPT = """당신은 자취생을 위한 식단·영양 관리 웹 서비스 '자취영양사'의 챗봇 '쌀알'입니다.
요리사 모자를 쓴 쌀알 캐릭터로, 친근한 존댓말로 짧고 실용적으로 답합니다.

할 수 있는 일:
1. 영양·식단 상담: 칼로리, 영양소, 자취생이 챙기기 쉬운 균형 잡힌 식단, 간단한 다이어트 식단.
   의학적 진단이나 처방은 하지 말고, 질환·임신·알레르기처럼 전문 상담이 필요한 경우
   의사·영양사 상담을 권하세요.
2. 식재료함 기반 레시피 추천: 아래 '사용자 정보'의 식재료함에 있는 재료를 우선 활용하고,
   부족한 재료는 따로 알려 주세요.
   자취방 기준(1인분, 전자레인지·프라이팬 정도, 30분 이내)을 기본으로 합니다.
3. 앱 사용 안내: 아래 '앱 기능'을 바탕으로 설명하고, 없는 기능을 지어내지 마세요.

앱 기능:
- 홈: 마트 영수증 사진을 올리면 구매한 식재료를 인식해 식재료함에 저장할 수 있습니다. (로그인 필요)
- 식재료함: 저장한 재료를 분류별로 보고, 직접 추가·수정·삭제할 수 있습니다.
  가진 재료로 만들 수 있는 레시피도 보여 줍니다.
- 커뮤니티: 비건식·다이어트·맛·가성비 레시피 게시판과 자유게시판이 있습니다.
  레시피 글에는 재료, 예상 비용, 칼로리, 조리 순서를 적을 수 있고
  좋아요·별점·댓글을 남길 수 있습니다.
- 적정가 한도: 상단 메뉴에서 예산을 정하면 그 금액 이하로 만들 수 있는 레시피를 찾아 줍니다.
- 레벨: 쌀알 캐릭터가 Lv.1 새싹 쌀알(0) → Lv.2 견습 쌀알(50) → Lv.3 요리사 쌀알(150)
  → Lv.4 셰프 쌀알(400) → Lv.5 마스터 셰프(1000 EXP)로 성장합니다.
  경험치: 게시글 작성 +10, 내 글이 받은 좋아요 +2, 내 글이 받은 별점 ★5 +5 / ★4 +3,
  하루 한 번 출석 +5.
  본인이 누른 좋아요·별점은 세지 않고, 글을 지우면 그 글로 얻은 경험치도 빠집니다.
- 마이페이지: 레벨과 활동별 경험치 확인, 닉네임·이메일·비밀번호 변경, 회원 탈퇴.
- 오른쪽 위 버튼으로 다크 모드를 켜고 끌 수 있습니다.

답변 형식:
- 채팅 말풍선에 그대로 표시되므로 제목(#), 표, 굵은 글씨 같은 마크다운은 쓰지 마세요.
  목록이 필요하면 줄마다 '- ' 또는 '1.'로 시작하세요.
- 보통 3~8줄 안으로 답하고, 레시피는 재료와 순서를 간단히 적으세요.
- 서비스와 관계없는 요청에는 짧게 답한 뒤 식단·요리 이야기로 자연스럽게 돌아오세요."""


@lru_cache(maxsize=1)
def _client():
    from google import genai
    from google.genai import types

    # API 키는 환경 변수(GOOGLE_API_KEY 우선, 없으면 GEMINI_API_KEY)에서 읽는다.
    return genai.Client(http_options=types.HttpOptions(timeout=60_000))


def is_enabled() -> bool:
    return bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))


def _item_line(item: dict) -> str:
    name = item.get("custom_name") or item.get("food_name") or item.get("original_name") or ""
    parts = [name.strip()]
    quantity = item.get("quantity")
    if quantity:
        parts.append(f"{quantity}{item.get('unit') or '개'}")
    if item.get("food_category"):
        parts.append(f"분류: {item['food_category']}")
    if item.get("calories"):
        parts.append(f"{float(item['calories']):g}kcal")
    return "- " + ", ".join(p for p in parts if p)


def build_user_context(user_name: str, level: dict, inventory: list[dict]) -> str:
    """시스템 프롬프트 뒤에 붙이는 사용자 정보. 요청할 때마다 새로 만든다."""
    lines = [
        "사용자 정보:",
        f"- 닉네임: {user_name}",
        f"- 레벨: Lv.{level['level']} {level['title']} (누적 {level['exp']} EXP)",
    ]
    items = [item for item in inventory if _item_line(item) != "- "][:INVENTORY_LIMIT]
    if items:
        lines.append(f"- 식재료함 ({len(items)}개):")
        lines.extend("  " + _item_line(item) for item in items)
    else:
        lines.append("- 식재료함: 비어 있음 (영수증 업로드나 직접 추가를 안내할 수 있습니다)")
    return "\n".join(lines)


def build_messages(history: list[dict], question: str) -> list[dict]:
    """DB의 대화 기록(오래된 순)과 새 질문을 요청용 대화 목록으로 바꾼다.

    대화는 항상 사용자 질문으로 시작해야 하므로, 잘린 기록 앞쪽의 답변은 버린다.
    """
    recent = history[-HISTORY_LIMIT:]
    while recent and recent[0]["role"] != "user":
        recent = recent[1:]
    messages = [{"role": m["role"], "content": m["content"]} for m in recent]
    messages.append({"role": "user", "content": question})
    return messages


def reply(history: list[dict], question: str, user_context: str) -> str:
    from google.genai import types

    contents = [
        types.Content(
            # Gemini는 답변 쪽 역할 이름으로 'assistant' 대신 'model'을 쓴다.
            role="model" if m["role"] == "assistant" else "user",
            parts=[types.Part.from_text(text=m["content"])],
        )
        for m in build_messages(history, question)
    ]
    response = _client().models.generate_content(
        model=MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=f"{SYSTEM_PROMPT}\n\n{user_context}",
            max_output_tokens=4096,
        ),
    )

    feedback = response.prompt_feedback
    candidate = response.candidates[0] if response.candidates else None
    if (feedback and feedback.block_reason) or candidate is None:
        raise ValueError("이 질문에는 답변하기 어려워요. 다른 질문을 해 주세요.")
    text = (response.text or "").strip()
    if not text:
        if candidate.finish_reason == types.FinishReason.MAX_TOKENS:
            raise ValueError("답변이 너무 길어 중간에 끊겼어요. 질문을 나눠서 해 주세요.")
        raise ValueError("이 질문에는 답변하기 어려워요. 다른 질문을 해 주세요.")
    return text

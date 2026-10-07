"""챗봇(chat_ai.py)과 영수증 분석(receipt_ai.py)이 함께 쓰는 Gemini 연결 설정.

GEMINI_API_KEY(또는 GOOGLE_API_KEY)가 설정된 경우에만 사용한다.
"""

from __future__ import annotations

import os
from functools import lru_cache

import httpx
from fastapi import HTTPException
from google.genai import errors

# Gemini API 무료 등급에서 쓸 수 있는 가볍고 빠른 모델. 다른 모델은 GEMINI_MODEL로 바꾼다.
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

# 라우터에서 except로 잡아 http_error()로 바꿀 오류들
ERRORS = (errors.APIError, httpx.HTTPError)


@lru_cache(maxsize=1)
def client():
    from google import genai
    from google.genai import types

    # API 키는 환경 변수(GOOGLE_API_KEY 우선, 없으면 GEMINI_API_KEY)에서 읽는다.
    return genai.Client(http_options=types.HttpOptions(timeout=90_000))


def is_enabled() -> bool:
    return bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))


def http_error(error: Exception, feature: str) -> HTTPException:
    """Gemini 호출 오류를 사용자에게 보여 줄 HTTP 오류로 바꾼다.

    feature: 오류 문구에 넣을 기능 이름 (예: '챗봇', '영수증 분석')
    """
    if isinstance(error, errors.APIError):
        # 잘못된 API 키는 400(API_KEY_INVALID) 또는 401/403으로 온다.
        if error.code in (401, 403) or (error.code == 400 and "API_KEY" in str(error)):
            return HTTPException(503, f"{feature} AI(Gemini)의 API 키가 올바르지 않습니다.")
        if error.code == 429:
            return HTTPException(
                429, f"{feature} 무료 사용량을 넘었어요. 잠시 후(또는 내일) 다시 시도해 주세요."
            )
        if error.code == 404:
            return HTTPException(
                503, f"Gemini 모델({MODEL})을 찾을 수 없습니다. GEMINI_MODEL을 확인하세요."
            )
    return HTTPException(502, f"{feature} AI에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.")

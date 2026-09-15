"""라우터에서 공통으로 사용하는 인증 의존성."""

from fastapi import Depends, HTTPException

from .security import get_current_user as get_authenticated_user


def get_current_user(user=Depends(get_authenticated_user)) -> int:
    """유효한 JWT의 사용자 ID를 반환하고, 인증 실패 시 401을 보낸다."""
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="로그인이 필요합니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user.user_id

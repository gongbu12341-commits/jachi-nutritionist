# 🚧 개발용 임시 인증 (auth 담당의 JWT 검증이 완성되면 이 함수만 교체)
#
#   지금은 요청 헤더 X-Dev-User-Id 값을 그대로 user_id로 신뢰한다.
#   (실서비스에서는 절대 이렇게 하면 안 됨 — 토큰을 검증해서 user_id를 꺼내야 함)
from fastapi import Header

def get_current_user(x_dev_user_id: int | None = Header(default=None)) -> int:
    # 헤더가 없으면 1번 유저로 간주 (Swagger에서 바로 테스트 가능하게)
    return x_dev_user_id or 1

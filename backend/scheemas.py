# =========================================================
# 프론트에서 보내는 데이터가 어떤 모양인지 정해두는 파일
# =========================================================

from pydantic import BaseModel


class SignupRequest(BaseModel):
    user_name: str
    user_email: str
    user_password: str


class LoginRequest(BaseModel):
    user_email: str
    user_password: str


class UserUpdateRequest(BaseModel):
    user_name: str = None
    user_email: str = None


class PasswordUpdateRequest(BaseModel):
    current_password: str
    new_password: str


# 비밀번호 찾기 요청
class ResetPasswordRequest(BaseModel):
    user_email: str
    user_name: str
"""비밀번호 해시, JWT 발급·검증, 임시 비밀번호 생성."""

import os
import secrets
import string
from datetime import UTC, datetime, timedelta

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from . import models
from .database import get_db

SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY:
    SECRET_KEY = secrets.token_urlsafe(32)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24시간

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def hash_password(password):
    return pwd_context.hash(password)


def check_password(password, hashed_password):
    is_same = pwd_context.verify(password, hashed_password)
    return is_same


def make_token(user_id):
    expire_time = datetime.now(UTC) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    data = {"sub": str(user_id), "exp": expire_time}
    token = jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)
    return token


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
    except (JWTError, TypeError, ValueError):
        return None

    if user_id is None:
        return None

    try:
        numeric_user_id = int(user_id)
    except (TypeError, ValueError):
        return None

    return (
        db.query(models.User)
        .filter(
            models.User.user_id == numeric_user_id,
            models.User.deleted_at.is_(None),
        )
        .first()
    )


# 비밀번호 재설정용 영문·숫자 임시 비밀번호를 만든다.
def make_temp_password():
    letters_and_numbers = string.ascii_letters + string.digits
    temp_password = ""
    for _ in range(8):
        temp_password += secrets.choice(letters_and_numbers)
    return temp_password

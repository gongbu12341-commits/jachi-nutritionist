# =========================================================
# 비밀번호 암호화하기, JWT 토큰 만들고 확인하기
# =========================================================

from datetime import datetime, timedelta
from jose import jwt
from passlib.context import CryptContext
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import random
import string

from .database import get_db
from . import models

SECRET_KEY = "jachi-nutritionist-secret-key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24시간

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")


def hash_password(password):
    return pwd_context.hash(password)


def check_password(password, hashed_password):
    is_same = pwd_context.verify(password, hashed_password)
    return is_same


def make_token(user_id):
    expire_time = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    data = {"sub": str(user_id), "exp": expire_time}
    token = jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)
    return token


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
    except:
        return None

    if user_id is None:
        return None

    all_users = db.query(models.User).all()

    found_user = None
    for user in all_users:
        if user.user_id == int(user_id) and user.deleted_at is None:
            found_user = user

    return found_user


# 비밀번호 찾기용 임시 비밀번호 만드는 함수 (영문+숫자 8자리)
def make_temp_password():
    letters_and_numbers = string.ascii_letters + string.digits
    temp_password = ""
    for i in range(8):
        temp_password += random.choice(letters_and_numbers)
    return temp_password
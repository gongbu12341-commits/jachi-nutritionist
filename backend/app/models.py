# =========================================================
# User 테이블 모양을 파이썬 클래스로 만든 것
# =========================================================

from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from .database import Base


class User(Base):
    __tablename__ = "User"

    user_id = Column(Integer, primary_key=True, autoincrement=True)
    user_name = Column(String(45), nullable=False)
    user_password = Column(String(255), nullable=False)
    user_email = Column(String(100), nullable=False, unique=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    deleted_at = Column(DateTime, nullable=True)  # 값이 없으면 정상 회원, 값이 있으면 탈퇴한 회원
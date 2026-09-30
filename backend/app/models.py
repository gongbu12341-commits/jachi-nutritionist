# =========================================================
# User 테이블 모양을 파이썬 클래스로 만든 것
# =========================================================

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Text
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


class UserAttendance(Base):
    """하루 1행씩 쌓이는 출석 기록. 레벨 경험치 계산에 쓴다. (서버 시작 시 자동 생성)"""

    __tablename__ = "User_attendance"

    user_id = Column(Integer, ForeignKey("User.user_id", ondelete="CASCADE"), primary_key=True)
    attend_date = Column(Date, primary_key=True)
    created_at = Column(DateTime, server_default=func.now())


class ChatMessage(Base):
    """챗봇 대화 기록. 질문(user)과 답변(assistant)을 한 행씩 쌓는다. (서버 시작 시 자동 생성)"""

    __tablename__ = "Chat_message"

    message_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(
        Integer, ForeignKey("User.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    role = Column(String(10), nullable=False)  # 'user' 또는 'assistant'
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

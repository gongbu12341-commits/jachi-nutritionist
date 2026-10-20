# =========================================================
# User 테이블 모양을 파이썬 클래스로 만든 것
# =========================================================

from sqlalchemy import Column, Date, DateTime, ForeignKey, Index, Integer, String, Text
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


class UserBudget(Base):
    """회원별 한 달 식비 예산. 1인 1행. (서버 시작 시 자동 생성)"""

    __tablename__ = "User_budget"

    user_id = Column(Integer, ForeignKey("User.user_id", ondelete="CASCADE"), primary_key=True)
    monthly_budget = Column(Integer, nullable=False)  # 원 단위
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class FoodExpense(Base):
    """식재료를 살 때 쓴 돈 기록. 식재료함에서 재료를 지워도 지출은 남는다. (서버 시작 시 자동 생성)

    inventory_id는 어느 식재료함 항목에서 생긴 지출인지 가리킨다. 가격을 고치면 같이 고치고,
    재료를 지우면 그대로 둔다. (Inventory는 ORM 모델이 아니어서 FK 대신 인덱스만 둔다)
    """

    __tablename__ = "Food_expense"
    __table_args__ = (Index("idx_expense_user_spent", "user_id", "spent_at"),)

    expense_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("User.user_id", ondelete="CASCADE"), nullable=False)
    inventory_id = Column(Integer, nullable=True, index=True)
    item_name = Column(String(150), nullable=True)
    food_category = Column(String(20), nullable=False, default="other")
    amount = Column(Integer, nullable=False, default=0)  # 원 단위
    spent_at = Column(DateTime, nullable=False)  # 한국 시간 기준

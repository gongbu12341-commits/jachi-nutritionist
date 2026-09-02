# =========================================================
# DB 연결 설정
# =========================================================

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# 아이디, 비밀번호는 본인 MySQL 계정에 맞게 바꾸기
DATABASE_URL = "mysql+pymysql://root:1234@localhost:3306/jachi_nutritionist"

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()


# DB랑 연결을 열었다가 다 쓰면 닫아주는 함수
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
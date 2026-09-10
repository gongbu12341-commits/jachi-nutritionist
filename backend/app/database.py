# =========================================================
# DB 연결 설정
#   - SQLAlchemy(ORM)   : User 등 모델 기반 접근 (auth 담당)
#   - mysql-connector    : raw SQL 접근 (inventory / ocr 담당)
#   - 접속 정보는 .env 한 곳에서만 관리한다 (아이디/비번/호스트/DB명)
# =========================================================
import os
from pathlib import Path
from dotenv import load_dotenv

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from mysql.connector import pooling

# .env는 backend/ 폴더(= app/의 상위)에 둔다. 위치가 바뀌어도 확실히 읽도록 경로를 지정.
_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(_ENV_PATH)  # backend/.env 를 읽어온다

# ── 접속 정보 (.env가 없으면 아래 기본값 사용) ───────────────
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "3306")
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "jachi_nutritionist")


# =========================================================
# 1) SQLAlchemy (ORM) - auth 등에서 사용
# =========================================================
DATABASE_URL = (
    f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    "?charset=utf8mb4"
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()


# DB랑 연결을 열었다가 다 쓰면 닫아주는 함수
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# =========================================================
# 2) mysql-connector 직접 연결 (raw SQL용 - inventory / ocr)
#    커넥션 풀은 "처음 필요할 때" 만든다(lazy).
#    → import 시점에 MySQL이 떠 있지 않아도 앱이 뜰 수 있게 하기 위함.
# =========================================================
DB_CONFIG = {
    "host": DB_HOST,
    "port": int(DB_PORT),
    "user": DB_USER,
    "password": DB_PASSWORD,
    "database": DB_NAME,
    "charset": "utf8mb4",
}

_pool = None  # 최초 get_conn() 호출 시 생성


def get_conn():
    """요청마다 풀에서 커넥션을 하나 빌려온다. 다 쓰면 conn.close()로 반납."""
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name="jachi_pool", pool_size=5, **DB_CONFIG
        )
    return _pool.get_connection()

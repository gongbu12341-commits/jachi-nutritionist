"""SQLAlchemy 세션과 mysql-connector 연결 풀 설정."""

import os
from pathlib import Path

from dotenv import load_dotenv
from mysql.connector import pooling
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# 실행 위치와 무관하게 backend/.env를 읽는다.
_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(_ENV_PATH)

# 로컬 개발용 기본값. 배포 환경에서는 환경 변수로 덮어쓴다.
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "3306")
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "jachi_nutritionist")

# 클라우드 MySQL(TiDB Cloud 등)은 보안 연결(SSL)을 요구한다. 로컬 MySQL은 기본값(false) 그대로 둔다.
# 인증서는 공인 인증서 묶음(certifi)을 쓴다.
# 서비스가 따로 준 CA 파일이 있으면 DB_SSL_CA에 그 경로를 넣는다.
DB_SSL = os.getenv("DB_SSL", "false").strip().lower() in ("1", "true", "yes")
DB_SSL_CA = os.getenv("DB_SSL_CA", "")


def _ssl_ca_path() -> str:
    if DB_SSL_CA:
        return DB_SSL_CA
    import certifi

    return certifi.where()


# =========================================================
# 1) SQLAlchemy (ORM) - auth 등에서 사용
# =========================================================
DATABASE_URL = URL.create(
    "mysql+pymysql",
    username=DB_USER,
    password=DB_PASSWORD,
    host=DB_HOST,
    port=int(DB_PORT),
    database=DB_NAME,
    query={"charset": "utf8mb4"},
)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    # 클라우드 DB는 오래 쉬는 연결을 끊으므로 5분마다 새 연결로 바꾼다.
    pool_recycle=300,
    connect_args={"ssl": {"ca": _ssl_ca_path(), "check_hostname": True}} if DB_SSL else {},
)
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
if DB_SSL:
    DB_CONFIG.update(ssl_ca=_ssl_ca_path(), ssl_verify_cert=True, ssl_verify_identity=True)

_pool = None  # 최초 get_conn() 호출 시 생성


def get_conn():
    """요청마다 풀에서 커넥션을 하나 빌려온다. 다 쓰면 conn.close()로 반납."""
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(pool_name="jachi_pool", pool_size=5, **DB_CONFIG)
    return _pool.get_connection()

# =========================================================
# 서버 시작하는 파일
# =========================================================
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import engine, Base
from .routers import auth, inventory, ocr

# 테이블이 없으면 만들어줌 (User 등 ORM 모델 기준).
# MySQL이 아직 안 떠 있어도 서버 프로세스 자체는 뜨도록 감싼다.
try:
    Base.metadata.create_all(bind=engine)
except Exception as e:  # noqa: BLE001
    print(f"[경고] DB 초기화(create_all) 실패 - MySQL이 실행 중인지 확인하세요: {e}")

app = FastAPI(title="자취생 영양사 API")

# 프론트엔드(React)에서 요청 보낼 수 있게 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(inventory.router, prefix="/api")
app.include_router(ocr.router, prefix="/api")


@app.get("/")
def read_root():
    return {"message": "자취생 영양사 백엔드 서버가 정상적으로 실행 중입니다!"}

# =========================================================
# 서버 시작하는 파일
# =========================================================
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers import auth, inventory

# 테이블이 없으면 만들어줌
Base.metadata.create_all(bind=engine)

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
app.include_router(inventory.router)

@app.get("/")
def read_root():
    return {"message": "자취생 영양사 백엔드 서버가 정상적으로 실행 중입니다!"}
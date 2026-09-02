from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.comment import router as comment_router


app = FastAPI(
    title="자취영양사 API",
    version="1.0.0",
    description="댓글 CRUD 연습 API",
)

# React 개발 서버의 API 접근을 허용한다.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 댓글 API를 FastAPI 애플리케이션에 등록한다.
app.include_router(comment_router)


@app.get("/", tags=["System"])
def root():
    return {"message": "API 서버가 동작 중입니다."}


@app.get("/server-status", tags=["System"])
def health_check():
    return {"status": "running"}

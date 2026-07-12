from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# FastAPI 앱 생성
app = FastAPI(
    title="자취생 영양사 API",
    description="자취생을 위한 식단 및 영양 관리 서비스 백엔드 API입니다.",
    version="1.0.0"
)

# CORS 설정 (React 프론트엔드와 통신하기 위해 필수!)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 개발 단계에서는 모든 접근 허용 (나중에 프론트엔드 주소로 변경)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 서버가 잘 켜졌는지 확인하는 테스트용 주소(엔드포인트)
@app.get("/")
def read_root():
    return {"message": "자취생 영양사 백엔드 서버가 정상적으로 실행 중입니다! 🚀"}
# 자취영양사 (jachi-nutritionist)

영수증을 OCR로 분석해 식재료와 영양소를 자동 등록하고, 누적 영양소를 분석해주는
자취생용 웹 앱. React(프론트) + FastAPI(백엔드) + MySQL.

## 📂 프로젝트 구조

```
jachi-clean/
├─ backend/
│  ├─ app/                    # FastAPI 앱 패키지
│  │  ├─ main.py              # 진입점 (uvicorn app.main:app)
│  │  ├─ database.py          # DB 연결 (SQLAlchemy + mysql-connector 풀)
│  │  ├─ deps.py              # 공통 의존성 (임시 인증 X-Dev-User-Id)
│  │  ├─ security.py          # JWT 발급/검증, 비밀번호 해시
│  │  ├─ crud.py              # User 관련 DB 조작
│  │  ├─ models.py            # SQLAlchemy 모델
│  │  ├─ schemas.py           # 요청/응답 Pydantic 스키마
│  │  ├─ ocr.py               # 영수증 OCR 파서 엔진 (easyocr)
│  │  ├─ ingredients_data.json# 식품 사전 원본 데이터
│  │  └─ routers/             # API 엔드포인트
│  │     ├─ auth.py           #   /api/auth/*, /api/users/*
│  │     ├─ inventory.py      #   /api/inventory/*
│  │     └─ ocr.py            #   /api/ocr/analyze
│  ├─ .env                    # DB 접속 정보 (여기서 한 곳만 관리)
│  ├─ requirements.txt
│  └─ docs/                   # API 명세 문서
├─ db/
│  ├─ jachi_nutritionist_schema.sql   # 테이블 스키마
│  ├─ seed_food_dictionary.py         # 식품 사전(3천여건) 적재 스크립트
│  └─ samples/                        # 예시 영수증 이미지
└─ frontend/
   └─ src/
      ├─ main.jsx / App.jsx / index.css
      ├─ pages/               # 화면 단위 (Home, Login, MyPage, CommunityBoard ...)
      ├─ components/          # 재사용 UI (Navbar, UploadCard, OcrResult, NoticeModal ...)
      ├─ api/api.js           # 백엔드 통신 레이어
      ├─ hooks/               # 커스텀 훅 (useAuthGuard)
      ├─ utils/               # 유틸 함수
      └─ mocks/               # 게시판 mock 데이터 (백엔드 미구현 부분)
```

## 🚀 실행 방법

### 최초 1회 준비
```bash
# 1) MySQL 실행 후 스키마 생성
mysql -u root -p < db/jachi_nutritionist_schema.sql

# 2) 백엔드 패키지 설치
cd backend
pip install -r requirements.txt

# 3) 식품 사전 적재 (OCR 영양소 매칭에 필요)
cd ..
python db/seed_food_dictionary.py

# 4) 프론트 패키지 설치
cd frontend
npm install
```

### 매번 실행 (터미널 2개 + MySQL)
```bash
# 터미널 1 — 백엔드  (backend 폴더에서)
cd backend
uvicorn app.main:app --reload        # http://127.0.0.1:8000, 문서: /docs

# 터미널 2 — 프론트
cd frontend
npm run dev                           # http://localhost:5173
```

## ⚙️ 설정 시 주의
- **`backend/.env`**: DB 접속 정보(host/port/user/password/db)를 여기서 관리합니다.
  본인 MySQL 비밀번호에 맞게 `DB_PASSWORD`를 수정하세요.
- **`app/security.py`의 `SECRET_KEY`**: 여러 명이 함께 쓸 경우 모두 같은 값으로 맞춰야
  서로의 토큰 인증이 정상 동작합니다.

## 📝 참고
- 회원가입/로그인, OCR→식재료함, 영양소 분석은 실제 백엔드+DB로 동작합니다.
- 게시판(커뮤니티)은 아직 백엔드 API가 없어 `src/mocks/`의 mock으로 동작합니다.

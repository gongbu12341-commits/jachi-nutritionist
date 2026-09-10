# 자취영양사 (jachi-nutritionist)

영수증을 OCR로 분석해 식재료와 영양소를 자동 등록하고, 누적 영양소를 분석해주는
자취생용 웹 앱. React(프론트) + FastAPI(백엔드) + MySQL.

## 3차 댓글 기능 구현

현재 소스에 구현된 댓글 기능과 관련 작업을 정리합니다.

### 댓글 API 및 데이터 저장

| 기능 | API | 동작 및 권한 |
| --- | --- | --- |
| 목록 조회 | `GET /posts/{post_id}/comments` | 비로그인 조회 가능, 작성 시각·댓글 ID 순으로 정렬 |
| 댓글 작성 | `POST /posts/{post_id}/comments` | 로그인 필수, 로그인한 회원을 작성자로 저장 |
| 댓글 수정 | `PATCH /comments/{comment_id}` | 로그인 필수, 본인이 작성한 댓글만 수정 |
| 댓글 삭제 | `DELETE /comments/{comment_id}` | 로그인 필수, 본인이 작성한 댓글만 삭제 |

- 작성·수정 요청은 `{"content": "댓글 내용"}` 형식이며, 앞뒤 공백을 제거한 뒤 1~500자인지 검사합니다. 본문 중간의 공백은 유지됩니다.
- 작성·수정·삭제 요청은 `Authorization: Bearer <로그인 토큰>`으로 인증합니다. 다른 회원의 댓글 수정·삭제는 403, 존재하지 않는 대상은 404로 처리합니다.
- 댓글은 MySQL `Comment` 테이블에 저장하고 `User` 테이블과 연결해 작성자 정보를 조회합니다. 응답에는 `comment_id`, `user_id`, `user_name`, `content`, `created_at`을 포함합니다.
- DB 변경은 트랜잭션으로 처리합니다. 오류 시 롤백하고, 댓글 작성 시 게시글 행 잠금, 수정·삭제 시 댓글 행 잠금을 사용합니다.
- 게시글 상세 응답에 댓글 목록을 포함하고, 게시글 목록·상세의 `comment_count`는 DB에서 실제 댓글 수를 계산합니다.

### 프론트엔드 연결 및 사용자 흐름

- `frontend/src/api/api.js`에 댓글 조회·작성·수정·삭제 요청과 로그인 토큰 전달, 입력 검사, 서버 오류 안내를 연결했습니다.
- `frontend/src/pages/RecipeDetail.jsx`에서 댓글 작성자·내용·작성 시각을 표시하고, 본인 댓글에만 수정·삭제 버튼을 표시합니다. 서버에서도 작성자 권한을 별도로 검사합니다.
- 댓글을 화면 안에서 수정하거나 수정을 취소할 수 있으며, 삭제는 확인 대화상자를 거칩니다. 성공한 요청의 결과를 댓글 목록에 반영합니다.
- 댓글 등록 중에는 입력과 등록 버튼을 비활성화하고, 버튼 클릭·Enter 연속 입력으로 인한 중복 요청을 방지합니다. 한글 조합을 확정하는 Enter는 등록으로 처리하지 않습니다.
- 등록·수정 실패 시 입력 내용을 유지하고 오류를 안내합니다. 게시글 조회 실패 시에는 재시도 버튼을 제공합니다.
- 댓글 등록과 게시글 조회는 이전 게시글에서 늦게 도착한 응답이 현재 화면에 반영되지 않도록 구분합니다.
- 관련 게시판 기능으로 게시글 저장, 사용자별 좋아요 토글, 별점 등록·변경·취소를 MySQL과 연결하고 댓글·좋아요·별점 집계를 각각 계산합니다.

### 검토 결과 (2026-09-11)

- Python 소스 14개: AST 문법 검사 통과.
- 프론트엔드 `npm run build`: 통과.
- 프론트엔드 `npm run lint`: 오류 0개, `Home.jsx`의 `react-hooks/set-state-in-effect` 경고 1개.
- 이번 검토에서는 실제 MySQL 및 브라우저를 통한 댓글 작성·수정·삭제 통합 실행은 수행하지 않았습니다. 아래 확인 절차로 별도 검증해야 합니다.
- 댓글 수정·삭제 처리에는 등록 처리와 같은 페이지 전환 응답 구분이 없습니다. 요청 중 다른 게시글로 이동하는 경우의 상태 처리는 추가 검토 대상입니다.
- 업로드 준비 과정에서는 애플리케이션 소스를 수정하지 않고 이 README의 설명만 갱신했습니다.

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
      └─ mocks/               # 예전 화면의 예시 데이터 보존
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
- 게시글·댓글·좋아요·별점 API는 `backend/app/main.py`에 있습니다. 기존 MySQL 테이블에 저장하므로 새로고침하거나 서버를 다시 시작해도 데이터가 남습니다.
- 프론트엔드 게시판은 `/posts` API를 사용합니다. 예전에 표시되던 Mock 게시글은 예시 자료이므로 실제 DB에 자동으로 옮기지 않습니다.
- 댓글은 `GET /posts/{post_id}/comments`로 조회하고, `POST /posts/{post_id}/comments`로 작성합니다. 작성할 때는 로그인 토큰과 `{"content": "댓글 내용"}`을 보냅니다.
- 댓글 작성자는 로그인한 회원으로 정하며, 댓글은 앞뒤 공백을 제거한 뒤 1~500자로 입력합니다. 게시글 목록과 상세 화면의 댓글 개수는 DB에서 계산합니다.
- 기존 화면 배치와 함수 이름을 유지했습니다. 댓글을 저장하는 동안 중복 전송을 막고, 저장에 실패하면 입력한 내용을 남깁니다.

### 댓글 기능 확인 방법
1. `backend/.env`의 MySQL 접속 정보를 확인하고 기존 스키마의 `User`, `Category`, `Post`, `Comment`, `Post_like`, `Post_rating` 테이블을 준비합니다.
2. 서버와 프론트엔드를 실행한 뒤 회원가입·로그인합니다.
3. 커뮤니티에서 게시글을 작성하고 댓글을 등록합니다.
4. 새로고침하거나 서버를 다시 실행한 뒤 같은 게시글의 댓글과 개수를 확인합니다.
5. 본인 댓글을 수정하고 새로고침 후 내용이 유지되는지 확인합니다. 수정 취소 시 기존 내용이 유지되는지도 확인합니다.
6. 본인 댓글을 삭제하고 상세 화면과 게시글 목록의 댓글 개수가 반영되는지 확인합니다.
7. 다른 계정에서는 해당 댓글의 수정·삭제 버튼이 표시되지 않고, 직접 API를 호출해도 403 응답이 오는지 확인합니다.
8. 비로그인 작성·수정·삭제, 빈 댓글, 500자 초과, 존재하지 않는 게시글·댓글 요청이 거절되는지 확인합니다.

설치된 프로젝트 가상환경을 사용할 때는 프로젝트 루트에서 `.venv\Scripts\Activate.ps1`을 실행한 뒤 위 실행 명령을 사용합니다. 댓글 기능에는 OCR 패키지가 필요하지 않지만, 영수증 분석에는 기존 OCR 패키지가 별도로 필요합니다.

현재 배포 소스에는 `backend/tests/test_comments.py`가 포함되어 있지 않습니다. 위 확인 절차는 수동 검증 안내이며, 자동 테스트 통과를 의미하지 않습니다.

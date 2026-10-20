# 자취영양사

영수증 사진을 찍으면 식재료가 자동으로 등록되고, 보유 재료의 영양 정보와 커뮤니티 레시피를 함께 관리하는 웹 앱입니다.
식재료함을 참고해 레시피를 추천하고 식단 상담을 해 주는 챗봇(쌀알)도 있습니다.

| 영역 | 기술 |
|------|------|
| 프론트엔드 | React 19, Vite, Tailwind CSS, PWA (휴대폰 홈 화면에 앱으로 설치) |
| 백엔드 | FastAPI, SQLAlchemy, MySQL 8 |
| 영수증 분석 | Google Gemini 이미지 인식 (API 키가 없으면 로컬 OCR(RapidOCR)로 동작) |
| 챗봇 | Google Gemini (API 키가 없으면 챗봇만 꺼짐) |
| 식비·영양 관리 | 한 달 식비 예산 대비 지출·하루 권장 식비, 탄단지 에너지 비율, 규칙 기반 예산·영양·가성비 조언 (`app/budget.py`) |

---

## 프로젝트 구조

```text
jachi-nutritionist/
├── backend/                         # FastAPI 서버
│   ├── app/
│   │   ├── main.py                  # 앱 시작점 + 커뮤니티(게시글·댓글·좋아요·별점) API
│   │   ├── routers/
│   │   │   ├── auth.py              # 회원가입·로그인·비밀번호 찾기·회원 정보
│   │   │   ├── inventory.py         # 식재료함 조회·저장·수정·삭제
│   │   │   ├── ocr.py               # 영수증 분석, 분석 내역
│   │   │   ├── levels.py            # 회원 레벨·출석 체크
│   │   │   └── chat.py              # 챗봇 질문·대화 기록
│   │   ├── gemini.py                # Gemini 연결 설정·오류 처리 (챗봇·영수증 공통)
│   │   ├── chat_ai.py               # 챗봇 안내문(프롬프트) + Gemini 호출
│   │   ├── levels.py                # 레벨·경험치 규칙
│   │   ├── receipt_ai.py            # Gemini로 영수증 읽기 (기본 분석 엔진)
│   │   ├── ocr.py                   # 영수증 표 파서 (+ EasyOCR 엔진)
│   │   ├── ocr_rapid.py             # RapidOCR 영수증 분석 (API 키 없을 때 예비용)
│   │   ├── food_categories.py       # 재료 이름 → 채소·육류 등 대분류
│   │   ├── database.py              # DB 연결 (.env 사용)
│   │   ├── security.py / deps.py    # 비밀번호 해시, JWT 인증
│   │   ├── models.py / crud.py      # 회원 테이블 ORM
│   │   ├── schemas.py               # 요청·응답 데이터 형식
│   │   └── ingredients_data.json    # 식품 영양 사전 원본 (시드용)
│   ├── tests/                       # pytest (DB 없이 실행 가능)
│   ├── docs/api-spec.html           # API 명세 문서
│   ├── .env.example                 # 환경 변수 견본 → .env로 복사해서 사용
│   ├── requirements.txt             # 서버 실행용 패키지 (배포에서는 이것만 설치)
│   ├── requirements-ocr.txt         # 로컬 OCR 엔진 (무거워서 분리, 로컬 개발에서만)
│   └── requirements-dev.txt         # 위 두 개 + 테스트·린트 도구
│
├── frontend/                        # React 앱
│   ├── vite.config.js               # 빌드 설정 + PWA(앱 이름·아이콘·캐시)
│   ├── pwa-assets.config.js         # 로고 → 앱 아이콘 생성 설정 (`npm run icons`)
│   ├── vercel.json                  # 프론트엔드 배포 설정 (Vercel)
│   ├── public/                      # 로고(favicon.svg)와 앱 아이콘 PNG
│   └── src/
│       ├── main.jsx / App.jsx       # 시작점, 라우팅
│       ├── api/api.js               # 백엔드 호출 함수 모음
│       ├── pages/                   # 화면 단위 (Home, Inventory, CommunityBoard, Login ...)
│       ├── components/              # 재사용 컴포넌트 (Navbar, UploadCard, OcrResult, ChatWidget ...)
│       ├── context/ · hooks/        # 공통 알림창, 로그인 확인
│       ├── utils/                   # 식재료 분류·아이콘, 레시피 매칭 등
│       └── index.css                # 색상 토큰, 공통 스타일
│
├── db/
│   ├── jachi_nutritionist_schema.sql  # 전체 스키마 (새로 설치할 때 이것만 실행)
│   ├── seed_food_dictionary.py        # 식품 사전 데이터 적재
│   └── migration_*.sql                # 기존 DB 업그레이드용 (신규 설치엔 불필요)
│
├── render.yaml                      # 백엔드 배포 설정 (Render)
├── README.md                        # 이 문서
├── DEPLOY.md                        # 무료 서버 배포 + 휴대폰 앱 설치 안내
└── TESTING.md                       # Windows 실행·기능 검증 체크리스트
```

---

## 로컬에서 처음 실행하기

> 인터넷에 올려 휴대폰에 앱으로 설치하려면 이 순서로 로컬 실행을 먼저 확인한 뒤 [DEPLOY.md](DEPLOY.md)를 따라 하세요.

아래 명령은 모두 **Windows PowerShell**, **프로젝트 루트**(`jachi-nutritionist/`) 기준입니다.
macOS/Linux는 각 단계의 참고 줄을 보세요.

### 0. 준비물

| 항목 | 버전 | 확인 |
|------|------|------|
| Git | 최신 | `git --version` |
| Python | 3.11 이상 | `python --version` |
| Node.js | 20 이상 | `node --version` |
| MySQL | 8 이상 | `mysql --version` |

> `mysql`이 인식되지 않으면 MySQL의 `bin` 폴더를 PATH에 추가하세요.
> 예: `$env:Path += ";C:\Program Files\MySQL\MySQL Server 8.0\bin"`

### 1. 코드 받기

예전에 받아 둔 폴더가 있으면 먼저 지웁니다. (VS Code·터미널에서 그 폴더를 닫은 뒤)

```powershell
git clone https://github.com/gongbu12341-commits/jachi-nutritionist.git
cd jachi-nutritionist
```

> 폴더를 지워도 **MySQL 데이터베이스는 PC에 그대로 남아 있습니다.** 2단계에서 처리합니다.

### 2. 데이터베이스 만들기

```powershell
cmd /c "mysql -u root -p --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql"
```

> PowerShell은 `<`를 지원하지 않아서 `cmd /c`로 감쌉니다.
> macOS/Linux: `mysql -u root -p --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql`

`jachi_nutritionist` DB와 테이블 11개가 생성됩니다.

**예전에 DB를 만든 적이 있다면** 위 명령에서 `Table 'User' already exists` 오류가 납니다. 둘 중 하나를 고르세요.

- **처음부터 다시 (간단, 추천)** — 저장해 둔 회원·게시글·식재료가 모두 지워집니다.
  ```powershell
  mysql -u root -p -e "DROP DATABASE jachi_nutritionist;"
  cmd /c "mysql -u root -p --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql"
  ```
- **데이터 유지** — 스키마 파일은 건너뛰고, 아래 [기존 DB 업그레이드](#기존-db-업그레이드)에서 아직 안 한 파일만 실행합니다. 5단계(식품 사전)도 건너뜁니다.

### 3. 백엔드 환경 변수

```powershell
copy backend\.env.example backend\.env
```

`backend/.env`를 열어 자기 PC에 맞게 채웁니다.

| 변수 | 설명 |
|------|------|
| `DB_PASSWORD` | 내 MySQL root 비밀번호 |
| `SECRET_KEY` | 아무 긴 문자열 (로그인 토큰 서명용) |
| `GEMINI_API_KEY` | 챗봇·영수증 분석용 Gemini API 키 (무료, 발급 방법은 아래). 비워 두면 챗봇은 꺼지고, 영수증은 로컬 OCR(RapidOCR)로 분석합니다 (Gemini보다 느리고 부정확) |
| `ALLOWED_ORIGINS` | 프론트 주소. 기본값 그대로 두면 됩니다 |

> `.env`는 Git에 올라가지 않습니다. API 키를 코드나 커밋에 절대 넣지 마세요.
> 키는 **각자 발급**해서 자기 `.env`에만 넣습니다. 카톡·GitHub에 공유하지 마세요.

#### Gemini API 키 받기 (무료)

1. [aistudio.google.com/apikey](https://aistudio.google.com/apikey)에 Google 계정으로 로그인합니다. (카드 등록 불필요)
2. **API 키 만들기(Create API key)** 를 누릅니다. 프로젝트를 고르라고 하면 기본 프로젝트를 선택합니다.
3. `AIza`로 시작하는 키를 복사해 `backend/.env`에 넣고 **Ctrl+S로 저장**합니다.
   ```
   GEMINI_API_KEY=AIza...복사한키
   ```
   `=` 앞뒤에 공백·따옴표를 넣지 않습니다.

> 무료 등급은 분당·하루 요청 수 제한이 있고, 입력 내용이 Google 서비스 개선에 쓰일 수 있습니다.

### 4. 백엔드 패키지 설치

```powershell
python -m venv .venv
.venv\Scripts\activate
$env:PYTHONUTF8=1
pip install -r backend/requirements-dev.txt
```

> macOS/Linux: `source .venv/bin/activate` (`PYTHONUTF8` 줄은 생략)
>
> - 프롬프트 앞에 `(.venv)`가 보이면 가상환경이 켜진 것입니다. **새 터미널을 열 때마다** `activate`를 다시 실행하세요.
> - `PYTHONUTF8=1`은 한글 주석 때문에 생기는 `cp949` 오류를 막아 줍니다.
> - EasyOCR(PyTorch) 때문에 처음 설치는 몇 분 걸립니다.

### 5. 식품 사전 넣기

```powershell
python db/seed_food_dictionary.py
```

영수증 품목에 칼로리·탄단지를 붙이려면 꼭 필요합니다. (약 3천 건)

### 6. 프론트엔드 패키지 설치

```powershell
cd frontend
npm ci
cd ..
```

### 7. 서버 실행 (터미널 2개)

**터미널 1 — 백엔드**

```powershell
.venv\Scripts\activate
cd backend
uvicorn app.main:app --reload
```

**터미널 2 — 프론트엔드**

```powershell
cd frontend
npm run dev
```

| 주소 | 내용 |
|------|------|
| http://localhost:5173 | 웹 앱 |
| http://127.0.0.1:8000/docs | API 문서 (직접 호출해 볼 수 있음) |

> `uvicorn`이 인식되지 않으면 `python -m uvicorn app.main:app --reload`로 실행하세요.
> `.env`를 고친 뒤에는 `--reload`가 켜져 있어도 **Ctrl+C로 끄고 다시 실행**해야 반영됩니다.

### 8. 동작 확인

브라우저에서 http://localhost:5173 을 열고 순서대로 확인합니다.

1. **회원가입 → 로그인** — 로그인하면 "출석 완료" 알림이 뜹니다.
2. **영수증 업로드** — 홈에서 영수증 사진을 올리고, 결과를 식재료함에 저장합니다.
3. **식재료함** — 저장한 재료와 칼로리가 보이는지 확인합니다.
4. **챗봇** — 오른쪽 아래 말풍선 버튼 → "내 식재료함 재료로 뭐 해 먹을까?"를 누르면 방금 저장한 재료로 답해야 합니다.
5. **커뮤니티** — 레시피 글 작성, 좋아요·별점·댓글.

모두 되면 설치 완료입니다. 기능별 자세한 확인 목록은 [TESTING.md](TESTING.md)를 참고하세요.

---

## 매일 작업할 때

```powershell
# 1. 최신 코드 받기 (작업 브랜치에서)
git pull origin main

# 2. 패키지가 바뀌었을 수 있으니 한 번씩
.venv\Scripts\activate
$env:PYTHONUTF8=1
pip install -r backend/requirements-dev.txt
cd frontend; npm ci; cd ..

# 3. db/ 에 새 migration_*.sql 이 생겼다면 아래 "기존 DB 업그레이드" 참고

# 4. 서버 실행 (위 7단계)
```

### 올리기 전 검사

PR을 올리기 전에 아래가 모두 통과하는지 확인해 주세요.

```powershell
# 백엔드 (프로젝트 루트에서, 가상환경 켠 상태)
ruff check backend db
cd backend; python -m pytest -q; cd ..

# 프론트엔드
cd frontend
npm run lint
npm run build
cd ..
```

---

## 기존 DB 업그레이드

**새로 설치했다면 건너뛰세요.** 스키마 파일에 모든 변경이 이미 들어 있습니다.

예전에 만든 DB를 계속 쓰는 경우, 아직 적용하지 않은 파일만 **위에서부터 순서대로** 한 번씩 실행합니다.

| 순서 | 파일 | 내용 |
|------|------|------|
| 1 | `migration_postform.sql` | 게시글 칼로리·재료 필드 |
| 2 | `migration_inventory_v2.sql` | 식재료 실제 상품명·단가·총액 분리 |
| 3 | `migration_inventory_category.sql` | 식재료 대분류(아이콘용) |
| 4 | `migration_ocr_history.sql` | 영수증 분석 내역 요약 |
| 5 | `migration_ocr_store.sql` | 분석 내역 매장명 |
| 6 | `migration_ocr_detail.sql` | 분석 당시 품목 목록 보관 |
| 7 | `migration_recipe_detail.sql` | 레시피 상세(분량·조리 순서·도구) |
| 8 | `migration_user_level.sql` | 출석 기록(레벨) — 백엔드 시작 시 자동 생성되므로 보통 생략 |
| 9 | `migration_chat.sql` | 챗봇 대화 기록 — 백엔드 시작 시 자동 생성되므로 보통 생략 |

```powershell
cmd /c "mysql -u root -p --default-character-set=utf8mb4 jachi_nutritionist < db/migration_ocr_detail.sql"
```

잘 모르겠으면 DB를 지우고 2·5단계를 다시 하는 게 가장 간단합니다. (저장한 데이터는 사라집니다)

```powershell
mysql -u root -p -e "DROP DATABASE jachi_nutritionist;"
```

---

## 영수증 분석 방식

- **Gemini (기본)** — `GEMINI_API_KEY`가 설정되어 있으면 영수증 사진을 Gemini에 보내 재료명·수량·단가·금액·분류를 받아옵니다. 흐린 글자도 문맥으로 보정하고(`껏잎` → `깻잎`), 용량·가격 표기는 이름에서 뺍니다. 챗봇과 같은 키·모델(`GEMINI_MODEL`)을 쓰므로 무료 사용량도 함께 차감됩니다.
- **RapidOCR (예비)** — 키가 없으면 로컬 OCR로 동작합니다. 인터넷·비용이 필요 없지만 흐리거나 구겨진 영수증은 잘못 읽을 수 있고, 한 장에 20~30초 정도 걸립니다. 처음 분석할 때 한국어 인식 모델(수 MB)을 자동으로 내려받습니다.
  - 상품명은 영수증에 적힌 그대로(`양파1망`, `달걀30구`) 보여 주고, 식품 사전에서 영양 정보를 찾을 때만 용량·포장 단위를 떼고 검색합니다(`양파1망` → `양파`).
  - 사전에 같은 재료가 여러 개면 날것(`감자, 대지, 생것`)을 먼저 고릅니다.
  - 사전 이름과 다르게 부르는 재료는 `backend/app/routers/ocr.py`의 `FOOD_ALIASES`(포함되면 바꿈)와 `EXACT_FOOD_ALIASES`(이름 전체가 같을 때만 바꿈, `쌀` 같은 짧은 이름용)에 추가합니다.

어느 방식이든 저장 전에 결과 화면에서 품목을 확인하세요. 잘못 들어간 식재료는 식재료함에서 카드를 눌러 수정할 수 있습니다.

---

## 챗봇 (쌀알)

### 챗봇 켜기

**처음 설치하는 경우**는 위 [로컬에서 처음 실행하기](#로컬에서-처음-실행하기) 3단계에서 `GEMINI_API_KEY`를 넣으면 됩니다.

**이미 설치해서 쓰던 경우**는 아래 순서대로 합니다.

```powershell
# 1. 최신 코드 받기
git pull origin main

# 2. 새 패키지(google-genai) 설치
.venv\Scripts\activate
$env:PYTHONUTF8=1
pip install -r backend/requirements-dev.txt
```

3. [Gemini API 키 받기](#gemini-api-키-받기-무료)를 따라 키를 발급받습니다.
4. `backend/.env` 맨 아래에 `GEMINI_API_KEY=AIza...`를 넣고 **Ctrl+S로 저장**합니다. 예전에 넣은 `ANTHROPIC_API_KEY` 줄은 더 이상 쓰지 않으니 지워도 됩니다.
5. 백엔드 터미널에서 **Ctrl+C로 끄고 다시 실행**합니다. (`--reload`로는 `.env` 변경이 반영되지 않습니다)
   ```powershell
   .venv\Scripts\activate
   cd backend
   uvicorn app.main:app --reload
   ```
6. 사이트에 로그인한 뒤 오른쪽 아래 말풍선 버튼을 눌러 질문해 봅니다. 답이 오면 완료입니다.

대화 기록 테이블(`Chat_message`)은 백엔드가 시작할 때 자동으로 만들어지므로 DB 작업은 필요 없습니다.

### 사용법

- **로그인한 뒤** 모든 화면 오른쪽 아래의 말풍선 버튼을 누르면 채팅창이 열립니다. 로그인하지 않으면 로그인 안내가 나옵니다.
- 처음에는 예시 질문 3개가 보입니다. 눌러서 바로 물어볼 수 있습니다.
  - "내 식재료함 재료로 뭐 해 먹을까?" — 식재료함에 있는 재료를 먼저 쓰는 레시피를 추천하고, 부족한 재료를 알려 줍니다.
  - "자취생 일주일 저녁 식단 짜 줘" — 영양·식단 상담
  - "레벨은 어떻게 올려?" — 앱 사용 안내
- **Enter**로 보내고 **Shift+Enter**로 줄을 바꿉니다. **Esc**로 채팅창을 닫습니다.
- 답변이 오기까지 몇 초 걸립니다. 실패하면 오류 문구가 나오고 질문이 입력창에 돌아오므로 다시 보내면 됩니다.
- 채팅창 위쪽 **휴지통 버튼**으로 대화 기록을 모두 지울 수 있습니다.

### 동작 방식

- 영양·식단 상담, **식재료함 재료 기반 레시피 추천**, 앱 사용 안내를 합니다. 질문할 때마다 닉네임·레벨·식재료함 목록과 최근 대화 20개를 Gemini에 함께 보냅니다.
- 대화는 `Chat_message` 테이블에 저장되고, 채팅창의 휴지통 버튼으로 지울 수 있습니다.
- 모델은 `.env`의 `GEMINI_MODEL`로 바꿀 수 있습니다. (기본 `gemini-3.5-flash-lite`)
- 챗봇과 영수증 분석은 같은 키를 쓰므로 무료 사용량도 함께 차감됩니다.
- 앱 기능이나 레벨 경험치 규칙을 바꾸면 `backend/app/chat_ai.py`의 안내문(`SYSTEM_PROMPT`)도 같이 고쳐 주세요. 챗봇이 예전 내용을 안내하게 됩니다.

---

## 자주 나는 오류

| 증상 | 해결 |
|------|------|
| `UnicodeDecodeError: 'cp949'` (pip 설치 중) | `$env:PYTHONUTF8=1` 후 다시 설치 |
| `'<' 연산자는 나중에 사용하도록 예약되어 있습니다` | `mysql ... < 파일` 명령을 `cmd /c "..."`로 감싸기 |
| 백엔드 시작 시 `[경고] DB 초기화(create_all) 실패` | MySQL 실행 여부, `.env`의 `DB_PASSWORD` 확인 |
| 프론트에서 요청이 전부 실패 (CORS) | 프론트 주소가 `.env`의 `ALLOWED_ORIGINS`에 있는지 확인 |
| 영수증 분석이 몇 분씩 걸림 | `GEMINI_API_KEY`가 비어 있어 로컬 OCR로 동작 중. 키 설정 후 백엔드 재시작 |
| 서버 재시작 후 로그인이 풀림 | `.env`에 `SECRET_KEY` 설정 |
| 스키마 실행 시 `Table 'User' already exists` | 예전 DB가 남아 있음. 2단계의 "예전에 DB를 만든 적이 있다면" 참고 |
| `'uvicorn' 용어가 ... 인식되지 않습니다` | 가상환경을 켰는지 확인하거나 `python -m uvicorn app.main:app --reload` |
| 챗봇에 "GEMINI_API_KEY를 설정해야 합니다" | `backend/.env`에 키를 넣고 **저장**했는지 확인 후 백엔드 재시작 |
| 챗봇·영수증 분석에 "API 키가 올바르지 않습니다" | 키를 복사할 때 빠진 글자가 없는지 확인 후 백엔드 재시작 |
| 챗봇·영수증 분석에 "무료 사용량을 넘었어요" | Gemini 무료 등급 한도 초과. 잠시(또는 다음 날) 뒤 다시 시도 |
| `ModuleNotFoundError: No module named 'google'` | 가상환경을 켜고 `pip install -r backend/requirements-dev.txt` 다시 실행 |

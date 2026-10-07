# 자취영양사 - 실행 및 기능 검증 가이드 (Windows)

깃허브에서 내려받은 프로젝트를 처음부터 실행하고, 기능이 정상 작동하는지
순서대로 확인하는 문서입니다. Windows + PowerShell 기준이며, 실행 중 자주
만나는 오류와 해결책을 함께 담았습니다. 요약본은 [README.md](README.md)에 있습니다.

- 프론트엔드: React 19, Vite, Tailwind CSS
- 백엔드: FastAPI, SQLAlchemy, MySQL
- 영수증 분석: Google Gemini 이미지 인식 (API 키가 없으면 로컬 OCR(RapidOCR)로 동작)
- 챗봇: Google Gemini (API 키가 없으면 챗봇만 꺼짐)

---

## 0. 사전 준비물

| 항목 | 권장 버전 | 확인 명령 |
|------|-----------|-----------|
| Python | 3.11 이상 | `python --version` |
| Node.js | 20 이상 | `node --version` |
| MySQL | 8 이상 | `mysql --version` |

`mysql` 명령이 인식되지 않으면 설치는 됐지만 PATH에 없는 경우가 많습니다.
설치 위치를 먼저 찾으세요.

```powershell
Get-ChildItem "C:\Program Files\MySQL" -Recurse -Filter mysql.exe -ErrorAction SilentlyContinue | Select-Object FullName
```

경로가 나오면(예: `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe`)
그 `bin` 폴더를 현재 터미널 PATH에 임시 등록합니다.

```powershell
$env:Path += ";C:\Program Files\MySQL\MySQL Server 8.0\bin"
```

> 매번 등록하기 귀찮으면: Windows 검색 → "환경 변수" → 시스템 변수 `Path` 편집
> → 위 `bin` 폴더 추가 → PowerShell 새로 열기 (영구 적용).

이후 모든 명령은 프로젝트 루트(`jachi-nutritionist`)에서 실행합니다.

---

## 1. 데이터베이스 생성

**PowerShell은 `<` 리다이렉션을 지원하지 않습니다.** 반드시 `cmd /c` 로 감싸세요.

```powershell
cmd /c "mysql -u root -p --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql"
```

### 검증 — 테이블 9개가 생성되면 성공

```powershell
mysql -u root -p -e "USE jachi_nutritionist; SHOW TABLES;"
```

기대 결과:

```
category, comment, food_dictionary, inventory,
ocr_record, post, post_like, post_rating, user
```

> 신규 설치라면 `db/migration_*.sql` 은 실행할 필요 없습니다. 스키마 파일에
> 모든 변경이 들어 있습니다. 기존 DB를 업그레이드할 때만 README의
> "기존 DB 업그레이드" 순서대로 실행하세요.

---

## 2. 환경 변수 설정

```powershell
copy backend\.env.example backend\.env
```

`backend/.env` 를 열어 채웁니다. 다음 단계의 식품 사전 적재와 서버 실행이
모두 이 값을 사용하므로 먼저 설정해야 합니다.

| 변수 | 값 |
|------|----|
| `DB_PASSWORD` | 1단계에서 입력한 MySQL root 비밀번호 |
| `SECRET_KEY` | 아무 긴 문자열. 없으면 서버를 재시작할 때마다 로그인이 풀립니다 |
| `GEMINI_API_KEY` | 챗봇·영수증 분석용 Gemini API 키 ([aistudio.google.com/apikey](https://aistudio.google.com/apikey)에서 무료 발급). 비워 두면 챗봇은 꺼지고 영수증은 로컬 OCR(RapidOCR)로 분석합니다 (Gemini보다 부정확) |
| `ALLOWED_ORIGINS` | 그대로 두면 로컬 기본값(`localhost:5173`)으로 동작합니다 |

---

## 3. 백엔드 가상환경 + 의존성 설치

```powershell
python -m venv .venv
.venv\Scripts\activate
```

프롬프트 앞에 `(.venv)` 가 붙으면 활성화된 것입니다.

**한글 주석이 든 requirements.txt 를 pip가 cp949로 읽어 오류가 납니다.**
설치 전에 UTF-8 모드를 켜세요.

```powershell
$env:PYTHONUTF8=1
pip install -r backend/requirements-dev.txt
```

> `UnicodeDecodeError: 'cp949' codec can't decode ...` 가 나면 위 `$env:PYTHONUTF8=1`
> 을 안 켠 것입니다. 켜고 다시 실행하세요.

`easyocr` 와 PyTorch 때문에 용량이 크고 몇 분 걸립니다. 끝까지 기다립니다.

---

## 4. 식품 사전 적재

영수증 품목에 칼로리·탄단지를 붙이려면 반드시 필요합니다.

```powershell
python db/seed_food_dictionary.py
```

`.env` 의 DB 접속 정보를 읽어 `food_dictionary` 테이블을 채웁니다.

---

## 5. 프론트엔드 의존성 설치

```powershell
cd frontend
npm ci
cd ..
```

---

## 6. 서버 실행 (터미널 2개)

### 터미널 1 — 백엔드

```powershell
.venv\Scripts\activate
cd backend
uvicorn app.main:app --reload
```

정상 출력:

```
Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
Application startup complete.
```

- `[경고] DB 초기화(create_all) 실패` 가 **안 나오면** DB 연결도 성공한 것입니다.
- `--reload` 라 터미널이 멈춘 듯 계속 실행 상태인 것이 정상입니다.

### 터미널 2 — 프론트엔드 (새 터미널)

```powershell
cd frontend
npm run dev
```

- 프론트엔드: http://localhost:5173
- 백엔드: http://127.0.0.1:8000
- API 문서: http://127.0.0.1:8000/docs

---

## 7. 기능별 검증 체크리스트

아래 순서대로 눌러보며 각 기능을 확인합니다.

- [ ] **API 문서** — `http://127.0.0.1:8000/docs` 접속 시 auth · inventory · ocr ·
      게시글 엔드포인트가 모두 보인다.
- [ ] **회원가입 → 로그인** — 계정 생성 후 로그인되고, 로그인 상태가 유지된다.
      넓은 화면에서는 로그인 화면 오른쪽에 식재료함 미리보기가 보인다.
- [ ] **영수증 분석** — 마트 영수증 사진을 업로드하면 재료명 · 수량 · 단가 · 금액이
      추출된다. `GEMINI_API_KEY` 를 설정했다면 수 초~수십 초 안에 끝나고,
      재료명이 용량·가격 없이 정리되어 나온다(예: `양파 1.5kg망` → `양파`).
      합계 · 과세물품가액 줄은 품목에 들어가지 않는다.
- [ ] **식재료함 저장** — 분석 결과를 저장하면 식재료함에 카드가 생기고,
      카드 아이콘이 분류(🥬채소 🍎과일 🥩육류 🐟해산물 🥛유제품·달걀 🍚곡류
      🥤음료 🧂양념·기타)에 맞게 표시된다.
- [ ] **식재료 상세** — 카드를 누르면 화면 가운데에 상세 창이 뜨고 수량 · 단가 ·
      총액과 칼로리 · 탄단지가 보인다. 상단 메뉴에 가려지지 않는다.
      ESC · 바깥 클릭 · X 버튼으로 닫힌다.
- [ ] **식재료 수정 · 삭제** — 상세 창의 `수정`에서 이름 · 가격 · 수량 · 분류를
      바꿀 수 있고, `삭제`는 확인 후 지워진다. `선택 삭제`로 여러 개를 한 번에
      지울 수 있다.
- [ ] **분석 내역 상세** — 메인 화면에서 분석 내역을 클릭하면 당시 상품
      목록(수량 · 단가 · 금액)이 보이고, 내역을 삭제해도 식재료는 남는다.
- [ ] **커뮤니티** — 글쓰기 · 수정 · 삭제, 인기글, 좋아요 · 별점 · 댓글이 동작한다.

> 영수증 분석 결과는 저장 전에 반드시 확인하세요. 흐리거나 잘린 사진에서는
> 일부 품목이 빠지거나 이름이 틀릴 수 있으며, 저장 후에도 상세 창에서 고칠 수 있습니다.

---

## 8. 코드 자동 검사

기능 검증과 별개로, 코드가 깨끗한지 점검합니다. PR을 올리기 전에 실행하세요.

```powershell
# 백엔드 - 린트 (프로젝트 루트, 가상환경 켠 상태)
ruff check backend db

# 백엔드 - 단위 테스트 (DB 불필요)
cd backend
python -m pytest -q
cd ..

# 프론트엔드 - 린트 / 빌드
cd frontend
npm run lint
npm run build
cd ..
```

정상이라면 ruff `All checks passed!`, 백엔드 테스트 78개 통과, 프론트 린트 ·
빌드 통과가 나옵니다.

---

## 자주 만나는 오류 요약

| 증상 | 원인 | 해결 |
|------|------|------|
| `'<' 연산자는 ... 예약` | PowerShell은 `<` 미지원 | `cmd /c "... < 파일.sql"` 사용 |
| `'mysql'은(는) ... 아닙니다` | mysql이 PATH에 없음 | `$env:Path += ";...\MySQL Server 8.0\bin"` |
| `UnicodeDecodeError: 'cp949'` | pip가 UTF-8을 cp949로 읽음 | `$env:PYTHONUTF8=1` 후 재설치 |
| 재시작마다 로그인 풀림 | `SECRET_KEY` 미설정 | `backend/.env` 에 `SECRET_KEY=...` 추가 |
| `[경고] DB 초기화(create_all) 실패` | MySQL 미실행 / 비번 불일치 | MySQL 실행 확인, `.env` 의 `DB_PASSWORD` 확인 |
| 식품 사전 적재 실패 | `.env` 미설정 | 2단계 `.env` 설정 후 다시 실행 |
| 영수증 분석이 몇 분씩 걸림 | API 키가 없어 로컬 OCR로 동작 | `.env` 에 `GEMINI_API_KEY` 설정 후 백엔드 재시작 |
| "API 키가 올바르지 않습니다" | 잘못된 키 | 키 확인 후 백엔드 재시작 |
| 프론트 요청이 모두 실패 (CORS) | 프론트 주소가 허용 목록에 없음 | `.env` 의 `ALLOWED_ORIGINS` 에 주소 추가 |

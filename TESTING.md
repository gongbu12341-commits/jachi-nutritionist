# 자취영양사 - 실행 및 기능 검증 가이드 (Windows)

깃허브에서 내려받은 프로젝트를 처음부터 실행하고 기능이 정상 작동하는지
순서대로 확인하는 문서입니다. Windows + PowerShell 기준이며, 실제 실행 중
자주 만나는 오류와 해결책을 함께 담았습니다.

- 프론트엔드: React 19, Vite, Tailwind CSS
- 백엔드: FastAPI, SQLAlchemy, MySQL
- OCR: EasyOCR, OpenCV

---

## 0. 사전 준비물

| 항목 | 권장 버전 | 확인 명령 |
|------|-----------|-----------|
| Python | 3.11 이상 | `python --version` |
| Node.js | 20 이상 | `node --version` |
| MySQL | 8 이상 | 아래 참고 |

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

이후 모든 명령은 프로젝트 루트 `C:\jachi-nutritionist` 에서 실행합니다.

---

## 1. 데이터베이스 생성

**PowerShell은 `<` 리다이렉션을 지원하지 않습니다.** 반드시 `cmd /c` 로 감싸거나
MySQL 접속 후 `source` 를 사용하세요.

```powershell
cmd /c "mysql -u root -p --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql"
```

비밀번호는 `backend/.env` 의 값과 같아야 합니다(기본 `12345678`).

### 검증 — 테이블 9개가 생성되면 성공

```powershell
mysql -u root -p -e "USE jachi_nutritionist; SHOW TABLES;"
```

기대 결과:

```
category, comment, food_dictionary, inventory,
ocr_record, post, post_like, post_rating, user
```

> 신규 설치라면 `db/migration_*.sql` 은 실행할 필요 없습니다.
> 기존 DB를 업그레이드할 때만 사용하며, 이때도 `<` 는 `cmd /c` 로 감싸세요.

---

## 2. 백엔드 가상환경 + 의존성 설치

```powershell
python -m venv .venv
.venv\Scripts\activate
```

프롬프트 앞에 `(.venv)` 가 붙으면 활성화된 것입니다.

**한글 주석이 든 requirements.txt 를 pip가 cp949로 읽어 오류가 납니다.**
설치 전에 UTF-8 모드를 켜세요.

```powershell
$env:PYTHONUTF8=1
pip install -r backend/requirements.txt
```

> `UnicodeDecodeError: 'cp949' codec can't decode ...` 가 나면 위 `$env:PYTHONUTF8=1`
> 을 안 켠 것입니다. 켜고 다시 실행하세요.

`easyocr` 와 PyTorch 때문에 용량이 크고 몇 분 걸립니다. 끝까지 기다립니다.

---

## 3. 식품 사전 적재

OCR로 읽은 재료에 영양소를 매칭하려면 반드시 필요합니다.

```powershell
python db/seed_food_dictionary.py
```

`.env` 의 DB 접속 정보를 읽어 `food_dictionary` 테이블을 채웁니다.

---

## 4. 환경 변수 확인 (SECRET_KEY)

`backend/.env` 를 열어 `SECRET_KEY` 가 있는지 확인합니다. 없으면 서버를
재시작할 때마다 로그인이 풀리므로 한 줄 추가하세요.

```
SECRET_KEY=my-super-long-random-secret-key-please-change
```

`ALLOWED_ORIGINS` 는 없어도 로컬 기본값(`localhost:5173`)으로 동작합니다.

---

## 5. 프론트엔드 의존성 설치

```powershell
cd frontend
npm ci
cd ..
```

> **참고 (Windows에서는 지금 불필요):** 파일 `src/context/Noticecontext.jsx`
> 를 코드가 `NoticeContext` 로 import합니다. Windows/macOS는 대소문자를
> 구분하지 않아 그대로 동작하지만, **Linux · CI · Docker 등 대소문자 구분
> 환경에 배포할 때는 빌드가 실패**합니다. 그 경우 파일명을
> `NoticeContext.jsx` 로 바꾸면 해결됩니다.

---

## 6. 서버 실행 (터미널 2개)

### 터미널 1 — 백엔드

```powershell
cd backend
uvicorn app.main:app --reload
```

정상 출력:

```
Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
Application startup complete.
```

- `[경고] DB 초기화 실패` 가 **안 나오면** DB 연결도 성공한 것입니다.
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

- [ ] **API 문서** — `http://127.0.0.1:8000/docs` 접속 시 auth · inventory · ocr
      엔드포인트가 모두 보인다.
- [ ] **회원가입 → 로그인** — 계정 생성 후 로그인되고, 로그인 상태가 유지된다.
- [ ] **영수증 OCR** — `sample/` 폴더의 테스트 영수증(receipt_01 ~ 10)을
      업로드하면 상품명 · 수량 · 단가 · 금액이 추출된다.
- [ ] **식재료함** — OCR 결과를 저장하면 재료 목록과 누적 영양소가 표시되고,
      수정 · 삭제 · 분류 변경이 동작한다.
- [ ] **분석 내역 상세** — 메인 화면에서 분석 내역을 클릭하면 당시 상품
      목록(수량 · 단가 · 금액)이 보인다.
- [ ] **커뮤니티** — 글쓰기, 인기글, 좋아요 · 평점이 동작한다.

> OCR은 흐리거나 잘린 사진에서 일부 행이 제외될 수 있습니다. 잘못된 값을
> 억지로 저장하지 않는 정상 동작이며, 저장 전 결과를 확인하는 것을 권장합니다.

---

## 8. 코드 자동 검사 (선택)

기능 검증과 별개로, 코드 자체가 깨끗한지 점검하려면:

```powershell
# 백엔드 - 단위 테스트 (DB 불필요)
$env:PYTHONUTF8=1
pip install -r backend/requirements-dev.txt
cd backend
python -m pytest -q tests
cd ..

# 백엔드 - 문법 검사
python -m compileall -q backend db

# 프론트엔드 - 린트 / 빌드
cd frontend
npm run lint
npm run build
cd ..
```

정상이라면 백엔드 테스트 18개 통과, 문법 오류 없음, 프론트 린트 통과가
나옵니다. (프론트 `build` 는 5번의 대소문자 참고 사항이 적용되는 환경에서만
관련 영향이 있습니다.)

---

## 자주 만나는 오류 요약

| 증상 | 원인 | 해결 |
|------|------|------|
| `'<' 연산자는 ... 예약` | PowerShell은 `<` 미지원 | `cmd /c "... < 파일.sql"` 사용 |
| `'mysql'은(는) ... 아닙니다` | mysql이 PATH에 없음 | `$env:Path += ";...\MySQL Server 8.0\bin"` |
| `UnicodeDecodeError: 'cp949'` | pip가 UTF-8을 cp949로 읽음 | `$env:PYTHONUTF8=1` 후 재설치 |
| 재시작마다 로그인 풀림 | `SECRET_KEY` 미설정 | `backend/.env` 에 `SECRET_KEY=...` 추가 |
| `[경고] DB 초기화 실패` | MySQL 미실행 / 비번 불일치 | MySQL 실행 확인, `.env` 비번 확인 |
| Linux/Docker 빌드 시 `NoticeContext` 못 찾음 | 파일명 대소문자 불일치 | 파일명을 `NoticeContext.jsx` 로 변경 |

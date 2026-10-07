# 배포하기 (무료 서버 + 휴대폰 앱 설치)

자취영양사를 인터넷에 올려 **HTTPS 주소**를 만들고, 휴대폰 홈 화면에 앱으로 설치하는 순서입니다.
모두 무료 요금제로 진행합니다. 무료 조건(용량·사용 시간)은 바뀔 수 있으니 가입할 때 확인하세요.

```text
휴대폰·PC 브라우저
      │
      ▼
Vercel  ── 프론트엔드 (React, PWA)      https://<이름>.vercel.app
      │  API 요청
      ▼
Render  ── 백엔드 (FastAPI)              https://<이름>.onrender.com
      │
      ├─▶ TiDB Cloud ── MySQL 호환 DB
      └─▶ Gemini API ── 챗봇·영수증 분석
```

| 순서 | 할 일 | 서비스 | 걸리는 시간 |
|------|------|--------|------------|
| 1 | DB 만들기 | TiDB Cloud | 10분 |
| 2 | 테이블·식품 사전 넣기 | 내 PC | 10분 |
| 3 | 백엔드 배포 | Render | 15분 |
| 4 | 프론트엔드 배포 | Vercel | 10분 |
| 5 | 두 주소 연결 | Render | 5분 |
| 6 | 휴대폰에 설치 | 휴대폰 | 2분 |

> **준비물:** GitHub 계정(이 저장소에 접근 가능), Gemini API 키([README 참고](README.md#gemini-api-키-받기-무료)), 로컬에서 프로젝트가 실행되는 PC

---

## 1. DB 만들기 (TiDB Cloud)

TiDB Cloud는 MySQL과 호환되는 클라우드 DB입니다. 코드는 그대로 쓰고 접속 정보만 바꿉니다.

1. [tidbcloud.com](https://tidbcloud.com)에 GitHub 또는 Google 계정으로 가입합니다.
2. **Create Cluster** → 무료 요금제(**Starter / Serverless**)를 고르고, 지역은 **Tokyo** 또는 **Singapore**처럼 한국과 가까운 곳을 고릅니다.
3. 만들어지면 **Connect** 버튼을 누릅니다.
   - **Connect With**: `General`
   - **Generate Password**를 눌러 비밀번호를 만들고 **바로 복사해 둡니다.** (다시 볼 수 없습니다)
4. 화면에 나온 값을 메모합니다.

| 화면 항목 | 예시 | 나중에 쓰는 이름 |
|----------|------|----------------|
| HOST | `gateway01.ap-northeast-1.prod.aws.tidbcloud.com` | `DB_HOST` |
| PORT | `4000` | `DB_PORT` |
| USERNAME | `2abc3def.root` (앞에 영문·숫자가 붙어 있음) | `DB_USER` |
| PASSWORD | 방금 만든 비밀번호 | `DB_PASSWORD` |

> 이 값들은 비밀번호와 같습니다. 카톡·GitHub·발표 자료에 올리지 마세요.

---

## 2. 테이블·식품 사전 넣기 (내 PC에서)

**프로젝트 루트**(`jachi-nutritionist/`)의 PowerShell에서 실행합니다. 로컬 `.env`는 건드리지 않고, 이 터미널에서만 클라우드 DB를 가리키게 합니다.

### 2-1. 테이블 만들기

```powershell
cmd /c "mysql -h <HOST> -P 4000 -u <USERNAME> -p --ssl-mode=REQUIRED --default-character-set=utf8mb4 < db/jachi_nutritionist_schema.sql"
```

비밀번호를 물으면 1단계의 PASSWORD를 붙여 넣습니다. 오류 없이 끝나면 `jachi_nutritionist` DB와 테이블 11개가 생깁니다.

> `mysql` 명령이 안 되면: TiDB Cloud 화면의 **SQL Editor**에 `db/jachi_nutritionist_schema.sql` 내용을 통째로 붙여 넣고 실행해도 됩니다.

### 2-2. 식품 사전 넣기

```powershell
.venv\Scripts\activate
$env:PYTHONUTF8=1
$env:DB_HOST="<HOST>"
$env:DB_PORT="4000"
$env:DB_USER="<USERNAME>"
$env:DB_PASSWORD="<PASSWORD>"
$env:DB_SSL="true"
python db/seed_food_dictionary.py
```

약 3천 건이 들어갑니다. 여기서 설정한 `$env:` 값은 **이 터미널을 닫으면 사라지므로**, 로컬 개발 환경에는 영향이 없습니다.

---

## 3. 백엔드 배포 (Render)

저장소의 [`render.yaml`](render.yaml)에 설정이 들어 있어서 몇 번의 클릭으로 만들 수 있습니다.

1. [render.com](https://render.com)에 **GitHub 계정으로** 가입합니다.
2. **New +** → **Blueprint** → 이 저장소(`jachi-nutritionist`)를 고릅니다.
3. 비밀 값을 묻는 칸이 나오면 채웁니다.

| 이름 | 넣을 값 |
|------|--------|
| `DB_HOST` | 1단계의 HOST |
| `DB_USER` | 1단계의 USERNAME |
| `DB_PASSWORD` | 1단계의 PASSWORD |
| `GEMINI_API_KEY` | 내 Gemini API 키 |
| `ALLOWED_ORIGINS` | 지금은 `http://localhost:5173` (5단계에서 바꿉니다) |

4. **Apply**를 누르면 설치가 시작됩니다. 몇 분 뒤 **Live**가 되면 화면 위쪽에 주소가 생깁니다. 예: `https://jachi-nutritionist-api.onrender.com`
5. 그 주소를 브라우저에서 열어 `"자취영양사 백엔드 서버가 정상적으로 실행 중입니다!"`가 보이면 성공입니다. `/docs`를 붙이면 API 문서도 열립니다.

> - 서버에는 무거운 로컬 OCR(EasyOCR)을 설치하지 않습니다. 영수증은 Gemini로 읽습니다.
> - `SECRET_KEY`(로그인 토큰 서명용)는 Render가 자동으로 만들어 줍니다.
> - **무료 서버는 15분 동안 요청이 없으면 잠듭니다.** 잠든 뒤 첫 요청은 30초~1분 걸리고, 그동안 화면에 "서버에 연결할 수 없습니다"가 잠깐 보일 수 있습니다.

---

## 4. 프론트엔드 배포 (Vercel)

1. [vercel.com](https://vercel.com)에 **GitHub 계정으로** 가입합니다.
2. **Add New…** → **Project** → 이 저장소를 **Import** 합니다.
3. 설정 화면에서 아래처럼 바꿉니다.

| 항목 | 값 |
|------|-----|
| **Root Directory** | `frontend` (Edit을 눌러 선택) |
| Framework Preset | `Vite` (자동으로 잡힘) |
| **Environment Variables** | 이름 `VITE_API_BASE_URL`, 값은 3단계의 Render 주소 (끝에 `/` 없이) |

4. **Deploy**를 누르면 1~2분 뒤 주소가 생깁니다. 예: `https://jachi-nutritionist.vercel.app`

> `VITE_API_BASE_URL`은 빌드할 때 코드에 들어갑니다. 나중에 값을 바꾸면 Vercel에서 **Redeploy** 해야 반영됩니다.

---

## 5. 두 주소 연결 (Render)

백엔드는 허락한 주소에서 온 요청만 받습니다(CORS). Vercel 주소를 알려 줍니다.

1. Render → 백엔드 서비스 → **Environment**
2. `ALLOWED_ORIGINS` 값을 Vercel 주소로 바꿉니다. 로컬에서도 계속 쓰려면 쉼표로 이어 적습니다.
   ```
   https://jachi-nutritionist.vercel.app,http://localhost:5173
   ```
   끝에 `/`를 붙이지 않습니다.
3. **Save Changes** → 서버가 자동으로 다시 시작됩니다.

이제 Vercel 주소에서 회원가입 → 로그인 → 영수증 업로드 → 챗봇까지 되는지 확인합니다.

---

## 6. 휴대폰에 앱으로 설치

Vercel 주소를 휴대폰 브라우저로 엽니다.

- **안드로이드 (크롬):** 메뉴(⋮) → **앱 설치** 또는 **홈 화면에 추가**
- **아이폰 (사파리):** 아래쪽 공유 버튼(□↑) → **홈 화면에 추가**

홈 화면에 쌀알 아이콘이 생기고, 누르면 주소창 없이 앱처럼 열립니다.
영수증 업로드 버튼을 누르면 **카메라로 바로 찍거나** 사진첩에서 고를 수 있습니다.

> PC 크롬에서도 주소창 오른쪽의 설치 아이콘(⊕)으로 설치할 수 있습니다.

---

## 코드를 고친 뒤 다시 배포하기

`main` 브랜치에 push하면 **Render와 Vercel이 자동으로 다시 배포**합니다. 따로 할 일은 없습니다.

- 설치한 앱은 다음에 열 때 새 버전으로 바뀝니다. 바로 안 바뀌면 앱을 완전히 닫았다가 다시 엽니다.
- DB 테이블을 바꾸는 `db/migration_*.sql`이 새로 생기면, 2-1단계처럼 클라우드 DB에도 직접 실행해야 합니다.

## 발표 전 체크리스트

- [ ] 발표 **5분 전에** Render 주소를 한 번 열어 서버를 깨워 둔다. (잠든 서버는 첫 응답이 느림)
- [ ] 발표용 계정으로 로그인해 두고, 식재료함에 재료를 몇 개 넣어 둔다. (챗봇 추천 시연용)
- [ ] Gemini 무료 사용량이 남아 있는지 [AI Studio](https://aistudio.google.com/rate-limit)에서 확인한다.
- [ ] 휴대폰 와이파이·데이터가 켜져 있는지 확인한다.

## 자주 나는 오류

| 증상 | 해결 |
|------|------|
| 화면은 뜨는데 로그인·목록이 전부 실패 | ① Render 서버가 잠들어 있음 → 1분 기다렸다 새로고침 ② `ALLOWED_ORIGINS`에 Vercel 주소가 정확히(끝 `/` 없이) 들어갔는지 확인 ③ Vercel의 `VITE_API_BASE_URL` 확인 후 Redeploy |
| Render 로그에 `[경고] DB 초기화(create_all) 실패` | `DB_HOST`·`DB_USER`·`DB_PASSWORD` 확인, `DB_PORT`=`4000`, `DB_SSL`=`true`인지 확인 |
| Render 로그에 `Unknown database 'jachi_nutritionist'` | 2-1단계(테이블 만들기)를 안 했거나 실패함 |
| `/inventory` 등에서 새로고침하면 404 | `frontend/vercel.json`이 있는지, Vercel의 Root Directory가 `frontend`인지 확인 |
| 영수증 분석 시 "OCR 엔진을 불러올 수 없습니다" | Render에 `GEMINI_API_KEY`가 비어 있음. 서버에는 로컬 OCR이 없어서 키가 꼭 필요함 |
| 식재료 칼로리가 전부 비어 있음 | 2-2단계(식품 사전 넣기)를 클라우드 DB에 안 함 |
| 휴대폰에서 "앱 설치"가 안 보임 | `http://`가 아닌 `https://` Vercel 주소로 열었는지 확인. 아이폰은 사파리에서만 됨 |

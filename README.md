# 자취영양사

영수증을 OCR로 분석해 식재료와 영양 정보를 등록하고, 보유 식재료의 누적 영양소와 커뮤니티 레시피를 관리하는 웹 앱입니다.

- 프론트엔드: React 19, Vite, Tailwind CSS
- 백엔드: FastAPI, SQLAlchemy, MySQL
- OCR: EasyOCR, OpenCV

## 프로젝트 구조

```text
jachi-nutritionist/
├── backend/
│   ├── app/
│   │   ├── routers/           # 인증, 식재료함, OCR API
│   │   ├── main.py            # FastAPI 앱과 커뮤니티 API
│   │   ├── database.py        # DB 세션과 연결 풀
│   │   ├── security.py        # 비밀번호 해시와 JWT 인증
│   │   └── ingredients_data.json
│   ├── .env.example
│   └── requirements.txt
├── db/
│   ├── jachi_nutritionist_schema.sql
│   ├── migration_postform.sql # 기존 DB 업그레이드 전용
│   ├── migration_inventory_v2.sql # 식재료함 v2 업그레이드 전용
│   ├── migration_inventory_category.sql # 대표 아이콘 분류 추가
│   ├── migration_ocr_history.sql # 영수증 분석 내역 요약값 추가
│   ├── migration_ocr_store.sql # 영수증 매장명 저장 필드 추가
│   └── seed_food_dictionary.py
└── frontend/
    ├── src/
    ├── package.json
    └── package-lock.json
```

## 처음 실행하기

Python 3.11 이상, Node.js 20 이상, MySQL 8 이상을 권장합니다.

```bash
# 1. 데이터베이스 생성
mysql -u root -p < db/jachi_nutritionist_schema.sql

# 2. 백엔드 설정과 의존성 설치
cp backend/.env.example backend/.env
python -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

# 3. 식품 사전 적재
python db/seed_food_dictionary.py

# 4. 프론트엔드 의존성 설치
cd frontend
npm ci
```

`backend/.env`의 DB 접속 정보와 `SECRET_KEY`를 실행 환경에 맞게 변경하세요. 프론트엔드를 다른 주소에서 실행하면 `ALLOWED_ORIGINS`에도 해당 주소를 추가합니다. API 주소를 바꿀 때는 프론트엔드 환경 변수 `VITE_API_BASE_URL`을 설정합니다.

## 개발 서버

터미널 두 개에서 각각 실행합니다.

```bash
# 프로젝트 루트 기준
cd backend
uvicorn app.main:app --reload
```

```bash
cd frontend
npm run dev
```

- 프론트엔드: `http://localhost:5173`
- 백엔드: `http://127.0.0.1:8000`
- API 문서: `http://127.0.0.1:8000/docs`

## 검사

```bash
pip install -r backend/requirements-dev.txt

cd frontend
npm run lint
npm run build

cd ..
python -m compileall -q backend db

cd backend
python -m pytest -q tests
```

MySQL을 연결한 통합 검증은 스키마와 식품 사전을 적재한 뒤 수행해야 합니다.

## 기존 데이터베이스 업그레이드

이미 이전 스키마로 만든 DB만 다음 마이그레이션을 실행합니다. 신규 설치에는 필요하지 않습니다.

```bash
mysql -u root -p jachi_nutritionist < db/migration_postform.sql
```

식재료함 v2 이전에 만든 DB라면 다음 파일도 한 번 실행합니다.

```bash
mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db/migration_inventory_v2.sql
```

식재료함 카드의 카테고리 대표 아이콘을 적용하려면 다음 파일도 한 번 실행합니다.

```bash
mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db/migration_inventory_category.sql
```

식재료는 채소·과일·육류·해산물·유제품/달걀·곡류·음료·기타로 자동 분류됩니다. 자동 분류가 맞지 않으면 식재료 카드의 `수정`에서 분류를 직접 바꿀 수 있으며 이후에는 선택한 분류가 유지됩니다.

메인 화면에 영수증 분석 내역을 표시하려면 다음 파일도 한 번 실행합니다.

```bash
mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db/migration_ocr_history.sql
```

영수증 분석 내역에 OCR로 읽은 매장명을 표시하려면 다음 파일도 한 번 실행합니다.

```bash
mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db/migration_ocr_store.sql
```

## OCR 처리 방식

OCR은 조명과 종이 그림자에 대응하도록 회색조·적응형 이진화 두 방식으로 읽은 뒤 더 일관된 결과를 선택합니다. 상품 표 헤더가 있으면 해당 구간을 사용하고, 헤더가 없으면 연속된 상품 행 후보를 점수화합니다. 단가 × 수량과 합계의 관계 및 영수증 전체 합계도 결과 선택에 반영합니다. 브랜드·맛·포장 용량은 식품 사전 검색 전에 정규화됩니다.

모든 영수증 서식과 손상 상태를 완벽하게 자동 판독할 수는 없습니다. 흐리거나 잘린 사진에서는 잘못된 값을 억지로 저장하는 대신 일부 행이 제외될 수 있으므로, 저장 전 분석 결과를 확인하는 것을 권장합니다.

## 영수증 분석 상세 조회
분석 내역을 클릭하면 당시 상품 목록과 수량·단가·금액을 확인할 수 있습니다.
신규 분석 결과는 식재료함 수정·삭제와 독립적으로 보관됩니다.
기존 기록은 남아 있는 식재료를 조회하며, 원본 결과가 아니라는 안내를 표시합니다.

기존 DB에서는 아래 SQL을 한 번 실행한 뒤 백엔드를 재시작하세요.
```cmd
mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db\migration_ocr_detail.sql
```

상세 창 하단의 **분석 내역 삭제**에서 확인 후 내역을 삭제할 수 있습니다. 저장된 식재료는 유지되며, 이번 삭제 기능에 추가 DB 마이그레이션은 없습니다.

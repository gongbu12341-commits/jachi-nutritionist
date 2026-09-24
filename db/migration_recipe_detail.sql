-- =========================================================
-- 레시피 상세 폼 마이그레이션 (이미 데이터가 있는 기존 DB용)
--   * 새로 설치하는 경우엔 jachi_nutritionist_schema.sql만 실행하면 되고, 이 파일은 불필요합니다.
--   * Post 테이블에 recipe_detail(JSON) 컬럼을 추가합니다.
--     레시피 글의 조리 시간·인분·재료 분량·조리 순서·도구를 한 덩어리로 저장합니다.
--     예) {"cook_time": 15, "servings": 1,
--          "ingredients": [{"name": "김치", "amount": "1컵"}],
--          "steps": ["김치를 볶는다", "밥을 넣는다"],
--          "tools": ["프라이팬"]}
--   * 기존 글은 NULL로 남고, 화면에서는 예전 방식(재료 태그 + 본문)으로 보입니다.
-- =========================================================

ALTER TABLE Post
    ADD COLUMN recipe_detail JSON NULL AFTER calories;

-- =========================================================
-- 게시글 폼 개편 마이그레이션 (이미 데이터가 있는 기존 DB용)
--   * 새로 설치하는 경우엔 jachi_nutritionist_schema.sql만 실행하면 되고, 이 파일은 불필요합니다.
--   * 기존 DB에 이 두 가지를 반영합니다:
--       1) Post 테이블에 ingredients(JSON), calories(INT) 컬럼 추가
--       2) 카테고리 교체: 레시피/자유/꿀팁 → 비건식/다이어트/맛/가성비/자유게시판
-- =========================================================

-- 1) 컬럼 추가 (이미 있으면 에러 나므로, 없을 때만 실행하세요)
ALTER TABLE Post
    ADD COLUMN ingredients JSON NULL AFTER image_url,
    ADD COLUMN calories    INT  NULL AFTER ingredients;

-- 2) 카테고리 교체
--    기존 글이 참조하던 카테고리를 살리기 위해, 이름만 안전하게 바꿔줍니다.
--    (category_id는 그대로 두고 name만 변경 → 기존 게시글 FK가 깨지지 않음)
UPDATE Category SET name = '비건식'     WHERE name = '레시피';
UPDATE Category SET name = '자유게시판' WHERE name = '자유';
UPDATE Category SET name = '다이어트'   WHERE name = '꿀팁';

-- 아직 없는 카테고리(맛/가성비) 추가
INSERT IGNORE INTO Category (name) VALUES ('맛'), ('가성비');

-- 확인용
SELECT category_id, name FROM Category ORDER BY category_id;

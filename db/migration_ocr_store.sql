-- 영수증 분석 내역에 OCR로 인식한 매장명을 저장한다. 기존 DB에서 한 번만 실행한다.
-- 실행: mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db\migration_ocr_store.sql

USE jachi_nutritionist;

ALTER TABLE OCR_record
    ADD COLUMN store_name VARCHAR(50) NOT NULL DEFAULT '마트' AFTER user_id;

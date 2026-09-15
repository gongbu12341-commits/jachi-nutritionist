-- 기존 DB에서 한 번 실행. 과거 결과는 소급 생성하지 않는다.
USE jachi_nutritionist;
ALTER TABLE OCR_record ADD COLUMN result_items JSON NULL;

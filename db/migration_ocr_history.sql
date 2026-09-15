-- 메인 화면의 영수증 분석 내역에 필요한 요약값을 추가한다. 기존 DB에서 한 번만 실행한다.
-- 실행: mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db\migration_ocr_history.sql

USE jachi_nutritionist;

ALTER TABLE OCR_record
    ADD COLUMN item_count INT NOT NULL DEFAULT 0 AFTER user_id,
    ADD COLUMN total_price INT NOT NULL DEFAULT 0 AFTER item_count;

-- 과거 분석 기록은 연결된 식재료함 데이터로 가능한 범위에서 복원한다.
UPDATE OCR_record AS o
LEFT JOIN (
    SELECT ocr_id,
           COUNT(*) AS item_count,
           COALESCE(SUM(COALESCE(total_price, price, 0)), 0) AS total_price
    FROM Inventory
    WHERE ocr_id IS NOT NULL
    GROUP BY ocr_id
) AS summary ON summary.ocr_id = o.ocr_id
SET o.item_count = COALESCE(summary.item_count, 0),
    o.total_price = COALESCE(summary.total_price, 0);

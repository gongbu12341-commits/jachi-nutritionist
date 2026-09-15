-- 기존 Inventory를 실제 상품명·단가·총액 분리 구조로 업그레이드한다.
-- 이 파일은 한 번만 실행한다.

USE jachi_nutritionist;

ALTER TABLE Inventory
    ADD COLUMN original_name VARCHAR(150) NULL AFTER food_id,
    ADD COLUMN total_price INT NULL AFTER price;

UPDATE Inventory AS i
LEFT JOIN Food_dictionary AS f ON f.food_id = i.food_id
SET i.original_name = COALESCE(i.custom_name, f.food_name, '이름 없음'),
    i.total_price = CASE
        WHEN i.price IS NULL THEN NULL
        WHEN i.quantity BETWEEN 1 AND 100 THEN i.price * i.quantity
        ELSE i.price
    END
WHERE i.original_name IS NULL OR i.total_price IS NULL;

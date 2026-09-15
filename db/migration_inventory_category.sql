-- 기존 식재료함에 대표 아이콘용 대분류를 추가한다. 기존 DB에서 한 번만 실행한다.
-- 실행: mysql --default-character-set=utf8mb4 -u root -p jachi_nutritionist < db\migration_inventory_category.sql

USE jachi_nutritionist;

ALTER TABLE Inventory
    ADD COLUMN food_category VARCHAR(20) NOT NULL DEFAULT 'other' AFTER unit;

-- 기존 데이터는 대표적인 상품명 키워드로 초기 분류한다. 이후 화면에서 수정할 수 있다.
UPDATE Inventory
SET food_category = CASE
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '생선|고등어|연어|참치|오징어|문어|낙지|새우|조개|해산물' THEN 'seafood'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '우유|요거트|요구르트|치즈|버터|크림|계란|달걀' THEN 'dairy'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '닭|치킨|소고기|쇠고기|돼지|삼겹살|목살|고기|햄|소시지|오리' THEN 'meat'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '음료|주스|프로틴|커피|생수|탄산' THEN 'drink'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '사과|바나나|딸기|포도|수박|참외|복숭아|자두|귤|오렌지|키위|망고|과일' THEN 'fruit'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '양파|대파|쪽파|배추|상추|오이|고추|브로콜리|당근|버섯|토마토|감자|고구마|마늘|깻잎|채소|나물' THEN 'vegetable'
    WHEN LOWER(COALESCE(original_name, custom_name, '')) REGEXP '쌀|밥|현미|귀리|보리|밀|빵|면|시리얼|국수|파스타' THEN 'grain'
    ELSE 'other'
END;

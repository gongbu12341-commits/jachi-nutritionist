-- =========================================================
-- 한 달 식비 예산·지출 기록 마이그레이션 (이미 데이터가 있는 기존 DB용)
--   * 새로 설치하는 경우엔 jachi_nutritionist_schema.sql만 실행하면 되고, 이 파일은 불필요합니다.
--   * 백엔드를 시작하면 이 테이블이 자동으로 만들어지므로(create_all), 보통은 따로 실행하지 않아도 됩니다.
--   * 기존 식재료함 재료는 /api/budget/summary를 처음 부를 때 지출 기록으로 자동으로 옮겨집니다.
-- =========================================================

-- 한 달 식비 예산 (회원당 1행)
CREATE TABLE IF NOT EXISTS User_budget (
    user_id        INT           NOT NULL,
    monthly_budget INT           NOT NULL,             -- 원 단위
    updated_at     DATETIME      NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_budget_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 식비 지출 기록 (식재료함에 넣을 때 함께 기록, 재료를 지워도 남음)
CREATE TABLE IF NOT EXISTS Food_expense (
    expense_id     INT           NOT NULL AUTO_INCREMENT,
    user_id        INT           NOT NULL,
    inventory_id   INT           NULL,                  -- 어느 식재료함 항목에서 생긴 지출인지
    item_name      VARCHAR(150)  NULL,
    food_category  VARCHAR(20)   NOT NULL DEFAULT 'other',
    amount         INT           NOT NULL DEFAULT 0,    -- 원 단위
    spent_at       DATETIME      NOT NULL,              -- 한국 시간 기준
    PRIMARY KEY (expense_id),
    INDEX idx_expense_user_spent (user_id, spent_at),
    INDEX ix_Food_expense_inventory_id (inventory_id),
    CONSTRAINT fk_expense_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================================================
-- 챗봇 대화 기록 마이그레이션 (이미 데이터가 있는 기존 DB용)
--   * 새로 설치하는 경우엔 jachi_nutritionist_schema.sql만 실행하면 되고, 이 파일은 불필요합니다.
--   * 백엔드를 시작하면 이 테이블이 자동으로 만들어지므로(create_all), 보통은 따로 실행하지 않아도 됩니다.
-- =========================================================

CREATE TABLE IF NOT EXISTS Chat_message (
    message_id     INT           NOT NULL AUTO_INCREMENT,
    user_id        INT           NOT NULL,
    role           VARCHAR(10)   NOT NULL,
    content        TEXT          NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id),
    INDEX idx_chat_user (user_id),
    CONSTRAINT fk_chat_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

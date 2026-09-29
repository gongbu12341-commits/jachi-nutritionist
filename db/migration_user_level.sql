-- =========================================================
-- 회원 레벨·출석 마이그레이션 (이미 데이터가 있는 기존 DB용)
--   * 새로 설치하는 경우엔 jachi_nutritionist_schema.sql만 실행하면 되고, 이 파일은 불필요합니다.
--   * 백엔드를 시작하면 이 테이블이 자동으로 만들어지므로(create_all), 보통은 따로 실행하지 않아도 됩니다.
--   * 레벨 경험치는 게시글·좋아요·별점·출석 기록에서 계산하므로 출석 테이블만 추가합니다.
-- =========================================================

CREATE TABLE IF NOT EXISTS User_attendance (
    user_id        INT           NOT NULL,
    attend_date    DATE          NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, attend_date),
    CONSTRAINT fk_attendance_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

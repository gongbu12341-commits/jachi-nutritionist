-- =========================================================
--  자취영양사 (Jachi Nutritionist) - Database Schema (MySQL)
--  Charset: utf8mb4 (한글 + 이모지 저장 가능)
--
--  [설계 요약]
--   - 별점: Post_rating 테이블로 분리 (user_id+post_id 복합 PK → 유저당 글당 1회)
--   - 좋아요 수: 캐시 컬럼 없이 Post_like 를 COUNT(*) 로 계산
--   - 영양성분: FLOAT 대신 DECIMAL 사용 (정확한 합산)
--   - 수정일시: 주요 테이블에 updated_at (수정 시 자동 갱신)
--   - 삭제 정책: User 는 소프트 삭제(deleted_at) → 탈퇴해도 글/댓글 보존
--   - 적정가 검색: Post(category_id, recipe_price) 복합 인덱스로 최적화
-- =========================================================

-- 실행 시 기존 DB 초기화가 필요하면 아래 주석을 해제하세요.
-- DROP DATABASE IF EXISTS jachi_nutritionist;
CREATE DATABASE IF NOT EXISTS jachi_nutritionist
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
USE jachi_nutritionist;


-- =========================================================
--  1. 참조되지 않는(독립) 테이블 먼저 생성
-- =========================================================

-- 사용자
CREATE TABLE User (
    user_id        INT           NOT NULL AUTO_INCREMENT,
    user_name      VARCHAR(45)   NOT NULL,
    user_password  VARCHAR(255)  NOT NULL,             -- 해시 저장 기준으로 넉넉하게
    user_email     VARCHAR(100)  NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at     DATETIME      NULL DEFAULT NULL,     -- 탈퇴 시각 (소프트 삭제)
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_user_email (user_email)               -- 이메일 중복 가입 방지
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 게시글 카테고리 (레시피 / 자유 / 꿀팁)
CREATE TABLE Category (
    category_id    INT           NOT NULL AUTO_INCREMENT,
    name           VARCHAR(45)   NOT NULL,
    PRIMARY KEY (category_id),
    UNIQUE KEY uq_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 음식 사전
CREATE TABLE Food_dictionary (
    food_id        INT           NOT NULL AUTO_INCREMENT,
    food_name      VARCHAR(45)   NOT NULL,
    calories       DECIMAL(6,1)  NULL,                  -- 예: 1500.5 kcal 까지
    carbs          DECIMAL(5,1)  NULL,                  -- 예: 9999.9 g 까지
    fat            DECIMAL(5,1)  NULL,
    protein        DECIMAL(5,1)  NULL,
    PRIMARY KEY (food_id),
    KEY idx_food_name (food_name)                       -- 이름으로 검색/매칭이 잦으므로 인덱스
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- OCR 영수증 분석 기록
CREATE TABLE OCR_record (
    result_items   JSON          NULL, -- 분석 당시 상품 목록; 식재료함 수정·삭제와 독립
    ocr_id         INT           NOT NULL AUTO_INCREMENT,
    user_id        INT           NOT NULL,
    store_name     VARCHAR(50)   NOT NULL DEFAULT '마트', -- OCR로 인식한 상호·지점명
    item_count     INT           NOT NULL DEFAULT 0,     -- 분석에서 인식한 상품 행 수
    total_price    INT           NOT NULL DEFAULT 0,     -- 분석 당시 상품 합계
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ocr_id),
    KEY idx_ocr_user (user_id),
    CONSTRAINT fk_ocr_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 게시글
--   * 별점(star)/좋아요수(like_count) 컬럼은 두지 않음 (집계로 계산).
--   * user 를 소프트 삭제하므로 실제 DELETE 는 발생하지 않지만,
--     FK 는 CASCADE 로 두어도 무방(발동할 일이 없음).
CREATE TABLE Post (
    post_id        INT           NOT NULL AUTO_INCREMENT,
    user_id        INT           NOT NULL,
    category_id    INT           NOT NULL,
    title          VARCHAR(45)   NOT NULL,
    content        TEXT          NULL,
    image_url      VARCHAR(255)  NULL,                   -- URL은 45자로 부족할 수 있어 255로
    ingredients    JSON          NULL,                   -- 재료 태그 목록 (예: ["김치","참치","대파"])
    calories       INT           NULL,                   -- 예상 칼로리(kcal). 자유게시판 글은 보통 NULL
    recipe_detail  JSON          NULL,                   -- 레시피 글의 조리 시간·인분·재료 분량·조리 순서·도구
    recipe_price   INT           NULL,                   -- 적정가 필터의 기준값 (예상 비용)
    view_count     INT           NOT NULL DEFAULT 0,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id),
    KEY idx_post_user (user_id),
    KEY idx_post_category_price (category_id, recipe_price),  -- 적정가 검색 최적화(복합 인덱스)
    CONSTRAINT fk_post_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_post_category
        FOREIGN KEY (category_id) REFERENCES Category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 식재료함
CREATE TABLE Inventory (
    id             INT           NOT NULL AUTO_INCREMENT,
    user_id        INT           NOT NULL,
    ocr_id         INT           NULL,                   -- 수동 추가 시 NULL 가능
    food_id        INT           NULL,                   -- 사전 매칭 실패 시 NULL 가능
    original_name  VARCHAR(150)  NULL,                   -- 영수증에 적힌 실제 상품명
    price          INT           NULL,                   -- 상품 단가
    total_price    INT           NULL,                   -- 수량을 반영한 행 합계
    quantity       INT           NULL,
    unit           VARCHAR(10)   NULL,
    food_category  VARCHAR(20)   NOT NULL DEFAULT 'other', -- 식재료함 대표 아이콘 대분류
    custom_name    VARCHAR(100)  NULL,                   -- 사전에 없는 재료명 직접 입력
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_inv_user (user_id),
    KEY idx_inv_ocr (ocr_id),
    KEY idx_inv_food (food_id),
    CONSTRAINT fk_inv_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_inv_ocr
        FOREIGN KEY (ocr_id) REFERENCES OCR_record (ocr_id)
        ON DELETE SET NULL,                              -- OCR 기록 지워져도 재료는 남김
    CONSTRAINT fk_inv_food
        FOREIGN KEY (food_id) REFERENCES Food_dictionary (food_id)
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 댓글 (별점 없음 - 순수하게 글 내용만 담당)
CREATE TABLE Comment (
    comment_id     INT           NOT NULL AUTO_INCREMENT,
    post_id        INT           NOT NULL,
    user_id        INT           NOT NULL,
    content        VARCHAR(500)  NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (comment_id),
    KEY idx_comment_post (post_id),
    KEY idx_comment_user (user_id),
    CONSTRAINT fk_comment_post
        FOREIGN KEY (post_id) REFERENCES Post (post_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_comment_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 별점 (user_id + post_id 복합 PK → 유저당 글당 1회만 → 중복 별점 원천 차단)
CREATE TABLE Post_rating (
    user_id        INT           NOT NULL,
    post_id        INT           NOT NULL,
    star           TINYINT       NOT NULL,               -- 1~5
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, post_id),
    KEY idx_rating_post (post_id),
    CONSTRAINT chk_rating_star
        CHECK (star BETWEEN 1 AND 5),                    -- 이상값 방지 (MySQL 8.0.16+)
    CONSTRAINT fk_rating_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_rating_post
        FOREIGN KEY (post_id) REFERENCES Post (post_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 좋아요 (user_id + post_id 복합 PK → 중복 좋아요 원천 차단)
CREATE TABLE Post_like (
    user_id        INT           NOT NULL,
    post_id        INT           NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, post_id),
    KEY idx_like_post (post_id),
    CONSTRAINT fk_like_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_like_post
        FOREIGN KEY (post_id) REFERENCES Post (post_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 출석 (user_id + attend_date 복합 PK → 하루 1번만 기록 → 레벨 경험치 중복 지급 차단)
CREATE TABLE User_attendance (
    user_id        INT           NOT NULL,
    attend_date    DATE          NOT NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, attend_date),
    CONSTRAINT fk_attendance_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;



-- 챗봇 대화 기록 (role: 'user' 질문 / 'assistant' 답변)
CREATE TABLE Chat_message (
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

-- 한 달 식비 예산 (회원당 1행)
CREATE TABLE User_budget (
    user_id        INT           NOT NULL,
    monthly_budget INT           NOT NULL,             -- 원 단위
    updated_at     DATETIME      NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_budget_user
        FOREIGN KEY (user_id) REFERENCES User (user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 식비 지출 기록 (식재료함에 넣을 때 함께 기록, 재료를 지워도 남음)
CREATE TABLE Food_expense (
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

-- (카테고리 3종)
INSERT INTO Category (name) VALUES ('비건식'), ('다이어트'), ('맛'), ('가성비'), ('자유게시판');

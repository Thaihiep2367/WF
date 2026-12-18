-- ============================================================================
-- [MÔN 3: BACK-END & CSDL — IN4533] FILE 01: POSTGRESQL FULL SCHEMA (CHUẨN 3NF)
-- Dự án: Word Farm Pixel 2D (Pixel2DST) — Kết nối PostgreSQL 16+ thật
-- Gồm 12 bảng chuẩn quan hệ, ràng buộc CHECK, FOREIGN KEY, UNIQUE INDEX
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- Hỗ trợ hàm gen_random_uuid() tạo khóa chính UUID

-- 1. Bảng tài khoản người chơi (Auth Chương 5 IN4211 + IN4533)
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- Khóa chính UUID
    username        VARCHAR(32) NOT NULL,                       -- Tên đăng nhập 3-20 ký tự
    password_hash   TEXT NOT NULL,                              -- Mật khẩu đã băm PBKDF2 có muối (tuyệt đối không lưu thô!)
    created_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()          -- Thời điểm tạo chuẩn UTC
);
-- Chỉ mục duy nhất không phân biệt hoa/thường chống trùng tên đăng ký (HTTP 409 Conflict)
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_username_lower ON users (LOWER(username));

-- 2. Bảng Refresh Token xoay vòng phiên đăng nhập an toàn
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token           TEXT NOT NULL UNIQUE,
    expires_at_utc  TIMESTAMPTZ NOT NULL,
    is_revoked      BOOLEAN NOT NULL DEFAULT FALSE
);

-- 3. Bảng Hồ sơ Anh hùng & Vị trí bản đồ 2.5D
CREATE TABLE IF NOT EXISTS hero_profiles (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    display_name    VARCHAR(32) NOT NULL DEFAULT 'Trình',
    role            VARCHAR(16) NOT NULL DEFAULT 'Farmer'
                    CHECK (role IN ('Farmer', 'Ranger', 'Assassin', 'Paladin', 'Mage', 'Trapper', 'Alchemist', 'Cleric', 'Blacksmith', 'Bard', 'Gundam')),
    level           INT NOT NULL DEFAULT 1 CHECK (level >= 1),
    exp             INT NOT NULL DEFAULT 0 CHECK (exp >= 0),
    gold            INT NOT NULL DEFAULT 320 CHECK (gold >= 0),          -- Chặn âm tiền ở cấp DB
    unlocked_stage  INT NOT NULL DEFAULT 1 CHECK (unlocked_stage BETWEEN 1 AND 25),
    scarecrow_hp    SMALLINT NOT NULL DEFAULT 2 CHECK (scarecrow_hp BETWEEN 0 AND 2),
    unlocked_roles_json TEXT NOT NULL DEFAULT '["Farmer"]',
    loadout_json    TEXT NOT NULL DEFAULT '["carrot","tomato","potato"]',
    active_bag_json TEXT NOT NULL DEFAULT '["small_health_potion","green_antidote","iron_bear_trap","ancient_hint_scroll","espresso_shot","frost_freeze_vial"]',
    pos_x           DOUBLE PRECISION NOT NULL DEFAULT 12.0,
    pos_y           DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    facing          VARCHAR(16) NOT NULL DEFAULT 'south',
    updated_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Danh mục 5 loại Nông sản trồng làm Máu (1-5 HP)
CREATE TABLE IF NOT EXISTS crop_catalog (
    crop_key        VARCHAR(24) PRIMARY KEY
                    CHECK (crop_key IN ('carrot', 'tomato', 'potato', 'watermelon', 'pumpkin', 'corn', 'broccoli', 'eggplant', 'berry', 'beetroot', 'grape')),
    name_en         VARCHAR(32) NOT NULL,
    name_vi         VARCHAR(32) NOT NULL,
    base_hp         INT NOT NULL CHECK (base_hp BETWEEN 1 AND 5),
    grow_seconds    INT NOT NULL CHECK (grow_seconds > 0),
    seed_price      INT NOT NULL CHECK (seed_price > 0),
    sell_price      INT NOT NULL CHECK (sell_price > 0)
);

-- 5. Kho Hạt Giống & Nông Sản Thu Hoạch (Liên kết Nông Trại <-> Hang Động)
CREATE TABLE IF NOT EXISTS crop_inventories (
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_key        VARCHAR(24) NOT NULL REFERENCES crop_catalog(crop_key),
    seed_qty        INT NOT NULL DEFAULT 0 CHECK (seed_qty >= 0),
    produce_qty     INT NOT NULL DEFAULT 0 CHECK (produce_qty >= 0),
    PRIMARY KEY (user_id, crop_key)
);

-- 6. 16 Ô Đất Nông Trại (State Machine: Empty -> Tilled -> Growing <-> Pest -> Harvestable)
CREATE TABLE IF NOT EXISTS farm_plots (
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plot_index         SMALLINT NOT NULL CHECK (plot_index BETWEEN 0 AND 15),
    crop_key           VARCHAR(24) NULL REFERENCES crop_catalog(crop_key),
    state              VARCHAR(16) NOT NULL DEFAULT 'Empty'
                       CHECK (state IN ('Empty', 'Tilled', 'Growing', 'Pest', 'Harvestable')),
    is_watered         BOOLEAN NOT NULL DEFAULT FALSE,
    planted_at_utc     TIMESTAMPTZ NULL,
    mature_at_utc      TIMESTAMPTZ NULL, -- Mốc chín chuẩn giờ Server chống gian lận đồng hồ!
    pest_paused_at_utc TIMESTAMPTZ NULL,
    PRIMARY KEY (user_id, plot_index)
);

-- 7. Danh mục 24 Vật phẩm Balo Chiến Đấu (Tier D -> SS, tên tiếng Anh chuẩn)
CREATE TABLE IF NOT EXISTS item_catalog (
    item_code       VARCHAR(36) PRIMARY KEY,
    name_en         VARCHAR(64) NOT NULL,
    tier            VARCHAR(8) NOT NULL CHECK (tier IN ('D', 'C', 'B', 'A', 'S', 'SPlus', 'SS')),
    buy_price       INT NOT NULL CHECK (buy_price > 0),
    icon_path       VARCHAR(160) NOT NULL,
    vfx_key         VARCHAR(48) NOT NULL,
    short_effect_en TEXT NOT NULL
);

-- 8. Túi đồ Vật phẩm Chiến đấu của người chơi
CREATE TABLE IF NOT EXISTS backpack_items (
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_code       VARCHAR(36) NOT NULL REFERENCES item_catalog(item_code),
    quantity        INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    PRIMARY KEY (user_id, item_code)
);

-- 9. Bảng 100 Từ Vựng Nông Sản Việt Nam (Seed từ vocab_dataset.js)
CREATE TABLE IF NOT EXISTS vocab_words (
    id              INT PRIMARY KEY,
    word            VARCHAR(32) NOT NULL UNIQUE,
    meaning_vi      VARCHAR(128) NOT NULL,
    category        VARCHAR(32) NOT NULL,
    clue_vi         TEXT NOT NULL
);

-- 10. Tiến trình học từ vựng (Đã thuộc / Cần ôn) theo từng người chơi
CREATE TABLE IF NOT EXISTS user_vocab_progress (
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vocab_id            INT NOT NULL REFERENCES vocab_words(id) ON DELETE CASCADE,
    mastery             VARCHAR(16) NOT NULL CHECK (mastery IN ('Unseen', 'NeedReview', 'Mastered')),
    last_practiced_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, vocab_id)
);
CREATE INDEX IF NOT EXISTS ix_vocab_progress_user_mastery ON user_vocab_progress (user_id, mastery);

-- 11. Danh sách Quái vật đã gặp (để Popup Cuộn Giấy chỉ bật 1 lần duy nhất)
CREATE TABLE IF NOT EXISTS seen_monsters (
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    monster_code    VARCHAR(48) NOT NULL,
    first_seen_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, monster_code)
);

-- 12. Nhật ký Phiên Chiến Đấu 10 Màn Multi-Wave
CREATE TABLE IF NOT EXISTS battle_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stage_number    INT NOT NULL CHECK (stage_number BETWEEN 1 AND 25),
    current_wave    INT NOT NULL DEFAULT 1,
    total_waves     INT NOT NULL DEFAULT 2,
    state           VARCHAR(16) NOT NULL CHECK (state IN ('Preparing', 'InProgress', 'Victory', 'Defeat', 'Retreated')),
    gold_earned     INT NOT NULL DEFAULT 0,
    exp_earned      INT NOT NULL DEFAULT 0,
    started_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at_utc TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS ix_battle_sessions_user_time ON battle_sessions (user_id, started_at_utc DESC);

-- ============================================================================
-- [MÔN 3: BACK-END IN4533] FILE 05: FULL CLOUD SAVE & SINGLE ACTIVE SESSION
-- 1. Bảng player_cloud_states: lưu 100% tiến trình mở rộng có state_version chống ghi đè
-- 2. Bảng active_sessions: kiểm soát 1 phiên đăng nhập duy nhất (KickOld / BlockNew / GlobalLock)
-- 3. Cập nhật hero_profiles hỗ trợ đủ 11 Chức Vụ (thêm Gundam) & refresh_tokens.session_id
-- ============================================================================

ALTER TABLE hero_profiles DROP CONSTRAINT IF EXISTS hero_profiles_role_check;
ALTER TABLE hero_profiles ADD CONSTRAINT hero_profiles_role_check
  CHECK (role IN ('Farmer', 'Ranger', 'Assassin', 'Paladin', 'Mage', 'Trapper', 'Alchemist', 'Cleric', 'Blacksmith', 'Bard', 'Gundam'));

ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS session_id UUID NULL;

CREATE TABLE IF NOT EXISTS player_cloud_states (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    state_version   BIGINT NOT NULL DEFAULT 1,
    state_json      TEXT NOT NULL DEFAULT '{}',
    updated_at_utc  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS active_sessions (
    user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    session_id         UUID NOT NULL,
    username           VARCHAR(32) NOT NULL DEFAULT '',
    device_label       VARCHAR(128) NOT NULL DEFAULT 'Web Browser',
    ip_address         VARCHAR(64) NOT NULL DEFAULT '',
    created_at_utc     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_heartbeat_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at_utc     TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '6 hours')
);
CREATE INDEX IF NOT EXISTS ix_active_sessions_heartbeat ON active_sessions (last_heartbeat_utc DESC);

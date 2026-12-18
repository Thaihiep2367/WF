-- ============================================================================
-- [SYNC FULL GAME DATA] 04_sync_full_game_data.sql
-- Đồng bộ toàn bộ dữ liệu game (10 Roles, 32 Quái 5 cấp, 25 Màn 5 bậc, 36 Hiệu ứng
-- & hồ sơ tài khoản thaihiep) vào PostgreSQL word_farm_pixel2d!
-- ============================================================================

-- 1. Nới ràng buộc CHECK của hero_profiles & battle_sessions cho 10 Roles & 25 Màn
ALTER TABLE hero_profiles DROP CONSTRAINT IF EXISTS hero_profiles_role_check;
ALTER TABLE hero_profiles ADD CONSTRAINT hero_profiles_role_check
  CHECK (role IN ('Farmer', 'Ranger', 'Assassin', 'Paladin', 'Mage', 'Trapper', 'Alchemist', 'Cleric', 'Blacksmith', 'Bard'));

ALTER TABLE hero_profiles DROP CONSTRAINT IF EXISTS hero_profiles_unlocked_stage_check;
ALTER TABLE hero_profiles ADD CONSTRAINT hero_profiles_unlocked_stage_check
  CHECK (unlocked_stage BETWEEN 1 AND 25);

ALTER TABLE battle_sessions DROP CONSTRAINT IF EXISTS battle_sessions_stage_number_check;
ALTER TABLE battle_sessions ADD CONSTRAINT battle_sessions_stage_number_check
  CHECK (stage_number BETWEEN 1 AND 25);

-- 2. Bảng danh mục 10 Chức Vụ (Roles)
CREATE TABLE IF NOT EXISTS role_catalog (
    role_id         VARCHAR(24) PRIMARY KEY,
    name_vi         VARCHAR(48) NOT NULL,
    attack_style    VARCHAR(16) NOT NULL CHECK (attack_style IN ('melee', 'ranged')),
    unlock_price    INT NOT NULL DEFAULT 0,
    favorite_crop   VARCHAR(24) NULL,
    banned_crop     VARCHAR(24) NULL,
    vfx_key         VARCHAR(48) NOT NULL,
    skill_short     TEXT NOT NULL
);

INSERT INTO role_catalog (role_id, name_vi, attack_style, unlock_price, favorite_crop, banned_crop, vfx_key, skill_short) VALUES
  ('Farmer',     'Nông Dân',    'melee',  0,   NULL,         NULL,         'spear_thrust',          'Chọt giáo cận chiến. Bù Nhìn 2 HP, Combo x2 hồi +1 HP, +25% Vàng.'),
  ('Ranger',     'Xạ Thủ',      'ranged', 250, 'carrot',     'pumpkin',    'arrow_original',        'Bắn tên tầm xa bỏ qua Khiêu Khích & Quái Bay. +15% Crit/Cà Rốt, mở chữ đầu.'),
  ('Assassin',   'Sát Thủ',     'melee',  350, 'tomato',     'watermelon', 'double_slash',          'Áp sát chém 2 nhát liên hoàn. Đòn đầu x2, né 30%, 10s Thần Tốc (+1 lượt).'),
  ('Paladin',    'Hộ Vệ',       'melee',  450, 'pumpkin',    'tomato',     'sword_gold',            'Lao tới chém kiếm vàng. Bí Ngô 6 HP, Combo x3 dựng Khiên Thánh đỡ 100% & phản 1 DMG.'),
  ('Mage',       'Pháp Sư',     'ranged', 550, 'watermelon', 'potato',     'arcane_missiles',       'Phép tầm xa bỏ qua Khiêu Khích. 5 hệ (20%/hệ): Lửa, Điện, Thảo, Băng, Phép thuần.'),
  ('Trapper',    'Thợ Săn Bẫy', 'ranged', 300, 'potato',     'watermelon', 'arrow_green',           'Nỏ bẫy tầm xa bỏ qua Khiêu Khích & Quái Bay. Phá Taunt/hạ Quái Bay, Combo chẵn choáng +1 lượt.'),
  ('Alchemist',  'Giả Kim Sư',  'ranged', 400, 'tomato',     'pumpkin',    'arcane_missiles_green', 'Ném lọ độc tầm xa bỏ qua Khiêu Khích. Gắn Axit (-1 HP/lượt); Combo >= 3 nổ lan 1 DMG.'),
  ('Cleric',     'Mục Sư',      'ranged', 450, 'watermelon', 'carrot',     'arcane_beam_gold',      'Tia sáng tầm xa bỏ qua Khiêu Khích. Tự giải bùa xấu; Combo chẵn hồi +1 HP & +1T Miễn Nhiễm.'),
  ('Blacksmith', 'Thợ Rèn',     'melee',  500, 'pumpkin',    'carrot',     'ground_slam',           'Nện búa cận chiến phá sạch Giáp (+1 DMG vào quái có Giáp). Combo chẵn rèn +1 Khiên & Gai Phản.'),
  ('Bard',       'Nhạc Công',   'ranged', 600, 'carrot',     'potato',     'arcane_missiles_pink',  'Sóng âm tầm xa +10s mỗi lượt & mở nghĩa VN từ Combo x1. Combo x3 AoE 1 DMG, +20% Vàng & EXP.')
ON CONFLICT (role_id) DO UPDATE SET
  name_vi = EXCLUDED.name_vi, attack_style = EXCLUDED.attack_style, unlock_price = EXCLUDED.unlock_price,
  favorite_crop = EXCLUDED.favorite_crop, banned_crop = EXCLUDED.banned_crop, vfx_key = EXCLUDED.vfx_key, skill_short = EXCLUDED.skill_short;

-- 3. Bảng danh mục 32 Quái Vật (5 Cấp Quái + Vàng/EXP rơi theo cấp)
CREATE TABLE IF NOT EXISTS monster_catalog (
    monster_code    VARCHAR(48) PRIMARY KEY,
    rank_tier       SMALLINT NOT NULL CHECK (rank_tier BETWEEN 1 AND 5),
    tier_label      VARCHAR(32) NOT NULL,
    name_vi         VARCHAR(64) NOT NULL,
    hp              INT NOT NULL,
    dmg             INT NOT NULL,
    turn_timer      INT NOT NULL,
    attack_style    VARCHAR(16) NOT NULL,
    is_boss         BOOLEAN NOT NULL DEFAULT FALSE,
    drop_gold       INT NOT NULL,
    drop_exp        INT NOT NULL,
    skill_desc      TEXT NOT NULL
);

INSERT INTO monster_catalog (monster_code, rank_tier, tier_label, name_vi, hp, dmg, turn_timer, attack_style, is_boss, drop_gold, drop_exp, skill_desc) VALUES
  ('slime',                       1, 'Thường',      'Slime Hang',          2, 1, 2, 'melee',  FALSE, 10,  6,   'Quái cận chiến nhảy húc 1 DMG.'),
  ('frog',                        1, 'Thường',      'Ếch Đầm Lầy',         2, 1, 1, 'melee',  FALSE, 10,  6,   'Bật nhảy cận chiến đánh mỗi lượt (1T).'),
  ('cave_spider',                 1, 'Thường',      'Nhện Hang Độc',       2, 1, 2, 'melee',  FALSE, 10,  6,   'Lao sát đất cắn gây Trúng Độc.'),
  ('explosive_shroom',            1, 'Thường',      'Nấm Cảm Tử',          2, 2, 3, 'melee',  FALSE, 10,  6,   'Hết 3 lượt tự nổ AoE 2 DMG + Thiêu Đốt.'),
  ('wisp',                        1, 'Thường',      'Đom Đóm Hồi Sinh',    2, 0, 2, 'ranged', FALSE, 10,  6,   'Bắn cầu ánh sáng hồi +1 HP cho đồng minh.'),
  ('slime-glacial-blue',          1, 'Thường',      'Slime Băng',          3, 1, 2, 'melee',  FALSE, 10,  6,   'Nhảy húc băng gây 1 DMG & cắt 5s lượt kế.'),
  ('goblin_thief',                1, 'Thường',      'Goblin Trộm Vàng',    3, 1, 1, 'melee',  FALSE, 35,  6,   'Đánh mỗi lượt (1T) — hạ gục rơi thưởng thêm +25G.'),
  ('ghost',                       2, 'Tinh Anh',    'Bóng Ma Hang',        2, 1, 2, 'melee',  FALSE, 22,  14,  'Lướt tàng hình áp sát (Stealth).'),
  ('slime-toxic-green',           2, 'Tinh Anh',    'Slime Độc',           3, 1, 2, 'melee',  FALSE, 22,  14,  'Nhảy phun độc gây 1 DMG + Trúng Độc.'),
  ('slime-neon-pink',             2, 'Tinh Anh',    'Slime Hút Máu',       3, 1, 2, 'melee',  FALSE, 22,  14,  'Nhảy cắn hút máu hồi +1 HP.'),
  ('slime-golden-hour',           2, 'Tinh Anh',    'Slime Giáp Vàng',     3, 1, 2, 'melee',  FALSE, 42,  14,  'Có 1 tầng Giáp Vàng; hạ rơi thêm +20G.'),
  ('frog-glacial-blue',           2, 'Tinh Anh',    'Ếch Băng Tốc',        3, 1, 1, 'melee',  FALSE, 22,  14,  'Đánh mỗi lượt (1T) & cắt 10s lượt kế.'),
  ('skeleton_swordsman',          2, 'Tinh Anh',    'Xương Kiếm Sĩ',       3, 1, 2, 'melee',  FALSE, 22,  14,  'Khiêu Khích (Taunt) lao tới chém cận chiến.'),
  ('echo_bat',                    2, 'Tinh Anh',    'Dơi Sóng Âm',         3, 1, 2, 'ranged', FALSE, 22,  14,  'Bay né 50% cận chiến & hú xáo trộn khay chữ.'),
  ('cave_snake',                  2, 'Tinh Anh',    'Rắn Hang Độc',        3, 1, 1, 'melee',  FALSE, 22,  14,  'Đánh mỗi lượt (1T), xuyên Bù Nhìn & gây Độc.'),
  ('spore_mushroom',              2, 'Tinh Anh',    'Nấm Bào Tử Ngủ',      3, 1, 2, 'ranged', FALSE, 22,  14,  'Phun bào tử gây Độc & ẩn 1 chữ cái.'),
  ('jellyfish',                   3, 'Hiểm Họa',    'Sứa Điện',            3, 1, 2, 'ranged', FALSE, 40,  26,  'Phóng tia điện tầm xa & Phản Sốc Điện.'),
  ('eyeball',                     3, 'Hiểm Họa',    'Mắt Quỷ',             3, 1, 2, 'ranged', FALSE, 40,  26,  'Bắn laser xuyên Bù Nhìn & làm mờ gợi ý.'),
  ('flying-skull',                3, 'Hiểm Họa',    'Đầu Lâu Bay',         3, 1, 2, 'ranged', FALSE, 40,  26,  'Bay phóng thiên thạch (né 50% cận chiến).'),
  ('flying-skull-glacial-blue',   3, 'Hiểm Họa',    'Đầu Lâu Băng',        3, 1, 2, 'ranged', FALSE, 40,  26,  'Bay phóng thiên thạch băng & cắt 10s.'),
  ('ghost-glacial-blue',          3, 'Hiểm Họa',    'Bóng Ma Băng',        3, 1, 2, 'melee',  FALSE, 40,  26,  'Lướt tàng hình áp sát & cắt 10s.'),
  ('ghost-neon-pink',             3, 'Hiểm Họa',    'Bóng Ma Hút Hồn',     3, 1, 2, 'melee',  FALSE, 40,  26,  'Lướt tàng hình áp sát & hút máu +1 HP.'),
  ('illusion_moth',               3, 'Hiểm Họa',    'Bướm Ảo Giác',        3, 1, 2, 'ranged', FALSE, 40,  26,  'Bay rắc phấn ảo giác làm mờ gợi ý & ẩn chữ.'),
  ('flame_raven',                 3, 'Hiểm Họa',    'Quạ Lửa Hang',        4, 1, 2, 'ranged', FALSE, 40,  26,  'Bay phóng cầu lửa gây Thiêu Đốt.'),
  ('jellyfish-glacial-blue',      4, 'Ác Mộng',     'Sứa Điện Băng',       4, 1, 2, 'ranged', FALSE, 65,  42,  'Phóng thương điện băng, phản điện & cắt 10s.'),
  ('flying-skull-toxic-green',    4, 'Ác Mộng',     'Đầu Lâu Độc',         4, 1, 2, 'ranged', FALSE, 65,  42,  'Bay phóng cầu độc & né 50% cận chiến.'),
  ('flying-skull-arcane-violet',  4, 'Ác Mộng',     'Đầu Lâu Tím',         4, 1, 2, 'ranged', FALSE, 65,  42,  'Bay phóng cầu tím & ẩn 1 ký tự ô chữ.'),
  ('shadow_mage',                 4, 'Ác Mộng',     'Pháp Sư Bóng Tối',    4, 1, 2, 'ranged', FALSE, 65,  42,  'Bắn đạn bóng tối & che ẩn 1 ký tự.'),
  ('cave_mimic',                  4, 'Ác Mộng',     'Rương Giả Tham Lam',  4, 2, 3, 'melee',  FALSE, 105, 42,  'Có 1 Giáp, đớp 2 DMG — hạ thưởng thêm +40G.'),
  ('crystal_golem',               4, 'Ác Mộng',     'Golem Pha Lê',        5, 1, 3, 'ranged', FALSE, 65,  42,  '2 Giáp Pha Lê, Kết Giới tối đa 1 DMG & Mù gợi ý.'),
  ('fire_worm_miniboss',          5, 'Trùm Sử Thi', 'Giun Lửa Hang Sâu',  12, 2, 2, 'ranged', TRUE,  150, 100, 'Tiểu Boss phun cầu lửa 2 DMG + Thiêu Đốt & cắt 10s.'),
  ('stone_dragon_boss',           5, 'Trùm Sử Thi', 'Rồng Đá Cổ Đại',     25, 2, 2, 'ranged', TRUE,  300, 220, 'Trùm Sử Thi: Thổi Lửa, Thiên Thạch, Giáp Đá 70%/35% HP & Cuồng Nộ.')
ON CONFLICT (monster_code) DO UPDATE SET
  rank_tier = EXCLUDED.rank_tier, tier_label = EXCLUDED.tier_label, name_vi = EXCLUDED.name_vi,
  hp = EXCLUDED.hp, dmg = EXCLUDED.dmg, turn_timer = EXCLUDED.turn_timer, attack_style = EXCLUDED.attack_style,
  is_boss = EXCLUDED.is_boss, drop_gold = EXCLUDED.drop_gold, drop_exp = EXCLUDED.drop_exp, skill_desc = EXCLUDED.skill_desc;

-- 4. Bảng danh mục 25 Màn Đấu (5 Cấp Độ x 5 Màn)
CREATE TABLE IF NOT EXISTS stage_catalog (
    stage_id        INT PRIMARY KEY CHECK (stage_id BETWEEN 1 AND 25),
    tier_id         VARCHAR(16) NOT NULL,
    tier_label      VARCHAR(24) NOT NULL,
    wave_count      SMALLINT NOT NULL,
    reward_gold     INT NOT NULL,
    reward_exp      INT NOT NULL,
    is_boss_stage   BOOLEAN NOT NULL DEFAULT FALSE,
    is_final_boss   BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO stage_catalog (stage_id, tier_id, tier_label, wave_count, reward_gold, reward_exp, is_boss_stage, is_final_boss) VALUES
  (1,  'easy',   'Dễ',         2, 50,   25,   FALSE, FALSE),
  (2,  'easy',   'Dễ',         2, 65,   35,   FALSE, FALSE),
  (3,  'easy',   'Dễ',         2, 80,   45,   FALSE, FALSE),
  (4,  'easy',   'Dễ',         3, 95,   55,   FALSE, FALSE),
  (5,  'easy',   'Dễ',         3, 115,  65,   FALSE, FALSE),
  (6,  'medium', 'Trung bình', 3, 140,  80,   FALSE, FALSE),
  (7,  'medium', 'Trung bình', 3, 165,  95,   FALSE, FALSE),
  (8,  'medium', 'Trung bình', 3, 190,  110,  FALSE, FALSE),
  (9,  'medium', 'Trung bình', 3, 215,  125,  FALSE, FALSE),
  (10, 'medium', 'Trung bình', 3, 250,  145,  FALSE, FALSE),
  (11, 'hard',   'Khó',        3, 280,  165,  FALSE, FALSE),
  (12, 'hard',   'Khó',        3, 310,  185,  FALSE, FALSE),
  (13, 'hard',   'Khó',        4, 345,  205,  FALSE, FALSE),
  (14, 'hard',   'Khó',        4, 380,  230,  FALSE, FALSE),
  (15, 'hard',   'Khó',        4, 450,  270,  TRUE,  FALSE),
  (16, 'vhard',  'Siuuu khó',  4, 490,  300,  FALSE, FALSE),
  (17, 'vhard',  'Siuuu khó',  4, 530,  330,  FALSE, FALSE),
  (18, 'vhard',  'Siuuu khó',  4, 580,  360,  FALSE, FALSE),
  (19, 'vhard',  'Siuuu khó',  4, 640,  400,  FALSE, FALSE),
  (20, 'vhard',  'Siuuu khó',  4, 750,  460,  TRUE,  FALSE),
  (21, 'epic',   'Sử thi',     4, 820,  520,  FALSE, FALSE),
  (22, 'epic',   'Sử thi',     4, 900,  580,  TRUE,  FALSE),
  (23, 'epic',   'Sử thi',     5, 1000, 650,  TRUE,  FALSE),
  (24, 'epic',   'Sử thi',     5, 1150, 750,  TRUE,  FALSE),
  (25, 'epic',   'Sử thi',     5, 1500, 1000, TRUE,  TRUE)
ON CONFLICT (stage_id) DO UPDATE SET
  tier_id = EXCLUDED.tier_id, tier_label = EXCLUDED.tier_label, wave_count = EXCLUDED.wave_count,
  reward_gold = EXCLUDED.reward_gold, reward_exp = EXCLUDED.reward_exp,
  is_boss_stage = EXCLUDED.is_boss_stage, is_final_boss = EXCLUDED.is_final_boss;

-- 5. Bảng danh mục 36 Hiệu Ứng Buff / Debuff / Enemy Trait
CREATE TABLE IF NOT EXISTS effect_catalog (
    effect_key      VARCHAR(36) PRIMARY KEY,
    effect_type     VARCHAR(16) NOT NULL CHECK (effect_type IN ('Buff', 'Debuff', 'Enemy')),
    name_label      VARCHAR(64) NOT NULL,
    description_vi  TEXT NOT NULL
);

INSERT INTO effect_catalog (effect_key, effect_type, name_label, description_vi) VALUES
  ('shield',           'Buff',   'Holy / Shell Shield',               'Chặn 100% sát thương đòn đánh tiếp theo.'),
  ('atk_boost',        'Buff',   'Power Surge (x2/x3)',               'Nhân sát thương đòn đánh kế tiếp.'),
  ('crit_up',          'Buff',   'Eagle Crit (+15%)',                 'Tăng tỉ lệ nổ Chí Mạng Double Shot của Xạ Thủ.'),
  ('swiftness',        'Buff',   'Blitz Speed (10s)',                 'Giải đúng từ trong 10s được thưởng thêm +1 lượt đánh.'),
  ('regen',            'Buff',   'Nature Regen',                      'Hồi máu nông sản hoặc đồng minh.'),
  ('immunity',         'Buff',   'Antidote Resistance',               'Miễn nhiễm Độc, Thiêu Đốt, Băng & Mù gợi ý.'),
  ('element_boost',    'Buff',   'Five Elements Surge',               'Pháp Sư kích hoạt ngẫu nhiên 5 hệ (20%/hệ).'),
  ('lucky_boost',      'Buff',   'Fortune Bonus (Gold)',              'Tăng Vàng/EXP thưởng khi chiến thắng.'),
  ('thorns_buff',      'Buff',   'Thorn / Shock Guard',               'Phản sát thương lại kẻ tấn công cận chiến.'),
  ('divine_guard',     'Buff',   'Scarecrow / Angel',                 'Bù Nhìn Rơm đỡ hộ 2 HP hoặc Thiên Thần hồi sinh 100%.'),
  ('taunt',            'Enemy',  'Taunt (Khiêu Khích)',               'Buộc đòn cận chiến đánh mục tiêu Khiêu Khích trước.'),
  ('stealth',          'Enemy',  'Stealth (Tàng Hình)',               'Không thể chọn mục tiêu khi đồng hồ > 1.'),
  ('burning',          'Debuff', 'Burning (Thiêu Đốt)',               'Lửa thiêu đốt gây -1 HP đầu lượt.'),
  ('frozen',           'Debuff', 'Frozen (Đóng Băng)',                'Đóng băng hoãn +1/+2 lượt đánh của quái.'),
  ('slowed',           'Debuff', 'Frost Chill (-5/10s)',              'Cắt -5s đến -10s lượt ghép từ kế tiếp.'),
  ('poison',           'Debuff', 'Poisoned (Trúng Độc)',              'Trúng độc mất -1 HP cuối lượt.'),
  ('acid',             'Debuff', 'Acid Bleed (-1/turn)',              'Axit ăn mòn vĩnh viễn -1 HP mỗi lượt lên quái.'),
  ('paralyzed',        'Debuff', 'Shocked (Sốc Điện)',                'Sét đánh lan giật tê liệt quái kế bên & lộ hình Bóng Ma.'),
  ('blind',            'Debuff', 'Blinded Clue',                      'Làm mờ gợi ý tiếng Việt 1 lượt.'),
  ('hidden_char',      'Debuff', 'Shadow Confused',                   'Che ẩn 1 ký tự trên ô đáp án.'),
  ('stunned',          'Debuff', 'Bear Trap Stun',                    'Trói chặt: tắt Khiêu Khích & kéo Quái Bay xuống đất.'),
  ('armor_break',      'Debuff', 'Armor Shattered',                   'Phá vỡ Giáp Vàng / Giáp Pha Lê / Giáp Nham Thạch.'),
  ('cursed',           'Enemy',  'Boss Rage Curse',                   'Boss dưới 40% HP nổi Cuồng Nộ đánh mỗi lượt.'),
  ('time_freeze',      'Buff',   'Void Time Freeze',                  'Đóng băng tuyệt đối đồng hồ đếm ngược 60s.'),
  ('flying',           'Enemy',  'Airborne (Bay Lượn)',               'Quái bay né 50% đòn cận chiến; tầm xa trúng 100%.'),
  ('rapid_strike',     'Enemy',  'Rapid Strike (Đánh 1T)',            'Quái tốc độ cao tấn công mỗi lượt (1T).'),
  ('lifesteal',        'Enemy',  'Soul Drain (Hút Máu)',              'Quái hút sinh lực tự hồi +1 HP khi đánh trúng.'),
  ('self_destruct',    'Enemy',  'Volatile Bomb (Tự Nổ AoE)',         'Hết đồng hồ tự nổ AoE gây 2 DMG + Thiêu Đốt.'),
  ('crystal_barrier',  'Enemy',  'Crystal Barrier (Kết Giới)',        'Giới hạn đòn thường tối đa 1 DMG mỗi nhát.'),
  ('pierce_scarecrow', 'Enemy',  'Pierce Guard (Xuyên Bù Nhìn)',      'Đòn đánh xuyên thẳng qua Bù Nhìn Rơm.'),
  ('shuffle_tiles',    'Debuff', 'Sonic Scramble (Xáo Khay Chữ)',     'Sóng âm xáo trộn lại toàn bộ khay chữ cái.'),
  ('cleanse',          'Buff',   'Purifying Light (Thanh Tẩy)',       'Giải sạch Độc, Thiêu Đốt, Lạnh, Mù & Ẩn chữ.'),
  ('ballad_tempo',     'Buff',   'Tempo & EXP Surge (+Thời Gian)',    'Cộng thêm thời gian suy nghĩ & tăng EXP.'),
  ('aoe_burst',        'Buff',   'AoE Shockwave (Nổ Lan Toàn Sân)',   'Sát thương diện rộng lên nhiều quái cùng lúc.'),
  ('true_sight',       'Buff',   'True Sight & Reveal (Thiên Nhãn)',  'Lộ diện Bóng Ma & tự điền gợi ý chữ cái.'),
  ('evasion',          'Buff',   'Shadow Evasion (Né Đòn 30%)',       '30% né tránh hoàn toàn sát thương từ quái.')
ON CONFLICT (effect_key) DO UPDATE SET
  effect_type = EXCLUDED.effect_type, name_label = EXCLUDED.name_label, description_vi = EXCLUDED.description_vi;

-- 6. Đồng bộ đầy đủ dữ liệu hồ sơ tài khoản thaihiep (đã đăng ký qua WordFarm.API)
DO $$
DECLARE
  v_uid UUID;
BEGIN
  SELECT id INTO v_uid FROM users WHERE LOWER(username) = 'thaihiep' LIMIT 1;
  IF v_uid IS NOT NULL THEN
    -- Cập nhật Hero Profile full tiến độ (Level 20, 99,999G, Mở đủ 25 Màn)
    UPDATE hero_profiles SET
      display_name = 'thaihiep',
      role = 'Farmer',
      level = 20,
      exp = 9999,
      gold = 99999,
      unlocked_stage = 25,
      scarecrow_hp = 2,
      loadout_json = '["pumpkin","pumpkin","pumpkin"]'::jsonb,
      active_bag_json = '["angel_wings_elixir","master_quill_ink","crimson_fire_bomb","blood_rage_flask","piercing_arrow","frost_freeze_vial"]'::jsonb,
      pos_x = 12.6,
      pos_y = 5.3,
      facing = 'south',
      updated_at_utc = NOW()
    WHERE user_id = v_uid;

    -- Bơm 64 hạt & 64 quả cho cả 5 nông sản
    INSERT INTO crop_inventories (user_id, crop_key, seed_qty, produce_qty)
    SELECT v_uid, crop_key, 64, 64 FROM crop_catalog
    ON CONFLICT (user_id, crop_key) DO UPDATE SET seed_qty = 64, produce_qty = 64;

    -- Bơm 20 cái cho toàn bộ 24 vật phẩm chiến đấu
    INSERT INTO backpack_items (user_id, item_code, quantity)
    SELECT v_uid, item_code, 20 FROM item_catalog
    ON CONFLICT (user_id, item_code) DO UPDATE SET quantity = 20;

    -- 5 ô đất đầu tiên có sẵn 5 loại nông sản đã chín sẵn sàng thu hoạch
    UPDATE farm_plots SET crop_key = 'carrot',     state = 'Harvestable', is_watered = TRUE, mature_at_utc = NOW() - INTERVAL '1 minute' WHERE user_id = v_uid AND plot_index = 0;
    UPDATE farm_plots SET crop_key = 'tomato',     state = 'Harvestable', is_watered = TRUE, mature_at_utc = NOW() - INTERVAL '1 minute' WHERE user_id = v_uid AND plot_index = 1;
    UPDATE farm_plots SET crop_key = 'potato',     state = 'Harvestable', is_watered = TRUE, mature_at_utc = NOW() - INTERVAL '1 minute' WHERE user_id = v_uid AND plot_index = 2;
    UPDATE farm_plots SET crop_key = 'watermelon', state = 'Harvestable', is_watered = TRUE, mature_at_utc = NOW() - INTERVAL '1 minute' WHERE user_id = v_uid AND plot_index = 3;
    UPDATE farm_plots SET crop_key = 'pumpkin',    state = 'Harvestable', is_watered = TRUE, mature_at_utc = NOW() - INTERVAL '1 minute' WHERE user_id = v_uid AND plot_index = 4;

    -- Đồng bộ đủ 32 quái đã chạm trán trong Bách Khoa
    INSERT INTO seen_monsters (user_id, monster_code)
    SELECT v_uid, monster_code FROM monster_catalog
    ON CONFLICT (user_id, monster_code) DO NOTHING;

    -- Đồng bộ tiến độ học 90/100 từ vựng (1..80 Mastered, 81..90 NeedReview)
    INSERT INTO user_vocab_progress (user_id, vocab_id, mastery)
    SELECT v_uid, id, CASE WHEN id <= 80 THEN 'Mastered' ELSE 'NeedReview' END
    FROM vocab_words WHERE id <= 90
    ON CONFLICT (user_id, vocab_id) DO UPDATE SET mastery = EXCLUDED.mastery, last_practiced_utc = NOW();

    -- Ghi nhận 1 phiên chiến thắng mẫu Màn 25 (Sử thi) vào nhật ký battle_sessions nếu chưa có
    IF NOT EXISTS (SELECT 1 FROM battle_sessions WHERE user_id = v_uid) THEN
      INSERT INTO battle_sessions (user_id, stage_number, current_wave, total_waves, state, gold_earned, exp_earned, started_at_utc, finished_at_utc)
      VALUES (v_uid, 25, 5, 5, 'Victory', 1500, 1000, NOW() - INTERVAL '5 minutes', NOW());
    END IF;
  END IF;
END $$;

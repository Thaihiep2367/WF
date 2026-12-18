-- ============================================================================
-- [MÔN 3: BACK-END & CSDL — IN4533] FILE 03: TRUY VẤN ACID & KHÓA DÒNG FOR UPDATE
-- Minh họa thực chiến chống Race Condition (bài tập "Hai người giành chỗ cuối" IN4533)
-- và phân trang Sổ Bách Khoa 100 từ (đúng 10 từ/trang, không scrollbar).
-- ============================================================================

-- 1. GIAO DỊCH ACID + ROW LOCKING (SELECT ... FOR UPDATE) KHI MUA VẬT PHẨM TẠI SHOP
-- Ngăn lỗi 2 request bấm mua đồng thời làm âm vàng hoặc mua vượt số dư!
BEGIN;
    -- Khóa độc quyền dòng hồ sơ của người chơi đang giao dịch
    SELECT gold FROM hero_profiles WHERE user_id = '00000000-0000-0000-0000-000000000001' FOR UPDATE;
    -- Trừ tiền vàng (ràng buộc CHECK gold >= 0 bảo vệ thêm 1 tầng ở DB)
    UPDATE hero_profiles SET gold = gold - 50, updated_at_utc = NOW()
    WHERE user_id = '00000000-0000-0000-0000-000000000001' AND gold >= 50;
    -- Cộng vật phẩm vào Balo (UPSERT chuẩn PostgreSQL)
    INSERT INTO backpack_items (user_id, item_code, quantity)
    VALUES ('00000000-0000-0000-0000-000000000001', 'iron_bear_trap', 1)
    ON CONFLICT (user_id, item_code) DO UPDATE SET quantity = backpack_items.quantity + 1;
COMMIT;

-- 2. TRUY VẤN PHÂN TRANG SỔ BÁCH KHOA 100 TỪ (CHÍNH XÁC 10 TỪ / TRANG)
SELECT w.id, w.word, w.meaning_vi, w.category, w.clue_vi,
       COALESCE(p.mastery, 'Unseen') AS mastery
FROM vocab_words w
LEFT JOIN user_vocab_progress p
       ON p.vocab_id = w.id AND p.user_id = '00000000-0000-0000-0000-000000000001'
ORDER BY w.id ASC
LIMIT 10 OFFSET 0; -- Trang 1: OFFSET 0; Trang 2: OFFSET 10 ... Trang 10: OFFSET 90

-- 3. THỐNG KÊ TIẾN ĐỘ HỌC TẬP & LỊCH SỬ CHINH PHỤC HANG ĐỘNG
SELECT u.username, h.role, h.level, h.gold, h.unlocked_stage,
       COUNT(CASE WHEN p.mastery = 'Mastered' THEN 1 END) AS mastered_words,
       COUNT(CASE WHEN p.mastery = 'NeedReview' THEN 1 END) AS review_words
FROM users u
JOIN hero_profiles h ON h.user_id = u.id
LEFT JOIN user_vocab_progress p ON p.user_id = u.id
GROUP BY u.username, h.role, h.level, h.gold, h.unlocked_stage;

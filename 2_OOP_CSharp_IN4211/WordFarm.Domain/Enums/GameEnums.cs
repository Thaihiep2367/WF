// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Các kiểu liệt kê (Enums)
// Đóng gói toàn bộ tập giá trị cố định giúp tránh "magic string" trong toàn hệ thống.
// ============================================================================
namespace WordFarm.Domain.Enums;

/// <summary>10 Chức vụ (Role) chiến đấu của nhân vật chính.</summary>
public enum HeroRole
{
    Farmer = 0,     // Nông Dân: tự do chọn quả, +25% vàng, Bù Nhìn Rơm 2 HP
    Ranger = 1,     // Xạ Thủ: cấm Bí Ngô, tủ Cà Rốt (+15% Crit/quả), bắn xuyên Khiêu Khích
    Assassin = 2,   // Sát Thủ: cấm Dưa Hấu, max 2 Bí Ngô, tủ Cà Chua, đòn đầu x2, né 30%, 10s Thần Tốc
    Paladin = 3,    // Hộ Vệ: cấm Cà Chua, tủ Bí Ngô (6 HP), Khiên Thánh Combo x3 đỡ 100% & phản 1 DMG
    Mage = 4,       // Pháp Sư: cấm Khoai Tây, tủ Dưa Hấu (5 HP), 5 hệ nguyên tố 20%/hệ, bỏ qua Khiêu Khích
    Trapper = 5,    // Thợ Săn Bẫy: cấm Dưa Hấu, tủ Khoai Tây, phá Taunt & hạ Quái Bay
    Alchemist = 6,  // Giả Kim Sư: cấm Bí Ngô, tủ Cà Chua, gắn Axit & nổ lan
    Cleric = 7,     // Mục Sư: cấm Cà Rốt, tủ Dưa Hấu, giải độc & hồi máu
    Blacksmith = 8, // Thợ Rèn: cấm Cà Rốt, tủ Bí Ngô, phá giáp & rèn khiên
    Bard = 9,       // Nhạc Công: cấm Khoai Tây, tủ Cà Rốt, +10s lượt & +20% Vàng/EXP
    Gundam = 10     // Cơ Giáp Gundam: Súng Beam tầm xa + Đao Beam phá giáp & Khiên Năng Lượng
}

/// <summary>Trạng thái vòng đời của 1 ô đất Nông Trại (State Machine chuẩn Câu 2 IN4211).</summary>
public enum PlotState
{
    Empty = 0,       // Đất trống chưa cuốc
    Tilled = 1,      // Đã cuốc sẵn sàng gieo hạt
    Growing = 2,     // Đang sinh trưởng (đếm theo MatureAtUtc của Server)
    Pest = 3,        // Bị sâu bệnh (tạm dừng lớn cho tới khi giải câu đố từ vựng)
    Harvestable = 4  // Đã chín sẵn sàng thu hoạch
}

/// <summary>Trạng thái vòng đời của 1 phiên chiến đấu Hang Động 10 Màn Multi-Wave.</summary>
public enum BattleState
{
    Preparing = 0,   // Đang chuẩn bị đội hình (chưa vào đợt 1)
    InProgress = 1,  // Đang chiến đấu trong hang
    Victory = 2,     // Đã thắng toàn bộ đợt (trạng thái kết thúc)
    Defeat = 3,      // Cả 3 nông sản hết máu (trạng thái kết thúc)
    Retreated = 4    // Chủ động rút lui về Nông Trại (trạng thái kết thúc)
}

/// <summary>7 Bậc độ hiếm của 24 Vật phẩm Balo Chiến Đấu (D → SS).</summary>
public enum ItemTier
{
    D = 0,     // Phế / Troll vui
    C = 1,     // Phổ thông / Đánh cược
    B = 2,     // Chuyên trị khắc chế
    A = 3,     // Chiến thuật cao cấp
    S = 4,     // Rất hiếm (AoE / Đóng băng 60s / x2 Vàng)
    SPlus = 5, // Siêu hiếm (Blood Rage x3 / Master Quill 100%)
    SS = 6     // Huyền thoại (Angel Wings hồi sinh 100% 3 quả)
}

/// <summary>5 Hệ nguyên tố của Pháp Sư (mỗi hệ đúng 20% xác suất xuất hiện).</summary>
public enum MageElement
{
    Fire = 0,      // Lửa: thiêu đốt -1 HP cuối lượt (Fire/fireball.png)
    Lightning = 1, // Điện: sét đánh lan sang 1 quái kế bên (Lightning-strike/chain-lightning.png)
    Nature = 2,    // Thảo: hồi +1 HP nông sản (Heal/heal-aoe.png)
    Ice = 3,       // Băng: làm chậm +1 lượt quái (Frost/ice-lance.png)
    Arcane = 4     // Phép thường: năng lượng ma pháp thuần +1 DMG xuyên giáp (Arcane/arcane-missiles.png)
}

/// <summary>Trạng thái học thuộc của từng từ vựng trong Sổ Bách Khoa 100 quả.</summary>
public enum VocabMastery
{
    Unseen = 0,     // Chưa gặp
    NeedReview = 1, // Trả lời sai — Cần ôn lại (đỏ)
    Mastered = 2    // Trả lời đúng — Đã thuộc (xanh lá)
}

// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Strategy Pattern (IAttackStrategy)
// Đóng gói riêng biệt 5 chiến lược tấn công của 5 Role (đã áp dụng đủ 3 cân bằng
// & 5 hệ nguyên tố Pháp Sư: Lửa / Điện / Thảo / Băng / Năng lượng phép thường).
// ============================================================================
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;

namespace WordFarm.Domain.Strategies;

/// <summary>Ngữ cảnh truyền vào khi thực thi 1 đòn đánh của Hero.</summary>
public sealed record AttackContext(
    HeroRole Role,                 // Role hiện tại
    int ComboCount,                // Chuỗi combo hiện tại (>= 1)
    double ElapsedSeconds,         // Thời gian giải từ của lượt này
    int CarrotCountInLoadout,      // Số quả Cà Rốt đang mang (tăng +15% Crit cho Xạ Thủ)
    int PumpkinCountInLoadout,     // Số quả Bí Ngô đang mang (giảm 3s Thần Tốc cho Sát Thủ)
    bool IsFirstAttackOfWave,      // Đòn đầu tiên trong đợt (Sát Thủ x2 DMG)
    bool AlreadyUsedBlitzBonus,    // Đã dùng lượt thưởng Thần Tốc ở hiệp này chưa (chống infinite turn!)
    int DamageMultiplier,          // Hệ số nhân từ vật phẩm (Blood Rage x3 / Mushroom x2)
    Random Rng                     // Bộ sinh ngẫu nhiên (tiêm vào để dễ viết Unit Test chuẩn!)
);

/// <summary>Kết quả thực thi 1 đòn đánh (dùng để FrontEnd phát đúng hiệu ứng pixelfx).</summary>
public sealed record AttackResult(
    int DamageDealt,               // Sát thương lên mục tiêu chính
    bool BypassedTaunt,            // Có bỏ qua Khiêu Khích không
    bool IsCritical,               // Có nổ Chí Mạng không
    bool GrantedExtraTurn,         // Sát Thủ kích hoạt Ám Sát Thần Tốc (+1 lượt thưởng)
    bool GrantedHolyShield,        // Hộ Vệ đạt Combo x3 kích hoạt Khiên Thánh
    int HealHeroHp,                // Hồi HP nông sản (Nông Dân Combo x2 hoặc Pháp Sư hệ Thảo)
    int SplashDamageOtherMonster,  // Sát thương lan sang quái kế bên (Pháp Sư hệ Điện)
    int DelayTargetTurns,          // Làm chậm mục tiêu (Pháp Sư hệ Băng)
    bool ApplyBurnToTarget,        // Thiêu đốt mục tiêu (Pháp Sư hệ Lửa)
    bool IgnoreArmor,              // Xuyên giáp đá (Pháp Sư hệ Năng lượng phép thường)
    MageElement? TriggeredElement, // Hệ nguyên tố nếu là Pháp Sư
    string VfxKey,                 // Khóa hoạt ảnh trong Effect/Combat/
    string LogMessage              // Nhật ký ngắn gọn
);

/// <summary>Giao diện Strategy Pattern cho đòn tấn công đa hình của 5 Role.</summary>
public interface IAttackStrategy
{
    HeroRole SupportedRole { get; }
    bool BypassTaunt { get; }
    AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target);
}

/// <summary>1. Nông Dân: Chọt mũi giáo thẳng tới, Combo x2 hồi +1 HP.</summary>
public sealed class FarmerAttackStrategy : IAttackStrategy
{
    public HeroRole SupportedRole => HeroRole.Farmer;
    public bool BypassTaunt => false; // Cận chiến bị Khiêu Khích chặn

    public AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target)
    {
        int dmg = 1 * Math.Max(1, ctx.DamageMultiplier);
        int heal = (ctx.ComboCount >= 2 && ctx.ComboCount % 2 == 0) ? 1 : 0; // Combo x2 hồi +1 HP
        return new(dmg, false, false, false, false, heal, 0, 0, false, false, null,
            "spear_thrust", heal > 0 ? $"Nông Dân đâm giáo (-{dmg} HP) & hồi +1 HP!" : $"Nông Dân đâm giáo (-{dmg} HP)!");
    }
}

/// <summary>2. Xạ Thủ: Bắn tên bỏ qua Khiêu Khích & Quái Bay; +15% Crit mỗi quả Cà Rốt (đã cân bằng).</summary>
public sealed class RangerAttackStrategy : IAttackStrategy
{
    public HeroRole SupportedRole => HeroRole.Ranger;
    public bool BypassTaunt => true; // Tầm xa bỏ qua Khiêu Khích

    public AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target)
    {
        double critChance = Math.Min(0.45, ctx.CarrotCountInLoadout * 0.15); // +15%/Cà Rốt (max 45%)
        bool crit = ctx.Rng.NextDouble() < critChance;
        int dmg = (crit ? 2 : 1) * Math.Max(1, ctx.DamageMultiplier); // Double Shot khi Crit
        return new(dmg, true, crit, false, false, 0, 0, 0, false, false, null,
            crit ? "arrow_green" : "arrow_original",
            crit ? $"Xạ Thủ CHÍ MẠNG Double Shot (-{dmg} HP)!" : $"Xạ Thủ bắn tên xuyên rào (-{dmg} HP)!");
    }
}

/// <summary>3. Sát Thủ: Chém 2 nhát liên hoàn; đòn đầu x2; Thần Tốc <= (10s - 3s*BíNgô) thưởng tối đa +1 lượt.</summary>
public sealed class AssassinAttackStrategy : IAttackStrategy
{
    public HeroRole SupportedRole => HeroRole.Assassin;
    public bool BypassTaunt => false;

    public AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target)
    {
        double blitzLimit = Math.Max(4.0, 10.0 - ctx.PumpkinCountInLoadout * 3.0); // Gánh nặng Bí Ngô
        bool extraTurn = !ctx.AlreadyUsedBlitzBonus && ctx.ElapsedSeconds <= blitzLimit; // Giới hạn tối đa +1 lượt/hiệp!
        int baseDmg = ctx.IsFirstAttackOfWave ? 2 : 1; // Đòn đầu tiên x2 DMG
        int dmg = baseDmg * Math.Max(1, ctx.DamageMultiplier);
        return new(dmg, false, ctx.IsFirstAttackOfWave, extraTurn, false, 0, 0, 0, false, false, null,
            "double_slash_purple_pink",
            extraTurn ? $"Sát Thủ Ám Sát Thần Tốc (-{dmg} HP) — THÊM 1 LƯỢT!" : $"Sát Thủ chém song đao (-{dmg} HP)!");
    }
}

/// <summary>4. Hộ Vệ: Nhát kiếm đơn vàng rực; Combo x3 dựng Khiên Thánh đỡ 100% & phản 1 DMG.</summary>
public sealed class PaladinAttackStrategy : IAttackStrategy
{
    public HeroRole SupportedRole => HeroRole.Paladin;
    public bool BypassTaunt => false;

    public AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target)
    {
        int dmg = 1 * Math.Max(1, ctx.DamageMultiplier);
        bool shield = ctx.ComboCount > 0 && ctx.ComboCount % 3 == 0; // Combo x3 kích hoạt Khiên Thánh
        return new(dmg, false, false, false, shield, 0, 0, 0, false, false, null,
            shield ? "sword_gold_and_shield" : "sword_slash_gold",
            shield ? $"Hộ Vệ chém kiếm (-{dmg} HP) & dựng KHIÊN THÁNH!" : $"Hộ Vệ vung kiếm đơn (-{dmg} HP)!");
    }
}

/// <summary>5. Pháp Sư: 5 Hệ Nguyên Tố (20% mỗi hệ: Lửa, Điện, Thảo, Băng, Năng lượng phép thường).</summary>
public sealed class MageElementalAttackStrategy : IAttackStrategy
{
    public HeroRole SupportedRole => HeroRole.Mage;
    public bool BypassTaunt => true; // Phép tầm xa bỏ qua Khiêu Khích

    public AttackResult ExecuteAttack(AttackContext ctx, MonsterBase target)
    {
        var element = (MageElement)ctx.Rng.Next(0, 5); // Chính xác 20% mỗi hệ (0..4)
        int mult = Math.Max(1, ctx.DamageMultiplier);
        return element switch
        {
            MageElement.Fire      => new(1 * mult, true, false, false, false, 0, 0, 0, true,  false, element, "fireball",        "Pháp Sư [LỬA]: Cầu lửa thiêu đốt!"),
            MageElement.Lightning => new(1 * mult, true, false, false, false, 0, 1, 0, false, false, element, "chain_lightning", "Pháp Sư [ĐIỆN]: Sét đánh lan 1 quái kế bên!"),
            MageElement.Nature    => new(1 * mult, true, false, false, false, 1, 0, 0, false, false, element, "heal_aoe",        "Pháp Sư [THẢO]: Hồi +1 HP cho nông sản!"),
            MageElement.Ice       => new(1 * mult, true, false, false, false, 0, 0, 1, false, false, element, "ice_lance",       "Pháp Sư [BĂNG]: Thương băng làm chậm +1 lượt!"),
            _                     => new(2 * mult, true, true,  false, false, 0, 0, 0, false, true,  element, "arcane_missiles", "Pháp Sư [PHÉP THUẦN]: Đạn năng lượng xuyên giáp (-2 HP)!")
        };
    }
}

/// <summary>Factory Pattern chọn đúng IAttackStrategy theo HeroRole (SOLID OCP & DIP).</summary>
public static class AttackStrategyFactory
{
    public static IAttackStrategy Create(HeroRole role) => role switch
    {
        HeroRole.Farmer   => new FarmerAttackStrategy(),
        HeroRole.Ranger   => new RangerAttackStrategy(),
        HeroRole.Assassin => new AssassinAttackStrategy(),
        HeroRole.Paladin  => new PaladinAttackStrategy(),
        HeroRole.Mage     => new MageElementalAttackStrategy(),
        _                 => new FarmerAttackStrategy()
    };
}

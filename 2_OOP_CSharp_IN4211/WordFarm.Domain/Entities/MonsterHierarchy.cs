// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Kế Thừa & Đa Hình Quái Vật (4 Trụ Cột OOP)
// Lớp trừu tượng MonsterBase + 12 chủng tộc quái Monster2D + biến thể màu + Boss Rồng Đá 25 HP.
// ============================================================================
namespace WordFarm.Domain.Entities;

/// <summary>Kết quả hành động khi 1 con quái vật ra đòn ở lượt của nó.</summary>
public sealed record MonsterTurnOutcome(
    string MonsterCode,       // Mã quái thực thi
    string DisplayName,       // Tên hiển thị
    int DamageToHero,         // Sát thương gây lên Hero (0 nếu là Wisp hồi máu)
    int HealAllyAmount,       // Lượng máu hồi cho đồng minh (Wisp)
    int SelfHealAmount,       // Lượng máu tự hút (biến thể neon-pink)
    int CutSecondsNextTurn,   // Số giây bị cắt lượt kế tiếp (biến thể băng / Boss Cuồng Nộ)
    bool InflictsPoison,      // Gây Trúng Độc (-1 HP lượt sau)
    bool InflictsBurn,        // Gây Thiêu Đốt (-1 HP lượt sau — Boss Rồng Đá)
    bool HidesOneLetter,      // Ẩn ký tự trên 1 ô chữ cái (Shadow Mage / arcane-violet)
    bool BlindsClue,          // Làm mờ gợi ý 1 lượt (Eye)
    bool BypassesScarecrow,   // Bắn xuyên Bù Nhìn Rơm (Eye)
    bool IsAoE,               // Sát thương diện rộng lên cả 3 quả (Shroom / Boss)
    string VfxKey,            // Hiệu ứng pixelfx tương ứng trong Effect/Combat/
    string LogMessage         // Câu nhật ký ngắn gọn
);

/// <summary>
/// Lớp cơ sở trừu tượng (Abstraction) cho mọi Quái vật trong Hang Động.
/// Các lớp con kế thừa (Inheritance) và ghi đè ExecuteTurn() (Polymorphism).
/// </summary>
public abstract class MonsterBase
{
    public string Code { get; protected set; } = "";        // Mã quái (slime, skeleton_swordsman, stone_dragon_boss...)
    public string NameVi { get; protected set; } = "";      // Tên tiếng Việt ngắn
    public string ColorVariant { get; protected set; } = "default"; // default | glacial-blue | golden-hour | toxic-green | neon-pink | arcane-violet
    public int MaxHp { get; protected set; }                // Máu tối đa
    public int CurrentHp { get; protected set; }            // Máu hiện tại
    public int AttackInterval { get; protected set; } = 2;  // Chu kỳ ra đòn (1..3 lượt)
    public int CurrentTimer { get; protected set; } = 2;    // Đồng hồ đếm ngược hiện tại
    public int BaseDamage { get; protected set; } = 1;      // Sát thương cơ bản
    public int ArmorStacks { get; protected set; } = 0;     // Số tầng Giáp Đá chặn sát thương
    public bool HasTaunt { get; protected set; } = false;   // Có Khiêu Khích buộc cận chiến đánh trước không
    public bool IsStealth { get; protected set; } = false;  // Có đang Tàng Hình không
    public bool IsFlying { get; protected set; } = false;   // Có đang bay né 50% cận chiến không
    public bool HasThorns { get; protected set; } = false;  // Có phản sốc điện 1 DMG cận chiến không
    public bool IsBoss { get; protected set; } = false;     // Cờ Boss Màn 10
    public bool IsAlive => CurrentHp > 0;                   // Kiểm tra còn sống

    /// <summary>Nhận sát thương có xét Giáp Đá & trạng thái xuyên giáp.</summary>
    public virtual int TakeDamage(int amount, bool shatterArmor = false)
    {
        if (!IsAlive || amount <= 0) return 0; // Quái đã chết bỏ qua
        if (shatterArmor) ArmorStacks = 0;     // Piercing Arrow phá sạch toàn bộ Giáp Đá!
        if (ArmorStacks > 0)
        {
            ArmorStacks -= 1;                  // Tiêu hao 1 tầng giáp chặn đòn
            return 0;                          // Nhận 0 sát thương
        }
        var applied = Math.Min(CurrentHp, amount);
        CurrentHp -= applied;                  // Trừ máu an toàn (>= 0)
        OnAfterDamaged();                      // Hook cho Boss Rồng Đá kích hoạt Giáp 70%/35% & Cuồng Nộ <40%
        return applied;
    }

    protected virtual void OnAfterDamaged() { } // Lớp con ghi đè nếu có cơ chế theo mốc máu

    public void Heal(int amount) { if (IsAlive && amount > 0) CurrentHp = Math.Min(MaxHp, CurrentHp + amount); }
    public void DelayTimer(int turns) { if (IsAlive && turns > 0) CurrentTimer += turns; }
    public void DisableTaunt() => HasTaunt = false;
    public void GroundFlyer() => IsFlying = false;
    public void RevealStealth() => IsStealth = false;

    /// <summary>Giảm đồng hồ lượt; trả true nếu đến lượt quái tấn công.</summary>
    public bool TickTurn()
    {
        if (!IsAlive) return false;
        CurrentTimer -= 1;                     // Giảm 1 lượt
        if (IsStealth && CurrentTimer <= 1) IsStealth = false; // Bóng Ma lộ diện khi còn 1 lượt
        if (CurrentTimer <= 0)
        {
            CurrentTimer = AttackInterval;     // Reset đồng hồ cho chu kỳ tiếp theo
            return true;                       // Tới lượt tung chiêu!
        }
        return false;
    }

    /// <summary>Phương thức đa hình: mỗi loài quái tự quyết định chiêu thức & hiệu ứng VFX riêng.</summary>
    public abstract MonsterTurnOutcome ExecuteTurn();
}

/// <summary>1. Slime Hang (6 biến thể màu: Thường / Băng / Vàng / Độc / Hồng / Tím).</summary>
public sealed class SlimeMonster : MonsterBase
{
    public SlimeMonster(string variant = "default")
    {
        Code = variant == "default" ? "slime" : $"slime-{variant}";
        ColorVariant = variant;
        NameVi = variant switch
        {
            "glacial-blue"  => "Slime Băng",
            "golden-hour"   => "Slime Giáp Vàng",
            "toxic-green"   => "Slime Độc",
            "neon-pink"     => "Slime Hút Máu",
            "arcane-violet" => "Slime Ma Thuật",
            _               => "Slime Hang"
        };
        MaxHp = CurrentHp = variant == "default" ? 2 : (variant == "arcane-violet" ? 4 : 3);
        AttackInterval = CurrentTimer = 2;
        ArmorStacks = variant == "golden-hour" ? 1 : 0; // Slime Vàng có sẵn 1 tầng giáp
    }

    public override MonsterTurnOutcome ExecuteTurn()
    {
        int cut = ColorVariant == "glacial-blue" ? 5 : 0;
        bool poison = ColorVariant == "toxic-green";
        int selfHeal = ColorVariant == "neon-pink" ? 1 : 0;
        bool hide = ColorVariant == "arcane-violet";
        if (selfHeal > 0) Heal(selfHeal); // Tự hút máu
        string vfx = ColorVariant switch
        {
            "glacial-blue"  => "snowflake_burst",
            "toxic-green"   => "toxic_puddle",
            "neon-pink"     => "arcane_beam_pink",
            "arcane-violet" => "implosion",
            _               => "ground_slam"
        };
        return new(Code, NameVi, BaseDamage, 0, selfHeal, cut, poison, false, hide, false, false, false, vfx, $"{NameVi} tung đòn!");
    }
}

/// <summary>2. Ếch Đầm Lầy (Tốc độ nhanh ⏱️ 1; bản Băng cắt 10s).</summary>
public sealed class FrogMonster : MonsterBase
{
    public FrogMonster(string variant = "default")
    {
        Code = variant == "default" ? "frog" : $"frog-{variant}";
        ColorVariant = variant;
        NameVi = variant == "glacial-blue" ? "Ếch Băng Tốc" : "Ếch Đầm Lầy";
        MaxHp = CurrentHp = variant == "glacial-blue" ? 3 : 2;
        AttackInterval = CurrentTimer = 1; // Đánh cực nhanh mỗi lượt!
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, ColorVariant == "glacial-blue" ? 10 : 0, false, false, false, false, false, false,
               ColorVariant == "glacial-blue" ? "ice_spikes" : "sword_slash_green", $"{NameVi} quất lưỡi cực nhanh!");
}

/// <summary>3. Xương Kiếm Sĩ — Khiêu Khích (Taunt) buộc cận chiến đánh trước.</summary>
public sealed class SkeletonSwordsmanMonster : MonsterBase
{
    public SkeletonSwordsmanMonster(int hp = 3)
    {
        Code = "skeleton_swordsman"; NameVi = "Xương Kiếm Sĩ";
        MaxHp = CurrentHp = hp; AttackInterval = CurrentTimer = 2; HasTaunt = true;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, 0, false, false, false, false, false, false, "sword_slash_blue", "Xương Kiếm Sĩ vung kiếm chém!");
}

/// <summary>4. Nhện Hang Độc — Cắn gây Trúng Độc (-1 HP lượt sau).</summary>
public sealed class CaveSpiderMonster : MonsterBase
{
    public CaveSpiderMonster(int hp = 2)
    {
        Code = "cave_spider"; NameVi = "Nhện Hang Độc";
        MaxHp = CurrentHp = hp; AttackInterval = CurrentTimer = 2;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, 0, true, false, false, false, false, false, "toxic_puddle", "Nhện Hang phun nọc độc!");
}

/// <summary>5. Nấm Cảm Tử — Hết 3 lượt tự nổ AoE gây 2 DMG.</summary>
public sealed class ExplosiveShroomMonster : MonsterBase
{
    public ExplosiveShroomMonster()
    {
        Code = "explosive_shroom"; NameVi = "Nấm Cảm Tử";
        MaxHp = CurrentHp = 2; AttackInterval = CurrentTimer = 3; BaseDamage = 2;
    }

    public override MonsterTurnOutcome ExecuteTurn()
    {
        CurrentHp = 0; // Tự sát phát nổ!
        return new(Code, NameVi, 2, 0, 0, 0, false, false, false, false, false, true, "small_explosion", "Nấm Cảm Tử phát nổ diện rộng (-2 HP)!");
    }
}

/// <summary>6. Bóng Ma Hang — Tàng Hình ẩn thân khi ⏱️ > 1.</summary>
public sealed class GhostMonster : MonsterBase
{
    public GhostMonster(string variant = "default")
    {
        Code = variant == "default" ? "ghost" : $"ghost-{variant}";
        ColorVariant = variant;
        NameVi = variant == "glacial-blue" ? "Bóng Ma Băng" : (variant == "neon-pink" ? "Bóng Ma Hút Hồn" : "Bóng Ma Hang");
        MaxHp = CurrentHp = variant == "default" ? 2 : 3;
        AttackInterval = CurrentTimer = 2; IsStealth = true;
    }

    public override MonsterTurnOutcome ExecuteTurn()
    {
        int heal = ColorVariant == "neon-pink" ? 1 : 0;
        if (heal > 0) Heal(heal);
        IsStealth = true; // Tấn công xong lẩn vào khói tàng hình lại
        return new(Code, NameVi, 1, 0, heal, ColorVariant == "glacial-blue" ? 10 : 0, false, false, false, false, false, false, "smoke_bomb", $"{NameVi} ám ảnh từ màn sương!");
    }
}

/// <summary>7. Sứa Điện — Phản sốc điện 1 DMG với đòn cận chiến.</summary>
public sealed class JellyfishMonster : MonsterBase
{
    public JellyfishMonster(string variant = "default")
    {
        Code = variant == "default" ? "jellyfish" : $"jellyfish-{variant}";
        ColorVariant = variant;
        NameVi = variant == "glacial-blue" ? "Sứa Điện Băng" : "Sứa Điện";
        MaxHp = CurrentHp = variant == "glacial-blue" ? 4 : 3;
        AttackInterval = CurrentTimer = 2; HasThorns = true;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, ColorVariant == "glacial-blue" ? 10 : 0, false, false, false, false, false, false,
               ColorVariant == "glacial-blue" ? "thunderclap" : "zap_hit", $"{NameVi} phóng điện giật!");
}

/// <summary>8. Mắt Quỷ — Bắn tia laser xuyên Bù Nhìn & làm mờ gợi ý 1 lượt.</summary>
public sealed class EyeMonster : MonsterBase
{
    public EyeMonster()
    {
        Code = "eyeball"; NameVi = "Mắt Quỷ";
        MaxHp = CurrentHp = 3; AttackInterval = CurrentTimer = 2;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, 0, false, false, false, true, true, false, "arcane_beam", "Mắt Quỷ bắn tia laser xuyên Bù Nhìn & làm mờ gợi ý!");
}

/// <summary>9. Đom Đóm Hồi Sinh — Không đánh, hồi +1 HP cho đồng minh yếu nhất.</summary>
public sealed class WispMonster : MonsterBase
{
    public WispMonster()
    {
        Code = "wisp"; NameVi = "Đom Đóm Hồi Sinh";
        MaxHp = CurrentHp = 2; AttackInterval = CurrentTimer = 2; BaseDamage = 0;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 0, 1, 0, 0, false, false, false, false, false, false, "heal_aoe", "Đom Đóm hồi +1 HP cho đồng minh!");
}

/// <summary>10. Đầu Lâu Bay — Trên không né 50% đòn cận chiến; sau khi đánh hạ cánh 1 lượt.</summary>
public sealed class FlyingSkullMonster : MonsterBase
{
    public FlyingSkullMonster(string variant = "default")
    {
        Code = variant == "default" ? "flying-skull" : $"flying-skull-{variant}";
        ColorVariant = variant;
        NameVi = variant switch
        {
            "glacial-blue"  => "Đầu Lâu Băng",
            "toxic-green"   => "Đầu Lâu Độc",
            "arcane-violet" => "Đầu Lâu Ma Thuật",
            _               => "Đầu Lâu Bay"
        };
        MaxHp = CurrentHp = variant is "toxic-green" or "arcane-violet" ? 4 : 3;
        AttackInterval = CurrentTimer = 2; IsFlying = true;
    }

    public override MonsterTurnOutcome ExecuteTurn()
    {
        IsFlying = false; // Sau khi lao xuống đánh sẽ hạ cánh 1 lượt (cận chiến đánh trúng 100%)
        string vfx = ColorVariant switch
        {
            "glacial-blue"  => "icicle_fall",
            "toxic-green"   => "meteor_green",
            "arcane-violet" => "meteor_purple",
            _               => "meteor"
        };
        return new(Code, NameVi, 1, 0, 0, ColorVariant == "glacial-blue" ? 10 : 0, ColorVariant == "toxic-green", false,
                   ColorVariant == "arcane-violet", false, false, false, vfx, $"{NameVi} lao thiên thạch từ trên không!");
    }
}

/// <summary>11. Pháp Sư Bóng Tối — Ẩn ký tự trên 1 ô chữ cái (vẫn giữ khung để tự đoán).</summary>
public sealed class ShadowMageMonster : MonsterBase
{
    public ShadowMageMonster()
    {
        Code = "shadow_mage"; NameVi = "Pháp Sư Bóng Tối";
        MaxHp = CurrentHp = 4; AttackInterval = CurrentTimer = 2;
    }

    public override MonsterTurnOutcome ExecuteTurn()
        => new(Code, NameVi, 1, 0, 0, 0, false, false, true, false, false, false, "implosion", "Pháp Sư Bóng Tối niệm phép che ẩn 1 ô chữ cái!");
}

/// <summary>
/// 12. BOSS Màn 10 — Rồng Đá Cổ Đại (25 HP, 4 chiêu đa hiệu ứng):
/// - Địa Chấn Thiêu Đốt (2 DMG + cháy) & Thổi Lửa Rồng.
/// - Mốc 70% HP & 35% HP tự bật Giáp Nham Thạch (2 tầng giáp).
/// - Dưới 40% HP Cuồng Nộ (⏱️ 1, cắt giờ xuống 30s, Lốc Lửa hủy diệt!).
/// </summary>
public sealed class StoneDragonBoss : MonsterBase
{
    private bool _triggeredArmor70 = false; // Đã bật giáp mốc 70% chưa
    private bool _triggeredArmor35 = false; // Đã bật giáp mốc 35% chưa
    private int _skillRotation = 0;         // Luân phiên chiêu để đa dạng VFX
    public bool IsEnraged => CurrentHp <= 10 && IsAlive; // Dưới 40% HP (<= 10/25 HP)

    public StoneDragonBoss()
    {
        Code = "stone_dragon_boss"; NameVi = "Rồng Đá Cổ Đại (BOSS)";
        MaxHp = CurrentHp = 25; AttackInterval = CurrentTimer = 2; BaseDamage = 2; IsBoss = true;
    }

    protected override void OnAfterDamaged()
    {
        if (!_triggeredArmor70 && CurrentHp <= 17 && IsAlive) { _triggeredArmor70 = true; ArmorStacks += 2; } // Mốc ~70% HP
        if (!_triggeredArmor35 && CurrentHp <= 9  && IsAlive) { _triggeredArmor35 = true; ArmorStacks += 2; } // Mốc ~35% HP
        if (IsEnraged) AttackInterval = 1; // Cuồng Nộ tăng tốc đánh còn ⏱️ 1!
    }

    public override MonsterTurnOutcome ExecuteTurn()
    {
        _skillRotation = (_skillRotation + 1) % 3; // Xoay vòng 3 chiêu chính
        if (IsEnraged)
            return new(Code, NameVi, 2, 0, 0, 30, false, true, false, false, false, true, "fire_tornado", "Rồng Đá CUỒNG NỘ tung Lốc Lửa & cắt giờ còn 30s!");
        if (_skillRotation == 1)
            return new(Code, NameVi, 2, 0, 0, 0, false, true, false, false, false, false, "fire_breath", "Rồng Đá phun Hơi Thở Rồng thiêu đốt!");
        return new(Code, NameVi, 2, 0, 0, 0, false, true, false, false, false, true, "ground_slam", "Rồng Đá dậm Địa Chấn Nham Thạch rung chuyển hang!");
    }
}

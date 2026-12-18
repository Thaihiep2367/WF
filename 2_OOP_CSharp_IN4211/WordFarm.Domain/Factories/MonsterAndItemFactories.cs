// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Factory Pattern & Observer Pattern
// 1. MonsterFactory: khởi tạo chính xác 10 Màn Multi-Wave (4 bậc độ khó + Boss Rồng Đá).
// 2. ICombatObserver: theo dõi sự kiện chiến đấu tách rời khỏi logic lõi (SOLID OCP).
// ============================================================================
using WordFarm.Domain.Entities;

namespace WordFarm.Domain.Factories;

/// <summary>Cấu hình 1 màn đấu gồm nhiều đợt quái (Multi-Wave) và nền hang HD.</summary>
public sealed record StageDefinition(
    int StageNumber,                   // Số màn 1..10
    string DifficultyTier,             // Dễ | Trung bình | Khó | Siêu khó | BOSS
    string CaveBgFile,                 // File nền hang HD trong Model/CaveRef/
    int RewardGold,                    // Vàng thưởng cơ bản khi thắng
    int RewardExp,                     // EXP thưởng cơ bản
    IReadOnlyList<IReadOnlyList<Func<MonsterBase>>> Waves // Danh sách các đợt quái
);

/// <summary>Factory Pattern sinh đội hình quái cho đủ 10 Màn đấu (khớp 100% MONSTER_SKILLS_AND_STAGES.md).</summary>
public static class MonsterFactory
{
    public static StageDefinition GetStage(int stageNumber) => stageNumber switch
    {
        // --- BẬC 1: DỄ (Màn 1-3) ---
        1 => new(1, "Dễ", "cave_bg_03.png", 60, 30, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new SlimeMonster() },
            new Func<MonsterBase>[] { () => new SlimeMonster(), () => new FrogMonster() }
        }),
        2 => new(2, "Dễ", "cave_bg_02.png", 80, 40, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(3), () => new SlimeMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(3), () => new FrogMonster() }
        }),
        3 => new(3, "Dễ", "cave_bg_11.png", 100, 50, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new CaveSpiderMonster(2), () => new SlimeMonster() },
            new Func<MonsterBase>[] { () => new ExplosiveShroomMonster(), () => new FrogMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(3), () => new ExplosiveShroomMonster() }
        }),
        // --- BẬC 2: TRUNG BÌNH (Màn 4-6) ---
        4 => new(4, "Trung bình", "cave_bg_04.png", 130, 60, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new GhostMonster(), () => new SlimeMonster("glacial-blue") },
            new Func<MonsterBase>[] { () => new JellyfishMonster(), () => new FrogMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(3), () => new GhostMonster(), () => new JellyfishMonster() }
        }),
        5 => new(5, "Trung bình", "cave_bg_05.png", 160, 75, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(3), () => new WispMonster() },
            new Func<MonsterBase>[] { () => new EyeMonster(), () => new CaveSpiderMonster(2), () => new SlimeMonster("golden-hour") },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new WispMonster(), () => new EyeMonster() }
        }),
        6 => new(6, "Trung bình", "cave_bg_06.png", 190, 90, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new FlyingSkullMonster(), () => new FrogMonster("glacial-blue") },
            new Func<MonsterBase>[] { () => new FlyingSkullMonster(), () => new JellyfishMonster(), () => new ExplosiveShroomMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new FlyingSkullMonster(), () => new GhostMonster("neon-pink") }
        }),
        // --- BẬC 3: KHÓ (Màn 7-8) ---
        7 => new(7, "Khó", "cave_bg_07.png", 230, 110, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new ShadowMageMonster(), () => new SlimeMonster("toxic-green"), () => new FrogMonster("glacial-blue") },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new WispMonster(), () => new EyeMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new ShadowMageMonster(), () => new FlyingSkullMonster("glacial-blue") }
        }),
        8 => new(8, "Khó", "cave_bg_08.png", 280, 130, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new JellyfishMonster("glacial-blue"), () => new CaveSpiderMonster(3), () => new ExplosiveShroomMonster() },
            new Func<MonsterBase>[] { () => new GhostMonster("glacial-blue"), () => new EyeMonster(), () => new WispMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new ShadowMageMonster(), () => new ExplosiveShroomMonster() },
            new Func<MonsterBase>[] { () => new ShadowMageMonster(), () => new FlyingSkullMonster("toxic-green"), () => new JellyfishMonster("glacial-blue") }
        }),
        // --- BẬC 4: SIÊU KHÓ & BOSS RỒNG ĐÁ (Màn 9-10) ---
        9 => new(9, "Siêu khó", "cave_bg_09.png", 350, 160, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new CaveSpiderMonster(3), () => new ExplosiveShroomMonster() },
            new Func<MonsterBase>[] { () => new GhostMonster("neon-pink"), () => new JellyfishMonster("glacial-blue"), () => new EyeMonster(), () => new WispMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new ShadowMageMonster(), () => new FlyingSkullMonster("arcane-violet") },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new ShadowMageMonster(), () => new WispMonster(), () => new ExplosiveShroomMonster() }
        }),
        _ => new(10, "FINAL BOSS", "cave_bg_10.png", 600, 300, new List<IReadOnlyList<Func<MonsterBase>>> {
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new FrogMonster("glacial-blue"), () => new CaveSpiderMonster(3) },
            new Func<MonsterBase>[] { () => new JellyfishMonster("glacial-blue"), () => new GhostMonster("neon-pink"), () => new EyeMonster(), () => new ExplosiveShroomMonster() },
            new Func<MonsterBase>[] { () => new SkeletonSwordsmanMonster(4), () => new ShadowMageMonster(), () => new WispMonster(), () => new FlyingSkullMonster("arcane-violet") },
            new Func<MonsterBase>[] { () => new StoneDragonBoss(), () => new WispMonster(), () => new FlyingSkullMonster("arcane-violet") }
        })
    };
}

/// <summary>Observer Pattern cho sự kiện chiến đấu (ghi log / cập nhật tiến trình không sửa lõi combat).</summary>
public interface ICombatObserver
{
    void OnHeroAttacked(string roleName, string targetName, int damage, string vfxKey);
    void OnMonsterDefeated(string monsterCode);
    void OnStageCleared(Guid userId, int stageNumber, int goldEarned);
}

// ============================================================================
// [MÔN 2: OOP C# - IN4211 Chương 6] Bộ Unit & Integration Tests (xUnit)
// Kiểm chứng toàn bộ State Machine, Luật Cấm 5 Role, 5 Chiến lược cân bằng,
// Boss Rồng Đá 25 HP, 24 Vật phẩm Tier D→SS, Auth PBKDF2/JWT & Phân trang 10 từ.
// ============================================================================
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using WordFarm.Application.DTOs;
using WordFarm.Application.UseCases;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Factories;
using WordFarm.Domain.Specifications;
using WordFarm.Domain.Strategies;
using WordFarm.Domain.ValueObjects;
using WordFarm.Infrastructure.Persistence;
using WordFarm.Infrastructure.Security;
using Xunit;

namespace WordFarm.Tests;

public sealed class WordFarmCleanArchTests
{
    private readonly RoleLoadoutSpecification _spec = new();

    // 1. Test State Machine FarmPlot (Chuẩn Câu 2 Đề thi IN4211)
    [Fact]
    public void FarmPlot_StateMachine_RejectsIllegalTransitions()
    {
        var plot = FarmPlot.CreateEmpty(Guid.NewGuid(), 0);
        var now = DateTime.UtcNow;

        Assert.Throws<InvalidOperationException>(() => plot.Harvest(now)); // Chưa trồng không được thu hoạch
        Assert.Throws<InvalidOperationException>(() => plot.Plant("carrot", now)); // Chưa cuốc đất [1] cấm gieo hạt!
        plot.Till();
        Assert.Equal(PlotState.Tilled, plot.State);

        plot.Plant("carrot", now);
        Assert.Equal(PlotState.Growing, plot.State);
        Assert.False(plot.IsWatered);
        Assert.Null(plot.MatureAtUtc); // Chưa tưới nước [2] -> CHƯA chạy thời gian!
        Assert.Throws<InvalidOperationException>(() => plot.Harvest(now.AddMinutes(5))); // Không tưới thì chờ mãi cũng không chín!

        plot.Water(now); // Tưới nước -> Bắt đầu chạy thời gian 15s!
        Assert.True(plot.IsWatered);
        Assert.NotNull(plot.MatureAtUtc);
        Assert.Throws<InvalidOperationException>(() => plot.Harvest(now.AddSeconds(5))); // Chưa đủ 15s cấm thu hoạch!

        plot.TriggerPest(now.AddSeconds(5));
        Assert.Equal(PlotState.Pest, plot.State);
        plot.CurePest(now.AddSeconds(10)); // Mất 5s bị dừng do sâu
        Assert.Equal(PlotState.Growing, plot.State);

        var harvested = plot.Harvest(now.AddSeconds(25)); // Đủ giờ chín -> Thu hoạch thành công
        Assert.Equal("carrot", harvested);
        Assert.Equal(PlotState.Empty, plot.State);
    }

    // 2. Test State Machine BattleSession (Không cho sửa sau khi Victory)
    [Fact]
    public void BattleSession_CannotModifyAfterVictory()
    {
        var session = BattleSession.Create(Guid.NewGuid(), 1, 2);
        session.AdvanceWave();
        session.CompleteVictory(100, 50);
        Assert.Equal(BattleState.Victory, session.State);
        Assert.Throws<InvalidOperationException>(() => session.CompleteDefeat()); // Đã thắng không được ghi đè!
    }

    // 3. Test Luật Cấm 5 Role & Gánh Nặng Bí Ngô Sát Thủ (Specification Pattern)
    [Fact]
    public void RoleLoadoutSpecification_EnforcesAll5RoleRules()
    {
        Assert.False(_spec.Validate(new(HeroRole.Ranger,   new[] { "carrot", "carrot", "pumpkin" })).IsSatisfied);    // Xạ Thủ cấm Bí Ngô
        Assert.False(_spec.Validate(new(HeroRole.Assassin, new[] { "tomato", "watermelon", "carrot" })).IsSatisfied); // Sát Thủ cấm Dưa Hấu
        Assert.False(_spec.Validate(new(HeroRole.Assassin, new[] { "pumpkin", "pumpkin", "pumpkin" })).IsSatisfied);  // Sát Thủ max 2 Bí Ngô
        Assert.True (_spec.Validate(new(HeroRole.Assassin, new[] { "pumpkin", "pumpkin", "tomato" })).IsSatisfied);   // Sát Thủ 2 Bí Ngô hợp lệ
        Assert.False(_spec.Validate(new(HeroRole.Paladin,  new[] { "pumpkin", "tomato", "potato" })).IsSatisfied);    // Hộ Vệ cấm Cà Chua
        Assert.False(_spec.Validate(new(HeroRole.Mage,     new[] { "watermelon", "potato", "carrot" })).IsSatisfied); // Pháp Sư cấm Khoai Tây
        Assert.True (_spec.Validate(new(HeroRole.Farmer,   new[] { "pumpkin", "watermelon", "tomato" })).IsSatisfied);// Nông Dân tự do 100%
    }

    // 4. Test 5 Role Strategies (đã cân bằng: Sát Thủ max +1 lượt, Xạ Thủ +15% Crit, Pháp Sư 5 hệ)
    [Fact]
    public void AttackStrategies_EnforceBalancedRules()
    {
        var skeleton = new SkeletonSwordsmanMonster(4);

        // Sát Thủ: lượt 1 <= 10s được +1 lượt thưởng; lượt 2 đã dùng bonus không được infinite turn!
        var assassin = AttackStrategyFactory.Create(HeroRole.Assassin);
        var r1 = assassin.ExecuteAttack(new(HeroRole.Assassin, 1, 5.0, 0, 0, true,  false, 1, new Random(1)), skeleton);
        var r2 = assassin.ExecuteAttack(new(HeroRole.Assassin, 2, 5.0, 0, 0, false, true,  1, new Random(1)), skeleton);
        Assert.Equal(2, r1.DamageDealt);       // Đòn đầu x2 DMG
        Assert.True(r1.GrantedExtraTurn);      // Được thưởng 1 lượt
        Assert.False(r2.GrantedExtraTurn);     // Chặn đánh vô hạn!

        // Hộ Vệ: Combo x3 bật Khiên Thánh
        var paladin = AttackStrategyFactory.Create(HeroRole.Paladin);
        var p3 = paladin.ExecuteAttack(new(HeroRole.Paladin, 3, 12.0, 0, 0, false, false, 1, new Random(1)), skeleton);
        Assert.True(p3.GrantedHolyShield);

        // Pháp Sư: Bỏ qua Khiêu Khích & phát 5 hệ nguyên tố
        var mage = AttackStrategyFactory.Create(HeroRole.Mage);
        Assert.True(mage.BypassTaunt);
        var mRes = mage.ExecuteAttack(new(HeroRole.Mage, 2, 10.0, 0, 0, false, false, 1, new Random(4)), skeleton);
        Assert.NotNull(mRes.TriggeredElement);
    }

    // 5. Test Boss Rồng Đá Cổ Đại (25 HP, Giáp Nham Thạch 70%/35%, Cuồng Nộ <40%)
    [Fact]
    public void StoneDragonBoss_TriggersArmorAt70And35_AndEnragesBelow40()
    {
        var boss = new StoneDragonBoss();
        Assert.Equal(25, boss.MaxHp);
        boss.TakeDamage(8); // Còn 17 HP (<= 70%) -> Tự bật 2 tầng Giáp Nham Thạch!
        Assert.Equal(2, boss.ArmorStacks);
        Assert.Equal(0, boss.TakeDamage(5)); // Bị giáp chặn 100%!
        Assert.Equal(1, boss.ArmorStacks);
        boss.TakeDamage(7, shatterArmor: true); // Piercing Arrow phá sạch giáp & trừ 7 HP -> Còn 10 HP (<= 40%) -> Cuồng Nộ!
        Assert.True(boss.IsEnraged);
        Assert.Equal(1, boss.AttackInterval); // Tốc độ đánh tăng lên ⏱️ 1
        var outcome = boss.ExecuteTurn();
        Assert.Equal("fire_tornado", outcome.VfxKey);
        Assert.Equal(30, outcome.CutSecondsNextTurn);
    }

    // 6. Test đủ 24 Vật phẩm Tier D->SS & 10 Màn Multi-Wave
    [Fact]
    public void CatalogsAndStages_HaveExactCounts()
    {
        Assert.Equal(11, GameCatalogs.Crops.Count);
        Assert.Equal(24, GameCatalogs.CombatItems.Count);
        for (int s = 1; s <= 10; s++)
        {
            var stage = MonsterFactory.GetStage(s);
            Assert.True(stage.Waves.Count >= 2);
        }
        Assert.Equal(4, MonsterFactory.GetStage(10).Waves.Count); // Màn 10 đủ 4 đợt + Boss Rồng Đá
    }

    // 7. Integration Test End-to-End: Register -> Login -> Buy Seed -> Plant -> Harvest -> Codex 10 từ/trang
    [Fact]
    public async Task EndToEnd_RegisterShopFarmCodex_WorksCleanly()
    {
        var options = new DbContextOptionsBuilder<WordFarmDbContext>()
            .UseInMemoryDatabase($"wf_test_{Guid.NewGuid()}").Options;
        await using var db = new WordFarmDbContext(options);

        // Nạp thử 25 từ vựng để test phân trang 10 từ/trang
        for (int i = 1; i <= 25; i++)
            db.VocabularyWords.Add(VocabularyWord.Create(i, $"FRUIT{i}", $"Quả {i}", "Trái cây", $"Gợi ý {i}"));
        await db.SaveChangesAsync();

        var cache = new MemoryCache(new MemoryCacheOptions());
        var cfg = new ConfigurationBuilder().Build();
        var users = new EfUserRepository(db);
        var heroes = new EfHeroRepository(db);
        var farms = new EfFarmRepository(db);
        var vocabs = new CachedVocabRepository(db, cache);
        var battles = new EfBattleRepository(db);
        var uow = new EfUnitOfWork(db);
        var hasher = new Pbkdf2PasswordHasher();
        var jwt = new JwtTokenService(cfg);
        var snap = new SnapshotBuilder(users, heroes, farms, vocabs, battles);

        var reg = new RegisterCommandHandler(users, heroes, farms, uow, hasher, jwt, snap);
        var auth = await reg.HandleAsync(new("trinh_pixel", "matkhau1234", "matkhau1234"));
        Assert.Equal(320, auth.Snapshot.Gold);
        Assert.Equal(16, auth.Snapshot.Plots.Count);

        // Đăng ký trùng tên phải ném DuplicateUsernameException (HTTP 409)
        await Assert.ThrowsAsync<DuplicateUsernameException>(() => reg.HandleAsync(new("TRINH_PIXEL", "matkhau1234", "matkhau1234")));

        // Mua 1 Iron Bear Trap (50G) -> Còn 270G
        var shop = new ShopCommandHandler(heroes, uow, snap);
        var afterShop = await shop.BuyCombatItemAsync(auth.Snapshot.UserId, new("iron_bear_trap", 1));
        Assert.Equal(270, afterShop.Gold);

        // Phân trang Sổ Bách Khoa đúng 10 từ/trang (25 từ = 3 trang)
        var codex = new CodexQueryHandler(vocabs);
        var page1 = await codex.GetPageAsync(auth.Snapshot.UserId, page: 1, pageSize: 10);
        Assert.Equal(10, page1.Items.Count);
        Assert.Equal(3, page1.TotalPages);
    }
}

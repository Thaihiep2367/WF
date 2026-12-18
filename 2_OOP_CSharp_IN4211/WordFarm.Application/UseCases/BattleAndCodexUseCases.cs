// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Application — Use Cases Chiến Đấu 10 Màn & Sổ Từ Vựng
// Triển khai UC-13, UC-14, UC-17, UC-18, UC-19, UC-20 chuẩn Clean Architecture.
// ============================================================================
using System.Text.Json;
using WordFarm.Application.DTOs;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Factories;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.Specifications;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Application.UseCases;

/// <summary>UC-13, UC-14, UC-17, UC-18: Vào Hang 10 Màn, Đánh dấu Quái Mới, Dùng Vật phẩm, Chốt Thắng/Thua.</summary>
public sealed class BattleCommandHandler
{
    private readonly IHeroRepository _heroes;
    private readonly IBattleRepository _battles;
    private readonly IVocabRepository _vocabs;
    private readonly IUnitOfWork _uow;
    private readonly SnapshotBuilder _snapshot;
    private readonly RoleLoadoutSpecification _loadoutSpec = new();

    public BattleCommandHandler(IHeroRepository heroes, IBattleRepository battles, IVocabRepository vocabs, IUnitOfWork uow, SnapshotBuilder snapshot)
    {
        _heroes = heroes; _battles = battles; _vocabs = vocabs; _uow = uow; _snapshot = snapshot;
    }

    /// <summary>UC-13: Kiểm tra mở khóa màn, kiểm tra 3 quả Loadout và khởi tạo BattleSession.</summary>
    public async Task<object> StartStageAsync(Guid userId, int stageNumber, CancellationToken ct = default)
    {
        var hero = await _heroes.GetByUserIdAsync(userId, false, ct) ?? throw new DomainException("Không tìm thấy Hero.");
        if (stageNumber < 1 || stageNumber > 10) throw new DomainException("Chỉ có 10 màn đấu (1..10).");
        if (stageNumber > hero.UnlockedStage) throw new StageLockedException(stageNumber, hero.UnlockedStage); // HTTP 403

        var loadout = JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new();
        var specCheck = _loadoutSpec.Validate(new LoadoutRequest(hero.Role, loadout));
        if (!specCheck.IsSatisfied) throw new RoleConstraintViolationException(specCheck.ErrorMessage, specCheck.ErrorCode);

        // Kiểm tra tồn kho nông sản THẬT trước khi cho vào Hang
        var stock = (await _heroes.GetCropInventoriesAsync(userId, ct)).ToDictionary(x => x.CropKey, x => x.ProduceQty);
        foreach (var g in loadout.GroupBy(k => k.ToLowerInvariant()))
        {
            int avail = stock.GetValueOrDefault(g.Key, 0);
            if (avail < g.Count())
                throw new RoleConstraintViolationException($"Kho chỉ còn {avail} {GameCatalogs.Crops[g.Key].NameEn}, không đủ vào Hang!", "INSUFFICIENT_PRODUCE_STOCK");
        }

        var stage = MonsterFactory.GetStage(stageNumber);
        var session = BattleSession.Create(userId, stageNumber, stage.Waves.Count);
        await _battles.AddSessionAsync(session, ct);
        await _uow.SaveChangesAsync(ct);

        var seen = await _battles.GetSeenMonsterCodesAsync(userId, ct);
        return new
        {
            sessionId = session.Id,
            stageNumber = stage.StageNumber,
            difficultyTier = stage.DifficultyTier,
            caveBgFile = stage.CaveBgFile,
            totalWaves = stage.Waves.Count,
            rewardGold = stage.RewardGold,
            rewardExp = stage.RewardExp,
            seenMonsters = seen
        };
    }

    /// <summary>UC-14: Đánh dấu người chơi đã xem Popup Cuộn Giấy của loài quái mới.</summary>
    public async Task MarkMonsterSeenAsync(Guid userId, string monsterCode, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(monsterCode)) return;
        await _battles.MarkMonsterSeenAsync(userId, monsterCode.Trim(), ct);
        await _uow.SaveChangesAsync(ct);
    }

    /// <summary>UC-17: Tiêu hao 1 trong 24 vật phẩm chiến đấu từ Túi đồ [I] trong DB thật.</summary>
    public async Task<PlayerSnapshotDto> ConsumeCombatItemAsync(Guid userId, string itemCode, CancellationToken ct = default)
    {
        var code = (itemCode ?? "").Trim().ToLowerInvariant();
        if (!GameCatalogs.CombatItems.ContainsKey(code))
            throw new DomainException($"Vật phẩm '{itemCode}' không hợp lệ.", "INVALID_ITEM", 400);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var item = await _heroes.GetOrCreateBackpackItemAsync(userId, code, ct);
            item.Consume(1); // Trừ 1 trong DB
            // Nếu dùng hết x0 -> tự động gỡ khỏi ActiveBagJson để không hiện x0 hay dùng lại được!
            if (item.Quantity <= 0)
            {
                var hero = await _heroes.GetByUserIdAsync(userId, true, ct);
                if (hero != null)
                {
                    var bag = JsonSerializer.Deserialize<List<string>>(hero.ActiveBagJson) ?? new();
                    if (bag.RemoveAll(x => string.Equals(x, code, StringComparison.OrdinalIgnoreCase)) > 0)
                        hero.SetActiveBagJson(JsonSerializer.Serialize(bag));
                }
            }
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }

    /// <summary>UC-18: Hoàn tất trận đấu — tính thưởng Role/Ring/Key, mở khóa màn kế tiếp & lưu từ vựng Xanh/Đỏ.</summary>
    public async Task<PlayerSnapshotDto> CompleteBattleAsync(Guid userId, BattleResultDto dto, CancellationToken ct = default)
    {
        var stage = MonsterFactory.GetStage(Math.Clamp(dto.StageNumber, 1, 10));

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");
            if (stage.StageNumber > hero.UnlockedStage)
                throw new StageLockedException(stage.StageNumber, hero.UnlockedStage);

            var session = BattleSession.Create(userId, stage.StageNumber, stage.Waves.Count);

            if (dto.Victory)
            {
                var bagItems = await _heroes.GetBackpackItemsAsync(userId, ct);
                bool reallyHasRustyKey = dto.HasRustyKeyBonus && bagItems.Any(b => b.ItemCode == "rusty_bronze_key" && b.Quantity > 0);

                int gold = stage.RewardGold;
                if (hero.Role == HeroRole.Farmer) gold = (int)Math.Round(gold * 1.25); // Nông Dân +25% Vàng
                if (dto.UsedEmeraldRing) gold *= 2;                                   // Nhẫn Vàng Lục Bảo x2
                if (reallyHasRustyKey) gold += 30;                                    // Chìa Khóa Đồng Gỉ +30G (đã kiểm tra sở hữu!)

                int exp = dto.UsedEmeraldRing ? stage.RewardExp * 2 : stage.RewardExp;
                hero.AddGold(gold);
                hero.AddExp(exp);
                hero.UnlockNextStage(stage.StageNumber); // Thắng màn trước mở màn sau!
                session.CompleteVictory(gold, exp);
            }
            else
            {
                session.CompleteDefeat();
            }

            await _battles.AddSessionAsync(session, ct);

            // Tiêu hao thật các quả nông sản đã bị quái cắn/ăn mất máu trong trận khỏi kho Nông Trại!
            if (dto.DestroyedCrops is { Count: > 0 })
            {
                foreach (var cropKey in dto.DestroyedCrops)
                {
                    var key = (cropKey ?? "").Trim().ToLowerInvariant();
                    if (!GameCatalogs.Crops.ContainsKey(key)) continue;
                    var inv = await _heroes.GetOrCreateCropInventoryAsync(userId, key, ct);
                    if (inv.ProduceQty > 0) inv.ConsumeProduce(1);
                }

                // Cập nhật LoadoutJson theo ĐÚNG số quả còn sống sót (hoặc lọc lại tồn kho còn lại!)
                var allStock = (await _heroes.GetCropInventoriesAsync(userId, ct)).ToDictionary(x => x.CropKey, x => x.ProduceQty);
                var baseLoadout = dto.SurvivingLoadout != null
                    ? dto.SurvivingLoadout.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!).ToList()
                    : (JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new());
                var cleanLoadout = new List<string>();
                foreach (var k in baseLoadout)
                {
                    var lk = (k ?? "").ToLowerInvariant();
                    if (allStock.TryGetValue(lk, out var qty) && qty > 0)
                    {
                        allStock[lk] = qty - 1;
                        cleanLoadout.Add(lk);
                    }
                }
                hero.SetLoadoutJson(JsonSerializer.Serialize(cleanLoadout));
            }

            // Lưu tiến trình học từng từ (Xanh = Mastered, Đỏ = NeedReview)
            foreach (var p in dto.PracticedWords)
            {
                await _vocabs.UpsertProgressAsync(userId, p.VocabId, p.IsCorrect ? VocabMastery.Mastered : VocabMastery.NeedReview, ct);
            }

            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }
}

/// <summary>UC-19: Truy vấn Sổ Bách Khoa 100 Từ Vựng (Phân trang nghiêm ngặt 10 từ/trang — KHÔNG SCROLL!).</summary>
public sealed class CodexQueryHandler
{
    private readonly IVocabRepository _vocabs;

    public CodexQueryHandler(IVocabRepository vocabs) => _vocabs = vocabs;

    public async Task<VocabPageDto> GetPageAsync(Guid userId, int page = 1, int pageSize = 10, string? filter = null, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 10); // Cố định tối đa 10 từ/trang để tuyệt đối không cần scrollbar!

        var words = await _vocabs.GetAllWordsAsync(ct);
        var progress = (await _vocabs.GetUserProgressAsync(userId, ct)).ToDictionary(p => p.VocabId, p => p.Mastery);

        var mapped = words.Select(w =>
        {
            var m = progress.GetValueOrDefault(w.Id, VocabMastery.Unseen);
            return new VocabCardDto(w.Id, w.Word, w.MeaningVi, w.Category, w.ClueVi, m.ToString());
        });

        // Lọc theo trạng thái nếu người chơi bấm bộ lọc
        if (!string.IsNullOrWhiteSpace(filter) && !filter.Equals("all", StringComparison.OrdinalIgnoreCase))
            mapped = mapped.Where(x => x.Mastery.Equals(filter, StringComparison.OrdinalIgnoreCase));

        var list = mapped.ToList();
        int totalPages = Math.Max(1, (int)Math.Ceiling(list.Count / (double)pageSize));
        page = Math.Min(page, totalPages);
        var items = list.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new VocabPageDto(page, pageSize, list.Count, totalPages, items);
    }
}

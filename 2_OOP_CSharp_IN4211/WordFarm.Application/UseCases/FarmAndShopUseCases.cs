// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Application — Use Cases Nông Trại & Cửa Hàng
// Triển khai UC-05, UC-06, UC-07, UC-08, UC-09, UC-10 (ACID + Row Locking FOR UPDATE).
// ============================================================================
using System.Text.Json;
using WordFarm.Application.DTOs;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Application.UseCases;

/// <summary>UC-05, UC-06, UC-07: Thao tác Nông Trại (Cuốc, Gieo, Tưới, Bắt sâu, Thu hoạch + Từ vựng học).</summary>
public sealed class FarmCommandHandler
{
    private readonly IFarmRepository _farms;
    private readonly IHeroRepository _heroes;
    private readonly IVocabRepository _vocabs;
    private readonly IUnitOfWork _uow;
    private readonly SnapshotBuilder _snapshot;

    public FarmCommandHandler(IFarmRepository farms, IHeroRepository heroes, IVocabRepository vocabs, IUnitOfWork uow, SnapshotBuilder snapshot)
    {
        _farms = farms; _heroes = heroes; _vocabs = vocabs; _uow = uow; _snapshot = snapshot;
    }

    public async Task<FarmActionResultDto> HandleAsync(Guid userId, FarmActionDto req, CancellationToken ct = default)
    {
        string msg = "";
        bool? pestSolved = null;
        VocabCardDto? learningWord = null;

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var plot = await _farms.GetPlotAsync(userId, req.PlotIndex, ct)
                ?? throw new DomainException($"Không tìm thấy ô đất số {req.PlotIndex}.", "PLOT_NOT_FOUND", 404);
            var hero = await _heroes.GetByUserIdAsync(userId, true, ct)
                ?? throw new DomainException("Không tìm thấy hồ sơ anh hùng.");

            var now = DateTime.UtcNow;
            plot.RefreshMaturity(now); // Cập nhật trạng thái chín chuẩn giờ Server

            switch ((req.Action ?? "").Trim().ToLowerInvariant())
            {
                case "till": // Cuốc đất Empty -> Tilled
                    plot.Till();
                    msg = "Đã cuốc đất tơi xốp sẵn sàng gieo hạt!";
                    break;

                case "plant": // Gieo 1 trong 5 hạt giống vào ô ĐÃ CUỐC + chờ Tưới nước [2] mới chạy thời gian!
                    var cropKey = (req.CropKey ?? "").Trim().ToLowerInvariant();
                    var inv = await _heroes.GetOrCreateCropInventoryAsync(userId, cropKey, ct);
                    inv.ConsumeSeed(1); // Trừ 1 hạt giống
                    plot.Plant(cropKey, now); // Yêu cầu đã cuốc đất; chưa tưới nên chưa đếm giờ
                    learningWord = await PickRandomWordAsync(userId, ct); // Hiện khung học 1 từ vựng mềm mại!
                    msg = $"Đã gieo {GameCatalogs.Crops[cropKey].NameEn}! Dùng Bình Tưới [2] để cây bắt đầu mọc nhé.";
                    break;

                case "water": // Tưới nước -> BẮT ĐẦU chạy thời gian sinh trưởng!
                    plot.Water(now);
                    msg = "Đã tưới nước mát lành — cây bắt đầu chạy thời gian sinh trưởng!";
                    break;

                case "cure_pest": // Giải câu đố bắt sâu bệnh
                    if (req.VocabId == null || string.IsNullOrWhiteSpace(req.AnswerWord))
                        throw new DomainException("Cần nhập từ vựng tiếng Anh để bắt sâu!", "MISSING_ANSWER", 400);
                    var targetWord = await _vocabs.GetByIdAsync(req.VocabId.Value, ct)
                        ?? throw new DomainException("Từ vựng không tồn tại.");
                    bool ok = string.Equals(targetWord.Word, req.AnswerWord.Trim(), StringComparison.OrdinalIgnoreCase);
                    pestSolved = ok;
                    if (ok)
                    {
                        plot.CurePest(now);
                        await _vocabs.UpsertProgressAsync(userId, targetWord.Id, VocabMastery.Mastered, ct);
                        learningWord = new VocabCardDto(targetWord.Id, targetWord.Word, targetWord.MeaningVi, targetWord.Category, targetWord.ClueVi, "Mastered");
                        msg = $"Chính xác! '{targetWord.Word}' ({targetWord.MeaningVi}) — Đã bắt sạch sâu!";
                    }
                    else
                    {
                        await _vocabs.UpsertProgressAsync(userId, targetWord.Id, VocabMastery.NeedReview, ct);
                        msg = "Chưa đúng từ vựng! Hãy thử lại để bắt sâu nhé.";
                    }
                    break;

                case "harvest": // Thu hoạch (chỉ hợp lệ khi UtcNow >= MatureAtUtc)
                    var harvestedKey = plot.Harvest(now);
                    var prodInv = await _heroes.GetOrCreateCropInventoryAsync(userId, harvestedKey, ct);
                    prodInv.AddProduce(2); // Thu hoạch được 2 quả cho mỗi ô đất
                    hero.AddExp(10);       // +10 EXP trồng trọt
                    learningWord = await PickRandomWordAsync(userId, ct); // Kèm 1 thẻ từ vựng học sau khi thu hoạch
                    msg = $"Thu hoạch +2 {GameCatalogs.Crops[harvestedKey].NameEn} vào kho máu!";
                    break;

                case "clear": // Dùng Xẻng nhổ bỏ cây đang trồng / dọn sạch ô đất
                    plot.Clear();
                    msg = "Đã dùng Xẻng nhổ bỏ cây và dọn sạch ô đất!";
                    break;

                default:
                    throw new DomainException($"Hành động nông trại '{req.Action}' không hợp lệ.", "INVALID_ACTION", 400);
            }

            await _uow.SaveChangesAsync(ct);
        }, ct);
        var snap = await _snapshot.BuildAsync(userId, ct);
        var updatedPlot = snap.Plots.First(p => p.PlotIndex == req.PlotIndex);
        return new FarmActionResultDto(updatedPlot, snap, learningWord, pestSolved, msg);
    }

    private async Task<VocabCardDto?> PickRandomWordAsync(Guid userId, CancellationToken ct)
    {
        var all = await _vocabs.GetAllWordsAsync(ct);
        if (all.Count == 0) return null;
        var w = all[Random.Shared.Next(all.Count)];
        return new VocabCardDto(w.Id, w.Word, w.MeaningVi, w.Category, w.ClueVi, "Unseen");
    }
}

/// <summary>UC-08, UC-09, UC-10: Giao thương tại Chợ Quê (dùng ACID Transaction + Row Locking FOR UPDATE).</summary>
public sealed class ShopCommandHandler
{
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;
    private readonly SnapshotBuilder _snapshot;

    public ShopCommandHandler(IHeroRepository heroes, IUnitOfWork uow, SnapshotBuilder snapshot)
    {
        _heroes = heroes; _uow = uow; _snapshot = snapshot;
    }

    public async Task<PlayerSnapshotDto> BuySeedAsync(Guid userId, ShopTradeDto dto, CancellationToken ct = default)
    {
        if (dto.Quantity <= 0 || dto.Quantity > 99) throw new DomainException("Số lượng mua phải từ 1–99.");
        var key = (dto.ItemKey ?? "").Trim().ToLowerInvariant();
        if (!GameCatalogs.Crops.TryGetValue(key, out var spec))
            throw new DomainException($"Hạt giống '{dto.ItemKey}' không tồn tại.", "INVALID_SEED", 400);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            // Khóa dòng hero_profiles (FOR UPDATE trên PostgreSQL) chống Race Condition bấm mua liên thanh!
            var hero = await _heroes.GetByUserIdAsync(userId, forUpdate: true, ct) ?? throw new DomainException("Không thấy Hero.");
            hero.SpendGold(spec.SeedPrice * dto.Quantity);
            var inv = await _heroes.GetOrCreateCropInventoryAsync(userId, key, ct);
            inv.AddSeeds(dto.Quantity);
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }

    public async Task<PlayerSnapshotDto> BuyCombatItemAsync(Guid userId, ShopTradeDto dto, CancellationToken ct = default)
    {
        if (dto.Quantity <= 0 || dto.Quantity > 20) throw new DomainException("Số lượng mua phải từ 1–20.");
        var code = (dto.ItemKey ?? "").Trim().ToLowerInvariant();
        if (!GameCatalogs.CombatItems.TryGetValue(code, out var spec))
            throw new DomainException($"Vật phẩm '{dto.ItemKey}' không thuộc 24 món chiến đấu.", "INVALID_ITEM", 400);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, forUpdate: true, ct) ?? throw new DomainException("Không thấy Hero.");
            hero.SpendGold(spec.BuyPrice * dto.Quantity);
            var bag = await _heroes.GetOrCreateBackpackItemAsync(userId, code, ct);
            bag.Add(dto.Quantity);
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }

    public async Task<PlayerSnapshotDto> SellProduceAsync(Guid userId, ShopTradeDto dto, CancellationToken ct = default)
    {
        if (dto.Quantity <= 0) throw new DomainException("Số lượng bán phải lớn hơn 0.");
        var key = (dto.ItemKey ?? "").Trim().ToLowerInvariant();
        if (!GameCatalogs.Crops.TryGetValue(key, out var spec))
            throw new DomainException($"Nông sản '{dto.ItemKey}' không hợp lệ.");

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, forUpdate: true, ct) ?? throw new DomainException("Không thấy Hero.");
            var inv = await _heroes.GetOrCreateCropInventoryAsync(userId, key, ct);
            inv.ConsumeProduce(dto.Quantity);
            hero.AddGold(spec.SellPrice * dto.Quantity);

            // Đồng bộ lại LoadoutJson nếu bán hết quả đang lắp
            var allStock = (await _heroes.GetCropInventoriesAsync(userId, ct)).ToDictionary(x => x.CropKey, x => x.ProduceQty);
            var curLoadout = JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new();
            var validLoadout = new List<string>();
            foreach (var ck in curLoadout)
            {
                var lk = (ck ?? "").ToLowerInvariant();
                if (allStock.TryGetValue(lk, out var rem) && rem > 0)
                {
                    allStock[lk] = rem - 1;
                    validLoadout.Add(lk);
                }
            }
            hero.SetLoadoutJson(JsonSerializer.Serialize(validLoadout));
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }
}

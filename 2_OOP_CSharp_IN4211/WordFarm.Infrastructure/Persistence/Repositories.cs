// ============================================================================
// [MÔN 3: BACK-END IN4533] Repository Pattern + Cache-Aside + ACID Row Locking
// Hiện thực hóa toàn bộ Interface từ WordFarm.Domain (Dependency Inversion!).
// ============================================================================
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Interfaces;

namespace WordFarm.Infrastructure.Persistence;

public sealed class EfUserRepository : IUserRepository
{
    private readonly WordFarmDbContext _db;
    public EfUserRepository(WordFarmDbContext db) => _db = db;

    public Task<bool> ExistsByUsernameAsync(string username, CancellationToken ct = default)
        => _db.Users.AnyAsync(u => u.Username.ToLower() == username.Trim().ToLower(), ct);

    public Task<User?> FindByUsernameAsync(string username, CancellationToken ct = default)
        => _db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == username.Trim().ToLower(), ct);

    public Task<User?> FindByIdAsync(Guid id, CancellationToken ct = default)
        => _db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task AddAsync(User user, CancellationToken ct = default) => _db.Users.AddAsync(user, ct).AsTask();
    public Task AddRefreshTokenAsync(RefreshToken token, CancellationToken ct = default) => _db.RefreshTokens.AddAsync(token, ct).AsTask();
    public Task<RefreshToken?> FindRefreshTokenAsync(string token, CancellationToken ct = default)
        => _db.RefreshTokens.FirstOrDefaultAsync(r => r.Token == token, ct);

    public async Task RevokeAllRefreshTokensAsync(Guid userId, CancellationToken ct = default)
    {
        var active = await _db.RefreshTokens.Where(r => r.UserId == userId && !r.IsRevoked).ToListAsync(ct);
        foreach (var rt in active) rt.Revoke();
    }
}

public sealed class EfCloudStateRepository : ICloudStateRepository
{
    private readonly WordFarmDbContext _db;
    public EfCloudStateRepository(WordFarmDbContext db) => _db = db;

    public Task<PlayerCloudState?> GetByUserIdAsync(Guid userId, CancellationToken ct = default)
        => _db.PlayerCloudStates.FirstOrDefaultAsync(x => x.UserId == userId, ct);

    public Task AddAsync(PlayerCloudState state, CancellationToken ct = default)
        => _db.PlayerCloudStates.AddAsync(state, ct).AsTask();
}

public sealed class EfHeroRepository : IHeroRepository
{
    private readonly WordFarmDbContext _db;
    public EfHeroRepository(WordFarmDbContext db) => _db = db;

    /// <summary>Hỗ trợ khóa dòng PostgreSQL SELECT ... FOR UPDATE khi forUpdate=true (chống Race Condition!).</summary>
    public async Task<HeroProfile?> GetByUserIdAsync(Guid userId, bool forUpdate = false, CancellationToken ct = default)
    {
        if (forUpdate && _db.Database.IsNpgsql())
        {
            // Khóa dòng độc quyền trên PostgreSQL thật trong Transaction
            return await _db.HeroProfiles
                .FromSqlInterpolated($"SELECT * FROM hero_profiles WHERE user_id = {userId} FOR UPDATE")
                .FirstOrDefaultAsync(ct);
        }
        return await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == userId, ct);
    }

    public Task AddAsync(HeroProfile profile, CancellationToken ct = default) => _db.HeroProfiles.AddAsync(profile, ct).AsTask();
    public Task<List<CropInventory>> GetCropInventoriesAsync(Guid userId, CancellationToken ct = default)
        => _db.CropInventories.Where(c => c.UserId == userId).ToListAsync(ct);

    public async Task<CropInventory> GetOrCreateCropInventoryAsync(Guid userId, string cropKey, CancellationToken ct = default)
    {
        var inv = await _db.CropInventories.FindAsync(new object[] { userId, cropKey }, ct);
        if (inv == null)
        {
            inv = CropInventory.Create(userId, cropKey);
            await _db.CropInventories.AddAsync(inv, ct);
        }
        return inv;
    }

    public Task<List<BackpackItem>> GetBackpackItemsAsync(Guid userId, CancellationToken ct = default)
        => _db.BackpackItems.Where(b => b.UserId == userId).ToListAsync(ct);

    public async Task<BackpackItem> GetOrCreateBackpackItemAsync(Guid userId, string itemCode, CancellationToken ct = default)
    {
        var item = await _db.BackpackItems.FindAsync(new object[] { userId, itemCode }, ct);
        if (item == null)
        {
            item = BackpackItem.Create(userId, itemCode, 0);
            await _db.BackpackItems.AddAsync(item, ct);
        }
        return item;
    }
}

public sealed class EfFarmRepository : IFarmRepository
{
    private readonly WordFarmDbContext _db;
    public EfFarmRepository(WordFarmDbContext db) => _db = db;

    public Task<List<FarmPlot>> GetPlotsByUserIdAsync(Guid userId, CancellationToken ct = default)
        => _db.FarmPlots.Where(p => p.UserId == userId).OrderBy(p => p.PlotIndex).ToListAsync(ct);

    public Task<FarmPlot?> GetPlotAsync(Guid userId, int plotIndex, CancellationToken ct = default)
        => _db.FarmPlots.FindAsync(new object[] { userId, plotIndex }, ct).AsTask();

    public Task AddRangeAsync(IEnumerable<FarmPlot> plots, CancellationToken ct = default)
        => _db.FarmPlots.AddRangeAsync(plots, ct);
}

/// <summary>Áp dụng Cache-Aside (TTL 10 phút) cho Kho 100 Từ Vựng (chuẩn IN4533 Chương 2).</summary>
public sealed class CachedVocabRepository : IVocabRepository
{
    private readonly WordFarmDbContext _db;
    private readonly IMemoryCache _cache;
    private const string CacheKey = "wordfarm_vocab_100";

    public CachedVocabRepository(WordFarmDbContext db, IMemoryCache cache) { _db = db; _cache = cache; }

    public async Task<List<VocabularyWord>> GetAllWordsAsync(CancellationToken ct = default)
    {
        if (_cache.TryGetValue(CacheKey, out List<VocabularyWord>? cached) && cached != null)
            return cached; // Cache HIT: trả ngay trong < 1ms

        var words = await _db.VocabularyWords.AsNoTracking().OrderBy(w => w.Id).ToListAsync(ct);
        if (words.Count > 0)
            _cache.Set(CacheKey, words, TimeSpan.FromMinutes(10)); // Chỉ cache khi đã có dữ liệu
        return words;
    }

    public async Task<VocabularyWord?> GetByIdAsync(int vocabId, CancellationToken ct = default)
        => (await GetAllWordsAsync(ct)).FirstOrDefault(w => w.Id == vocabId);

    public Task<List<UserVocabProgress>> GetUserProgressAsync(Guid userId, CancellationToken ct = default)
        => _db.UserVocabProgress.Where(p => p.UserId == userId).ToListAsync(ct);

    public async Task UpsertProgressAsync(Guid userId, int vocabId, VocabMastery mastery, CancellationToken ct = default)
    {
        var row = await _db.UserVocabProgress.FindAsync(new object[] { userId, vocabId }, ct);
        if (row == null) await _db.UserVocabProgress.AddAsync(UserVocabProgress.Create(userId, vocabId, mastery), ct);
        else row.UpdateMastery(mastery);
    }
}

public sealed class EfBattleRepository : IBattleRepository
{
    private readonly WordFarmDbContext _db;
    public EfBattleRepository(WordFarmDbContext db) => _db = db;

    public Task AddSessionAsync(BattleSession session, CancellationToken ct = default) => _db.BattleSessions.AddAsync(session, ct).AsTask();
    public Task<BattleSession?> GetSessionAsync(Guid sessionId, CancellationToken ct = default) => _db.BattleSessions.FindAsync(new object[] { sessionId }, ct).AsTask();

    public Task<List<string>> GetSeenMonsterCodesAsync(Guid userId, CancellationToken ct = default)
        => _db.SeenMonsters.Where(m => m.UserId == userId).Select(m => m.MonsterCode).ToListAsync(ct);

    public async Task MarkMonsterSeenAsync(Guid userId, string monsterCode, CancellationToken ct = default)
    {
        var exists = await _db.SeenMonsters.FindAsync(new object[] { userId, monsterCode }, ct);
        if (exists == null) await _db.SeenMonsters.AddAsync(SeenMonster.Create(userId, monsterCode), ct);
    }
}

public sealed class EfUnitOfWork : IUnitOfWork
{
    private readonly WordFarmDbContext _db;
    public EfUnitOfWork(WordFarmDbContext db) => _db = db;

    public Task<int> SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

    public async Task ExecuteInTransactionAsync(Func<Task> action, CancellationToken ct = default)
    {
        // Hỗ trợ cả PostgreSQL (Transaction thật) lẫn EF InMemory (Unit Test)
        if (!_db.Database.IsRelational()) { await action(); return; }
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        try
        {
            await action();
            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }
    }
}

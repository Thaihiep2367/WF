// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Các Giao Diện Kho Dữ Liệu & Dịch Vụ (DIP)
// Tuân thủ Dependency Inversion Principle (Chương 3 Clean Architecture):
// Domain CHỈ định nghĩa Interface; tầng Infrastructure (Môn 3) mới hiện thực hóa!
// ============================================================================
using WordFarm.Domain.Entities;

namespace WordFarm.Domain.Interfaces;

public interface IUserRepository
{
    Task<bool> ExistsByUsernameAsync(string username, CancellationToken ct = default);
    Task<User?> FindByUsernameAsync(string username, CancellationToken ct = default);
    Task<User?> FindByIdAsync(Guid id, CancellationToken ct = default);
    Task AddAsync(User user, CancellationToken ct = default);
    Task AddRefreshTokenAsync(RefreshToken token, CancellationToken ct = default);
    Task<RefreshToken?> FindRefreshTokenAsync(string token, CancellationToken ct = default);
    Task RevokeAllRefreshTokensAsync(Guid userId, CancellationToken ct = default);
}

public interface ICloudStateRepository
{
    Task<PlayerCloudState?> GetByUserIdAsync(Guid userId, CancellationToken ct = default);
    Task AddAsync(PlayerCloudState state, CancellationToken ct = default);
}

public interface ISessionManager
{
    Task<Guid> AcquireSessionAsync(Guid userId, string username, string deviceLabel, string ipAddress, CancellationToken ct = default);
    Task<bool> ValidateSessionAsync(Guid userId, Guid sessionId, CancellationToken ct = default);
    Task<bool> TouchHeartbeatAsync(Guid userId, Guid sessionId, CancellationToken ct = default);
    Task RevokeSessionAsync(Guid userId, Guid? sessionId = null, CancellationToken ct = default);
}

public interface IHeroRepository
{
    Task<HeroProfile?> GetByUserIdAsync(Guid userId, bool forUpdate = false, CancellationToken ct = default);
    Task AddAsync(HeroProfile profile, CancellationToken ct = default);
    Task<List<CropInventory>> GetCropInventoriesAsync(Guid userId, CancellationToken ct = default);
    Task<CropInventory> GetOrCreateCropInventoryAsync(Guid userId, string cropKey, CancellationToken ct = default);
    Task<List<BackpackItem>> GetBackpackItemsAsync(Guid userId, CancellationToken ct = default);
    Task<BackpackItem> GetOrCreateBackpackItemAsync(Guid userId, string itemCode, CancellationToken ct = default);
}

public interface IFarmRepository
{
    Task<List<FarmPlot>> GetPlotsByUserIdAsync(Guid userId, CancellationToken ct = default);
    Task<FarmPlot?> GetPlotAsync(Guid userId, int plotIndex, CancellationToken ct = default);
    Task AddRangeAsync(IEnumerable<FarmPlot> plots, CancellationToken ct = default);
}

public interface IVocabRepository
{
    Task<List<VocabularyWord>> GetAllWordsAsync(CancellationToken ct = default);
    Task<VocabularyWord?> GetByIdAsync(int vocabId, CancellationToken ct = default);
    Task<List<UserVocabProgress>> GetUserProgressAsync(Guid userId, CancellationToken ct = default);
    Task UpsertProgressAsync(Guid userId, int vocabId, Enums.VocabMastery mastery, CancellationToken ct = default);
}

public interface IBattleRepository
{
    Task AddSessionAsync(BattleSession session, CancellationToken ct = default);
    Task<BattleSession?> GetSessionAsync(Guid sessionId, CancellationToken ct = default);
    Task<List<string>> GetSeenMonsterCodesAsync(Guid userId, CancellationToken ct = default);
    Task MarkMonsterSeenAsync(Guid userId, string monsterCode, CancellationToken ct = default);
}

/// <summary>Unit of Work đảm bảo lưu toàn bộ thay đổi trong 1 giao dịch ACID duy nhất.</summary>
public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken ct = default);
    Task ExecuteInTransactionAsync(Func<Task> action, CancellationToken ct = default);
}

/// <summary>Giao diện băm mật khẩu có muối (PBKDF2 / Argon2) đặt tại Domain để tách rời công nghệ.</summary>
public interface IPasswordHasher
{
    string Hash(string plainPassword);
    bool Verify(string plainPassword, string passwordHash);
}

/// <summary>Giao diện ký & xác thực JWT Access Token + Refresh Token.</summary>
public interface IJwtTokenService
{
    string GenerateAccessToken(User user, HeroProfile profile, Guid? sessionId = null);
    string GenerateRefreshTokenValue();
}

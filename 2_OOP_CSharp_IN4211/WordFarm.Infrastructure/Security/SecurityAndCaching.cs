// ============================================================================
// [MÔN 3: BACK-END IN4533 & MÔN 2 CHƯƠNG 5] Bảo mật PBKDF2 có muối + JWT HS256
// + Tự động nạp đủ 100 từ vựng nông sản từ database/vocab_100.json vào DB.
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Net.Sockets;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using WordFarm.Application.UseCases;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.Infrastructure.Security;

/// <summary>Băm mật khẩu an toàn bằng PBKDF2-HMACSHA256 kèm 16-byte muối ngẫu nhiên (100,000 vòng).</summary>
public sealed class Pbkdf2PasswordHasher : IPasswordHasher
{
    public string Hash(string plainPassword)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(16); // Sinh muối ngẫu nhiên 128-bit
        byte[] key = Rfc2898DeriveBytes.Pbkdf2(plainPassword, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(key)}"; // Lưu dạng salt.hash
    }

    public bool Verify(string plainPassword, string passwordHash)
    {
        var parts = (passwordHash ?? "").Split('.');
        if (parts.Length != 2) return false;
        byte[] salt = Convert.FromBase64String(parts[0]);
        byte[] expected = Convert.FromBase64String(parts[1]);
        byte[] actual = Rfc2898DeriveBytes.Pbkdf2(plainPassword, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(expected, actual); // So sánh hằng thời gian chống Timing Attack
    }
}

/// <summary>Ký JWT Bearer Access Token (Stateless) & sinh Refresh Token mật mã học.</summary>
public sealed class JwtTokenService : IJwtTokenService
{
    private readonly string _secret;
    private readonly string _issuer;
    private readonly string _audience;

    public JwtTokenService(IConfiguration cfg)
    {
        _secret = cfg["Jwt:Secret"] ?? "WordFarm_Pixel2DST_SuperSecretKey_IN4533_IN4211_2026_Min32Chars!";
        _issuer = cfg["Jwt:Issuer"] ?? "WordFarmPixel2D.API";
        _audience = cfg["Jwt:Audience"] ?? "WordFarmPixel2D.Client";
    }

    public string GenerateAccessToken(User user, HeroProfile profile, Guid? sessionId = null)
    {
        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()), // Định danh UserId
            new Claim(JwtRegisteredClaimNames.UniqueName, user.Username),
            new Claim("hero_role", profile.Role.ToString())
        };
        if (sessionId.HasValue && sessionId.Value != Guid.Empty)
            claims.Add(new Claim("sid", sessionId.Value.ToString())); // Mã phiên duy nhất (Single Session!)
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secret)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_issuer, _audience, claims, expires: DateTime.UtcNow.AddHours(6), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshTokenValue() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
}

/// <summary>
/// Quản lý phiên đăng nhập duy nhất (Single Active Session):
/// Mặc định chế độ KickOld (1 tài khoản chỉ online 1 thiết bị — máy mới đăng nhập tự đá máy cũ!).
/// Hỗ trợ cấu hình thêm BlockNew hoặc GlobalLock qua SessionPolicy:Mode.
/// </summary>
public sealed class SingleSessionManager : ISessionManager
{
    private readonly WordFarmDbContext _db;
    private readonly IMemoryCache _cache;
    private readonly string _mode;
    private readonly TimeSpan _heartbeatTimeout;
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromHours(6);

    public SingleSessionManager(WordFarmDbContext db, IMemoryCache cache, IConfiguration cfg)
    {
        _db = db;
        _cache = cache;
        _mode = (cfg["SessionPolicy:Mode"] ?? "KickOld").Trim();
        var sec = int.TryParse(cfg["SessionPolicy:HeartbeatTimeoutSeconds"], out var parsed) ? Math.Clamp(parsed, 30, 600) : 90;
        _heartbeatTimeout = TimeSpan.FromSeconds(sec);
    }

    private static string CacheKey(Guid userId) => $"wf_active_sid_{userId:N}";

    public async Task<Guid> AcquireSessionAsync(Guid userId, string username, string deviceLabel, string ipAddress, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var cutoff = now.Subtract(_heartbeatTimeout);

        // Chế độ GlobalLock (tùy chọn): chỉ đúng 1 tài khoản duy nhất online trên toàn Server
        if (string.Equals(_mode, "GlobalLock", StringComparison.OrdinalIgnoreCase))
        {
            var otherActive = await _db.ActiveSessions
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.UserId != userId && s.LastHeartbeatUtc >= cutoff && s.ExpiresAtUtc > now, ct);
            if (otherActive != null)
                throw new DomainException($"Server hiện đang có tài khoản '{otherActive.Username}' đăng nhập. Vui lòng chờ họ đăng xuất!", "SERVER_OCCUPIED", 423);
        }

        var existing = await _db.ActiveSessions.FirstOrDefaultAsync(s => s.UserId == userId, ct);

        // Chế độ BlockNew (tùy chọn): chặn máy mới nếu tài khoản đang online
        if (string.Equals(_mode, "BlockNew", StringComparison.OrdinalIgnoreCase)
            && existing != null && existing.LastHeartbeatUtc >= cutoff && existing.ExpiresAtUtc > now)
        {
            throw new DomainException("Tài khoản này đang được đăng nhập ở thiết bị khác! Hãy đăng xuất phiên cũ trước.", "ACCOUNT_ALREADY_ONLINE", 409);
        }

        // Mặc định KickOld: tạo SessionId mới -> ghi đè active_sessions & thu hồi toàn bộ RefreshToken cũ!
        var newSessionId = Guid.NewGuid();
        if (existing == null)
        {
            await _db.ActiveSessions.AddAsync(ActiveSession.Create(userId, newSessionId, username, deviceLabel, ipAddress, SessionLifetime), ct);
        }
        else
        {
            existing.Replace(newSessionId, deviceLabel, ipAddress, SessionLifetime);
        }

        var oldTokens = await _db.RefreshTokens.Where(r => r.UserId == userId && !r.IsRevoked).ToListAsync(ct);
        foreach (var rt in oldTokens) rt.Revoke();

        await _db.SaveChangesAsync(ct);
        _cache.Set(CacheKey(userId), newSessionId, TimeSpan.FromMinutes(10));
        return newSessionId;
    }

    public async Task<bool> ValidateSessionAsync(Guid userId, Guid sessionId, CancellationToken ct = default)
    {
        if (userId == Guid.Empty || sessionId == Guid.Empty) return false;
        if (_cache.TryGetValue(CacheKey(userId), out Guid cachedSid))
            return cachedSid == sessionId;

        var row = await _db.ActiveSessions.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId, ct);
        if (row == null || row.ExpiresAtUtc <= DateTime.UtcNow)
        {
            _cache.Remove(CacheKey(userId));
            return false;
        }
        _cache.Set(CacheKey(userId), row.SessionId, TimeSpan.FromMinutes(10));
        return row.SessionId == sessionId;
    }

    public async Task<bool> TouchHeartbeatAsync(Guid userId, Guid sessionId, CancellationToken ct = default)
    {
        var row = await _db.ActiveSessions.FirstOrDefaultAsync(s => s.UserId == userId, ct);
        if (row == null || row.SessionId != sessionId || row.ExpiresAtUtc <= DateTime.UtcNow)
            return false;
        row.Touch(SessionLifetime);
        await _db.SaveChangesAsync(ct);
        _cache.Set(CacheKey(userId), row.SessionId, TimeSpan.FromMinutes(10));
        return true;
    }

    public async Task RevokeSessionAsync(Guid userId, Guid? sessionId = null, CancellationToken ct = default)
    {
        var row = await _db.ActiveSessions.FirstOrDefaultAsync(s => s.UserId == userId, ct);
        if (row != null && (!sessionId.HasValue || row.SessionId == sessionId.Value))
        {
            _db.ActiveSessions.Remove(row);
        }
        var oldTokens = await _db.RefreshTokens.Where(r => r.UserId == userId && !r.IsRevoked).ToListAsync(ct);
        foreach (var rt in oldTokens) rt.Revoke();
        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKey(userId));
    }
}

/// <summary>Tự động Seed đủ 100 Từ vựng từ vocab_100.json nếu bảng vocab_words đang trống.</summary>
public static class VocabDbSeeder
{
    private sealed record VocabJsonRow(int id, string word, string meaningVi, string category, string clueVi);

    public static async Task SeedAsync(WordFarmDbContext db, string? jsonPath = null)
    {
        if (await db.VocabularyWords.AnyAsync()) return; // Đã có dữ liệu thì bỏ qua

        string[] candidates = {
            jsonPath ?? "",
            Path.Combine(AppContext.BaseDirectory, "vocab_100.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "..", "..", "3_BackEnd_IN4533", "database", "vocab_100.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "..", "database", "vocab_100.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "database", "vocab_100.json")
        };

        var file = candidates.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p) && File.Exists(p));
        if (file == null) return;

        var rows = JsonSerializer.Deserialize<List<VocabJsonRow>>(await File.ReadAllTextAsync(file)) ?? new();
        foreach (var r in rows)
            db.VocabularyWords.Add(VocabularyWord.Create(r.id, r.word, r.meaningVi, r.category, r.clueVi));
        await db.SaveChangesAsync();
    }
}

/// <summary>Đăng ký toàn bộ DI cho tầng Infrastructure & Application (Chuẩn Câu 5d IN4211).</summary>
public static class DependencyInjection
{
    public static IServiceCollection AddWordFarmCore(this IServiceCollection services, IConfiguration cfg)
    {
        services.AddMemoryCache(); // Cache-Aside 10 phút cho Sổ 100 từ vựng
        var conn = cfg.GetConnectionString("PostgreSql");
        var usePg = !string.IsNullOrWhiteSpace(conn) && IsPostgresReachable(conn);
        if (usePg)
        {
            Console.WriteLine("[DB] Đang sử dụng PostgreSQL thật (Production/Docker).");
            services.AddDbContext<WordFarmDbContext>(opt => opt.UseNpgsql(conn));
        }
        else
        {
            var sqlitePath = Path.Combine(AppContext.BaseDirectory, "wordfarm_local.db");
            var projDbPath = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "wordfarm_local.db"));
            var dbFile = Directory.Exists(Path.GetDirectoryName(projDbPath)) ? projDbPath : sqlitePath;
            Console.WriteLine($"[DB] PostgreSQL chưa bật -> Tự động dùng SQLite Server chung tại: {dbFile}");
            services.AddDbContext<WordFarmDbContext>(opt => opt.UseSqlite($"Data Source={dbFile}"));
        }

        // Đăng ký Scoped đúng chuẩn vòng đời Request cho EF Core & Repositories
        services.AddScoped<IUserRepository, EfUserRepository>();
        services.AddScoped<IHeroRepository, EfHeroRepository>();
        services.AddScoped<IFarmRepository, EfFarmRepository>();
        services.AddScoped<IVocabRepository, CachedVocabRepository>();
        services.AddScoped<IBattleRepository, EfBattleRepository>();
        services.AddScoped<ICloudStateRepository, EfCloudStateRepository>();
        services.AddScoped<ISessionManager, SingleSessionManager>();
        services.AddScoped<IUnitOfWork, EfUnitOfWork>();

        // Dịch vụ bảo mật Stateless dùng Singleton/Scoped
        services.AddSingleton<IPasswordHasher, Pbkdf2PasswordHasher>();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();

        // Đăng ký toàn bộ Application Use Case Handlers
        services.AddScoped<SnapshotBuilder>();
        services.AddScoped<RegisterCommandHandler>();
        services.AddScoped<LoginCommandHandler>();
        services.AddScoped<HeroLoadoutCommandHandler>();
        services.AddScoped<CloudStateCommandHandler>();
        services.AddScoped<FarmCommandHandler>();
        services.AddScoped<ShopCommandHandler>();
        services.AddScoped<BattleCommandHandler>();
        services.AddScoped<CodexQueryHandler>();
        return services;
    }

    /** Kiểm tra nhanh trong 600ms xem cổng PostgreSQL có đang lắng nghe không để tự fallback sang SQLite mượt mà */
    private static bool IsPostgresReachable(string connStr)
    {
        try
        {
            var host = "localhost";
            var port = 5432;
            foreach (var part in connStr.Split(';', StringSplitOptions.RemoveEmptyEntries))
            {
                var kv = part.Split('=', 2);
                if (kv.Length != 2) continue;
                var k = kv[0].Trim().ToLowerInvariant();
                var v = kv[1].Trim();
                if (k is "host" or "server") host = v;
                else if (k == "port" && int.TryParse(v, out var p)) port = p;
            }
            using var tcp = new TcpClient();
            var task = tcp.ConnectAsync(host, port);
            return task.Wait(600) && tcp.Connected;
        }
        catch
        {
            return false;
        }
    }
}

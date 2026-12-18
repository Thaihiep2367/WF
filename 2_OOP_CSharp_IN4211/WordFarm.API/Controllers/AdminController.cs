// ============================================================================
// AdminController.cs — API Quản Trị Toàn Quyền (Chỉ dành cho Admin: thaihiep)
// - GET  /api/config/live                  : Public live config cho mọi người chơi
// - GET  /api/admin/overview               : Thống kê toàn server + phiên online
// - PUT  /api/admin/config                 : Lưu cấu hình tỷ lệ, giá bán, nhân vật...
// - POST /api/admin/config/reset           : Khôi phục cấu hình mặc định
// - GET  /api/admin/players                : Danh sách toàn bộ tài khoản người chơi
// - PUT  /api/admin/players/{userId}       : Chỉnh sửa Gold/Level/Stage/Role/UnlockAll
// - POST /api/admin/players/{userId}/kick  : Đá phiên đang online của người chơi
// - DELETE /api/admin/players/{userId}     : Xóa tài khoản người chơi
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Services;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.ValueObjects;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

public sealed record AdminUpdateConfigDto(string ConfigJson);
public sealed record AdminResetAllPlayersDto(string ConfirmText, bool IncludeAdmins = true);

public sealed record AdminUpdatePlayerDto(
    int? Gold = null,
    int? Level = null,
    int? Exp = null,
    int? UnlockedStage = null,
    string? Role = null,
    List<string>? UnlockedRoles = null,
    bool? UnlockAllRoles = null,
    bool? IsAdmin = null,
    string? AdminRole = null
);

public sealed record AdminBanPlayerDto(bool IsBanned, string? Reason = null, int? DurationMinutes = null);
public sealed record AdminDeductGoldDto(int Amount = 0, bool SetZero = false, string? Reason = null);
public sealed record AdminRevokeRolesDto(List<string>? RolesToRevoke = null, bool RevokeAll = false, string? Reason = null);
public sealed record AdminResetSinglePlayerDto(string? Reason = null);
public sealed record CreatePlayerReportDto(string Category, string Title, string Description);
public sealed record AdminUpdateReportDto(string Status, string? AdminNote = null);

public sealed record AdminCreateAdminDto(
    string Username,
    string Password,
    string? DisplayName = null,
    bool FullStats = true,
    string? AdminRole = null
);

public sealed record AdminVocabDto(
    string Word,
    string MeaningVi,
    string Category,
    string ClueVi
);

public sealed record AdminCreateGiftCodeDto(
    string Code,
    int GoldReward = 200,
    string? ItemCode = null,
    int ItemQty = 0,
    int MaxUses = 100,
    DateTime? ExpiresAtUtc = null,
    string? Note = null
);

public sealed record RedeemGiftCodeDto(string Code);

[ApiController]
public sealed class AdminController : BaseApiController
{
    private readonly WordFarmDbContext _db;
    private readonly ISessionManager _sessions;
    private readonly IPasswordHasher _hasher;
    private readonly ServerLogBuffer _serverLogs;
    private readonly GmRuntimeStateService _gmRuntime;

    public AdminController(
        WordFarmDbContext db,
        ISessionManager sessions,
        IPasswordHasher hasher,
        ServerLogBuffer serverLogs,
        GmRuntimeStateService gmRuntime)
    {
        _db = db;
        _sessions = sessions;
        _hasher = hasher;
        _serverLogs = serverLogs;
        _gmRuntime = gmRuntime;
    }

    private string ClientIp
    {
        get
        {
            var xff = Request.Headers["X-Forwarded-For"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(xff))
                return xff.Split(',')[0].Trim();
            var raw = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "";
            return raw.StartsWith("::ffff:") ? raw[7..] : raw;
        }
    }

    private static string BuildConfigDiffSummary(string oldJson, string newJson)
    {
        var changes = new List<string>();
        static void Flatten(JsonElement el, string prefix, Dictionary<string, string> map)
        {
            if (el.ValueKind == JsonValueKind.Object)
            {
                foreach (var p in el.EnumerateObject())
                    Flatten(p.Value, string.IsNullOrEmpty(prefix) ? p.Name : $"{prefix}.{p.Name}", map);
            }
            else if (el.ValueKind == JsonValueKind.Array)
            {
                map[prefix] = el.GetRawText();
            }
            else
            {
                map[prefix] = el.ToString();
            }
        }

        var oldMap = new Dictionary<string, string>(StringComparer.Ordinal);
        var newMap = new Dictionary<string, string>(StringComparer.Ordinal);
        try { using var d1 = JsonDocument.Parse(string.IsNullOrWhiteSpace(oldJson) ? "{}" : oldJson); Flatten(d1.RootElement, "", oldMap); } catch { }
        try { using var d2 = JsonDocument.Parse(string.IsNullOrWhiteSpace(newJson) ? "{}" : newJson); Flatten(d2.RootElement, "", newMap); } catch { }

        foreach (var kv in newMap.OrderBy(k => k.Key, StringComparer.Ordinal))
        {
            oldMap.TryGetValue(kv.Key, out var prev);
            if (!string.Equals(prev, kv.Value, StringComparison.Ordinal))
            {
                changes.Add(prev == null ? $"{kv.Key} = {kv.Value}" : $"{kv.Key}: {prev} → {kv.Value}");
            }
        }
        foreach (var kv in oldMap.OrderBy(k => k.Key, StringComparer.Ordinal))
        {
            if (!newMap.ContainsKey(kv.Key))
                changes.Add($"Xóa {kv.Key} (cũ: {kv.Value})");
        }

        if (changes.Count == 0) return "Lưu cấu hình (không có trường nào thay đổi)";
        var joined = string.Join(" | ", changes);
        return joined.Length <= 490 ? joined : joined[..485] + $"... (+{changes.Count} mục)";
    }

    private async Task RecordAuditAsync(string action, string target, string summary, CancellationToken ct)
    {
        var log = AdminAuditLog.Create(CurrentUsername, action, target, summary, ClientIp);
        await _db.AdminAuditLogs.AddAsync(log, ct);
        _serverLogs.Add("INFO", "ADMIN", $"[{CurrentUsername}] {action} ({target}): {summary}");
    }

    private string CurrentUsername =>
        User.FindFirstValue(JwtRegisteredClaimNames.UniqueName)
        ?? User.FindFirstValue(ClaimTypes.Name)
        ?? "";

    private Task<Dictionary<string, string>> GetAdminRoleMapAsync(CancellationToken ct)
        => AdminRbac.GetRoleMapAsync(_db, ct);

    private Task SaveAdminRoleMapAsync(Dictionary<string, string> roleMap, CancellationToken ct)
        => AdminRbac.SaveRoleMapAsync(_db, roleMap, CurrentUsername, ct);

    private Task<string> EnsureAdminRoleAsync(CancellationToken ct, params string[] allowedRoles)
        => AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, allowedRoles);

    private Task EnsureAdminAsync(CancellationToken ct) => EnsureAdminRoleAsync(ct);

    /// <summary>Endpoint công khai cho toàn bộ client tải cấu hình live mới nhất từ Admin.</summary>
    [HttpGet("api/config/live"), AllowAnonymous]
    public async Task<IActionResult> GetLiveConfig(CancellationToken ct)
    {
        Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
        Response.Headers["Pragma"] = "no-cache";
        var row = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);
        return Ok(new
        {
            configJson = row?.ConfigJson ?? "{}",
            updatedBy = row?.UpdatedBy ?? "default",
            updatedAtUtc = row?.UpdatedAtUtc
        });
    }

    /// <summary>Tổng quan toàn server: KPI người chơi, Vàng, Trận đấu, Báo cáo mới, Phiên Online & Vai trò RBAC.</summary>
    [HttpGet("api/admin/overview"), Authorize]
    public async Task<IActionResult> GetOverview(CancellationToken ct)
    {
        var currentRole = await EnsureAdminRoleAsync(ct);
        var now = DateTime.UtcNow;
        var cutoff = now.AddSeconds(-120);
        var todayUtc = now.Date;

        var totalUsers = await _db.Users.CountAsync(ct);
        var newUsersToday = await _db.Users.CountAsync(u => u.CreatedAtUtc >= todayUtc, ct);
        var bannedUsers = await _db.Users.CountAsync(u => u.IsBanned, ct);
        var openReports = await _db.PlayerReports.CountAsync(r => r.Status != "Resolved", ct);
        var totalGold = await _db.HeroProfiles.SumAsync(h => (long)h.Gold, ct);
        var totalBattles = await _db.BattleSessions.CountAsync(ct);
        var activeSessions = await _db.ActiveSessions
            .AsNoTracking()
            .Where(s => s.ExpiresAtUtc > now && s.LastHeartbeatUtc >= cutoff)
            .OrderByDescending(s => s.LastHeartbeatUtc)
            .Select(s => new
            {
                s.UserId,
                s.Username,
                s.DeviceLabel,
                s.IpAddress,
                s.CreatedAtUtc,
                s.LastHeartbeatUtc
            })
            .ToListAsync(ct);

        var cfg = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);

        return Ok(new
        {
            currentAdminRole = currentRole,
            totalUsers,
            newUsersToday,
            bannedUsers,
            openReports,
            onlineCount = activeSessions.Count,
            totalGold,
            totalBattles,
            activeSessions,
            configJson = cfg?.ConfigJson ?? "{}",
            configUpdatedBy = cfg?.UpdatedBy ?? "default",
            configUpdatedAtUtc = cfg?.UpdatedAtUtc
        });
    }

    /// <summary>Lưu cấu hình cân bằng game toàn server (Chỉ SuperAdmin).</summary>
    [HttpPut("api/admin/config"), Authorize]
    public async Task<IActionResult> SaveConfig([FromBody] AdminUpdateConfigDto req, CancellationToken ct)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin");
        var json = string.IsNullOrWhiteSpace(req?.ConfigJson) ? "{}" : req.ConfigJson;
        try { using var _ = JsonDocument.Parse(json); }
        catch { throw new DomainException("Dữ liệu cấu hình JSON không hợp lệ!", "INVALID_JSON", 400); }

        var row = await _db.GameAdminConfigs.FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);
        var oldJson = row?.ConfigJson ?? "{}";

        // Bảo toàn bảng phân quyền RBAC (adminRoles & adminUsernames) hiện có trong DB để không bị mất khi lưu giá/tỷ lệ
        var existingRoles = await GetAdminRoleMapAsync(ct);
        try
        {
            var merged = JsonSerializer.Deserialize<Dictionary<string, object?>>(json) ?? new();
            merged["adminUsernames"] = existingRoles.Keys.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList();
            merged["adminRoles"] = existingRoles;
            json = JsonSerializer.Serialize(merged);
        }
        catch { }

        if (row == null)
        {
            row = GameAdminConfig.Create("global", json, CurrentUsername);
            await _db.GameAdminConfigs.AddAsync(row, ct);
        }
        else
        {
            row.Update(json, CurrentUsername);
        }

        GameCatalogs.ApplyLiveAdminConfigJson(row.ConfigJson);
        var diffSummary = BuildConfigDiffSummary(oldJson, row.ConfigJson);
        await RecordAuditAsync("UPDATE_CONFIG", "global", diffSummary, ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { saved = true, updatedBy = row.UpdatedBy, updatedAtUtc = row.UpdatedAtUtc, configJson = row.ConfigJson });
    }

    /// <summary>Khôi phục toàn bộ cấu hình game về mặc định ban đầu (Chỉ SuperAdmin).</summary>
    [HttpPost("api/admin/config/reset"), Authorize]
    public async Task<IActionResult> ResetConfig(CancellationToken ct)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin");
        var row = await _db.GameAdminConfigs.FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);
        if (row != null)
        {
            row.Update("{}", CurrentUsername);
        }
        GameCatalogs.ApplyLiveAdminConfigJson("{}");
        await RecordAuditAsync("RESET_CONFIG", "global", "Khôi phục toàn bộ cấu hình game về mặc định gốc", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { reset = true, configJson = "{}" });
    }

    /// <summary>Danh sách người chơi có Tìm kiếm, Bộ lọc & Phân trang phía Backend (Email, Username, Online, Banned, Admin).</summary>
    [HttpGet("api/admin/players"), Authorize]
    public async Task<IActionResult> ListPlayers(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? q = null,
        [FromQuery] string? filter = "all",
        CancellationToken ct = default)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin", "Moderator");
        var roleMap = await GetAdminRoleMapAsync(ct);
        var now = DateTime.UtcNow;
        var cutoff = now.AddSeconds(-120);

        var users = await _db.Users.AsNoTracking().OrderByDescending(u => u.CreatedAtUtc).ToListAsync(ct);
        var heroes = await _db.HeroProfiles.AsNoTracking().ToDictionaryAsync(h => h.UserId, ct);
        var sessions = await _db.ActiveSessions.AsNoTracking().ToDictionaryAsync(s => s.UserId, ct);

        var all = users.Select(u =>
        {
            heroes.TryGetValue(u.Id, out var h);
            sessions.TryGetValue(u.Id, out var s);
            var isOnline = s != null && s.ExpiresAtUtc > now && s.LastHeartbeatUtc >= cutoff;
            var unlockedRoles = new List<string> { "Farmer" };
            if (h != null && !string.IsNullOrWhiteSpace(h.UnlockedRolesJson))
            {
                try { unlockedRoles = JsonSerializer.Deserialize<List<string>>(h.UnlockedRolesJson) ?? unlockedRoles; }
                catch { }
            }
            roleMap.TryGetValue(u.Username, out var adminRole);
            return new
            {
                userId = u.Id,
                username = u.Username,
                email = u.Email,
                isBanned = u.IsBanned,
                banReason = u.BanReason,
                bannedAtUtc = u.BannedAtUtc,
                createdAtUtc = u.CreatedAtUtc,
                displayName = h?.DisplayName ?? u.Username,
                role = h?.Role.ToString() ?? "Farmer",
                level = h?.Level ?? 1,
                exp = h?.Exp ?? 0,
                gold = h?.Gold ?? 0,
                unlockedStage = h?.UnlockedStage ?? 1,
                unlockedRoles,
                posX = h?.PosX ?? 12.0,
                posY = h?.PosY ?? 8.0,
                updatedAtUtc = h?.UpdatedAtUtc ?? u.CreatedAtUtc,
                isOnline,
                isAdmin = !string.IsNullOrEmpty(adminRole),
                adminRole = adminRole ?? "None",
                deviceLabel = isOnline ? s!.DeviceLabel : null,
                ipAddress = isOnline ? s!.IpAddress : null,
                lastHeartbeatUtc = s?.LastHeartbeatUtc
            };
        });

        var f = (filter ?? "all").Trim().ToLowerInvariant();
        if (f == "online") all = all.Where(x => x.isOnline);
        else if (f == "banned") all = all.Where(x => x.isBanned);
        else if (f == "admin") all = all.Where(x => x.isAdmin);

        var search = (q ?? "").Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(search))
        {
            all = all.Where(x =>
                (x.username ?? "").ToLowerInvariant().Contains(search)
                || (x.displayName ?? "").ToLowerInvariant().Contains(search)
                || (x.email ?? "").ToLowerInvariant().Contains(search)
                || (x.role ?? "").ToLowerInvariant().Contains(search));
        }

        var filteredList = all.ToList();
        var size = Math.Clamp(pageSize, 5, 100);
        var totalPages = Math.Max(1, (int)Math.Ceiling(filteredList.Count / (double)size));
        var safePage = Math.Clamp(page, 1, totalPages);
        var items = filteredList.Skip((safePage - 1) * size).Take(size).ToList();

        return Ok(new { items, totalItems = filteredList.Count, page = safePage, pageSize = size, totalPages });
    }

    /// <summary>Admin chỉnh sửa trực tiếp Gold, Level, Exp, Màn, Role hoặc phân quyền RBAC (Chỉ SuperAdmin).</summary>
    [HttpPut("api/admin/players/{userId:guid}"), Authorize]
    public async Task<IActionResult> UpdatePlayer(Guid userId, [FromBody] AdminUpdatePlayerDto req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);
        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == userId, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "PLAYER_NOT_FOUND", 404);

        var roleMapCheck = await GetAdminRoleMapAsync(ct);
        var targetAdminRole = roleMapCheck.TryGetValue(targetUser.Username, out var tRole) ? tRole : AdminRbac.None;
        if (!string.Equals(CurrentUsername, targetUser.Username, StringComparison.OrdinalIgnoreCase) &&
            !AdminRbac.CanModifyTarget(CurrentUsername, actorRole, targetUser.Username, targetAdminRole))
        {
            throw new DomainException("Không thể chỉnh sửa tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);
        }

        var oldGold = hero.Gold;
        var oldLevel = hero.Level;
        var oldExp = hero.Exp;
        var oldStage = hero.UnlockedStage;
        var oldRole = hero.Role;
        var oldUnlockedJson = hero.UnlockedRolesJson;
        string? oldAdminRole = null;
        string? nextAdminRole = null;

        if (!string.IsNullOrWhiteSpace(req.AdminRole) || req.IsAdmin.HasValue)
        {
            var roleMap = await GetAdminRoleMapAsync(ct);
            oldAdminRole = roleMap.TryGetValue(targetUser.Username, out var curR) ? curR : AdminRbac.None;
            var desired = !string.IsNullOrWhiteSpace(req.AdminRole)
                ? req.AdminRole.Trim()
                : (req.IsAdmin == true ? AdminRbac.SuperAdmin : AdminRbac.None);

            var (okAssign, assignErr) = AdminRbac.CanAssignRole(CurrentUsername, actorRole, targetUser.Username, oldAdminRole, desired);
            if (!okAssign)
                throw new DomainException(assignErr ?? "Không có quyền phân vai trò này!", "RBAC_ASSIGN_FORBIDDEN", 403);

            if (AdminRbac.IsValidAdminRole(desired))
            {
                roleMap[targetUser.Username] = desired;
                nextAdminRole = desired;
            }
            else
            {
                roleMap.Remove(targetUser.Username);
                nextAdminRole = AdminRbac.None;
            }
            await SaveAdminRoleMapAsync(roleMap, ct);
        }

        var role = hero.Role;
        if (!string.IsNullOrWhiteSpace(req.Role) && Enum.TryParse<HeroRole>(req.Role, true, out var parsedRole))
            role = parsedRole;

        var unlockedJson = hero.UnlockedRolesJson;
        if (req.UnlockAllRoles == true)
        {
            var allRoles = Enum.GetNames<HeroRole>();
            unlockedJson = JsonSerializer.Serialize(allRoles);
        }
        else if (req.UnlockedRoles != null && req.UnlockedRoles.Count > 0)
        {
            var valid = req.UnlockedRoles.Where(r => Enum.TryParse<HeroRole>(r, true, out _)).Distinct().ToList();
            if (!valid.Contains("Farmer")) valid.Insert(0, "Farmer");
            unlockedJson = JsonSerializer.Serialize(valid);
        }

        // Đảm bảo role đang chọn luôn nằm trong danh sách unlockedRoles
        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(unlockedJson) ?? new List<string> { "Farmer" };
            if (!list.Contains(role.ToString()))
            {
                list.Add(role.ToString());
                unlockedJson = JsonSerializer.Serialize(list);
            }
        }
        catch { }

        hero.SyncCoreStats(
            req.Level ?? hero.Level,
            req.Exp ?? hero.Exp,
            req.Gold ?? hero.Gold,
            req.UnlockedStage ?? hero.UnlockedStage,
            role,
            unlockedJson,
            hero.LoadoutJson,
            hero.ActiveBagJson,
            hero.PosX,
            hero.PosY,
            hero.Facing
        );

        // Đồng bộ lại cả gold/level/exp/stage/role/unlockedRoles trong player_cloud_states nếu đã có bản lưu JSON
        var cloud = await _db.PlayerCloudStates.FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (cloud != null && !string.IsNullOrWhiteSpace(cloud.StateJson) && cloud.StateJson != "{}")
        {
            try
            {
                var dict = JsonSerializer.Deserialize<Dictionary<string, object>>(cloud.StateJson);
                if (dict != null)
                {
                    dict["gold"] = hero.Gold;
                    dict["level"] = hero.Level;
                    dict["exp"] = hero.Exp;
                    dict["unlockedStage"] = hero.UnlockedStage;
                    dict["role"] = hero.Role.ToString();
                    dict["unlockedRoles"] = JsonSerializer.Deserialize<List<string>>(unlockedJson) ?? new List<string> { "Farmer" };
                    cloud.Update(JsonSerializer.Serialize(dict), null);
                }
            }
            catch { }
        }

        var playerDiffs = new List<string>();
        if (hero.Gold != oldGold) playerDiffs.Add($"Gold: {oldGold} → {hero.Gold}");
        if (hero.Level != oldLevel) playerDiffs.Add($"Level: {oldLevel} → {hero.Level}");
        if (hero.Exp != oldExp) playerDiffs.Add($"Exp: {oldExp} → {hero.Exp}");
        if (hero.UnlockedStage != oldStage) playerDiffs.Add($"Stage: {oldStage} → {hero.UnlockedStage}");
        if (hero.Role != oldRole) playerDiffs.Add($"Role: {oldRole} → {hero.Role}");
        if (req.UnlockAllRoles == true && hero.UnlockedRolesJson != oldUnlockedJson) playerDiffs.Add("Mở khóa Full 11 Hero");
        if (oldAdminRole != null && nextAdminRole != null && oldAdminRole != nextAdminRole)
            playerDiffs.Add($"RBAC: {oldAdminRole} → {nextAdminRole}");

        var playerSummary = playerDiffs.Count > 0 ? string.Join(" | ", playerDiffs) : "Không có chỉ số nào thay đổi";
        if (hero.Gold != oldGold || hero.Level != oldLevel || hero.Exp != oldExp || hero.UnlockedStage != oldStage)
        {
            _gmRuntime.RecordUndo(userId, targetUser.Username, CurrentUsername, oldGold, oldLevel, oldExp, oldStage, playerSummary);
        }
        await RecordAuditAsync("UPDATE_PLAYER", targetUser.Username, playerSummary, ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new
        {
            updated = true,
            userId,
            hero.Gold,
            hero.Level,
            hero.Exp,
            hero.UnlockedStage,
            role = hero.Role.ToString(),
            unlockedRoles = JsonSerializer.Deserialize<List<string>>(hero.UnlockedRolesJson)
        });
    }

    /// <summary>Admin thu hồi tiền (Vàng) của người chơi (trừ 1 khoản hoặc đưa về 0G) — SP.Admin & SuperAdmin.</summary>
    [HttpPost("api/admin/players/{userId:guid}/deduct-gold"), Authorize]
    public async Task<IActionResult> DeductPlayerGold(Guid userId, [FromBody] AdminDeductGoldDto req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);
        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == userId, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "PLAYER_NOT_FOUND", 404);

        var roleMap = await GetAdminRoleMapAsync(ct);
        var targetAdminRole = roleMap.TryGetValue(targetUser.Username, out var tr) ? tr : AdminRbac.None;
        if (!string.Equals(CurrentUsername, targetUser.Username, StringComparison.OrdinalIgnoreCase) &&
            !AdminRbac.CanModifyTarget(CurrentUsername, actorRole, targetUser.Username, targetAdminRole))
        {
            throw new DomainException("Không thể thu hồi tiền của tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);
        }

        var oldGold = hero.Gold;
        var nextGold = req.SetZero ? 0 : Math.Max(0, oldGold - Math.Max(0, req.Amount));
        var deducted = oldGold - nextGold;

        hero.SyncCoreStats(
            hero.Level, hero.Exp, nextGold, hero.UnlockedStage, hero.Role,
            hero.UnlockedRolesJson, hero.LoadoutJson, hero.ActiveBagJson,
            hero.PosX, hero.PosY, hero.Facing);

        var cloud = await _db.PlayerCloudStates.FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (cloud != null && !string.IsNullOrWhiteSpace(cloud.StateJson) && cloud.StateJson != "{}")
        {
            try
            {
                var dict = JsonSerializer.Deserialize<Dictionary<string, object>>(cloud.StateJson);
                if (dict != null)
                {
                    dict["gold"] = nextGold;
                    cloud.Update(JsonSerializer.Serialize(dict), null);
                }
            }
            catch { }
        }

        var note = string.IsNullOrWhiteSpace(req.Reason) ? "" : $" | Lý do: {req.Reason.Trim()}";
        var summary = $"Thu hồi -{deducted:N0}G ({oldGold:N0}G → {nextGold:N0}G){note}";
        _gmRuntime.RecordUndo(userId, targetUser.Username, CurrentUsername, oldGold, hero.Level, hero.Exp, hero.UnlockedStage, summary);
        await RecordAuditAsync("DEDUCT_GOLD", targetUser.Username, summary, ct);
        await _db.SaveChangesAsync(ct);

        return Ok(new { ok = true, userId, oldGold, newGold = nextGold, deducted, message = $"Đã thu hồi {deducted:N0}G của {targetUser.Username} (còn {nextGold:N0}G)." });
    }

    /// <summary>Admin thu hồi nhân vật (Role) của người chơi (từng role hoặc thu hồi hết chỉ giữ Nông Dân) — SP.Admin & SuperAdmin.</summary>
    [HttpPost("api/admin/players/{userId:guid}/revoke-roles"), Authorize]
    public async Task<IActionResult> RevokePlayerRoles(Guid userId, [FromBody] AdminRevokeRolesDto req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);
        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == userId, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "PLAYER_NOT_FOUND", 404);

        var roleMap = await GetAdminRoleMapAsync(ct);
        var targetAdminRole = roleMap.TryGetValue(targetUser.Username, out var tr) ? tr : AdminRbac.None;
        if (!string.Equals(CurrentUsername, targetUser.Username, StringComparison.OrdinalIgnoreCase) &&
            !AdminRbac.CanModifyTarget(CurrentUsername, actorRole, targetUser.Username, targetAdminRole))
        {
            throw new DomainException("Không thể thu hồi nhân vật của tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);
        }

        List<string> curUnlocked;
        try { curUnlocked = JsonSerializer.Deserialize<List<string>>(hero.UnlockedRolesJson) ?? new List<string> { "Farmer" }; }
        catch { curUnlocked = new List<string> { "Farmer" }; }

        List<string> removed;
        List<string> nextUnlocked;
        if (req.RevokeAll)
        {
            removed = curUnlocked.Where(r => !string.Equals(r, "Farmer", StringComparison.OrdinalIgnoreCase)).ToList();
            nextUnlocked = new List<string> { "Farmer" };
        }
        else
        {
            var revokeSet = new HashSet<string>(
                (req.RolesToRevoke ?? new List<string>())
                    .Where(r => !string.Equals(r, "Farmer", StringComparison.OrdinalIgnoreCase)),
                StringComparer.OrdinalIgnoreCase);
            removed = curUnlocked.Where(r => revokeSet.Contains(r)).ToList();
            nextUnlocked = curUnlocked.Where(r => !revokeSet.Contains(r)).ToList();
            if (!nextUnlocked.Any(r => string.Equals(r, "Farmer", StringComparison.OrdinalIgnoreCase)))
                nextUnlocked.Insert(0, "Farmer");
        }

        var nextRole = nextUnlocked.Any(r => string.Equals(r, hero.Role.ToString(), StringComparison.OrdinalIgnoreCase))
            ? hero.Role
            : HeroRole.Farmer;
        var nextUnlockedJson = JsonSerializer.Serialize(nextUnlocked);

        hero.SyncCoreStats(
            hero.Level, hero.Exp, hero.Gold, hero.UnlockedStage, nextRole,
            nextUnlockedJson, hero.LoadoutJson, hero.ActiveBagJson,
            hero.PosX, hero.PosY, hero.Facing);

        var cloud = await _db.PlayerCloudStates.FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (cloud != null && !string.IsNullOrWhiteSpace(cloud.StateJson) && cloud.StateJson != "{}")
        {
            try
            {
                var dict = JsonSerializer.Deserialize<Dictionary<string, object>>(cloud.StateJson);
                if (dict != null)
                {
                    dict["role"] = nextRole.ToString();
                    dict["unlockedRoles"] = nextUnlocked;
                    cloud.Update(JsonSerializer.Serialize(dict), null);
                }
            }
            catch { }
        }

        var note = string.IsNullOrWhiteSpace(req.Reason) ? "" : $" | Lý do: {req.Reason.Trim()}";
        var summary = removed.Count > 0
            ? $"Thu hồi {removed.Count} nhân vật ({string.Join(", ", removed)}) → Role hiện tại: {nextRole}{note}"
            : $"Không có nhân vật nào bị thu hồi{note}";
        await RecordAuditAsync("REVOKE_ROLES", targetUser.Username, summary, ct);
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            ok = true,
            userId,
            role = nextRole.ToString(),
            unlockedRoles = nextUnlocked,
            removed,
            message = removed.Count > 0
                ? $"Đã thu hồi {removed.Count} nhân vật của {targetUser.Username}!"
                : "Người chơi chỉ còn Nông Dân mặc định."
        });
    }

    /// <summary>Admin reset toàn bộ data nhân vật của 1 người chơi về Tân Thủ (giữ nguyên tài khoản đăng nhập) — SP.Admin & SuperAdmin.</summary>
    [HttpPost("api/admin/players/{userId:guid}/reset-data"), Authorize]
    public async Task<IActionResult> ResetSinglePlayerData(Guid userId, [FromBody] AdminResetSinglePlayerDto? req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);

        var roleMap = await GetAdminRoleMapAsync(ct);
        var targetAdminRole = roleMap.TryGetValue(targetUser.Username, out var tr) ? tr : AdminRbac.None;
        if (!string.Equals(CurrentUsername, targetUser.Username, StringComparison.OrdinalIgnoreCase) &&
            !AdminRbac.CanModifyTarget(CurrentUsername, actorRole, targetUser.Username, targetAdminRole))
        {
            throw new DomainException("Không thể reset data của tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);
        }

        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == userId, ct);
        if (hero != null)
        {
            _gmRuntime.RecordUndo(userId, targetUser.Username, CurrentUsername, hero.Gold, hero.Level, hero.Exp, hero.UnlockedStage, "Trước khi Reset Data nhân vật");
        }

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        try
        {
            await _db.PlayerCloudStates.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.CropInventories.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.BackpackItems.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.UserVocabProgress.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.SeenMonsters.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.BattleSessions.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.GiftCodeRedemptions.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await _db.FarmPlots.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);

            if (hero != null) hero.ResetToStarter(targetUser.Username);
            else await _db.HeroProfiles.AddAsync(HeroProfile.CreateDefault(userId, targetUser.Username), ct);

            await _db.FarmPlots.AddRangeAsync(Enumerable.Range(0, 16).Select(i => FarmPlot.CreateEmpty(userId, i)), ct);
            var c1 = CropInventory.Create(userId, "carrot"); c1.AddSeeds(15); c1.AddProduce(2);
            var c2 = CropInventory.Create(userId, "corn");   c2.AddSeeds(10);
            var c3 = CropInventory.Create(userId, "tomato"); c3.AddSeeds(8);  c3.AddProduce(2);
            var c4 = CropInventory.Create(userId, "potato"); c4.AddSeeds(7);  c4.AddProduce(1);
            await _db.CropInventories.AddRangeAsync(new[] { c1, c2, c3, c4 }, ct);

            // Đá phiên đăng nhập cũ của người chơi đó (nếu không phải tự reset chính mình) để tab cũ không ghi đè cloud-state
            if (userId != CurrentUserId)
            {
                await _db.ActiveSessions.Where(s => s.UserId == userId).ExecuteDeleteAsync(ct);
                await _db.RefreshTokens.Where(t => t.UserId == userId).ExecuteDeleteAsync(ct);
            }

            var note = string.IsNullOrWhiteSpace(req?.Reason) ? "" : $" | Lý do: {req.Reason.Trim()}";
            await RecordAuditAsync("RESET_PLAYER_DATA", targetUser.Username, $"Reset toàn bộ data nhân vật về Tân Thủ (giữ tài khoản){note}", ct);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return Ok(new { ok = true, userId, message = $"Đã reset toàn bộ data nhân vật của {targetUser.Username} về Tân Thủ (giữ nguyên tài khoản)!" });
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }
    }

    /// <summary>Khóa hoặc mở khóa tài khoản người chơi (Ban / Unban — SuperAdmin & Moderator).</summary>
    [HttpPost("api/admin/players/{userId:guid}/ban"), Authorize]
    public async Task<IActionResult> BanOrUnbanPlayer(Guid userId, [FromBody] AdminBanPlayerDto req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin", "Moderator");
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);
        var roleMap = await GetAdminRoleMapAsync(ct);
        var targetRole = roleMap.TryGetValue(user.Username, out var tr) ? tr : AdminRbac.None;
        if (!AdminRbac.CanModifyTarget(CurrentUsername, actorRole, user.Username, targetRole))
            throw new DomainException("Không thể khóa tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "CANNOT_BAN_ADMIN", 403);

        if (req.IsBanned)
        {
            DateTime? untilUtc = req.DurationMinutes.HasValue && req.DurationMinutes.Value > 0
                ? DateTime.UtcNow.AddMinutes(Math.Clamp(req.DurationMinutes.Value, 1, 525600))
                : null;
            user.Ban(req.Reason, untilUtc);
            await _sessions.RevokeSessionAsync(userId, null, ct);
            var durText = untilUtc.HasValue ? $"Thời hạn: {req.DurationMinutes} phút" : "Vĩnh viễn";
            await RecordAuditAsync("BAN_PLAYER", user.Username, $"Khóa tài khoản ({durText}) | Lý do: {user.BanReason}", ct);
        }
        else
        {
            user.Unban();
            await RecordAuditAsync("UNBAN_PLAYER", user.Username, "Mở khóa tài khoản (Unban)", ct);
        }
        await _db.SaveChangesAsync(ct);
        return Ok(new { userId, username = user.Username, isBanned = user.IsBanned, banReason = user.BanReason, banUntilUtc = user.BanUntilUtc });
    }

    /// <summary>Tạo mới trực tiếp 1 tài khoản Admin kèm quyền quản trị & tùy chọn Full chỉ số (SP.Admin / SuperAdmin).</summary>
    [HttpPost("api/admin/admins"), Authorize]
    public async Task<IActionResult> CreateAdminAccount([FromBody] AdminCreateAdminDto req, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var uname = (req?.Username ?? "").Trim();
        var pwd = req?.Password ?? "";
        var desiredRole = string.IsNullOrWhiteSpace(req?.AdminRole)
            ? (actorRole == AdminRbac.SpAdmin ? AdminRbac.SuperAdmin : AdminRbac.Moderator)
            : req.AdminRole.Trim();

        var (okAssign, assignErr) = AdminRbac.CanAssignRole(CurrentUsername, actorRole, uname, AdminRbac.None, desiredRole);
        if (!okAssign)
            throw new DomainException(assignErr ?? "Không có quyền tạo tài khoản với vai trò này!", "RBAC_ASSIGN_FORBIDDEN", 403);

        if (uname.Length < 3 || uname.Length > 20 || !uname.All(c => char.IsLetterOrDigit(c) || c == '_'))
            throw new DomainException("Tên tài khoản phải dài 3–20 ký tự (chữ, số hoặc _).", "INVALID_USERNAME", 400);
        if (pwd.Length < 6)
            throw new DomainException("Mật khẩu tài khoản Admin tối thiểu 6 ký tự.", "WEAK_PASSWORD", 400);

        var exists = await _db.Users.AnyAsync(u => u.Username.ToLower() == uname.ToLower(), ct);
        if (exists)
            throw new DomainException($"Tài khoản '{uname}' đã tồn tại! Bạn có thể bấm nút ✏️ Sửa để cấp quyền Admin cho tài khoản đó.", "USERNAME_EXISTS", 409);

        var user = WordFarm.Domain.Entities.User.Create(uname, _hasher.Hash(pwd));
        var displayName = string.IsNullOrWhiteSpace(req?.DisplayName) ? $"{uname} ({desiredRole})" : req.DisplayName.Trim();
        var hero = HeroProfile.CreateDefault(user.Id, displayName);
        if (req?.FullStats != false)
        {
            hero.AddGold(99679);
            hero.AddExp(950);
            for (int st = 1; st < 25; st++) hero.UnlockNextStage(st);
            hero.SetUnlockedRolesJson(JsonSerializer.Serialize(Enum.GetNames<HeroRole>()));
            hero.SetLoadoutJson("[\"pumpkin\",\"watermelon\",\"potato\"]");
            hero.SetActiveBagJson("[\"angel_wings_elixir\",\"crimson_fire_bomb\",\"piercing_arrow\",\"frost_freeze_vial\",\"blood_rage_flask\",\"master_quill_ink\"]");
        }

        await _db.Users.AddAsync(user, ct);
        await _db.SaveChangesAsync(ct);

        await _db.HeroProfiles.AddAsync(hero, ct);
        await _db.FarmPlots.AddRangeAsync(Enumerable.Range(0, 16).Select(i => FarmPlot.CreateEmpty(user.Id, i)), ct);
        foreach (var cropKey in WordFarm.Domain.ValueObjects.GameCatalogs.Crops.Keys)
            await _db.CropInventories.AddAsync(CropInventory.Create(user.Id, cropKey, seeds: req?.FullStats != false ? 20 : 4, produce: req?.FullStats != false ? 20 : 2), ct);
        if (req?.FullStats != false)
        {
            foreach (var itemCode in WordFarm.Domain.ValueObjects.GameCatalogs.CombatItems.Keys)
                await _db.BackpackItems.AddAsync(BackpackItem.Create(user.Id, itemCode, 10), ct);
        }

        var roleMap = await GetAdminRoleMapAsync(ct);
        roleMap[uname] = desiredRole;
        await SaveAdminRoleMapAsync(roleMap, ct);
        await RecordAuditAsync("CREATE_ADMIN", uname, $"Tạo tài khoản {desiredRole} mới (FullStats={req?.FullStats != false})", ct);
        await _db.SaveChangesAsync(ct);

        return Created("/api/admin/players", new { created = true, userId = user.Id, username = user.Username, isAdmin = true, adminRole = desiredRole });
    }

    /// <summary>Đá phiên đăng nhập hiện tại của người chơi ra khỏi Server ngay lập tức.</summary>
    [HttpPost("api/admin/players/{userId:guid}/kick"), Authorize]
    public async Task<IActionResult> KickPlayer(Guid userId, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin", "Moderator");
        var u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct);
        if (u != null)
        {
            var roleMap = await GetAdminRoleMapAsync(ct);
            var targetRole = roleMap.TryGetValue(u.Username, out var tr) ? tr : AdminRbac.None;
            if (!AdminRbac.CanModifyTarget(CurrentUsername, actorRole, u.Username, targetRole))
                throw new DomainException("Không thể kick tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "CANNOT_KICK_ADMIN", 403);
        }
        await _sessions.RevokeSessionAsync(userId, null, ct);
        await RecordAuditAsync("KICK_PLAYER", u?.Username ?? userId.ToString(), "Đá phiên đăng nhập đang online ra khỏi Server", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { kicked = true, userId });
    }

    /// <summary>Xóa vĩnh viễn một tài khoản người chơi (SP.Admin / SuperAdmin).</summary>
    [HttpDelete("api/admin/players/{userId:guid}"), Authorize]
    public async Task<IActionResult> DeletePlayer(Guid userId, CancellationToken ct)
    {
        var actorRole = await EnsureAdminRoleAsync(ct, "SP.Admin", "SuperAdmin");
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy tài khoản.", "PLAYER_NOT_FOUND", 404);
        var roleMap = await GetAdminRoleMapAsync(ct);
        var targetRole = roleMap.TryGetValue(user.Username, out var tr) ? tr : AdminRbac.None;
        if (!AdminRbac.CanModifyTarget(CurrentUsername, actorRole, user.Username, targetRole))
            throw new DomainException("Không thể xóa tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "CANNOT_DELETE_ADMIN", 403);

        await _sessions.RevokeSessionAsync(userId, null, ct);
        _db.Users.Remove(user);
        await RecordAuditAsync("DELETE_PLAYER", user.Username, "Xóa vĩnh viễn tài khoản người chơi", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { deleted = true, userId, username = user.Username });
    }

    /// <summary>Reset toàn bộ dữ liệu chơi game của tất cả người chơi về tân thủ, GIỮ LẠI toàn bộ tài khoản & mật khẩu (Chỉ SuperAdmin).</summary>
    [HttpPost("api/admin/players/reset-all-data"), Authorize]
    public async Task<IActionResult> ResetAllPlayersData([FromBody] AdminResetAllPlayersDto? req, CancellationToken ct)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin");
        if (!string.Equals((req?.ConfirmText ?? "").Trim(), "RESET_ALL_PLAYERS", StringComparison.Ordinal))
            throw new DomainException("Cần nhập chính xác cụm từ xác nhận 'RESET_ALL_PLAYERS' để thực hiện reset!", "INVALID_CONFIRMATION", 400);

        var includeAdmins = req?.IncludeAdmins ?? true;
        var allUsers = await _db.Users.AsNoTracking().ToListAsync(ct);
        var targetUsers = includeAdmins
            ? allUsers
            : allUsers.Where(u => !GameCatalogs.IsLiveAdmin(u.Username)).ToList();
        var targetIds = targetUsers.Select(u => u.Id).ToList();

        if (targetIds.Count == 0)
            return Ok(new { reset = true, resetCount = 0, message = "Không có tài khoản nào cần reset." });

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        try
        {
            // 1. Xóa sạch Cloud Save (để mọi người chơi cũ & mới đều vào Nhà Chính, nhận nội thất + hỏi đặt Tên In-Game!)
            await _db.PlayerCloudStates.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            // 2. Xóa kho hạt giống/nông sản, balo vật phẩm, tiến trình từ vựng, quái đã gặp, lịch sử trận, giftcode đã dùng & ô đất cũ
            await _db.CropInventories.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.BackpackItems.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.UserVocabProgress.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.SeenMonsters.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.BattleSessions.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.GiftCodeRedemptions.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);
            await _db.FarmPlots.Where(x => targetIds.Contains(x.UserId)).ExecuteDeleteAsync(ct);

            if (includeAdmins)
            {
                await _db.GiftCodes.ExecuteUpdateAsync(s => s.SetProperty(g => g.UsedCount, 0), ct);
            }

            // 3. Reset HeroProfile về trạng thái tân thủ + tạo lại 16 ô đất trống & gói hạt giống khởi đầu cho từng tài khoản
            var existingHeroes = await _db.HeroProfiles
                .Where(h => targetIds.Contains(h.UserId))
                .ToDictionaryAsync(h => h.UserId, ct);

            var newPlots = new List<FarmPlot>(targetUsers.Count * 16);
            var newCrops = new List<CropInventory>(targetUsers.Count * 4);

            foreach (var u in targetUsers)
            {
                if (existingHeroes.TryGetValue(u.Id, out var hero))
                {
                    hero.ResetToStarter(u.Username);
                }
                else
                {
                    await _db.HeroProfiles.AddAsync(HeroProfile.CreateDefault(u.Id, u.Username), ct);
                }

                for (int i = 0; i < 16; i++)
                    newPlots.Add(FarmPlot.CreateEmpty(u.Id, i));

                var c1 = CropInventory.Create(u.Id, "carrot"); c1.AddSeeds(15); c1.AddProduce(2);
                var c2 = CropInventory.Create(u.Id, "corn");   c2.AddSeeds(10);
                var c3 = CropInventory.Create(u.Id, "tomato"); c3.AddSeeds(8);  c3.AddProduce(2);
                var c4 = CropInventory.Create(u.Id, "potato"); c4.AddSeeds(7);  c4.AddProduce(1);
                newCrops.Add(c1); newCrops.Add(c2); newCrops.Add(c3); newCrops.Add(c4);
            }

            await _db.FarmPlots.AddRangeAsync(newPlots, ct);
            await _db.CropInventories.AddRangeAsync(newCrops, ct);

            // 4. Thu hồi phiên đăng nhập của các người chơi khác để tránh tab cũ tự ghi đè lại cloud-state cũ!
            var currentUid = CurrentUserId;
            var otherIds = targetIds.Where(id => id != currentUid).ToList();
            if (otherIds.Count > 0)
            {
                await _db.ActiveSessions.Where(s => otherIds.Contains(s.UserId)).ExecuteDeleteAsync(ct);
                await _db.RefreshTokens.Where(t => otherIds.Contains(t.UserId)).ExecuteDeleteAsync(ct);
            }

            await RecordAuditAsync(
                "RESET_ALL_PLAYER_DATA",
                "ALL_PLAYERS",
                $"Reset toàn bộ dữ liệu game của {targetUsers.Count} tài khoản (giữ nguyên tài khoản, email, mật khẩu, quyền Admin & bạn bè; includeAdmins={includeAdmins})",
                ct);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }

        return Ok(new
        {
            reset = true,
            resetCount = targetUsers.Count,
            includeAdmins,
            message = $"Đã reset dữ liệu game của {targetUsers.Count} tài khoản về trạng thái tân thủ! Toàn bộ tài khoản, mật khẩu và quyền Admin đều được giữ nguyên."
        });
    }

    /// <summary>Lấy danh sách Nhật ký thao tác của Admin có Phân trang & Tìm kiếm phía Backend.</summary>
    [HttpGet("api/admin/logs/admin"), Authorize]
    public async Task<IActionResult> GetAdminAuditLogs(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] string? q = null,
        CancellationToken ct = default)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin", "Moderator");
        var query = _db.AdminAuditLogs.AsNoTracking().AsQueryable();
        var search = (q ?? "").Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(search))
        {
            query = query.Where(x =>
                x.AdminUsername.ToLower().Contains(search)
                || x.Action.ToLower().Contains(search)
                || x.Target.ToLower().Contains(search)
                || x.Summary.ToLower().Contains(search));
        }
        var totalItems = await query.CountAsync(ct);
        var size = Math.Clamp(pageSize, 5, 100);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalItems / (double)size));
        var safePage = Math.Clamp(page, 1, totalPages);
        var items = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Skip((safePage - 1) * size)
            .Take(size)
            .ToListAsync(ct);
        return Ok(new { items, totalItems, page = safePage, pageSize = size, totalPages });
    }

    /// <summary>Lấy Log Server trực tiếp (HTTP requests, cảnh báo, lỗi từ .NET Runtime).</summary>
    [HttpGet("api/admin/logs/server"), Authorize]
    public async Task<IActionResult> GetServerLogs([FromQuery] string? level = "ALL", [FromQuery] int limit = 200, CancellationToken ct = default)
    {
        await EnsureAdminAsync(ct);
        return Ok(_serverLogs.GetLatest(level, limit));
    }

    // ========================================================================
    // NHÓM 1: QUẢN LÝ KHO TỪ VỰNG (VOCAB CRUD) & PUBLIC SYNC
    // ========================================================================

    /// <summary>Endpoint công khai cho Game đồng bộ toàn bộ kho từ vựng mới nhất từ PostgreSQL.</summary>
    [HttpGet("api/vocab/all"), AllowAnonymous]
    public async Task<IActionResult> GetAllVocabsPublic(CancellationToken ct)
    {
        var list = await _db.VocabularyWords
            .AsNoTracking()
            .OrderBy(v => v.Id)
            .Select(v => new
            {
                id = v.Id,
                word = v.Word,
                meaning = v.MeaningVi,
                meaningVi = v.MeaningVi,
                category = v.Category,
                clue = v.ClueVi,
                clueVi = v.ClueVi
            })
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Admin lấy kho từ vựng có Tìm kiếm, Lọc chủ đề & Phân trang phía Backend.</summary>
    [HttpGet("api/admin/vocabs"), Authorize]
    public async Task<IActionResult> GetAdminVocabs(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] string? q = null,
        [FromQuery] string? category = "ALL",
        CancellationToken ct = default)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin", "Editor", "Moderator");
        var words = await _db.VocabularyWords.AsNoTracking().OrderBy(v => v.Id).ToListAsync(ct);
        var categories = words.Select(w => w.Category).Where(c => !string.IsNullOrWhiteSpace(c)).Distinct().OrderBy(c => c).ToList();
        var prog = await _db.UserVocabProgress.AsNoTracking().ToListAsync(ct);
        var stats = prog
            .GroupBy(p => p.VocabId)
            .ToDictionary(
                g => g.Key,
                g => new
                {
                    mastered = g.Count(x => x.Mastery == VocabMastery.Mastered),
                    needReview = g.Count(x => x.Mastery == VocabMastery.NeedReview)
                });

        IEnumerable<VocabularyWord> filtered = words;
        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("ALL", StringComparison.OrdinalIgnoreCase))
            filtered = filtered.Where(w => string.Equals(w.Category, category.Trim(), StringComparison.OrdinalIgnoreCase));
        var search = (q ?? "").Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(search))
            filtered = filtered.Where(w =>
                w.Word.ToLowerInvariant().Contains(search)
                || w.MeaningVi.ToLowerInvariant().Contains(search)
                || w.ClueVi.ToLowerInvariant().Contains(search));

        var list = filtered.ToList();
        var size = Math.Clamp(pageSize, 5, 100);
        var totalPages = Math.Max(1, (int)Math.Ceiling(list.Count / (double)size));
        var safePage = Math.Clamp(page, 1, totalPages);
        var items = list.Skip((safePage - 1) * size).Take(size).Select(w =>
        {
            stats.TryGetValue(w.Id, out var st);
            return new
            {
                id = w.Id,
                word = w.Word,
                meaningVi = w.MeaningVi,
                category = w.Category,
                clueVi = w.ClueVi,
                masteredCount = st?.mastered ?? 0,
                needReviewCount = st?.needReview ?? 0
            };
        }).ToList();

        return Ok(new { items, totalItems = list.Count, page = safePage, pageSize = size, totalPages, categories });
    }

    /// <summary>Admin thêm từ vựng tiếng Anh mới vào PostgreSQL.</summary>
    [HttpPost("api/admin/vocabs"), Authorize]
    public async Task<IActionResult> CreateVocab([FromBody] AdminVocabDto req, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var word = (req?.Word ?? "").Trim().ToUpperInvariant();
        var meaning = (req?.MeaningVi ?? "").Trim();
        var category = string.IsNullOrWhiteSpace(req?.Category) ? "Nông sản" : req.Category.Trim();
        var clue = (req?.ClueVi ?? "").Trim();

        if (word.Length < 2 || word.Length > 24 || !word.All(c => char.IsLetter(c) || c == ' ' || c == '-'))
            throw new DomainException("Từ tiếng Anh phải dài 2–24 ký tự (chỉ gồm chữ cái A–Z).", "INVALID_WORD", 400);
        if (string.IsNullOrWhiteSpace(meaning))
            throw new DomainException("Vui lòng nhập nghĩa tiếng Việt.", "INVALID_MEANING", 400);
        if (string.IsNullOrWhiteSpace(clue))
            clue = $"Từ tiếng Anh có nghĩa là \"{meaning}\"";

        var exists = await _db.VocabularyWords.AnyAsync(v => v.Word.ToUpper() == word, ct);
        if (exists)
            throw new DomainException($"Từ '{word}' đã có trong kho từ vựng!", "WORD_EXISTS", 409);

        var maxId = await _db.VocabularyWords.AnyAsync(ct) ? await _db.VocabularyWords.MaxAsync(v => v.Id, ct) : 0;
        var entity = VocabularyWord.Create(maxId + 1, word, meaning, category, clue);
        await _db.VocabularyWords.AddAsync(entity, ct);

        await RecordAuditAsync("CREATE_VOCAB", word, $"Thêm từ mới #{entity.Id}: {word} = \"{meaning}\" | Loại: {category} | Gợi ý: \"{clue}\"", ct);
        await _db.SaveChangesAsync(ct);

        return Created($"/api/admin/vocabs/{entity.Id}", new
        {
            id = entity.Id,
            word = entity.Word,
            meaningVi = entity.MeaningVi,
            category = entity.Category,
            clueVi = entity.ClueVi,
            masteredCount = 0,
            needReviewCount = 0
        });
    }

    /// <summary>Admin sửa từ vựng (ghi log chi tiết từng trường cũ → mới).</summary>
    [HttpPut("api/admin/vocabs/{id:int}"), Authorize]
    public async Task<IActionResult> UpdateVocab(int id, [FromBody] AdminVocabDto req, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var entity = await _db.VocabularyWords.FirstOrDefaultAsync(v => v.Id == id, ct)
            ?? throw new DomainException($"Không tìm thấy từ vựng #{id}.", "VOCAB_NOT_FOUND", 404);

        var nextWord = (req?.Word ?? entity.Word).Trim().ToUpperInvariant();
        var nextMeaning = (req?.MeaningVi ?? entity.MeaningVi).Trim();
        var nextCat = (req?.Category ?? entity.Category).Trim();
        var nextClue = (req?.ClueVi ?? entity.ClueVi).Trim();

        if (nextWord.Length < 2 || nextWord.Length > 24 || !nextWord.All(c => char.IsLetter(c) || c == ' ' || c == '-'))
            throw new DomainException("Từ tiếng Anh phải dài 2–24 ký tự (chỉ gồm chữ cái A–Z).", "INVALID_WORD", 400);

        if (!string.Equals(nextWord, entity.Word, StringComparison.OrdinalIgnoreCase))
        {
            var dup = await _db.VocabularyWords.AnyAsync(v => v.Id != id && v.Word.ToUpper() == nextWord, ct);
            if (dup) throw new DomainException($"Từ '{nextWord}' đã tồn tại!", "WORD_EXISTS", 409);
        }

        var diffs = new List<string>();
        if (entity.Word != nextWord) diffs.Add($"Word: {entity.Word} → {nextWord}");
        if (entity.MeaningVi != nextMeaning) diffs.Add($"Nghĩa: \"{entity.MeaningVi}\" → \"{nextMeaning}\"");
        if (entity.Category != nextCat) diffs.Add($"Loại: {entity.Category} → {nextCat}");
        if (entity.ClueVi != nextClue) diffs.Add($"Gợi ý: \"{entity.ClueVi}\" → \"{nextClue}\"");

        entity.Update(nextWord, nextMeaning, nextCat, nextClue);
        var summary = diffs.Count > 0 ? string.Join(" | ", diffs) : "Không có trường nào thay đổi";
        await RecordAuditAsync("UPDATE_VOCAB", $"#{id} {entity.Word}", summary, ct);
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            id = entity.Id,
            word = entity.Word,
            meaningVi = entity.MeaningVi,
            category = entity.Category,
            clueVi = entity.ClueVi
        });
    }

    /// <summary>Admin xóa một từ vựng khỏi kho.</summary>
    [HttpDelete("api/admin/vocabs/{id:int}"), Authorize]
    public async Task<IActionResult> DeleteVocab(int id, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var entity = await _db.VocabularyWords.FirstOrDefaultAsync(v => v.Id == id, ct)
            ?? throw new DomainException($"Không tìm thấy từ vựng #{id}.", "VOCAB_NOT_FOUND", 404);

        var oldWord = entity.Word;
        var oldMeaning = entity.MeaningVi;
        var related = await _db.UserVocabProgress.Where(p => p.VocabId == id).ToListAsync(ct);
        if (related.Count > 0) _db.UserVocabProgress.RemoveRange(related);
        _db.VocabularyWords.Remove(entity);

        await RecordAuditAsync("DELETE_VOCAB", $"#{id} {oldWord}", $"Xóa từ vựng {oldWord} (\"{oldMeaning}\") khỏi kho", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { deleted = true, id, word = oldWord });
    }

    // ========================================================================
    // NHÓM 2: THỐNG KÊ HỌC TẬP TOÀN SERVER (VOCAB ANALYTICS)
    // ========================================================================

    /// <summary>Thống kê hiệu quả học tiếng Anh toàn server: tỷ lệ thuộc, Top 10 từ hay sai, bảng xếp hạng học tập.</summary>
    [HttpGet("api/admin/analytics/vocab"), Authorize]
    public async Task<IActionResult> GetVocabAnalytics(CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var words = await _db.VocabularyWords.AsNoTracking().ToListAsync(ct);
        var wordMap = words.ToDictionary(w => w.Id);
        var progresses = await _db.UserVocabProgress.AsNoTracking().ToListAsync(ct);
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id, u => u.Username, ct);

        var masteredTotal = progresses.Count(p => p.Mastery == VocabMastery.Mastered);
        var needReviewTotal = progresses.Count(p => p.Mastery == VocabMastery.NeedReview);
        var totalAttempts = masteredTotal + needReviewTotal;
        var masteryRatePct = totalAttempts > 0 ? Math.Round(masteredTotal * 100.0 / totalAttempts, 1) : 0.0;

        var topHardWords = progresses
            .Where(p => p.Mastery == VocabMastery.NeedReview && wordMap.ContainsKey(p.VocabId))
            .GroupBy(p => p.VocabId)
            .Select(g =>
            {
                var w = wordMap[g.Key];
                var mCount = progresses.Count(p => p.VocabId == g.Key && p.Mastery == VocabMastery.Mastered);
                return new
                {
                    vocabId = w.Id,
                    word = w.Word,
                    meaningVi = w.MeaningVi,
                    category = w.Category,
                    needReviewCount = g.Count(),
                    masteredCount = mCount
                };
            })
            .OrderByDescending(x => x.needReviewCount)
            .ThenBy(x => x.masteredCount)
            .Take(10)
            .ToList();

        var playerProgress = users.Select(kv =>
        {
            var uProg = progresses.Where(p => p.UserId == kv.Key).ToList();
            var m = uProg.Count(p => p.Mastery == VocabMastery.Mastered);
            var r = uProg.Count(p => p.Mastery == VocabMastery.NeedReview);
            var pct = words.Count > 0 ? Math.Round(m * 100.0 / words.Count, 1) : 0.0;
            return new
            {
                userId = kv.Key,
                username = kv.Value,
                masteredCount = m,
                needReviewCount = r,
                masteryPct = pct
            };
        })
        .OrderByDescending(x => x.masteredCount)
        .ThenBy(x => x.needReviewCount)
        .ToList();

        return Ok(new
        {
            totalWords = words.Count,
            totalAttempts,
            masteredTotal,
            needReviewTotal,
            masteryRatePct,
            topHardWords,
            playerProgress
        });
    }

    // ========================================================================
    // NHÓM 3: HỆ THỐNG GIFTCODE (ADMIN CRUD + PLAYER REDEEM)
    // ========================================================================

    /// <summary>Admin lấy danh sách toàn bộ mã Giftcode.</summary>
    [HttpGet("api/admin/giftcodes"), Authorize]
    public async Task<IActionResult> ListGiftCodes(CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var list = await _db.GiftCodes
            .AsNoTracking()
            .OrderByDescending(g => g.CreatedAtUtc)
            .ToListAsync(ct);
        return Ok(list);
    }

    /// <summary>Admin tạo mã Giftcode mới (Vàng + tùy chọn Vật phẩm chiến đấu).</summary>
    [HttpPost("api/admin/giftcodes"), Authorize]
    public async Task<IActionResult> CreateGiftCode([FromBody] AdminCreateGiftCodeDto req, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var code = (req?.Code ?? "").Trim().ToUpperInvariant();
        if (code.Length < 3 || code.Length > 24 || !code.All(c => char.IsLetterOrDigit(c) || c == '_' || c == '-'))
            throw new DomainException("Mã Giftcode phải dài 3–24 ký tự (chữ cái, số, _ hoặc -).", "INVALID_CODE", 400);

        var exists = await _db.GiftCodes.AnyAsync(g => g.Code == code, ct);
        if (exists)
            throw new DomainException($"Mã Giftcode '{code}' đã tồn tại!", "CODE_EXISTS", 409);

        var gold = Math.Clamp(req?.GoldReward ?? 0, 0, 500000);
        var itemCode = string.IsNullOrWhiteSpace(req?.ItemCode) ? null : req.ItemCode.Trim();
        var itemQty = itemCode != null ? Math.Clamp(req?.ItemQty ?? 1, 1, 99) : 0;
        var maxUses = Math.Clamp(req?.MaxUses ?? 100, 1, 100000);
        var note = (req?.Note ?? "").Trim();

        if (gold <= 0 && itemCode == null)
            throw new DomainException("Giftcode phải thưởng ít nhất Vàng (>0) hoặc 1 Vật phẩm!", "EMPTY_REWARD", 400);

        var gc = GiftCode.Create(code, gold, itemCode, itemQty, maxUses, req?.ExpiresAtUtc, note, CurrentUsername);
        await _db.GiftCodes.AddAsync(gc, ct);

        var detail = $"Vàng: +{gold}G"
            + (itemCode != null ? $" | Vật phẩm: {itemCode} x{itemQty}" : "")
            + $" | Tối đa: {maxUses} lượt"
            + (!string.IsNullOrWhiteSpace(note) ? $" | Ghi chú: {note}" : "");
        await RecordAuditAsync("CREATE_GIFTCODE", code, detail, ct);
        await _db.SaveChangesAsync(ct);

        return Created($"/api/admin/giftcodes/{code}", gc);
    }

    /// <summary>Admin Bật/Tắt trạng thái hoạt động của mã Giftcode.</summary>
    [HttpPut("api/admin/giftcodes/{code}/toggle"), Authorize]
    public async Task<IActionResult> ToggleGiftCode(string code, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var clean = (code ?? "").Trim().ToUpperInvariant();
        var gc = await _db.GiftCodes.FirstOrDefaultAsync(g => g.Code == clean, ct)
            ?? throw new DomainException($"Không tìm thấy Giftcode '{clean}'.", "CODE_NOT_FOUND", 404);

        var oldState = gc.IsActive;
        gc.SetActive(!oldState);
        await RecordAuditAsync("TOGGLE_GIFTCODE", clean, $"Trạng thái: {(oldState ? "Đang mở" : "Đã khóa")} → {(gc.IsActive ? "Đang mở" : "Đã khóa")}", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { code = gc.Code, isActive = gc.IsActive });
    }

    /// <summary>Admin xóa vĩnh viễn mã Giftcode.</summary>
    [HttpDelete("api/admin/giftcodes/{code}"), Authorize]
    public async Task<IActionResult> DeleteGiftCode(string code, CancellationToken ct)
    {
        await EnsureAdminAsync(ct);
        var clean = (code ?? "").Trim().ToUpperInvariant();
        var gc = await _db.GiftCodes.FirstOrDefaultAsync(g => g.Code == clean, ct)
            ?? throw new DomainException($"Không tìm thấy Giftcode '{clean}'.", "CODE_NOT_FOUND", 404);

        var redemptions = await _db.GiftCodeRedemptions.Where(r => r.Code == clean).ToListAsync(ct);
        if (redemptions.Count > 0) _db.GiftCodeRedemptions.RemoveRange(redemptions);
        _db.GiftCodes.Remove(gc);

        await RecordAuditAsync("DELETE_GIFTCODE", clean, $"Xóa Giftcode {clean} (đã dùng {gc.UsedCount}/{gc.MaxUses} lượt)", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { deleted = true, code = clean });
    }

    /// <summary>Người chơi nhập mã Giftcode trong game (mỗi tài khoản chỉ được nhận 1 lần/mã).</summary>
    [HttpPost("api/giftcode/redeem"), Authorize]
    public async Task<IActionResult> RedeemGiftCode([FromBody] RedeemGiftCodeDto req, CancellationToken ct)
    {
        var clean = (req?.Code ?? "").Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(clean))
            throw new DomainException("Vui lòng nhập mã Giftcode!", "EMPTY_CODE", 400);

        var gc = await _db.GiftCodes.FirstOrDefaultAsync(g => g.Code == clean, ct)
            ?? throw new DomainException($"Mã Giftcode '{clean}' không tồn tại!", "CODE_NOT_FOUND", 404);

        if (!gc.IsActive)
            throw new DomainException($"Mã Giftcode '{clean}' đã bị tạm khóa!", "CODE_INACTIVE", 400);
        if (gc.ExpiresAtUtc.HasValue && gc.ExpiresAtUtc.Value <= DateTime.UtcNow)
            throw new DomainException($"Mã Giftcode '{clean}' đã hết hạn sử dụng!", "CODE_EXPIRED", 400);
        if (gc.UsedCount >= gc.MaxUses)
            throw new DomainException($"Mã Giftcode '{clean}' đã hết lượt nhập ({gc.UsedCount}/{gc.MaxUses})!", "CODE_EXHAUSTED", 400);

        var already = await _db.GiftCodeRedemptions.AnyAsync(r => r.UserId == CurrentUserId && r.Code == clean, ct);
        if (already)
            throw new DomainException($"Bạn đã nhận thưởng mã Giftcode '{clean}' trước đó rồi!", "CODE_ALREADY_REDEEMED", 409);

        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == CurrentUserId, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "HERO_NOT_FOUND", 404);

        if (gc.GoldReward > 0) hero.AddGold(gc.GoldReward);

        if (!string.IsNullOrWhiteSpace(gc.ItemCode) && gc.ItemQty > 0 && GameCatalogs.CombatItems.ContainsKey(gc.ItemCode))
        {
            var bp = await _db.BackpackItems.FirstOrDefaultAsync(b => b.UserId == CurrentUserId && b.ItemCode == gc.ItemCode, ct);
            if (bp == null)
            {
                await _db.BackpackItems.AddAsync(BackpackItem.Create(CurrentUserId, gc.ItemCode, gc.ItemQty), ct);
            }
            else
            {
                bp.Add(gc.ItemQty);
            }
        }

        gc.IncrementUsed();
        await _db.GiftCodeRedemptions.AddAsync(GiftCodeRedemption.Create(CurrentUserId, clean), ct);
        _serverLogs.Add("INFO", "GIFTCODE", $"[{CurrentUsername}] Đổi mã {clean}: +{gc.GoldReward}G" + (gc.ItemCode != null ? $" + {gc.ItemCode} x{gc.ItemQty}" : ""));
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            redeemed = true,
            code = gc.Code,
            goldReward = gc.GoldReward,
            itemCode = gc.ItemCode,
            itemQty = gc.ItemQty,
            newGold = hero.Gold,
            note = gc.Note
        });
    }

    // ========================================================================
    // NHÓM 4: BÁO LỖI & GÓP Ý NGƯỜI CHƠI (REPORTS / FEEDBACK)
    // ========================================================================

    /// <summary>Người chơi gửi báo lỗi / tố cáo / góp ý từ trong game lên Admin Dashboard.</summary>
    [HttpPost("api/reports"), Authorize]
    public async Task<IActionResult> SubmitPlayerReport([FromBody] CreatePlayerReportDto req, CancellationToken ct)
    {
        var title = (req?.Title ?? "").Trim();
        var desc = (req?.Description ?? "").Trim();
        if (title.Length < 3)
            throw new DomainException("Tiêu đề báo cáo cần tối thiểu 3 ký tự.", "INVALID_TITLE", 400);
        if (desc.Length < 5)
            throw new DomainException("Nội dung chi tiết cần tối thiểu 5 ký tự.", "INVALID_DESC", 400);

        var cat = (req?.Category ?? "BUG").Trim().ToUpperInvariant();
        if (cat is not ("BUG" or "REPORT_PLAYER" or "SUGGESTION" or "OTHER")) cat = "BUG";

        var report = PlayerReport.Create(CurrentUserId, CurrentUsername, cat, title, desc);
        await _db.PlayerReports.AddAsync(report, ct);
        _serverLogs.Add("INFO", "REPORT", $"[{CurrentUsername}] Gửi báo cáo ({cat}): {title}");
        await _db.SaveChangesAsync(ct);

        return Created($"/api/admin/reports/{report.Id}", new { submitted = true, id = report.Id });
    }

    /// <summary>Admin xem danh sách Báo lỗi / Góp ý (Phân trang + Lọc trạng thái + Tìm kiếm phía Backend).</summary>
    [HttpGet("api/admin/reports"), Authorize]
    public async Task<IActionResult> ListReports(
        [FromQuery] string? status = "ALL",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        [FromQuery] string? q = null,
        CancellationToken ct = default)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin", "Moderator", "Editor");
        var query = _db.PlayerReports.AsNoTracking().AsQueryable();
        var st = (status ?? "ALL").Trim();
        if (!st.Equals("ALL", StringComparison.OrdinalIgnoreCase))
            query = query.Where(r => r.Status == st);

        var search = (q ?? "").Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(search))
        {
            query = query.Where(r =>
                r.Username.ToLower().Contains(search)
                || r.Title.ToLower().Contains(search)
                || r.Description.ToLower().Contains(search)
                || r.Category.ToLower().Contains(search));
        }

        var totalItems = await query.CountAsync(ct);
        var size = Math.Clamp(pageSize, 5, 100);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalItems / (double)size));
        var safePage = Math.Clamp(page, 1, totalPages);
        var items = await query
            .OrderByDescending(r => r.CreatedAtUtc)
            .Skip((safePage - 1) * size)
            .Take(size)
            .ToListAsync(ct);

        return Ok(new { items, totalItems, page = safePage, pageSize = size, totalPages });
    }

    /// <summary>Admin cập nhật trạng thái xử lý báo cáo (Open / InProgress / Resolved) & ghi chú.</summary>
    [HttpPut("api/admin/reports/{id:guid}"), Authorize]
    public async Task<IActionResult> UpdateReportStatus(Guid id, [FromBody] AdminUpdateReportDto req, CancellationToken ct)
    {
        await EnsureAdminRoleAsync(ct, "SuperAdmin", "Moderator", "Editor");
        var report = await _db.PlayerReports.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new DomainException("Không tìm thấy báo cáo này.", "REPORT_NOT_FOUND", 404);

        var oldStatus = report.Status;
        var nextStatus = (req?.Status ?? report.Status).Trim();
        if (nextStatus is not ("Open" or "InProgress" or "Resolved"))
            throw new DomainException("Trạng thái không hợp lệ (Open / InProgress / Resolved).", "INVALID_STATUS", 400);

        report.UpdateStatus(nextStatus, req?.AdminNote, CurrentUsername);
        await RecordAuditAsync("UPDATE_REPORT", $"{report.Username}: {report.Title}",
            $"Trạng thái: {oldStatus} → {report.Status}" + (!string.IsNullOrWhiteSpace(report.AdminNote) ? $" | Ghi chú: {report.AdminNote}" : ""), ct);
        await _db.SaveChangesAsync(ct);
        return Ok(report);
    }
}

// ============================================================================
// AdminRbacService.cs — Phân Quyền 4 Cấp Dùng Chung (SP.Admin / SuperAdmin / Moderator / Editor)
// Quy tắc bất biến:
// - Chỉ tài khoản gốc 'thaihiep' (Founder) mới được cấp hoặc thu hồi role 'SP.Admin'.
// - Không ai được sửa/khóa/hạ quyền tài khoản có cấp >= mình (trừ thaihiep với SP.Admin).
// ============================================================================
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.ValueObjects;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Services;

public static class AdminRbac
{
    public const string FounderUsername = "thaihiep";
    public const string SpAdmin = "SP.Admin";
    public const string SuperAdmin = "SuperAdmin";
    public const string Moderator = "Moderator";
    public const string Editor = "Editor";
    public const string None = "None";

    public static bool IsFounder(string? username)
        => string.Equals((username ?? "").Trim(), FounderUsername, StringComparison.OrdinalIgnoreCase);

    public static bool IsValidAdminRole(string? role)
        => role is SpAdmin or SuperAdmin or Moderator or Editor;

    public static int GetRank(string? role) => role switch
    {
        SpAdmin => 4,
        SuperAdmin => 3,
        Moderator => 2,
        Editor => 1,
        _ => 0
    };

    public static bool CanUseSandbox(string? role)
        => role is SpAdmin or SuperAdmin;

    public static bool CanModifyTarget(string? actorUsername, string? actorRole, string? targetUsername, string? targetRole)
    {
        if (IsFounder(targetUsername)) return false; // Không ai được khóa/xóa/hạ quyền Founder
        if (IsFounder(actorUsername)) return true;
        return GetRank(actorRole) > GetRank(targetRole);
    }

    public static (bool Ok, string? Error) CanAssignRole(
        string? actorUsername,
        string? actorRole,
        string? targetUsername,
        string? currentTargetRole,
        string desiredRole)
    {
        if (IsFounder(targetUsername))
            return (false, "Không thể thay đổi vai trò của tài khoản sáng lập (thaihiep)!");

        var cleanDesired = IsValidAdminRole(desiredRole) ? desiredRole : None;
        var cur = IsValidAdminRole(currentTargetRole) ? currentTargetRole! : None;

        // Quy tắc độc quyền: CHỈ thaihiep được cấp hoặc thu hồi SP.Admin!
        if (cleanDesired == SpAdmin || cur == SpAdmin)
        {
            if (!IsFounder(actorUsername))
                return (false, "Chỉ tài khoản sáng lập (thaihiep) mới có quyền cấp hoặc thu hồi vai trò SP.Admin!");
            return (true, null);
        }

        // SP.Admin có thể cấp/gỡ SuperAdmin, Moderator, Editor, None
        if (actorRole == SpAdmin) return (true, null);

        // SuperAdmin chỉ được cấp/gỡ Moderator, Editor, None (không được chạm SuperAdmin)
        if (actorRole == SuperAdmin)
        {
            if (cleanDesired == SuperAdmin || cur == SuperAdmin)
                return (false, "Chỉ SP.Admin mới có quyền cấp hoặc thu hồi vai trò SuperAdmin!");
            return (true, null);
        }

        return (false, "Bạn không có quyền phân quyền quản trị!");
    }

    public static async Task<Dictionary<string, string>> GetRoleMapAsync(WordFarmDbContext db, CancellationToken ct)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [FounderUsername] = SpAdmin
        };

        var cfg = await db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);
        if (cfg != null && !string.IsNullOrWhiteSpace(cfg.ConfigJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(cfg.ConfigJson);
                if (doc.RootElement.TryGetProperty("adminUsernames", out var arr) && arr.ValueKind == JsonValueKind.Array)
                {
                    foreach (var el in arr.EnumerateArray())
                    {
                        var u = el.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(u) && !map.ContainsKey(u))
                            map[u] = SuperAdmin;
                    }
                }
                if (doc.RootElement.TryGetProperty("adminRoles", out var roleObj) && roleObj.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in roleObj.EnumerateObject())
                    {
                        var u = prop.Name.Trim();
                        var r = prop.Value.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(u) && IsValidAdminRole(r))
                            map[u] = r!;
                    }
                }
            }
            catch { }
        }

        map[FounderUsername] = SpAdmin;
        return map;
    }

    public static async Task SaveRoleMapAsync(WordFarmDbContext db, Dictionary<string, string> roleMap, string updatedBy, CancellationToken ct)
    {
        roleMap[FounderUsername] = SpAdmin;
        var row = await db.GameAdminConfigs.FirstOrDefaultAsync(x => x.ConfigKey == "global", ct);
        Dictionary<string, object?> dict = new();
        if (row != null && !string.IsNullOrWhiteSpace(row.ConfigJson))
        {
            try { dict = JsonSerializer.Deserialize<Dictionary<string, object?>>(row.ConfigJson) ?? new(); }
            catch { dict = new(); }
        }
        dict["adminUsernames"] = roleMap.Keys.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList();
        dict["adminRoles"] = roleMap;
        var nextJson = JsonSerializer.Serialize(dict);
        if (row == null)
        {
            row = GameAdminConfig.Create("global", nextJson, updatedBy);
            await db.GameAdminConfigs.AddAsync(row, ct);
        }
        else
        {
            row.Update(nextJson, updatedBy);
        }
        GameCatalogs.ApplyLiveAdminConfigJson(nextJson);
    }

    public static async Task<string> GetUserRoleAsync(WordFarmDbContext db, string? username, CancellationToken ct)
    {
        var clean = (username ?? "").Trim();
        if (string.IsNullOrWhiteSpace(clean)) return None;
        var map = await GetRoleMapAsync(db, ct);
        return map.TryGetValue(clean, out var role) ? role : None;
    }

    public static async Task<string> EnsureRoleAsync(WordFarmDbContext db, string? username, CancellationToken ct, params string[] allowedRoles)
    {
        var role = await GetUserRoleAsync(db, username, ct);
        if (role == None)
            throw new DomainException("Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập!", "ADMIN_FORBIDDEN", 403);
        // SP.Admin có toàn quyền trên mọi endpoint dành cho quản trị viên
        if (role == SpAdmin) return role;
        if (allowedRoles.Length > 0 && !allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase))
            throw new DomainException($"Vai trò '{role}' không có quyền thực hiện thao tác này! (Yêu cầu: {string.Join(" / ", allowedRoles)})", "ADMIN_ROLE_FORBIDDEN", 403);
        return role;
    }
}

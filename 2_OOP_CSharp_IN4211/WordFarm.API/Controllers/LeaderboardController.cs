// ============================================================================
// LeaderboardController.cs — API Bảng Xếp Hạng Toàn Server (5 Hạng Mục)
// Truy vấn trực tiếp dữ liệu thật từ PostgreSQL (Users + HeroProfiles + CloudStates + Vocab)
// Tự động loại trừ tài khoản bị Ban & tài khoản Admin test để đua Top công bằng!
// ============================================================================
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WordFarm.Domain.Enums;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

[ApiController]
[Route("api/leaderboard")]
[Authorize]
public sealed class LeaderboardController : ControllerBase
{
    private readonly WordFarmDbContext _db;

    public LeaderboardController(WordFarmDbContext db) => _db = db;

    private Guid GetUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    private sealed class PlayerRankRow
    {
        public Guid UserId { get; init; }
        public string Username { get; init; } = string.Empty;
        public string DisplayName { get; init; } = string.Empty;
        public string Role { get; init; } = "Farmer";
        public int Level { get; init; }
        public int Exp { get; init; }
        public int Gold { get; init; }
        public int UnlockedStage { get; init; }
        public int MasteredVocab { get; init; }
        public int CollectiblesCount { get; init; }
        public int UnlockedRolesCount { get; init; }
        public bool IsAdmin { get; init; }
    }

    [HttpGet]
    public async Task<IActionResult> GetLeaderboard(
        [FromQuery] string category = "level",
        [FromQuery] int limit = 10)
    {
        var meId = GetUserId();
        var cap = Math.Clamp(limit, 1, 10);
        var cat = (category ?? "level").Trim().ToLowerInvariant();

        // Đọc danh sách Admin từ game_admin_configs để ẩn tài khoản Admin test khỏi BXH công bằng
        var adminSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "thaihiep" };
        var cfgRow = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.ConfigKey == "global");
        if (cfgRow != null && !string.IsNullOrWhiteSpace(cfgRow.ConfigJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(cfgRow.ConfigJson);
                if (doc.RootElement.TryGetProperty("adminUsernames", out var arr) && arr.ValueKind == JsonValueKind.Array)
                {
                    foreach (var el in arr.EnumerateArray())
                    {
                        var u = el.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(u)) adminSet.Add(u);
                    }
                }
            }
            catch { }
        }

        var users = await _db.Users.AsNoTracking()
            .Where(u => !u.IsBanned && !u.UsedCheat)
            .Select(u => new { u.Id, u.Username })
            .ToListAsync();

        var heroes = await _db.HeroProfiles.AsNoTracking()
            .ToDictionaryAsync(h => h.UserId);

        var cloudStates = await _db.PlayerCloudStates.AsNoTracking()
            .ToDictionaryAsync(c => c.UserId, c => c.StateJson);

        var masteredCounts = await _db.UserVocabProgress.AsNoTracking()
            .Where(v => v.Mastery == VocabMastery.Mastered)
            .GroupBy(v => v.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var allRows = new List<PlayerRankRow>(users.Count);
        foreach (var u in users)
        {
            if (!heroes.TryGetValue(u.Id, out var h)) continue;

            int gold = h.Gold;
            int level = h.Level;
            int exp = h.Exp;
            int stage = h.UnlockedStage;
            string role = h.Role.ToString();
            string displayName = string.IsNullOrWhiteSpace(h.DisplayName) ? u.Username : h.DisplayName;
            int collectiblesCount = 0;
            int rolesCount = 1;
            int vocabFromCloud = 0;

            if (cloudStates.TryGetValue(u.Id, out var json) && !string.IsNullOrWhiteSpace(json))
            {
                try
                {
                    using var doc = JsonDocument.Parse(json);
                    var root = doc.RootElement;
                    if (root.TryGetProperty("gold", out var gEl) && gEl.TryGetInt32(out var gv)) gold = gv;
                    if (root.TryGetProperty("level", out var lEl) && lEl.TryGetInt32(out var lv)) level = Math.Max(1, lv);
                    if (root.TryGetProperty("exp", out var eEl) && eEl.TryGetInt32(out var ev)) exp = Math.Max(0, ev);
                    if (root.TryGetProperty("unlockedStage", out var sEl) && sEl.TryGetInt32(out var sv)) stage = Math.Max(1, sv);
                    if (root.TryGetProperty("role", out var rEl) && !string.IsNullOrWhiteSpace(rEl.GetString())) role = rEl.GetString()!;
                    if (root.TryGetProperty("displayName", out var dEl) && !string.IsNullOrWhiteSpace(dEl.GetString())) displayName = dEl.GetString()!;
                    if (root.TryGetProperty("collectibles", out var colEl) && colEl.ValueKind == JsonValueKind.Object)
                        collectiblesCount = colEl.EnumerateObject().Count();
                    if (root.TryGetProperty("unlockedRoles", out var urEl) && urEl.ValueKind == JsonValueKind.Array)
                        rolesCount = Math.Max(1, urEl.GetArrayLength());
                    if (root.TryGetProperty("vocabStats", out var vsEl) && vsEl.ValueKind == JsonValueKind.Object)
                    {
                        if (vsEl.TryGetProperty("masteredCount", out var mcEl) && mcEl.TryGetInt32(out var mcv))
                            vocabFromCloud = mcv;
                    }
                }
                catch { }
            }

            masteredCounts.TryGetValue(u.Id, out var vocabDb);
            int masteredVocab = Math.Max(vocabDb, vocabFromCloud);

            allRows.Add(new PlayerRankRow
            {
                UserId = u.Id,
                Username = u.Username,
                DisplayName = displayName,
                Role = role,
                Level = level,
                Exp = exp,
                Gold = gold,
                UnlockedStage = stage,
                MasteredVocab = masteredVocab,
                CollectiblesCount = collectiblesCount,
                UnlockedRolesCount = rolesCount,
                IsAdmin = adminSet.Contains(u.Username)
            });
        }

        // Luôn loại bỏ hoàn toàn tất cả tài khoản Admin khỏi Bảng Xếp Hạng (chỉ xếp Top 10 người chơi thường!)
        var filtered = allRows.Where(r => !r.IsAdmin).ToList();

        List<PlayerRankRow> sorted = cat switch
        {
            "vocab" => filtered.OrderByDescending(r => r.MasteredVocab).ThenByDescending(r => r.Level).ThenByDescending(r => r.Exp).ToList(),
            "stage" => filtered.OrderByDescending(r => r.UnlockedStage).ThenByDescending(r => r.Level).ThenByDescending(r => r.Exp).ToList(),
            "gold" => filtered.OrderByDescending(r => r.Gold).ThenByDescending(r => r.Level).ToList(),
            "collectibles" => filtered.OrderByDescending(r => r.CollectiblesCount).ThenByDescending(r => r.UnlockedRolesCount).ThenByDescending(r => r.Level).ToList(),
            _ => filtered.OrderByDescending(r => r.Level).ThenByDescending(r => r.Exp).ThenByDescending(r => r.UnlockedStage).ToList(),
        };

        object ToDto(PlayerRankRow r, int rank) => new
        {
            rank,
            userId = r.UserId,
            username = r.Username,
            displayName = r.DisplayName,
            role = r.Role,
            level = r.Level,
            exp = r.Exp,
            gold = r.Gold,
            unlockedStage = r.UnlockedStage,
            masteredVocab = r.MasteredVocab,
            collectiblesCount = r.CollectiblesCount,
            unlockedRolesCount = r.UnlockedRolesCount,
            isAdmin = r.IsAdmin,
            score = cat switch
            {
                "vocab" => r.MasteredVocab,
                "stage" => r.UnlockedStage,
                "gold" => r.Gold,
                "collectibles" => r.CollectiblesCount,
                _ => r.Level
            }
        };

        var topItems = sorted.Take(cap).Select((r, idx) => ToDto(r, idx + 1)).ToList();

        object? myEntry = null;
        if (meId != Guid.Empty)
        {
            var myIdx = sorted.FindIndex(r => r.UserId == meId);
            if (myIdx >= 0)
            {
                myEntry = ToDto(sorted[myIdx], myIdx + 1);
            }
        }

        return Ok(new
        {
            category = cat,
            totalPlayers = sorted.Count,
            items = topItems,
            me = myEntry
        });
    }
}

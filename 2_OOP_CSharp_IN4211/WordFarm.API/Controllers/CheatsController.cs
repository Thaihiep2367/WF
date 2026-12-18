using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WordFarm.Domain.Entities;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

[ApiController]
public class CheatsController : ControllerBase
{
    private readonly WordFarmDbContext _db;

    public CheatsController(WordFarmDbContext db)
    {
        _db = db;
    }

    private Guid CurrentUserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : Guid.Empty;
    private string CurrentUsername => User.FindFirstValue(ClaimTypes.Name) ?? "";

    public sealed record CheatSpec(
        string Code,
        string Title,
        string Description,
        string EffectType,     // gold_heal | weather_rain | weather_sun | weather_night | speed | moonjump | farm_grow | cat_rain | big_head | tiny_hero | ulti_full | god_mode | starter_bag | party_fx | gold_rain | konami
        string Scope,          // village | sandbox | coop | any
        bool AdminOnly,
        bool AffectsLeaderboard,
        int DailyLimit,        // 0 = không giới hạn
        int CooldownSec,
        int RewardGold,
        bool Enabled = true
    );

    private static readonly List<CheatSpec> BuiltinCheats = new()
    {
        new("HESOYAM",    "HESOYAM — Hồi Sức & +500 Vàng",   "Hồi đầy thể lực và tặng 500 Vàng (1 lần/ngày, đánh dấu UsedCheat).", "gold_heal",     "village", false, true,  1, 600, 500),
        new("RAINMAKER",  "RAINMAKER — Gọi Mưa Tưới Ruộng",  "Đổi thời tiết sang Mưa Rào để tự động tưới toàn bộ ô đất.",          "weather_rain",  "village", false, false, 3, 60,  0),
        new("SUNNYDAY",   "SUNNYDAY — Trời Nắng Đẹp",        "Quét tan mưa bão, trời quang mây tạnh ngay lập tức.",                "weather_sun",   "village", false, false, 0, 10,  0),
        new("NIGHTOWL",   "NIGHTOWL — Đêm Huyền Ảo",         "Chuyển khung cảnh nông trại sang ban đêm lung linh.",                "weather_night", "village", false, false, 0, 10,  0),
        new("SPEEDYGONZ", "SPEEDYGONZ — Siêu Tốc x1.5",      "Tăng tốc độ chạy x1.5 trong 10 phút (chỉ ở Làng/Nông Trại).",        "speed",         "village", false, false, 5, 60,  0),
        new("MOONJUMP",   "MOONJUMP — Bước Nhảy Mặt Trăng",  "Hiệu ứng bước nhảy bồng bềnh vui nhộn quanh Làng.",                  "moonjump",      "village", false, false, 0, 10,  0),
        new("FARMGROW",   "FARMGROW — Thúc Cây Lớn +50%",    "Rút ngắn 50% thời gian chín của toàn bộ cây đang trồng (1 lần/ngày).", "farm_grow",   "village", false, true,  1, 600, 0),
        new("CATRAIN",    "CATRAIN — Mưa Mèo & Cún Pixel",   "Triệu hồi cơn mưa mèo và cún pixel siêu dễ thương!",                 "cat_rain",      "any",     false, false, 0, 15,  0),
        new("BIGHEAD",    "BIGHEAD — Nhân Vật Đầu To",       "Bật/tắt chế độ đầu to hài hước (chỉ thẩm mỹ).",                      "big_head",      "village", false, false, 0, 5,   0),
        new("TINYHERO",   "TINYHERO — Chiến Binh Tí Hon",    "Thu nhỏ nhân vật thành phiên bản tí hon siêu ngộ nghĩnh.",           "tiny_hero",     "village", false, false, 0, 5,   0),
        new("HEROTIME",   "HEROTIME — Hồi Đầy Nộ Ulti",      "Nạp đầy 100% Nộ Tuyệt Kỹ ngay lập tức (Chỉ Admin/Sandbox).",         "ulti_full",     "sandbox", true,  false, 0, 5,   0),
        new("GODMODE",    "GODMODE — Bất Tử Sandbox",        "Bật/tắt trạng thái bất tử để thử nghiệm (Chỉ Admin/Sandbox).",       "god_mode",      "sandbox", true,  false, 0, 5,   0),
        new("FULLBAG",    "FULLBAG — Gói Hạt Giống Tân Thủ", "Tặng 10 Hạt Cà Rốt + 10 Hạt Cà Chua (chỉ 1 lần duy nhất).",          "starter_bag",   "village", false, true,  1, 86400, 0),
        new("PIXELPARTY", "PIXELPARTY — Tiệc Pháo Hoa Co-op","Bắn pháo hoa & nhạc tiệc rực rỡ cho cả bản đồ Co-op cùng xem!",      "party_fx",      "coop",    false, false, 0, 600, 0),
        new("GOLDRAIN",   "GOLDRAIN — Mưa Đồng Xu Vàng",     "Hiệu ứng mưa xu vàng rực rỡ khắp màn hình (không cộng tiền).",       "gold_rain",     "any",     false, false, 0, 15,  0),
        new("UPUPDOWNDOWNLEFTRIGHTLEFTRIGHTBA", "KONAMI CODE — Hào Quang Huyền Thoại", "Mã bí mật Konami! Mở hào quang cầu vồng quanh nhân vật.", "konami", "any", false, false, 0, 10, 0),
    };

    private async Task<bool> IsAdminAsync(CancellationToken ct)
    {
        var uname = CurrentUsername.Trim();
        if (uname.Equals("thaihiep", StringComparison.OrdinalIgnoreCase) || uname.Equals("admin", StringComparison.OrdinalIgnoreCase))
            return true;
        var cfg = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.ConfigKey == "admin_roles", ct);
        if (cfg != null && !string.IsNullOrWhiteSpace(cfg.ConfigJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(cfg.ConfigJson);
                if (doc.RootElement.ValueKind == JsonValueKind.Object)
                {
                    foreach (var p in doc.RootElement.EnumerateObject())
                        if (p.Name.Equals(uname, StringComparison.OrdinalIgnoreCase)) return true;
                }
            }
            catch { }
        }
        return false;
    }

    private async Task<(Dictionary<string, bool> DisabledCodes, List<CheatSpec> CustomCodes)> LoadCheatOverridesAsync(CancellationToken ct)
    {
        var disabled = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase);
        var custom = new List<CheatSpec>();
        var cfg = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.ConfigKey == "cheat_settings", ct);
        if (cfg == null || string.IsNullOrWhiteSpace(cfg.ConfigJson)) return (disabled, custom);
        try
        {
            using var doc = JsonDocument.Parse(cfg.ConfigJson);
            if (doc.RootElement.TryGetProperty("disabledCodes", out var dc) && dc.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in dc.EnumerateArray())
                {
                    var s = el.GetString();
                    if (!string.IsNullOrWhiteSpace(s)) disabled[s.Trim().ToUpperInvariant()] = true;
                }
            }
            if (doc.RootElement.TryGetProperty("customCodes", out var cc) && cc.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in cc.EnumerateArray())
                {
                    var code = (el.TryGetProperty("code", out var cEl) ? cEl.GetString() : "")?.Trim().ToUpperInvariant() ?? "";
                    if (code.Length < 3) continue;
                    custom.Add(new CheatSpec(
                        code,
                        el.TryGetProperty("title", out var tEl) ? (tEl.GetString() ?? code) : code,
                        el.TryGetProperty("description", out var dEl) ? (dEl.GetString() ?? "Mã sự kiện đặc biệt") : "Mã sự kiện đặc biệt",
                        el.TryGetProperty("effectType", out var eEl) ? (eEl.GetString() ?? "party_fx") : "party_fx",
                        el.TryGetProperty("scope", out var sEl) ? (sEl.GetString() ?? "village") : "village",
                        el.TryGetProperty("adminOnly", out var aEl) && aEl.GetBoolean(),
                        el.TryGetProperty("affectsLeaderboard", out var lEl) && lEl.GetBoolean(),
                        el.TryGetProperty("dailyLimit", out var dlEl) && dlEl.TryGetInt32(out var dl) ? dl : 1,
                        el.TryGetProperty("cooldownSec", out var cdEl) && cdEl.TryGetInt32(out var cd) ? cd : 60,
                        el.TryGetProperty("rewardGold", out var gEl) && gEl.TryGetInt32(out var g) ? Math.Clamp(g, 0, 5000) : 0,
                        !el.TryGetProperty("enabled", out var enEl) || enEl.GetBoolean()
                    ));
                }
            }
        }
        catch { }
        return (disabled, custom);
    }

    public sealed record ActivateCheatReq(string Code, string? Scope = "village");

    [HttpPost("api/cheats/activate"), Authorize]
    public async Task<IActionResult> Activate([FromBody] ActivateCheatReq req, CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        if (uid == Guid.Empty) return Unauthorized();
        var cleanCode = (req?.Code ?? "").Trim().ToUpperInvariant();
        var scope = (req?.Scope ?? "village").Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(cleanCode))
            return BadRequest(new { detail = "Mã cheat không hợp lệ." });

        var (disabled, custom) = await LoadCheatOverridesAsync(ct);
        var spec = BuiltinCheats.FirstOrDefault(c => c.Code.Equals(cleanCode, StringComparison.OrdinalIgnoreCase))
                   ?? custom.FirstOrDefault(c => c.Code.Equals(cleanCode, StringComparison.OrdinalIgnoreCase));
        if (spec == null)
            return NotFound(new { detail = $"Không nhận diện được mã cheat '{cleanCode}'." });

        if (!spec.Enabled || disabled.ContainsKey(spec.Code))
            return BadRequest(new { detail = $"Mã '{spec.Code}' hiện đang bị Quản trị viên tạm tắt!" });

        bool isAdmin = await IsAdminAsync(ct);
        if (spec.AdminOnly && !isAdmin)
            return StatusCode(403, new { detail = $"Mã '{spec.Code}' chỉ dành cho Quản trị viên / Chế độ Sandbox!" });

        // Chặn cheat lợi thế trong PvP & Hang Cổ
        if (scope is "pvp" or "ancient_cave" && spec.Scope != "any" && !(isAdmin && spec.Scope == "sandbox"))
            return BadRequest(new { detail = $"Mã '{spec.Code}' bị vô hiệu hóa trong chế độ PvP / Hang Cổ!" });

        var now = DateTime.UtcNow;
        var todayUtc = now.Date;

        // Kiểm tra cooldown & giới hạn lượt/ngày (Admin miễn cooldown trong sandbox)
        if (!isAdmin)
        {
            if (spec.Code == "FULLBAG")
            {
                var usedEver = await _db.CheatLogs.AsNoTracking().AnyAsync(l => l.UserId == uid && l.Code == "FULLBAG", ct);
                if (usedEver) return BadRequest(new { detail = "Mã FULLBAG chỉ nhận được 1 lần duy nhất cho mỗi tài khoản!" });
            }
            else if (spec.DailyLimit > 0)
            {
                var usedToday = await _db.CheatLogs.AsNoTracking()
                    .CountAsync(l => l.UserId == uid && l.Code == spec.Code && l.ActivatedAtUtc >= todayUtc, ct);
                if (usedToday >= spec.DailyLimit)
                    return BadRequest(new { detail = $"Bạn đã dùng hết lượt mã '{spec.Code}' hôm nay ({spec.DailyLimit}/{spec.DailyLimit})!" });
            }

            if (spec.CooldownSec > 0)
            {
                var last = await _db.CheatLogs.AsNoTracking()
                    .Where(l => l.UserId == uid && l.Code == spec.Code)
                    .OrderByDescending(l => l.ActivatedAtUtc)
                    .Select(l => (DateTime?)l.ActivatedAtUtc)
                    .FirstOrDefaultAsync(ct);
                if (last.HasValue && (now - last.Value).TotalSeconds < spec.CooldownSec)
                {
                    int wait = (int)Math.Ceiling(spec.CooldownSec - (now - last.Value).TotalSeconds);
                    return BadRequest(new { detail = $"Mã '{spec.Code}' đang hồi chiêu, vui lòng chờ {wait} giây!" });
                }
            }
        }

        // Nếu mã có ảnh hưởng tiến trình/vàng -> đánh dấu UsedCheat (loại khỏi Bảng Xếp Hạng!)
        bool markedCheat = false;
        if (spec.AffectsLeaderboard && !isAdmin)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == uid, ct);
            if (user != null && !user.UsedCheat)
            {
                user.MarkUsedCheat();
                markedCheat = true;
            }
        }

        // Nếu mã có thưởng vàng từ server -> cộng vào HeroProfile
        if (spec.RewardGold > 0)
        {
            var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == uid, ct);
            if (hero != null) hero.AddGold(spec.RewardGold);
        }

        _db.CheatLogs.Add(CheatLog.Create(uid, CurrentUsername, spec.Code, scope, spec.Title, spec.AffectsLeaderboard));
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            ok = true,
            code = spec.Code,
            title = spec.Title,
            description = spec.Description,
            effectType = spec.EffectType,
            rewardGold = spec.RewardGold,
            affectsLeaderboard = spec.AffectsLeaderboard,
            markedUsedCheat = markedCheat,
            cooldownSec = spec.CooldownSec
        });
    }

    [HttpGet("api/cheats/status"), Authorize]
    public async Task<IActionResult> Status(CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        var user = await _db.Users.AsNoTracking().Where(u => u.Id == uid).Select(u => new { u.UsedCheat }).FirstOrDefaultAsync(ct);
        var today = DateTime.UtcNow.Date;
        var todayCounts = await _db.CheatLogs.AsNoTracking()
            .Where(l => l.UserId == uid && l.ActivatedAtUtc >= today)
            .GroupBy(l => l.Code)
            .Select(g => new { code = g.Key, count = g.Count() })
            .ToDictionaryAsync(x => x.code, x => x.count, ct);
        return Ok(new { usedCheat = user?.UsedCheat ?? false, todayCounts });
    }

    // ==================== ADMIN CHEAT MANAGEMENT ====================
    [HttpGet("api/admin/cheats/logs"), Authorize]
    public async Task<IActionResult> AdminLogs([FromQuery] string? search = null, [FromQuery] int limit = 100, CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        limit = Math.Clamp(limit, 1, 200);
        var q = _db.CheatLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            q = q.Where(l => l.Username.ToLower().Contains(s) || l.Code.ToLower().Contains(s));
        }
        var items = await q.OrderByDescending(l => l.ActivatedAtUtc).Take(limit)
            .Select(l => new
            {
                id = l.Id,
                userId = l.UserId,
                username = l.Username,
                code = l.Code,
                scope = l.Scope,
                summary = l.Summary,
                affectsLeaderboard = l.AffectsLeaderboard,
                activatedAtUtc = l.ActivatedAtUtc
            })
            .ToListAsync(ct);

        var flaggedUsers = await _db.Users.AsNoTracking()
            .Where(u => u.UsedCheat)
            .Select(u => new { userId = u.Id, username = u.Username })
            .ToListAsync(ct);

        return Ok(new { items, flaggedUsers });
    }

    [HttpGet("api/admin/cheats/config"), Authorize]
    public async Task<IActionResult> AdminGetConfig(CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var (disabled, custom) = await LoadCheatOverridesAsync(ct);
        var builtin = BuiltinCheats.Select(c => new
        {
            code = c.Code,
            title = c.Title,
            description = c.Description,
            effectType = c.EffectType,
            scope = c.Scope,
            adminOnly = c.AdminOnly,
            affectsLeaderboard = c.AffectsLeaderboard,
            dailyLimit = c.DailyLimit,
            cooldownSec = c.CooldownSec,
            rewardGold = c.RewardGold,
            enabled = !disabled.ContainsKey(c.Code)
        });
        return Ok(new { builtin, customCodes = custom, disabledCodes = disabled.Keys.ToList() });
    }

    public sealed record SaveCheatConfigReq(List<string>? DisabledCodes, List<CheatSpec>? CustomCodes);

    [HttpPut("api/admin/cheats/config"), Authorize]
    public async Task<IActionResult> AdminSaveConfig([FromBody] SaveCheatConfigReq req, CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var disabledCodes = (req.DisabledCodes ?? new List<string>())
            .Select(c => (c ?? "").Trim().ToUpperInvariant())
            .Where(c => !string.IsNullOrEmpty(c))
            .Distinct()
            .ToList();
        var customCodes = (req.CustomCodes ?? new List<CheatSpec>())
            .Where(c => !string.IsNullOrWhiteSpace(c.Code) && c.Code.Trim().Length >= 3)
            .Select(c => c with { Code = c.Code.Trim().ToUpperInvariant(), RewardGold = Math.Clamp(c.RewardGold, 0, 5000) })
            .ToList();

        var json = JsonSerializer.Serialize(new { disabledCodes, customCodes }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        var cfg = await _db.GameAdminConfigs.FirstOrDefaultAsync(c => c.ConfigKey == "cheat_settings", ct);
        if (cfg == null)
            _db.GameAdminConfigs.Add(GameAdminConfig.Create("cheat_settings", json, CurrentUsername));
        else
            cfg.Update(json, CurrentUsername);

        _db.AdminAuditLogs.Add(AdminAuditLog.Create(CurrentUsername, "CHEAT_CONFIG", "cheat_settings", $"Disabled={disabledCodes.Count}, Custom={customCodes.Count}", HttpContext.Connection.RemoteIpAddress?.ToString() ?? ""));
        await _db.SaveChangesAsync(ct);
        return Ok(new { ok = true, disabledCodes, customCodes });
    }

    [HttpPost("api/admin/cheats/clear-flag/{userId:guid}"), Authorize]
    public async Task<IActionResult> AdminClearFlag(Guid userId, CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null) return NotFound();
        user.ClearUsedCheat();
        _db.AdminAuditLogs.Add(AdminAuditLog.Create(CurrentUsername, "CHEAT_CLEAR_FLAG", user.Username, "Gỡ cờ UsedCheat để trở lại Bảng Xếp Hạng", HttpContext.Connection.RemoteIpAddress?.ToString() ?? ""));
        await _db.SaveChangesAsync(ct);
        return Ok(new { ok = true });
    }
}

using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Hubs;
using WordFarm.Domain.Entities;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

[ApiController]
public class ChatController : ControllerBase
{
    private readonly WordFarmDbContext _db;
    private readonly IHubContext<CoopHub> _hub;

    public ChatController(WordFarmDbContext db, IHubContext<CoopHub> hub)
    {
        _db = db;
        _hub = hub;
    }

    private Guid CurrentUserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : Guid.Empty;
    private string CurrentUsername => User.FindFirstValue(ClaimTypes.Name) ?? "";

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

    [HttpGet("api/chat/history"), Authorize]
    public async Task<IActionResult> GetHistory(
        [FromQuery] string channel = "world",
        [FromQuery] string? roomKey = null,
        [FromQuery] int limit = 60,
        CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        if (uid == Guid.Empty) return Unauthorized();
        var ch = (channel ?? "world").Trim().ToLowerInvariant();
        limit = Math.Clamp(limit, 1, 100);
        var since = DateTime.UtcNow.AddDays(-7);

        var blockedIds = await _db.ChatBlocks.AsNoTracking()
            .Where(b => b.BlockerId == uid)
            .Select(b => b.BlockedId)
            .ToListAsync(ct);

        var q = _db.ChatMessages.AsNoTracking()
            .Where(m => !m.IsDeleted && m.SentAtUtc >= since && !blockedIds.Contains(m.SenderId));

        if (ch == "whisper")
        {
            q = q.Where(m => m.Channel == "whisper" && (m.SenderId == uid || m.TargetId == uid));
        }
        else if (ch is "local" or "party")
        {
            var rk = (roomKey ?? "").Trim();
            q = q.Where(m => m.Channel == ch && (string.IsNullOrEmpty(rk) || m.RoomKey == rk));
        }
        else if (ch == "system")
        {
            q = q.Where(m => m.Channel == "system");
        }
        else
        {
            q = q.Where(m => m.Channel == "world");
        }

        var rows = await q
            .OrderByDescending(m => m.SentAtUtc)
            .Take(limit)
            .Select(m => new
            {
                id = m.Id,
                channel = m.Channel,
                roomKey = m.RoomKey,
                userId = m.SenderId,
                username = m.SenderUsername,
                displayName = m.SenderDisplayName,
                role = m.SenderRole,
                targetUserId = m.TargetId,
                targetUsername = m.TargetUsername,
                text = m.Text,
                emote = m.Emote,
                sentAtUtc = m.SentAtUtc
            })
            .ToListAsync(ct);

        rows.Reverse();
        return Ok(new { items = rows });
    }

    [HttpGet("api/chat/blocks"), Authorize]
    public async Task<IActionResult> GetBlocks(CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        var blockedIds = await _db.ChatBlocks.AsNoTracking()
            .Where(b => b.BlockerId == uid)
            .Select(b => b.BlockedId)
            .ToListAsync(ct);
        var users = await _db.Users.AsNoTracking()
            .Where(u => blockedIds.Contains(u.Id))
            .Select(u => new { userId = u.Id, username = u.Username })
            .ToListAsync(ct);
        return Ok(new { items = users });
    }

    public sealed record BlockReq(string TargetUsername);

    [HttpPost("api/chat/block"), Authorize]
    public async Task<IActionResult> BlockUser([FromBody] BlockReq req, CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        var uname = (req?.TargetUsername ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(uname)) return BadRequest(new { detail = "Thiếu tên tài khoản cần chặn." });
        var target = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Username.ToLower() == uname, ct);
        if (target == null) return NotFound(new { detail = "Không tìm thấy người chơi này." });
        if (target.Id == uid) return BadRequest(new { detail = "Không thể tự chặn chính mình." });

        var exists = await _db.ChatBlocks.AnyAsync(b => b.BlockerId == uid && b.BlockedId == target.Id, ct);
        if (!exists)
        {
            _db.ChatBlocks.Add(ChatBlock.Create(uid, target.Id));
            await _db.SaveChangesAsync(ct);
        }
        return Ok(new { ok = true, blockedUserId = target.Id, username = target.Username });
    }

    [HttpDelete("api/chat/block/{blockedId:guid}"), Authorize]
    public async Task<IActionResult> UnblockUser(Guid blockedId, CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        var row = await _db.ChatBlocks.FirstOrDefaultAsync(b => b.BlockerId == uid && b.BlockedId == blockedId, ct);
        if (row != null)
        {
            _db.ChatBlocks.Remove(row);
            await _db.SaveChangesAsync(ct);
        }
        return Ok(new { ok = true });
    }

    public sealed record ReportChatReq(Guid MessageId, string? Reason);

    [HttpPost("api/chat/report"), Authorize]
    public async Task<IActionResult> ReportMessage([FromBody] ReportChatReq req, CancellationToken ct = default)
    {
        var uid = CurrentUserId;
        var msg = await _db.ChatMessages.AsNoTracking().FirstOrDefaultAsync(m => m.Id == req.MessageId, ct);
        if (msg == null) return NotFound(new { detail = "Tin nhắn không tồn tại." });

        var reason = string.IsNullOrWhiteSpace(req.Reason) ? "Vi phạm nội quy trò chuyện" : req.Reason.Trim();
        var desc = $"[Kênh: {msg.Channel}] Người gửi: {msg.SenderDisplayName} (@{msg.SenderUsername})\nNội dung: \"{msg.Text}\"\nLý do: {reason}";
        var report = PlayerReport.Create(uid, CurrentUsername, "REPORT", $"Báo cáo Chat: @{msg.SenderUsername}", desc);
        _db.PlayerReports.Add(report);
        await _db.SaveChangesAsync(ct);
        return Ok(new { ok = true, reportId = report.Id });
    }

    // ==================== ADMIN CHAT LOG & MODERATION ====================
    [HttpGet("api/admin/chat/logs"), Authorize]
    public async Task<IActionResult> AdminGetLogs(
        [FromQuery] string? channel = null,
        [FromQuery] string? search = null,
        [FromQuery] int limit = 100,
        CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        limit = Math.Clamp(limit, 1, 200);
        var q = _db.ChatMessages.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(channel) && channel != "all")
            q = q.Where(m => m.Channel == channel.Trim().ToLowerInvariant());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            q = q.Where(m =>
                m.SenderUsername.ToLower().Contains(s) ||
                m.SenderDisplayName.ToLower().Contains(s) ||
                m.Text.ToLower().Contains(s));
        }
        var items = await q.OrderByDescending(m => m.SentAtUtc).Take(limit)
            .Select(m => new
            {
                id = m.Id,
                channel = m.Channel,
                senderId = m.SenderId,
                senderUsername = m.SenderUsername,
                senderDisplayName = m.SenderDisplayName,
                targetUsername = m.TargetUsername,
                text = m.Text,
                emote = m.Emote,
                isDeleted = m.IsDeleted,
                sentAtUtc = m.SentAtUtc
            })
            .ToListAsync(ct);
        return Ok(new { items });
    }

    [HttpDelete("api/admin/chat/messages/{id:guid}"), Authorize]
    public async Task<IActionResult> AdminDeleteMessage(Guid id, CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var msg = await _db.ChatMessages.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (msg == null) return NotFound();
        msg.SoftDelete();
        _db.AdminAuditLogs.Add(AdminAuditLog.Create(CurrentUsername, "CHAT_DELETE", msg.SenderUsername, $"Xóa tin nhắn chat [{msg.Channel}]: {msg.Text}", HttpContext.Connection.RemoteIpAddress?.ToString() ?? ""));
        await _db.SaveChangesAsync(ct);
        await _hub.Clients.All.SendAsync("ChatMessageDeleted", new { id = msg.Id }, ct);
        return Ok(new { ok = true });
    }

    public sealed record ChatSettingsReq(bool WorldEnabled, List<string>? BannedWords);

    [HttpGet("api/admin/chat/settings"), Authorize]
    public async Task<IActionResult> AdminGetSettings(CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var cfg = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.ConfigKey == "chat_settings", ct);
        bool worldEnabled = true;
        var bannedWords = new List<string>();
        if (cfg != null && !string.IsNullOrWhiteSpace(cfg.ConfigJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(cfg.ConfigJson);
                if (doc.RootElement.TryGetProperty("worldEnabled", out var we)) worldEnabled = we.GetBoolean();
                if (doc.RootElement.TryGetProperty("bannedWords", out var bw) && bw.ValueKind == JsonValueKind.Array)
                    bannedWords = bw.EnumerateArray().Select(x => x.GetString() ?? "").Where(x => !string.IsNullOrWhiteSpace(x)).ToList();
            }
            catch { }
        }
        return Ok(new { worldEnabled, bannedWords });
    }

    [HttpPut("api/admin/chat/settings"), Authorize]
    public async Task<IActionResult> AdminSaveSettings([FromBody] ChatSettingsReq req, CancellationToken ct = default)
    {
        if (!await IsAdminAsync(ct)) return Forbid();
        var cleanWords = (req.BannedWords ?? new List<string>())
            .Select(w => (w ?? "").Trim().ToLowerInvariant())
            .Where(w => w.Length >= 2)
            .Distinct()
            .ToList();
        var json = JsonSerializer.Serialize(new { worldEnabled = req.WorldEnabled, bannedWords = cleanWords });
        var cfg = await _db.GameAdminConfigs.FirstOrDefaultAsync(c => c.ConfigKey == "chat_settings", ct);
        if (cfg == null)
            _db.GameAdminConfigs.Add(GameAdminConfig.Create("chat_settings", json, CurrentUsername));
        else
            cfg.Update(json, CurrentUsername);
        _db.AdminAuditLogs.Add(AdminAuditLog.Create(CurrentUsername, "CHAT_SETTINGS", "chat_settings", $"WorldEnabled={req.WorldEnabled}, BannedWords={cleanWords.Count}", HttpContext.Connection.RemoteIpAddress?.ToString() ?? ""));
        await _db.SaveChangesAsync(ct);
        return Ok(new { ok = true, worldEnabled = req.WorldEnabled, bannedWords = cleanWords });
    }
}

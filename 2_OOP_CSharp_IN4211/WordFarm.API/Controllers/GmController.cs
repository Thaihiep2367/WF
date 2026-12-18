// ============================================================================
// GmController.cs — API Quản Trị Live Server, Hòm Thư Quà Tặng, Sự Kiện,
// Bảo Trì Hẹn Giờ, Sức Khỏe Hệ Thống & Hoàn Tác (Dùng chung RBAC 4 cấp & AuditLog)
// ============================================================================
using System.Diagnostics;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Hubs;
using WordFarm.API.Services;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

public sealed record GmWarnDto(string Message);
public sealed record GmMuteDto(bool Muted, int DurationMinutes = 60, string? Reason = null);
public sealed record GmTeleportDto(string Scene = "house", double X = 3.5, double Y = 6.2, string? Reason = null);
public sealed record GmBroadcastDto(string Message, string Type = "info");
public sealed record GmScheduleMaintenanceDto(int DelayMinutes = 10, string? Reason = null);

public sealed record GmSendMailDto(
    string TargetMode, // "single" | "all"
    string? TargetUsername = null,
    string Title = "Quà từ Quản Trị Viên",
    string Body = "",
    int GoldReward = 0,
    int ExpReward = 0,
    string? ItemCode = null,
    int ItemQty = 0,
    string? SeedKey = null,
    int SeedQty = 0,
    string? ConfirmText = null
);

public sealed record GmCreateEventDto(
    string Title,
    string EventType = "DOUBLE_GOLD",
    double Multiplier = 2.0,
    string? Description = null,
    DateTime? StartsAtUtc = null,
    DateTime? EndsAtUtc = null
);

[ApiController]
public sealed class GmController : BaseApiController
{
    private readonly WordFarmDbContext _db;
    private readonly CoopWorldService _coop;
    private readonly PvpArenaService _pvp;
    private readonly IHubContext<CoopHub> _hub;
    private readonly ISessionManager _sessions;
    private readonly ServerLogBuffer _serverLogs;
    private readonly GmRuntimeStateService _runtime;

    public GmController(
        WordFarmDbContext db,
        CoopWorldService coop,
        PvpArenaService pvp,
        IHubContext<CoopHub> hub,
        ISessionManager sessions,
        ServerLogBuffer serverLogs,
        GmRuntimeStateService runtime)
    {
        _db = db;
        _coop = coop;
        _pvp = pvp;
        _hub = hub;
        _sessions = sessions;
        _serverLogs = serverLogs;
        _runtime = runtime;
    }

    private string CurrentUsername =>
        User.FindFirstValue(JwtRegisteredClaimNames.UniqueName)
        ?? User.FindFirstValue(ClaimTypes.Name)
        ?? "";

    private string ClientIp
    {
        get
        {
            var xff = Request.Headers["X-Forwarded-For"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(xff)) return xff.Split(',')[0].Trim();
            var raw = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "";
            return raw.StartsWith("::ffff:") ? raw[7..] : raw;
        }
    }

    private async Task RecordAuditAsync(string action, string target, string summary, CancellationToken ct)
    {
        var log = AdminAuditLog.Create(CurrentUsername, action, target, summary, ClientIp);
        await _db.AdminAuditLogs.AddAsync(log, ct);
        _serverLogs.Add("INFO", "GM", $"[{CurrentUsername}] {action} ({target}): {summary}");
    }

    // ==================== 1. QUYỀN RBAC CỦA NGƯỜI DÙNG HIỆN TẠI (KHÔNG HARD-CODE FRONTEND!) ====================
    [HttpGet("api/admin/me"), Authorize]
    public async Task<IActionResult> GetMyAdminRole(CancellationToken ct)
    {
        var role = await AdminRbac.GetUserRoleAsync(_db, CurrentUsername, ct);
        var isAdmin = role != AdminRbac.None;
        return Ok(new
        {
            username = CurrentUsername,
            isAdmin,
            adminRole = role,
            rank = AdminRbac.GetRank(role),
            canUseSandbox = AdminRbac.CanUseSandbox(role),
            isFounder = AdminRbac.IsFounder(CurrentUsername),
            canAssignSpAdmin = AdminRbac.IsFounder(CurrentUsername)
        });
    }

    // ==================== 2. GIÁM SÁT ONLINE REALTIME & PHÒNG PVP ====================
    [HttpGet("api/admin/gm/online"), Authorize]
    public async Task<IActionResult> GetOnlineSnapshot(CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Moderator);
        var now = DateTime.UtcNow;
        var cutoff = now.AddSeconds(-120);

        var coopList = _coop.GetAllOnline();
        var coopByUser = coopList.ToDictionary(x => x.UserId);

        var activeSessions = await _db.ActiveSessions.AsNoTracking()
            .Where(s => s.LastHeartbeatUtc >= cutoff && s.ExpiresAtUtc > now)
            .OrderByDescending(s => s.LastHeartbeatUtc)
            .ToListAsync(ct);

        var userIds = activeSessions.Select(s => s.UserId).Union(coopList.Select(c => c.UserId)).Distinct().ToList();
        var usersMap = await _db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, ct);
        var heroesMap = await _db.HeroProfiles.AsNoTracking()
            .Where(h => userIds.Contains(h.UserId))
            .ToDictionaryAsync(h => h.UserId, ct);
        var roleMap = await AdminRbac.GetRoleMapAsync(_db, ct);

        var players = userIds.Select(uid =>
        {
            coopByUser.TryGetValue(uid, out var cp);
            var sess = activeSessions.FirstOrDefault(s => s.UserId == uid);
            usersMap.TryGetValue(uid, out var u);
            heroesMap.TryGetValue(uid, out var h);
            var uname = u?.Username ?? cp?.Username ?? sess?.Username ?? "";
            roleMap.TryGetValue(uname, out var adminRole);
            return new
            {
                userId = uid,
                gameId = uid.ToString("N")[..8].ToUpperInvariant(),
                username = uname,
                displayName = h?.DisplayName ?? cp?.DisplayName ?? uname,
                role = h?.Role.ToString() ?? cp?.Role ?? "Farmer",
                level = h?.Level ?? cp?.Level ?? 1,
                gold = h?.Gold ?? 0,
                mapZone = cp?.MapZone ?? "farm",
                x = cp?.X ?? 11.5,
                y = cp?.Y ?? 9.2,
                inBattle = cp?.InBattle ?? false,
                signalrConnected = cp != null,
                ipAddress = sess?.IpAddress ?? "",
                isMuted = u?.MutedUntilUtc != null && u.MutedUntilUtc > now,
                mutedUntilUtc = u?.MutedUntilUtc,
                adminRole = adminRole ?? AdminRbac.None
            };
        }).OrderByDescending(x => x.signalrConnected).ThenBy(x => x.username).ToList();

        return Ok(new
        {
            onlineCount = players.Count,
            signalrCount = coopList.Count,
            players,
            pvpRooms = _pvp.ListRooms(),
            scheduledMaintenance = _runtime.GetScheduledMaintenance()
        });
    }

    // ==================== 3. CẢNH CÁO / MUTE / DỊCH CHUYỂN CỨU KẸT / ĐÓNG PHÒNG PVP ====================
    [HttpPost("api/admin/gm/warn/{userId:guid}"), Authorize]
    public async Task<IActionResult> WarnPlayer(Guid userId, [FromBody] GmWarnDto req, CancellationToken ct)
    {
        var actorRole = await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Moderator);
        var msg = (req?.Message ?? "").Trim();
        if (string.IsNullOrWhiteSpace(msg))
            throw new DomainException("Nội dung cảnh cáo không được để trống.", "EMPTY_WARNING", 400);

        var target = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy người chơi.", "PLAYER_NOT_FOUND", 404);
        var targetRole = await AdminRbac.GetUserRoleAsync(_db, target.Username, ct);
        if (!AdminRbac.CanModifyTarget(CurrentUsername, actorRole, target.Username, targetRole))
            throw new DomainException("Không thể cảnh cáo tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);

        var presence = _coop.GetByUserId(userId);
        if (presence != null)
        {
            await _hub.Clients.Client(presence.ConnectionId).SendAsync("GmWarning", new
            {
                from = CurrentUsername,
                fromRole = actorRole,
                message = msg,
                atUtc = DateTime.UtcNow
            }, ct);
        }
        await RecordAuditAsync("GM_WARN", target.Username, $"Gửi cảnh cáo: {msg}", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { sent = true, deliveredRealtime = presence != null, target = target.Username });
    }

    [HttpPost("api/admin/gm/mute/{userId:guid}"), Authorize]
    public async Task<IActionResult> MuteOrUnmutePlayer(Guid userId, [FromBody] GmMuteDto req, CancellationToken ct)
    {
        var actorRole = await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Moderator);
        var target = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy người chơi.", "PLAYER_NOT_FOUND", 404);
        var targetRole = await AdminRbac.GetUserRoleAsync(_db, target.Username, ct);
        if (!AdminRbac.CanModifyTarget(CurrentUsername, actorRole, target.Username, targetRole))
            throw new DomainException("Không thể mute tài khoản có cấp quyền cao hơn hoặc ngang bằng bạn!", "ADMIN_HIERARCHY_FORBIDDEN", 403);

        if (req.Muted)
        {
            var mins = Math.Clamp(req.DurationMinutes, 1, 10080);
            var until = DateTime.UtcNow.AddMinutes(mins);
            target.Mute(until, req.Reason);
            await RecordAuditAsync("GM_MUTE", target.Username, $"Mute {mins} phút | Lý do: {target.MuteReason}", ct);
        }
        else
        {
            target.Unmute();
            await RecordAuditAsync("GM_UNMUTE", target.Username, "Gỡ Mute chat cho người chơi", ct);
        }
        await _db.SaveChangesAsync(ct);

        var presence = _coop.GetByUserId(userId);
        if (presence != null)
        {
            await _hub.Clients.Client(presence.ConnectionId).SendAsync("GmMuted", new
            {
                muted = req.Muted,
                mutedUntilUtc = target.MutedUntilUtc,
                reason = target.MuteReason ?? ""
            }, ct);
        }
        return Ok(new { ok = true, username = target.Username, mutedUntilUtc = target.MutedUntilUtc, muteReason = target.MuteReason });
    }

    [HttpPost("api/admin/gm/teleport/{userId:guid}"), Authorize]
    public async Task<IActionResult> TeleportPlayer(Guid userId, [FromBody] GmTeleportDto req, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Moderator);
        var target = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new DomainException("Không tìm thấy người chơi.", "PLAYER_NOT_FOUND", 404);

        var scene = string.IsNullOrWhiteSpace(req?.Scene) ? "house" : req.Scene.Trim().ToLowerInvariant();
        var x = req?.X ?? 3.5;
        var y = req?.Y ?? 6.2;

        var presence = _coop.GetByUserId(userId);
        if (presence != null)
        {
            presence.MapZone = scene;
            presence.X = x;
            presence.Y = y;
            await _hub.Clients.Client(presence.ConnectionId).SendAsync("GmForceTeleport", new
            {
                scene,
                x,
                y,
                by = CurrentUsername,
                reason = string.IsNullOrWhiteSpace(req?.Reason) ? "Quản trị viên hỗ trợ dịch chuyển về vị trí an toàn" : req.Reason.Trim()
            }, ct);
        }
        await RecordAuditAsync("GM_TELEPORT", target.Username, $"Dịch chuyển cứu kẹt → {scene} ({x:0.0}, {y:0.0})", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { ok = true, deliveredRealtime = presence != null, scene, x, y });
    }

    [HttpPost("api/admin/gm/pvp-rooms/{roomId}/close"), Authorize]
    public async Task<IActionResult> ForceClosePvpRoom(string roomId, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Moderator);
        var (closed, conns, roomName) = _pvp.ForceCloseRoom(roomId);
        if (!closed)
            throw new DomainException("Phòng PvP không tồn tại hoặc đã đóng.", "PVP_ROOM_NOT_FOUND", 404);

        foreach (var cid in conns)
        {
            await _hub.Clients.Client(cid).SendAsync("GmWarning", new
            {
                from = CurrentUsername,
                fromRole = "GM",
                message = $"Phòng PvP [{roomName ?? roomId}] đã được Quản trị viên đóng lại.",
                atUtc = DateTime.UtcNow
            }, ct);
        }
        await _hub.Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms(), ct);
        await RecordAuditAsync("GM_CLOSE_PVP_ROOM", roomId, $"Ép đóng phòng PvP '{roomName ?? roomId}' ({conns.Count} người chơi)", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { closed = true, roomId });
    }

    // ==================== 4. THÔNG BÁO TOÀN SERVER & BẢO TRÌ HẸN GIỜ ====================
    [HttpPost("api/admin/gm/broadcast"), Authorize]
    public async Task<IActionResult> BroadcastAll([FromBody] GmBroadcastDto req, CancellationToken ct)
    {
        var role = await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var msg = (req?.Message ?? "").Trim();
        if (string.IsNullOrWhiteSpace(msg))
            throw new DomainException("Nội dung thông báo không được để trống.", "EMPTY_BROADCAST", 400);

        await _hub.Clients.All.SendAsync("GmBroadcast", new
        {
            from = CurrentUsername,
            fromRole = role,
            type = string.IsNullOrWhiteSpace(req?.Type) ? "info" : req.Type.Trim(),
            message = msg,
            atUtc = DateTime.UtcNow
        }, ct);

        await RecordAuditAsync("GM_BROADCAST", "ALL_PLAYERS", msg, ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { sent = true });
    }

    [HttpPost("api/admin/gm/maintenance/schedule"), Authorize]
    public async Task<IActionResult> ScheduleMaintenance([FromBody] GmScheduleMaintenanceDto req, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin);
        var info = _runtime.SetScheduledMaintenance(req?.DelayMinutes ?? 10, req?.Reason ?? "", CurrentUsername);
        await _hub.Clients.All.SendAsync("MaintenanceCountdown", new
        {
            active = true,
            scheduledAtUtc = info.ScheduledAtUtc,
            reason = info.Reason,
            scheduledBy = info.ScheduledBy
        }, ct);
        await RecordAuditAsync("SCHEDULE_MAINTENANCE", "SERVER", $"Hẹn bảo trì sau {req?.DelayMinutes ?? 10} phút | Lý do: {info.Reason}", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(info);
    }

    [HttpDelete("api/admin/gm/maintenance/schedule"), Authorize]
    public async Task<IActionResult> CancelMaintenance(CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin);
        _runtime.CancelScheduledMaintenance();
        await _hub.Clients.All.SendAsync("MaintenanceCountdown", new { active = false }, ct);
        await RecordAuditAsync("CANCEL_MAINTENANCE", "SERVER", "Hủy lịch bảo trì hẹn giờ", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { cancelled = true });
    }

    // ==================== 5. HÒM THƯ QUÀ TẶNG & BÙ ĐẮP (MAILBOX) ====================
    [HttpPost("api/admin/gm/mail/send"), Authorize]
    public async Task<IActionResult> SendMail([FromBody] GmSendMailDto req, CancellationToken ct)
    {
        var role = await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var mode = (req?.TargetMode ?? "single").Trim().ToLowerInvariant();
        var gold = Math.Clamp(req?.GoldReward ?? 0, 0, 500000);
        var exp = Math.Clamp(req?.ExpReward ?? 0, 0, 100000);
        var itemQty = Math.Clamp(req?.ItemQty ?? 0, 0, 99);
        var seedQty = Math.Clamp(req?.SeedQty ?? 0, 0, 99);

        // Hạn mức bảo vệ cho Editor
        if (role == AdminRbac.Editor)
        {
            if (mode == "all")
                throw new DomainException("Vai trò Editor không được phép gửi quà toàn server! (Chỉ SP.Admin / SuperAdmin)", "EDITOR_MAIL_LIMIT", 403);
            if (gold > 5000 || exp > 1000)
                throw new DomainException("Editor chỉ được gửi tối đa 5.000 Vàng và 1.000 EXP mỗi thư!", "EDITOR_MAIL_LIMIT", 403);
        }

        List<User> recipients;
        if (mode == "all")
        {
            if (!string.Equals(req?.ConfirmText?.Trim(), "SEND_ALL", StringComparison.Ordinal))
                throw new DomainException("Gửi quà toàn server yêu cầu nhập chính xác từ khóa xác nhận 'SEND_ALL'!", "CONFIRM_REQUIRED", 400);
            recipients = await _db.Users.AsNoTracking().Where(u => !u.IsBanned).ToListAsync(ct);
        }
        else
        {
            var q = (req?.TargetUsername ?? "").Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(q))
                throw new DomainException("Vui lòng nhập Username hoặc tên ingame người nhận.", "INVALID_TARGET", 400);
            var u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Username.ToLower() == q, ct);
            if (u == null)
            {
                var h = await _db.HeroProfiles.AsNoTracking().FirstOrDefaultAsync(x => x.DisplayName.ToLower() == q, ct);
                if (h != null) u = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == h.UserId, ct);
            }
            if (u == null)
                throw new DomainException($"Không tìm thấy người chơi '{req?.TargetUsername}'!", "PLAYER_NOT_FOUND", 404);
            recipients = new List<User> { u };
        }

        var mails = recipients.Select(u => PlayerMail.Create(
            u.Id,
            $"{CurrentUsername} ({role})",
            req?.Title ?? "Quà từ Quản Trị Viên",
            req?.Body ?? "",
            gold,
            exp,
            req?.ItemCode,
            itemQty,
            req?.SeedKey,
            seedQty
        )).ToList();

        await _db.PlayerMails.AddRangeAsync(mails, ct);
        await RecordAuditAsync(
            "GM_SEND_MAIL",
            mode == "all" ? $"ALL ({mails.Count} TK)" : recipients[0].Username,
            $"Thư '{req?.Title}' | +{gold}G, +{exp}EXP, Item={req?.ItemCode ?? "-"}x{itemQty}, Seed={req?.SeedKey ?? "-"}x{seedQty}",
            ct
        );
        await _db.SaveChangesAsync(ct);

        // Thông báo realtime cho các người nhận đang online
        foreach (var m in mails)
        {
            var p = _coop.GetByUserId(m.UserId);
            if (p != null)
            {
                await _hub.Clients.Client(p.ConnectionId).SendAsync("NewMailReceived", new
                {
                    mailId = m.Id,
                    title = m.Title,
                    senderName = m.SenderName,
                    goldReward = m.GoldReward
                }, ct);
            }
        }

        return Ok(new { sent = true, count = mails.Count });
    }

    [HttpGet("api/mailbox"), Authorize]
    public async Task<IActionResult> GetMyMailbox(CancellationToken ct)
    {
        var uid = CurrentUserId;
        var list = await _db.PlayerMails.AsNoTracking()
            .Where(m => m.UserId == uid)
            .OrderBy(m => m.IsClaimed)
            .ThenByDescending(m => m.CreatedAtUtc)
            .Take(40)
            .Select(m => new
            {
                id = m.Id,
                senderName = m.SenderName,
                title = m.Title,
                body = m.Body,
                goldReward = m.GoldReward,
                expReward = m.ExpReward,
                itemCode = m.ItemCode,
                itemQty = m.ItemQty,
                seedKey = m.SeedKey,
                seedQty = m.SeedQty,
                isClaimed = m.IsClaimed,
                claimedAtUtc = m.ClaimedAtUtc,
                createdAtUtc = m.CreatedAtUtc
            })
            .ToListAsync(ct);

        return Ok(new { unreadCount = list.Count(x => !x.isClaimed), items = list });
    }

    [HttpPost("api/mailbox/{mailId:guid}/claim"), Authorize]
    public async Task<IActionResult> ClaimMail(Guid mailId, CancellationToken ct)
    {
        var uid = CurrentUserId;
        var mail = await _db.PlayerMails.FirstOrDefaultAsync(m => m.Id == mailId && m.UserId == uid, ct)
            ?? throw new DomainException("Không tìm thấy thư quà tặng!", "MAIL_NOT_FOUND", 404);
        if (mail.IsClaimed)
            throw new DomainException("Bạn đã nhận quà từ thư này rồi!", "MAIL_ALREADY_CLAIMED", 400);

        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == uid, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "PLAYER_NOT_FOUND", 404);

        if (mail.GoldReward > 0) hero.AddGold(mail.GoldReward);
        if (mail.ExpReward > 0) hero.AddExp(mail.ExpReward);

        if (!string.IsNullOrWhiteSpace(mail.ItemCode) && mail.ItemQty > 0)
        {
            var bi = await _db.BackpackItems.FirstOrDefaultAsync(x => x.UserId == uid && x.ItemCode == mail.ItemCode, ct);
            if (bi == null) await _db.BackpackItems.AddAsync(BackpackItem.Create(uid, mail.ItemCode, mail.ItemQty), ct);
            else bi.Add(mail.ItemQty);
        }

        if (!string.IsNullOrWhiteSpace(mail.SeedKey) && mail.SeedQty > 0)
        {
            var ci = await _db.CropInventories.FirstOrDefaultAsync(x => x.UserId == uid && x.CropKey == mail.SeedKey, ct);
            if (ci == null) await _db.CropInventories.AddAsync(CropInventory.Create(uid, mail.SeedKey, seeds: mail.SeedQty, produce: 0), ct);
            else ci.AddSeeds(mail.SeedQty);
        }

        mail.MarkClaimed();
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            claimed = true,
            goldReward = mail.GoldReward,
            expReward = mail.ExpReward,
            itemCode = mail.ItemCode,
            itemQty = mail.ItemQty,
            seedKey = mail.SeedKey,
            seedQty = mail.SeedQty,
            newGold = hero.Gold,
            newLevel = hero.Level,
            newExp = hero.Exp
        });
    }

    // ==================== 6. SỰ KIỆN THEO KHUNG GIỜ (GAME EVENTS) ====================
    [HttpGet("api/events/active"), AllowAnonymous]
    public async Task<IActionResult> GetActiveEvents(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var active = await _db.GameEvents.AsNoTracking()
            .Where(e => e.IsActive && e.StartsAtUtc <= now && e.EndsAtUtc >= now)
            .OrderBy(e => e.EndsAtUtc)
            .ToListAsync(ct);
        return Ok(new { items = active, scheduledMaintenance = _runtime.GetScheduledMaintenance() });
    }

    [HttpGet("api/admin/gm/events"), Authorize]
    public async Task<IActionResult> ListEvents(CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var list = await _db.GameEvents.AsNoTracking()
            .OrderByDescending(e => e.CreatedAtUtc)
            .Take(50)
            .ToListAsync(ct);
        return Ok(new { items = list });
    }

    [HttpPost("api/admin/gm/events"), Authorize]
    public async Task<IActionResult> CreateEvent([FromBody] GmCreateEventDto req, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var start = req?.StartsAtUtc ?? DateTime.UtcNow;
        var end = req?.EndsAtUtc ?? start.AddHours(24);
        var ev = GameEvent.Create(req?.Title ?? "", req?.EventType ?? "DOUBLE_GOLD", req?.Multiplier ?? 2.0, req?.Description ?? "", start, end, CurrentUsername);
        await _db.GameEvents.AddAsync(ev, ct);
        await RecordAuditAsync("CREATE_EVENT", ev.EventType, $"Tạo sự kiện '{ev.Title}' (x{ev.Multiplier:0.##}) đến {ev.EndsAtUtc:yyyy-MM-dd HH:mm} UTC", ct);
        await _db.SaveChangesAsync(ct);

        await _hub.Clients.All.SendAsync("GmBroadcast", new
        {
            from = CurrentUsername,
            fromRole = "EVENT",
            type = "event",
            message = $"🎉 Sự kiện mới: {ev.Title} (x{ev.Multiplier:0.##}) đã mở!",
            atUtc = DateTime.UtcNow
        }, ct);

        return Ok(ev);
    }

    [HttpPut("api/admin/gm/events/{id:guid}/toggle"), Authorize]
    public async Task<IActionResult> ToggleEvent(Guid id, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var ev = await _db.GameEvents.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new DomainException("Không tìm thấy sự kiện.", "EVENT_NOT_FOUND", 404);
        ev.Toggle(!ev.IsActive);
        await RecordAuditAsync("TOGGLE_EVENT", ev.Title, $"Chuyển trạng thái sự kiện → {(ev.IsActive ? "BẬT" : "TẮT")}", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(ev);
    }

    [HttpDelete("api/admin/gm/events/{id:guid}"), Authorize]
    public async Task<IActionResult> DeleteEvent(Guid id, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin, AdminRbac.Editor);
        var ev = await _db.GameEvents.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new DomainException("Không tìm thấy sự kiện.", "EVENT_NOT_FOUND", 404);
        _db.GameEvents.Remove(ev);
        await RecordAuditAsync("DELETE_EVENT", ev.Title, "Xóa sự kiện hệ thống", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { deleted = true, id });
    }

    // ==================== 7. SỨC KHỎE HỆ THỐNG, CẢNH BÁO BẤT THƯỜNG & HOÀN TÁC (UNDO 10 PHÚT) ====================
    [HttpGet("api/admin/gm/health"), Authorize]
    public async Task<IActionResult> GetSystemHealth(CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin);
        var proc = Process.GetCurrentProcess();
        var recentLogs = _serverLogs.GetLatest(null, 100);
        var errorCount = recentLogs.Count(l => string.Equals(l.Level, "ERROR", StringComparison.OrdinalIgnoreCase));

        // Cảnh báo bất thường: tài khoản không phải Admin nhưng Vàng > 25,000 ở Level <= 5
        var roleMap = await AdminRbac.GetRoleMapAsync(_db, ct);
        var suspectsRaw = await (
            from u in _db.Users.AsNoTracking()
            join h in _db.HeroProfiles.AsNoTracking() on u.Id equals h.UserId
            where h.Gold >= 25000 && h.Level <= 8
            orderby h.Gold descending
            select new { u.Id, u.Username, h.DisplayName, h.Level, h.Gold, h.UnlockedStage }
        ).Take(20).ToListAsync(ct);

        var anomalies = suspectsRaw
            .Where(x => !roleMap.ContainsKey(x.Username))
            .Take(10)
            .Select(x => new
            {
                userId = x.Id,
                username = x.Username,
                displayName = x.DisplayName,
                level = x.Level,
                gold = x.Gold,
                reason = $"Vàng cao bất thường ({x.Gold:N0}G ở Lv.{x.Level})"
            })
            .ToList();

        return Ok(new
        {
            uptimeMinutes = Math.Round((DateTime.UtcNow - _runtime.StartedAtUtc).TotalMinutes, 1),
            startedAtUtc = _runtime.StartedAtUtc,
            memoryMb = Math.Round(proc.WorkingSet64 / (1024.0 * 1024.0), 1),
            signalrOnline = _coop.GetAllOnline().Count,
            activePvpRooms = _pvp.GetRoomCount(),
            activeCoopBattles = _coop.GetActiveBattleRoomCount(),
            recentErrorCount = errorCount,
            scheduledMaintenance = _runtime.GetScheduledMaintenance(),
            anomalies,
            activeUndos = _runtime.ListActiveUndos()
        });
    }

    [HttpPost("api/admin/gm/undo/{undoId}"), Authorize]
    public async Task<IActionResult> UndoPlayerEdit(string undoId, CancellationToken ct)
    {
        await AdminRbac.EnsureRoleAsync(_db, CurrentUsername, ct, AdminRbac.SpAdmin, AdminRbac.SuperAdmin);
        if (!_runtime.TryTakeUndo(undoId, out var snap) || snap == null)
            throw new DomainException("Bản ghi hoàn tác đã hết hạn (>10 phút) hoặc đã được sử dụng!", "UNDO_EXPIRED", 404);

        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == snap.TargetUserId, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ người chơi.", "PLAYER_NOT_FOUND", 404);

        hero.SyncCoreStats(
            snap.OldLevel,
            snap.OldExp,
            snap.OldGold,
            snap.OldUnlockedStage,
            hero.Role,
            hero.UnlockedRolesJson,
            hero.LoadoutJson,
            hero.ActiveBagJson,
            hero.PosX,
            hero.PosY,
            hero.Facing
        );

        await RecordAuditAsync("GM_UNDO_EDIT", snap.TargetUsername, $"Hoàn tác sửa đổi [{snap.UndoId}] → Gold={snap.OldGold}, Lv={snap.OldLevel}, Stage={snap.OldUnlockedStage}", ct);
        await _db.SaveChangesAsync(ct);
        return Ok(new { undone = true, targetUsername = snap.TargetUsername, gold = hero.Gold, level = hero.Level });
    }
}

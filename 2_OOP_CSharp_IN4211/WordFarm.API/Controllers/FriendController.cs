// ============================================================================
// FriendController.cs — API Hệ Thống Kết Bạn cho Co-op Multiplayer
// (Tìm người chơi, Gửi lời mời, Chấp nhận / Từ chối, Xóa bạn, Xem trạng thái Online)
// ============================================================================
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Hubs;
using WordFarm.API.Services;
using WordFarm.Domain.Entities;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

[ApiController]
[Route("api/friends")]
[Authorize]
public sealed class FriendController : ControllerBase
{
    private readonly WordFarmDbContext _db;
    private readonly CoopWorldService _coop;
    private readonly IHubContext<CoopHub> _hub;

    public FriendController(WordFarmDbContext db, CoopWorldService coop, IHubContext<CoopHub> hub)
    {
        _db = db;
        _coop = coop;
        _hub = hub;
    }

    private Guid GetUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    [HttpGet]
    public async Task<IActionResult> GetFriends()
    {
        var meId = GetUserId();
        if (meId == Guid.Empty) return Unauthorized();

        var rows = await _db.Friendships.AsNoTracking()
            .Where(f => f.RequesterId == meId || f.AddresseeId == meId)
            .OrderByDescending(f => f.UpdatedAtUtc)
            .ToListAsync();

        var otherIds = rows.Select(r => r.RequesterId == meId ? r.AddresseeId : r.RequesterId).Distinct().ToList();
        var users = await _db.Users.AsNoTracking().Where(u => otherIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id);
        var heroes = await _db.HeroProfiles.AsNoTracking().Where(h => otherIds.Contains(h.UserId)).ToDictionaryAsync(h => h.UserId);

        object BuildDto(Friendship f, Guid otherId)
        {
            users.TryGetValue(otherId, out var u);
            heroes.TryGetValue(otherId, out var h);
            var online = _coop.GetByUserId(otherId);
            var worldCount = online != null ? _coop.GetWorldMembers(otherId).Count : 0;
            return new
            {
                friendshipId = f.Id,
                userId = otherId,
                gameId = otherId.ToString("N")[..8].ToUpperInvariant(),
                username = u?.Username ?? "unknown",
                displayName = h?.DisplayName ?? u?.Username ?? "Nông Dân",
                role = online?.Role ?? h?.Role.ToString() ?? "Farmer",
                level = online?.Level ?? h?.Level ?? 1,
                isOnline = online != null,
                allowJoin = online?.AllowJoin ?? false,
                inBattle = online?.InBattle ?? false,
                isHostingOwnWorld = online != null && online.WorldHostUserId == otherId,
                worldMembersCount = worldCount,
                status = f.Status,
                createdAtUtc = f.CreatedAtUtc
            };
        }

        var friends = rows
            .Where(r => r.Status == "Accepted")
            .Select(r => BuildDto(r, r.RequesterId == meId ? r.AddresseeId : r.RequesterId))
            .ToList();

        var incoming = rows
            .Where(r => r.Status == "Pending" && r.AddresseeId == meId)
            .Select(r => BuildDto(r, r.RequesterId))
            .ToList();

        var outgoing = rows
            .Where(r => r.Status == "Pending" && r.RequesterId == meId)
            .Select(r => BuildDto(r, r.AddresseeId))
            .ToList();

        return Ok(new { friends, incomingRequests = incoming, outgoingRequests = outgoing });
    }

    [HttpGet("search")]
    public async Task<IActionResult> SearchPlayers([FromQuery] string q = "")
    {
        var meId = GetUserId();
        if (meId == Guid.Empty) return Unauthorized();

        var kw = (q ?? string.Empty).Trim().TrimStart('#').ToLowerInvariant();
        if (kw.Length < 2) return Ok(new { items = Array.Empty<object>() });

        // Tìm theo Tên In-Game (DisplayName), ID Game (8 ký tự đầu hoặc full GUID), hoặc Username
        var matchingHeroUserIds = await _db.HeroProfiles.AsNoTracking()
            .Where(h => h.UserId != meId && h.DisplayName.ToLower().Contains(kw))
            .Select(h => h.UserId)
            .Take(20)
            .ToListAsync();

        var isHexLike = kw.Replace("-", "").All(c => (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'));
        var kwNoDash = kw.Replace("-", "");

        var baseUsers = await _db.Users.AsNoTracking()
            .Where(u => u.Id != meId && !u.IsBanned &&
                (matchingHeroUserIds.Contains(u.Id) || u.Username.ToLower().Contains(kw)))
            .OrderBy(u => u.Username)
            .Take(15)
            .ToListAsync();

        if (isHexLike && kwNoDash.Length >= 4 && baseUsers.Count < 12)
        {
            var allActive = await _db.Users.AsNoTracking()
                .Where(u => u.Id != meId && !u.IsBanned)
                .Select(u => new { u.Id, u.Username })
                .ToListAsync();
            var idMatches = allActive
                .Where(u => u.Id.ToString("N").StartsWith(kwNoDash, StringComparison.OrdinalIgnoreCase))
                .Select(u => u.Id)
                .Except(baseUsers.Select(x => x.Id))
                .Take(12 - baseUsers.Count)
                .ToList();
            if (idMatches.Count > 0)
            {
                var extraUsers = await _db.Users.AsNoTracking()
                    .Where(u => idMatches.Contains(u.Id))
                    .ToListAsync();
                baseUsers.AddRange(extraUsers);
            }
        }

        var candidates = baseUsers.Take(12).ToList();

        var ids = candidates.Select(u => u.Id).ToList();
        var heroes = await _db.HeroProfiles.AsNoTracking()
            .Where(h => ids.Contains(h.UserId))
            .ToDictionaryAsync(h => h.UserId);

        var relations = await _db.Friendships.AsNoTracking()
            .Where(f => (f.RequesterId == meId && ids.Contains(f.AddresseeId)) ||
                        (f.AddresseeId == meId && ids.Contains(f.RequesterId)))
            .ToListAsync();

        var items = candidates.Select(u =>
        {
            heroes.TryGetValue(u.Id, out var h);
            var rel = relations.FirstOrDefault(r => r.RequesterId == u.Id || r.AddresseeId == u.Id);
            string relStatus = "None";
            if (rel != null)
            {
                if (rel.Status == "Accepted") relStatus = "Accepted";
                else if (rel.RequesterId == meId) relStatus = "PendingOut";
                else relStatus = "PendingIn";
            }
            var online = _coop.GetByUserId(u.Id);
            return new
            {
                userId = u.Id,
                gameId = u.Id.ToString("N")[..8].ToUpperInvariant(),
                username = u.Username,
                displayName = h?.DisplayName ?? u.Username,
                role = online?.Role ?? h?.Role.ToString() ?? "Farmer",
                level = online?.Level ?? h?.Level ?? 1,
                isOnline = online != null,
                relationStatus = relStatus,
                friendshipId = rel?.Id
            };
        }).ToList();

        return Ok(new { items });
    }

    public sealed record FriendRequestDto(Guid? TargetUserId, string? TargetUsername);

    [HttpPost("request")]
    public async Task<IActionResult> SendRequest([FromBody] FriendRequestDto dto)
    {
        var meId = GetUserId();
        if (meId == Guid.Empty) return Unauthorized();

        User? target = null;
        if (dto.TargetUserId.HasValue && dto.TargetUserId.Value != Guid.Empty)
            target = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == dto.TargetUserId.Value);
        else if (!string.IsNullOrWhiteSpace(dto.TargetUsername))
        {
            var uname = dto.TargetUsername.Trim().ToLowerInvariant();
            target = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Username.ToLower() == uname);
        }

        if (target == null) return NotFound(new { detail = "Không tìm thấy người chơi này!" });
        if (target.Id == meId) return BadRequest(new { detail = "Bạn không thể tự kết bạn với chính mình!" });

        var existing = await _db.Friendships.FirstOrDefaultAsync(f =>
            (f.RequesterId == meId && f.AddresseeId == target.Id) ||
            (f.RequesterId == target.Id && f.AddresseeId == meId));

        if (existing != null)
        {
            if (existing.Status == "Accepted")
                return Ok(new { status = "Accepted", message = $"Bạn và {target.Username} đã là bạn bè!" });

            // Nếu đối phương đã gửi lời mời trước -> tự động chấp nhận luôn!
            if (existing.RequesterId == target.Id)
            {
                existing.Accept();
                await _db.SaveChangesAsync();
                var targetOnline = _coop.GetByUserId(target.Id);
                if (targetOnline != null)
                {
                    await _hub.Clients.Client(targetOnline.ConnectionId).SendAsync("FriendUpdated", new
                    {
                        message = $"🎉 Đã trở thành bạn bè! Giờ bạn có thể xin vào thế giới của nhau."
                    });
                }
                return Ok(new { status = "Accepted", message = $"🎉 Đã kết bạn thành công với {target.Username}!" });
            }

            return Ok(new { status = "PendingOut", message = $"Bạn đã gửi lời mời kết bạn cho {target.Username} trước đó rồi!" });
        }

        var friendship = Friendship.CreatePending(meId, target.Id);
        _db.Friendships.Add(friendship);
        await _db.SaveChangesAsync();

        var meHero = await _db.HeroProfiles.AsNoTracking().FirstOrDefaultAsync(h => h.UserId == meId);
        var onlineTarget = _coop.GetByUserId(target.Id);
        if (onlineTarget != null)
        {
            await _hub.Clients.Client(onlineTarget.ConnectionId).SendAsync("FriendRequestReceived", new
            {
                friendshipId = friendship.Id,
                fromDisplayName = meHero?.DisplayName ?? User.Identity?.Name ?? "Người chơi"
            });
        }

        return Ok(new { status = "PendingOut", friendshipId = friendship.Id, message = $"📨 Đã gửi lời mời kết bạn tới {target.Username}!" });
    }

    public sealed record FriendRespondDto(Guid FriendshipId, bool Accept);

    [HttpPost("respond")]
    public async Task<IActionResult> RespondRequest([FromBody] FriendRespondDto dto)
    {
        var meId = GetUserId();
        if (meId == Guid.Empty) return Unauthorized();

        var f = await _db.Friendships.FirstOrDefaultAsync(x => x.Id == dto.FriendshipId && x.AddresseeId == meId);
        if (f == null) return NotFound(new { detail = "Không tìm thấy lời mời kết bạn!" });

        if (!dto.Accept)
        {
            _db.Friendships.Remove(f);
            await _db.SaveChangesAsync();
            return Ok(new { status = "Declined", message = "Đã từ chối lời mời kết bạn." });
        }

        f.Accept();
        await _db.SaveChangesAsync();

        var requesterOnline = _coop.GetByUserId(f.RequesterId);
        if (requesterOnline != null)
        {
            await _hub.Clients.Client(requesterOnline.ConnectionId).SendAsync("FriendUpdated", new
            {
                message = "🎉 Lời mời kết bạn của bạn đã được chấp nhận!"
            });
        }

        return Ok(new { status = "Accepted", message = "🎉 Đã chấp nhận kết bạn! Giờ hai bạn có thể xin vào thế giới của nhau." });
    }

    [HttpDelete("{targetUserId:guid}")]
    public async Task<IActionResult> RemoveFriend(Guid targetUserId)
    {
        var meId = GetUserId();
        if (meId == Guid.Empty) return Unauthorized();

        var f = await _db.Friendships.FirstOrDefaultAsync(x =>
            (x.RequesterId == meId && x.AddresseeId == targetUserId) ||
            (x.RequesterId == targetUserId && x.AddresseeId == meId));

        if (f == null) return NotFound(new { detail = "Không tìm thấy quan hệ bạn bè." });
        _db.Friendships.Remove(f);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã hủy kết bạn / thu hồi lời mời." });
    }
}

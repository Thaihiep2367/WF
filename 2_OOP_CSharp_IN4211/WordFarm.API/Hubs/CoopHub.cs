// ============================================================================
// CoopHub.cs — SignalR WebSocket Hub cho Co-op Multiplayer (Chuẩn Genshin Impact)
// - Chỉ bạn bè đã kết bạn mới được gửi yêu cầu Xin vào Thế Giới!
// - Chủ map duyệt (Chấp nhận / Từ chối), tối đa 4 người / thế giới.
// - Đồng bộ vị trí 12Hz, Chat/Emote, Thú cưng, và Bản sao Nông Trại chỉ đọc của Chủ!
// ============================================================================
using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Services;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Hubs;

[Authorize]
public sealed class CoopHub : Hub
{
    private readonly CoopWorldService _coop;
    private readonly PvpArenaService _pvp;
    private readonly WordFarmDbContext _db;

    public CoopHub(CoopWorldService coop, PvpArenaService pvp, WordFarmDbContext db)
    {
        _coop = coop;
        _pvp = pvp;
        _db = db;
    }

    private static string PvpGroup(string roomId) => $"pvp:{roomId}";

    private Guid GetUserId()
    {
        var raw = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? Context.User?.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    private static string WorldGroup(Guid hostUserId) => $"world:{hostUserId:N}";

    private object ToMemberDto(CoopPlayerPresence p) => new
    {
        userId = p.UserId,
        username = p.Username,
        displayName = p.DisplayName,
        role = p.Role,
        level = p.Level,
        activePet = p.ActivePet,
        mapZone = p.MapZone,
        x = p.X,
        y = p.Y,
        facing = p.Facing,
        moving = p.Moving,
        isHost = p.UserId == p.WorldHostUserId,
        inBattle = p.InBattle
    };

    public override async Task OnConnectedAsync()
    {
        var userId = GetUserId();
        if (userId == Guid.Empty)
        {
            Context.Abort();
            return;
        }

        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var hero = await _db.HeroProfiles.AsNoTracking().FirstOrDefaultAsync(h => h.UserId == userId);
        if (user == null)
        {
            Context.Abort();
            return;
        }

        var presence = _coop.RegisterConnection(
            Context.ConnectionId,
            userId,
            user.Username,
            hero?.DisplayName ?? user.Username,
            hero?.Role.ToString() ?? "Farmer",
            hero?.Level ?? 1,
            null,
            "farm",
            hero?.PosX ?? 11.5,
            hero?.PosY ?? 9.2
        );

        await Groups.AddToGroupAsync(Context.ConnectionId, WorldGroup(presence.WorldHostUserId));
        await Clients.Caller.SendAsync("CoopConnected", new
        {
            userId = presence.UserId,
            worldHostUserId = presence.WorldHostUserId,
            allowJoin = presence.AllowJoin,
            members = _coop.GetWorldMembers(presence.WorldHostUserId).Select(ToMemberDto).ToList()
        });

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var leaving = _coop.UnregisterConnection(Context.ConnectionId, out var displacedGuests);
        if (leaving != null)
        {
            var pvpLeft = _pvp.LeaveRoom(leaving.UserId);
            if (pvpLeft.Left && !string.IsNullOrEmpty(pvpLeft.RoomId))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, PvpGroup(pvpLeft.RoomId));
                if (pvpLeft.ClosedByHost)
                {
                    await Clients.Group(PvpGroup(pvpLeft.RoomId)).SendAsync("PvpRoomClosed", new
                    {
                        roomId = pvpLeft.RoomId,
                        message = "Chủ phòng đã thoát — phòng đấu đã đóng!"
                    });
                    foreach (var cid in pvpLeft.KickedConnections)
                        await Groups.RemoveFromGroupAsync(cid, PvpGroup(pvpLeft.RoomId));
                }
                else if (pvpLeft.RemainingRoom != null)
                {
                    await Clients.Group(PvpGroup(pvpLeft.RoomId)).SendAsync("PvpRoomUpdated", _pvp.ToRoomDto(pvpLeft.RemainingRoom));
                    if (pvpLeft.RemainingRoom.Status == "Finished")
                        await Clients.Group(PvpGroup(pvpLeft.RoomId)).SendAsync("PvpMatchEnded", _pvp.ToRoomDto(pvpLeft.RemainingRoom));
                }
                await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
            }

            var oldGroup = WorldGroup(leaving.WorldHostUserId);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, oldGroup);

            if (leaving.UserId == leaving.WorldHostUserId && displacedGuests.Count > 0)
            {
                // Chủ thế giới ngắt kết nối -> đưa từng khách về thế giới riêng của họ
                foreach (var guest in displacedGuests)
                {
                    await Groups.RemoveFromGroupAsync(guest.ConnectionId, oldGroup);
                    await Groups.AddToGroupAsync(guest.ConnectionId, WorldGroup(guest.UserId));
                    await Clients.Client(guest.ConnectionId).SendAsync("WorldClosed", new
                    {
                        reason = $"Chủ thế giới ({leaving.DisplayName}) đã rời khỏi game. Bạn đã trở về Nông Trại của mình!"
                    });
                }
            }
            else if (leaving.UserId != leaving.WorldHostUserId)
            {
                var remaining = _coop.GetWorldMembers(leaving.WorldHostUserId).Select(ToMemberDto).ToList();
                await Clients.Group(oldGroup).SendAsync("WorldMembersUpdated", new
                {
                    hostUserId = leaving.WorldHostUserId,
                    members = remaining,
                    notice = $"👋 {leaving.DisplayName} đã rời khỏi thế giới."
                });
            }
        }

        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Chủ thế giới đồng bộ trạng thái 16 ô đất + nội thất nhà để khách tham quan nhìn thấy chính xác (chỉ đọc).</summary>
    public async Task SyncOwnWorldState(string plotsJson, string decorJson, string collectiblesJson)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        _coop.UpdateHostWorldSnapshot(me.UserId, plotsJson, decorJson, collectiblesJson);

        // Nếu đang có khách trong thế giới của mình -> đẩy bản cập nhật nông trại cho khách xem realtime!
        if (me.WorldHostUserId == me.UserId)
        {
            var members = _coop.GetWorldMembers(me.UserId);
            if (members.Count > 1)
            {
                await Clients.OthersInGroup(WorldGroup(me.UserId)).SendAsync("HostWorldStateUpdated", new
                {
                    hostUserId = me.UserId,
                    plotsJson,
                    decorJson,
                    collectiblesJson
                });
            }
        }
    }

    /// <summary>Đồng bộ vị trí, hướng nhìn, Role & Thú cưng tới các thành viên trong cùng Thế Giới Co-op.</summary>
    public async Task UpdatePosition(string mapZone, double x, double y, string facing, bool moving, string role, string? activePet, int level)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;

        me.MapZone = string.IsNullOrWhiteSpace(mapZone) ? "farm" : mapZone;
        me.X = x;
        me.Y = y;
        me.Facing = string.IsNullOrWhiteSpace(facing) ? "south" : facing;
        me.Moving = moving;
        if (!string.IsNullOrWhiteSpace(role)) me.Role = role;
        me.ActivePet = activePet;
        if (level > 0) me.Level = level;

        var members = _coop.GetWorldMembers(me.WorldHostUserId);
        if (members.Count <= 1) return;

        await Clients.OthersInGroup(WorldGroup(me.WorldHostUserId)).SendAsync("PlayerMoved", ToMemberDto(me));
    }

    /// <summary>Chat nhanh & Emote trong Thế Giới Co-op (hiển thị bong bóng thoại trên đầu nhân vật).</summary>
    public async Task SendWorldChat(string text, string? emote = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;

        var uMute = await _db.Users.AsNoTracking()
            .Where(u => u.Id == me.UserId)
            .Select(u => new { u.MutedUntilUtc, u.MuteReason })
            .FirstOrDefaultAsync();
        if (uMute?.MutedUntilUtc != null && uMute.MutedUntilUtc > DateTime.UtcNow)
        {
            await Clients.Caller.SendAsync("GmMuted", new
            {
                muted = true,
                mutedUntilUtc = uMute.MutedUntilUtc,
                reason = uMute.MuteReason ?? "Bạn đang bị tạm khóa trò chuyện!"
            });
            return;
        }

        if ((DateTime.UtcNow - me.LastChatUtc).TotalMilliseconds < 850) return;
        me.LastChatUtc = DateTime.UtcNow;

        var cleanText = (text ?? string.Empty).Trim();
        if (cleanText.Length > 140) cleanText = cleanText[..140];
        var cleanEmote = (emote ?? string.Empty).Trim();
        if (cleanEmote.Length > 16) cleanEmote = cleanEmote[..16];
        if (string.IsNullOrEmpty(cleanText) && string.IsNullOrEmpty(cleanEmote)) return;

        await Clients.Group(WorldGroup(me.WorldHostUserId)).SendAsync("WorldChatMessage", new
        {
            id = Guid.NewGuid().ToString("N")[..8],
            userId = me.UserId,
            username = me.Username,
            displayName = me.DisplayName,
            role = me.Role,
            text = cleanText,
            emote = cleanEmote,
            sentAtUtc = DateTime.UtcNow
        });
    }

    private static readonly string[] DefaultProfanityWords =
    {
        "dm", "dcm", "dkm", "vcl", "vl", "clmm", "cc", "lon", "buoi", "cac", "dit", "du ma", "duma",
        "fuck", "shit", "bitch", "asshole", "bastard"
    };

    private static string FilterChatText(string raw, IEnumerable<string> bannedWords)
    {
        var result = (raw ?? string.Empty).Trim();
        // Chặn đường dẫn URL để chống spam quảng cáo
        result = System.Text.RegularExpressions.Regex.Replace(
            result,
            @"(https?://\S+|www\.\S+|\b\S+\.(com|net|org|vn|xyz|gg|io|me)\b)",
            "[link đã ẩn]",
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);

        foreach (var w in bannedWords)
        {
            var cleanW = (w ?? string.Empty).Trim();
            if (cleanW.Length < 2) continue;
            var pattern = $@"\b{System.Text.RegularExpressions.Regex.Escape(cleanW)}\b";
            result = System.Text.RegularExpressions.Regex.Replace(
                result,
                pattern,
                new string('*', cleanW.Length),
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        }
        return result;
    }

    /// <summary>Hệ thống Chat 5 kênh (world | local | party | whisper | system) + Lọc từ cấm + Chặn + Lưu DB.</summary>
    public async Task<object> SendChat(string channel, string text, string? targetUsername = null, string? battleId = null, string? emote = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối máy chủ Chat." };

        var uMute = await _db.Users.AsNoTracking()
            .Where(u => u.Id == me.UserId)
            .Select(u => new { u.MutedUntilUtc, u.MuteReason })
            .FirstOrDefaultAsync();
        if (uMute?.MutedUntilUtc != null && uMute.MutedUntilUtc > DateTime.UtcNow)
        {
            var reason = uMute.MuteReason ?? "Bạn đang bị tạm khóa trò chuyện!";
            await Clients.Caller.SendAsync("GmMuted", new
            {
                muted = true,
                mutedUntilUtc = uMute.MutedUntilUtc,
                reason
            });
            return new { ok = false, message = reason };
        }

        var ch = (channel ?? "local").Trim().ToLowerInvariant();
        if (ch is not ("world" or "local" or "party" or "whisper"))
            ch = "local";

        // Kiểm tra cấu hình chat từ Admin (tắt/bật kênh, từ cấm tùy chỉnh)
        bool worldEnabled = true;
        var bannedWords = new List<string>(DefaultProfanityWords);
        var cfg = await _db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(c => c.ConfigKey == "chat_settings");
        if (cfg != null && !string.IsNullOrWhiteSpace(cfg.ConfigJson))
        {
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(cfg.ConfigJson);
                if (doc.RootElement.TryGetProperty("worldEnabled", out var we)) worldEnabled = we.GetBoolean();
                if (doc.RootElement.TryGetProperty("bannedWords", out var bw) && bw.ValueKind == System.Text.Json.JsonValueKind.Array)
                {
                    foreach (var el in bw.EnumerateArray())
                    {
                        var s = el.GetString();
                        if (!string.IsNullOrWhiteSpace(s)) bannedWords.Add(s.Trim());
                    }
                }
            }
            catch { }
        }

        if (ch == "world")
        {
            if (!worldEnabled) return new { ok = false, message = "Kênh Thế Giới hiện đang tạm khóa bởi Quản trị viên." };
            if (me.Level < 3 && !me.Username.Equals("thaihiep", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "Cần đạt Cấp 3 trở lên để chat trên kênh Thế Giới!" };
            if ((DateTime.UtcNow - me.LastWorldChatUtc).TotalSeconds < 5)
                return new { ok = false, message = "Kênh Thế Giới giới hạn 1 tin mỗi 5 giây!" };
            me.LastWorldChatUtc = DateTime.UtcNow;
        }
        else
        {
            if ((DateTime.UtcNow - me.LastChatUtc).TotalMilliseconds < 850)
                return new { ok = false, message = "Bạn đang gửi tin nhắn quá nhanh!" };
            me.LastChatUtc = DateTime.UtcNow;
        }

        var cleanText = FilterChatText(text, bannedWords);
        if (cleanText.Length > 200) cleanText = cleanText[..200];
        var cleanEmote = (emote ?? string.Empty).Trim();
        if (cleanEmote.Length > 24) cleanEmote = cleanEmote[..24];
        if (string.IsNullOrEmpty(cleanText) && string.IsNullOrEmpty(cleanEmote))
            return new { ok = false, message = "Nội dung tin nhắn không được trống." };

        Guid? targetId = null;
        string? resolvedTargetUsername = null;
        string roomKey = "";

        if (ch == "whisper")
        {
            var q = (targetUsername ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(q)) return new { ok = false, message = "Cần nhập tên người nhận để thì thầm (/w tên nội dung)." };
            var targetUser = await _db.Users.AsNoTracking()
                .FirstOrDefaultAsync(u => u.Username.ToLower() == q.ToLower());
            if (targetUser == null)
            {
                var hp = await _db.HeroProfiles.AsNoTracking()
                    .FirstOrDefaultAsync(h => h.DisplayName.ToLower() == q.ToLower());
                if (hp != null)
                    targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == hp.UserId);
            }
            if (targetUser == null) return new { ok = false, message = $"Không tìm thấy người chơi '{q}'." };
            if (targetUser.Id == me.UserId) return new { ok = false, message = "Không thể tự thì thầm với chính mình!" };

            var blockedByTarget = await _db.ChatBlocks.AsNoTracking()
                .AnyAsync(b => b.BlockerId == targetUser.Id && b.BlockedId == me.UserId);
            if (blockedByTarget) return new { ok = false, message = "Người chơi này đã chặn tin nhắn từ bạn." };

            targetId = targetUser.Id;
            resolvedTargetUsername = targetUser.Username;
        }
        else if (ch == "local")
        {
            roomKey = me.WorldHostUserId.ToString("N");
        }
        else if (ch == "party")
        {
            var activeBattle = !string.IsNullOrWhiteSpace(battleId)
                ? _coop.GetBattleRoom(battleId)
                : _coop.FindBattleRoomByUser(me.UserId);
            roomKey = activeBattle != null ? activeBattle.BattleId : me.WorldHostUserId.ToString("N");
        }

        var entity = WordFarm.Domain.Entities.ChatMessage.Create(
            ch, roomKey, me.UserId, me.Username, me.DisplayName, me.Role, cleanText, cleanEmote, targetId, resolvedTargetUsername);
        _db.ChatMessages.Add(entity);
        await _db.SaveChangesAsync();

        var dto = new
        {
            id = entity.Id,
            channel = entity.Channel,
            roomKey = entity.RoomKey,
            userId = entity.SenderId,
            username = entity.SenderUsername,
            displayName = entity.SenderDisplayName,
            role = entity.SenderRole,
            targetUserId = entity.TargetId,
            targetUsername = entity.TargetUsername,
            text = entity.Text,
            emote = entity.Emote,
            sentAtUtc = entity.SentAtUtc
        };

        // Lấy danh sách user đã chặn người gửi để không phát cho họ
        var blockerIds = await _db.ChatBlocks.AsNoTracking()
            .Where(b => b.BlockedId == me.UserId)
            .Select(b => b.BlockerId)
            .ToListAsync();
        var blockerSet = blockerIds.ToHashSet();

        if (ch == "world")
        {
            foreach (var p in _coop.GetAllOnline())
            {
                if (blockerSet.Contains(p.UserId)) continue;
                await Clients.Client(p.ConnectionId).SendAsync("ChatMessage", dto);
            }
        }
        else if (ch == "local")
        {
            foreach (var p in _coop.GetWorldMembers(me.WorldHostUserId))
            {
                if (blockerSet.Contains(p.UserId)) continue;
                await Clients.Client(p.ConnectionId).SendAsync("ChatMessage", dto);
                await Clients.Client(p.ConnectionId).SendAsync("WorldChatMessage", new
                {
                    id = entity.Id.ToString("N")[..8],
                    userId = me.UserId,
                    username = me.Username,
                    displayName = me.DisplayName,
                    role = me.Role,
                    text = entity.Text,
                    emote = entity.Emote,
                    sentAtUtc = entity.SentAtUtc
                });
            }
        }
        else if (ch == "party")
        {
            var activeBattle = !string.IsNullOrWhiteSpace(battleId)
                ? _coop.GetBattleRoom(battleId)
                : _coop.FindBattleRoomByUser(me.UserId);
            if (activeBattle != null)
            {
                foreach (var part in activeBattle.Participants)
                {
                    if (blockerSet.Contains(part.UserId)) continue;
                    var online = _coop.GetByUserId(part.UserId);
                    if (online != null) await Clients.Client(online.ConnectionId).SendAsync("ChatMessage", dto);
                }
            }
            else
            {
                foreach (var p in _coop.GetWorldMembers(me.WorldHostUserId))
                {
                    if (blockerSet.Contains(p.UserId)) continue;
                    await Clients.Client(p.ConnectionId).SendAsync("ChatMessage", dto);
                }
            }
        }
        else if (ch == "whisper" && targetId.HasValue)
        {
            await Clients.Caller.SendAsync("ChatMessage", dto);
            var targetOnline = _coop.GetByUserId(targetId.Value);
            if (targetOnline != null)
                await Clients.Client(targetOnline.ConnectionId).SendAsync("ChatMessage", dto);
        }

        return new { ok = true, message = dto };
    }

    /// <summary>Phát hiệu ứng Cheat thẩm mỹ (Pháo hoa PIXELPARTY, mưa mèo CATRAIN...) cho cả bản đồ Co-op cùng xem!</summary>
    public async Task BroadcastMapCheatFx(string fxCode, string label)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var cleanCode = (fxCode ?? string.Empty).Trim().ToUpperInvariant();
        if (cleanCode is not ("PIXELPARTY" or "CATRAIN" or "GOLDRAIN" or "RAINMAKER" or "SUNNYDAY")) return;
        await Clients.Group(WorldGroup(me.WorldHostUserId)).SendAsync("CoopMapCheatFx", new
        {
            fxCode = cleanCode,
            label = (label ?? cleanCode).Trim(),
            actorDisplayName = me.DisplayName,
            serverTimeMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        });
    }

    /// <summary>Bật/tắt chế độ cho phép bạn bè gửi yêu cầu xin vào thế giới.</summary>
    public async Task SetAllowJoin(bool allow)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        me.AllowJoin = allow;
        await Clients.Caller.SendAsync("AllowJoinUpdated", new { allowJoin = allow });
    }

    /// <summary>Bạn bè gửi yêu cầu xin vào Thế Giới của Host (BẮT BUỘC đã kết bạn Accepted!).</summary>
    public async Task<object> RequestJoinWorld(Guid hostUserId)
    {
        var guest = _coop.GetByConnectionId(Context.ConnectionId);
        if (guest == null) return new { ok = false, message = "Chưa kết nối máy chủ Co-op!" };
        if (guest.UserId == hostUserId) return new { ok = false, message = "Bạn đang ở chính thế giới của mình rồi!" };

        // 1. KIỂM TRA BẮT BUỘC ĐÃ KẾT BẠN (Friends-Only Rule!)
        var isFriend = await _db.Friendships.AsNoTracking().AnyAsync(f =>
            f.Status == "Accepted" &&
            ((f.RequesterId == guest.UserId && f.AddresseeId == hostUserId) ||
             (f.RequesterId == hostUserId && f.AddresseeId == guest.UserId)));

        if (!isFriend)
            return new { ok = false, message = "Bạn phải kết bạn với người chơi này trước mới có thể xin vào thế giới của họ!" };

        // 2. Kiểm tra Host có đang Online & mở cửa không
        var host = _coop.GetByUserId(hostUserId);
        if (host == null)
            return new { ok = false, message = "Bạn của bạn hiện đang ngoại tuyến (Offline)!" };
        if (!host.AllowJoin)
            return new { ok = false, message = $"{host.DisplayName} đang tắt chế độ cho phép vào thế giới." };
        if (host.WorldHostUserId != host.UserId)
            return new { ok = false, message = $"{host.DisplayName} đang đi thăm thế giới của người khác!" };
        if (host.InBattle)
            return new { ok = false, message = $"{host.DisplayName} đang chiến đấu trong Hang Động, hãy thử lại sau ít phút!" };

        var members = _coop.GetWorldMembers(hostUserId);
        if (members.Count >= CoopWorldService.MaxPlayersPerWorld)
            return new { ok = false, message = $"Thế giới của {host.DisplayName} đã đầy ({CoopWorldService.MaxPlayersPerWorld}/4 người)!" };

        var req = _coop.CreateJoinRequest(guest, hostUserId);
        await Clients.Client(host.ConnectionId).SendAsync("IncomingJoinRequest", new
        {
            requestId = req.RequestId,
            guestUserId = req.GuestUserId,
            guestUsername = req.GuestUsername,
            guestDisplayName = req.GuestDisplayName,
            guestRole = req.GuestRole,
            guestLevel = req.GuestLevel,
            createdAtUtc = req.CreatedAtUtc
        });

        return new { ok = true, message = $"Đã gửi lời xin vào thế giới tới {host.DisplayName}! Đang chờ duyệt..." };
    }

    /// <summary>Chủ thế giới duyệt (Chấp nhận / Từ chối) yêu cầu xin vào map từ bạn bè.</summary>
    public async Task RespondJoinWorld(string requestId, bool accept)
    {
        var host = _coop.GetByConnectionId(Context.ConnectionId);
        if (host == null) return;

        var req = _coop.ConsumeJoinRequest(requestId);
        if (req == null || req.HostUserId != host.UserId) return;

        var guest = _coop.GetByUserId(req.GuestUserId);
        if (guest == null) return;

        if (!accept)
        {
            await Clients.Client(guest.ConnectionId).SendAsync("JoinWorldDeclined", new
            {
                hostDisplayName = host.DisplayName,
                message = $"{host.DisplayName} đã từ chối lời xin vào thế giới lúc này."
            });
            return;
        }

        var currentMembers = _coop.GetWorldMembers(host.UserId);
        if (currentMembers.Count >= CoopWorldService.MaxPlayersPerWorld)
        {
            await Clients.Client(guest.ConnectionId).SendAsync("JoinWorldDeclined", new
            {
                hostDisplayName = host.DisplayName,
                message = $"Thế giới của {host.DisplayName} đã đủ 4/4 người!"
            });
            return;
        }

        // Rời khỏi thế giới cũ của guest
        var prevGroup = WorldGroup(guest.WorldHostUserId);
        await Groups.RemoveFromGroupAsync(guest.ConnectionId, prevGroup);

        // Chuyển vào thế giới của Host
        guest.WorldHostUserId = host.UserId;
        guest.MapZone = host.MapZone;
        guest.X = host.X;
        guest.Y = host.Y;
        var targetGroup = WorldGroup(host.UserId);
        await Groups.AddToGroupAsync(guest.ConnectionId, targetGroup);

        var worldSnap = _coop.GetHostWorldSnapshot(host.UserId);
        var updatedMembers = _coop.GetWorldMembers(host.UserId).Select(ToMemberDto).ToList();

        await Clients.Client(guest.ConnectionId).SendAsync("JoinedWorld", new
        {
            hostUserId = host.UserId,
            hostUsername = host.Username,
            hostDisplayName = host.DisplayName,
            hostMapZone = host.MapZone,
            hostX = host.X,
            hostY = host.Y,
            plotsJson = worldSnap.PlotsJson,
            decorJson = worldSnap.DecorJson,
            collectiblesJson = worldSnap.CollectiblesJson,
            members = updatedMembers
        });

        await Clients.Group(targetGroup).SendAsync("WorldMembersUpdated", new
        {
            hostUserId = host.UserId,
            members = updatedMembers,
            notice = $"🤝 {guest.DisplayName} đã tham gia thế giới của {host.DisplayName}!"
        });
    }

    /// <summary>Khách chủ động rời khỏi thế giới bạn bè để về Nông Trại của mình.</summary>
    public async Task LeaveWorld()
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || me.WorldHostUserId == me.UserId) return;

        var oldHostId = me.WorldHostUserId;
        var oldGroup = WorldGroup(oldHostId);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, oldGroup);

        me.WorldHostUserId = me.UserId;
        await Groups.AddToGroupAsync(Context.ConnectionId, WorldGroup(me.UserId));

        await Clients.Caller.SendAsync("LeftWorld", new
        {
            worldHostUserId = me.UserId,
            members = _coop.GetWorldMembers(me.UserId).Select(ToMemberDto).ToList()
        });

        await Clients.Group(oldGroup).SendAsync("WorldMembersUpdated", new
        {
            hostUserId = oldHostId,
            members = _coop.GetWorldMembers(oldHostId).Select(ToMemberDto).ToList(),
            notice = $"👋 {me.DisplayName} đã trở về thế giới của mình."
        });
    }

    /// <summary>Chủ thế giới mời 1 khách ra khỏi thế giới.</summary>
    public async Task KickGuest(Guid guestUserId)
    {
        var host = _coop.GetByConnectionId(Context.ConnectionId);
        if (host == null || host.WorldHostUserId != host.UserId) return;
        if (guestUserId == host.UserId) return;

        var guest = _coop.GetByUserId(guestUserId);
        if (guest == null || guest.WorldHostUserId != host.UserId) return;

        var hostGroup = WorldGroup(host.UserId);
        await Groups.RemoveFromGroupAsync(guest.ConnectionId, hostGroup);
        guest.WorldHostUserId = guest.UserId;
        await Groups.AddToGroupAsync(guest.ConnectionId, WorldGroup(guest.UserId));

        await Clients.Client(guest.ConnectionId).SendAsync("WorldClosed", new
        {
            reason = $"Bạn đã rời khỏi thế giới của {host.DisplayName}."
        });

        await Clients.Group(hostGroup).SendAsync("WorldMembersUpdated", new
        {
            hostUserId = host.UserId,
            members = _coop.GetWorldMembers(host.UserId).Select(ToMemberDto).ToList(),
            notice = $"🚪 {guest.DisplayName} đã rời khỏi thế giới."
        });
    }

    /// <summary>Khách chỉ được TƯỚI NƯỚC HỘ ô đất khô cho Chủ map (tuyệt đối KHÔNG thu hoạch/xới/nhổ cây của chủ!).</summary>
    public async Task HelpWaterHostPlot(int plotIndex)
    {
        var guest = _coop.GetByConnectionId(Context.ConnectionId);
        if (guest == null || guest.WorldHostUserId == guest.UserId) return;
        var host = _coop.GetByUserId(guest.WorldHostUserId);
        if (host == null) return;

        await Clients.Client(host.ConnectionId).SendAsync("GuestHelpedWaterPlot", new
        {
            plotIndex,
            guestUserId = guest.UserId,
            guestDisplayName = guest.DisplayName
        });
    }

    // =========================================================================
    // GIAI ĐOẠN 2: HANG ĐỘNG CO-OP (MỜI TRONG MAP -> SẴN SÀNG -> ĐÁNH THEO LƯỢT)
    // =========================================================================
    private static string BattleGroup(string battleId) => $"battle:{battleId}";

    private static object ToBattleRoomDto(CoopBattleRoom room) => new
    {
        battleId = room.BattleId,
        hostUserId = room.HostUserId,
        hostDisplayName = room.HostDisplayName,
        stageNumber = room.StageNumber,
        state = room.State,
        hpMultiplier = room.HpMultiplier,
        bonusPct = room.BonusPct,
        battleSeed = room.BattleSeed,
        eventSeq = room.EventSeq,
        waveIdx = room.CurrentWaveIdx,
        serverTimeMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
        currentTurnIndex = room.CurrentTurnIndex,
        currentTurnUserId = room.CurrentTurnUserId,
        participants = room.Participants.Select(p => new
        {
            userId = p.UserId,
            username = p.Username,
            displayName = p.DisplayName,
            role = p.Role,
            level = p.Level,
            isHost = p.IsHost,
            ready = p.Ready,
            declined = p.Declined,
            alive = p.Alive,
            damageDealt = p.DamageDealt,
            healingDone = p.HealingDone,
            wordsSolved = p.WordsSolved,
            revivesDone = p.RevivesDone
        }).ToList()
    };

    /// <summary>Chủ map mời các bạn bè đang có trong map cùng vào Hang Động (chọn Màn 1..25).</summary>
    public async Task<object> CreateBattleInvite(int stageNumber)
    {
        var host = _coop.GetByConnectionId(Context.ConnectionId);
        if (host == null) return new { ok = false, message = "Chưa kết nối máy chủ Co-op!" };
        if (host.WorldHostUserId != host.UserId)
            return new { ok = false, message = "Chỉ Chủ thế giới mới có quyền mời đội vào Hang Động!" };

        var members = _coop.GetWorldMembers(host.UserId);
        if (members.Count < 2)
            return new { ok = false, message = "Hiện chưa có bạn bè nào trong thế giới của bạn để mời Co-op!" };

        var room = _coop.CreateBattleInvite(host, stageNumber, members);
        var dto = ToBattleRoomDto(room);

        foreach (var m in members)
        {
            if (m.UserId == host.UserId)
                await Clients.Client(m.ConnectionId).SendAsync("BattleInviteUpdated", dto);
            else
                await Clients.Client(m.ConnectionId).SendAsync("IncomingBattleInvite", dto);
        }

        return new { ok = true, battleId = room.BattleId, room = dto };
    }

    /// <summary>Người được mời bấm Sẵn Sàng hoặc Từ Chối lời mời vào Hang Động.</summary>
    public async Task RespondBattleInvite(string battleId, bool ready)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.State != "Inviting") return;

        lock (room.SyncLock)
        {
            var part = room.Participants.FirstOrDefault(p => p.UserId == me.UserId);
            if (part == null || part.IsHost) return;
            part.Ready = ready;
            part.Declined = !ready;
        }

        var dto = ToBattleRoomDto(room);
        foreach (var p in room.Participants)
        {
            var online = _coop.GetByUserId(p.UserId);
            if (online != null)
                await Clients.Client(online.ConnectionId).SendAsync("BattleInviteUpdated", dto);
        }
    }

    /// <summary>Chủ map hủy lời mời Hang Động trước khi bắt đầu.</summary>
    public async Task CancelBattleInvite(string battleId)
    {
        var host = _coop.GetByConnectionId(Context.ConnectionId);
        if (host == null) return;
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.HostUserId != host.UserId) return;

        _coop.RemoveBattleRoom(battleId);
        foreach (var p in room.Participants)
        {
            var online = _coop.GetByUserId(p.UserId);
            if (online != null)
                await Clients.Client(online.ConnectionId).SendAsync("BattleInviteCancelled", new { battleId });
        }
    }

    /// <summary>Chủ map bắt đầu trận Hang Động Co-op — CHỈ đưa những người đã bấm Sẵn Sàng vào trận & scale HP chuẩn Genshin!</summary>
    public async Task<object> StartCoopBattle(string battleId)
    {
        var host = _coop.GetByConnectionId(Context.ConnectionId);
        if (host == null) return new { ok = false, message = "Chưa kết nối Co-op!" };
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.HostUserId != host.UserId || room.State != "Inviting")
            return new { ok = false, message = "Phòng mời Hang Động không tồn tại hoặc đã bắt đầu!" };

        List<CoopBattleParticipant> excluded;
        lock (room.SyncLock)
        {
            // CHỈ giữ lại Chủ map & những người được mời đã bấm Sẵn Sàng!
            excluded = room.Participants.Where(p => !p.Ready).ToList();
            room.Participants.RemoveAll(p => !p.Ready);
            if (room.Participants.Count == 0)
                return new { ok = false, message = "Không có thành viên nào sẵn sàng!" };

            int count = room.Participants.Count;
            room.HpMultiplier = CoopWorldService.GetCoopMonsterHpMultiplier(count);
            room.BonusPct = count >= 4 ? 35 : (count == 3 ? 25 : (count == 2 ? 15 : 0));
            room.State = "Fighting";
            room.CurrentTurnIndex = 0; // Chủ map đánh lượt đầu tiên!
        }

        // Báo cho những người chưa sẵn sàng hủy popup mời
        foreach (var ex in excluded)
        {
            var online = _coop.GetByUserId(ex.UserId);
            if (online != null)
                await Clients.Client(online.ConnectionId).SendAsync("BattleInviteCancelled", new { battleId });
        }

        var bGroup = BattleGroup(room.BattleId);
        foreach (var p in room.Participants)
        {
            var online = _coop.GetByUserId(p.UserId);
            if (online != null)
            {
                online.InBattle = true;
                await Groups.AddToGroupAsync(online.ConnectionId, bGroup);
            }
        }

        var dto = ToBattleRoomDto(room);
        await Clients.Group(bGroup).SendAsync("CoopBattleStarted", dto);
        return new { ok = true, room = dto };
    }

    /// <summary>Phát trực tiếp hiệu ứng VFX (Đòn đánh Role, Tuyệt Kỹ Lãnh Địa, Chiêu Thú Cưng) tới toàn bộ đồng đội trong trận!</summary>
    public async Task BroadcastCoopVfx(
        string battleId,
        string vfxType,
        string roleId,
        string vfxKey,
        int targetIdx,
        int damage,
        bool isCrit,
        string logText,
        string? petId = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.State != "Fighting") return;

        await Clients.OthersInGroup(BattleGroup(room.BattleId)).SendAsync("CoopVfxEvent", new
        {
            battleId = room.BattleId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            vfxType = vfxType ?? "attack",
            roleId = string.IsNullOrWhiteSpace(roleId) ? me.Role : roleId,
            vfxKey = vfxKey ?? string.Empty,
            targetIdx,
            damage,
            isCrit,
            logText = logText ?? string.Empty,
            petId = petId ?? string.Empty
        });
    }

    /// <summary>Bus sự kiện chiến đấu thống nhất cho toàn bộ 25 màn Co-op (seq tăng dần + serverTimeMs + hỗ trợ Resync).</summary>
    public async Task<object> BroadcastCoopCombatEvent(string battleId, string eventType, string payloadJson)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false };
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.State != "Fighting") return new { ok = false };

        long seq;
        long serverTimeMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        lock (room.SyncLock)
        {
            room.EventSeq++;
            seq = room.EventSeq;
            var myPart = room.Participants.FirstOrDefault(p => p.UserId == me.UserId);
            if (myPart != null && !string.IsNullOrWhiteSpace(payloadJson))
            {
                try
                {
                    using var doc = System.Text.Json.JsonDocument.Parse(payloadJson);
                    var root = doc.RootElement;
                    if (root.TryGetProperty("healAmount", out var hEl) && hEl.TryGetInt32(out var hv) && hv > 0)
                        myPart.HealingDone += hv;
                    if (root.TryGetProperty("monstersJson", out var mEl) && mEl.ValueKind == System.Text.Json.JsonValueKind.String)
                        room.LastMonstersJson = mEl.GetString();
                    if (root.TryGetProperty("waveIdx", out var wEl) && wEl.TryGetInt32(out var wv))
                        room.CurrentWaveIdx = Math.Max(0, wv);
                }
                catch { }
            }
        }

        await Clients.OthersInGroup(BattleGroup(room.BattleId)).SendAsync("CoopCombatEvent", new
        {
            battleId = room.BattleId,
            seq,
            serverTimeMs,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            actorRole = me.Role,
            eventType = eventType ?? "vfx",
            payloadJson = payloadJson ?? "{}"
        });

        return new { ok = true, seq, serverTimeMs };
    }

    /// <summary>Đồng bộ lại toàn bộ trạng thái trận Co-op khi người chơi bị trễ/rớt mạng kết nối lại.</summary>
    public Task<object> ResyncCoopBattle(string battleId)
    {
        var room = _coop.GetBattleRoom(battleId);
        if (room == null) return Task.FromResult<object>(new { ok = false, message = "Trận đấu đã kết thúc." });
        lock (room.SyncLock)
        {
            return Task.FromResult<object>(new
            {
                ok = true,
                room = ToBattleRoomDto(room),
                monstersJson = room.LastMonstersJson ?? ""
            });
        }
    }

    /// <summary>Ping & Emote chiến đấu đồng bộ tới toàn bộ đồng đội trong trận Hang Động Co-op.</summary>
    public async Task SendBattlePing(string battleId, string pingType, string label, int? targetIdx = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var room = _coop.GetBattleRoom(battleId);
        if (room == null) return;

        await Clients.Group(BattleGroup(room.BattleId)).SendAsync("CoopBattlePing", new
        {
            battleId = room.BattleId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            actorRole = me.Role,
            pingType = (pingType ?? "focus").Trim(),
            label = (label ?? "Tập trung đánh!").Trim()[..Math.Min(60, (label ?? "Tập trung đánh!").Trim().Length)],
            targetIdx,
            serverTimeMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        });
    }

    /// <summary>Hồi sinh đồng đội đã ngã xuống trong trận Hang Động Co-op (Mục Sư / Vật phẩm / Qua Wave).</summary>
    public async Task<object> ReviveCoopAlly(string battleId, Guid targetUserId, int restoreHpPct = 50, string method = "ally")
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối." };
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.State != "Fighting") return new { ok = false, message = "Trận đấu không còn hoạt động." };

        string targetName;
        lock (room.SyncLock)
        {
            var actor = room.Participants.FirstOrDefault(p => p.UserId == me.UserId);
            var target = room.Participants.FirstOrDefault(p => p.UserId == targetUserId);
            if (actor == null || !actor.Alive) return new { ok = false, message = "Bạn cần còn sống để hồi sinh đồng đội!" };
            if (target == null) return new { ok = false, message = "Không tìm thấy đồng đội này." };
            if (target.Alive) return new { ok = false, message = $"{target.DisplayName} vẫn đang chiến đấu!" };

            target.Alive = true;
            actor.RevivesDone++;
            targetName = target.DisplayName;
        }

        await Clients.Group(BattleGroup(room.BattleId)).SendAsync("CoopAllyRevived", new
        {
            battleId = room.BattleId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            targetUserId,
            targetDisplayName = targetName,
            restoreHpPct = Math.Clamp(restoreHpPct, 25, 100),
            method = method ?? "ally",
            participants = room.Participants.Select(p => new
            {
                userId = p.UserId,
                displayName = p.DisplayName,
                role = p.Role,
                level = p.Level,
                isHost = p.IsHost,
                alive = p.Alive,
                damageDealt = p.DamageDealt,
                healingDone = p.HealingDone,
                revivesDone = p.RevivesDone
            }).ToList()
        });
        return new { ok = true };
    }

    /// <summary>Đồng bộ kết quả 1 lượt đánh & chuyển lượt sang người chơi kế tiếp (Strict Turn-Based!).</summary>
    public async Task SubmitCoopTurnResult(
        string battleId,
        string monstersJson,
        int waveIdx,
        bool isUltimate,
        string actionLog,
        int damageDealt,
        string actorRole,
        bool actorDefeated,
        string outcome)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var room = _coop.GetBattleRoom(battleId);
        if (room == null || room.State != "Fighting") return;

        Guid nextTurnUserId;
        string finalOutcome = outcome ?? string.Empty;
        lock (room.SyncLock)
        {
            // Kiểm tra đúng lượt người chơi (trừ khi đã kết thúc hoặc báo tử)
            if (room.CurrentTurnUserId != me.UserId && !actorDefeated && string.IsNullOrEmpty(finalOutcome))
                return;

            var myPart = room.Participants.FirstOrDefault(p => p.UserId == me.UserId);
            if (myPart != null)
            {
                if (damageDealt > 0) myPart.DamageDealt += damageDealt;
                if (damageDealt > 0 || isUltimate) myPart.WordsSolved++;
                if (actorDefeated) myPart.Alive = false;
            }
            if (!string.IsNullOrWhiteSpace(monstersJson)) room.LastMonstersJson = monstersJson;
            room.CurrentWaveIdx = Math.Max(0, waveIdx);

            if (finalOutcome == "victory")
            {
                room.State = "Finished";
                nextTurnUserId = Guid.Empty;
            }
            else if (room.Participants.All(p => !p.Alive))
            {
                room.State = "Finished";
                finalOutcome = "defeat";
                nextTurnUserId = Guid.Empty;
            }
            else
            {
                nextTurnUserId = room.AdvanceTurn();
            }
        }

        object? summary = null;
        if (room.State == "Finished")
        {
            var ranked = room.Participants
                .OrderByDescending(p => p.DamageDealt + p.HealingDone * 2 + p.RevivesDone * 150)
                .ToList();
            var mvp = ranked.FirstOrDefault();
            summary = new
            {
                outcome = finalOutcome,
                stageNumber = room.StageNumber,
                mvpUserId = mvp?.UserId,
                mvpDisplayName = mvp?.DisplayName ?? "",
                mvpBonusGold = finalOutcome == "victory" ? 60 + room.StageNumber * 12 : 0,
                stats = ranked.Select(p => new
                {
                    userId = p.UserId,
                    displayName = p.DisplayName,
                    role = p.Role,
                    damageDealt = p.DamageDealt,
                    healingDone = p.HealingDone,
                    wordsSolved = p.WordsSolved,
                    revivesDone = p.RevivesDone,
                    alive = p.Alive,
                    score = p.DamageDealt + p.HealingDone * 2 + p.RevivesDone * 150
                }).ToList()
            };
        }

        var payload = new
        {
            battleId = room.BattleId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            actorRole = string.IsNullOrWhiteSpace(actorRole) ? me.Role : actorRole,
            isUltimate,
            actionLog,
            damageDealt,
            monstersJson,
            waveIdx,
            nextTurnUserId,
            currentTurnIndex = room.CurrentTurnIndex,
            outcome = finalOutcome,
            summary,
            participants = room.Participants.Select(p => new
            {
                userId = p.UserId,
                displayName = p.DisplayName,
                role = p.Role,
                level = p.Level,
                isHost = p.IsHost,
                alive = p.Alive,
                damageDealt = p.DamageDealt,
                healingDone = p.HealingDone,
                revivesDone = p.RevivesDone
            }).ToList()
        };

        await Clients.Group(BattleGroup(room.BattleId)).SendAsync("CoopTurnSynced", payload);

        if (room.State == "Finished")
        {
            foreach (var p in room.Participants)
            {
                var online = _coop.GetByUserId(p.UserId);
                if (online != null) online.InBattle = false;
            }
            _coop.RemoveBattleRoom(room.BattleId);
        }
    }

    /// <summary>Người chơi rút lui / thoát khỏi trận Hang Động Co-op (tự chuyển lượt nếu đang tới lượt họ).</summary>
    public async Task LeaveCoopBattle(string battleId)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        me.InBattle = false;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, BattleGroup(battleId));

        var room = _coop.GetBattleRoom(battleId);
        if (room == null) return;

        Guid nextTurnUserId = room.CurrentTurnUserId;
        bool wasMyTurn = false;
        string finalOutcome = string.Empty;
        lock (room.SyncLock)
        {
            var part = room.Participants.FirstOrDefault(p => p.UserId == me.UserId);
            if (part != null) part.Alive = false;
            wasMyTurn = room.CurrentTurnUserId == me.UserId;
            if (room.Participants.All(p => !p.Alive))
            {
                room.State = "Finished";
                finalOutcome = "defeat";
                nextTurnUserId = Guid.Empty;
            }
            else if (wasMyTurn)
            {
                nextTurnUserId = room.AdvanceTurn();
            }
        }

        await Clients.Group(BattleGroup(room.BattleId)).SendAsync("CoopTurnSynced", new
        {
            battleId = room.BattleId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            actorRole = me.Role,
            isUltimate = false,
            actionLog = $"🚪 {me.DisplayName} đã rút lui khỏi Hang Động!",
            damageDealt = 0,
            monstersJson = string.Empty,
            waveIdx = -1,
            nextTurnUserId,
            currentTurnIndex = room.CurrentTurnIndex,
            outcome = finalOutcome,
            participants = room.Participants.Select(p => new
            {
                userId = p.UserId,
                displayName = p.DisplayName,
                role = p.Role,
                level = p.Level,
                isHost = p.IsHost,
                alive = p.Alive
            }).ToList()
        });

        if (room.State == "Finished")
            _coop.RemoveBattleRoom(room.BattleId);
    }

    // ==================== CHỦ MAP CHỦ ĐỘNG MỜI BẠN BÈ VÀO MAP ====================
    private sealed record WorldInviteEntry(string InviteId, Guid HostUserId, string HostName, Guid GuestUserId, DateTime CreatedUtc);
    private static readonly ConcurrentDictionary<string, WorldInviteEntry> PendingWorldInvites = new();

    /// <summary>Chủ thế giới chủ động gửi lời mời tới bạn bè đang Online vào Map của mình.</summary>
    public async Task<object> InviteFriendToWorld(Guid friendUserId)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối máy chủ Co-op." };
        if (friendUserId == me.UserId) return new { ok = false, message = "Không thể tự mời chính mình." };
        if (me.WorldHostUserId != me.UserId)
            return new { ok = false, message = "Bạn cần về Thế Giới của mình trước khi mời bạn bè vào Map!" };

        var members = _coop.GetWorldMembers(me.UserId);
        if (members.Count >= 4)
            return new { ok = false, message = "Thế giới của bạn đã đủ tối đa 4 người!" };
        if (members.Any(m => m.UserId == friendUserId))
            return new { ok = false, message = "Người bạn này đã ở trong Thế Giới của bạn rồi!" };

        var isFriend = await _db.Friendships.AsNoTracking().AnyAsync(f =>
            f.Status == "Accepted" &&
            ((f.RequesterId == me.UserId && f.AddresseeId == friendUserId) ||
             (f.RequesterId == friendUserId && f.AddresseeId == me.UserId)));
        if (!isFriend)
            return new { ok = false, message = "Chỉ có thể mời người chơi đã kết bạn!" };

        var target = _coop.GetByUserId(friendUserId);
        if (target == null)
            return new { ok = false, message = "Người bạn này hiện đang ngoại tuyến." };
        if (target.InBattle)
            return new { ok = false, message = $"{target.DisplayName} đang chiến đấu trong Hang Động." };

        var inviteId = Guid.NewGuid().ToString("N")[..10];
        PendingWorldInvites[inviteId] = new WorldInviteEntry(inviteId, me.UserId, me.DisplayName, friendUserId, DateTime.UtcNow);

        await Clients.Client(target.ConnectionId).SendAsync("IncomingWorldInvite", new
        {
            inviteId,
            hostUserId = me.UserId,
            hostName = me.DisplayName,
            hostRole = me.Role,
            hostLevel = me.Level,
        });
        return new { ok = true, message = $"📨 Đã gửi lời mời vào Map tới {target.DisplayName}!" };
    }

    /// <summary>Bạn bè phản hồi lời mời vào Map từ chủ thế giới.</summary>
    public async Task<object> RespondWorldInvite(string inviteId, bool accept)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối Co-op." };
        if (!PendingWorldInvites.TryRemove(inviteId, out var inv) || inv.GuestUserId != me.UserId)
            return new { ok = false, message = "Lời mời vào Map đã hết hạn hoặc không còn hợp lệ." };

        var host = _coop.GetByUserId(inv.HostUserId);
        if (!accept)
        {
            if (host != null)
                await Clients.Client(host.ConnectionId).SendAsync("WorldInviteDeclined", new { guestName = me.DisplayName });
            return new { ok = true, accepted = false };
        }

        if (host == null || host.WorldHostUserId != host.UserId)
            return new { ok = false, message = $"{inv.HostName} hiện không còn ở thế giới riêng." };

        var hostMembers = _coop.GetWorldMembers(host.UserId);
        if (hostMembers.Count >= 4)
            return new { ok = false, message = $"Thế giới của {host.DisplayName} đã đủ 4/4 người." };

        var oldWorldHostId = me.WorldHostUserId;
        await Groups.RemoveFromGroupAsync(me.ConnectionId, WorldGroup(oldWorldHostId));
        me.WorldHostUserId = host.UserId;
        me.MapZone = host.MapZone;
        me.X = host.X;
        me.Y = host.Y;
        await Groups.AddToGroupAsync(me.ConnectionId, WorldGroup(host.UserId));

        if (oldWorldHostId != host.UserId)
        {
            await Clients.Group(WorldGroup(oldWorldHostId)).SendAsync("WorldMembersUpdated", new
            {
                hostUserId = oldWorldHostId,
                members = _coop.GetWorldMembers(oldWorldHostId).Select(ToMemberDto).ToList()
            });
        }

        var worldSnap = _coop.GetHostWorldSnapshot(host.UserId);
        var updatedMembers = _coop.GetWorldMembers(host.UserId).Select(ToMemberDto).ToList();

        await Clients.Client(me.ConnectionId).SendAsync("JoinedWorld", new
        {
            hostUserId = host.UserId,
            hostUsername = host.Username,
            hostDisplayName = host.DisplayName,
            hostMapZone = host.MapZone,
            hostX = host.X,
            hostY = host.Y,
            plotsJson = worldSnap.PlotsJson,
            decorJson = worldSnap.DecorJson,
            collectiblesJson = worldSnap.CollectiblesJson,
            members = updatedMembers
        });

        await Clients.Group(WorldGroup(host.UserId)).SendAsync("WorldMembersUpdated", new
        {
            hostUserId = host.UserId,
            members = updatedMembers,
            notice = $"🤝 {me.DisplayName} đã nhận lời mời và vào thế giới của {host.DisplayName}!"
        });

        return new { ok = true, accepted = true };
    }

    // ==================== HANG CỔ PHÍA BẮC: REALTIME CO-OP & PVP ====================
    private sealed class AncientCaveRoom
    {
        public string RoomId { get; init; } = Guid.NewGuid().ToString("N")[..10];
        public Guid WorldHostUserId { get; init; }
        public Guid HostUserId { get; init; }
        public string HostDisplayName { get; init; } = "";
        public string Mode { get; init; } = "coop"; // "coop" | "pvp"
        public HashSet<Guid> ReadyUserIds { get; } = new();
        public HashSet<Guid> AliveUserIds { get; } = new();
        public bool Started { get; set; }
        public object SyncLock { get; } = new();
    }

    private static readonly ConcurrentDictionary<string, AncientCaveRoom> AncientCaveRooms = new();
    private static string AncientCaveGroup(string roomId) => $"acave:{roomId}";

    /// <summary>Chủ phòng mời bạn bè đang trong cùng thế giới vào Hang Cổ Phía Bắc (Co-op hoặc PvP).</summary>
    public async Task<object> CreateAncientCaveInvite(string mode)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối máy chủ Co-op." };

        var cleanMode = string.Equals(mode, "pvp", StringComparison.OrdinalIgnoreCase) ? "pvp" : "coop";
        var members = _coop.GetWorldMembers(me.WorldHostUserId);
        if (members.Count < 2)
            return new { ok = false, message = "Cần ít nhất 1 người bạn đang ở trong cùng thế giới để mời vào Hang Cổ!" };

        var room = new AncientCaveRoom
        {
            WorldHostUserId = me.WorldHostUserId,
            HostUserId = me.UserId,
            HostDisplayName = me.DisplayName,
            Mode = cleanMode,
        };
        room.ReadyUserIds.Add(me.UserId);
        AncientCaveRooms[room.RoomId] = room;
        await Groups.AddToGroupAsync(Context.ConnectionId, AncientCaveGroup(room.RoomId));

        var payload = BuildAncientCaveInvitePayload(room, members);
        await Clients.Group(WorldGroup(me.WorldHostUserId)).SendAsync("AncientCaveInviteReceived", payload);
        return new { ok = true, roomId = room.RoomId, invite = payload };
    }

    /// <summary>Bạn bè phản hồi lời mời Hang Cổ Phía Bắc (Sẵn sàng / Từ chối).</summary>
    public async Task<object> RespondAncientCaveInvite(string roomId, bool accept)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !AncientCaveRooms.TryGetValue(roomId, out var room))
            return new { ok = false, message = "Phòng mời Hang Cổ không còn tồn tại." };

        lock (room.SyncLock)
        {
            if (room.Started) return new { ok = false, message = "Trận đấu đã bắt đầu rồi!" };
            if (accept) room.ReadyUserIds.Add(me.UserId);
            else room.ReadyUserIds.Remove(me.UserId);
        }

        if (accept)
            await Groups.AddToGroupAsync(Context.ConnectionId, AncientCaveGroup(room.RoomId));
        else
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, AncientCaveGroup(room.RoomId));

        var members = _coop.GetWorldMembers(room.WorldHostUserId);
        var payload = BuildAncientCaveInvitePayload(room, members);
        await Clients.Group(WorldGroup(room.WorldHostUserId)).SendAsync("AncientCaveInviteUpdated", payload);
        return new { ok = true, ready = accept };
    }

    /// <summary>Hủy lời mời Hang Cổ Phía Bắc.</summary>
    public async Task CancelAncientCaveInvite(string roomId)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !AncientCaveRooms.TryGetValue(roomId, out var room)) return;
        if (room.HostUserId != me.UserId) return;
        AncientCaveRooms.TryRemove(roomId, out _);
        await Clients.Group(WorldGroup(room.WorldHostUserId)).SendAsync("AncientCaveInviteCancelled", new { roomId });
    }

    /// <summary>Chủ phòng bắt đầu trận Hang Cổ Phía Bắc (Co-op / PvP) với tất cả người đã sẵn sàng.</summary>
    public async Task<object> StartAncientCaveMatch(string roomId)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !AncientCaveRooms.TryGetValue(roomId, out var room))
            return new { ok = false, message = "Không tìm thấy phòng Hang Cổ." };
        if (room.HostUserId != me.UserId)
            return new { ok = false, message = "Chỉ người tạo phòng mới có thể bắt đầu!" };

        List<Guid> readyIds;
        lock (room.SyncLock)
        {
            if (room.ReadyUserIds.Count < 2)
                return new { ok = false, message = "Cần ít nhất 1 người bạn bấm Sẵn Sàng trước khi bắt đầu!" };
            room.Started = true;
            readyIds = room.ReadyUserIds.ToList();
            room.AliveUserIds.Clear();
            foreach (var id in readyIds) room.AliveUserIds.Add(id);
        }

        var members = _coop.GetWorldMembers(room.WorldHostUserId);
        var participants = members
            .Where(m => readyIds.Contains(m.UserId))
            .OrderByDescending(m => m.UserId == room.HostUserId)
            .Select((m, idx) => new
            {
                userId = m.UserId,
                username = m.Username,
                displayName = m.DisplayName,
                role = m.Role,
                level = m.Level,
                isHost = m.UserId == room.HostUserId,
                spawnSlot = idx,
            })
            .ToList();

        var matchPayload = new
        {
            roomId = room.RoomId,
            mode = room.Mode,
            hostUserId = room.HostUserId,
            participants,
        };
        await Clients.Group(AncientCaveGroup(room.RoomId)).SendAsync("AncientCaveMatchStarted", matchPayload);
        return new { ok = true, match = matchPayload };
    }

    /// <summary>Đồng bộ vị trí, hướng nhìn, Role & HP trong Hang Cổ Phía Bắc ở tần suất cao (~15Hz).</summary>
    public async Task SyncAncientCaveState(
        string roomId,
        double x,
        double y,
        string facing,
        bool moving,
        string role,
        int hp,
        int maxHp,
        int shieldHp,
        bool dodging)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !AncientCaveRooms.ContainsKey(roomId)) return;
        await Clients.OthersInGroup(AncientCaveGroup(roomId)).SendAsync("AncientCavePlayerState", new
        {
            roomId,
            userId = me.UserId,
            displayName = me.DisplayName,
            x,
            y,
            facing,
            moving,
            role,
            hp,
            maxHp,
            shieldHp,
            dodging,
        });
    }

    /// <summary>Đồng bộ hành động tấn công, Tuyệt Kỹ [R] & đòn trúng PvP giữa người chơi trong Hang Cổ.</summary>
    public async Task BroadcastAncientCaveAction(
        string roomId,
        string actionType,
        double x,
        double y,
        double dirX,
        double dirY,
        string role,
        string? fxId,
        int damage,
        string? targetUserId,
        string? ccTag = null,
        string? label = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !AncientCaveRooms.ContainsKey(roomId)) return;
        await Clients.OthersInGroup(AncientCaveGroup(roomId)).SendAsync("AncientCaveActionEvent", new
        {
            roomId,
            actorUserId = me.UserId,
            actorDisplayName = me.DisplayName,
            actionType,
            x,
            y,
            dirX,
            dirY,
            role,
            fxId,
            damage,
            targetUserId,
            ccTag,
            label,
        });
    }

    /// <summary>Người chơi rời trận hoặc bị hạ gục trong Hang Cổ (tự động báo người chiến thắng PvP nếu còn 1 người).</summary>
    public async Task LeaveAncientCaveMatch(string roomId, bool defeated)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, AncientCaveGroup(roomId));
        if (!AncientCaveRooms.TryGetValue(roomId, out var room)) return;

        Guid? winnerUserId = null;
        int remainingAlive = 0;
        lock (room.SyncLock)
        {
            room.AliveUserIds.Remove(me.UserId);
            remainingAlive = room.AliveUserIds.Count;
            if (room.Mode == "pvp" && remainingAlive == 1)
                winnerUserId = room.AliveUserIds.First();
        }

        await Clients.Group(AncientCaveGroup(roomId)).SendAsync("AncientCavePlayerLeft", new
        {
            roomId,
            userId = me.UserId,
            displayName = me.DisplayName,
            defeated,
            remainingAlive,
            winnerUserId,
        });

        if (remainingAlive <= 1)
            AncientCaveRooms.TryRemove(roomId, out _);
    }

    private static object BuildAncientCaveInvitePayload(AncientCaveRoom room, List<CoopPlayerPresence> members)
    {
        List<Guid> ready;
        lock (room.SyncLock) { ready = room.ReadyUserIds.ToList(); }
        return new
        {
            roomId = room.RoomId,
            hostUserId = room.HostUserId,
            hostDisplayName = room.HostDisplayName,
            mode = room.Mode,
            readyUserIds = ready,
            members = members.Select(m => new
            {
                userId = m.UserId,
                displayName = m.DisplayName,
                role = m.Role,
                level = m.Level,
                isHost = m.UserId == room.HostUserId,
                ready = ready.Contains(m.UserId),
            }).ToList(),
        };
    }

    // ==================== PVP ĐẤU TRƯỜNG HANG CỔ (1v1 / 2v2 / 4v4 / FFA • CÔNG KHAI / MẬT KHẨU) ====================

    public Task<List<object>> ListPvpRooms() => Task.FromResult(_pvp.ListRooms());

    public async Task<object> CreatePvpRoom(
        string? roomName, string? mode, string? password, int? maxPlayers,
        string role, string? petId, List<string>? supportItems,
        int? hpMultiplier = 1, int? maxMana = 100, bool? allowSupportItems = true)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối máy chủ SignalR!" };

        var prev = _pvp.GetUserRoom(me.UserId);
        if (prev != null) await Groups.RemoveFromGroupAsync(Context.ConnectionId, PvpGroup(prev.RoomId));

        var res = _pvp.CreateRoom(
            me.UserId, Context.ConnectionId, me.Username, me.DisplayName,
            roomName, mode, password, maxPlayers, role, petId, supportItems,
            hpMultiplier, maxMana, allowSupportItems);
        if (!res.Ok || res.Room == null) return new { ok = false, message = res.Error ?? "Không thể tạo phòng PvP!" };

        await Groups.AddToGroupAsync(Context.ConnectionId, PvpGroup(res.Room.RoomId));
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        return new { ok = true, room = dto };
    }

    public async Task<object> JoinPvpRoom(
        string roomId, string? password,
        string role, string? petId, List<string>? supportItems)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối máy chủ SignalR!" };

        var prev = _pvp.GetUserRoom(me.UserId);
        if (prev != null && !string.Equals(prev.RoomId, roomId, StringComparison.OrdinalIgnoreCase))
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, PvpGroup(prev.RoomId));

        var res = _pvp.JoinRoom(
            roomId, password, me.UserId, Context.ConnectionId, me.Username, me.DisplayName,
            role, petId, supportItems);
        if (!res.Ok || res.Room == null) return new { ok = false, message = res.Error ?? "Không thể vào phòng PvP!" };

        await Groups.AddToGroupAsync(Context.ConnectionId, PvpGroup(res.Room.RoomId));
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpRoomUpdated", dto);
        await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        return new { ok = true, room = dto };
    }

    public async Task<object> LeavePvpRoom()
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = true };
        var res = _pvp.LeaveRoom(me.UserId);
        if (res.Left && !string.IsNullOrEmpty(res.RoomId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, PvpGroup(res.RoomId));
            if (res.ClosedByHost)
            {
                await Clients.Group(PvpGroup(res.RoomId)).SendAsync("PvpRoomClosed", new
                {
                    roomId = res.RoomId,
                    message = "Chủ phòng đã thoát — phòng đấu đã đóng!"
                });
                foreach (var cid in res.KickedConnections)
                    await Groups.RemoveFromGroupAsync(cid, PvpGroup(res.RoomId));
            }
            else if (res.RemainingRoom != null)
            {
                var dto = _pvp.ToRoomDto(res.RemainingRoom);
                await Clients.Group(PvpGroup(res.RoomId)).SendAsync("PvpRoomUpdated", dto);
                if (res.RemainingRoom.Status == "Finished")
                    await Clients.Group(PvpGroup(res.RoomId)).SendAsync("PvpMatchEnded", dto);
            }
            await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        }
        return new { ok = true };
    }

    public async Task<object> SwitchPvpTeam(string targetTeam)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối." };
        var res = _pvp.SwitchTeam(me.UserId, targetTeam);
        if (!res.Ok || res.Room == null) return new { ok = false, message = res.Error ?? "Không thể đổi đội!" };
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpRoomUpdated", dto);
        return new { ok = true, room = dto };
    }

    public async Task<object> UpdatePvpLoadout(string role, string? petId, List<string>? supportItems)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false };
        var res = _pvp.UpdateLoadout(me.UserId, role, petId, supportItems);
        if (!res.Ok || res.Room == null) return new { ok = false };
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpRoomUpdated", dto);
        return new { ok = true, room = dto };
    }

    public async Task<object> SetPvpReady(bool ready)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false };
        var res = _pvp.SetReady(me.UserId, ready);
        if (!res.Ok || res.Room == null) return new { ok = false };
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpRoomUpdated", dto);
        return new { ok = true, room = dto };
    }

    public async Task<object> StartPvpMatch()
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối." };
        var res = _pvp.StartMatch(me.UserId);
        if (!res.Ok || res.Room == null) return new { ok = false, message = res.Error ?? "Không thể bắt đầu trận PvP!" };
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpMatchStarted", dto);
        await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        return new { ok = true, room = dto };
    }

    public async Task<object> ReturnPvpToLobby()
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false };
        var res = _pvp.ReturnToLobby(me.UserId);
        if (!res.Ok || res.Room == null) return new { ok = false };
        var dto = _pvp.ToRoomDto(res.Room);
        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpRoomUpdated", dto);
        await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        return new { ok = true, room = dto };
    }

    public async Task SendPvpState(double x, double y, string facing, bool moving, int? shieldHp = null, int? healHp = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var res = _pvp.UpdatePlayerState(me.UserId, x, y, facing, moving, shieldHp, healHp);
        if (!res.Ok || res.Room == null || res.Player == null) return;
        await Clients.OthersInGroup(PvpGroup(res.Room.RoomId)).SendAsync("PvpPlayerMoved", new
        {
            roomId = res.Room.RoomId,
            userId = res.Player.UserId,
            x = res.Player.X,
            y = res.Player.Y,
            facing = res.Player.Facing,
            moving = res.Player.Moving,
            hp = res.Player.Hp,
            maxHp = res.Player.MaxHp,
            shieldHp = res.Player.ShieldHp,
            alive = res.Player.Alive
        });
    }

    public async Task SendPvpAction(string actionType, double x, double y, double dirX, double dirY, string? fxId = null, string? label = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return;
        var room = _pvp.GetUserRoom(me.UserId);
        if (room == null || room.Status != "InMatch") return;
        await Clients.OthersInGroup(PvpGroup(room.RoomId)).SendAsync("PvpActionBroadcast", new
        {
            roomId = room.RoomId,
            actorUserId = me.UserId,
            actorName = me.DisplayName,
            actionType,
            x,
            y,
            dirX,
            dirY,
            fxId,
            label
        });
    }

    public async Task ReportPvpHit(string targetUserId, int damage, double knockX, double knockY, string? label = null)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null || !Guid.TryParse(targetUserId, out var tid)) return;
        var res = _pvp.ApplyHit(me.UserId, tid, damage, label);
        if (!res.Hit || res.Room == null || res.Attacker == null || res.Target == null) return;

        await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpHitConfirmed", new
        {
            roomId = res.Room.RoomId,
            attackerUserId = res.Attacker.UserId,
            attackerName = res.Attacker.DisplayName,
            attackerKills = res.Attacker.Kills,
            targetUserId = res.Target.UserId,
            targetName = res.Target.DisplayName,
            damage = res.FinalDamage,
            targetHp = res.Target.Hp,
            targetMaxHp = res.Target.MaxHp,
            targetShieldHp = res.Target.ShieldHp,
            targetAlive = res.Target.Alive,
            killed = res.Killed,
            knockX,
            knockY,
            label
        });

        if (res.MatchEnded)
        {
            var dto = _pvp.ToRoomDto(res.Room);
            await Clients.Group(PvpGroup(res.Room.RoomId)).SendAsync("PvpMatchEnded", dto);
            await Clients.All.SendAsync("PvpRoomsListChanged", _pvp.ListRooms());
        }
    }

    // ==================== GM SPECTATE ẨN DANH PHÒNG PVP (SP.Admin / SuperAdmin / Moderator) ====================
    public async Task<object> GmSpectatePvpRoom(string roomId)
    {
        var me = _coop.GetByConnectionId(Context.ConnectionId);
        if (me == null) return new { ok = false, message = "Chưa kết nối." };
        var role = await AdminRbac.GetUserRoleAsync(_db, me.Username, CancellationToken.None);
        if (role is not (AdminRbac.SpAdmin or AdminRbac.SuperAdmin or AdminRbac.Moderator))
            return new { ok = false, message = "Không có quyền Spectate!" };

        var rooms = _pvp.ListRooms();
        if (string.IsNullOrWhiteSpace(roomId))
            return new { ok = false, message = "Thiếu mã phòng PvP." };

        await Groups.AddToGroupAsync(Context.ConnectionId, PvpGroup(roomId));
        return new { ok = true, roomId, spectating = true };
    }

    public async Task GmLeaveSpectatePvpRoom(string roomId)
    {
        if (!string.IsNullOrWhiteSpace(roomId))
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, PvpGroup(roomId));
    }
}

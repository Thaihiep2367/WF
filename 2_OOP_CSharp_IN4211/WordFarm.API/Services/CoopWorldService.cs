// ============================================================================
// CoopWorldService.cs — Quản lý trạng thái Online, Thế Giới Co-op (Tối đa 4 người)
// & Yêu cầu Xin vào Map theo chuẩn Genshin Impact (Friends-Only!)
// ============================================================================
using System.Collections.Concurrent;

namespace WordFarm.API.Services;

public sealed class CoopPlayerPresence
{
    public Guid UserId { get; init; }
    public string ConnectionId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Role { get; set; } = "Farmer";
    public int Level { get; set; } = 1;
    public string? ActivePet { get; set; }
    public Guid WorldHostUserId { get; set; }
    public string MapZone { get; set; } = "farm";
    public double X { get; set; } = 11.5;
    public double Y { get; set; } = 9.2;
    public string Facing { get; set; } = "south";
    public bool Moving { get; set; }
    public bool AllowJoin { get; set; } = true;
    public bool InBattle { get; set; }
    public DateTime LastChatUtc { get; set; } = DateTime.MinValue;
    public DateTime LastWorldChatUtc { get; set; } = DateTime.MinValue;
}

public sealed class CoopWorldSnapshot
{
    public Guid HostUserId { get; init; }
    public string PlotsJson { get; set; } = "[]";
    public string DecorJson { get; set; } = "[]";
    public string CollectiblesJson { get; set; } = "[]";
}

public sealed class CoopJoinRequest
{
    public string RequestId { get; init; } = Guid.NewGuid().ToString("N")[..10];
    public Guid GuestUserId { get; init; }
    public string GuestUsername { get; init; } = string.Empty;
    public string GuestDisplayName { get; init; } = string.Empty;
    public string GuestRole { get; init; } = "Farmer";
    public int GuestLevel { get; init; } = 1;
    public Guid HostUserId { get; init; }
    public DateTime CreatedAtUtc { get; init; } = DateTime.UtcNow;
}

public sealed class CoopWorldService
{
    public const int MaxPlayersPerWorld = 4;

    private readonly ConcurrentDictionary<Guid, CoopPlayerPresence> _onlineByUser = new();
    private readonly ConcurrentDictionary<string, Guid> _userByConnection = new();
    private readonly ConcurrentDictionary<Guid, CoopWorldSnapshot> _worldSnapshots = new();
    private readonly ConcurrentDictionary<string, CoopJoinRequest> _joinRequests = new();

    /// <summary>Hệ số nhân HP Quái/Boss trong Hang Động Co-op chuẩn Genshin Impact (1->1.0, 2->1.5, 3->2.0, 4->2.5).</summary>
    public static double GetCoopMonsterHpMultiplier(int playerCount)
        => 1.0 + 0.5 * Math.Max(0, Math.Min(MaxPlayersPerWorld, playerCount) - 1);

    public CoopPlayerPresence RegisterConnection(
        string connectionId,
        Guid userId,
        string username,
        string displayName,
        string role,
        int level,
        string? activePet,
        string mapZone,
        double x,
        double y)
    {
        if (_onlineByUser.TryGetValue(userId, out var existing))
        {
            _userByConnection.TryRemove(existing.ConnectionId, out _);
            existing.ConnectionId = connectionId;
            existing.Username = username;
            existing.DisplayName = displayName;
            existing.Role = role;
            existing.Level = level;
            existing.ActivePet = activePet;
            existing.MapZone = string.IsNullOrWhiteSpace(mapZone) ? "farm" : mapZone;
            existing.X = x;
            existing.Y = y;
            existing.WorldHostUserId = userId;
            _userByConnection[connectionId] = userId;
            return existing;
        }

        var presence = new CoopPlayerPresence
        {
            UserId = userId,
            ConnectionId = connectionId,
            Username = username,
            DisplayName = displayName,
            Role = string.IsNullOrWhiteSpace(role) ? "Farmer" : role,
            Level = Math.Max(1, level),
            ActivePet = activePet,
            WorldHostUserId = userId,
            MapZone = string.IsNullOrWhiteSpace(mapZone) ? "farm" : mapZone,
            X = x,
            Y = y,
            Facing = "south",
            Moving = false,
            AllowJoin = true
        };

        _onlineByUser[userId] = presence;
        _userByConnection[connectionId] = userId;
        _worldSnapshots.TryAdd(userId, new CoopWorldSnapshot { HostUserId = userId });
        return presence;
    }

    public CoopPlayerPresence? UnregisterConnection(string connectionId, out List<CoopPlayerPresence> displacedGuests)
    {
        displacedGuests = new List<CoopPlayerPresence>();
        if (!_userByConnection.TryRemove(connectionId, out var userId))
            return null;

        if (!_onlineByUser.TryGetValue(userId, out var presence) || presence.ConnectionId != connectionId)
            return null;

        _onlineByUser.TryRemove(userId, out _);

        // Nếu Host rời đi -> đưa toàn bộ Khách đang ở thế giới của Host về thế giới riêng của họ
        foreach (var p in _onlineByUser.Values)
        {
            if (p.WorldHostUserId == userId && p.UserId != userId)
            {
                p.WorldHostUserId = p.UserId;
                displacedGuests.Add(p);
            }
        }

        // Dọn các lời mời liên quan
        foreach (var kv in _joinRequests.ToArray())
        {
            if (kv.Value.HostUserId == userId || kv.Value.GuestUserId == userId)
                _joinRequests.TryRemove(kv.Key, out _);
        }

        return presence;
    }

    public CoopPlayerPresence? GetByUserId(Guid userId)
        => _onlineByUser.TryGetValue(userId, out var p) ? p : null;

    public CoopPlayerPresence? GetByConnectionId(string connectionId)
        => _userByConnection.TryGetValue(connectionId, out var uid) ? GetByUserId(uid) : null;

    public bool IsOnline(Guid userId) => _onlineByUser.ContainsKey(userId);

    public List<CoopPlayerPresence> GetWorldMembers(Guid hostUserId)
        => _onlineByUser.Values.Where(p => p.WorldHostUserId == hostUserId).OrderBy(p => p.UserId != hostUserId).ToList();

    public void UpdateHostWorldSnapshot(Guid hostUserId, string? plotsJson, string? decorJson, string? collectiblesJson)
    {
        var snap = _worldSnapshots.GetOrAdd(hostUserId, id => new CoopWorldSnapshot { HostUserId = id });
        if (!string.IsNullOrWhiteSpace(plotsJson)) snap.PlotsJson = plotsJson;
        if (!string.IsNullOrWhiteSpace(decorJson)) snap.DecorJson = decorJson;
        if (!string.IsNullOrWhiteSpace(collectiblesJson)) snap.CollectiblesJson = collectiblesJson;
    }

    public CoopWorldSnapshot GetHostWorldSnapshot(Guid hostUserId)
        => _worldSnapshots.GetOrAdd(hostUserId, id => new CoopWorldSnapshot { HostUserId = id });

    public CoopJoinRequest CreateJoinRequest(CoopPlayerPresence guest, Guid hostUserId)
    {
        // Xóa yêu cầu cũ trùng cặp guest->host nếu có
        foreach (var kv in _joinRequests.ToArray())
        {
            if (kv.Value.GuestUserId == guest.UserId && kv.Value.HostUserId == hostUserId)
                _joinRequests.TryRemove(kv.Key, out _);
        }

        var req = new CoopJoinRequest
        {
            GuestUserId = guest.UserId,
            GuestUsername = guest.Username,
            GuestDisplayName = guest.DisplayName,
            GuestRole = guest.Role,
            GuestLevel = guest.Level,
            HostUserId = hostUserId,
            CreatedAtUtc = DateTime.UtcNow
        };
        _joinRequests[req.RequestId] = req;
        return req;
    }

    public CoopJoinRequest? ConsumeJoinRequest(string requestId)
    {
        if (!_joinRequests.TryRemove(requestId, out var req)) return null;
        if ((DateTime.UtcNow - req.CreatedAtUtc).TotalSeconds > 60) return null;
        return req;
    }

    // ==================== CO-OP HANG ĐỘNG (MỜI / SẴN SÀNG / ĐÁNH THEO LƯỢT) ====================
    private readonly ConcurrentDictionary<string, CoopBattleRoom> _battleRooms = new();

    public CoopBattleRoom CreateBattleInvite(CoopPlayerPresence host, int stageNumber, List<CoopPlayerPresence> worldMembers)
    {
        // Dọn phòng mời cũ của host nếu có
        foreach (var kv in _battleRooms.ToArray())
        {
            if (kv.Value.HostUserId == host.UserId)
                _battleRooms.TryRemove(kv.Key, out _);
        }

        var room = new CoopBattleRoom
        {
            BattleId = Guid.NewGuid().ToString("N")[..10],
            HostUserId = host.UserId,
            HostDisplayName = host.DisplayName,
            StageNumber = Math.Clamp(stageNumber, 1, 25),
            State = "Inviting",
            CreatedAtUtc = DateTime.UtcNow
        };

        foreach (var m in worldMembers.Take(MaxPlayersPerWorld))
        {
            room.Participants.Add(new CoopBattleParticipant
            {
                UserId = m.UserId,
                Username = m.Username,
                DisplayName = m.DisplayName,
                Role = m.Role,
                Level = m.Level,
                IsHost = m.UserId == host.UserId,
                Ready = m.UserId == host.UserId,
                Declined = false,
                Alive = true
            });
        }

        _battleRooms[room.BattleId] = room;
        return room;
    }

    public CoopBattleRoom? GetBattleRoom(string battleId)
        => _battleRooms.TryGetValue(battleId, out var r) ? r : null;

    public CoopBattleRoom? RemoveBattleRoom(string battleId)
        => _battleRooms.TryRemove(battleId, out var r) ? r : null;

    public CoopBattleRoom? FindBattleRoomByUser(Guid userId)
        => _battleRooms.Values.FirstOrDefault(r => r.Participants.Any(p => p.UserId == userId));

    public List<CoopPlayerPresence> GetAllOnline()
        => _onlineByUser.Values.OrderBy(p => p.Username, StringComparer.OrdinalIgnoreCase).ToList();

    public int GetActiveBattleRoomCount() => _battleRooms.Count;
}

public sealed class CoopBattleParticipant
{
    public Guid UserId { get; init; }
    public string Username { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Role { get; set; } = "Farmer";
    public int Level { get; set; } = 1;
    public bool IsHost { get; set; }
    public bool Ready { get; set; }
    public bool Declined { get; set; }
    public bool Alive { get; set; } = true;
    public int DamageDealt { get; set; }
    public int HealingDone { get; set; }
    public int WordsSolved { get; set; }
    public int RevivesDone { get; set; }
}

public sealed class CoopBattleRoom
{
    public string BattleId { get; init; } = string.Empty;
    public Guid HostUserId { get; init; }
    public string HostDisplayName { get; init; } = string.Empty;
    public int StageNumber { get; set; } = 1;
    public string State { get; set; } = "Inviting"; // Inviting | Fighting | Finished
    public DateTime CreatedAtUtc { get; init; } = DateTime.UtcNow;
    public List<CoopBattleParticipant> Participants { get; } = new();
    public int CurrentTurnIndex { get; set; } = 0;
    public double HpMultiplier { get; set; } = 1.0;
    public int BonusPct { get; set; } = 0;
    public int BattleSeed { get; set; } = Random.Shared.Next(100000, 999999999);
    public long EventSeq { get; set; } = 0;
    public int CurrentWaveIdx { get; set; } = 0;
    public string? LastMonstersJson { get; set; }
    public object SyncLock { get; } = new();

    public Guid CurrentTurnUserId =>
        (CurrentTurnIndex >= 0 && CurrentTurnIndex < Participants.Count)
            ? Participants[CurrentTurnIndex].UserId
            : Guid.Empty;

    public Guid AdvanceTurn()
    {
        if (Participants.Count == 0) return Guid.Empty;
        for (int step = 1; step <= Participants.Count; step++)
        {
            int nextIdx = (CurrentTurnIndex + step) % Participants.Count;
            if (Participants[nextIdx].Alive)
            {
                CurrentTurnIndex = nextIdx;
                return Participants[nextIdx].UserId;
            }
        }
        return Guid.Empty;
    }
}

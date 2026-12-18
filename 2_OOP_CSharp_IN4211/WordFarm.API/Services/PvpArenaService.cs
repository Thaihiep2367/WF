// ============================================================================
// PvpArenaService.cs — Quản lý Phòng & Trận Đấu PvP Hang Cổ Phía Bắc (Real-Time)
// Hỗ trợ 4 thể thức: 1v1, 2v2, 4v4, FFA (Hỗn Chiến) • Phòng Công Khai / Mật Khẩu
// ============================================================================
using System.Collections.Concurrent;

namespace WordFarm.API.Services;

public sealed class PvpParticipant
{
    public Guid UserId { get; init; }
    public string ConnectionId { get; set; } = "";
    public string Username { get; init; } = "";
    public string DisplayName { get; set; } = "";
    public string Role { get; set; } = "Farmer";
    public string? PetId { get; set; }
    public List<string> SupportItems { get; set; } = new();
    public string Team { get; set; } = "Red"; // "Red" | "Blue" | "FFA"
    public bool Ready { get; set; }
    public int Hp { get; set; } = 1250;
    public int MaxHp { get; set; } = 1250;
    public int ShieldHp { get; set; }
    public bool Alive { get; set; } = true;
    public int Kills { get; set; }
    public int Deaths { get; set; }
    public double X { get; set; } = 480;
    public double Y { get; set; } = 352;
    public string Facing { get; set; } = "south";
    public bool Moving { get; set; }
    public DateTime CorrodeUntilUtc { get; set; } = DateTime.MinValue;
}

public sealed class PvpRoom
{
    public string RoomId { get; init; } = "";
    public string RoomName { get; set; } = "Đấu Trường Hang Cổ";
    public string Mode { get; set; } = "1v1"; // "1v1" | "2v2" | "4v4" | "FFA"
    public int MaxPlayers { get; set; } = 2;
    public string? Password { get; set; }
    public Guid HostUserId { get; set; }
    public int HpMultiplier { get; set; } = 1; // 1 | 5 | 10 | 50 | 100
    public int MaxMana { get; set; } = 100;    // 100 | 200 | 500 | 0 (Vô hạn)
    public bool AllowSupportItems { get; set; } = true;
    public string Status { get; set; } = "Lobby"; // "Lobby" | "InMatch" | "Finished"
    public DateTime CreatedAtUtc { get; init; } = DateTime.UtcNow;
    public DateTime? StartedAtUtc { get; set; }
    public string? WinnerTeam { get; set; }
    public Guid? WinnerUserId { get; set; }
    public string? WinnerName { get; set; }
    public List<PvpParticipant> Players { get; } = new();
}

public sealed class PvpArenaService
{
    private readonly object _gate = new();
    private readonly Dictionary<string, PvpRoom> _rooms = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<Guid, string> _userRoom = new();

    // Các điểm spawn xa nhau tối đa trên 4 góc & 2 bờ của bản đồ Hang Cổ (960x704), né hoàn toàn MAP_COLLIDERS
    private static readonly (double X, double Y)[] RedSpawns =
    {
        (180, 520), (205, 170), (145, 345), (255, 555)
    };

    private static readonly (double X, double Y)[] BlueSpawns =
    {
        (765, 170), (780, 520), (815, 345), (705, 555)
    };

    private static readonly (double X, double Y)[] FfaSpawns =
    {
        (180, 520), (765, 170), (205, 170), (780, 520),
        (480, 145), (480, 575), (145, 345), (815, 345)
    };

    private static int NormalizeHpMultiplier(int? raw) => raw switch
    {
        5 => 5,
        10 => 10,
        50 => 50,
        100 => 100,
        _ => 1
    };

    private static int NormalizeMaxMana(int? raw) => raw switch
    {
        <= 0 => 0,     // 0 = Vô hạn mana/linh hồn
        200 => 200,
        500 => 500,
        _ => 100
    };

    // Máu PvP Hang Cổ cân bằng chuẩn với sát thương chiêu thức x25, nhân theo hệ số phòng (x1..x100)
    private static int GetRoleMaxHp(string role, int hpMultiplier = 1)
    {
        var baseHp = role switch
        {
            "Paladin" => 1600,
            "Blacksmith" => 1550,
            "Gundam" => 1500,
            "Cleric" => 1450,
            "Farmer" => 1400,
            "Trapper" or "Alchemist" => 1350,
            "Bard" => 1300,
            "Ranger" => 1250,
            "Mage" => 1200,
            "Assassin" => 1200,
            _ => 1300
        };
        return baseHp * Math.Clamp(hpMultiplier, 1, 100);
    }

    private static (string NormMode, int MaxPlayers) NormalizeMode(string? rawMode, int? customMax)
    {
        var m = (rawMode ?? "1v1").Trim().ToUpperInvariant();
        return m switch
        {
            "1V1" => ("1v1", 2),
            "2V2" => ("2v2", 4),
            "4V4" => ("4v4", 8),
            "FFA" => ("FFA", Math.Clamp(customMax ?? 8, 2, 8)),
            _ => ("1v1", 2)
        };
    }

    public List<object> ListRooms()
    {
        lock (_gate)
        {
            return _rooms.Values
                .Where(r => r.Players.Count > 0)
                .OrderBy(r => r.Status == "Lobby" ? 0 : 1)
                .ThenByDescending(r => r.CreatedAtUtc)
                .Select(ToSummaryDto)
                .ToList();
        }
    }

    public int GetRoomCount()
    {
        lock (_gate) return _rooms.Count;
    }

    public (bool Closed, List<string> MemberConnectionIds, string? RoomName) ForceCloseRoom(string roomId)
    {
        lock (_gate)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
                return (false, new List<string>(), null);
            var conns = room.Players.Select(p => p.ConnectionId).Where(c => !string.IsNullOrEmpty(c)).ToList();
            foreach (var p in room.Players)
                _userRoom.Remove(p.UserId);
            _rooms.Remove(roomId);
            return (true, conns, room.RoomName);
        }
    }

    public object ToSummaryDto(PvpRoom r)
    {
        var host = r.Players.FirstOrDefault(p => p.UserId == r.HostUserId);
        return new
        {
            roomId = r.RoomId,
            roomName = r.RoomName,
            mode = r.Mode,
            maxPlayers = r.MaxPlayers,
            playerCount = r.Players.Count,
            hasPassword = !string.IsNullOrEmpty(r.Password),
            hpMultiplier = r.HpMultiplier,
            maxMana = r.MaxMana,
            infiniteMana = r.MaxMana <= 0,
            allowSupportItems = r.AllowSupportItems,
            status = r.Status,
            hostUserId = r.HostUserId,
            hostName = host?.DisplayName ?? host?.Username ?? "Chủ phòng"
        };
    }

    public object ToRoomDto(PvpRoom r) => new
    {
        roomId = r.RoomId,
        roomName = r.RoomName,
        mode = r.Mode,
        maxPlayers = r.MaxPlayers,
        hasPassword = !string.IsNullOrEmpty(r.Password),
        hpMultiplier = r.HpMultiplier,
        maxMana = r.MaxMana,
        infiniteMana = r.MaxMana <= 0,
        allowSupportItems = r.AllowSupportItems,
        status = r.Status,
        hostUserId = r.HostUserId,
        winnerTeam = r.WinnerTeam,
        winnerUserId = r.WinnerUserId,
        winnerName = r.WinnerName,
        players = r.Players.Select(p => new
        {
            userId = p.UserId,
            username = p.Username,
            displayName = p.DisplayName,
            role = p.Role,
            petId = p.PetId,
            supportItems = p.SupportItems,
            team = p.Team,
            ready = p.Ready,
            isHost = p.UserId == r.HostUserId,
            hp = p.Hp,
            maxHp = p.MaxHp,
            shieldHp = p.ShieldHp,
            alive = p.Alive,
            kills = p.Kills,
            deaths = p.Deaths,
            x = p.X,
            y = p.Y,
            facing = p.Facing,
            moving = p.Moving
        }).ToList()
    };

    public (bool Ok, string? Error, PvpRoom? Room) CreateRoom(
        Guid userId, string connectionId, string username, string displayName,
        string? roomName, string? mode, string? password, int? maxPlayers,
        string role, string? petId, List<string>? supportItems,
        int? hpMultiplier = 1, int? maxMana = 100, bool? allowSupportItems = true)
    {
        lock (_gate)
        {
            LeaveInternal(userId, out _, out _, out _);
            var (normMode, maxP) = NormalizeMode(mode, maxPlayers);
            var hpMult = NormalizeHpMultiplier(hpMultiplier);
            var manaCap = NormalizeMaxMana(maxMana);
            var allowItems = allowSupportItems ?? true;
            var roomId = $"PVP-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
            var cleanName = string.IsNullOrWhiteSpace(roomName)
                ? $"Phòng của {(string.IsNullOrWhiteSpace(displayName) ? username : displayName)}"
                : roomName.Trim();
            if (cleanName.Length > 36) cleanName = cleanName[..36];
            var cleanPass = string.IsNullOrWhiteSpace(password) ? null : password.Trim();

            var maxHp = GetRoleMaxHp(role, hpMult);
            var room = new PvpRoom
            {
                RoomId = roomId,
                RoomName = cleanName,
                Mode = normMode,
                MaxPlayers = maxP,
                Password = cleanPass,
                HostUserId = userId,
                HpMultiplier = hpMult,
                MaxMana = manaCap,
                AllowSupportItems = allowItems,
                Status = "Lobby"
            };
            room.Players.Add(new PvpParticipant
            {
                UserId = userId,
                ConnectionId = connectionId,
                Username = username,
                DisplayName = string.IsNullOrWhiteSpace(displayName) ? username : displayName,
                Role = string.IsNullOrWhiteSpace(role) ? "Farmer" : role,
                PetId = petId,
                SupportItems = allowItems ? (supportItems ?? new()).Take(3).ToList() : new(),
                Team = normMode == "FFA" ? "FFA" : "Red",
                Ready = true,
                Hp = maxHp,
                MaxHp = maxHp
            });
            _rooms[roomId] = room;
            _userRoom[userId] = roomId;
            return (true, null, room);
        }
    }

    public (bool Ok, string? Error, PvpRoom? Room) JoinRoom(
        string roomId, string? password,
        Guid userId, string connectionId, string username, string displayName,
        string role, string? petId, List<string>? supportItems)
    {
        lock (_gate)
        {
            if (!_rooms.TryGetValue((roomId ?? "").Trim(), out var room))
                return (false, "Phòng PvP không tồn tại hoặc đã đóng!", null);
            if (room.Status != "Lobby")
                return (false, "Phòng này đang thi đấu, không thể vào giữa chừng!", null);

            var existing = room.Players.FirstOrDefault(p => p.UserId == userId);
            if (existing != null)
            {
                existing.ConnectionId = connectionId;
                existing.Role = string.IsNullOrWhiteSpace(role) ? existing.Role : role;
                existing.PetId = petId;
                existing.SupportItems = (supportItems ?? new()).Take(3).ToList();
                return (true, null, room);
            }

            if (room.Players.Count >= room.MaxPlayers)
                return (false, $"Phòng đã đủ {room.MaxPlayers} người chơi!", null);

            if (!string.IsNullOrEmpty(room.Password) && !string.Equals(room.Password, (password ?? "").Trim(), StringComparison.Ordinal))
                return (false, "Mật khẩu phòng không chính xác!", null);

            LeaveInternal(userId, out _, out _, out _);

            string team = "FFA";
            if (room.Mode != "FFA")
            {
                int redCount = room.Players.Count(p => p.Team == "Red");
                int blueCount = room.Players.Count(p => p.Team == "Blue");
                team = redCount <= blueCount ? "Red" : "Blue";
            }

            var maxHp = GetRoleMaxHp(role, room.HpMultiplier);
            room.Players.Add(new PvpParticipant
            {
                UserId = userId,
                ConnectionId = connectionId,
                Username = username,
                DisplayName = string.IsNullOrWhiteSpace(displayName) ? username : displayName,
                Role = string.IsNullOrWhiteSpace(role) ? "Farmer" : role,
                PetId = petId,
                SupportItems = room.AllowSupportItems ? (supportItems ?? new()).Take(3).ToList() : new(),
                Team = team,
                Ready = false,
                Hp = maxHp,
                MaxHp = maxHp
            });
            _userRoom[userId] = room.RoomId;
            return (true, null, room);
        }
    }

    public (bool Left, string? RoomId, PvpRoom? RemainingRoom, bool ClosedByHost, List<string> KickedConnections) LeaveRoom(Guid userId)
    {
        lock (_gate)
        {
            var left = LeaveInternal(userId, out var room, out var closedByHost, out var kickedConns);
            return (left, room?.RoomId, !closedByHost && room != null && room.Players.Count > 0 ? room : null, closedByHost, kickedConns);
        }
    }

    private bool LeaveInternal(Guid userId, out PvpRoom? affectedRoom, out bool closedByHost, out List<string> kickedConnections)
    {
        affectedRoom = null;
        closedByHost = false;
        kickedConnections = new List<string>();
        if (!_userRoom.Remove(userId, out var roomId)) return false;
        if (!_rooms.TryGetValue(roomId, out var room)) return false;
        affectedRoom = room;

        // Chủ phòng thoát → Đóng phòng ngay & giải tán toàn bộ thành viên còn lại
        if (room.HostUserId == userId)
        {
            closedByHost = true;
            foreach (var p in room.Players)
            {
                _userRoom.Remove(p.UserId);
                if (p.UserId != userId && !string.IsNullOrEmpty(p.ConnectionId))
                    kickedConnections.Add(p.ConnectionId);
            }
            room.Players.Clear();
            _rooms.Remove(roomId);
            return true;
        }

        room.Players.RemoveAll(p => p.UserId == userId);
        if (room.Players.Count == 0)
        {
            _rooms.Remove(roomId);
            return true;
        }
        if (room.Status == "InMatch")
        {
            CheckWinnerLocked(room);
        }
        return true;
    }

    public PvpRoom? GetUserRoom(Guid userId)
    {
        lock (_gate)
        {
            return _userRoom.TryGetValue(userId, out var rid) && _rooms.TryGetValue(rid, out var r) ? r : null;
        }
    }

    public (bool Ok, string? Error, PvpRoom? Room) SwitchTeam(Guid userId, string targetTeam)
    {
        lock (_gate)
        {
            var room = GetUserRoom(userId);
            if (room == null || room.Status != "Lobby") return (false, "Không ở trong phòng chờ!", null);
            if (room.Mode == "FFA") return (false, "Chế độ Hỗn Chiến không chia đội!", null);
            var cleanTeam = string.Equals(targetTeam, "Blue", StringComparison.OrdinalIgnoreCase) ? "Blue" : "Red";
            var cap = room.MaxPlayers / 2;
            var me = room.Players.FirstOrDefault(p => p.UserId == userId);
            if (me == null) return (false, "Không tìm thấy người chơi.", null);
            if (me.Team == cleanTeam) return (true, null, room);
            if (room.Players.Count(p => p.Team == cleanTeam) >= cap)
                return (false, $"Đội {(cleanTeam == "Red" ? "Đỏ" : "Xanh")} đã đủ {cap} người!", null);
            me.Team = cleanTeam;
            return (true, null, room);
        }
    }

    public (bool Ok, PvpRoom? Room) UpdateLoadout(Guid userId, string role, string? petId, List<string>? supportItems)
    {
        lock (_gate)
        {
            var room = GetUserRoom(userId);
            if (room == null || room.Status != "Lobby") return (false, null);
            var me = room.Players.FirstOrDefault(p => p.UserId == userId);
            if (me == null) return (false, null);
            if (!string.IsNullOrWhiteSpace(role)) me.Role = role;
            me.PetId = petId;
            if (supportItems != null) me.SupportItems = room.AllowSupportItems ? supportItems.Take(3).ToList() : new();
            var maxHp = GetRoleMaxHp(me.Role, room.HpMultiplier);
            me.MaxHp = maxHp;
            me.Hp = maxHp;
            return (true, room);
        }
    }

    public (bool Ok, PvpRoom? Room) SetReady(Guid userId, bool ready)
    {
        lock (_gate)
        {
            var room = GetUserRoom(userId);
            if (room == null || room.Status != "Lobby") return (false, null);
            var me = room.Players.FirstOrDefault(p => p.UserId == userId);
            if (me == null) return (false, null);
            me.Ready = me.UserId == room.HostUserId || ready;
            return (true, room);
        }
    }

    public (bool Ok, string? Error, PvpRoom? Room) StartMatch(Guid hostUserId)
    {
        lock (_gate)
        {
            var room = GetUserRoom(hostUserId);
            if (room == null) return (false, "Không tìm thấy phòng PvP!", null);
            if (room.HostUserId != hostUserId) return (false, "Chỉ chủ phòng mới được bắt đầu trận đấu!", null);
            if (room.Status != "Lobby") return (false, "Trận đấu đã bắt đầu rồi!", null);
            if (room.Players.Count < 2) return (false, "Cần ít nhất 2 người chơi để bắt đầu PvP!", null);

            if (room.Mode != "FFA")
            {
                int red = room.Players.Count(p => p.Team == "Red");
                int blue = room.Players.Count(p => p.Team == "Blue");
                if (red == 0 || blue == 0)
                    return (false, "Mỗi đội (Đỏ & Xanh) phải có ít nhất 1 người chơi!", null);
            }

            if (room.Players.Any(p => p.UserId != room.HostUserId && !p.Ready))
                return (false, "Vẫn còn người chơi chưa bấm Sẵn Sàng!", null);

            room.Status = "InMatch";
            room.StartedAtUtc = DateTime.UtcNow;
            room.WinnerTeam = null;
            room.WinnerUserId = null;
            room.WinnerName = null;

            int redIdx = 0, blueIdx = 0, ffaIdx = 0;
            foreach (var p in room.Players)
            {
                var maxHp = GetRoleMaxHp(p.Role, room.HpMultiplier);
                p.MaxHp = maxHp;
                p.Hp = maxHp;
                p.ShieldHp = (p.Role == "Paladin" ? 75 : (p.Role == "Gundam" ? 50 : 0)) * Math.Min(10, room.HpMultiplier);
                p.Alive = true;
                p.Kills = 0;
                p.Deaths = 0;
                p.Moving = false;
                if (room.Mode == "FFA")
                {
                    var sp = FfaSpawns[ffaIdx++ % FfaSpawns.Length];
                    p.X = sp.X; p.Y = sp.Y; p.Facing = sp.X < 480 ? "east" : "west";
                }
                else if (p.Team == "Red")
                {
                    var sp = RedSpawns[redIdx++ % RedSpawns.Length];
                    p.X = sp.X; p.Y = sp.Y; p.Facing = "east";
                }
                else
                {
                    var sp = BlueSpawns[blueIdx++ % BlueSpawns.Length];
                    p.X = sp.X; p.Y = sp.Y; p.Facing = "west";
                }
            }
            return (true, null, room);
        }
    }

    public (bool Ok, PvpRoom? Room) ReturnToLobby(Guid userId)
    {
        lock (_gate)
        {
            var room = GetUserRoom(userId);
            if (room == null) return (false, null);
            if (room.Status == "Finished")
            {
                room.Status = "Lobby";
                foreach (var p in room.Players)
                {
                    p.Ready = p.UserId == room.HostUserId;
                    p.Alive = true;
                    p.Hp = p.MaxHp;
                    p.ShieldHp = 0;
                }
            }
            return (true, room);
        }
    }

    public (bool Ok, PvpRoom? Room, PvpParticipant? Player) UpdatePlayerState(
        Guid userId, double x, double y, string facing, bool moving, int? shieldHp = null, int? healHp = null)
    {
        lock (_gate)
        {
            var room = GetUserRoom(userId);
            if (room == null || room.Status != "InMatch") return (false, null, null);
            var me = room.Players.FirstOrDefault(p => p.UserId == userId);
            if (me == null || !me.Alive) return (false, room, me);
            me.X = Math.Clamp(x, 40, 920);
            me.Y = Math.Clamp(y, 80, 680);
            me.Facing = string.IsNullOrWhiteSpace(facing) ? me.Facing : facing;
            me.Moving = moving;
            if (shieldHp.HasValue) me.ShieldHp = Math.Clamp(shieldHp.Value, 0, 600);
            if (healHp.HasValue && healHp.Value > 0) me.Hp = Math.Min(me.MaxHp, me.Hp + Math.Min(600, healHp.Value));
            return (true, room, me);
        }
    }

    public (bool Hit, PvpRoom? Room, PvpParticipant? Attacker, PvpParticipant? Target, int FinalDamage, bool Killed, bool MatchEnded)
        ApplyHit(Guid attackerId, Guid targetId, int rawDamage, string? label = null)
    {
        lock (_gate)
        {
            var room = GetUserRoom(attackerId);
            if (room == null || room.Status != "InMatch") return (false, null, null, null, 0, false, false);
            var attacker = room.Players.FirstOrDefault(p => p.UserId == attackerId);
            var target = room.Players.FirstOrDefault(p => p.UserId == targetId);
            if (attacker == null || target == null || !attacker.Alive || !target.Alive || attacker.UserId == target.UserId)
                return (false, room, attacker, target, 0, false, false);

            // Chặn bắn đồng đội trong chế độ 1v1 / 2v2 / 4v4
            if (room.Mode != "FFA" && string.Equals(attacker.Team, target.Team, StringComparison.OrdinalIgnoreCase))
                return (false, room, attacker, target, 0, false, false);

            var now = DateTime.UtcNow;
            int dmg = Math.Clamp(rawDamage, 10, 450);
            if (target.CorrodeUntilUtc > now)
            {
                dmg = Math.Min(480, (int)Math.Round(dmg * 1.2));
            }
            if (!string.IsNullOrEmpty(label) && label.Contains("corrode:", StringComparison.OrdinalIgnoreCase))
            {
                target.CorrodeUntilUtc = now.AddSeconds(3.5);
            }

            bool shieldBreak = !string.IsNullOrEmpty(label) && label.Contains("sbreak:1", StringComparison.OrdinalIgnoreCase);
            int remaining = dmg;
            if (target.ShieldHp > 0)
            {
                if (shieldBreak)
                {
                    int brokenShield = Math.Min(target.ShieldHp, remaining * 2);
                    target.ShieldHp -= brokenShield;
                    remaining = Math.Max(0, remaining - brokenShield / 2);
                }
                else
                {
                    int absorbed = Math.Min(target.ShieldHp, remaining);
                    target.ShieldHp -= absorbed;
                    remaining -= absorbed;
                }
            }
            if (remaining > 0)
            {
                target.Hp = Math.Max(0, target.Hp - remaining);
            }

            bool killed = false;
            bool matchEnded = false;
            if (target.Hp <= 0)
            {
                target.Alive = false;
                target.Deaths += 1;
                attacker.Kills += 1;
                killed = true;
                matchEnded = CheckWinnerLocked(room);
            }

            return (true, room, attacker, target, dmg, killed, matchEnded);
        }
    }

    private bool CheckWinnerLocked(PvpRoom room)
    {
        if (room.Status != "InMatch") return false;
        if (room.Mode == "FFA")
        {
            var alive = room.Players.Where(p => p.Alive).ToList();
            if (alive.Count <= 1)
            {
                room.Status = "Finished";
                room.WinnerTeam = "FFA";
                room.WinnerUserId = alive.FirstOrDefault()?.UserId;
                room.WinnerName = alive.FirstOrDefault()?.DisplayName ?? "Hòa";
                return true;
            }
            return false;
        }
        else
        {
            bool redAlive = room.Players.Any(p => p.Team == "Red" && p.Alive);
            bool blueAlive = room.Players.Any(p => p.Team == "Blue" && p.Alive);
            if (!redAlive || !blueAlive)
            {
                room.Status = "Finished";
                room.WinnerTeam = redAlive ? "Red" : (blueAlive ? "Blue" : "Draw");
                room.WinnerName = room.WinnerTeam == "Red" ? "Đội Đỏ" : (room.WinnerTeam == "Blue" ? "Đội Xanh" : "Hòa");
                return true;
            }
            return false;
        }
    }
}

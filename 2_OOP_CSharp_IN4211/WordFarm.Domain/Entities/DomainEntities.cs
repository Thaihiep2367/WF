// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Các Thực Thể Giàu Hành Vi (Rich Entities)
// Áp dụng triệt để Tính Đóng Gói (Encapsulation): private set, factory Create(),
// và State Machine (FarmPlot, BattleSession) chuẩn Câu 1 & Câu 2 Đề thi IN4211.
// ============================================================================
using System.Text.RegularExpressions;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Domain.Entities;

/// <summary>Thực thể Tài khoản người chơi (Auth & Security Chương 5 IN4211).</summary>
public class User
{
    public Guid Id { get; private set; }               // Khóa chính UUID
    public string Username { get; private set; } = ""; // Tên đăng nhập duy nhất (3-20 ký tự)
    public string? Email { get; private set; }         // Email xác thực OTP & khôi phục mật khẩu
    public string PasswordHash { get; private set; } = ""; // Mật khẩu đã băm có muối (PBKDF2)
    public bool IsBanned { get; private set; }         // Cờ khóa tài khoản (Ban)
    public string? BanReason { get; private set; }     // Lý do khóa tài khoản
    public DateTime? BannedAtUtc { get; private set; } // Thời điểm khóa tài khoản
    public DateTime? BanUntilUtc { get; private set; } // Hạn mở khóa (null = vĩnh viễn)
    public DateTime? MutedUntilUtc { get; private set; } // Hạn tắt chat / tương tác xã hội
    public string? MuteReason { get; private set; }    // Lý do mute
    public bool UsedCheat { get; private set; }        // Đã từng kích hoạt mã Cheat lợi thế (loại khỏi Bảng Xếp Hạng)
    public DateTime CreatedAtUtc { get; private set; } // Thời điểm tạo tài khoản chuẩn UTC

    protected User() { } // Constructor protected phục vụ EF Core materialize

    private User(Guid id, string username, string passwordHash, DateTime createdAtUtc, string? email = null)
    {
        Id = id;                       // Gán mã định danh UUID
        Username = username;           // Gán tên đăng nhập đã chuẩn hóa
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        PasswordHash = passwordHash;   // Gán chuỗi mật khẩu đã băm
        CreatedAtUtc = createdAtUtc;   // Lưu thời điểm tạo chuẩn UTC
    }

    /// <summary>Factory Method khởi tạo User hợp lệ (kiểm tra luật nghiệp vụ trước khi tạo).</summary>
    public static User Create(string username, string passwordHash, string? email = null)
    {
        var clean = (username ?? "").Trim(); // Cắt khoảng trắng đầu cuối
        if (!Regex.IsMatch(clean, @"^[a-zA-Z0-9_]{3,20}$"))
            throw new DomainException("Username phải dài 3–20 ký tự (chỉ gồm chữ, số, dấu gạch dưới).", "INVALID_USERNAME", 400);
        if (string.IsNullOrWhiteSpace(passwordHash))
            throw new DomainException("PasswordHash không được rỗng.", "INVALID_PASSWORD_HASH", 400);

        return new User(Guid.NewGuid(), clean, passwordHash, DateTime.UtcNow, email); // Tạo thực thể hợp lệ
    }

    public void SetEmail(string? email)
        => Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();

    public void ChangePasswordHash(string newPasswordHash)
    {
        if (string.IsNullOrWhiteSpace(newPasswordHash))
            throw new DomainException("PasswordHash không được rỗng.", "INVALID_PASSWORD_HASH", 400);
        PasswordHash = newPasswordHash;
    }

    public void Ban(string? reason, DateTime? untilUtc = null)
    {
        IsBanned = true;
        BanReason = string.IsNullOrWhiteSpace(reason) ? "Vi phạm quy định cộng đồng" : reason.Trim()[..Math.Min(200, reason.Trim().Length)];
        BannedAtUtc = DateTime.UtcNow;
        BanUntilUtc = untilUtc;
    }

    public void Unban()
    {
        IsBanned = false;
        BanReason = null;
        BannedAtUtc = null;
        BanUntilUtc = null;
    }

    public bool IsEffectivelyBanned(DateTime utcNow)
        => IsBanned && (BanUntilUtc == null || BanUntilUtc > utcNow);

    public void Mute(DateTime untilUtc, string? reason)
    {
        MutedUntilUtc = untilUtc;
        MuteReason = string.IsNullOrWhiteSpace(reason) ? "Bị hạn chế trò chuyện bởi Quản trị viên" : reason.Trim()[..Math.Min(200, reason.Trim().Length)];
    }

    public void Unmute()
    {
        MutedUntilUtc = null;
        MuteReason = null;
    }

    public void MarkUsedCheat() => UsedCheat = true;
    public void ClearUsedCheat() => UsedCheat = false;
}

/// <summary>Thực thể Báo lỗi / Tố cáo / Góp ý từ người chơi gửi lên Admin Dashboard.</summary>
public class PlayerReport
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string Username { get; private set; } = "";
    public string Category { get; private set; } = "BUG"; // BUG | REPORT_PLAYER | SUGGESTION | OTHER
    public string Title { get; private set; } = "";
    public string Description { get; private set; } = "";
    public string Status { get; private set; } = "Open"; // Open | InProgress | Resolved
    public string AdminNote { get; private set; } = "";
    public string? HandledBy { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime UpdatedAtUtc { get; private set; }

    protected PlayerReport() { }

    public static PlayerReport Create(Guid userId, string username, string category, string title, string description)
        => new()
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Username = string.IsNullOrWhiteSpace(username) ? "player" : username[..Math.Min(32, username.Length)],
            Category = string.IsNullOrWhiteSpace(category) ? "BUG" : category.Trim().ToUpperInvariant(),
            Title = (title ?? "").Trim()[..Math.Min(120, (title ?? "").Trim().Length)],
            Description = (description ?? "").Trim()[..Math.Min(1000, (description ?? "").Trim().Length)],
            Status = "Open",
            AdminNote = "",
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow
        };

    public void UpdateStatus(string status, string? adminNote, string handledBy)
    {
        if (status is "Open" or "InProgress" or "Resolved") Status = status;
        if (adminNote != null) AdminNote = adminNote.Trim()[..Math.Min(300, adminNote.Trim().Length)];
        HandledBy = string.IsNullOrWhiteSpace(handledBy) ? "admin" : handledBy;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Thực thể mã OTP 6 chữ số xác thực Email khi Đăng ký hoặc Quên mật khẩu.</summary>
public class EmailOtpCode
{
    public Guid Id { get; private set; }
    public string Email { get; private set; } = "";
    public string Purpose { get; private set; } = "REGISTER"; // REGISTER | RESET_PASSWORD
    public string Code { get; private set; } = "";
    public DateTime ExpiresAtUtc { get; private set; }
    public bool IsUsed { get; private set; }
    public int Attempts { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    protected EmailOtpCode() { }

    public static EmailOtpCode Create(string email, string purpose, string code, TimeSpan lifetime)
        => new()
        {
            Id = Guid.NewGuid(),
            Email = (email ?? "").Trim().ToLowerInvariant(),
            Purpose = (purpose ?? "REGISTER").Trim().ToUpperInvariant(),
            Code = (code ?? "").Trim(),
            ExpiresAtUtc = DateTime.UtcNow.Add(lifetime),
            IsUsed = false,
            Attempts = 0,
            CreatedAtUtc = DateTime.UtcNow
        };

    public void MarkUsed() => IsUsed = true;
    public void IncrementAttempts() => Attempts += 1;
}

/// <summary>Thực thể RefreshToken xoay vòng phiên đăng nhập an toàn (Chương 5 IN4211).</summary>
public class RefreshToken
{
    public Guid Id { get; private set; }             // Khóa chính
    public Guid UserId { get; private set; }         // Tham chiếu tới User sở hữu token
    public string Token { get; private set; } = "";  // Chuỗi token ngẫu nhiên mật mã học
    public DateTime ExpiresAtUtc { get; private set; } // Thời điểm hết hạn
    public bool IsRevoked { get; private set; }      // Cờ đã thu hồi (đăng xuất / đã xoay vòng)
    public Guid? SessionId { get; private set; }     // Gắn chặt với phiên đăng nhập duy nhất (Single Session)

    protected RefreshToken() { }

    public static RefreshToken Create(Guid userId, string token, TimeSpan lifetime, Guid? sessionId = null)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId không hợp lệ.");
        if (string.IsNullOrWhiteSpace(token)) throw new ArgumentException("Token không được trống.");
        return new RefreshToken
        {
            Id = Guid.NewGuid(),                      // Khởi tạo ID mới
            UserId = userId,                          // Gắn chủ sở hữu
            Token = token,                            // Gắn giá trị token
            ExpiresAtUtc = DateTime.UtcNow.Add(lifetime), // Thiết lập hạn sử dụng
            IsRevoked = false,                        // Mặc định đang hoạt động
            SessionId = sessionId                     // Gắn mã phiên đăng nhập hiện tại
        };
    }

    /// <summary>Kiểm tra token còn hiệu lực sử dụng hay không.</summary>
    public bool IsActive(DateTime utcNow) => !IsRevoked && utcNow < ExpiresAtUtc;

    /// <summary>Thu hồi token (dùng khi Logout hoặc Rotation).</summary>
    public void Revoke() => IsRevoked = true;
}

/// <summary>Thực thể Hồ sơ Anh hùng Trình (Aggregate Root của tiến trình người chơi).</summary>
public class HeroProfile
{
    public Guid UserId { get; private set; }           // Khóa chính 1-1 với User
    public string DisplayName { get; private set; } = "Trình"; // Tên hiển thị mặc định: Trình
    public HeroRole Role { get; private set; } = HeroRole.Farmer; // Role mặc định khi đăng ký: Nông Dân
    public int Level { get; private set; } = 1;        // Cấp độ hiện tại
    public int Exp { get; private set; } = 0;          // Kinh nghiệm (100 EXP lên 1 cấp)
    public int Gold { get; private set; } = 320;       // Vàng khởi đầu: 320G
    public int UnlockedStage { get; private set; } = 1;// Màn cao nhất đã mở (1..10, thắng màn trước mở màn sau)
    public int ScarecrowHp { get; private set; } = 2;  // Bù Nhìn Rơm 2 HP độc quyền Nông Dân
    public string LoadoutJson { get; private set; } = "[\"carrot\",\"tomato\",\"potato\"]"; // 3 ô nông sản làm máu
    public string ActiveBagJson { get; private set; } = "[]"; // Tài khoản mới không có sẵn vật phẩm chiến đấu (tự mua ở Làng Cổ!)
    public string UnlockedRolesJson { get; private set; } = "[\"Farmer\"]"; // Danh sách Role đã mở khóa
    public double PosX { get; private set; } = 12.0;   // Tọa độ X trên bản đồ Nông Trại 2.5D
    public double PosY { get; private set; } = 8.0;    // Tọa độ Y trên bản đồ Nông Trại 2.5D
    public string Facing { get; private set; } = "south"; // Hướng nhìn 8 chiều hiện tại
    public DateTime UpdatedAtUtc { get; private set; } // Thời điểm cập nhật cuối

    protected HeroProfile() { }

    /// <summary>Factory khởi tạo hồ sơ tân thủ (mặc định Nông Dân, Lv.1, 320G, Màn 1, xuất phát trong Nhà).</summary>
    public static HeroProfile CreateDefault(Guid userId, string username, string? displayName = null)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId không được rỗng.");
        var cleanDisplay = string.IsNullOrWhiteSpace(displayName) ? (string.IsNullOrWhiteSpace(username) ? "Trình" : username.Trim()) : displayName.Trim();
        if (cleanDisplay.Length > 32) cleanDisplay = cleanDisplay[..32];
        return new HeroProfile
        {
            UserId = userId,                   // Liên kết khóa ngoại User
            DisplayName = cleanDisplay,        // Tên hiển thị in-game
            Role = HeroRole.Farmer,            // Mặc định Nông Dân
            Level = 1,                         // Cấp 1
            Exp = 0,                           // 0 EXP
            Gold = 320,                        // 320 Vàng khởi đầu
            UnlockedStage = 1,                 // Mở sẵn Màn 1
            ScarecrowHp = 2,                   // Bù Nhìn 2 HP
            PosX = 3.5,                        // Xuất phát trong Nhà Chính cạnh giường
            PosY = 6.2,
            Facing = "south",
            UpdatedAtUtc = DateTime.UtcNow     // Thời điểm khởi tạo
        };
    }

    /// <summary>Cập nhật tên hiển thị in-game (2–24 ký tự).</summary>
    public void SetDisplayName(string newDisplayName)
    {
        var clean = (newDisplayName ?? "").Trim();
        if (clean.Length < 2 || clean.Length > 24)
            throw new DomainException("Tên in-game phải dài từ 2 đến 24 ký tự!", "INVALID_DISPLAY_NAME", 400);
        DisplayName = clean;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Reset toàn bộ dữ liệu chơi game của Hero về trạng thái tân thủ (giữ nguyên UserId).</summary>
    public void ResetToStarter(string fallbackUsername)
    {
        DisplayName = string.IsNullOrWhiteSpace(fallbackUsername) ? "Nông Dân" : fallbackUsername.Trim();
        Role = HeroRole.Farmer;
        Level = 1;
        Exp = 0;
        Gold = 320;
        UnlockedStage = 1;
        ScarecrowHp = 2;
        LoadoutJson = "[\"carrot\",\"tomato\",\"potato\"]";
        ActiveBagJson = "[]";
        UnlockedRolesJson = "[\"Farmer\"]";
        PosX = 3.5;
        PosY = 6.2;
        Facing = "south";
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Trừ tiền vàng an toàn (bảo vệ bất biến Gold >= 0).</summary>
    public void SpendGold(int amount)
    {
        if (amount <= 0) throw new DomainException("Số vàng chi tiêu phải lớn hơn 0.");
        if (Gold < amount) throw new InsufficientGoldException(amount, Gold); // Chặn âm tiền
        Gold -= amount;                        // Trừ vàng hợp lệ
        UpdatedAtUtc = DateTime.UtcNow;        // Cập nhật dấu thời gian
    }

    /// <summary>Cộng tiền vàng thưởng / bán nông sản.</summary>
    public void AddGold(int amount)
    {
        if (amount <= 0) return;               // Bỏ qua nếu <= 0
        Gold += amount;                        // Cộng vàng
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cộng kinh nghiệm và tự động lên cấp mỗi 100 EXP.</summary>
    public void AddExp(int amount)
    {
        if (amount <= 0) return;
        Exp += amount;                         // Cộng dồn EXP
        while (Exp >= 100)                     // Đủ 100 EXP tự động tăng cấp
        {
            Exp -= 100;
            Level += 1;
        }
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Đổi chức vụ chiến đấu (1 trong 5 Role).</summary>
    public void ChangeRole(HeroRole newRole)
    {
        Role = newRole;                        // Cập nhật chức vụ mới
        if (newRole == HeroRole.Farmer) ScarecrowHp = 2; // Phục hồi Bù Nhìn khi chọn Nông Dân
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cập nhật 3 ô nông sản làm máu (đã qua RoleLoadoutSpecification kiểm duyệt).</summary>
    public void SetLoadoutJson(string loadoutJson)
    {
        LoadoutJson = loadoutJson;             // Lưu JSON 3 ô máu
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cập nhật 6 ô vật phẩm mang vào Túi chiến đấu [I].</summary>
    public void SetActiveBagJson(string bagJson)
    {
        ActiveBagJson = bagJson;               // Lưu JSON 6 ô túi
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cập nhật danh sách chức vụ đã mở khóa.</summary>
    public void SetUnlockedRolesJson(string rolesJson)
    {
        UnlockedRolesJson = rolesJson;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Mở khóa màn đấu tiếp theo sau khi thắng (tối đa Màn 25).</summary>
    public void UnlockNextStage(int clearedStage)
    {
        if (clearedStage >= UnlockedStage && UnlockedStage < 25)
            UnlockedStage = Math.Min(25, clearedStage + 1); // Thắng màn trước mới mở màn sau (tối đa 25)
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Lưu vị trí & hướng di chuyển trên bản đồ Nông Trại 2.5D.</summary>
    public void UpdatePosition(double x, double y, string facing)
    {
        PosX = Math.Clamp(x, 0, 40);           // Ràng buộc tọa độ trong biên bản đồ
        PosY = Math.Clamp(y, 0, 30);
        Facing = string.IsNullOrWhiteSpace(facing) ? "south" : facing;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Đồng bộ các chỉ số lõi từ gói Cloud Save đã xác thực của phiên hiện hành.</summary>
    public void SyncCoreStats(int level, int exp, int gold, int unlockedStage, HeroRole role, string unlockedRolesJson, string loadoutJson, string activeBagJson, double posX, double posY, string facing)
    {
        Level = Math.Max(1, level);
        Exp = Math.Max(0, exp);
        Gold = Math.Max(0, gold);
        UnlockedStage = Math.Clamp(unlockedStage, 1, 25);
        Role = role;
        if (!string.IsNullOrWhiteSpace(unlockedRolesJson)) UnlockedRolesJson = unlockedRolesJson;
        if (!string.IsNullOrWhiteSpace(loadoutJson)) LoadoutJson = loadoutJson;
        if (!string.IsNullOrWhiteSpace(activeBagJson)) ActiveBagJson = activeBagJson;
        PosX = Math.Clamp(posX, 0, 40);
        PosY = Math.Clamp(posY, 0, 30);
        Facing = string.IsNullOrWhiteSpace(facing) ? "south" : facing;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Thực thể Lưu Tiến Trình Đầy Đủ trên Server (Full Cloud State + Optimistic Concurrency).</summary>
public class PlayerCloudState
{
    public Guid UserId { get; private set; }
    public long StateVersion { get; private set; } = 1;
    public string StateJson { get; private set; } = "{}";
    public DateTime UpdatedAtUtc { get; private set; } = DateTime.UtcNow;

    protected PlayerCloudState() { }

    public static PlayerCloudState Create(Guid userId, string stateJson)
        => new() { UserId = userId, StateVersion = 1, StateJson = string.IsNullOrWhiteSpace(stateJson) ? "{}" : stateJson, UpdatedAtUtc = DateTime.UtcNow };

    public void Update(string stateJson, long? expectedVersion)
    {
        if (expectedVersion.HasValue && expectedVersion.Value > 0 && expectedVersion.Value != StateVersion)
            throw new DomainException("Dữ liệu tài khoản đã được cập nhật từ phiên mới hơn. Vui lòng tải lại!", "STATE_VERSION_CONFLICT", 409);
        StateJson = string.IsNullOrWhiteSpace(stateJson) ? "{}" : stateJson;
        StateVersion += 1;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Thực thể Phiên Đăng Nhập Duy Nhất (Single Active Session per Account / Server).</summary>
public class ActiveSession
{
    public Guid UserId { get; private set; }
    public Guid SessionId { get; private set; }
    public string Username { get; private set; } = "";
    public string DeviceLabel { get; private set; } = "Web Browser";
    public string IpAddress { get; private set; } = "";
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime LastHeartbeatUtc { get; private set; }
    public DateTime ExpiresAtUtc { get; private set; }

    protected ActiveSession() { }

    public static ActiveSession Create(Guid userId, Guid sessionId, string username, string deviceLabel, string ipAddress, TimeSpan lifetime)
    {
        var now = DateTime.UtcNow;
        return new ActiveSession
        {
            UserId = userId,
            SessionId = sessionId,
            Username = username,
            DeviceLabel = string.IsNullOrWhiteSpace(deviceLabel) ? "Web Browser" : deviceLabel[..Math.Min(120, deviceLabel.Length)],
            IpAddress = ipAddress ?? "",
            CreatedAtUtc = now,
            LastHeartbeatUtc = now,
            ExpiresAtUtc = now.Add(lifetime)
        };
    }

    public void Replace(Guid newSessionId, string deviceLabel, string ipAddress, TimeSpan lifetime)
    {
        var now = DateTime.UtcNow;
        SessionId = newSessionId;
        DeviceLabel = string.IsNullOrWhiteSpace(deviceLabel) ? "Web Browser" : deviceLabel[..Math.Min(120, deviceLabel.Length)];
        IpAddress = ipAddress ?? "";
        CreatedAtUtc = now;
        LastHeartbeatUtc = now;
        ExpiresAtUtc = now.Add(lifetime);
    }

    public void Touch(TimeSpan lifetime)
    {
        var now = DateTime.UtcNow;
        LastHeartbeatUtc = now;
        ExpiresAtUtc = now.Add(lifetime);
    }
}

/// <summary>Cấu hình cân bằng game toàn server do Admin chỉnh sửa trực tiếp (tỷ lệ Gacha, giá bán, nhân vật...).</summary>
public class GameAdminConfig
{
    public string ConfigKey { get; private set; } = "global";
    public string ConfigJson { get; private set; } = "{}";
    public string UpdatedBy { get; private set; } = "system";
    public DateTime UpdatedAtUtc { get; private set; } = DateTime.UtcNow;

    protected GameAdminConfig() { }

    public static GameAdminConfig Create(string configKey, string configJson, string updatedBy)
        => new()
        {
            ConfigKey = string.IsNullOrWhiteSpace(configKey) ? "global" : configKey,
            ConfigJson = string.IsNullOrWhiteSpace(configJson) ? "{}" : configJson,
            UpdatedBy = string.IsNullOrWhiteSpace(updatedBy) ? "admin" : updatedBy,
            UpdatedAtUtc = DateTime.UtcNow
        };

    public void Update(string configJson, string updatedBy)
    {
        ConfigJson = string.IsNullOrWhiteSpace(configJson) ? "{}" : configJson;
        UpdatedBy = string.IsNullOrWhiteSpace(updatedBy) ? "admin" : updatedBy;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Nhật ký kiểm toán mọi thao tác quản trị của Admin (lưu bền vững trong PostgreSQL/SQLite).</summary>
public class AdminAuditLog
{
    public Guid Id { get; private set; }
    public string AdminUsername { get; private set; } = "";
    public string Action { get; private set; } = "";
    public string Target { get; private set; } = "";
    public string Summary { get; private set; } = "";
    public string IpAddress { get; private set; } = "";
    public DateTime CreatedAtUtc { get; private set; }

    protected AdminAuditLog() { }

    public static AdminAuditLog Create(string adminUsername, string action, string target, string summary, string ipAddress)
        => new()
        {
            Id = Guid.NewGuid(),
            AdminUsername = string.IsNullOrWhiteSpace(adminUsername) ? "admin" : adminUsername[..Math.Min(32, adminUsername.Length)],
            Action = string.IsNullOrWhiteSpace(action) ? "ACTION" : action[..Math.Min(48, action.Length)],
            Target = (target ?? "")[..Math.Min(64, (target ?? "").Length)],
            Summary = (summary ?? "")[..Math.Min(500, (summary ?? "").Length)],
            IpAddress = (ipAddress ?? "")[..Math.Min(64, (ipAddress ?? "").Length)],
            CreatedAtUtc = DateTime.UtcNow
        };
}

/// <summary>
/// Thực thể Ô Đất Nông Trại (16 ô: 0..15) với State Machine nghiêm ngặt (Chuẩn Câu 2 Đề thi IN4211):
/// Empty --Till()--> Tilled --Plant()--> Growing <--CurePest()/TriggerPest()--> Pest
/// Growing --CheckMaturity()--> Harvestable --Harvest()--> Empty.
/// </summary>
public class FarmPlot
{
    public Guid UserId { get; private set; }           // Chủ sở hữu ô đất
    public int PlotIndex { get; private set; }         // Chỉ số ô đất (0..15)
    public string? CropKey { get; private set; }       // Loại cây đang trồng (null nếu trống)
    public PlotState State { get; private set; } = PlotState.Empty; // Trạng thái hiện tại
    public bool IsWatered { get; private set; }        // Đã tưới nước giảm 20% thời gian chưa
    public DateTime? PlantedAtUtc { get; private set; }// Mốc gieo hạt chuẩn giờ Server
    public DateTime? MatureAtUtc { get; private set; } // Mốc chín chuẩn giờ Server (chống hack giờ!)
    public DateTime? PestPausedAtUtc { get; private set; } // Mốc tạm dừng do sâu bệnh

    protected FarmPlot() { }

    public static FarmPlot CreateEmpty(Guid userId, int plotIndex)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId rỗng.");
        if (plotIndex < 0 || plotIndex > 15) throw new ArgumentOutOfRangeException(nameof(plotIndex), "Chỉ hỗ trợ 16 ô đất (0..15).");
        return new FarmPlot { UserId = userId, PlotIndex = plotIndex, State = PlotState.Empty };
    }

    /// <summary>Chuyển trạng thái Empty -> Tilled (Cuốc đất).</summary>
    public void Till()
    {
        if (State != PlotState.Empty)
            throw new InvalidOperationException($"Chỉ ô đất trống (Empty) mới được cuốc. Hiện tại: {State}.");
        State = PlotState.Tilled;              // Đánh dấu đã cuốc
    }

    /// <summary>Chuyển trạng thái Tilled -> Growing (BẮT BUỘC đã cuốc đất bằng Cuốc [1]; chưa tưới nên CHƯA chạy thời gian!).</summary>
    public void Plant(string cropKey, DateTime utcNow)
    {
        if (State != PlotState.Tilled)
            throw new InvalidOperationException("Phải dùng Cuốc [1] tạo đất trồng trước rồi mới gieo hạt được!");
        if (!GameCatalogs.Crops.TryGetValue(cropKey, out var spec))
            throw new DomainException($"Loại cây '{cropKey}' không hợp lệ.", "INVALID_CROP", 400);

        CropKey = spec.CropKey;                // Ghi nhận loại cây
        State = PlotState.Growing;             // Đã gieo hạt (chờ tưới nước mới bắt đầu đếm giờ!)
        IsWatered = false;                     // Chưa tưới -> thời gian chưa chạy
        PlantedAtUtc = utcNow;                 // Mốc gieo chuẩn Server
        MatureAtUtc = null;                    // Chỉ gán mốc chín khi người chơi Tưới Nước [2]!
        PestPausedAtUtc = null;
    }

    /// <summary>Tưới nước (đồ vật [2]) -> BẮT ĐẦU chạy thời gian sinh trưởng của cây!</summary>
    public void Water(DateTime utcNow)
    {
        if (State != PlotState.Growing || string.IsNullOrEmpty(CropKey))
            throw new InvalidOperationException("Chỉ có thể tưới nước cho ô đã gieo hạt!");
        if (IsWatered) return;                 // Đã tưới rồi thì bỏ qua

        if (!GameCatalogs.Crops.TryGetValue(CropKey, out var spec))
            throw new DomainException($"Loại cây '{CropKey}' không hợp lệ.", "INVALID_CROP", 400);

        IsWatered = true;                      // Đánh dấu đã tưới ẩm đất
        MatureAtUtc = utcNow.AddSeconds(spec.GrowSeconds); // BẮT ĐẦU tính giờ chín chuẩn giờ Server!
    }

    /// <summary>Kích hoạt sự kiện sâu bệnh tấn công ô đất (Growing -> Pest).</summary>
    public void TriggerPest(DateTime utcNow)
    {
        if (State != PlotState.Growing) return;
        State = PlotState.Pest;                // Tạm ngừng sinh trưởng
        PestPausedAtUtc = utcNow;              // Lưu mốc bị sâu
    }

    /// <summary>Giải đúng câu đố từ vựng để bắt sâu (Pest -> Growing).</summary>
    public void CurePest(DateTime utcNow)
    {
        if (State != PlotState.Pest)
            throw new InvalidOperationException("Ô đất này hiện không có sâu bệnh.");
        if (PestPausedAtUtc.HasValue && MatureAtUtc.HasValue)
        {
            var paused = utcNow - PestPausedAtUtc.Value; // Thời gian bị ngưng do sâu
            MatureAtUtc = MatureAtUtc.Value.Add(paused); // Cộng bù thời gian bị dừng
        }
        PestPausedAtUtc = null;
        State = PlotState.Growing;             // Tiếp tục lớn
    }

    /// <summary>Đồng bộ kiểm tra chín theo giờ Server (chỉ chín khi ĐÃ TƯỚI NƯỚC và đủ giờ!).</summary>
    public void RefreshMaturity(DateTime utcNow)
    {
        if (State == PlotState.Growing && IsWatered && MatureAtUtc.HasValue && utcNow >= MatureAtUtc.Value)
            State = PlotState.Harvestable;     // Đủ giờ chuẩn Server -> Cho phép thu hoạch
    }

    /// <summary>Thu hoạch nông sản (Harvestable -> Empty) và trả về mã cây đã thu hoạch.</summary>
    public string Harvest(DateTime utcNow)
    {
        RefreshMaturity(utcNow);               // Cập nhật lại trạng thái chín theo giờ Server
        if (State != PlotState.Harvestable || string.IsNullOrEmpty(CropKey))
            throw new InvalidOperationException("Cây chưa chín hoặc ô đất đang trống, không thể thu hoạch!");

        var harvested = CropKey;               // Lưu lại loại cây vừa thu hoạch
        CropKey = null;                        // Làm sạch ô đất
        State = PlotState.Empty;               // Trả về trạng thái Empty
        IsWatered = false;
        PlantedAtUtc = null;
        MatureAtUtc = null;
        PestPausedAtUtc = null;
        return harvested;
    }

    /// <summary>Dùng Xẻng nhổ bỏ cây đang trồng / dọn sạch ô đất về trạng thái Empty.</summary>
    public void Clear()
    {
        if (State == PlotState.Empty)
            throw new InvalidOperationException("Ô đất này đang trống rồi!");
        CropKey = null;
        State = PlotState.Empty;
        IsWatered = false;
        PlantedAtUtc = null;
        MatureAtUtc = null;
        PestPausedAtUtc = null;
    }
}

/// <summary>Thực thể Kho Hạt Giống & Nông Sản Thu Hoạch (liên kết tuyệt đối Nông Trại <-> Hang Động).</summary>
public class CropInventory
{
    public Guid UserId { get; private set; }           // Chủ sở hữu
    public string CropKey { get; private set; } = "";  // Mã cây (carrot..pumpkin)
    public int SeedQty { get; private set; }           // Số hạt giống trong túi
    public int ProduceQty { get; private set; }        // Số quả đã thu hoạch (dùng làm máu vào hang!)

    protected CropInventory() { }

    public static CropInventory Create(Guid userId, string cropKey, int seeds = 0, int produce = 0)
        => new() { UserId = userId, CropKey = cropKey, SeedQty = Math.Max(0, seeds), ProduceQty = Math.Max(0, produce) };

    public void AddSeeds(int qty) { if (qty > 0) SeedQty += qty; }
    public void ConsumeSeed(int qty = 1)
    {
        if (SeedQty < qty) throw new DomainException($"Không đủ hạt giống '{CropKey}' để gieo!", "OUT_OF_SEEDS", 400);
        SeedQty -= qty;
    }
    public void AddProduce(int qty) { if (qty > 0) ProduceQty += qty; }
    public void ConsumeProduce(int qty)
    {
        if (ProduceQty < qty) throw new DomainException($"Không đủ nông sản '{CropKey}' trong kho!", "OUT_OF_PRODUCE", 400);
        ProduceQty -= qty;
    }
}

/// <summary>Thực thể Vật phẩm Balo Chiến Đấu (thuộc 24 món Tier D→SS).</summary>
public class BackpackItem
{
    public Guid UserId { get; private set; }            // Chủ sở hữu
    public string ItemCode { get; private set; } = "";  // Mã vật phẩm trong GameCatalogs.CombatItems
    public int Quantity { get; private set; }           // Số lượng sở hữu

    protected BackpackItem() { }

    public static BackpackItem Create(Guid userId, string itemCode, int qty)
        => new() { UserId = userId, ItemCode = itemCode, Quantity = Math.Max(0, qty) };

    public void Add(int qty) { if (qty > 0) Quantity += qty; }
    public void Consume(int qty = 1)
    {
        if (Quantity < qty) throw new DomainException($"Hết vật phẩm '{ItemCode}' trong túi!", "OUT_OF_ITEM", 400);
        Quantity -= qty;
    }
}

/// <summary>Thực thể Từ vựng trong Kho 100 Nông sản Việt Nam.</summary>
public class VocabularyWord
{
    public int Id { get; private set; }                // Mã số 1..100
    public string Word { get; private set; } = "";     // Từ tiếng Anh viết hoa (VD: APPLE, CARROT)
    public string MeaningVi { get; private set; } = "";// Nghĩa tiếng Việt chuẩn
    public string Category { get; private set; } = ""; // Phân loại (Trái cây / Rau củ / Gia vị)
    public string ClueVi { get; private set; } = "";   // Câu gợi ý không để lộ từ tiếng Anh

    protected VocabularyWord() { }

    public static VocabularyWord Create(int id, string word, string meaningVi, string category, string clueVi)
        => new() { Id = id, Word = word.Trim().ToUpperInvariant(), MeaningVi = meaningVi, Category = category, ClueVi = clueVi };

    public void Update(string word, string meaningVi, string category, string clueVi)
    {
        if (!string.IsNullOrWhiteSpace(word)) Word = word.Trim().ToUpperInvariant();
        if (!string.IsNullOrWhiteSpace(meaningVi)) MeaningVi = meaningVi.Trim();
        if (!string.IsNullOrWhiteSpace(category)) Category = category.Trim();
        if (!string.IsNullOrWhiteSpace(clueVi)) ClueVi = clueVi.Trim();
    }
}

/// <summary>Thực thể Mã Giftcode thưởng Vàng & Vật phẩm do Admin tạo.</summary>
public class GiftCode
{
    public string Code { get; private set; } = "";
    public int GoldReward { get; private set; }
    public string? ItemCode { get; private set; }
    public int ItemQty { get; private set; }
    public int MaxUses { get; private set; } = 100;
    public int UsedCount { get; private set; }
    public bool IsActive { get; private set; } = true;
    public string Note { get; private set; } = "";
    public DateTime? ExpiresAtUtc { get; private set; }
    public string CreatedBy { get; private set; } = "admin";
    public DateTime CreatedAtUtc { get; private set; } = DateTime.UtcNow;

    protected GiftCode() { }

    public static GiftCode Create(string code, int goldReward, string? itemCode, int itemQty, int maxUses, DateTime? expiresAtUtc, string note, string createdBy)
        => new()
        {
            Code = code.Trim().ToUpperInvariant(),
            GoldReward = Math.Max(0, goldReward),
            ItemCode = string.IsNullOrWhiteSpace(itemCode) ? null : itemCode.Trim(),
            ItemQty = Math.Max(0, itemQty),
            MaxUses = Math.Max(1, maxUses),
            UsedCount = 0,
            IsActive = true,
            Note = (note ?? "").Trim(),
            ExpiresAtUtc = expiresAtUtc,
            CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "admin" : createdBy,
            CreatedAtUtc = DateTime.UtcNow
        };

    public void SetActive(bool active) => IsActive = active;
    public void IncrementUsed() => UsedCount += 1;
}

/// <summary>Lịch sử người chơi đã nhập Giftcode (chống nhập trùng mỗi tài khoản 1 lần).</summary>
public class GiftCodeRedemption
{
    public Guid UserId { get; private set; }
    public string Code { get; private set; } = "";
    public DateTime RedeemedAtUtc { get; private set; } = DateTime.UtcNow;

    protected GiftCodeRedemption() { }

    public static GiftCodeRedemption Create(Guid userId, string code)
        => new() { UserId = userId, Code = code.Trim().ToUpperInvariant(), RedeemedAtUtc = DateTime.UtcNow };
}

/// <summary>Thực thể Tiến trình Học thuộc Từ vựng theo từng người chơi.</summary>
public class UserVocabProgress
{
    public Guid UserId { get; private set; }
    public int VocabId { get; private set; }
    public VocabMastery Mastery { get; private set; } = VocabMastery.Unseen; // Unseen / NeedReview / Mastered
    public DateTime LastPracticedUtc { get; private set; }

    protected UserVocabProgress() { }

    public static UserVocabProgress Create(Guid userId, int vocabId, VocabMastery mastery)
        => new() { UserId = userId, VocabId = vocabId, Mastery = mastery, LastPracticedUtc = DateTime.UtcNow };

    public void UpdateMastery(VocabMastery mastery)
    {
        Mastery = mastery;                     // Cập nhật Đã thuộc (Xanh) hoặc Cần ôn (Đỏ)
        LastPracticedUtc = DateTime.UtcNow;
    }
}

/// <summary>Thực thể ghi nhận loài Quái vật đã từng gặp (để Popup Cuộn Giấy chỉ bật 1 lần duy nhất).</summary>
public class SeenMonster
{
    public Guid UserId { get; private set; }
    public string MonsterCode { get; private set; } = ""; // Mã loài quái (VD: skeleton_swordsman, stone_dragon_boss)
    public DateTime FirstSeenUtc { get; private set; }

    protected SeenMonster() { }

    public static SeenMonster Create(Guid userId, string monsterCode)
        => new() { UserId = userId, MonsterCode = monsterCode, FirstSeenUtc = DateTime.UtcNow };
}

/// <summary>Thực thể Phiên Chiến Đấu 10 Màn Multi-Wave với State Machine nghiêm ngặt.</summary>
public class BattleSession
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public int StageNumber { get; private set; }        // Màn 1..10
    public int CurrentWave { get; private set; } = 1;   // Đợt hiện tại (1..TotalWaves)
    public int TotalWaves { get; private set; } = 2;    // Tổng số đợt của màn
    public BattleState State { get; private set; } = BattleState.Preparing; // State Machine
    public int GoldEarned { get; private set; }         // Vàng thưởng sau trận
    public int ExpEarned { get; private set; }          // EXP thưởng sau trận
    public DateTime StartedAtUtc { get; private set; }
    public DateTime? FinishedAtUtc { get; private set; }

    protected BattleSession() { }

    public static BattleSession Create(Guid userId, int stageNumber, int totalWaves)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId rỗng.");
        if (stageNumber < 1 || stageNumber > 10) throw new DomainException("Chỉ hỗ trợ Màn 1 đến Màn 10.", "INVALID_STAGE", 400);
        return new BattleSession
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            StageNumber = stageNumber,
            CurrentWave = 1,
            TotalWaves = Math.Max(1, totalWaves),
            State = BattleState.InProgress,    // Vào thẳng trạng thái đang chiến đấu
            StartedAtUtc = DateTime.UtcNow
        };
    }

    /// <summary>Chuyển sang đợt quái kế tiếp (chỉ hợp lệ khi đang InProgress).</summary>
    public void AdvanceWave()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Không thể chuyển đợt khi trận đang ở trạng thái {State}.");
        if (CurrentWave < TotalWaves) CurrentWave += 1;
    }

    /// <summary>Chốt Chiến Thắng (trạng thái kết thúc — không thể sửa đổi sau khi thắng).</summary>
    public void CompleteVictory(int goldEarned, int expEarned)
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Trận đấu đã kết thúc ({State}), không thể ghi đè kết quả.");
        State = BattleState.Victory;           // Đánh dấu Victory
        GoldEarned = Math.Max(0, goldEarned);
        ExpEarned = Math.Max(0, expEarned);
        FinishedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Chốt Thất Bại (trạng thái kết thúc).</summary>
    public void CompleteDefeat()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Trận đấu đã kết thúc ({State}).");
        State = BattleState.Defeat;            // Đánh dấu Defeat
        FinishedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Người chơi rút lui về Nông Trại.</summary>
    public void Retreat()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Không thể rút lui khi trận đang ở trạng thái {State}.");
        State = BattleState.Retreated;
        FinishedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Quan hệ kết bạn giữa 2 người chơi (chỉ bạn bè đã chấp nhận mới được xin vào Thế Giới Co-op!).</summary>
public class Friendship
{
    public Guid Id { get; private set; }
    public Guid RequesterId { get; private set; }
    public Guid AddresseeId { get; private set; }
    public string Status { get; private set; } = "Pending"; // Pending | Accepted
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime UpdatedAtUtc { get; private set; }

    protected Friendship() { }

    public static Friendship CreatePending(Guid requesterId, Guid addresseeId)
    {
        if (requesterId == Guid.Empty || addresseeId == Guid.Empty)
            throw new ArgumentException("UserId không hợp lệ.");
        if (requesterId == addresseeId)
            throw new DomainException("Bạn không thể tự kết bạn với chính mình!");
        var now = DateTime.UtcNow;
        return new Friendship
        {
            Id = Guid.NewGuid(),
            RequesterId = requesterId,
            AddresseeId = addresseeId,
            Status = "Pending",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
    }

    public void Accept()
    {
        Status = "Accepted";
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Thư quà tặng / đền bù từ Admin GM gửi vào Hòm Thư người chơi.</summary>
public class PlayerMail
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string SenderName { get; private set; } = "Hệ Thống";
    public string Title { get; private set; } = "";
    public string Body { get; private set; } = "";
    public int GoldReward { get; private set; }
    public int ExpReward { get; private set; }
    public string? ItemCode { get; private set; }
    public int ItemQty { get; private set; }
    public string? SeedKey { get; private set; }
    public int SeedQty { get; private set; }
    public bool IsClaimed { get; private set; }
    public DateTime? ClaimedAtUtc { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    protected PlayerMail() { }

    public static PlayerMail Create(
        Guid userId,
        string senderName,
        string title,
        string body,
        int goldReward = 0,
        int expReward = 0,
        string? itemCode = null,
        int itemQty = 0,
        string? seedKey = null,
        int seedQty = 0)
    {
        var cleanTitle = (title ?? "").Trim();
        if (string.IsNullOrWhiteSpace(cleanTitle)) cleanTitle = "Quà từ Quản Trị Viên";
        return new PlayerMail
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            SenderName = string.IsNullOrWhiteSpace(senderName) ? "Admin" : senderName.Trim()[..Math.Min(40, senderName.Trim().Length)],
            Title = cleanTitle[..Math.Min(120, cleanTitle.Length)],
            Body = (body ?? "").Trim()[..Math.Min(1000, (body ?? "").Trim().Length)],
            GoldReward = Math.Max(0, goldReward),
            ExpReward = Math.Max(0, expReward),
            ItemCode = string.IsNullOrWhiteSpace(itemCode) ? null : itemCode.Trim(),
            ItemQty = Math.Max(0, itemQty),
            SeedKey = string.IsNullOrWhiteSpace(seedKey) ? null : seedKey.Trim(),
            SeedQty = Math.Max(0, seedQty),
            IsClaimed = false,
            CreatedAtUtc = DateTime.UtcNow
        };
    }

    public void MarkClaimed()
    {
        IsClaimed = true;
        ClaimedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>Sự kiện theo khung giờ trên toàn server (x2 Vàng, x2 EXP, Giảm giá Shop, Tăng tỷ lệ Gacha).</summary>
public class GameEvent
{
    public Guid Id { get; private set; }
    public string Title { get; private set; } = "";
    public string EventType { get; private set; } = "DOUBLE_GOLD"; // DOUBLE_GOLD | DOUBLE_EXP | SHOP_DISCOUNT | GACHA_BOOST | CUSTOM
    public double Multiplier { get; private set; } = 2.0;
    public string Description { get; private set; } = "";
    public DateTime StartsAtUtc { get; private set; }
    public DateTime EndsAtUtc { get; private set; }
    public bool IsActive { get; private set; } = true;
    public string CreatedBy { get; private set; } = "admin";
    public DateTime CreatedAtUtc { get; private set; }

    protected GameEvent() { }

    public static GameEvent Create(string title, string eventType, double multiplier, string description, DateTime startsAtUtc, DateTime endsAtUtc, string createdBy)
    {
        var cleanTitle = (title ?? "").Trim();
        if (string.IsNullOrWhiteSpace(cleanTitle))
            throw new DomainException("Tiêu đề sự kiện không được để trống.", "INVALID_EVENT", 400);
        if (endsAtUtc <= startsAtUtc)
            throw new DomainException("Thời điểm kết thúc sự kiện phải sau thời điểm bắt đầu.", "INVALID_EVENT_TIME", 400);
        return new GameEvent
        {
            Id = Guid.NewGuid(),
            Title = cleanTitle[..Math.Min(120, cleanTitle.Length)],
            EventType = string.IsNullOrWhiteSpace(eventType) ? "DOUBLE_GOLD" : eventType.Trim().ToUpperInvariant(),
            Multiplier = Math.Clamp(multiplier, 0.25, 10.0),
            Description = (description ?? "").Trim()[..Math.Min(500, (description ?? "").Trim().Length)],
            StartsAtUtc = startsAtUtc,
            EndsAtUtc = endsAtUtc,
            IsActive = true,
            CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "admin" : createdBy.Trim(),
            CreatedAtUtc = DateTime.UtcNow
        };
    }

    public void Toggle(bool active) => IsActive = active;
}

/// <summary>Tin nhắn Chat trong game (World / Local / Party / Whisper / System).</summary>
public class ChatMessage
{
    public Guid Id { get; private set; }
    public string Channel { get; private set; } = "world"; // world | local | party | whisper | system
    public string RoomKey { get; private set; } = "";      // hostUserId hoặc battleId (nếu local/party)
    public Guid SenderId { get; private set; }
    public string SenderUsername { get; private set; } = "";
    public string SenderDisplayName { get; private set; } = "";
    public string SenderRole { get; private set; } = "Farmer";
    public Guid? TargetId { get; private set; }
    public string? TargetUsername { get; private set; }
    public string Text { get; private set; } = "";
    public string Emote { get; private set; } = "";
    public bool IsDeleted { get; private set; }
    public DateTime SentAtUtc { get; private set; }

    protected ChatMessage() { }

    public static ChatMessage Create(
        string channel,
        string roomKey,
        Guid senderId,
        string senderUsername,
        string senderDisplayName,
        string senderRole,
        string text,
        string emote = "",
        Guid? targetId = null,
        string? targetUsername = null)
    {
        var cleanText = (text ?? "").Trim();
        if (cleanText.Length > 200) cleanText = cleanText[..200];
        var cleanEmote = (emote ?? "").Trim();
        if (cleanEmote.Length > 24) cleanEmote = cleanEmote[..24];
        return new ChatMessage
        {
            Id = Guid.NewGuid(),
            Channel = string.IsNullOrWhiteSpace(channel) ? "world" : channel.Trim().ToLowerInvariant(),
            RoomKey = (roomKey ?? "").Trim(),
            SenderId = senderId,
            SenderUsername = senderUsername,
            SenderDisplayName = string.IsNullOrWhiteSpace(senderDisplayName) ? senderUsername : senderDisplayName,
            SenderRole = string.IsNullOrWhiteSpace(senderRole) ? "Farmer" : senderRole,
            TargetId = targetId,
            TargetUsername = targetUsername,
            Text = cleanText,
            Emote = cleanEmote,
            IsDeleted = false,
            SentAtUtc = DateTime.UtcNow
        };
    }

    public void SoftDelete() => IsDeleted = true;
}

/// <summary>Danh sách chặn người chơi trong Chat.</summary>
public class ChatBlock
{
    public Guid BlockerId { get; private set; }
    public Guid BlockedId { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    protected ChatBlock() { }

    public static ChatBlock Create(Guid blockerId, Guid blockedId) => new()
    {
        BlockerId = blockerId,
        BlockedId = blockedId,
        CreatedAtUtc = DateTime.UtcNow
    };
}

/// <summary>Lịch sử kích hoạt Mã Cheat kiểu GTA 5 (Audit + Cooldown + Chống lạm dụng).</summary>
public class CheatLog
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string Username { get; private set; } = "";
    public string Code { get; private set; } = "";
    public string Scope { get; private set; } = "village";
    public string Summary { get; private set; } = "";
    public bool AffectsLeaderboard { get; private set; }
    public DateTime ActivatedAtUtc { get; private set; }

    protected CheatLog() { }

    public static CheatLog Create(Guid userId, string username, string code, string scope, string summary, bool affectsLeaderboard) => new()
    {
        Id = Guid.NewGuid(),
        UserId = userId,
        Username = username,
        Code = (code ?? "").Trim().ToUpperInvariant(),
        Scope = string.IsNullOrWhiteSpace(scope) ? "village" : scope.Trim().ToLowerInvariant(),
        Summary = (summary ?? "").Trim()[..Math.Min(250, (summary ?? "").Trim().Length)],
        AffectsLeaderboard = affectsLeaderboard,
        ActivatedAtUtc = DateTime.UtcNow
    };
}

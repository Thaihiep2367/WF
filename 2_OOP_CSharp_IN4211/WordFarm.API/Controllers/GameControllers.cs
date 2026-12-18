// ============================================================================
// [MÔN 3: BACK-END IN4533] RESTful API Controllers (6 Nhóm Endpoints đầy đủ)
// Kết nối trực tiếp FrontEnd React Axios <-> Application Use Cases <-> PostgreSQL.
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Services;
using WordFarm.Application.DTOs;
using WordFarm.Application.UseCases;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.ValueObjects;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.API.Controllers;

/// <summary>Lớp cơ sở giúp trích xuất UserId an toàn từ JWT Claim "sub".</summary>
public abstract class BaseApiController : ControllerBase
{
    protected Guid CurrentUserId
    {
        get
        {
            var raw = User.FindFirstValue(JwtRegisteredClaimNames.Sub) ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(raw, out var id) ? id : throw new AuthenticationFailedException("JWT Token không hợp lệ.");
        }
    }

    protected Guid? CurrentSessionId
    {
        get
        {
            var raw = User.FindFirstValue("sid");
            return Guid.TryParse(raw, out var sid) ? sid : null;
        }
    }
}

/// <summary>1. AuthController — Đăng ký (201), Đăng nhập (200 — Single Session KickOld), Refresh, Heartbeat & Logout.</summary>
[ApiController, Route("api/auth"), EnableRateLimiting("auth")]
public sealed class AuthController : BaseApiController
{
    private readonly RegisterCommandHandler _register;
    private readonly LoginCommandHandler _login;
    private readonly ISessionManager _sessions;
    private readonly WordFarmDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly EmailOtpService _emailOtp;

    private static readonly Regex EmailRegex = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);

    public AuthController(
        RegisterCommandHandler register,
        LoginCommandHandler login,
        ISessionManager sessions,
        WordFarmDbContext db,
        IPasswordHasher hasher,
        EmailOtpService emailOtp)
    {
        _register = register;
        _login = login;
        _sessions = sessions;
        _db = db;
        _hasher = hasher;
        _emailOtp = emailOtp;
    }

    private static string NormalizeAndValidateEmail(string? rawEmail)
    {
        var clean = (rawEmail ?? "").Trim().ToLowerInvariant();
        if (clean.Length < 5 || clean.Length > 120 || !EmailRegex.IsMatch(clean))
            throw new DomainException("Địa chỉ Email không hợp lệ (VD: tenban@gmail.com).", "INVALID_EMAIL", 400);
        return clean;
    }

    private async Task<EmailOtpCode> VerifyOtpAsync(string email, string purpose, string? rawCode, CancellationToken ct)
    {
        var code = (rawCode ?? "").Trim();
        if (code.Length != 6 || !code.All(char.IsDigit))
            throw new DomainException("Mã OTP phải gồm đúng 6 chữ số.", "INVALID_OTP", 400);

        var otp = await _db.EmailOtpCodes
            .Where(o => o.Email == email && o.Purpose == purpose && !o.IsUsed)
            .OrderByDescending(o => o.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        if (otp == null)
            throw new DomainException("Chưa có mã OTP hợp lệ cho Email này. Vui lòng bấm 'Gửi OTP' trước!", "OTP_NOT_FOUND", 400);
        if (otp.ExpiresAtUtc <= DateTime.UtcNow)
            throw new DomainException("Mã OTP đã hết hạn (5 phút). Vui lòng gửi lại mã mới!", "OTP_EXPIRED", 400);
        if (otp.Attempts >= 5)
            throw new DomainException("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu gửi mã OTP mới!", "OTP_LOCKED", 400);

        if (!string.Equals(otp.Code, code, StringComparison.Ordinal))
        {
            otp.IncrementAttempts();
            await _db.SaveChangesAsync(ct);
            throw new DomainException($"Mã OTP không chính xác! (Còn {Math.Max(0, 5 - otp.Attempts)} lần thử)", "INVALID_OTP", 400);
        }

        return otp;
    }

    /// <summary>Gửi mã OTP 6 chữ số qua Email (cho Đăng ký mới hoặc Quên mật khẩu).</summary>
    [HttpPost("send-otp")]
    public async Task<IActionResult> SendOtp([FromBody] SendOtpRequestDto req, CancellationToken ct)
    {
        var email = NormalizeAndValidateEmail(req?.Email);
        var purpose = (req?.Purpose ?? "REGISTER").Trim().ToUpperInvariant();
        if (purpose != "REGISTER" && purpose != "RESET_PASSWORD")
            throw new DomainException("Mục đích OTP không hợp lệ.", "INVALID_PURPOSE", 400);

        if (purpose == "REGISTER")
        {
            if (!GameCatalogs.LiveAllowRegistration)
                throw new DomainException("Admin hiện đang tạm khóa đăng ký tài khoản mới!", "REGISTRATION_DISABLED", 403);
            var exists = await _db.Users.AnyAsync(u => u.Email != null && u.Email.ToLower() == email, ct);
            if (exists)
                throw new DomainException($"Email '{email}' đã được đăng ký cho một tài khoản khác!", "EMAIL_EXISTS", 409);
        }
        else
        {
            var exists = await _db.Users.AnyAsync(u => u.Email != null && u.Email.ToLower() == email, ct);
            if (!exists)
                throw new DomainException($"Không tìm thấy tài khoản nào liên kết với Email '{email}'!", "EMAIL_NOT_FOUND", 404);
        }

        // Chống spam gửi OTP liên tục (chờ 30s giữa 2 lần gửi)
        var recent = await _db.EmailOtpCodes
            .AsNoTracking()
            .Where(o => o.Email == email && o.Purpose == purpose)
            .OrderByDescending(o => o.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (recent != null && (DateTime.UtcNow - recent.CreatedAtUtc).TotalSeconds < 30)
        {
            var waitSec = Math.Max(1, 30 - (int)(DateTime.UtcNow - recent.CreatedAtUtc).TotalSeconds);
            throw new DomainException($"Vui lòng chờ {waitSec} giây trước khi gửi lại mã OTP!", "OTP_COOLDOWN", 429);
        }

        // Vô hiệu hóa các mã OTP cũ chưa dùng cùng Email & mục đích
        var oldOtps = await _db.EmailOtpCodes
            .Where(o => o.Email == email && o.Purpose == purpose && !o.IsUsed)
            .ToListAsync(ct);
        foreach (var o in oldOtps) o.MarkUsed();

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var entity = EmailOtpCode.Create(email, purpose, code, TimeSpan.FromMinutes(5));
        await _db.EmailOtpCodes.AddAsync(entity, ct);
        await _db.SaveChangesAsync(ct);

        var sendRes = await _emailOtp.SendOtpAsync(email, code, purpose, ct);
        if (sendRes.DeliveryMode == "smtp_error")
            throw new DomainException($"Không thể gửi email OTP qua SMTP: {sendRes.ErrorMessage}", "SMTP_FAILED", 500);

        return Ok(new
        {
            sent = true,
            email,
            purpose,
            expiresInSeconds = 300,
            deliveryMode = sendRes.DeliveryMode,
            devOtp = sendRes.SentViaSmtp ? null : code
        });
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponseDto>> Register([FromBody] RegisterRequestDto req, CancellationToken ct)
    {
        if (!GameCatalogs.LiveAllowRegistration)
            throw new DomainException("Admin hiện đang tạm khóa đăng ký tài khoản mới!", "REGISTRATION_DISABLED", 403);
        if (GameCatalogs.LiveMaintenanceMode)
            throw new DomainException(GameCatalogs.LiveMaintenanceMessage, "MAINTENANCE_MODE", 503);

        var email = NormalizeAndValidateEmail(req?.Email);
        var emailUsed = await _db.Users.AnyAsync(u => u.Email != null && u.Email.ToLower() == email, ct);
        if (emailUsed)
            throw new DomainException($"Email '{email}' đã được đăng ký cho một tài khoản khác!", "EMAIL_EXISTS", 409);

        var otp = await VerifyOtpAsync(email, "REGISTER", req?.OtpCode, ct);

        var ua = Request.Headers.UserAgent.ToString();
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "";
        var cleanDisplay = string.IsNullOrWhiteSpace(req?.DisplayName) ? null : req.DisplayName.Trim();
        if (!string.IsNullOrWhiteSpace(cleanDisplay))
        {
            var dupDisplay = await _db.HeroProfiles.AnyAsync(h => h.DisplayName.ToLower() == cleanDisplay.ToLower(), ct);
            if (dupDisplay)
                throw new DomainException($"Tên in-game '{cleanDisplay}' đã có người sử dụng, hãy chọn tên khác nhé!", "DISPLAY_NAME_EXISTS", 409);
        }
        var cleanReq = new RegisterRequestDto(req!.Username, req.Password, req.ConfirmPassword, email, req.OtpCode, cleanDisplay);
        var authRes = await _register.HandleAsync(cleanReq, ct, ua, ip);

        otp.MarkUsed();
        await _db.SaveChangesAsync(ct);
        return Created("/api/player/snapshot", authRes); // HTTP 201 Created
    }

    /// <summary>Đặt lại mật khẩu mới sau khi xác thực OTP qua Email (Quên mật khẩu).</summary>
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequestDto req, CancellationToken ct)
    {
        var email = NormalizeAndValidateEmail(req?.Email);
        if (string.IsNullOrWhiteSpace(req?.NewPassword) || req.NewPassword.Length < 8)
            throw new DomainException("Mật khẩu mới bắt buộc dài tối thiểu 8 ký tự.", "WEAK_PASSWORD", 400);
        if (req.NewPassword != req.ConfirmPassword)
            throw new DomainException("Xác nhận mật khẩu mới không trùng khớp.", "PASSWORD_MISMATCH", 400);

        var otp = await VerifyOtpAsync(email, "RESET_PASSWORD", req.OtpCode, ct);
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email != null && u.Email.ToLower() == email, ct)
            ?? throw new DomainException($"Không tìm thấy tài khoản nào gắn với Email '{email}'.", "EMAIL_NOT_FOUND", 404);

        user.ChangePasswordHash(_hasher.Hash(req.NewPassword));
        otp.MarkUsed();
        await _db.SaveChangesAsync(ct);
        await _sessions.RevokeSessionAsync(user.Id, null, ct);

        return Ok(new { reset = true, username = user.Username, message = $"Đã đặt lại mật khẩu cho tài khoản '{user.Username}' thành công!" });
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginRequestDto req, CancellationToken ct)
    {
        if (GameCatalogs.LiveMaintenanceMode && !GameCatalogs.IsLiveAdmin(req?.Username))
            throw new DomainException(GameCatalogs.LiveMaintenanceMessage, "MAINTENANCE_MODE", 503);
        var uname = (req?.Username ?? "").Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(uname))
        {
            var found = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Username.ToLower() == uname, ct);
            if (found != null && found.IsBanned)
                throw new DomainException($"Tài khoản '{found.Username}' đã bị khóa! Lý do: {found.BanReason ?? "Vi phạm quy định"}", "ACCOUNT_BANNED", 403);
        }
        var ua = Request.Headers.UserAgent.ToString();
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "";
        return Ok(await _login.HandleLoginAsync(req!, ct, ua, ip)); // HTTP 200 OK
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponseDto>> Refresh([FromBody] RefreshTokenRequestDto req, CancellationToken ct)
        => Ok(await _login.HandleRefreshAsync(req.RefreshToken, ct));

    [HttpPost("heartbeat"), Authorize, DisableRateLimiting]
    public async Task<ActionResult<HeartbeatResponseDto>> Heartbeat(CancellationToken ct)
    {
        var sid = CurrentSessionId ?? throw new DomainException("Thiếu mã phiên.", "SESSION_REPLACED", 401);
        var ok = await _sessions.TouchHeartbeatAsync(CurrentUserId, sid, ct);
        if (!ok) throw new DomainException("Phiên đăng nhập đã bị thay thế.", "SESSION_REPLACED", 401);
        return Ok(new HeartbeatResponseDto(true, DateTime.UtcNow));
    }

    [HttpPost("logout"), Authorize, DisableRateLimiting]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await _sessions.RevokeSessionAsync(CurrentUserId, CurrentSessionId, ct);
        return Ok(new { loggedOut = true });
    }
}

/// <summary>2. PlayerController — Snapshot Cloud, Full Cloud Save, Lưu tọa độ 2.5D, Đổi Role & Trang bị Loadout.</summary>
[ApiController, Authorize, Route("api/player")]
public sealed class PlayerController : BaseApiController
{
    private readonly SnapshotBuilder _snapshot;
    private readonly HeroLoadoutCommandHandler _loadout;
    private readonly CloudStateCommandHandler _cloud;
    private readonly WordFarmDbContext _db;
    public PlayerController(SnapshotBuilder snapshot, HeroLoadoutCommandHandler loadout, CloudStateCommandHandler cloud, WordFarmDbContext db)
    {
        _snapshot = snapshot; _loadout = loadout; _cloud = cloud; _db = db;
    }

    [HttpPut("display-name")]
    public async Task<ActionResult<PlayerSnapshotDto>> UpdateDisplayName([FromBody] UpdateDisplayNameDto dto, CancellationToken ct)
    {
        var clean = Regex.Replace((dto?.DisplayName ?? "").Trim(), @"\s+", " ");
        if (clean.Length < 2 || clean.Length > 24)
            throw new DomainException("Tên in-game phải dài từ 2 đến 24 ký tự!", "INVALID_DISPLAY_NAME", 400);
        if (clean.Any(char.IsControl))
            throw new DomainException("Tên in-game chứa ký tự không hợp lệ.", "INVALID_DISPLAY_NAME", 400);

        var uid = CurrentUserId;
        var dup = await _db.HeroProfiles.AnyAsync(h => h.UserId != uid && h.DisplayName.ToLower() == clean.ToLower(), ct);
        if (dup)
            throw new DomainException($"Tên in-game '{clean}' đã có người sử dụng, hãy chọn tên khác nhé!", "DISPLAY_NAME_EXISTS", 409);

        var hero = await _db.HeroProfiles.FirstOrDefaultAsync(h => h.UserId == uid, ct)
            ?? throw new DomainException("Không tìm thấy hồ sơ nhân vật.", "HERO_NOT_FOUND", 404);
        hero.SetDisplayName(clean);
        await _db.SaveChangesAsync(ct);

        return Ok(await _snapshot.BuildAsync(uid, ct));
    }

    [HttpGet("snapshot")]
    public async Task<ActionResult<PlayerSnapshotDto>> GetSnapshot(CancellationToken ct)
        => Ok(await _snapshot.BuildAsync(CurrentUserId, ct));

    [HttpPut("cloud-state")]
    public async Task<ActionResult<CloudStateSavedDto>> SaveCloudState([FromBody] SaveCloudStateDto dto, CancellationToken ct)
        => Ok(await _cloud.SaveAsync(CurrentUserId, dto, ct));

    [HttpPut("position")]
    public async Task<IActionResult> SavePosition([FromBody] SavePositionDto dto, CancellationToken ct)
    {
        await _loadout.SavePositionAsync(CurrentUserId, dto, ct); // Lưu tọa độ đi lại WASD trên Nông Trại
        return Ok(new { saved = true });
    }

    [HttpPut("role")]
    public async Task<ActionResult<PlayerSnapshotDto>> ChangeRole([FromBody] ChangeRoleDto dto, CancellationToken ct)
        => Ok(await _loadout.ChangeRoleAsync(CurrentUserId, dto.Role, ct));

    [HttpPost("unlock-role")]
    public async Task<ActionResult<PlayerSnapshotDto>> UnlockRole([FromBody] ChangeRoleDto dto, CancellationToken ct)
        => Ok(await _loadout.UnlockRoleAsync(CurrentUserId, dto.Role, ct));

    [HttpPut("loadout")]
    public async Task<ActionResult<PlayerSnapshotDto>> EquipLoadout([FromBody] EquipLoadoutDto dto, CancellationToken ct)
        => Ok(await _loadout.EquipLoadoutAsync(CurrentUserId, dto, ct));
}

/// <summary>3. FarmController — Tương tác 16 ô đất (Cuốc, Gieo, Tưới, Bắt sâu, Thu hoạch).</summary>
[ApiController, Authorize, Route("api/farm")]
public sealed class FarmController : BaseApiController
{
    private readonly FarmCommandHandler _farm;
    public FarmController(FarmCommandHandler farm) => _farm = farm;

    [HttpPost("interact")]
    public async Task<ActionResult<FarmActionResultDto>> Interact([FromBody] FarmActionDto dto, CancellationToken ct)
        => Ok(await _farm.HandleAsync(CurrentUserId, dto, ct));
}

/// <summary>4. ShopController — Danh mục 5 cây + 24 Vật phẩm Tier D→SS & Giao dịch FOR UPDATE.</summary>
[ApiController, Authorize, Route("api/shop")]
public sealed class ShopController : BaseApiController
{
    private readonly ShopCommandHandler _shop;
    public ShopController(ShopCommandHandler shop) => _shop = shop;

    [HttpGet("catalog"), AllowAnonymous]
    public IActionResult GetCatalog() => Ok(new { crops = GameCatalogs.Crops.Values, items = GameCatalogs.CombatItems.Values });

    [HttpPost("buy-seed")]
    public async Task<ActionResult<PlayerSnapshotDto>> BuySeed([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.BuySeedAsync(CurrentUserId, dto, ct));

    [HttpPost("buy-item")]
    public async Task<ActionResult<PlayerSnapshotDto>> BuyItem([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.BuyCombatItemAsync(CurrentUserId, dto, ct));

    [HttpPost("sell-produce")]
    public async Task<ActionResult<PlayerSnapshotDto>> SellProduce([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.SellProduceAsync(CurrentUserId, dto, ct));
}

/// <summary>5. BattleController — 10 Màn Multi-Wave, Popup Quái Mới, Tiêu hao vật phẩm & Chốt kết quả.</summary>
[ApiController, Authorize, Route("api/battle")]
public sealed class BattleController : BaseApiController
{
    private readonly BattleCommandHandler _battle;
    public BattleController(BattleCommandHandler battle) => _battle = battle;

    [HttpPost("start")]
    public async Task<IActionResult> StartStage([FromBody] StartStageDto dto, CancellationToken ct)
        => Ok(await _battle.StartStageAsync(CurrentUserId, dto.StageNumber, ct));

    [HttpPost("seen-monster")]
    public async Task<IActionResult> MarkSeen([FromBody] MarkSeenMonsterDto dto, CancellationToken ct)
    {
        await _battle.MarkMonsterSeenAsync(CurrentUserId, dto.MonsterCode, ct);
        return Ok(new { marked = true });
    }

    [HttpPost("use-item")]
    public async Task<ActionResult<PlayerSnapshotDto>> UseItem([FromBody] UseItemRequestDto dto, CancellationToken ct)
        => Ok(await _battle.ConsumeCombatItemAsync(CurrentUserId, dto.ItemCode, ct));

    [HttpPost("complete")]
    public async Task<ActionResult<PlayerSnapshotDto>> Complete([FromBody] BattleResultDto dto, CancellationToken ct)
        => Ok(await _battle.CompleteBattleAsync(CurrentUserId, dto, ct));
}

/// <summary>6. CodexController — Sổ Bách Khoa 100 Từ Vựng (Phân trang 10 từ/trang, Cache-Aside).</summary>
[ApiController, Authorize, Route("api/codex")]
public sealed class CodexController : BaseApiController
{
    private readonly CodexQueryHandler _codex;
    public CodexController(CodexQueryHandler codex) => _codex = codex;

    [HttpGet("words")]
    public async Task<ActionResult<VocabPageDto>> GetWords([FromQuery] int page = 1, [FromQuery] int pageSize = 10, [FromQuery] string? filter = null, CancellationToken ct = default)
        => Ok(await _codex.GetPageAsync(CurrentUserId, page, pageSize, filter, ct));
}

// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Các Ngoại Lệ Nghiệp Vụ (Domain Exceptions)
// BackEnd API Middleware sẽ ánh xạ chính xác các ngoại lệ này sang HTTP Status RFC 9457.
// ============================================================================
namespace WordFarm.Domain.Exceptions;

/// <summary>Lớp ngoại lệ gốc của tầng Domain.</summary>
public class DomainException : Exception
{
    public string ErrorCode { get; }   // Mã lỗi máy đọc (ví dụ: ROLE_CROP_BANNED)
    public int SuggestedHttpStatus { get; } // Mã HTTP gợi ý cho tầng API (400/401/403/409/422)

    public DomainException(string message, string errorCode = "DOMAIN_ERROR", int httpStatus = 400)
        : base(message)
    {
        ErrorCode = errorCode;               // Lưu mã lỗi chuẩn hóa
        SuggestedHttpStatus = httpStatus;    // Lưu mã HTTP chuẩn REST
    }
}

/// <summary>Vi phạm trùng tên tài khoản khi đăng ký (HTTP 409 Conflict).</summary>
public sealed class DuplicateUsernameException : DomainException
{
    public DuplicateUsernameException(string username)
        : base($"Tên tài khoản '{username}' đã tồn tại trên hệ thống.", "USERNAME_EXISTS", 409) { }
}

/// <summary>Sai thông tin đăng nhập hoặc Token không hợp lệ (HTTP 401 Unauthorized).</summary>
public sealed class AuthenticationFailedException : DomainException
{
    public AuthenticationFailedException(string message = "Tài khoản hoặc mật khẩu không chính xác.")
        : base(message, "AUTH_FAILED", 401) { }
}

/// <summary>Không đủ tiền vàng để thực hiện giao dịch (HTTP 400 Bad Request).</summary>
public sealed class InsufficientGoldException : DomainException
{
    public InsufficientGoldException(int required, int current)
        : base($"Không đủ Vàng! Cần {required}G nhưng bạn chỉ có {current}G.", "INSUFFICIENT_GOLD", 400) { }
}

/// <summary>Vi phạm luật cấm quả / tải trọng của 5 Role hoặc đầy Balo (HTTP 422 Unprocessable).</summary>
public sealed class RoleConstraintViolationException : DomainException
{
    public RoleConstraintViolationException(string message, string code = "ROLE_CONSTRAINT_VIOLATION")
        : base(message, code, 422) { }
}

/// <summary>Cố vào màn đấu chưa được mở khóa (HTTP 403 Forbidden).</summary>
public sealed class StageLockedException : DomainException
{
    public StageLockedException(int requested, int unlocked)
        : base($"Màn {requested} chưa mở khóa! Hãy chiến thắng Màn {unlocked} trước.", "STAGE_LOCKED", 403) { }
}

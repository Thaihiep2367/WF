// ============================================================================
// EmailOtpService.cs — Dịch vụ gửi mã OTP 6 số qua SMTP (Gmail/Brevo/Resend)
// - Nếu cấu hình SMTP_HOST + SMTP_USER + SMTP_PASS -> gửi email thật qua TLS!
// - Nếu chưa cấu hình SMTP (chế độ Dev/Local) -> trả về deliveryMode = "dev_preview"
//   kèm mã OTP để test ngay luồng đăng ký & quên mật khẩu không bị kẹt.
// ============================================================================
using System.Net;
using System.Net.Mail;

namespace WordFarm.API.Services;

public sealed record EmailSendResult(bool SentViaSmtp, string DeliveryMode, string? ErrorMessage = null);

public sealed class EmailOtpService
{
    private readonly ServerLogBuffer _logs;
    private readonly string _host;
    private readonly int _port;
    private readonly string _user;
    private readonly string _pass;
    private readonly string _from;
    private readonly bool _enableSsl;

    public EmailOtpService(IConfiguration config, ServerLogBuffer logs)
    {
        _logs = logs;
        _host = (config["SMTP_HOST"] ?? config["Smtp:Host"] ?? "").Trim();
        _port = int.TryParse(config["SMTP_PORT"] ?? config["Smtp:Port"], out var p) ? p : 587;
        _user = (config["SMTP_USER"] ?? config["Smtp:User"] ?? "").Trim();
        _pass = (config["SMTP_PASS"] ?? config["Smtp:Pass"] ?? "").Trim();
        _from = (config["SMTP_FROM"] ?? config["Smtp:From"] ?? _user).Trim();
        _enableSsl = !string.Equals(config["SMTP_SSL"] ?? "true", "false", StringComparison.OrdinalIgnoreCase);
    }

    public bool IsSmtpConfigured =>
        !string.IsNullOrWhiteSpace(_host)
        && !string.IsNullOrWhiteSpace(_user)
        && !string.IsNullOrWhiteSpace(_pass);

    public async Task<EmailSendResult> SendOtpAsync(string toEmail, string otpCode, string purpose, CancellationToken ct = default)
    {
        var isReset = string.Equals(purpose, "RESET_PASSWORD", StringComparison.OrdinalIgnoreCase);
        var subject = isReset
            ? $"[Word Farm Pixel 2D] Mã OTP Khôi Phục Mật Khẩu: {otpCode}"
            : $"[Word Farm Pixel 2D] Mã OTP Xác Thực Đăng Ký: {otpCode}";

        if (!IsSmtpConfigured)
        {
            _logs.Add("INFO", "OTP_DEV", $"[DEV PREVIEW] {purpose} -> {toEmail} | OTP = {otpCode} (Chưa cấu hình SMTP_HOST/SMTP_USER/SMTP_PASS)");
            return new EmailSendResult(false, "dev_preview");
        }

        var title = isReset ? "KHÔI PHỤC MẬT KHẨU" : "XÁC THỰC ĐĂNG KÝ TÀI KHOẢN";
        var desc = isReset
            ? "Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Word Farm Pixel 2D."
            : "Chào mừng bạn đến với Word Farm Pixel 2D! Hãy nhập mã OTP bên dưới để hoàn tất đăng ký.";

        var html = $@"
<div style=""font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#1c120c;color:#fef3c7;border:3px solid #f59e0b;border-radius:8px;"">
  <h2 style=""margin:0 0 8px;color:#fde047;text-align:center;"">🌾 WORD FARM PIXEL 2D</h2>
  <p style=""margin:0 0 16px;text-align:center;color:#fcd34d;font-weight:bold;"">{title}</p>
  <p style=""font-size:14px;line-height:1.5;color:#fef3c7;"">{desc}</p>
  <div style=""margin:20px 0;padding:16px;background:#2b1d14;border:2px dashed #fbbf24;text-align:center;"">
    <div style=""font-size:12px;color:#d6b88e;margin-bottom:6px;"">MÃ XÁC THỰC OTP CỦA BẠN (Hiệu lực 5 phút)</div>
    <div style=""font-size:32px;font-weight:900;letter-spacing:8px;color:#fde047;"">{otpCode}</div>
  </div>
  <p style=""font-size:12px;color:#a89070;margin:0;"">Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này. Tuyệt đối không chia sẻ mã OTP cho bất kỳ ai.</p>
</div>";

        try
        {
            using var msg = new MailMessage
            {
                From = new MailAddress(string.IsNullOrWhiteSpace(_from) ? _user : _from, "Word Farm Pixel 2D"),
                Subject = subject,
                Body = html,
                IsBodyHtml = true
            };
            msg.To.Add(toEmail);

            using var client = new SmtpClient(_host, _port)
            {
                EnableSsl = _enableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(_user, _pass),
                Timeout = 15000
            };

            await client.SendMailAsync(msg, ct);
            _logs.Add("INFO", "OTP_SMTP", $"Đã gửi email OTP ({purpose}) thành công tới {toEmail}");
            return new EmailSendResult(true, "smtp");
        }
        catch (Exception ex)
        {
            _logs.Add("ERROR", "OTP_SMTP", $"Gửi SMTP tới {toEmail} thất bại: {ex.Message}");
            return new EmailSendResult(false, "smtp_error", ex.Message);
        }
    }
}

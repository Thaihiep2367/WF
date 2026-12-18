// ============================================================================
// [MÔN 3: BACK-END IN4533] SingleSessionMiddleware — Chặn 100% phiên cũ đã bị đá!
// Đối chiếu JWT claim "sid" với active_sessions (MemoryCache + PostgreSQL).
// Nếu tài khoản đã đăng nhập ở thiết bị/tab khác -> trả HTTP 401 SESSION_REPLACED ngay!
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using WordFarm.Domain.Interfaces;

namespace WordFarm.API.Middleware;

public sealed class SingleSessionMiddleware
{
    private readonly RequestDelegate _next;
    public SingleSessionMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext ctx, ISessionManager sessions)
    {
        if (ctx.User.Identity?.IsAuthenticated == true)
        {
            var subRaw = ctx.User.FindFirstValue(JwtRegisteredClaimNames.Sub) ?? ctx.User.FindFirstValue(ClaimTypes.NameIdentifier);
            var sidRaw = ctx.User.FindFirstValue("sid");
            if (!Guid.TryParse(subRaw, out var userId) || !Guid.TryParse(sidRaw, out var sessionId)
                || !await sessions.ValidateSessionAsync(userId, sessionId, ctx.RequestAborted))
            {
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                ctx.Response.ContentType = "application/problem+json; charset=utf-8";
                var payload = new
                {
                    type = "https://wordfarm.pixel2d/errors/session_replaced",
                    title = "SESSION_REPLACED",
                    status = 401,
                    detail = "Tài khoản này đã được đăng nhập ở thiết bị hoặc tab khác! Phiên hiện tại đã bị đăng xuất để bảo vệ dữ liệu.",
                    instance = ctx.Request.Path.Value
                };
                await ctx.Response.WriteAsync(JsonSerializer.Serialize(payload));
                return;
            }
        }
        await _next(ctx);
    }
}

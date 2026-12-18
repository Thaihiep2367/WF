// ============================================================================
// ServerLogBuffer.cs — Bộ đệm Log Server Trực Tiếp (Ring Buffer 400 dòng)
// Thu thập toàn bộ HTTP API requests (method, path, status, ms, user, ip)
// & cảnh báo / lỗi từ ASP.NET Core ILogger để hiển thị trong Admin Dashboard!
// ============================================================================
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace WordFarm.API.Services;

public sealed record ServerLogEntry(
    long Seq,
    DateTime TimestampUtc,
    string Level,      // INFO | WARN | ERROR
    string Category,   // HTTP | SYSTEM | DB | AUTH | ...
    string Message
);

public sealed class ServerLogBuffer
{
    private const int MaxEntries = 400;
    private readonly ConcurrentQueue<ServerLogEntry> _queue = new();
    private long _seq;

    public void Add(string level, string category, string message)
    {
        var entry = new ServerLogEntry(
            Interlocked.Increment(ref _seq),
            DateTime.UtcNow,
            level.ToUpperInvariant(),
            category,
            message
        );
        _queue.Enqueue(entry);
        while (_queue.Count > MaxEntries && _queue.TryDequeue(out _)) { }
    }

    public List<ServerLogEntry> GetLatest(string? level = null, int limit = 200)
    {
        var take = Math.Clamp(limit, 10, MaxEntries);
        var items = _queue.ToArray().Reverse();
        if (!string.IsNullOrWhiteSpace(level) && !string.Equals(level, "ALL", StringComparison.OrdinalIgnoreCase))
            items = items.Where(x => string.Equals(x.Level, level, StringComparison.OrdinalIgnoreCase));
        return items.Take(take).ToList();
    }
}

public sealed class ServerLogBufferLoggerProvider : ILoggerProvider
{
    private readonly ServerLogBuffer _buffer;
    public ServerLogBufferLoggerProvider(ServerLogBuffer buffer) => _buffer = buffer;

    public ILogger CreateLogger(string categoryName) => new BufferLogger(_buffer, categoryName);
    public void Dispose() { }

    private sealed class BufferLogger : ILogger
    {
        private readonly ServerLogBuffer _buffer;
        private readonly string _cat;
        public BufferLogger(ServerLogBuffer buffer, string cat)
        {
            _buffer = buffer;
            var dot = cat.LastIndexOf('.');
            _cat = dot >= 0 ? cat[(dot + 1)..] : cat;
        }

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Warning;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(logLevel)) return;
            var lvl = logLevel >= LogLevel.Error ? "ERROR" : "WARN";
            var msg = formatter(state, exception);
            if (exception != null) msg += $" | {exception.GetType().Name}: {exception.Message}";
            _buffer.Add(lvl, _cat, msg);
        }
    }
}

public sealed class RequestLoggingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ServerLogBuffer _buffer;

    public RequestLoggingMiddleware(RequestDelegate next, ServerLogBuffer buffer)
    {
        _next = next;
        _buffer = buffer;
    }

    public async Task InvokeAsync(HttpContext ctx)
    {
        var path = ctx.Request.Path.Value ?? "/";
        // Bỏ qua polling log & heartbeat để không làm nhiễu bảng log
        if (path.StartsWith("/api/admin/logs", StringComparison.OrdinalIgnoreCase)
            || path.Equals("/api/auth/heartbeat", StringComparison.OrdinalIgnoreCase))
        {
            await _next(ctx);
            return;
        }

        var sw = Stopwatch.StartNew();
        try
        {
            await _next(ctx);
            sw.Stop();
            var status = ctx.Response.StatusCode;
            var user = ctx.User.FindFirstValue(JwtRegisteredClaimNames.UniqueName)
                       ?? ctx.User.FindFirstValue(ClaimTypes.Name)
                       ?? "guest";
            var ip = ctx.Connection.RemoteIpAddress?.ToString() ?? "";
            var lvl = status >= 500 ? "ERROR" : (status >= 400 ? "WARN" : "INFO");
            _buffer.Add(lvl, "HTTP", $"{ctx.Request.Method} {path} → {status} ({sw.ElapsedMilliseconds}ms) | user={user} | ip={ip}");
        }
        catch (Exception ex)
        {
            sw.Stop();
            _buffer.Add("ERROR", "HTTP", $"{ctx.Request.Method} {path} → EXCEPTION ({sw.ElapsedMilliseconds}ms): {ex.Message}");
            throw;
        }
    }
}

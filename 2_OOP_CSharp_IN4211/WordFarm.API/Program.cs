// ============================================================================
// [MÔN 3: BACK-END IN4533] Program.cs — Cấu hình Pipeline 6 Trạm Chuẩn RESTful
// CORS -> Rate Limiting -> RFC 9457 Middleware -> JWT Auth -> Controllers -> Swagger
// ============================================================================
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.EntityFrameworkCore;
using WordFarm.API.Hubs;
using WordFarm.API.Middleware;
using WordFarm.API.Services;
using WordFarm.Infrastructure.Persistence;
using WordFarm.Infrastructure.Security;

var builder = WebApplication.CreateBuilder(args);

// 1. Nạp dịch vụ lõi (Clean Architecture DI + PostgreSQL + Cache-Aside + Live Server Log Buffer)
var serverLogBuffer = new ServerLogBuffer();
builder.Services.AddSingleton(serverLogBuffer);
builder.Logging.AddProvider(new ServerLogBufferLoggerProvider(serverLogBuffer));
builder.Services.AddWordFarmCore(builder.Configuration);
builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(opt =>
    {
        opt.InvalidModelStateResponseFactory = ctx =>
            new Microsoft.AspNetCore.Mvc.BadRequestObjectResult(new
            {
                type = "https://wordfarm.pixel2d/errors/invalid_input",
                title = "INVALID_INPUT",
                status = 400,
                detail = "Dữ liệu nhập vào chưa hợp lệ hoặc vượt quá giới hạn cho phép. Vui lòng kiểm tra lại!",
                instance = ctx.HttpContext.Request.Path.Value
            });
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// 2. Cấu hình CORS cho FrontEnd React Vite (Local + biến môi trường VPS: Cors__AllowedOrigins)
var defaultOrigins = new[]
{
    "http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "http://localhost:5176",
    "http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://127.0.0.1:5175", "http://127.0.0.1:5176"
};
var extraOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
var allowedOrigins = defaultOrigins.Concat(extraOrigins).Distinct().ToArray();

builder.Services.AddCors(opt => opt.AddPolicy("PixelFrontEnd", p =>
    p.WithOrigins(allowedOrigins)
     .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

builder.Services.AddSignalR();
builder.Services.AddSingleton<CoopWorldService>();
builder.Services.AddSingleton<PvpArenaService>();

// 3. Cấu hình Rate Limiter chống spam đăng nhập Brute-Force (429 Too Many Requests)
builder.Services.AddRateLimiter(opt =>
{
    opt.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    opt.AddFixedWindowLimiter("auth", o => { o.PermitLimit = 30; o.Window = TimeSpan.FromMinutes(1); });
});

// 4. Xác thực JWT Bearer Stateless (ClockSkew = Zero)
var jwtSecret = builder.Configuration["Jwt:Secret"] ?? "WordFarm_Pixel2DST_SuperSecretKey_IN4533_IN4211_2026_Min32Chars!";
builder.Services.AddSingleton<EmailOtpService>();
builder.Services.AddSingleton<GmRuntimeStateService>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt =>
    {
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "WordFarmPixel2D.API",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "WordFarmPixel2D.Client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.Zero
        };
        opt.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

var app = builder.Build();

// Tự động đảm bảo bảng & nạp 100 từ vựng khi kết nối DB sẵn sàng
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetService<WordFarmDbContext>();
    if (db != null)
    {
        try
        {
            static async Task ExecSqlAsync(DbContext ctx, string sql)
            {
                var conn = ctx.Database.GetDbConnection();
                var wasClosed = conn.State != System.Data.ConnectionState.Open;
                if (wasClosed) await conn.OpenAsync();
                try
                {
                    await using var cmd = conn.CreateCommand();
                    cmd.CommandText = sql;
                    await cmd.ExecuteNonQueryAsync();
                }
                finally
                {
                    if (wasClosed) await conn.CloseAsync();
                }
            }

            await db.Database.EnsureCreatedAsync();
            if (db.Database.IsNpgsql())
            {
                var hasOldSchema = await db.Database.SqlQueryRaw<int>(
                    "SELECT CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='farm_plots') AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='farm_plots' AND column_name='user_id') THEN 1 ELSE 0 END AS \"Value\"").FirstAsync();
                if (hasOldSchema == 1)
                    await ExecSqlAsync(db, "DROP SCHEMA public CASCADE; CREATE SCHEMA public;");

                var dbDir = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "..", "..", "3_BackEnd_IN4533", "database"));
                foreach (var sqlFile in new[] { "01_schema_full.sql", "02_seed_catalogs_and_100_vocab.sql", "05_cloud_save_and_single_session.sql" })
                {
                    var sqlPath = Path.Combine(dbDir, sqlFile);
                    if (!File.Exists(sqlPath)) continue;
                    var sqlText = await File.ReadAllTextAsync(sqlPath);
                    try { await ExecSqlAsync(db, sqlText); }
                    catch (Exception schemaEx) { Console.WriteLine($"[DB {sqlFile}] {schemaEx.Message}"); }
                }
                await ExecSqlAsync(db, @"
                    ALTER TABLE hero_profiles ADD COLUMN IF NOT EXISTS unlocked_roles_json TEXT NOT NULL DEFAULT '[""Farmer""]';
                    ALTER TABLE hero_profiles ALTER COLUMN loadout_json DROP DEFAULT;
                    ALTER TABLE hero_profiles ALTER COLUMN loadout_json TYPE TEXT USING loadout_json::text;
                    ALTER TABLE hero_profiles ALTER COLUMN loadout_json SET DEFAULT '[""carrot"",""tomato"",""potato""]';
                    ALTER TABLE hero_profiles ALTER COLUMN active_bag_json DROP DEFAULT;
                    ALTER TABLE hero_profiles ALTER COLUMN active_bag_json TYPE TEXT USING active_bag_json::text;
                    ALTER TABLE hero_profiles ALTER COLUMN active_bag_json SET DEFAULT '[]';
                    ALTER TABLE hero_profiles DROP CONSTRAINT IF EXISTS hero_profiles_role_check;
                    ALTER TABLE hero_profiles ADD CONSTRAINT hero_profiles_role_check
                      CHECK (role IN ('Farmer','Ranger','Assassin','Paladin','Mage','Trapper','Alchemist','Cleric','Blacksmith','Bard','Gundam'));
                    ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS session_id UUID NULL;
                    CREATE TABLE IF NOT EXISTS player_cloud_states (
                        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                        state_version BIGINT NOT NULL DEFAULT 1,
                        state_json TEXT NOT NULL DEFAULT '{}',
                        updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS active_sessions (
                        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                        session_id UUID NOT NULL,
                        username VARCHAR(32) NOT NULL DEFAULT '',
                        device_label VARCHAR(128) NOT NULL DEFAULT 'Web Browser',
                        ip_address VARCHAR(64) NOT NULL DEFAULT '',
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        last_heartbeat_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        expires_at_utc TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '6 hours')
                    );
                    CREATE TABLE IF NOT EXISTS game_admin_configs (
                        config_key VARCHAR(32) PRIMARY KEY,
                        config_json TEXT NOT NULL DEFAULT '{}',
                        updated_by VARCHAR(32) NOT NULL DEFAULT 'system',
                        updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS admin_audit_logs (
                        id UUID PRIMARY KEY,
                        admin_username VARCHAR(32) NOT NULL DEFAULT '',
                        action VARCHAR(48) NOT NULL DEFAULT '',
                        target VARCHAR(64) NOT NULL DEFAULT '',
                        summary TEXT NOT NULL DEFAULT '',
                        ip_address VARCHAR(64) NOT NULL DEFAULT '',
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS ix_admin_audit_logs_created ON admin_audit_logs (created_at_utc DESC);
                    CREATE TABLE IF NOT EXISTS gift_codes (
                        code VARCHAR(32) PRIMARY KEY,
                        gold_reward INT NOT NULL DEFAULT 0,
                        item_code VARCHAR(48) NULL,
                        item_qty INT NOT NULL DEFAULT 0,
                        max_uses INT NOT NULL DEFAULT 100,
                        used_count INT NOT NULL DEFAULT 0,
                        is_active BOOLEAN NOT NULL DEFAULT TRUE,
                        note VARCHAR(200) NOT NULL DEFAULT '',
                        expires_at_utc TIMESTAMPTZ NULL,
                        created_by VARCHAR(32) NOT NULL DEFAULT 'admin',
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS gift_code_redemptions (
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        code VARCHAR(32) NOT NULL REFERENCES gift_codes(code) ON DELETE CASCADE,
                        redeemed_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (user_id, code)
                    );
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(120) NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason VARCHAR(200) NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at_utc TIMESTAMPTZ NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_until_utc TIMESTAMPTZ NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS muted_until_utc TIMESTAMPTZ NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS mute_reason VARCHAR(200) NULL;
                    ALTER TABLE users ADD COLUMN IF NOT EXISTS used_cheat BOOLEAN NOT NULL DEFAULT FALSE;
                    CREATE TABLE IF NOT EXISTS chat_messages (
                        id UUID PRIMARY KEY,
                        channel VARCHAR(20) NOT NULL DEFAULT 'world',
                        room_key VARCHAR(64) NOT NULL DEFAULT '',
                        sender_id UUID NOT NULL,
                        sender_username VARCHAR(32) NOT NULL DEFAULT '',
                        sender_display_name VARCHAR(40) NOT NULL DEFAULT '',
                        sender_role VARCHAR(24) NOT NULL DEFAULT 'Farmer',
                        target_id UUID NULL,
                        target_username VARCHAR(32) NULL,
                        text VARCHAR(200) NOT NULL DEFAULT '',
                        emote VARCHAR(24) NOT NULL DEFAULT '',
                        is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
                        sent_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS chat_blocks (
                        blocker_id UUID NOT NULL,
                        blocked_id UUID NOT NULL,
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (blocker_id, blocked_id)
                    );
                    CREATE TABLE IF NOT EXISTS cheat_logs (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL,
                        username VARCHAR(32) NOT NULL DEFAULT '',
                        code VARCHAR(40) NOT NULL DEFAULT '',
                        scope VARCHAR(24) NOT NULL DEFAULT 'village',
                        summary VARCHAR(250) NOT NULL DEFAULT '',
                        affects_leaderboard BOOLEAN NOT NULL DEFAULT FALSE,
                        activated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS player_mails (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        sender_name VARCHAR(40) NOT NULL DEFAULT 'Admin',
                        title VARCHAR(120) NOT NULL DEFAULT '',
                        body VARCHAR(1000) NOT NULL DEFAULT '',
                        gold_reward INT NOT NULL DEFAULT 0,
                        exp_reward INT NOT NULL DEFAULT 0,
                        item_code VARCHAR(48) NULL,
                        item_qty INT NOT NULL DEFAULT 0,
                        seed_key VARCHAR(48) NULL,
                        seed_qty INT NOT NULL DEFAULT 0,
                        is_claimed BOOLEAN NOT NULL DEFAULT FALSE,
                        claimed_at_utc TIMESTAMPTZ NULL,
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS ix_player_mails_user ON player_mails (user_id, is_claimed);
                    CREATE TABLE IF NOT EXISTS game_events (
                        id UUID PRIMARY KEY,
                        title VARCHAR(120) NOT NULL DEFAULT '',
                        event_type VARCHAR(32) NOT NULL DEFAULT 'DOUBLE_GOLD',
                        multiplier DOUBLE PRECISION NOT NULL DEFAULT 2.0,
                        description VARCHAR(500) NOT NULL DEFAULT '',
                        starts_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        ends_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        is_active BOOLEAN NOT NULL DEFAULT TRUE,
                        created_by VARCHAR(32) NOT NULL DEFAULT 'admin',
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS email_otp_codes (
                        id UUID PRIMARY KEY,
                        email VARCHAR(120) NOT NULL,
                        purpose VARCHAR(24) NOT NULL DEFAULT 'REGISTER',
                        code VARCHAR(12) NOT NULL,
                        expires_at_utc TIMESTAMPTZ NOT NULL,
                        is_used BOOLEAN NOT NULL DEFAULT FALSE,
                        attempts INT NOT NULL DEFAULT 0,
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS player_reports (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        username VARCHAR(32) NOT NULL DEFAULT '',
                        category VARCHAR(32) NOT NULL DEFAULT 'BUG',
                        title VARCHAR(120) NOT NULL DEFAULT '',
                        description VARCHAR(1000) NOT NULL DEFAULT '',
                        status VARCHAR(24) NOT NULL DEFAULT 'Open',
                        admin_note VARCHAR(300) NOT NULL DEFAULT '',
                        handled_by VARCHAR(32) NULL,
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    CREATE TABLE IF NOT EXISTS friendships (
                        id UUID PRIMARY KEY,
                        requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        addressee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        status VARCHAR(20) NOT NULL DEFAULT 'Pending',
                        created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        UNIQUE (requester_id, addressee_id)
                    );
                ");
                await ExecSqlAsync(db, @"
                    ALTER TABLE crop_catalog DROP CONSTRAINT IF EXISTS crop_catalog_crop_key_check;
                    ALTER TABLE crop_catalog ADD CONSTRAINT crop_catalog_crop_key_check
                      CHECK (crop_key IN ('carrot','tomato','potato','watermelon','pumpkin','corn','broccoli','eggplant','berry','beetroot','grape'));
                    INSERT INTO crop_catalog (crop_key, name_en, name_vi, base_hp, grow_seconds, seed_price, sell_price) VALUES
                      ('corn',     'Corn',          'Ngô Vàng',      1, 18, 12,  15),
                      ('broccoli', 'Broccoli',      'Bông Cải Xanh', 2, 32, 28,  35),
                      ('eggplant', 'Eggplant',      'Cà Tím',        3, 50, 60,  75),
                      ('berry',    'Healing Berry', 'Quả Mọng',      4, 55, 80,  100),
                      ('beetroot', 'Iron Beet',     'Củ Dền',        5, 80, 130, 160),
                      ('grape',    'Mystic Grape',  'Nho Tím',       4, 65, 100, 125)
                    ON CONFLICT (crop_key) DO NOTHING;
                ");
            }
            else
            {
                await ExecSqlAsync(db, @"
                    CREATE TABLE IF NOT EXISTS game_admin_configs (
                        config_key TEXT PRIMARY KEY,
                        config_json TEXT NOT NULL DEFAULT '{}',
                        updated_by TEXT NOT NULL DEFAULT 'admin',
                        updated_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS admin_audit_logs (
                        id TEXT PRIMARY KEY,
                        admin_username TEXT NOT NULL DEFAULT 'admin',
                        action TEXT NOT NULL DEFAULT 'ACTION',
                        target TEXT NOT NULL DEFAULT '',
                        summary TEXT NOT NULL DEFAULT '',
                        ip_address TEXT NOT NULL DEFAULT '',
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS gift_codes (
                        code TEXT PRIMARY KEY,
                        gold_reward INTEGER NOT NULL DEFAULT 0,
                        item_code TEXT NULL,
                        item_qty INTEGER NOT NULL DEFAULT 0,
                        max_uses INTEGER NOT NULL DEFAULT 100,
                        used_count INTEGER NOT NULL DEFAULT 0,
                        is_active INTEGER NOT NULL DEFAULT 1,
                        note TEXT NOT NULL DEFAULT '',
                        expires_at_utc TEXT NULL,
                        created_by TEXT NOT NULL DEFAULT 'admin',
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS gift_code_redemptions (
                        user_id TEXT NOT NULL,
                        code TEXT NOT NULL,
                        redeemed_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (user_id, code)
                    );
                    CREATE TABLE IF NOT EXISTS email_otp_codes (
                        id TEXT PRIMARY KEY,
                        email TEXT NOT NULL,
                        purpose TEXT NOT NULL DEFAULT 'REGISTER',
                        code TEXT NOT NULL,
                        expires_at_utc TEXT NOT NULL,
                        is_used INTEGER NOT NULL DEFAULT 0,
                        attempts INTEGER NOT NULL DEFAULT 0,
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS player_reports (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        username TEXT NOT NULL DEFAULT '',
                        category TEXT NOT NULL DEFAULT 'BUG',
                        title TEXT NOT NULL DEFAULT '',
                        description TEXT NOT NULL DEFAULT '',
                        status TEXT NOT NULL DEFAULT 'Open',
                        admin_note TEXT NOT NULL DEFAULT '',
                        handled_by TEXT NULL,
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        updated_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS friendships (
                        id TEXT PRIMARY KEY,
                        requester_id TEXT NOT NULL,
                        addressee_id TEXT NOT NULL,
                        status TEXT NOT NULL DEFAULT 'Pending',
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        updated_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        UNIQUE (requester_id, addressee_id)
                    );
                    CREATE TABLE IF NOT EXISTS player_mails (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        sender_name TEXT NOT NULL DEFAULT 'Admin',
                        title TEXT NOT NULL DEFAULT '',
                        body TEXT NOT NULL DEFAULT '',
                        gold_reward INTEGER NOT NULL DEFAULT 0,
                        exp_reward INTEGER NOT NULL DEFAULT 0,
                        item_code TEXT NULL,
                        item_qty INTEGER NOT NULL DEFAULT 0,
                        seed_key TEXT NULL,
                        seed_qty INTEGER NOT NULL DEFAULT 0,
                        is_claimed INTEGER NOT NULL DEFAULT 0,
                        claimed_at_utc TEXT NULL,
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS game_events (
                        id TEXT PRIMARY KEY,
                        title TEXT NOT NULL DEFAULT '',
                        event_type TEXT NOT NULL DEFAULT 'DOUBLE_GOLD',
                        multiplier REAL NOT NULL DEFAULT 2.0,
                        description TEXT NOT NULL DEFAULT '',
                        starts_at_utc TEXT NOT NULL,
                        ends_at_utc TEXT NOT NULL,
                        is_active INTEGER NOT NULL DEFAULT 1,
                        created_by TEXT NOT NULL DEFAULT 'admin',
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS chat_messages (
                        id TEXT PRIMARY KEY,
                        channel TEXT NOT NULL DEFAULT 'world',
                        room_key TEXT NOT NULL DEFAULT '',
                        sender_id TEXT NOT NULL,
                        sender_username TEXT NOT NULL DEFAULT '',
                        sender_display_name TEXT NOT NULL DEFAULT '',
                        sender_role TEXT NOT NULL DEFAULT 'Farmer',
                        target_id TEXT NULL,
                        target_username TEXT NULL,
                        text TEXT NOT NULL DEFAULT '',
                        emote TEXT NOT NULL DEFAULT '',
                        is_deleted INTEGER NOT NULL DEFAULT 0,
                        sent_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                    CREATE TABLE IF NOT EXISTS chat_blocks (
                        blocker_id TEXT NOT NULL,
                        blocked_id TEXT NOT NULL,
                        created_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (blocker_id, blocked_id)
                    );
                    CREATE TABLE IF NOT EXISTS cheat_logs (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        username TEXT NOT NULL DEFAULT '',
                        code TEXT NOT NULL DEFAULT '',
                        scope TEXT NOT NULL DEFAULT 'village',
                        summary TEXT NOT NULL DEFAULT '',
                        affects_leaderboard INTEGER NOT NULL DEFAULT 0,
                        activated_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                ");
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN email TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN ban_until_utc TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN muted_until_utc TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN mute_reason TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN ban_reason TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN banned_at_utc TEXT NULL;"); } catch { }
                try { await ExecSqlAsync(db, "ALTER TABLE users ADD COLUMN used_cheat INTEGER NOT NULL DEFAULT 0;"); } catch { }
            }
            await VocabDbSeeder.SeedAsync(db);

            // Áp dụng cấu hình cân bằng Live từ Admin Dashboard ngay khi khởi động Server!
            var liveCfg = await db.GameAdminConfigs.AsNoTracking().FirstOrDefaultAsync(x => x.ConfigKey == "global");
            if (liveCfg != null && !string.IsNullOrWhiteSpace(liveCfg.ConfigJson))
            {
                WordFarm.Domain.ValueObjects.GameCatalogs.ApplyLiveAdminConfigJson(liveCfg.ConfigJson);
                serverLogBuffer.Add("INFO", "CONFIG", $"Đã nạp Live Admin Config (cập nhật bởi {liveCfg.UpdatedBy}) vào GameCatalogs.");
            }

            // Tự động tạo tài khoản Full Tính Năng (thaihiep / hiep123) trong PostgreSQL wordfarm_db
            var existingFull = await db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == "thaihiep");
            if (existingFull != null && !await db.HeroProfiles.AnyAsync(h => h.UserId == existingFull.Id))
            {
                db.Users.Remove(existingFull);
                await db.SaveChangesAsync();
                existingFull = null;
            }
            if (existingFull == null)
            {
                var hasher = scope.ServiceProvider.GetRequiredService<WordFarm.Domain.Interfaces.IPasswordHasher>();
                var fullUser = WordFarm.Domain.Entities.User.Create("thaihiep", hasher.Hash("hiep123"));
                var fullHero = WordFarm.Domain.Entities.HeroProfile.CreateDefault(fullUser.Id, "Thái Hiệp (Full)");
                fullHero.AddGold(99679); // 320 + 99679 = 99,999G
                fullHero.AddExp(950);    // Lv.10, 50 EXP
                for (int st = 1; st < 25; st++) fullHero.UnlockNextStage(st); // Mở đủ 25 màn
                fullHero.SetUnlockedRolesJson("[\"Farmer\",\"Ranger\",\"Assassin\",\"Paladin\",\"Mage\",\"Trapper\",\"Alchemist\",\"Cleric\",\"Blacksmith\",\"Bard\",\"Gundam\"]");
                fullHero.SetLoadoutJson("[\"pumpkin\",\"watermelon\",\"potato\"]");
                fullHero.SetActiveBagJson("[\"angel_wings_elixir\",\"crimson_fire_bomb\",\"piercing_arrow\",\"frost_freeze_vial\",\"blood_rage_flask\",\"master_quill_ink\"]");

                db.Users.Add(fullUser);
                await db.SaveChangesAsync(); // Lưu User trước để thỏa FK cho hero_profiles, farm_plots, backpack_items!
                db.HeroProfiles.Add(fullHero);
                db.FarmPlots.AddRange(Enumerable.Range(0, 16).Select(i => WordFarm.Domain.Entities.FarmPlot.CreateEmpty(fullUser.Id, i)));
                foreach (var cropKey in WordFarm.Domain.ValueObjects.GameCatalogs.Crops.Keys)
                    db.CropInventories.Add(WordFarm.Domain.Entities.CropInventory.Create(fullUser.Id, cropKey, seeds: 20, produce: 20));
                foreach (var itemCode in WordFarm.Domain.ValueObjects.GameCatalogs.CombatItems.Keys)
                    db.BackpackItems.Add(WordFarm.Domain.Entities.BackpackItem.Create(fullUser.Id, itemCode, 10));
                for (int vid = 1; vid <= 10; vid++)
                    db.UserVocabProgress.Add(WordFarm.Domain.Entities.UserVocabProgress.Create(fullUser.Id, vid, WordFarm.Domain.Enums.VocabMastery.Mastered));
                for (int vid = 11; vid <= 15; vid++)
                    db.UserVocabProgress.Add(WordFarm.Domain.Entities.UserVocabProgress.Create(fullUser.Id, vid, WordFarm.Domain.Enums.VocabMastery.NeedReview));

                await db.SaveChangesAsync();
                Console.WriteLine("[Seed] Đã tạo tài khoản Full Tính Năng: thaihiep / hiep123 (99,999G, Lv.10, 10 Roles, 24 Items, 25 Màn).");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DB Warning] Chưa kết nối được PostgreSQL: {ex.Message}");
        }
    }
}

app.UseSwagger();
app.UseSwaggerUI();
app.UseCors("PixelFrontEnd");
app.UseRateLimiter();
app.UseMiddleware<RequestLoggingMiddleware>();   // Ghi nhận toàn bộ HTTP Request vào Live Server Log Buffer
app.UseMiddleware<GlobalExceptionMiddleware>(); // Bắt mọi lỗi Domain -> RFC 9457
app.UseAuthentication();
app.UseMiddleware<SingleSessionMiddleware>(); // Kiểm soát 1 phiên đăng nhập duy nhất (đá phiên cũ!)
app.UseAuthorization();
app.MapControllers();
app.MapHub<CoopHub>("/hubs/coop");

app.Run();

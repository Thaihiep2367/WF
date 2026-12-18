// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Application — Use Cases Auth, Profile & Loadout
// Triển khai UC-01, UC-02, UC-03, UC-04, UC-11, UC-12 chuẩn Clean Architecture.
// ============================================================================
using System.Text.Json;
using WordFarm.Application.DTOs;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.Specifications;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Application.UseCases;

/// <summary>Dịch vụ dựng PlayerSnapshotDto tái sử dụng chung cho toàn bộ Use Cases.</summary>
public sealed class SnapshotBuilder
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IFarmRepository _farms;
    private readonly IVocabRepository _vocabs;
    private readonly IBattleRepository _battles;
    private readonly ICloudStateRepository? _cloudStates;

    public SnapshotBuilder(IUserRepository users, IHeroRepository heroes, IFarmRepository farms, IVocabRepository vocabs, IBattleRepository battles, ICloudStateRepository? cloudStates = null)
    {
        _users = users; _heroes = heroes; _farms = farms; _vocabs = vocabs; _battles = battles; _cloudStates = cloudStates;
    }

    public async Task<PlayerSnapshotDto> BuildAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _users.FindByIdAsync(userId, ct) ?? throw new AuthenticationFailedException("Không tìm thấy người chơi.");
        var hero = await _heroes.GetByUserIdAsync(userId, false, ct) ?? throw new DomainException("Hồ sơ anh hùng chưa khởi tạo.");
        var plots = await _farms.GetPlotsByUserIdAsync(userId, ct);
        var crops = await _heroes.GetCropInventoriesAsync(userId, ct);
        var bag = await _heroes.GetBackpackItemsAsync(userId, ct);
        var seen = await _battles.GetSeenMonsterCodesAsync(userId, ct);
        var progress = await _vocabs.GetUserProgressAsync(userId, ct);
        var allWords = await _vocabs.GetAllWordsAsync(ct);

        var now = DateTime.UtcNow;
        var plotDtos = plots.OrderBy(p => p.PlotIndex).Select(p =>
        {
            p.RefreshMaturity(now); // Đồng bộ trạng thái chín theo giờ Server
            int rem = (p.State == PlotState.Growing && p.MatureAtUtc.HasValue)
                ? Math.Max(0, (int)Math.Ceiling((p.MatureAtUtc.Value - now).TotalSeconds))
                : 0;
            return new FarmPlotDto(p.PlotIndex, p.CropKey, p.State.ToString(), p.IsWatered, rem);
        }).ToList();

        var loadout = JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new() { "carrot", "tomato", "potato" };
        var activeBag = JsonSerializer.Deserialize<List<string>>(hero.ActiveBagJson) ?? new();
        var unlockedRoles = JsonSerializer.Deserialize<List<string>>(hero.UnlockedRolesJson) ?? new() { "Farmer" };
        if (!unlockedRoles.Contains("Farmer")) unlockedRoles.Insert(0, "Farmer");

        var needReviewIds = progress
            .Where(p => p.Mastery == VocabMastery.NeedReview)
            .Select(p => p.VocabId)
            .ToList();

        var cloudRow = _cloudStates != null ? await _cloudStates.GetByUserIdAsync(userId, ct) : null;

        return new PlayerSnapshotDto(
            user.Id, user.Username, hero.DisplayName, hero.Role.ToString(),
            hero.Level, hero.Exp, hero.Gold, hero.UnlockedStage, hero.ScarecrowHp,
            hero.PosX, hero.PosY, hero.Facing, loadout, activeBag, unlockedRoles, plotDtos,
            crops.Select(c => new CropInventoryDto(c.CropKey, c.SeedQty, c.ProduceQty)).ToList(),
            bag.Select(b => new BackpackItemDto(b.ItemCode, b.Quantity)).ToList(),
            seen, progress.Count(p => p.Mastery == VocabMastery.Mastered), allWords.Count, needReviewIds,
            cloudRow?.StateVersion ?? 1, cloudRow?.StateJson
        );
    }
}

/// <summary>UC-01: Đăng ký tài khoản mới (mặc định Nông Dân, 320G, 16 ô đất & hạt tân thủ).</summary>
public sealed class RegisterCommandHandler
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IFarmRepository _farms;
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenService _jwt;
    private readonly SnapshotBuilder _snapshot;
    private readonly ISessionManager? _sessions;

    public RegisterCommandHandler(IUserRepository users, IHeroRepository heroes, IFarmRepository farms, IUnitOfWork uow, IPasswordHasher hasher, IJwtTokenService jwt, SnapshotBuilder snapshot, ISessionManager? sessions = null)
    {
        _users = users; _heroes = heroes; _farms = farms; _uow = uow; _hasher = hasher; _jwt = jwt; _snapshot = snapshot; _sessions = sessions;
    }

    public async Task<AuthResponseDto> HandleAsync(RegisterRequestDto req, CancellationToken ct = default, string deviceLabel = "Web Browser", string ipAddress = "")
    {
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 8)
            throw new DomainException("Mật khẩu bắt buộc dài tối thiểu 8 ký tự.", "WEAK_PASSWORD", 400);
        if (req.Password != req.ConfirmPassword)
            throw new DomainException("Xác nhận mật khẩu không trùng khớp.", "PASSWORD_MISMATCH", 400);
        if (await _users.ExistsByUsernameAsync(req.Username, ct))
            throw new DuplicateUsernameException(req.Username); // HTTP 409 Conflict

        var user = User.Create(req.Username, _hasher.Hash(req.Password), req.Email);
        var cleanDisplayName = string.IsNullOrWhiteSpace(req.DisplayName) ? user.Username : req.DisplayName.Trim();
        if (cleanDisplayName.Length < 2 || cleanDisplayName.Length > 24)
            throw new DomainException("Tên hiển thị in-game phải dài từ 2 đến 24 ký tự!", "INVALID_DISPLAY_NAME", 400);
        var hero = HeroProfile.CreateDefault(user.Id, user.Username, cleanDisplayName);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            await _users.AddAsync(user, ct);
            await _uow.SaveChangesAsync(ct); // Lưu User trước trong cùng Transaction để thỏa khóa ngoại PostgreSQL!
            await _heroes.AddAsync(hero, ct);

            // Tạo sẵn 16 ô đất Nông Trại (0..15)
            var plots = Enumerable.Range(0, 16).Select(i => FarmPlot.CreateEmpty(user.Id, i));
            await _farms.AddRangeAsync(plots, ct);

            // Cấp hạt giống + nông sản tân thủ dồi dào (40 hạt trên 4 ô Hotbar [3..6], đủ trồng 2.5 lượt ruộng!)
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "carrot", ct)).AddSeeds(15);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "carrot", ct)).AddProduce(2);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "corn", ct)).AddSeeds(10);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "tomato", ct)).AddSeeds(8);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "tomato", ct)).AddProduce(2);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "potato", ct)).AddSeeds(7);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "potato", ct)).AddProduce(1);

            await _uow.SaveChangesAsync(ct);
        }, ct);

        Guid? sessionId = _sessions != null
            ? await _sessions.AcquireSessionAsync(user.Id, user.Username, deviceLabel, ipAddress, ct)
            : null;
        var refresh = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7), sessionId);
        await _users.AddRefreshTokenAsync(refresh, ct);
        await _uow.SaveChangesAsync(ct);

        var accessToken = _jwt.GenerateAccessToken(user, hero, sessionId);
        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(accessToken, refresh.Token, snap);
    }
}

/// <summary>UC-02 & UC-03: Đăng nhập, tải tiến trình Cloud & Xoay vòng RefreshToken.</summary>
public sealed class LoginCommandHandler
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenService _jwt;
    private readonly SnapshotBuilder _snapshot;
    private readonly ISessionManager? _sessions;

    public LoginCommandHandler(IUserRepository users, IHeroRepository heroes, IUnitOfWork uow, IPasswordHasher hasher, IJwtTokenService jwt, SnapshotBuilder snapshot, ISessionManager? sessions = null)
    {
        _users = users; _heroes = heroes; _uow = uow; _hasher = hasher; _jwt = jwt; _snapshot = snapshot; _sessions = sessions;
    }

    public async Task<AuthResponseDto> HandleLoginAsync(LoginRequestDto req, CancellationToken ct = default, string deviceLabel = "Web Browser", string ipAddress = "")
    {
        var user = await _users.FindByUsernameAsync(req.Username ?? "", ct);
        if (user == null || !_hasher.Verify(req.Password ?? "", user.PasswordHash))
            throw new AuthenticationFailedException(); // HTTP 401 chung không lộ user/pass

        var hero = await _heroes.GetByUserIdAsync(user.Id, false, ct) ?? throw new DomainException("Thiếu hồ sơ anh hùng.");
        Guid? sessionId = _sessions != null
            ? await _sessions.AcquireSessionAsync(user.Id, user.Username, deviceLabel, ipAddress, ct)
            : null;

        var refresh = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7), sessionId);
        await _users.AddRefreshTokenAsync(refresh, ct);
        await _uow.SaveChangesAsync(ct);

        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(_jwt.GenerateAccessToken(user, hero, sessionId), refresh.Token, snap);
    }

    public async Task<AuthResponseDto> HandleRefreshAsync(string refreshTokenValue, CancellationToken ct = default)
    {
        var existing = await _users.FindRefreshTokenAsync(refreshTokenValue, ct);
        if (existing == null || !existing.IsActive(DateTime.UtcNow))
            throw new AuthenticationFailedException("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");

        if (_sessions != null && existing.SessionId.HasValue)
        {
            var valid = await _sessions.ValidateSessionAsync(existing.UserId, existing.SessionId.Value, ct);
            if (!valid)
                throw new DomainException("Tài khoản này đã được đăng nhập ở thiết bị khác! Phiên cũ đã bị đăng xuất.", "SESSION_REPLACED", 401);
        }

        existing.Revoke(); // Thu hồi token cũ (Token Rotation)
        var user = await _users.FindByIdAsync(existing.UserId, ct) ?? throw new AuthenticationFailedException();
        var hero = await _heroes.GetByUserIdAsync(user.Id, false, ct) ?? throw new AuthenticationFailedException();
        var next = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7), existing.SessionId);
        await _users.AddRefreshTokenAsync(next, ct);
        await _uow.SaveChangesAsync(ct);

        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(_jwt.GenerateAccessToken(user, hero, existing.SessionId), next.Token, snap);
    }
}

/// <summary>UC-04, UC-11, UC-12: Lưu vị trí 2.5D, Đổi 5 Role & Kiểm duyệt Loadout bằng Specification Pattern.</summary>
public sealed class HeroLoadoutCommandHandler
{
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;
    private readonly SnapshotBuilder _snapshot;
    private readonly RoleLoadoutSpecification _loadoutSpec = new();
    private readonly ActiveBagCapacitySpecification _bagSpec = new();

    public HeroLoadoutCommandHandler(IHeroRepository heroes, IUnitOfWork uow, SnapshotBuilder snapshot)
    {
        _heroes = heroes; _uow = uow; _snapshot = snapshot;
    }

    public async Task SavePositionAsync(Guid userId, SavePositionDto dto, CancellationToken ct = default)
    {
        var hero = await _heroes.GetByUserIdAsync(userId, false, ct) ?? throw new DomainException("Không thấy Hero.");
        hero.UpdatePosition(dto.PosX, dto.PosY, dto.Facing);
        await _uow.SaveChangesAsync(ct);
    }

    private static readonly Dictionary<HeroRole, int> RolePrices = new()
    {
        [HeroRole.Farmer] = 0,
        [HeroRole.Ranger] = 250,
        [HeroRole.Assassin] = 350,
        [HeroRole.Paladin] = 450,
        [HeroRole.Mage] = 550,
        [HeroRole.Trapper] = 300,
        [HeroRole.Alchemist] = 400,
        [HeroRole.Cleric] = 450,
        [HeroRole.Blacksmith] = 500,
        [HeroRole.Bard] = 600,
        [HeroRole.Gundam] = 750
    };

    public async Task<PlayerSnapshotDto> UnlockRoleAsync(Guid userId, string roleName, CancellationToken ct = default)
    {
        if (!Enum.TryParse<HeroRole>(roleName, true, out var role))
            throw new DomainException($"Chức vụ '{roleName}' không hợp lệ.", "INVALID_ROLE", 400);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");
            var unlocked = JsonSerializer.Deserialize<List<string>>(hero.UnlockedRolesJson) ?? new() { "Farmer" };
            if (!unlocked.Contains("Farmer")) unlocked.Insert(0, "Farmer");
            if (unlocked.Contains(role.ToString()))
                throw new DomainException($"Chức vụ {role} đã được mở khóa rồi!", "ROLE_ALREADY_UNLOCKED", 400);

            int price = GameCatalogs.GetRolePrice(role);
            if (price > 0) hero.SpendGold(price);
            unlocked.Add(role.ToString());
            hero.SetUnlockedRolesJson(JsonSerializer.Serialize(unlocked));
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }

    public async Task<PlayerSnapshotDto> ChangeRoleAsync(Guid userId, string roleName, CancellationToken ct = default)
    {
        if (!Enum.TryParse<HeroRole>(roleName, true, out var role))
            throw new DomainException($"Chức vụ '{roleName}' không hợp lệ.", "INVALID_ROLE", 400);

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");
            var unlocked = JsonSerializer.Deserialize<List<string>>(hero.UnlockedRolesJson) ?? new() { "Farmer" };
            if (!unlocked.Contains("Farmer")) unlocked.Insert(0, "Farmer");
            if (!unlocked.Contains(role.ToString()))
                throw new DomainException($"Chưa mở khóa chức vụ {role}! Hãy mua tại Chợ Quê trước.", "ROLE_LOCKED", 403);

            hero.ChangeRole(role);

            // Tự động gỡ quả bị cấm khỏi LoadoutJson khi đổi Role
            var currentLoadout = JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new();
            int pumpkins = 0;
            var cleaned = new List<string>();
            foreach (var raw in currentLoadout)
            {
                var k = (raw ?? "").Trim().ToLowerInvariant();
                bool banned = (role == HeroRole.Ranger && k == "pumpkin")
                           || (role == HeroRole.Assassin && k == "watermelon")
                           || (role == HeroRole.Paladin && k == "tomato")
                           || (role == HeroRole.Mage && k == "potato");
                if (banned) continue;
                if (role == HeroRole.Assassin && k == "pumpkin")
                {
                    if (pumpkins >= 2) continue;
                    pumpkins++;
                }
                if (GameCatalogs.Crops.ContainsKey(k)) cleaned.Add(k);
            }
            hero.SetLoadoutJson(JsonSerializer.Serialize(cleaned));

            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }

    public async Task<PlayerSnapshotDto> EquipLoadoutAsync(Guid userId, EquipLoadoutDto dto, CancellationToken ct = default)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");

            // 1. Kiểm tra luật cấm quả & gánh nặng Bí Ngô của 5 Role qua Specification Pattern
            var (ok, code, msg) = _loadoutSpec.Validate(new LoadoutRequest(hero.Role, dto.CropKeys));
            if (!ok) throw new RoleConstraintViolationException(msg, code); // HTTP 422

            // 2. Kiểm tra tồn kho nông sản THẬT thu hoạch từ Nông Trại (liên kết tuyệt đối Nông Trại <-> Hang!)
            var stock = (await _heroes.GetCropInventoriesAsync(userId, ct)).ToDictionary(x => x.CropKey, x => x.ProduceQty);
            var needed = dto.CropKeys.GroupBy(k => k.ToLowerInvariant()).ToDictionary(g => g.Key, g => g.Count());
            foreach (var (cropKey, count) in needed)
            {
                int available = stock.GetValueOrDefault(cropKey, 0);
                if (available < count)
                    throw new RoleConstraintViolationException($"Kho chỉ còn {available} {GameCatalogs.Crops[cropKey].NameEn}, không đủ mang {count} quả! Hãy ra Nông Trại trồng & thu hoạch thêm.", "INSUFFICIENT_PRODUCE_STOCK");
            }

            hero.SetLoadoutJson(JsonSerializer.Serialize(dto.CropKeys.Select(k => k.ToLowerInvariant()).ToList()));

            // 3. Nếu người chơi có cập nhật Túi 6 vật phẩm chiến đấu -> kiểm tra sở hữu thật (qty > 0) & chống trùng lặp
            if (dto.ActiveBagItems != null)
            {
                var dedupBag = dto.ActiveBagItems
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Select(x => x.Trim().ToLowerInvariant())
                    .Distinct()
                    .ToList();
                var bagCheck = _bagSpec.Validate(dedupBag);
                if (!bagCheck.IsSatisfied) throw new RoleConstraintViolationException(bagCheck.ErrorMessage, bagCheck.ErrorCode);

                var ownedBag = (await _heroes.GetBackpackItemsAsync(userId, ct))
                    .Where(b => b.Quantity > 0)
                    .Select(b => b.ItemCode.ToLowerInvariant())
                    .ToHashSet();
                foreach (var itemCode in dedupBag)
                {
                    if (!ownedBag.Contains(itemCode))
                        throw new RoleConstraintViolationException($"Bạn chưa sở hữu vật phẩm '{itemCode}' trong kho!", "ITEM_NOT_OWNED");
                }
                hero.SetActiveBagJson(JsonSerializer.Serialize(dedupBag));
            }

            await _uow.SaveChangesAsync(ct);
        }, ct);

        return await _snapshot.BuildAsync(userId, ct);
    }
}

/// <summary>Lưu trọn vẹn 100% tiến trình tài khoản lên Server (Full Cloud Save + Optimistic Concurrency).</summary>
public sealed class CloudStateCommandHandler
{
    private readonly ICloudStateRepository _cloudStates;
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;

    public CloudStateCommandHandler(ICloudStateRepository cloudStates, IHeroRepository heroes, IUnitOfWork uow)
    {
        _cloudStates = cloudStates; _heroes = heroes; _uow = uow;
    }

    public async Task<CloudStateSavedDto> SaveAsync(Guid userId, SaveCloudStateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.StateJson) || dto.StateJson.Length > 260_000)
            throw new DomainException("Gói dữ liệu Cloud Save không hợp lệ hoặc vượt quá dung lượng cho phép.", "INVALID_CLOUD_STATE", 400);

        long nextVersion = 1;
        DateTime savedAt = DateTime.UtcNow;

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var row = await _cloudStates.GetByUserIdAsync(userId, ct);
            if (row == null)
            {
                row = PlayerCloudState.Create(userId, dto.StateJson);
                await _cloudStates.AddAsync(row, ct);
            }
            else
            {
                row.Update(dto.StateJson, dto.ExpectedVersion);
            }
            nextVersion = row.StateVersion;
            savedAt = row.UpdatedAtUtc;

            // Đồng bộ song song các chỉ số lõi về bảng quan hệ hero_profiles để truy vấn SQL luôn khớp 100%!
            var hero = await _heroes.GetByUserIdAsync(userId, false, ct);
            if (hero != null)
            {
                var role = (dto.Role != null && Enum.TryParse<HeroRole>(dto.Role, true, out var parsedRole)) ? parsedRole : hero.Role;
                var unlockedRolesJson = dto.UnlockedRoles != null ? JsonSerializer.Serialize(dto.UnlockedRoles) : hero.UnlockedRolesJson;
                var loadoutJson = dto.LoadoutCrops != null ? JsonSerializer.Serialize(dto.LoadoutCrops) : hero.LoadoutJson;
                var activeBagJson = dto.ActiveBagItems != null ? JsonSerializer.Serialize(dto.ActiveBagItems) : hero.ActiveBagJson;
                hero.SyncCoreStats(
                    dto.Level ?? hero.Level,
                    dto.Exp ?? hero.Exp,
                    dto.Gold ?? hero.Gold,
                    dto.UnlockedStage ?? hero.UnlockedStage,
                    role,
                    unlockedRolesJson,
                    loadoutJson,
                    activeBagJson,
                    dto.PosX ?? hero.PosX,
                    dto.PosY ?? hero.PosY,
                    dto.Facing ?? hero.Facing
                );
            }
            await _uow.SaveChangesAsync(ct);
        }, ct);

        return new CloudStateSavedDto(nextVersion, savedAt);
    }
}

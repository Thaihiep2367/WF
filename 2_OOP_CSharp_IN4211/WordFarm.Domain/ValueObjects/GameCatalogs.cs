// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Value Objects & Danh Mục Chuẩn
// Định nghĩa bất biến (Immutable Record) cho 5 Nông sản Máu & 24 Vật phẩm Tier D→SS.
// ============================================================================
using System.Text.Json;
using WordFarm.Domain.Enums;

namespace WordFarm.Domain.ValueObjects;

/// <summary>Value Object bất biến mô tả 1 trong 5 loại Nông sản trồng làm Máu.</summary>
public sealed record CropSpec(
    string CropKey,       // Mã khóa (carrot, tomato, potato, watermelon, pumpkin)
    string NameEn,        // Tên tiếng Anh hiển thị trong game
    string NameVi,        // Tên tiếng Việt chú thích
    int BaseHp,           // Máu gốc 1..5 HP
    int GrowSeconds,      // Thời gian lớn trên Nông Trại (15s..90s)
    int SeedPrice,        // Giá mua hạt giống tại Shop
    int SellPrice         // Giá bán nông sản thừa lấy vàng
);

/// <summary>Value Object bất biến mô tả 1 trong 24 Vật phẩm Balo Chiến Đấu (Tier D→SS).</summary>
public sealed record CombatItemSpec(
    string ItemCode,      // Mã khóa vật phẩm
    string NameEn,        // Tên tiếng Anh chuẩn hiển thị trong game
    ItemTier Tier,        // Bậc độ hiếm D, C, B, A, S, SPlus, SS
    int BuyPrice,         // Giá mua tại Shop
    string IconPath,      // Đường dẫn icon 16x16 pixel
    string VfxKey,        // Mã hiệu ứng pixelfx bung ra khi dùng
    string ShortEffectEn  // Mô tả kỹ năng tiếng Anh ngắn cho Tooltip khi hover
);

/// <summary>Danh mục bất biến chứa chính xác 5 Nông sản máu & 24 Vật phẩm chiến đấu.</summary>
public static class GameCatalogs
{
    private static readonly Dictionary<string, CropSpec> _defaultCrops = new(StringComparer.OrdinalIgnoreCase)
    {
        ["carrot"]     = new("carrot",     "Carrot",     "Cà Rốt",    1, 15, 25,  30),
        ["tomato"]     = new("tomato",     "Tomato",     "Cà Chua",   2, 30, 60,  72),
        ["potato"]     = new("potato",     "Potato",     "Khoai Tây", 3, 45, 120, 145),
        ["watermelon"] = new("watermelon", "Watermelon", "Dưa Hấu",   4, 60, 220, 265),
        ["pumpkin"]    = new("pumpkin",    "Pumpkin",    "Bí Ngô",    5, 90, 380, 450),
        ["corn"]       = new("corn",       "Corn",       "Ngô Vàng",     1, 18, 30,  36),
        ["broccoli"]   = new("broccoli",   "Broccoli",   "Bông Cải Xanh",2, 32, 70,  84),
        ["eggplant"]   = new("eggplant",   "Eggplant",   "Cà Tím",    3, 50, 140, 170),
        ["berry"]      = new("berry",      "Healing Berry","Quả Mọng",4, 55, 200, 240),
        ["beetroot"]   = new("beetroot",   "Iron Beet",  "Củ Dền",    5, 80, 320, 385),
        ["grape"]      = new("grape",      "Mystic Grape","Nho Tím",  4, 65, 250, 300)
    };

    private static readonly Dictionary<string, CropSpec> _liveCrops = new(_defaultCrops, StringComparer.OrdinalIgnoreCase);
    public static IReadOnlyDictionary<string, CropSpec> Crops => _liveCrops;

    private static readonly Dictionary<string, CombatItemSpec> _defaultCombatItems = new(StringComparer.OrdinalIgnoreCase)
    {
        // --- TIER D (Troll / Phế vui) ---
        ["empty_water_vial"]    = new("empty_water_vial",    "Empty Water Vial",    ItemTier.D,     180,  "TemplateObject/Icons/vial_empty_water.png",            "smoke_bomb",       "0 DMG, confuses enemy (+2s think time)."),
        ["rusty_bronze_key"]    = new("rusty_bronze_key",    "Rusty Bronze Key",    ItemTier.D,     320,  "TemplateObject/Icons/key_rusty_bronze.png",            "coin_spin",        "Passive: Keep to earn +30G bonus on Victory."),
        // --- TIER C (Cơ bản / Đánh cược) ---
        ["small_health_potion"] = new("small_health_potion", "Small Health Potion", ItemTier.C,     420,  "TemplateObject/Icons/potion_health_small.png",         "heal_aoe",         "Restores +1 HP to an injured crop."),
        ["espresso_shot"]       = new("espresso_shot",       "Espresso Shot",       ItemTier.C,     600,  "TemplateObject/Free_pixel_food_16x16/Icons/coffee_espresso.png", "charge_up", "Adds +20s to the current 60s word timer."),
        ["spotted_mushroom"]    = new("spotted_mushroom",    "Spotted Mushroom",    ItemTier.C,     480,  "TemplateObject/Icons/mushroom_red_spotted.png",        "smoke_bomb",       "50% Heal +3 HP & x2 DMG; 50% Self-Poison -1 HP."),
        ["mystery_pink_berry"]  = new("mystery_pink_berry",  "Mystery Pink Berry",  ItemTier.C,     520,  "TemplateObject/Icons/mystery_pink_fruit.png",          "smoke_bomb",       "Triggers 1 random effect (Heal, Bomb, Freeze, Swap)."),
        // --- TIER B (Chuyên trị khắc chế) ---
        ["green_antidote"]      = new("green_antidote",      "Green Antidote",      ItemTier.B,     850,  "TemplateObject/Icons/potion_antidote_green.png",       "rain_blue",        "Cures Poison/Burn & grants 2-turn debuff immunity."),
        ["iron_bear_trap"]      = new("iron_bear_trap",      "Iron Bear Trap",      ItemTier.B,     980,  "TemplateObject/Icons/bear_trap_iron.png",              "ground_slam",      "Roots enemy 2 turns: disables Taunt & grounds Flyers."),
        ["true_sight_eye"]      = new("true_sight_eye",      "True Sight Eye",      ItemTier.B,     1050, "TemplateObject/Icons/eyeball_true_sight.png",          "arcane_beam_gold", "Reveals all Stealth Ghosts & clears Hidden Letters."),
        ["ancient_hint_scroll"] = new("ancient_hint_scroll", "Ancient Hint Scroll", ItemTier.B,     900,  "TemplateObject/Icons/scroll_ancient_hint.png",         "arcane_missiles",  "Auto-fills 1 next letter & reveals Vietnamese meaning."),
        ["sparkling_tonic"]     = new("sparkling_tonic",     "Sparkling Tonic",     ItemTier.B,     1150, "TemplateObject/Icons/bottle_sparkling_water.png",      "heal_aoe",         "Restores +1 HP and adds +1 Combo immediately."),
        ["orange_haste_vial"]   = new("orange_haste_vial",   "Orange Haste Vial",   ItemTier.B,     1100, "TemplateObject/Icons/potion_orange_haste.png",         "charge_up",        "Resets Assassin's 10s Blitz timer & +10s turn time."),
        // --- TIER A (Chiến thuật cao) ---
        ["health_jar"]          = new("health_jar",          "Health Jar",          ItemTier.A,     1600, "TemplateObject/Icons/potion_health_jar.png",           "heal_aoe",         "Restores +3 HP to injured crops or Scarecrow."),
        ["frost_freeze_vial"]   = new("frost_freeze_vial",   "Frost Freeze Vial",   ItemTier.A,     1800, "TemplateObject/Icons/potion_frost_freeze.png",         "blizzard_vortex",  "Freezes all enemies: +2 turns delay (+1 for Boss)."),
        ["piercing_arrow"]      = new("piercing_arrow",      "Piercing Arrow",      ItemTier.A,     1950, "TemplateObject/Icons/arrow_piercing.png",              "arrow_green",      "Bypasses Taunt & shatters ALL Boss Stone Armor!"),
        ["iron_thorn_ring"]     = new("iron_thorn_ring",     "Iron Thorn Ring",     ItemTier.A,     1750, "TemplateObject/Icons/ring_iron_thorn.png",             "shield_block",     "For 2 turns, reflects 2 DMG back to attacking enemies."),
        ["toxic_acid_flask"]    = new("toxic_acid_flask",    "Toxic Acid Flask",    ItemTier.A,     2000, "TemplateObject/Icons/potion_toxic_acid.png",           "toxic_puddle",     "Applies permanent Acid: enemy loses 1 HP every turn."),
        ["turtle_shell_shield"] = new("turtle_shell_shield", "Turtle Shell Shield", ItemTier.A,     2200, "TemplateObject/Icons/turtle_shell_shield.png",         "shield_block",     "Grants 2 Shield stacks blocking 100% of next 2 hits."),
        // --- TIER S (Rất hiếm) ---
        ["crimson_fire_bomb"]   = new("crimson_fire_bomb",   "Crimson Fire Bomb",   ItemTier.S,     3600, "TemplateObject/Icons/bomb_crimson_orb.png",            "nuke",             "AoE Explosion dealing 2 DMG to ALL enemies on stage!"),
        ["void_hourglass"]      = new("void_hourglass",      "Void Hourglass",      ItemTier.S,     3400, "TemplateObject/Icons/potion_void_hourglass.png",       "charge_up",        "Freezes the 60s word timer completely for this turn!"),
        ["emerald_gold_ring"]   = new("emerald_gold_ring",   "Emerald Gold Ring",   ItemTier.S,     3200, "TemplateObject/Icons/ring_emerald_gold.png",           "coin_spin",        "Doubles (x2) Gold & EXP rewards upon winning stage!"),
        // --- TIER S+ (Siêu hiếm) ---
        ["blood_rage_flask"]    = new("blood_rage_flask",    "Blood Rage Flask",    ItemTier.SPlus, 4600, "TemplateObject/Icons/flask_blood_rage.png",            "lightning_pink",   "Sacrifice 1 HP to make your next attack deal x3 DMG!"),
        ["master_quill_ink"]    = new("master_quill_ink",    "Master Quill & Ink",  ItemTier.SPlus, 5200, "TemplateObject/Icons/quill_ink_reveal.png",            "arcane_missiles",  "Instantly solves 100% of the word & lands a Crit!"),
        // --- TIER SS (Huyền thoại) ---
        ["angel_wings_elixir"]  = new("angel_wings_elixir",  "Angel Wings Elixir",  ItemTier.SS,    7500, "TemplateObject/Icons/potion_angel_wings.png",          "angel_revive",     "Revives & heals ALL 3 crops to 100% HP + clears debuffs!")
    };

    private static readonly Dictionary<string, CombatItemSpec> _liveCombatItems = new(_defaultCombatItems, StringComparer.OrdinalIgnoreCase);
    public static IReadOnlyDictionary<string, CombatItemSpec> CombatItems => _liveCombatItems;

    private static readonly Dictionary<HeroRole, int> _defaultRolePrices = new()
    {
        [HeroRole.Farmer] = 0, [HeroRole.Ranger] = 4500, [HeroRole.Assassin] = 6500,
        [HeroRole.Paladin] = 8500, [HeroRole.Mage] = 11000, [HeroRole.Trapper] = 5200,
        [HeroRole.Alchemist] = 7200, [HeroRole.Cleric] = 9000, [HeroRole.Blacksmith] = 9500,
        [HeroRole.Bard] = 12000, [HeroRole.Gundam] = 18000
    };
    private static readonly Dictionary<HeroRole, int> _liveRolePrices = new(_defaultRolePrices);
    public static double LiveGrowSpeedMult { get; private set; } = 1.0;
    public static double LiveBattleGoldMult { get; private set; } = 1.0;
    public static double LiveBattleExpMult { get; private set; } = 1.0;
    public static bool LiveMaintenanceMode { get; private set; }
    public static string LiveMaintenanceMessage { get; private set; } = "Server đang bảo trì định kỳ, vui lòng quay lại sau ít phút!";
    public static bool LiveAllowRegistration { get; private set; } = true;
    private static readonly HashSet<string> _liveAdmins = new(StringComparer.OrdinalIgnoreCase) { "thaihiep" };
    private static readonly object _syncLock = new();

    public static bool IsLiveAdmin(string? username)
    {
        if (string.IsNullOrWhiteSpace(username)) return false;
        lock (_syncLock) return _liveAdmins.Contains(username.Trim());
    }

    public static int GetRolePrice(HeroRole role)
    {
        lock (_syncLock) return _liveRolePrices.GetValueOrDefault(role, 0);
    }

    /// <summary>Áp dụng trực tiếp cấu hình từ Admin Dashboard (game_admin_configs) vào toàn bộ bảng giá & hệ số C# Backend!</summary>
    public static void ApplyLiveAdminConfigJson(string? configJson)
    {
        lock (_syncLock)
        {
            foreach (var kv in _defaultCrops) _liveCrops[kv.Key] = kv.Value;
            foreach (var kv in _defaultCombatItems) _liveCombatItems[kv.Key] = kv.Value;
            foreach (var kv in _defaultRolePrices) _liveRolePrices[kv.Key] = kv.Value;
            LiveGrowSpeedMult = 1.0;
            LiveBattleGoldMult = 1.0;
            LiveBattleExpMult = 1.0;
            LiveMaintenanceMode = false;
            LiveMaintenanceMessage = "Server đang bảo trì định kỳ, vui lòng quay lại sau ít phút!";
            LiveAllowRegistration = true;
            _liveAdmins.Clear();
            _liveAdmins.Add("thaihiep");

            if (string.IsNullOrWhiteSpace(configJson) || configJson == "{}") return;
            try
            {
                using var doc = JsonDocument.Parse(configJson);
                var root = doc.RootElement;

                if (root.TryGetProperty("adminUsernames", out var adminsEl) && adminsEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var a in adminsEl.EnumerateArray())
                    {
                        var u = a.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(u)) _liveAdmins.Add(u);
                    }
                }

                if (root.TryGetProperty("system", out var sysEl) && sysEl.ValueKind == JsonValueKind.Object)
                {
                    if (sysEl.TryGetProperty("maintenanceMode", out var mm) && (mm.ValueKind == JsonValueKind.True || mm.ValueKind == JsonValueKind.False))
                        LiveMaintenanceMode = mm.GetBoolean();
                    if (sysEl.TryGetProperty("maintenanceMessage", out var mmsg) && mmsg.ValueKind == JsonValueKind.String)
                    {
                        var txt = mmsg.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(txt)) LiveMaintenanceMessage = txt;
                    }
                    if (sysEl.TryGetProperty("allowRegistration", out var ar) && (ar.ValueKind == JsonValueKind.True || ar.ValueKind == JsonValueKind.False))
                        LiveAllowRegistration = ar.GetBoolean();
                }

                if (root.TryGetProperty("rates", out var rates) && rates.ValueKind == JsonValueKind.Object)
                {
                    if (rates.TryGetProperty("growSpeedMult", out var gs) && gs.TryGetDouble(out var gsv))
                        LiveGrowSpeedMult = Math.Clamp(gsv, 0.25, 10.0);
                    if (rates.TryGetProperty("battleGoldMult", out var bg) && bg.TryGetDouble(out var bgv))
                        LiveBattleGoldMult = Math.Clamp(bgv, 0.25, 10.0);
                    if (rates.TryGetProperty("battleExpMult", out var be) && be.TryGetDouble(out var bev))
                        LiveBattleExpMult = Math.Clamp(bev, 0.25, 10.0);
                }

                if (root.TryGetProperty("crops", out var crops) && crops.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in crops.EnumerateObject())
                    {
                        if (!_defaultCrops.TryGetValue(prop.Name, out var def)) continue;
                        var v = prop.Value;
                        int hp = v.TryGetProperty("hp", out var hpEl) && hpEl.TryGetInt32(out var h) ? Math.Clamp(h, 1, 10) : def.BaseHp;
                        int grow = v.TryGetProperty("growSec", out var gEl) && gEl.TryGetInt32(out var g) ? Math.Clamp(g, 3, 600) : def.GrowSeconds;
                        int seed = v.TryGetProperty("seedPrice", out var sEl) && sEl.TryGetInt32(out var sp) ? Math.Clamp(sp, 1, 5000) : def.SeedPrice;
                        int sell = v.TryGetProperty("sellPrice", out var slEl) && slEl.TryGetInt32(out var slp) ? Math.Clamp(slp, 1, 10000) : def.SellPrice;
                        int effGrow = Math.Max(2, (int)Math.Round(grow / LiveGrowSpeedMult));
                        _liveCrops[prop.Name] = def with { BaseHp = hp, GrowSeconds = effGrow, SeedPrice = seed, SellPrice = sell };
                    }
                }
                else if (Math.Abs(LiveGrowSpeedMult - 1.0) > 0.001)
                {
                    foreach (var kv in _defaultCrops)
                        _liveCrops[kv.Key] = kv.Value with { GrowSeconds = Math.Max(2, (int)Math.Round(kv.Value.GrowSeconds / LiveGrowSpeedMult)) };
                }

                if (root.TryGetProperty("items", out var items) && items.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in items.EnumerateObject())
                    {
                        if (!_defaultCombatItems.TryGetValue(prop.Name, out var def)) continue;
                        if (prop.Value.TryGetProperty("price", out var pEl) && pEl.TryGetInt32(out var pr))
                            _liveCombatItems[prop.Name] = def with { BuyPrice = Math.Clamp(pr, 1, 50000) };
                    }
                }

                if (root.TryGetProperty("roles", out var roles) && roles.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in roles.EnumerateObject())
                    {
                        if (!Enum.TryParse<HeroRole>(prop.Name, true, out var role) || role == HeroRole.Farmer) continue;
                        if (prop.Value.TryGetProperty("price", out var pEl) && pEl.TryGetInt32(out var pr))
                            _liveRolePrices[role] = Math.Clamp(pr, 0, 100000);
                    }
                }
            }
            catch { }
        }
    }

    /// <summary>Tính máu thực tế của 1 quả nông sản khi trang bị cho 1 Role (cộng +1 HP Quả Tủ).</summary>
    public static int GetEffectiveCropHp(HeroRole role, string cropKey)
    {
        if (!Crops.TryGetValue(cropKey, out var spec)) return 1; // Dự phòng nếu key lạ
        bool isFavorite = (role == HeroRole.Ranger   && spec.CropKey == "carrot")     // Xạ Thủ tủ Cà Rốt
                       || (role == HeroRole.Assassin && spec.CropKey == "tomato")     // Sát Thủ tủ Cà Chua
                       || (role == HeroRole.Paladin  && spec.CropKey == "pumpkin")    // Hộ Vệ tủ Bí Ngô
                       || (role == HeroRole.Mage     && spec.CropKey == "watermelon");// Pháp Sư tủ Dưa Hấu
        return spec.BaseHp + (isFavorite ? 1 : 0); // Cộng thêm +1 HP nếu đúng quả tủ
    }
}

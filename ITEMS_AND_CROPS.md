# 10 FARM CROPS (HP 1-5) & 24 UNIQUE COMBAT ITEMS BY TIER (`D` → `SS`)

> **Ảnh xem trước đầy đủ 24 vật phẩm theo Tier:** `Model/UI/preview_24_items_tiers.png`
> **Quy tắc ngôn ngữ:** Tài liệu `.md` giải thích tiếng Việt cho dễ đọc; **khi code vào game thật, toàn bộ tên & mô tả vật phẩm hiển thị bằng TIẾNG ANH chuẩn** (đồng bộ với game học tiếng Anh).
> **Quy tắc phân biệt:** 10 nông sản sống (model từ `Model/TemplateObject/crops/`) CHỈ làm máu (Loadout 3 ô, HP 1→5). Quả Tủ **không còn +1 HP**: mang **đủ 3/3 quả Tủ** thì kỹ năng Role được **⭐ Cường Hóa**, còn lại (0–2 quả Tủ) ở bản **Thường** (trừ **Xạ Thủ & Sát Thủ** giữ cơ chế riêng — xem `HERO_ROLES_AND_SKILLS.md`). 24 vật phẩm Balo bên dưới chia 7 bậc **D → SS**!

---

## PART 1: 10 FARM CROPS (HP LOADOUT ONLY)

| # | Crop | Base HP | Growth | Seed Price | Model (`TemplateObject/crops/`) | ⭐ Favorite Of (Empowered) | ❌ Banned By |
| :-: | :--- | :-: | :-: | :-: | :--- | :--- | :--- |
| 1 | **Carrot** | 1 HP | 15s | 10G | `carrot/` | Ranger | Alchemist |
| 2 | **Radish** | 1 HP | 15s | 10G | `radish/` | Trapper | Blacksmith |
| 3 | **Tomato** | 2 HP | 30s | 25G | `tomato/` | Assassin | Paladin |
| 4 | **Beetroot** | 2 HP | 30s | 25G | `beetroot/` | Alchemist | Trapper |
| 5 | **Potato** | 3 HP | 45s | 50G | `potato/` | — (trung lập) | Mage |
| 6 | **Eggplant** | 3 HP | 45s | 50G | `eggplant/` | Bard | Cleric |
| 7 | **Watermelon** | 4 HP | 60s | 90G | `Free_pixel_food_16x16/Icons/fruit_watermelon.png` (chỉ có icon tĩnh) | Mage | Assassin |
| 8 | **Broccoli** | 4 HP | 60s | 90G | `broccoli/` | Blacksmith | Bard |
| 9 | **Pumpkin** | 5 HP | 90s | 150G | `pumpkin/` | Paladin | Ranger |
| 10 | **Cauliflower** | 5 HP | 90s | 150G | `cauliflower/` | Cleric | — |

> **Farmer:** mọi quả đều là Tủ (Cường Hóa khi mang 3 loại khác nhau), không cấm quả nào. **Assassin:** tối đa 2 Pumpkin. `Watermelon` chỉ có icon tĩnh trong `TemplateObject` (chưa có sprite sinh trưởng).

---

## PART 2: 24 COMBAT ITEMS (`D`, `C`, `B`, `A`, `S`, `S+`, `SS`)

| Tier | # | Item Name (EN) | Icon (`TemplateObject/`) | Unique Combat Skill |
| :-: | :-: | :--- | :--- | :--- |
| **D** | 1 | **Empty Water Vial** | `Icons/vial_empty_water.png` | Ném gây 0 DMG nhưng làm quái ngơ ngác (+2s suy nghĩ). |
| **D** | 2 | **Rusty Bronze Key** | `Icons/key_rusty_bronze.png` | Không tác dụng đánh — giữ thắng màn mở rương **+30G**. |
| **C** | 3 | **Small Health Potion** | `Icons/potion_health_small.png` | Hồi nhẹ **+1 HP** cho 1 nông sản bị thương. |
| **C** | 4 | **Espresso Shot** | `Free_pixel_food_16x16/Icons/coffee_espresso.png` | Cộng ngay **+20 giây** cho đồng hồ ghép từ lượt này. |
| **C** | 5 | **Spotted Mushroom** | `Icons/mushroom_red_spotted.png` | **50% Hồi +3 HP & ×2 DMG**, **50% Tự trúng độc -1 HP**. |
| **C** | 6 | **Mystery Pink Berry** | `Icons/mystery_pink_fruit.png` | Random kích hoạt 1 trong 5 hiệu ứng bất kỳ. |
| **B** | 7 | **Green Antidote** | `Icons/potion_antidote_green.png` | Giải sạch Độc & Cháy + miễn nhiễm bùa xấu **2 lượt**. |
| **B** | 8 | **Iron Bear Trap** | `Icons/bear_trap_iron.png` | Trói 2 lượt: **tắt Khiêu Khích** & kéo Quái Bay xuống đất. |
| **B** | 9 | **True Sight Eye** | `Icons/eyeball_true_sight.png` | Ép toàn bộ `Ghost` **Tàng Hình** hiện hình & hủy Ẩn chữ. |
| **B** | 10 | **Ancient Hint Scroll** | `Icons/scroll_ancient_hint.png` | Tự động điền đúng **1 ký tự** + mở nghĩa tiếng Việt. |
| **B** | 11 | **Sparkling Tonic** | `Icons/bottle_sparkling_water.png` | Hồi **+1 HP** và cộng ngay **+1 Combo**. |
| **B** | 12 | **Orange Haste Vial** | `Icons/potion_orange_haste.png` | Làm mới ngay **10s Thần Tốc** & giảm 1 lượt hồi chiêu. |
| **A** | 13 | **Health Jar** | `Icons/potion_health_jar.png` | Hồi **+3 HP** cho nông sản bị thương hoặc vá đầy Bù Nhìn. |
| **A** | 14 | **Frost Freeze Vial** | `Icons/potion_frost_freeze.png` | Đóng băng toàn sân: hoãn **+2 `⏱️`** quái thường (+1 Boss). |
| **A** | 15 | **Piercing Arrow** | `Icons/arrow_piercing.png` | Xuyên Khiêu Khích & **phá sạch toàn bộ Giáp Nham Thạch** Boss! |
| **A** | 16 | **Iron Thorn Ring** | `Icons/ring_iron_thorn.png` | Trong 2 lượt, quái đánh trúng bạn sẽ bị **phản lại 2 DMG**. |
| **A** | 17 | **Toxic Acid Flask** | `Icons/potion_toxic_acid.png` | Gây độc vĩnh viễn **-1 HP mỗi lượt** cho tới khi quái chết. |
| **A** | 18 | **Turtle Shell Shield** | `Icons/turtle_shell_shield.png` | Tạo **2 tầng Khiên Mai Rùa** chặn 100% 2 đòn quái tiếp theo. |
| **S** | 19 | **Crimson Fire Bomb** | `Icons/bomb_crimson_orb.png` | Nổ toàn sân gây **2 DMG lên tất cả quái** (AoE). |
| **S** | 20 | **Void Hourglass** | `Icons/potion_void_hourglass.png` | **Đóng băng đồng hồ 60s** suốt lượt hiện tại! |
| **S** | 21 | **Emerald Gold Ring** | `Icons/ring_emerald_gold.png` | Kích hoạt trong trận: thắng màn nhận **×2 Vàng & ×2 EXP**! |
| **S+** | 22 | **Blood Rage Flask** | `Icons/flask_blood_rage.png` | Hy sinh **-1 HP bản thân** để đòn tiếp theo gây **×3 DMG**! |
| **S+** | 23 | **Master Quill & Ink** | `Icons/quill_ink_reveal.png` | **Tự động giải đúng 100% từ hiện tại** & tung đòn Chí Mạng! |
| **SS** | 24 | **Angel Wings Elixir** | `Icons/potion_angel_wings.png` | **Hồi sinh & Hồi đầy 100% HP** cả 3 quả + xóa sạch mọi bùa xấu! |

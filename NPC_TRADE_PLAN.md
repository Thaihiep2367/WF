# KẾ HOẠCH HỆ THỐNG NPC BÁN HÀNG & THU MUA CHUYÊN BIỆT (NPC TRADE SYSTEM)

> **Dự án:** Word Farm Pixel 2D — Stardew RPG Học Từ Vựng  
> **Phạm vi:** 4 NPC Làng Cổ hiện có (`villageNpcs.js`) + Tùy chọn mở rộng Thương Nhân Chợ Quê / NPC mới từ kho sprite chưa dùng  
> **Đồng bộ:** Tự động lưu lên Server Cloud Save (`player_cloud_states`) & tuân thủ tuyệt đối **Định Luật Bảo Toàn Vật Phẩm (4 Kho Vật Lý)**

---

## 1. Mục Tiêu & Triết Lý Thiết Kế Kinh Tế 2 Tầng

Hiện tại toàn bộ hàng hóa nằm chung ở **Chợ Quê Nông Trại (`ShopPixelModal.jsx`)**, khiến việc sang **Làng Cổ** gặp 4 NPC chủ yếu chỉ để nói chuyện. Hệ thống mới chia kinh tế thành **2 tầng bổ trợ nhau**:

| Tầng Kinh Tế | Địa điểm | Vai trò | Mức giá |
| :--- | :--- | :--- | :--- |
| **Tầng 1: Tạp Hóa Nông Trại** *(Chợ Quê cũ)* | Làng Nông Trại (gần ruộng) | Tiện lợi mua nhanh nhu yếu phẩm cơ bản & bán quả gấp | Giá chuẩn **100%**, thu mua **100%** giá gốc (có thể gắn NPC `Merchant_Idle-Sheet.png` đứng quầy) |
| **Tầng 2: 4 Thương Nhân Chuyên Biệt** | **Làng Cổ** (đi cầu sang phải) | Mỗi NPC bán **nhóm hàng sở trường** (có đồ hiếm/giảm giá theo Tim ♥) và **thu mua đúng chuyên môn giá cao hơn +20% → +40%** | Mua rẻ hơn tới **-12%**, bán lại lời hơn **+20% → +40%** (Nhu Cầu Nóng) |

> [!TIP]
> **Lợi ích gameplay:** Người chơi có lý do thực sự để trồng đa dạng cả 11 loại cây, dạo Làng Cổ trò chuyện tăng Tim (`♥`) với từng NPC, canh **"Nhu Cầu Nóng Trong Ngày"** để bán được giá hời, và thanh lý đồ nội thất / vật phẩm hang / cổ vật trùng lặp thay vì để chật Rương gỗ!

---

## 2. Phân Bổ Chi Tiết Hàng Bán (MUA) & Hàng Thu Mua (BÁN LẠI) Theo Từng NPC

Toàn bộ danh mục được khớp 100% với ID thật trong `src/data/gameCatalog.js` và tính cách 4 NPC trong `src/game/villageNpcs.js`:

### 2.1. 🏛️ Thái Hồng Hiệp (`hiep`) — Trưởng Làng & Kiến Trúc Sư
- **Vị trí tuần tra:** Quảng trường Làng Cổ & Nhà Kho Gỗ
- **Mặt hàng BÁN (MUA TỪ NPC):**
  1. **26 Món Nội Thất Trang Trí Nhà Chính (`HOUSE_DECOR_ITEMS`):** Giường, Sofa, Bàn Ăn, Kệ Sách, Piano, Lò Sưởi, Đèn, Đồng Hồ Quả Lắc, Thảm Sàn, Tranh Treo Tường... *(chia lọc theo phòng: Phòng Ngủ / Phòng Khách / Ánh Sáng & Khác)*
  2. **3 Chức Vụ Công Thành & Cơ Giáp (`ROLES`):**
     - `Paladin` (Hộ Vệ — `450G`)
     - `Blacksmith` (Thợ Rèn — `500G`)
     - `Gundam` (Cơ Giáp Gundam — `750G`) *(Hàng VIP: ưu đãi giảm thêm khi đạt 4♥!)*
  3. **2 Vật phẩm Phòng Thủ Cứng (`COMBAT_ITEMS`):** `turtle_shell_shield` (`90G`), `iron_thorn_ring` (`80G`)
- **Mặt hàng THU MUA (BÁN CHO NPC):**
  - **Nội thất dư trong túi/rương (`decor:*`):** Thu mua lại **65% giá gốc** *(vd: mua Lò Sưởi `320G` → bán lại `208G`, trước giờ không bán lại được!)*.
  - **Nông sản "Xây dựng & Bền bỉ" (Chuyên môn `+20%`):**
    - `pumpkin` (Bí Ngô: `180G` → **`216G`**)
    - `beetroot` (Củ Dền: `160G` → **`192G`**)
    - `potato` (Khoai Tây: `60G` → **`72G`**)
  - **Cổ vật trùng lặp (`qty > 1`) Bộ `keepsakes` (Kỷ Vật Làng Cổ):** Thu mua **`+25%`** giá `dupGold`!

---

### 2.2. ☕ Trần Nguyễn Phú Trình (`trinh`) — Chủ Quán Cà Phê & Học Giả
- **Vị trí tuần tra:** Quán Cà Phê & Phố Bắc Làng Cổ
- **Mặt hàng BÁN (MUA TỪ NPC):**
  1. **8 Vật Phẩm Học Từ, Thời Gian & Phép Thuật (`COMBAT_ITEMS`):**
     - `espresso_shot` (`35G` — +20s đồng hồ)
     - `ancient_hint_scroll` (`45G` — điền 1 chữ + nghĩa VN)
     - `green_antidote` (`45G` — giải độc & miễn nhiễm 2T)
     - `true_sight_eye` (`50G` — soi tàng hình & xóa Ẩn chữ)
     - `sparkling_tonic` (`55G` — +1 HP & +1 Combo)
     - `orange_haste_vial` (`55G` — reset 10s Blitz & +10s)
     - `void_hourglass` (`115G` — đóng băng đồng hồ)
     - `master_quill_ink` (`165G` — giải 100% từ & Crit)
  2. **3 Chức Vụ Học Giả & Pháp Thuật (`ROLES`):**
     - `Alchemist` (Giả Kim Sư — `400G`)
     - `Cleric` (Mục Sư — `450G`)
     - `Mage` (Pháp Sư — `550G`)
  3. **2 Thú Cưng Hỗ Trợ Phép / Hồi Máu (`PETS`):**
     - `cat_white` (Mèo Trắng Bông — `300G`, +8s ghép từ)
     - `dog_tan` (Cún Vàng Milo — `200G`, hồi máu & giải độc)
- **Mặt hàng THU MUA (BÁN CHO NPC):**
  - **Trái cây pha chế đặc sản quán (Chuyên môn `+25%`):**
    - `berry` (Quả Mọng: `100G` → **`125G`**)
    - `grape` (Nho Tím: `125G` → **`156G`**)
    - `watermelon` (Dưa Hấu: `110G` → **`138G`**)
  - **Vật phẩm chiến đấu dư thừa (`item:*` Tier D–B):** Thu mua thanh lý **55% giá gốc**.
  - **Cổ vật trùng lặp (`qty > 1`) Bộ `crystals` (Tinh Thể Ma Thuật):** Thu mua **`+25%`** giá `dupGold`!

---

### 2.3. 🥐 Lê Bảo Khanh (`khanh`) — Thợ Làm Bánh & Thương Nhân Nông Sản
- **Vị trí tuần tra:** Tiệm Bánh Làng & Bến Chợ Sông Đông
- **Mặt hàng BÁN (MUA TỪ NPC):**
  1. **Toàn bộ 11 Loại Hạt Giống Nông Sản (`CROPS`):**
     - `carrot` (`10G`), `corn` (`12G`), `tomato` (`25G`), `broccoli` (`28G`), `potato` (`50G`), `eggplant` (`60G`), `berry` (`80G`), `watermelon` (`90G`), `grape` (`100G`), `beetroot` (`130G`), `pumpkin` (`150G`)
  2. **5 Vật Phẩm Hồi Máu & Thực Phẩm Hang (`COMBAT_ITEMS`):**
     - `empty_water_vial` (`10G`), `small_health_potion` (`25G`), `spotted_mushroom` (`30G`), `mystery_pink_berry` (`30G`), `health_jar` (`75G`)
  3. **2 Chức Vụ Nông Trại & Đi Rừng (`ROLES`):**
     - `Ranger` (Xạ Thủ — `250G`)
  4. **2 Thú Cưng Thân Thiện (`PETS`):**
     - `cat_grey` (Mèo Xám Luna — `400G`, +35% Vàng thưởng)
     - `dog_brown` (Cún Nâu Rex — `350G`, +1 Khiên Thánh đầu đợt)
- **Mặt hàng THU MUA (BÁN CHO NPC):**
  - **Thu mua TẤT CẢ 11 loại Nông Sản (`crop:*`)!**
  - **Nhóm Rau Củ Nguyên Liệu Làm Bánh (Chuyên môn `+25%`):**
    - `corn` (`15G` → **`19G`**), `carrot` (`12G` → **`15G`**), `tomato` (`30G` → **`38G`**), `broccoli` (`35G` → **`44G`**), `eggplant` (`75G` → **`94G`**)
  - Các nông sản khác vẫn thu mua ở mức **`+10%`** (cao hơn Chợ Quê nông trại!).
  - **Cổ vật trùng lặp (`qty > 1`) Bộ `gourmet` (Ẩm Thực Đặc Sản Làng):** Thu mua **`+30%`** giá `dupGold`!

---

### 2.4. 🎵 Phạm Nguyễn Tuấn Anh (`tuananh`) — Nhạc Công & Nhà Thám Hiểm
- **Vị trí tuần tra:** Cầu Gỗ Sông Tây & Công Viên Thác Nước
- **Mặt hàng BÁN (MUA TỪ NPC):**
  1. **9 Vật Phẩm Chiến Thuật & Săn Boss (`COMBAT_ITEMS`):**
     - `rusty_bronze_key` (`15G`), `iron_bear_trap` (`50G`), `frost_freeze_vial` (`80G`), `piercing_arrow` (`85G`), `toxic_acid_flask` (`85G`), `emerald_gold_ring` (`110G`), `crimson_fire_bomb` (`120G`), `blood_rage_flask` (`150G`), `angel_wings_elixir` (`220G`)
  2. **3 Chức Vụ Thám Hiểm & Cơ Động (`ROLES`):**
     - `Trapper` (Thợ Săn Bẫy — `300G`)
     - `Assassin` (Sát Thủ — `350G`)
     - `Bard` (Nhạc Công — `600G`)
  3. **3 Thú Cưng Chiến Đấu Hang Sâu (`PETS`):**
     - `dog_white` (Cún Tuyết Shiro — `450G`, đóng băng toàn sân)
     - `cat_black` (Mèo Đen Kuro — `550G`, +25% Crit & phá giáp)
     - `dog_black` (Hắc Khuyển Shadow — `650G`, AoE toàn sân)
- **Mặt hàng THU MUA (BÁN CHO NPC):**
  - **Vật phẩm Hang Hiếm dư thừa (`item:*` Tier A / S / S+ / SS):** Thu mua lại tới **68% giá gốc** *(cao nhất làng!)*.
  - **Cổ vật trùng lặp (`qty > 1`) Bộ `relics` (Cổ Thư & Chìa Khóa):** Thu mua **`+30%`** giá `dupGold` *(các bộ khác cũng thu mua `+15%`)*.
  - **Hạt giống dư thừa (`seed:*`):** Thu mua thanh lý **50% giá mua**.

---

## 3. Các Cơ Chế Kinh Tế Có Chiều Sâu (Stardew-Style)

### 3.1. Hệ Thống Độ Thân Thiết Tim (`1♥ → 5♥` — Lưu Cloud Save)
Hiện tại `hearts` trong `villageNpcs.js` chỉ nằm trên RAM (F5 sẽ reset). Khi nâng cấp, lưu `npcRelations: { hiep: { talkCount, tradeCount, hearts }, ... }` vào `player_cloud_states`:

| Mức Tim | Điều kiện đạt | Ưu đãi MUA | Ưu đãi THU MUA | Đặc quyền mở khóa |
| :---: | :--- | :---: | :---: | :--- |
| **1 ♥** | Mặc định | `0%` | `0%` | Hàng cơ bản |
| **2 ♥** | ≥ 3 lần nói chuyện/giao dịch | **-3%** | **+3%** | Hiện gợi ý món Hot ngày mai |
| **3 ♥** | ≥ 7 lần | **-6%** | **+6%** | Mở khóa mua hàng **Tier A/S** |
| **4 ♥** | ≥ 12 lần | **-9%** | **+9%** | Mở khóa **Hàng VIP** (`Gundam`, `angel_wings_elixir`, `master_quill_ink`, `dog_black`) |
| **5 ♥** | ≥ 18 lần | **-12%** | **+12%** | Danh hiệu *"Khách Quen Thân Thiết"* + lời thoại đặc biệt |

> [!IMPORTANT]
> **Quy tắc Chống Lạm Phát / Chống Mua Đi Bán Lại Vô Hạn (Anti-Arbitrage):**  
> Mọi vật phẩm **mua từ shop** (`seed:*`, `item:*`, `decor:*`) luôn có công thức **giá thu mua tối đa bị chặn trần ở `75%` giá mua thấp nhất** (`Math.min(computedSellPrice, Math.floor(baseBuyPrice * 0.75))`).  
> Chỉ có **Nông sản tự trồng (`crop:*`)** và **Cổ vật săn được (`collectibles` dư)** mới được hưởng full thưởng `+20% → +40% + Tim ♥` để sinh lời!

### 3.2. Nhu Cầu Nóng Trong Ngày (`Daily Hot Demand`)
- Dựa theo `worldEnv.day` (hạt giống ngẫu nhiên tất định `seededHash(day, npcId)` → **cùng 1 ngày cho kết quả nhất quán, F5 không đổi gian lận**):
  - Mỗi ngày, **mỗi NPC chọn 1 món chuyên môn đang "Cháy Hàng"** → gắn badge **`🔥 ĐANG CẦN (+40%)`**.
  - Ví dụ Ngày 3: Bảo Khanh cần gấp **Cà Chua (`+40%`)**, Phú Trình cần **Nho Tím (`+40%`)**, Hồng Hiệp cần **Bí Ngô (`+40%`)**.
  - Trên bảng tin góc Làng hoặc ngay khi nói chuyện, NPC sẽ nhắc khéo: *"Hôm nay tiệm bánh đang cháy hàng Cà Chua, mang sang tôi thu mua giá cực hời!"*

### 3.3. Tuân Thủ Định Luật Bảo Toàn Vật Phẩm (Item Conservation Law)
- **Khi MUA (`buyFromNpc`):**
  - `seed:*` / `item:*` / `decor:*` → Cộng vật lý vào **Hotbar 8 ô** (nếu đầy sẽ báo rõ hoặc tự chọn cất thẳng vào **Rương Gỗ** cho tiện với `decor:*`).
  - `role` / `pet` → Mở khóa trực tiếp vào `unlockedRoles` / `unlockedPets` (không tốn ô túi).
- **Khi THU MUA / BÁN (`sellToNpc`):**
  - Quét số lượng khả dụng trong **Kho Tự Do (`Hotbar[2..7]` + `chestItems`)** — không bao giờ đụng vào 4 công cụ cố định (`hoe`, `water`, `shovel`, `hammer`) hoặc nông sản đang mang sẵn trong `loadoutCrops`.
  - Hỗ trợ nút bán nhanh **`x1`**, **`x5`**, và **`BÁN HẾT`** (với Cổ vật, mặc định **giữ lại tối thiểu `1` bản** trong Bộ Sưu Tập để không làm mất Buff 5/5 Set!).
  - Trừ kho vật lý, cộng Vàng, tăng điểm thân thiết (`+1 tradeCount`), phát âm thanh `soundFx.coinBuy()`, và gọi `scheduleCloudSave()` đồng bộ ngay lên Server!

---

## 4. Thiết Kế Giao Diện (UI/UX) & Luồng Tương Tác

### 4.1. Nâng Cấp Hộp Thoại NPC (`NpcDialogueModal.jsx`)
Giữ phong cách Stardew Valley cổ điển hiện có, nâng cấp danh sách lựa chọn từ 4 lên **5 nút (phím tắt `1..5`)**:
1. `[1]` Trò chuyện thường ngày
2. `[2]` Hỏi về Làng Cổ & tin tức hôm nay *(tiết lộ luôn món 🔥 Đang Cần của NPC!)*
3. `[3]` Mẹo nông trại & Hang động
4. **`[4]` 🛒 Giao dịch (Mua hàng & Thu mua)** *(nổi bật viền vàng cam, bấm mở thẳng `NpcTradeModal`!)*
5. `[5]` Tạm biệt

*(Ngoài ra có thể bấm nhanh nút **`[T]`** ngay khi hộp thoại mở để vào thẳng quầy giao dịch!)*

### 4.2. Cửa Sổ Giao Dịch Chuyên Biệt (`NpcTradeModal.jsx`)
Thiết kế 2 cột / 2 Tab đồng bộ kích thước cố định (không scrollbar xấu, chuẩn style `pixel-panel` của `ShopPixelModal.jsx`):
- **Header:** Chân dung Pixel của NPC (`portrait`), Tên & Nghề nghiệp, Thanh **Tim `♥♥♥♥♡` (`-9% Mua / +9% Bán`)**, **Vàng hiện có**, **Túi đồ `X/8 Ô`**, và nút **`ĐÓNG [ESC]`**.
- **Banner Nhu Cầu Hôm Nay:** `🔥 Hôm nay [Tên NPC] đang thu mua giá cao (+40%): [Icon + Tên Món]`
- **2 Tab Chính:**
  - **Tab 1 — `🛍️ MUA HÀNG CỦA [TÊN NPC]`:** Có sub-filter nhỏ theo nhóm hàng NPC đó bán (VD: Bảo Khanh có *Hạt Giống / Thực Phẩm / Thú Cưng & Role*), hiển thị giá gốc gạch ngang + **giá ưu đãi theo Tim ♥**, badge `🔒 Cần 4♥` với món VIP (hoặc mở sẵn nếu bạn muốn chơi thoáng).
  - **Tab 2 — `💰 THU MUA (BÁN ĐỒ CHO NPC)`:** Tự động lọc những món người chơi đang sở hữu mà **NPC này nhận thu mua**, sắp xếp ưu tiên từ trên xuống:
    1. **`🔥 ĐANG CẦN (+40%)`** (viền vàng phát sáng)
    2. **`⭐ CHUYÊN MÔN (+20%~30%)`** (viền xanh lá)
    3. **`📦 THANH LÝ (50%~68%)`** (nội thất dư, item dư, hạt giống dư, cổ vật trùng)
    - Mỗi dòng có sẵn 3 nút: **`Bán 1`**, **`Bán 5`**, **`Bán hết`**, hiện rõ tổng vàng nhận được và lấy từ `Túi + Rương`.
- **Footer Hộp Thoại Phản Hồi:** Khi mua hoặc bán xong, NPC đổi câu thoại phản hồi đúng tính cách (vd: Bảo Khanh: *"Cà chua chín mọng quá! Cảm ơn bạn nhiều nhé, cầm lấy 190G nè!"*).

---

## 5. Kiến Trúc Kỹ Thuật & Các File Tác Động

| File | Trạng thái | Nội dung thay đổi |
| :--- | :---: | :--- |
| `1_FrontEnd_IN4529/src/data/npcTradeCatalog.js` | **Tạo mới** | Khai báo bảng `NPC_TRADE_PROFILES` cho 4 NPC (`hiep`, `trinh`, `khanh`, `tuananh`), công thức tính giá theo `hearts` + `Daily Hot Demand`, hàm `getNpcBuyCatalog(npcId, hearts, day)` & `getNpcBuybackOffers(npcId, snapshot, hearts, day)`, chống arbitrage |
| `1_FrontEnd_IN4529/src/components/NpcTradeModal.jsx` | **Tạo mới** | Modal giao dịch 2 tab (Mua / Thu mua), phân trang cố định, nút bán `x1 / x5 / Tất cả`, câu thoại phản hồi theo NPC, âm thanh `soundFx.coinBuy()` / `uiDenied()` |
| `1_FrontEnd_IN4529/src/components/NpcDialogueModal.jsx` | **Cập nhật** | Thêm lựa chọn `[4] 🛒 Giao dịch (Mua / Thu mua)`, hiển thị món 🔥 Đang Cần trong ngày, prop `onOpenTrade(npc)` |
| `1_FrontEnd_IN4529/src/game/villageNpcs.js` | **Cập nhật** | Cho phép đồng bộ `hearts` / `talkCount` 2 chiều với `snapshot.npcRelations` (không bị reset khi F5), thêm icon bong bóng nhỏ `🛒` hoặc `🔥` tinh tế trên đầu NPC khi đứng gần |
| `1_FrontEnd_IN4529/src/services/wordFarmApi.js` | **Cập nhật** | Thêm `recordNpcTalk(npcId)`, `buyFromNpc(npcId, offer, qty, day)`, `sellToNpc(npcId, sellItem, qty, day)` + lưu `npcRelations` vào `buildCloudPayload` & `mergeServerCloudSnapshot` (tự động lưu lên PostgreSQL/SQLite!) |
| `1_FrontEnd_IN4529/src/App.jsx` | **Cập nhật** | Kết nối state `activeTradeNpc`, truyền callback mở `NpcTradeModal` từ `NpcDialogueModal`, truyền `worldEnv.day` |
| `1_FrontEnd_IN4529/src/styles/components.css` | **Cập nhật** | Style nhẹ cho badge `🔥 ĐANG CẦN`, `⭐ CHUYÊN MÔN`, thẻ giá gốc gạch ngang & nút bán nhanh |

> [!NOTE]
> **Không cần sửa C# Backend API!** Vì ở bước trước ta đã xây xong `player_cloud_states.state_json` lưu toàn bộ JSON tiến trình lên Server (PostgreSQL/SQLite), nên chỉ cần thêm trường `npcRelations` vào `buildCloudPayload()` trong `wordFarmApi.js` là điểm Tim (`♥`) và số dư Vàng/Túi đồ sau khi giao dịch với NPC sẽ tự động lưu và đồng bộ đa thiết bị 100%!

---

## 6. Lộ Trình Triển Khai Đề Xuất (3 Giai Đoạn)

### Giai đoạn 1 — Core Giao Dịch 4 NPC (Khuyến nghị làm ngay)
- [ ] Tạo `src/data/npcTradeCatalog.js` cấu hình đầy đủ hàng bán & hàng thu mua cho 4 NPC (`Thái Hồng Hiệp`, `Trần Nguyễn Phú Trình`, `Lê Bảo Khanh`, `Phạm Nguyễn Tuấn Anh`).
- [ ] Bổ sung `buyFromNpc`, `sellToNpc`, `recordNpcTalk` và lưu `npcRelations` (Tim `1–5♥`) vào `wordFarmApi.js` + Cloud Save.
- [ ] Tạo `NpcTradeModal.jsx` (2 tab Mua / Thu mua, lọc chuyên môn, bán `x1 / x5 / Hết`, bảo vệ giữ lại 1 cổ vật trong bộ sưu tập).
- [ ] Gắn nút `[4] 🛒 Giao dịch` vào `NpcDialogueModal.jsx` & kết nối vào `App.jsx`.
- [ ] Kiểm thử: `npm.cmd run build` + test mua/bán thực tế, kiểm tra Item Conservation Law & đồng bộ Cloud Save.

### Giai đoạn 2 — Chiều Sâu Kinh Tế & Trải Nghiệm Làng Cổ
- [ ] Kích hoạt cơ chế **Nhu Cầu Nóng Trong Ngày (`+40%`)** theo `worldEnv.day` + hiện bảng giá nóng trong câu thoại NPC.
- [ ] Hiện biểu tượng icon nhỏ trên đầu NPC khi người chơi đi gần (ví dụ: `🏛️`, `☕`, `🥐`, `🎵`) và bảng tóm tắt **"Giá Thu Mua Hôm Nay"** tại bảng thông báo quảng trường Làng Cổ.
- [ ] (Tùy chọn) Gắn model `Merchant_Idle-Sheet.png` (đang có sẵn chưa dùng) làm chủ quầy Chợ Quê Nông Trại để phân biệt rõ với 4 thương nhân Làng Cổ.

### Giai đoạn 3 — Mở Rộng Thêm NPC Thương Nhân (Từ Kho 6 Sprite Chưa Dùng)
Nếu sau này bạn muốn Làng Cổ đông vui và chia ngành sâu hơn nữa, kho `PackMoi/CozyInteriors/06_NPCs_Pets/Indoor_NPCs` đã có sẵn 6 nhân vật 4 hướng + chân dung chưa dùng:
- 🩺 **Y Sĩ (`healer`)** → Chuyên bán bình máu, thuốc giải độc, `angel_wings_elixir` & thu mua nấm/thảo mộc.
- 📚 **Thủ Thư (`librarian`)** → Chuyên bán cuộn gợi ý, mực thần, đổi Cổ Vật trùng lấy Vàng cao nhất hoặc đổi mảnh Gacha.
- 🧵 **Thợ May (`tailor`)** → Chuyên bán Thảm Sàn, Rèm, Tranh Treo Tường & trang phục/skin.

---

## 7. Điểm Cần Bạn Chốt Trước Khi Code
1. **Chợ Quê Nông Trại (`ShopPixelModal.jsx`) hiện tại:** Bạn muốn **giữ nguyên** (để mua nhanh 100% giá, còn 4 NPC Làng Cổ có giá ưu đãi & thu mua lời hơn) hay **thu gọn Chợ Quê** chỉ bán đồ cơ bản, còn hàng xịn phải sang Làng Cổ mua từ đúng NPC?
2. **Khóa hàng VIP theo Tim (`4♥` mới mua được `Gundam`, `angel_wings_elixir`...):** Bạn muốn **có khóa nhẹ theo Tim** (tạo mục tiêu trò chuyện/giao dịch) hay **mở bán ngay từ `1♥`** và Tim chỉ dùng để **giảm giá mua / tăng giá thu mua**?

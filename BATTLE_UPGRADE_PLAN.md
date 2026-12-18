# 📋 KẾ HOẠCH NÂNG CẤP HỆ THỐNG CHIẾN ĐẤU — WORD FARM PIXEL 2D

> **Mục tiêu:** Nâng cấp trận đấu Hang Động (25 Màn) từ Turn-Based ghép từ cơ bản lên **Tactical Vocabulary RPG** có chiều sâu chiến thuật, cảm giác bùng nổ khi đánh chuỗi Combo, phối hợp chặt chẽ giữa **10 Role + 8 Thú Cưng + 24 Vật Phẩm + 32 Quái/Boss**, và tối ưu hiệu quả ghi nhớ từ vựng tiếng Anh.

---

## 1. Tổng Quan 6 Hạng Mục Nâng Cấp

| STT | Hạng Mục | Giá Trị Mang Lại | Độ Ưu Tiên | Độ Khó |
| :---: | :--- | :--- | :---: | :---: |
| **#1** | **Dự Báo Ý Định Quái (`Enemy Intent`)** | Đọc trước đòn đánh lượt tới của quái để ra quyết định chiến thuật (đỡ khiên / đóng băng / dồn dame) | ⭐⭐⭐⭐⭐ | Thấp |
| **#2** | **Thang Thưởng Combo (`Combo Fever`) & `Quick Hit ≤ 8s`** | Thưởng xứng đáng cho người thuộc từ vựng & phản xạ nhanh; tăng nhịp độ trận đấu | ⭐⭐⭐⭐⭐ | Thấp |
| **#3** | **Thanh Tuyệt Kỹ Tối Thượng (`Ultimate 100%`) cho 10 Role** | Tạo khoảnh khắc bùng nổ cao trào, khác biệt rõ bản sắc từng chức vụ | ⭐⭐⭐⭐⭐ | Trung bình |
| **#4** | **Tương Khắc Nguyên Tố (`Super Effective`)** | Tạo lý do chiến thuật để đổi Role & Thú Cưng phù hợp từng bậc Hang | ⭐⭐⭐⭐ | Trung bình |
| **#5** | **Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE`)** | Biến màn đánh Tiểu Boss (15, 20, 22, 23) & Rồng Đá (24, 25) thành kịch bản cao trào | ⭐⭐⭐⭐ | Trung bình |
| **#6** | **Ôn Từ Hay Sai (`Spaced Repetition`) & Cho Thú Cưng Ăn (`Pet Treat`)** | Tăng hiệu quả học từ vựng thật sự + gắn kết nông sản Nông Trại với Thú Cưng | ⭐⭐⭐⭐ | Thấp |

---

## 2. Sơ Đồ Luồng Trận Đấu Sau Khi Nâng Cấp

```mermaid
flowchart TD
    S0["Cổng Hang: Chọn Role + 3 Quả HP + 6 Vật Phẩm + Thú Cưng (+ Cho Thú Ăn 1 Quả -> Hưng Phấn!)"] --> S1["Khởi tạo Wave: Hiện Enemy Intent trên đầu quái (⏱️ = 1) + Trộn 30% từ NeedReview"]
    S1 --> S2["Lượt Người Chơi (Player Turn)"]
    S2 --> A1["Hành động tự do (không tốn lượt): Dùng Item / Chiêu Thú Cưng / ⚡ TUYỆT KỸ 100%"]
    A1 --> S2
    S2 --> A2["Ghép từ & ATTACK [Enter]"]
    A2 --> C1{"ĐÚNG từ vựng?"}
    C1 -- "SAI / Hết giờ" --> F1["Reset Combo = 0 • Không tăng Nộ • Quái hành động"]
    C1 -- "ĐÚNG" --> P1["Kiểm tra tốc độ: ≤ 8s -> ⚡ QUICK HIT (+35% Nộ, -1 thêm hồi chiêu Pet) | > 8s -> +25% Nộ"]
    P1 --> P2["Cộng thưởng Combo Fever (+1 DMG từ x4, +2 DMG & +20% Gold/EXP từ x7)"]
    P2 --> P3["Kiểm tra Tương Khắc Nguyên Tố (Lửa / Băng / Ánh Sáng -> 💥 SUPER EFFECTIVE +1 DMG)"]
    P3 --> P4{"Đang ở Pha ⚠️ NGẮT CHIÊU BOSS & giải ≤ 12s?"}
    P4 -- "Có" --> B1["🔥 PHÁ CHIÊU THÀNH CÔNG! Boss Choáng +1L & nhận x2 DMG!"]
    P4 -- "Không" --> B2["Thực thi đòn đánh Hero + Nội tại Thú Cưng"]
    B1 --> M1["Lượt Quái (nếu còn sống)"]
    B2 --> M1
    F1 --> M1
    M1 --> S2
```

---

## 3. Đặc Tả Kỹ Thuật Chi Tiết Từng Hạng Mục

### Hạng Mục #1: Dự Báo Ý Định Quái (`Enemy Intent Telegraph`)
- **Nguyên tắc hoạt động:**
  - Trên Canvas sân đấu (`battleVfxCanvas.js`), vẽ một khung badge nhỏ nổi ngay phía trên thanh máu mỗi con quái khi **`m.timer === 1`** (hoặc luôn hiển thị dạng gọn, nhấp nháy cảnh báo đỏ khi `m.timer === 1`).
  - Phân loại hiển thị trực quan:
    - `m.healer === true` → **`💚 HỒI +1`** (màu xanh lá `#4ade80`)
    - `m.bomb === true` → **`💣 NỔ 2 AoE`** (màu đỏ cam `#ef4444`, nhấp nháy nhanh)
    - `m.boss && m.hp <= 10` → **`🔥 BÃO LỬA AoE`** (màu đỏ rực `#f97316`, kích hoạt cờ **Boss Interrupt QTE**)
    - `m.dmg > 0` kèm debuff:
      - Có `poison` → **`☠️ {dmg} + ĐỘC`**
      - Có `burn` → **`🔥 {dmg} + CHÁY`**
      - Có `cutSec` → **`❄️ {dmg} -${cutSec}s`**
      - Có `blind` / `hideChar` / `shuffleTiles` → **`🌀 {dmg} + BÙA`**
      - Mặc định → **`⚔️ {dmg} DMG`**
- **File tác động:** `1_FrontEnd_IN4529/src/game/battleVfxCanvas.js` (hàm `renderBattleCanvas` khi vẽ từng quái).

---

### Hạng Mục #2: Thang Thưởng Chuỗi Combo (`Combo Fever`) & `Quick Hit`
- **Cơ chế `⚡ QUICK HIT` (Phản xạ từ vựng):**
  - Tính `elapsed = turnMaxSec - timeLeft`.
  - Nếu ghép **đúng** từ với `elapsed <= 8`:
    - Hiện popup text nổi **`⚡ QUICK HIT!`** trên đầu Hero.
    - Tích **`+35%`** Thanh Tuyệt Kỹ (thay vì `+25%`).
    - Giảm thêm **`-1` lượt hồi chiêu Thú Cưng** (tổng `-2` lượt trong pha đó).
- **Cơ chế `Combo Fever` (Chuỗi đúng liên tiếp):**

| Mốc Combo | Danh Hiệu HUD | Thưởng Trực Tiếp Trong Trận | Thưởng Cuối Trận |
| :---: | :--- | :--- | :--- |
| `0 – 3` | Bình thường | Kích hoạt nội tại Role & Thú Cưng chuẩn | Chuẩn |
| `4 – 6` | **`🔥 ON FIRE!`** | Mọi đòn đánh Hero cộng **`+1 DMG`** | **`+10% Vàng & EXP`** |
| `≥ 7` | **`⚡ GODLIKE!`** | Mọi đòn đánh Hero cộng **`+2 DMG`** | **`+20% Vàng & EXP`** |

- **Cân bằng chống lạm phát:** `Combo Fever` cộng sau hệ số nhân (`dmg = base * dmgMult + comboBonus`) để không bị nhân bội quá lớn với `Blood Rage (x3)` và `Crit (x2)`.
- **File tác động:** `BattleStageView.jsx` (hàm `handleSubmitWord`, `advanceWaveOrWin`, thanh HUD hiển thị huy hiệu Combo).

---

### Hạng Mục #3: Thanh Tuyệt Kỹ Tối Thượng (`Ultimate Gauge 0–100%`) cho 10 Role
- **Quy tắc tích & dùng Nộ (`ultCharge: 0..100`):**
  - Ghép đúng từ thường: **`+25%`** (giải `≤ 8s` Quick Hit: **`+35%`**).
  - Bị quái đánh mất máu: **`+10%`** (giúp lật kèo khi gặp khó!).
  - Khi `ultCharge >= 100`: nút **`⚡ TUYỆT KỸ [ROLE]`** ở sân đấu phát sáng vàng rực. Bấm vào sẽ **tiêu 100% Nộ**, tung hiệu ứng PixelFX toàn sân **không tốn lượt ghép từ**!
- **Chi tiết Tuyệt Kỹ riêng cho 10 Chức Vụ (`ROLE_ULTIMATES` trong `gameCatalog.js`):**

| Chức Vụ | Tên Tuyệt Kỹ | Hiệu Ứng Thực Chiến | VFX sử dụng |
| :--- | :--- | :--- | :--- |
| **🌾 Nông Dân** | **Mùa Màng Bội Thu** | Hồi **`+2 HP`**, vá đầy Bù Nhìn (`+2`), gây **`-2 DMG` toàn sân** | `heal_aoe` + `ground_slam` |
| **🏹 Xạ Thủ** | **Mưa Tên Xuyên Thấu** | Bắn **`-3 DMG`** xuyên Taunt/Bay vào mục tiêu + **`-1 DMG`** toàn bộ quái khác | `arrow_green` + `plasma_explosion` |
| **🗡️ Sát Thủ** | **Ảnh Bộ Liên Trảm** | Gây **`-4 DMG`** đơn mục tiêu (xuyên Kết Giới) + né 100% đòn kế tiếp (`+1 Khiên`) | `double_slash` + `lightning_violet` |
| **🛡️ Hộ Vệ** | **Pháo Đài Ánh Sáng** | Nhận ngay **`+2 Khiên Thánh`**, bật **Phản Gai 2 lượt**, gây **`-2 DMG` toàn sân** | `shield_block` + `sword_gold` |
| **🔮 Pháp Sư** | **Thiên Thạch Ngũ Hành** | Gây **`-3 DMG` toàn sân**, gắn **Thiêu Đốt + Đóng Băng (+1L)** tất cả quái | `meteor` + `ice_shatter` |
| **🪤 Thợ Săn Bẫy** | **Bẫy Sập Toàn Diện** | Phá sạch Taunt/Bay, **Choáng (+2L)** toàn bộ quái thường (`+1L` Boss) & **`-2 DMG` toàn sân** | `ground_slam` + `arrow_green` |
| **🧪 Giả Kim Sư** | **Đại Hồng Thủy Axit** | Gắn **Axit vĩnh viễn** lên TẤT CẢ quái & kích nổ **`-2 DMG` toàn sân** (quái đã có Axit nhận `-3 DMG`) | `toxic_puddle` + `arcane_missiles_green` |
| **✨ Mục Sư** | **Thánh Quang Cứu Rỗi** | Giải sạch bùa xấu, hồi **`+3 HP`**, tặng **`+2 lượt Miễn Nhiễm`** & **`-2 DMG`** toàn sân | `arcane_beam_gold` + `heal_aoe` |
| **🔨 Thợ Rèn** | **Thiên Lôi Rèn Búa** | Phá sạch **100% Giáp TOÀN SÂN** & gây **`-3 DMG` toàn sân** (xuyên Kết Giới) | `ground_slam` + `small_explosion` |
| **🎵 Nhạc Công** | **Khúc Khải Hoàn** | Đóng băng đồng hồ lượt này, mở nghĩa VN, hồi **`+1 HP`**, giảm **`-2L`** hồi chiêu Pet & **`-2 DMG` toàn sân** | `lightning_pink` + `arcane_missiles_pink` |

- **File tác động:** `gameCatalog.js` (thêm field `ultimate` vào từng Role), `BattleStageView.jsx` (state `ultCharge`, hàm `handleUseUltimate`, nút thanh Nộ trên sân đấu), `components.css` (style `.battle-ult-btn` + thanh progress vàng).

---

### Hạng Mục #4: Tương Khắc Nguyên Tố (`Elemental Weakness`)
- **Phân loại hệ nguyên tố cho 32 quái (`element` trong `MONSTER_DEFS`):**
  - **`ice` (Hệ Băng):** `slime-glacial-blue`, `frog-glacial-blue`, `ghost-glacial-blue`, `jellyfish-glacial-blue`, `flying-skull-glacial-blue`.
  - **`fire` (Hệ Lửa):** `explosive_shroom`, `flame_raven`, `fire_worm_miniboss`, `stone_dragon_boss`.
  - **`shadow` (Hệ Bóng Tối / Ma):** `ghost`, `ghost-neon-pink`, `shadow_mage`, `flying-skull`, `flying-skull-arcane-violet`, `illusion_moth`, `eyeball`.
  - **`poison` (Hệ Độc):** `cave_spider`, `slime-toxic-green`, `cave_snake`, `spore_mushroom`, `flying-skull-toxic-green`.
- **Bảng khắc chế (`+1 DMG` & hiện popup `💥 KHẮC CHẾ! +1`):**
  - **Đòn Lửa** *(Pháp Sư hệ Lửa, Bom Lửa `crimson_fire_bomb`)* ➜ khắc **Hệ Băng (`ice`)**.
  - **Đòn Băng** *(Pháp Sư hệ Băng, Cún Tuyết Shiro `dog_white`)* ➜ khắc **Hệ Lửa (`fire`)**.
  - **Đòn Ánh Sáng** *(Mục Sư `Cleric`, Hộ Vệ `Paladin`)* ➜ khắc **Hệ Bóng Tối (`shadow`)** *(riêng Mục Sư còn ép lộ diện Bóng Ma Tàng Hình!)*.
  - **Đòn Thanh Tẩy / Nỏ Bẫy** *(Thợ Săn Bẫy `Trapper`)* ➜ khắc **Quái Bay (`flying`)** (`+1 DMG` khi hạ cánh).
- **Hiển thị:** Hiện huy hiệu nguyên tố nhỏ (`🔥`/`❄️`/`👻`/`☠️`) cạnh tên quái trong Sách Bách Khoa và trên sân đấu để người chơi dễ nhận biết.
- **File tác động:** `gameCatalog.js`, `BattleStageView.jsx`, `battleVfxCanvas.js`.

---

### Hạng Mục #5: Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE`)
- **Điều kiện kích hoạt:**
  - Áp dụng cho **Giun Lửa (`fire_worm_miniboss`)** khi `timer === 1` & `hp <= 6`, và **Rồng Đá Cổ Đại (`stone_dragon_boss`)** khi `timer === 1` & `hp <= 10` (pha Cuồng Nộ chuẩn bị phun **Bão Lửa AoE**!).
- **Kịch bản pha Ngắt Chiêu:**
  - Đầu lượt người chơi, banner đỏ nhấp nháy ngay trên khung ghép từ:
    > **`⚠️ BOSS ĐANG TỤ BÃO LỬA! Giải đúng từ trong ≤ 12 giây để NGẮT CHIÊU & gây x2 DMG!`**
  - **Nếu giải đúng trong `≤ 12s`:**
    - Hiện popup **`⚡ PHÁ CHIÊU BOSS!`**, rung màn hình + hiệu ứng vỡ năng lượng!
    - Đòn đánh lượt đó được nhân **`x2 DMG`**.
    - Boss bị **Choáng (`timer += 2`)** → **hủy hoàn toàn** đòn Bão Lửa AoE ở lượt quái kế tiếp!
  - **Nếu giải `> 12s` hoặc gõ sai:** Boss không bị ngắt, vẫn tung chiêu bình thường ở lượt quái.
- **File tác động:** `BattleStageView.jsx`, `components.css` (banner `.boss-interrupt-banner`).

---

### Hạng Mục #6: Ôn Từ Hay Sai (`Spaced Repetition`) & Cho Thú Cưng Ăn (`Pet Treat`)
1. **Học từ thông minh trong Hang (`pickNextWord` trong `BattleStageView.jsx`):**
   - Truyền `snapshot.needReviewVocabIds` vào `pickNextWord`.
   - Với xác suất **35%** mỗi lượt (khi còn từ `NeedReview` chưa xuất hiện trong trận), ưu tiên bốc từ nằm trong danh sách **`NeedReview`** và gắn nhãn nhỏ **`🔁 ÔN LẠI TỪ KHÓ`** ở thanh gợi ý!
   - Nếu người chơi giải đúng từ `NeedReview` → thưởng thêm **`+5G & +5 EXP`** (khuyến khích chinh phục lại từ từng sai!).
2. **Cho Thú Cưng Ăn Trước Khi Vào Hang (`Pet Treat Buff`):**
   - Trong `LoadoutStageModal.jsx` (khu chọn Thú Cưng), thêm nút **`🍖 CHO ĂN 1 QUẢ (HƯNG PHẤN)`** (tiêu thụ 1 quả nông sản tự do trong kho/rương).
   - Khi thú cưng đang ở trạng thái **Hưng Phấn (`petBuffed = true`)** trong trận đấu kế tiếp:
     - Giảm **`-1` lượt hồi chiêu tối đa** cho chiêu chủ động suốt cả trận (vd 3 lượt → 2 lượt!).
     - Khởi đầu trận thú cưng nhảy tung tăng kèm aura vàng **`✨ HƯNG PHẤN`**.
- **File tác động:** `wordFarmApi.js` (thêm `feedActivePet(cropKey)`), `LoadoutStageModal.jsx`, `BattleStageView.jsx`, `App.jsx`.

---

## 4. Lộ Trình Triển Khai Đề Xuất (3 Giai Đoạn)

### 🟢 Giai đoạn 1 — Cốt Lõi Chiến Thuật & Phản Hồi Nhanh *(Ưu tiên làm trước)*
- [ ] **#1 Enemy Intent Telegraph** trong `battleVfxCanvas.js`.
- [ ] **#2 Combo Fever (`+1/+2 DMG`) & Quick Hit (`≤ 8s`)** trong `BattleStageView.jsx`.
- [ ] **#3 Thanh Tuyệt Kỹ 100% cho 10 Role** trong `gameCatalog.js` + `BattleStageView.jsx` + `components.css`.
- **Kiểm chứng:** `npm run build` + test nhanh Màn 1, Màn 10 và Màn 15 bằng Dev Tool (`F9`).

### 🟡 Giai đoạn 2 — Chiều Sâu Khắc Chế & Cao Trào Đánh Boss
- [ ] **#4 Tương Khắc Nguyên Tố (`fire` / `ice` / `shadow` / `poison`)** cho 32 quái + Role + Thú Cưng.
- [ ] **#5 Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE ≤ 12s`)** cho Giun Lửa & Rồng Đá Cổ Đại.
- **Kiểm chứng:** Test trực tiếp Màn 15 (Giun Lửa) và Màn 25 (Rồng Đá) qua Dev Tool dịch chuyển/mở khóa màn.

### 🔵 Giai đoạn 3 — Gắn Kết Học Tập & Chăm Sóc Thú Cưng
- [ ] **#6a Spaced Repetition (`35% NeedReview` + thưởng `+5G/+5 EXP` khi ôn đúng)** trong `BattleStageView.jsx`.
- [ ] **#6b Cho Thú Cưng Ăn (`Pet Treat Buff`)** tại Cổng Hang (`wordFarmApi.js`, `LoadoutStageModal.jsx`, `App.jsx`).
- **Kiểm chứng:** Test tiêu thụ thật 1 quả từ kho (đảm bảo định luật bảo toàn vật phẩm không nhân đôi đồ), kiểm tra giảm hồi chiêu Pet trong trận.

---

## 5. Checklist Kiểm Thử (QA Verification) Sau Khi Code
1. **Độ đọc giao diện (UI/HUD):** Thanh Tuyệt Kỹ 100% & nút Chiêu Thú Cưng không che mất Hero, Quái, hay khung Sách Bách Khoa trên cả màn hình rộng và thu nhỏ (`1280×720` / `960×540`).
2. **Không xung đột phím gõ từ:** Mọi nút mới (Tuyệt Kỹ, Chiêu Thú Cưng) kích hoạt bằng click chuột — tuyệt đối không chiếm phím chữ cái `A–Z` đang dùng để gõ đáp án tiếng Anh.
3. **Chống bấm đúp / Race condition:** Khi đang chạy animation Tuyệt Kỹ hoặc Chiêu Thú Cưng (`busyTurn = true`), khóa toàn bộ nút tấn công & vật phẩm cho tới khi kết thúc; nếu quái chết hết phải gọi `advanceWaveOrWin()` đúng 1 lần.
4. **Cân bằng sát thương:** Kiểm tra công thức với Boss 25 HP (Màn 25) đảm bảo người chơi có chiến thuật thắng kịch tính trong ~6–9 lượt, không bị 1-hit quá dễ cũng không bị kẹt bất khả thi.
5. **Build sạch:** `npm.cmd run build` trong `1_FrontEnd_IN4529` hoàn thành không lỗi / không cảnh báo syntax.

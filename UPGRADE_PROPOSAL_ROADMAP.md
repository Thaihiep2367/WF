# 🚀 ĐỀ XUẤT PHƯƠNG ÁN NÂNG CẤP, TÍNH NĂNG & CƠ CHẾ — WORD FARM PIXEL 2D (`Pixel2DST`)

> **Phiên bản tài liệu:** v1.0  
> **Phạm vi:** Định hướng phát triển tổng thể cho cả 3 học phần (**Front-End IN4529** • **OOP C# IN4211** • **Back-End IN4533**), tận dụng tối đa kho tài nguyên Pixel Art đã có sẵn trong `PackMoi/` và `public/assets/`.

---

## 0. Đánh Giá Hiện Trạng & Kho Tài Nguyên Sẵn Có Chưa Khai Thác

### 0.1. Những nền tảng đã hoàn thiện tốt
- **Nông Trại 2.5D 3 khu vực** (Làng Nông Trại – Khu Rừng – Vách Núi & Cổng Hang) với 11 loại cây trồng, 24 vật phẩm chiến đấu, hệ thống Rương ↔ Túi 8 Ô ↔ Túi Hang bảo toàn vật phẩm.
- **Hệ thống Thời Gian (24h) & Thời Tiết (Nắng / Mây / Mưa / Bão)** nội suy mượt liên tục cả ngoài trời lẫn hiển thị đồng bộ qua 2 ô cửa sổ trong Nhà Chính.
- **Nhà Chính (House Interior)** đã hỗ trợ đặt 26 món nội thất (3 tầng: Sàn / Thảm / Treo tường), lưới preview xanh/đỏ, Y-sorting, phát sáng ban đêm và gỡ đồ bằng công cụ **Búa (`tool:hammer`)**.
- **Đền Cổ Ma Thuật (Gacha)** đã có bản đồ riêng, 4 trụ lửa động từ `Pixel fire asset pack v1.2`, va chạm tường chuẩn và **4 lối đi Bắc / Nam / Đông / Tây** sẵn sàng mở rộng thế giới.
- **Võ Đài 25 Màn + Sách Bách Khoa + Dev Admin Tool (`F9`)** hỗ trợ dịch chuyển nhanh, điều khiển trận đấu, thời gian, thời tiết và nội thất.

### 0.2. Kho tài nguyên "vàng" đang nằm sẵn trong `PackMoi/` (dùng ngay không cần vẽ thêm)
| Gói tài nguyên | Nội dung nổi bật chưa khai thác | Ý tưởng ứng dụng ngay |
| :--- | :--- | :--- |
| `CozyInteriors/06_NPCs_Pets/Pets/` | **Mèo (4 màu), Chó (4 màu), Vẹt (2 màu), Hamster + bánh xe, Cá vàng** (đủ animation đi/chạy/ngủ) | Hệ thống **Thú Cưng đồng hành** trong nhà, ngoài vườn & hỗ trợ chiến đấu |
| `CozyInteriors/06_NPCs_Pets/Indoor_NPCs/` | **10 NPC có animation 4 hướng + Portrait** (`librarian`, `chef`, `baker`, `healer`, `bard`, `tailor`, `butler`, `maid`...) | **NPC Làng**, hệ thống Nhiệm Vụ Ngày, Quán ăn, Thư viện ôn từ |
| `CozyInteriors/01_Interior_Tiles/Floors/` & `02_Walls_Doors/` | **13 bộ Sàn & Tường** (Gỗ sồi, Cẩm thạch, Lâu đài, Rừng tre, Tuyết, Cabin tàu...) | **Đổi sàn & giấy dán tường Nhà Chính**, nâng cấp nhà Lv.1 → Lv.3 |
| `CozyInteriors/03_Furniture/Tabletop/` & `Kitchen/` & `Workshops/` | Đồ đặt mặt bàn (ấm trà, sách, bánh, nến), **Lò nướng bánh, Nồi súp sôi (anim), Đe rèn (`anvil`), Giá dụng cụ** | Lớp đồ **Tabletop**, hệ thống **Nấu Ăn / Chế Tạo** & **Rèn nâng cấp dụng cụ** |
| `FREE Interior Small Fantasy Builder Pack/Sprites/Arcane/` | Vòng triệu hồi, Cổng dịch chuyển 4 màu, Cầu pha lê, Sách phép bay, Bình thuốc | **Đền Cổ Gacha**, Phòng Luyện Kim & Tháp Vô Tận |
| `Pixel fire asset pack v1.2` | 6 màu lửa (`red`, `yellow`, `blue`, `purple`, `green`, `white`) + khói | Phân biệt **độ hiếm Gacha / nguyên tố phép / cấp độ lò rèn** |

---

## 1. Trụ Cột 1 — Nâng Cấp Nhà Chính & Trang Trí Nội Thất v2 (Cozy Housing)

Biến ngôi nhà từ nơi "chỉ để trang trí đẹp" thành **trung tâm sinh hoạt có chiều sâu chiến thuật**, tác động trực tiếp đến nông trại và chiến đấu.

### 1.1. Nội thất có công năng tương tác thực tế (Interactive Furniture)
Khi đứng sát món đồ và bấm `[E]` (khi không cầm Búa hay đồ đặt):
- **🛏️ Giường Ngủ (`bed_*`):** Mở hộp thoại *"Ngủ đến sáng mai (`06:15`)?"* → Lưu tiến trình, chuyển ngày mới kèm **Bảng Tổng Kết Thu Nhập Trong Ngày** (chuẩn Stardew Valley), hồi đầy lượt tưới & kích hoạt mọc cây qua đêm.
- **🚪 Tủ Quần Áo (`wardrobe_oak`):** Mở nhanh giao diện đổi **Chức Vụ (Role)** và sau này là **Skin / Phụ kiện** cho nhân vật ngay trong phòng.
- **📚 Bàn Học & Kệ Sách (`desk_oak`, `bookshelf_tall`):** Mở chế độ **Ôn Tập Từ Vựng Nhanh (Flashcard / Ôn Từ Đỏ)** — trả lời đúng 5 từ nhận buff **"+15% EXP & +5s ghép chữ"** cho trận chiến tiếp theo.
- **🔥 Lò Sưởi, Đèn Đứng & Chân Nến (`fireplace_brick`, `floor_lamp`, `candelabra_gold`):** Bấm `[E]` bật/tắt ánh sáng & ngọn lửa kèm âm thanh tách tách ấm cúng.
- **🧪 Vạc Ma Thuật & Bếp Nấu (`cauldron_magic`, `bakery_oven`, `pot_soup_on_stove`):** Mở giao diện **Nấu Ăn & Luyện Kim (Crafting)** — kết hợp nông sản thu hoạch + nguyên liệu để chế tạo trực tiếp các **Combat Items** (Súp Hồi Sinh, Thuốc Giải Độc, Cà Phê Espresso, Bom Lửa...) với chi phí rẻ hơn mua Shop.

### 1.2. Hệ thống Điểm Tiện Nghi Nhà (House Comfort Score → Buff Thụ Động)
Mỗi món đồ đặt trong nhà cộng điểm theo nhóm (tránh spam 1 món bằng luật *chỉ tính điểm tối đa 2 món giống nhau*):

| Mốc Điểm Tiện Nghi | Danh Hiệu Ngôi Nhà | Buff Thụ Động Vĩnh Viễn |
| :--- | :--- | :--- |
| **15 điểm** | 🏡 Nhà Gỗ Ấm Cúng | **+5 giây** đồng hồ ghép chữ khi vào Hang |
| **35 điểm** | 🛋️ Tư Gia Khang Trang | **+10% Vàng** bán nông sản & thắng trận |
| **60 điểm** | ✨ Biệt Thự Học Giả | Bắt đầu mỗi trận nhận sẵn **+1 Khiên Thánh** |
| **90 điểm** | 👑 Dinh Thự Huyền Thoại | Cây trồng trong vườn lớn nhanh hơn **+20%** & mở khung danh hiệu vàng |

### 1.3. Mở rộng cơ chế Trang Trí (UX & Tùy Biến Sâu)
1. **Xoay hướng nội thất bằng phím `[R]`:** Tận dụng sprite 4 hướng (`_down`, `_up`, `_left`, `_right`) sẵn có trong `CozyInteriors` cho ghế, sofa, ghế bành, kệ tủ.
2. **Lớp đồ đặt trên bàn (`layer: 'tabletop'`):** Cho phép đặt ấm trà, nến, lọ hoa nhỏ, sách phép, đồng hồ mini **lên trên mặt bàn ăn / bàn học / tủ đầu giường**.
3. **Đổi Sàn Nhà & Giấy Dán Tường (`Flooring & Wallpaper`):** Mua tại Shop Nội Thất (từ 13 mẫu sàn sẵn có trong `PackMoi`), bấm áp dụng để thay đổi toàn bộ phong cách căn phòng (Gỗ ấm, Lâu đài đá, Hoàng gia cẩm thạch, Rừng tre...).
4. **Nâng cấp kích thước Nhà Chính (House Tier 1 → 3):**
   - *Cấp 1 (Hiện tại):* Phòng đơn `16×12`.
   - *Cấp 2 (2.500G):* Mở rộng phòng `20×14` + thêm gian Bếp riêng.
   - *Cấp 3 (6.000G):* Mở thêm **Phòng Thư Viện / Luyện Kim** bên cánh phải (có cổng dẫn nhỏ).
5. **Chế độ Kiến Trúc Sư (Build Mode `[T]`):** Khi bật trong nhà, mở thanh chọn nhanh trực tiếp đồ nội thất từ Rương (không phải đổi tay từng món ra hotbar 8 ô), hỗ trợ **Di chuyển nhanh** và **Hoàn tác (`Ctrl+Z`)**.

---

## 2. Trụ Cột 2 — Hệ Thống Thú Cưng (Pets) & NPC Làng

Tận dụng trọn bộ `CozyInteriors/06_NPCs_Pets/` để thế giới sống động như Stardew Valley thực thụ.

### 2.1. Thú Cưng Đồng Hành (Mèo, Chó, Vẹt, Hamster, Cá Vàng)
- **Trong Nhà & Ngoài Vườn:** Thú cưng có AI tự đi dạo, chạy quanh nhân vật, ngồi nghỉ cạnh lò sưởi hoặc ngủ vào ban đêm.
- **Tương tác chăm sóc:** Mỗi ngày có thể **Vuốt ve `[E]`** (+10 Tim) và **Cho ăn nông sản** (+20 Tim), hiển thị trái tim pixel bay lên.
- **Vào Trận Chiến Đấu (1 Pet đồng hành bên cạnh Hero):**

| Loài Thú Cưng | Độ hiếm | Kỹ Năng Hỗ Trợ Trong Chiến Đấu & Nông Trại |
| :--- | :--- | :--- |
| 🐱 **Mèo Cam / Trắng / Đen / Xám** | Thường – Hiếm | **+10% Chí Mạng** và **+15% Vàng rơi** sau mỗi Wave |
| 🐶 **Chó Nâu / Vàng / Đen / Trắng** | Thường – Hiếm | Tự chặn **1 đòn đánh đầu tiên** mỗi trận & **giảm 30% tỷ lệ sâu bệnh** ngoài vườn |
| 🦜 **Vẹt Xanh Lục / Lam** | Siêu Hiếm | Mỗi 2 lượt tự động **hé lộ 1 chữ cái đúng** của từ vựng hiện tại |
| 🐹 **Hamster Vàng / Xám** | Hiếm | Cộng **+8 giây** đồng hồ ghép chữ & tăng tốc hồi chiêu vật phẩm |
| 🐠 **Bể Cá Vàng (Trong Nhà)** | Trang Trí | Cộng **+10 Điểm Tiện Nghi** + tăng tỷ lệ cá hiếm khi câu cá |

### 2.2. NPC Làng & Bảng Nhiệm Vụ Ngày (Daily Quests)
Đưa 4–5 NPC từ `Indoor_NPCs` (đã có đủ portrait 32×32 + walk/idle) vào bản đồ:
- **📖 Thủ Thư (Librarian):** Giao nhiệm vụ ôn từ vựng (*"Thuộc 5 từ mới hôm nay"* → Thưởng Vé Gacha + EXP).
- **👨‍🍳 Đầu Bếp (Chef):** Đặt hàng nông sản (*"Giao 4 Cà Chua + 2 Bí Ngô"* → Thưởng Vàng ×1.8 + Công thức nấu ăn mới).
- **🎵 Nhạc Công (Bard):** Đứng cạnh Đền Cổ/Lửa Trại, cho phép đổi nhạc nền BGM & kể lore từng Boss.
- **🛡️ Thợ Rèn (Blacksmith):** Nhận nâng cấp dụng cụ (Cuốc, Bình Tưới, Xẻng, Búa).

---

## 3. Trụ Cột 3 — Hoàn Thiện Đền Cổ Ma Thuật (Gacha) & Mở Rộng Thế Giới 4 Lối Đi

Hiện tại Đền Cổ Ma Thuật đã có **bệ đá trung tâm `magic_gacha`** và **3 lối đi Tây / Đông / Nam** đã mở thông va chạm — đây là bước đệm hoàn hảo để mở rộng game:

### 3.1. Hệ thống Triệu Hồi Gacha Chuẩn RPG tại `magic_gacha`
- **Tiền tệ quay:** **Vé Ma Thuật** (nhận từ nhiệm vụ ngày, đánh Boss, mốc học từ) hoặc **300G / 1 lượt**, **2.700G / 10 lượt**.
- **Hồ phần thưởng (Banner chia rõ tỉ lệ minh bạch):**
  - ⚪ **Thường (55%):** Hạt giống cao cấp, Vật phẩm chiến đấu Tier B–A, Nội thất cơ bản.
  - 🔵 **Hiếm — SR (32%):** Nội thất động (Đồng hồ quả lắc, Chân nến, Tranh hiếm), Vật phẩm Tier S, Trứng Thú Cưng Thường.
  - 🟡 **Huyền Thoại — SSR (13%):** **Thú Cưng Hiếm (Vẹt / Mèo Ma Thuật)**, **Nội thất Huyền Thoại (Lò Sưởi Đá Cổ, Cổng Ma Thuật, Tượng Rồng Vàng)**, Vật phẩm Tier S+/SS.
- **Cơ chế Bảo Hiểm (Pity System):** Mỗi **10 lượt chắc chắn ít nhất 1 SR**, mỗi **30 lượt chắc chắn 1 SSR** (tránh cảm giác bất công cho người chơi).
- **Hiệu ứng trình diễn:** Khi quay, 4 trụ lửa trong Đền Cổ đồng loạt đổi màu theo độ hiếm (`brazier_fire_blue` → `purple` → `yellow` từ bộ `Pixel fire asset pack v1.2` đã chép sẵn!) kèm hiệu ứng `star-iris` của PixelFX!

### 3.2. Mở 3 Khu Vực Mới Từ 3 Lối Đi Đền Cổ
1. **⬅️ Lối Tây → Bờ Hồ Huyền Bí (Mini-Game Câu Cá Học Từ):**
   - Thả cần câu (cần câu trong Hotbar), khi cá cắn câu hiện thanh timing + **1 câu hỏi từ vựng nhanh 5 giây** để kéo cá lên.
   - Cá câu được dùng để **bán kiếm Vàng**, **nấu món ăn tăng buff trận đấu**, hoặc **cho Mèo ăn tăng Tim**.
2. **➡️ Lối Đông → Xưởng Rèn & Phòng Luyện Kim:**
   - Nâng cấp bộ dụng cụ qua 4 cấp (**Gỗ → Đồng → Bạc → Vàng**):
     - *Cuốc / Bình Tưới Đồng:* Tác động **2 ô** phía trước.
     - *Cuốc / Bình Tưới Bạc:* Tác động **3 ô hàng ngang**.
     - *Cuốc / Bình Tưới Vàng:* Tác động **vùng 2×2** cùng lúc & tăng dung tích Bình Tưới lên `16/16`.
3. **⬇️ Lối Nam → Tháp Vô Tận (Endless Word Tower):**
   - Leo tầng vô hạn với độ khó từ vựng & quái tăng dần mỗi tầng.
   - Lưu kỷ lục tầng cao nhất vào **Bảng Xếp Hạng (Leaderboard)** chạy bằng Redis Sorted Set (`ZSET`) trên Back-End.

---

## 4. Trụ Cột 4 — Nâng Cấp Core Học Từ Vựng (Giá Trị Giáo Dục / EdTech)

Đây là điểm nhấn quan trọng nhất giúp đồ án nổi bật khi chấm điểm trước hội đồng:

### 4.1. Thuật toán Lặp Lại Ngắt Quãng (Spaced Repetition — SRS chuẩn SM-2/Anki)
- Thay vì chỉ lưu 2 trạng thái `Mastered` / `NeedReview`, mỗi từ vựng lưu thêm `{ box: 0..5, nextReviewAt, streak, wrongCount }`:
  - Trả lời đúng liên tiếp → tăng `box` (nhắc lại sau `10 phút → 1 ngày → 3 ngày → 7 ngày → 14 ngày`).
  - Trả lời sai → hạ về `box = 1` và **tự động ưu tiên xuất hiện** trong quiz bắt sâu & các lượt đánh quái tiếp theo.

### 4.2. Đa dạng hình thức câu hỏi trong Chiến Đấu
- **Chế độ Mặc định:** Nhìn nghĩa tiếng Việt + gợi ý → Ghép/gõ từ tiếng Anh.
- **🎧 Chế độ Nghe-Gõ (Listening Challenge):** Xuất hiện ở các màn cao hoặc bật tùy chọn — phát âm chuẩn bằng Web Speech API, người chơi nghe và gõ lại từ để nhận **+25% sát thương thưởng (Listening Bonus)**.
- **⚡ Câu hỏi Điền Chỗ Trống (Cloze Sentence):** Hiển thị câu ví dụ ngắn có chỗ trống (giúp học từ trong ngữ cảnh thay vì học vẹt từng từ đơn).

### 4.3. Quản lý Bộ Từ Vựng Tùy Chỉnh (Custom Vocab Decks)
- Chia kho từ thành nhiều chủ đề chọn được ngay trong Sổ Bách Khoa (`Nông Trại & Thiên Nhiên`, `Giao Tiếp Cơ Bản`, `TOEIC 600`, `Công Nghệ Thông Tin`...).
- Hỗ trợ người chơi / giảng viên **Import bộ từ vựng riêng (CSV/JSON)** để biến game thành công cụ ôn tập cho bất kỳ môn tiếng Anh nào.

### 4.4. Bảng Thống Kê Học Tập (Learning Analytics)
- Thêm 1 tab **"📊 THỐNG KÊ"** trong Sổ Bách Khoa `[B]`: số từ đã thuộc, tỷ lệ chính xác, **Chuỗi Ngày Học Liên Tiếp (Daily Streak 🔥)**, top 10 từ hay sai nhất để bấm ôn nhanh 1 chạm.

---

## 5. Trụ Cột 5 — Chiều Sâu Nông Trại, Mùa Vụ & Chiến Đấu RPG

### 5.1. Chu Kỳ 4 Mùa (Xuân – Hạ – Thu – Đông)
- Mỗi mùa kéo dài **7 ngày trong game**, thay đổi bảng màu ánh sáng & hạt môi trường (hoa anh đào Xuân, đom đóm Hạ, lá phong vàng Thu, tuyết rơi Đông).
- Mỗi mùa có **3 loại cây "Vụ Mùa Vàng"** (+25% tốc độ lớn & +30% giá bán) khuyến khích người chơi luân canh thay vì chỉ trồng mãi 1 loại cây.
- **Chất lượng Nông Sản (Thường / ⭐ Bạc / 🌟 Vàng):** Cây được chăm sóc đủ nước, không sâu bệnh có cơ hội thu hoạch ra Quả Sao Vàng (+1 HP thêm khi mang vào Hang hoặc bán ×1.5G).

### 5.2. Thời Tiết Tác Động Sâu Vào Gameplay
- **☀️ Nắng Đẹp:** +15% tỷ lệ ra nông sản Sao Vàng.
- **⛅ Có Mây:** Gió thổi rơi hạt giống dại/lá thảo mộc có thể nhặt trên bản đồ.
- **🌧️ Mưa Rào:** Tự động tưới ướt toàn bộ ô đất (đã có!) + tăng tỷ lệ câu được cá hiếm.
- **⛈️ Giông Bão:** Thỉnh thoảng sét đánh rơi **Tinh Thể Sét** trên nông trại (nhặt để chế tạo/đổi Vé Gacha); chế tạo **Cột Thu Lôi** đặt ngoài vườn để hứng sét nhận thêm thưởng.

### 5.3. Nâng Cấp Chiến Đấu RPG
- **⚡ Thanh Nộ & Chiêu Cuối (Active Ultimate `[Q]`):** Mỗi lần ghép đúng từ liên tiếp tăng +25% Nộ; đầy 100% có thể tung chiêu đặc trưng từng Role (Ví dụ: *Pháp Sư* gọi Mưa Thiên Thạch AoE; *Hộ Vệ* tạo Khiên Toàn Đội + hồi 2 HP; *Sát Thủ* chém liên hoàn bỏ qua giáp; *Nông Dân* triệu hồi Bão Nông Sản).
- **🏆 Cúp Thành Tựu Trưng Bày Trong Nhà:** Thắng Boss Màn 10, Màn 25, thuộc 100/100 từ vựng, đạt 100 Điểm Tiện Nghi... tặng **Cúp Vàng / Tượng Boss Mini** để đặt trang trí ngay trong Nhà Chính!

---

## 6. Trụ Cột 6 — Hoàn Thiện Kiến Trúc Full-Stack 3 Môn & Chất Lượng Kỹ Thuật

### 6.1. Nâng cấp Back-End PostgreSQL + Redis (`3_BackEnd_IN4533` & `2_OOP_CSharp_IN4211`)
- **Mở rộng Database Schema (`03_upgrade_housing_pets_gacha.sql`):**
  - `user_house_decor (id, user_id, decor_key, col, row, rotation, placed_at)` — lưu trạng thái nội thất lên PostgreSQL thật thay vì chỉ `localStorage`.
  - `user_pets (id, user_id, pet_key, nickname, affection, is_active, last_fed_at)` — lưu thú cưng & độ thân mật.
  - `gacha_rolls (id, user_id, banner_id, reward_type, reward_key, rarity, pity_counter, rolled_at)` — lịch sử quay minh bạch.
  - `user_vocab_srs (user_id, vocab_id, box_level, correct_streak, wrong_count, next_review_at)` — lưu lịch ôn SRS.
  - `daily_quests (id, user_id, quest_date, quest_type, progress, target, claimed)` — nhiệm vụ ngày.
- **Khai thác Redis (`docker-compose.yml` đã có sẵn Redis 7!):**
  - **Leaderboard Tháp Vô Tận & Top Học Giả Từ Vựng** dùng Redis `ZADD` / `ZREVRANGE` (tốc độ O(log N)).
  - **Cache Danh mục tĩnh** (`crops`, `decor`, `vocab`) & **Rate-limit API Gacha** chống spam request.
- **Điểm cộng OOP C# (`IN4211`):**
  - `ISpecialBuffStrategy` (*Strategy Pattern*) tính tổng buff từ Role + Pet + House Comfort + Thời tiết.
  - `IGachaRewardFactory` (*Factory Pattern*) sinh phần thưởng & tính bảo hiểm Pity.
  - `DecorateCommand` (*Command Pattern*) hỗ trợ Undo/Redo đặt & gỡ nội thất.
  - `IDomainEventDispatcher` (*Observer Pattern*) tự cập nhật tiến độ Nhiệm Vụ Ngày & Thành Tựu khi thu hoạch/đánh quái/thuộc từ.

### 6.2. Trải nghiệm Âm thanh & Tối ưu Kỹ thuật (Polish)
- **Hệ thống BGM & Ambient Audio:** Nhạc nền pixel dịu nhẹ đổi mượt theo khu vực (Nông Trại / Trong Nhà / Đền Cổ / Võ Đài) + tiếng mưa rơi rả rích khi trời mưa + thanh chỉnh âm lượng BGM / SFX độc lập.
- **Ổn định môi trường Dev:** Thêm `server: { watch: { ignored: ['**/*.crdownload', '**/*.tmp'] } }` trong `vite.config.js` để tải ảnh thẳng vào `public/assets/` không bao giờ làm sập Vite.
- **Xuất / Nhập File Save (Export/Import JSON):** Cho phép tải bản lưu tiến trình về máy (tiện demo bảo vệ đồ án khi không có internet/DB).
- **Hỗ trợ Màn hình Nhỏ / Touch:** Nút D-pad ảo tùy chọn khi mở trên máy tính bảng/điện thoại.

---

## 7. Lộ Trình Triển Khai Đề Xuất (Roadmap 4 Giai Đoạn)

| Giai Đoạn | Mục Tiêu Chính | Khối Lượng Ước Tính | Giá Trị Mang Lại |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Quick Wins** | 1. **Gacha hoàn chỉnh** tại Đền Cổ (đổi màu 4 trụ lửa + Pity)<br>2. **Nội thất tương tác** (Ngủ giường, Tủ đồ, Bàn học ôn từ, Bật/tắt lò sưởi)<br>3. **Xoay đồ `[R]`** + **Điểm Tiện Nghi Nhà** + fix `vite.config.js` | 1 – 2 buổi | Biến Đền Cổ & Nhà Chính thành tính năng "chơi thật" hoàn chỉnh ngay |
| **Phase 2 — Cozy Life** | 1. **Hệ thống Thú Cưng** (Mèo/Chó/Vẹt đi dạo + buff chiến đấu)<br>2. **Đổi Sàn & Tường Nhà** + lớp đồ đặt trên bàn (`Tabletop`)<br>3. **Nấu Ăn / Luyện Kim** từ nông sản | 2 – 3 buổi | Tạo chiều sâu giống Stardew Valley, tận dụng tối đa `PackMoi` |
| **Phase 3 — EdTech & World** | 1. **SRS Lặp lại ngắt quãng** + **Chế độ Nghe-Gõ** + **Tab Thống kê học tập**<br>2. Mở 3 lối Đền Cổ: **Câu Cá (Tây)**, **Xưởng Rèn Dụng Cụ (Đông)**, **Tháp Vô Tận (Nam)**<br>3. **Chu kỳ 4 Mùa** & **Chiêu cuối `[Q]` theo Role** | 3 – 4 buổi | Đột phá điểm học thuật EdTech + mở rộng vòng lặp Endgame |
| **Phase 4 — Full-Stack & Demo** | 1. Đồng bộ **PostgreSQL + Redis Leaderboard** cho toàn bộ tính năng mới<br>2. **Nhạc nền BGM + âm thanh mưa/lò sưởi**<br>3. **Unit Tests xUnit** cho Strategy/Pity/SRS + Export/Import Save | 2 buổi | Hoàn hảo toàn diện cả 3 môn học để bảo vệ đồ án đạt điểm tối đa |

---

> 💡 **Gợi ý bước tiếp theo ngay bây giờ:** Bạn có thể chọn **1 hạng mục trong Phase 1** (ví dụ: *làm Vòng Quay Gacha tại Đền Cổ* hoặc *thêm Nội Thất Tương Tác + Xoay đồ `[R]` + Điểm Tiện Nghi Nhà*, hoặc *thêm Thú Cưng Mèo/Chó đi dạo trong nhà*) để mình triển khai luôn vào game!

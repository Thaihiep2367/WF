# WORD FARM — BẢN GHI NHỚ THIẾT KẾ & KIẾN TRÚC (`Pixel2DST`)

> **Mục đích:** Tài liệu tổng hợp (Master Index) kết nối toàn bộ thiết kế bản làm lại `Pixel2DST` trước khi code.
> **Bộ tài liệu chi tiết đã tách riêng cho dễ đọc:**
> - 🧑‍🌾 **5 Role & Kỹ Năng Nhân Vật:** `HERO_ROLES_AND_SKILLS.md`
> - 🎒 **5 Nông Sản Máu & 12 Vật Phẩm Balo:** `ITEMS_AND_CROPS.md`
> - 🐉 **12 Chủng Tộc Quái, Biến Thể Màu & 10 Màn Multi-Wave:** `MONSTER_SKILLS_AND_STAGES.md`
> **Trạng thái hiện tại:** 🟡 Gần hoàn tất (chỉ còn chốt Câu 6: Kiến trúc 3 môn).

---

## 0. Tài Nguyên & Nền Tảng Kế Thừa Đã Có Sẵn Trong Workspace
*(Chỉ dùng để tham khảo nhanh — những gì giữ lại hay thay đổi sẽ được chốt ở các mục bên dưới)*

- **Tài liệu đặc tả cũ:**
  - `WORD_FARM_SPEC.md` (Master Spec v12–v14+: 5 Role, Luật Cấm/Quả Tủ, Timer kép 30s/10s, Bestiary quái & Boss Bí Ngô, Bảng tổng kết Xanh/Đỏ, 10 màn đấu).
  - `WORD_FARM_V15_MASTER_MEMORY.json` (Domain Model, Use Cases UC01–UC07, 4 tầng Clean Architecture OOP C#, Design Patterns).
- **Kho Asset Pixel Art có sẵn (tại `ThaiHiep/Part4_VN_New/frontend/public/assets` & `WF/model`):**
  - 5 tướng 8 hướng (`farmer`, `ranger`, `assassin`, `guardian`, `mage`).
  - 5 cây nông sản theo giai đoạn (`carrot`, `tomato`, `potato`, `watermelon`, `pumpkin`) + icon vật phẩm/buff.
  - Quái vật (`monsters`, `monsters_ai`), hiệu ứng (`effects`), tiles (`grass`, `dirt`, `soil_dry`, `soil_wet`), cây cối & props (`scarecrow`, `dungeon_portal`, `chest`, `bench`...).
- **Khung 3 môn đã thử nghiệm ở `ThaiHiep/Part4_VN_New`:**
  - Môn 1 Front-End (`IN4529`): React + Vite.
  - Môn 2 OOP C# (`IN4211`): `WordFarm.Domain`, `WordFarm.Application`, `WordFarm.Tests` (xUnit).
  - Môn 3 Back-End (`IN4533`): ASP.NET Core Web API + PostgreSQL (`01_schema_full.sql`, `02_seed_100_vocab_words.sql`).

---

## 1. Tầm Nhìn, Phong Cách & Góc Nhìn (Đã chốt Bước 1 ✅)
- **Thể loại:** Game Nông Trại kết hợp Chiến Đấu (Farming + Combat RPG), cảm hứng trực tiếp từ **Stardew Valley**.
- **Góc nhìn:** **2D Top-Down 3/4** (nhìn từ trên xuống nghiêng 3/4 — thấy rõ mặt trước nhà cửa, hàng rào, thân cây, nhân vật và lưới ô đất).
- **Quy chuẩn Asset & Đồ họa (QUAN TRỌNG):**
  - **KHÔNG vẽ đồ họa bằng code (no procedural art).** Toàn bộ hình ảnh (tile đất/cỏ/nước, nhà, shop, cổng hang, nhân vật, cây trồng, quái vật, vật phẩm, background sân đấu) đều dùng **file ảnh PNG Pixel Art do người dùng cung cấp** (kế thừa từ kho ảnh sẵn có + ảnh bạn đưa thêm).
  - Code chỉ đóng vai trò **nạp & hiển thị ảnh (Asset Manifest)** gọn gàng theo đúng thư mục chuẩn (`tiles/`, `buildings/`, `characters/`, `crops/`, `monsters/`, `items/`, `backgrounds/`) với `image-rendering: pixelated`.
  - **32×32 px:** Tile bản đồ, nhân vật, quái vật, công trình chính.
  - **16×16 px:** Vật phẩm nhỏ (icon nông sản, hạt giống, đồ balo, UI icon).
- **Không khí & Bảng màu (theo ảnh mẫu Stardew Valley):** Ấm áp, sinh động, có nhà gỗ mái ngói, đường lát đá/gỗ, hàng rào bao luống cây, ao nước có lá sen, cây ăn quả, rương đồ, bù nhìn rơm và thú nuôi/bướm bay.

## 2. Nhân Vật, 5 Role & Luật Cấm / Quả Tủ (Đã chốt hoàn chỉnh ✅)
- **Nhân vật chính:** **Trình** (hiển thị theo Role đang chọn, có sprite pixel 32×32 riêng cho từng Role).
- **Cơ chế ra đòn & Thời gian:**
  - Chọn mục tiêu quái → ghép/gõ từ vựng tiếng Anh để tung chiêu.
  - **Thời gian ghép chữ toàn cục:** **60 giây** (tăng từ 30s lên 60s để người chơi thoải mái suy nghĩ từ vựng, không quá áp lực).
  - **Quy tắc bất biến:** Đổi mục tiêu quái không reset đồng hồ.
- **Giữ nguyên 5 Role, Luật Cấm & Quả Tủ theo `WORD_FARM_SPEC.md`:**
  1. **🧑‍🌾 Nông Dân:** Không cấm quả | +25% Vàng | Bù Nhìn Rơm (2 HP) | Combo ×2 hồi +1 HP.
  2. **🏹 Xạ Thủ:** Cấm Bí Ngô | Tủ: Cà Rốt (+1 HP, tăng Crit) | Bỏ qua Taunt | Mở sẵn chữ đầu.
  3. **🗡️ Sát Thủ:** Cấm Dưa Hấu, max 2 Bí Ngô (-3s Thần Tốc/quả) | Tủ: Cà Chua (+1 HP) | Đòn đầu ×2 DMG, Né đòn, Ám Sát Thần Tốc (10s gốc).
  4. **🛡️ Hộ Vệ:** Cấm Cà Chua | Tủ: Bí Ngô (+1 HP → 6 HP) | Bị Taunt chặn | Combo ×3 nhận Khiên Thánh đỡ 100% đợt đánh.
  5. **🧙 Pháp Sư:** Cấm Khoai Tây | Tủ: Dưa Hấu (+1 HP → 5 HP) | Bỏ qua Taunt | Cầu phép 5 hệ (Hỏa/Băng/Sét/Cỏ/Bọ) | Combo ≥ 2 mở gợi ý nghĩa tiếng Việt.
- **Cân bằng 5 Role (Đã duyệt ✅):**
  - *Sát Thủ:* Giới hạn Ám Sát Thần Tốc tối đa **+1 lượt thưởng/hiệp** (tối đa 2 đòn liên tiếp) & né đòn **30%**.
  - *Xạ Thủ:* Tăng **+15% Crit/Cà Rốt** (max 45% với 3 quả).
  - *Hộ Vệ:* Khi Khiên Thánh (Combo ×3) đỡ đòn thành công → **phản 1 DMG** lại quái vừa đánh.

## 3. Nông Trại & Kinh Tế (Đã chốt phân tích Map ✅)
- **Cảm hứng bản đồ:** Tinh gọn từ **Pelican Town (Stardew Valley mùa xuân)** — cỏ xanh, đường đất vàng, hoa anh đào hồng, dòng sông + thác nước + cầu gỗ, vách đá bậc thang.
- **Quy tắc dựng Map (KHÔNG vẽ bằng code):** Tách vật thể từ ảnh/tileset PNG thành model độc lập → trải lớp nền (Ground) + đặt lớp vật thể (Objects) có va chạm (collision), Y-sorting và vùng tương tác.
- **Danh sách GIỮ LẠI (Core):**
  - **🏠 1 Nhà Chính (nhà gỗ mái nâu/đỏ):** Đổi Role, xem Hồ Sơ & Sổ Bách Khoa Từ Vựng.
  - **🏪 1 Quầy Shop (tiệm gỗ mái cam):** Mua hạt giống (5 loại), mua 6 vật phẩm balo, bán nông sản.
  - **🌾 Khu Vườn Trồng Trọt (ở bãi đất rộng giữa/trái):** Luống trồng 5 loại cây (Cà Rốt 15s, Cà Chua 30s, Khoai Tây 45s, Dưa Hấu 60s, Bí Ngô 90s) + Bù Nhìn Rơm + Rương đồ.
  - **🌊 Sông + Thác nước + Cầu gỗ bên phải:** Cảnh quan + múc nước tưới cây + đường qua cầu sang khu chiến đấu.
  - **🌸 Thiên nhiên:** Cây hoa anh đào hồng, cây xanh, bụi cỏ, đường đất vàng, hàng rào gỗ, vách đá bậc thang, đài phun nước nhỏ.
- **Danh sách BỎ BỚT:** Siêu thị hiện đại (JojaMart), xe tải/caravan/ô tô, 7–8 nhà dân thừa không chức năng, sân chơi trẻ em, khu nghĩa trang.
- **Danh sách THÊM VÀO:** **🕳️ Cổng Hang Chiến Đấu (10 Màn)** đặt ở vách đá phía trên bên phải (qua cầu / gần thác nước).

## 4. Võ Đài Chiến Đấu, Quái Vật & Boss (Đang chốt — đã xong bố cục & tiến trình ✅)
- **Kiểu chiến đấu:** Chuyển sang **màn hình sân khấu theo lượt (Turn-based Stage Battle)** theo phong cách **Pixel Art nhẹ nhàng kiểu Stardew Valley**.
- **Bố cục sân khấu (theo ảnh mẫu tham khảo):**
  - **Bên trái:** Nhân vật của người chơi (và Bù Nhìn / Pet nếu có).
  - **Bên phải:** Đội hình quái vật (hiển thị thanh HP, đồng hồ lượt `⏱️`, tâm ngắm mục tiêu chọn).
  - **Nguyên tắc UI:** Gọn gàng, thoáng mắt, **tuyệt đối không phóng to quá lố** che mất sân đấu.
- **Tiến trình 10 Màn Đấu (Linear Progression):**
  - Tổng cộng **10 màn**, độ khó tăng dần từ nhỏ đến lớn.
  - **Luật mở khóa:** Thắng màn trước mới mở khóa màn sau (Màn 1 mở sẵn, thắng Màn 1 mở Màn 2... đến Màn 10).
  - Bấm vào màn đã mở → hiện ngay chiến trường đánh.
- **Background sân đấu & Cổng Hang (`Model/CaveRef/` — Đã lưu 5 ảnh mẫu ✅):**
  - **Cổng Hang trên bản đồ Nông Trại:** `cave_entrance_ref.jpg` (cổng hang khoét vào vách đá kiểu Stardew Valley).
  - **4 Tông Môi Trường Đánh Theo Độ Khó 10 Màn** (vẽ lại sạch sẽ thành nền sân khấu ngang, không có UI/nhân vật thừa):
    - *Màn 1–3 (Dễ):* Hang Đất Vàng sáng nhẹ (`cave_arena_earth_ref.jpg`).
    - *Màn 4–6 (Trung bình):* Hang Sàn Gỗ & Thùng Rượu (`cave_arena_wood_ref.png`).
    - *Màn 7–8 (Khó):* Hang Mỏ Đường Ray & Hồ Ngầm (`cave_arena_mine_ref.jpg`).
    - *Màn 9–10 (Siêu khó & Boss Rồng Đá):* Hang Sâu Huyền Bí (`cave_arena_dark_ref.png` + ánh nham thạch cho Boss Rồng Đá).
- **Danh sách Quái & Boss (Đã chốt bộ `Pixel2DST/Model/Monster2D` & 10 Màn ✅ — chi tiết đầy đủ tại `MONSTER_SKILLS_AND_STAGES.md`):**
  - **Quy tắc hiển thị:** Hero (`Hero2D/*/east.png`, 32×32) đứng bên trái nhìn phải; Quái (`Monster2D`) đứng bên phải **lật ngang (`scaleX(-1)`)** nhìn trái; chuẩn hóa chiều cao hiển thị + thêm nhún thở nhẹ (idle bobbing) cho ảnh tĩnh 1 frame.
  - **Bộ kỹ năng 12 chủng tộc Quái (`Monster2D`):**
    1. `Slime` (6 màu): Cơ bản, 2–3 HP, `⏱️ 2`, đánh thường 1 DMG.
    2. `Frog` (2 màu): Tốc độ nhanh, 2 HP, `⏱️ 1`, đánh 1 DMG.
    3. `Skeleton Swordsman`: **Khiêu Khích (Taunt)**, 3–4 HP, `⏱️ 2` (cận chiến phải đánh trước; Xạ Thủ/Pháp Sư bỏ qua).
    4. `Cave Spider`: **Trúng Độc**, 2 HP, `⏱️ 2`, gây 1 DMG + độc.
    5. `Explosive Shroom`: **Nấm Nổ (Bomb)**, 2 HP, `⏱️ 3`, hết giờ tự nổ gây 2 DMG.
    6. `Ghost` (3 màu): **Tàng Hình (Stealth)**, 2 HP, lộ diện khi `⏱️ = 1` hoặc dính Sét lan.
    7. `Jellyfish` (2 màu): **Phản Điện (Thorns)**, 3 HP, `⏱️ 2`, cận chiến bị phản 1 DMG (Khiên Thánh chặn được).
    8. `Eye`: **Tầm Xa & Làm Mờ**, 3 HP, `⏱️ 2`, bắn xuyên Bù Nhìn & làm mờ gợi ý 1 lượt.
    9. `Wisp`: **Trị Liệu (Healer)**, 2 HP, `⏱️ 2`, hồi +1 HP cho đồng minh bị thương nặng nhất.
    10. `Flying Skull` (4 màu): **Bay (Flying)**, 3 HP, `⏱️ 2`, né 50% đòn cận chiến trên không (hạ cánh 1 lượt sau khi đánh).
    11. `Shadow Mage`: **Ẩn Chữ Bóng Tối**, 4 HP, `⏱️ 2`, che biến mất ký tự trên 1 ô chữ cái (vẫn giữ khung để tự suy luận) + 1 DMG.
    12. **🐉 Boss Màn 10 — Rồng Đá Cổ Đại (`stone_dragon_boss`):** 25 HP, **Địa Chấn Thiêu Đốt** (2 DMG + cháy); mốc 70% & 35% HP bật **Giáp Nham Thạch** (chặn 2 đòn); dưới 40% HP **Cuồng Nộ** (`⏱️ 1`, cắt giờ ghép từ còn 30s & triệu hồi hộ vệ).
  - **Level Design Nhiều Đợt (Multi-Wave Progression — Đã chốt ✅):**
    - Mỗi màn chia thành nhiều **Đợt (Waves)**, hiển thị gọn góc trên (`Đợt 1/2`, `Đợt 2/3`) — giúp sân đấu luôn thoáng mắt (tối đa 3–4 quái/đợt), không bị chật chội nhồi nhét.
    - **Nhịp độ tăng dần 4 bậc độ khó (10 Màn):**
      - **Màn 1–3 (Dễ):** 2–3 đợt, ít quái mỗi đợt (1–2 quái/đợt — làm quen nhẹ nhàng).
      - **Màn 4–6 (Trung bình):** 3 đợt, 2–3 quái/đợt — bắt đầu phối hợp nhiều cơ chế.
      - **Màn 7–8 (Khó):** 3–4 đợt, 3 quái/đợt — quái tinh nhuệ & bùa chú.
      - **Màn 9 (Siêu khó):** 4 đợt, 3–4 quái/đợt — thử thách cao trào trước Boss.
      - **Màn 10 (Cuối cùng — Nhiều quái, nhiều đợt & BOSS):** 4 đợt (3 đợt tiền vệ đông quái tăng dần + Đợt 4: **🐉 Rồng Đá Cổ Đại** + hộ vệ)!
  - **Popup "Quái Mới Xuất Hiện" (First-Encounter Popup — Đã chốt ✅):**
    - Khi gặp **loại quái mới lần đầu tiên** (`!seenMonsters.includes(id)`), bật 1 khung popup gọn đẹp gồm đúng 3 mục: **(1) Hình ảnh quái**, **(2) Kỹ năng (1 dòng ngắn)**, **(3) Cách khắc chế (1 dòng ngắn)**.
    - Chỉ hiện **1 lần duy nhất** cho mỗi loài quái để người chơi mới hiểu ngay mà không bị ngộp hay phiền.

## 5. Hệ Thống Học Từ Vựng & Kho 12 Vật Phẩm Chiến Đấu (Balo)
- **Kho Từ Vựng & Tổng Kết:**
  - Kho từ vựng nông sản thuần Việt (100–1.000 từ, xáo trộn không lặp, không lộ từ tiếng Anh trong gợi ý).
  - **Bảng Tổng Kết Từ Vựng Xanh/Đỏ** sau mỗi trận (`ĐÃ THUỘC ✅` / `CẦN ÔN LẠI ❌`) đồng bộ vào Sổ Từ Vựng trong Nhà Chính.
- **Kho 12 Vật Phẩm Balo Chiến Đấu (QUY TẮC: 100% Món Ăn & Đồ Uống chế biến từ `TemplateObject`, KHÔNG dùng rau củ quả sống để tránh nhầm với 5 nông sản làm máu ✅):**
  1. `coffee_milkjug.png` — **Bình Sữa Tươi:** Giải sạch mọi trạng thái xấu (*Độc, Cháy, Mờ gợi ý, Ẩn chữ*).
  2. `canned_soup.png` — **Súp Hồi Sinh:** Hồi **+2 HP** cho nông sản bị thương hoặc Bù Nhìn.
  3. `coffee_espresso.png` — **Cà Phê Espresso:** Cộng ngay **+20 giây** cho đồng hồ ghép từ lượt hiện tại.
  4. `Hotdog_mustard.png` — **Xúc Xích Mù Tạt Cay (AoE):** Gây **1 DMG lên toàn bộ quái** trên sân & phá 1 tầng giáp.
  5. `jam_peach.png` — **Mứt Keo Dính:** Trói mục tiêu 2 lượt — **vô hiệu hóa Khiêu Khích** & kéo quái Bay xuống đất.
  6. `popsicle_blue.png` — **Kem Que Băng:** Đóng băng hoãn lượt đánh **+1 `⏱️`** cho toàn bộ quái.
  7. `coffee_greentea.png` — **Trà Xanh Khai Trí:** Tự động điền đúng **1 ký tự tiếp theo** vào ô xếp chữ.
  8. `boba_milktea.png` — **Trà Sữa Tăng Lực:** Hồi **+1 HP** và cộng ngay **+1 Combo**.
  9. `boba_taro.png` — **Trà Khoai Môn Soi Ma:** Bắt toàn bộ `Ghost` **Tàng Hình** hiện hình ngay & gây 1 DMG.
  10. `cheese_gouda.png` — **Phô Mai Giáp Cứng:** Tạo **1 lớp Khiên** chặn 100% sát thương của 1 đòn quái kế tiếp.
  11. `soda_sprite.png` — **Nước Tăng Lực:** Đòn đánh kế tiếp của bạn gây **×2 Sát Thương**.
  12. `Pie_pumpkin.png` — **Bánh Bí Ngô Đại Tiệc (Hiếm):** Hồi **đầy 100% HP** cho 1 quả nông sản bị thương.

## 6. Giao Diện (UI/UX), Âm Thanh & Game Feel (Đã chốt nguyên tắc tối giản ✅)
- **Nguyên tắc UI Tối Giản (Anti-Clutter):**
  - Giao diện nhẹ nhàng kiểu Stardew Valley, **không phóng to quá lố**, **hạn chế tối đa chữ dư thừa** gây rối mắt người chơi mới.
  - Ưu tiên **icon + số ngắn gọn** (`❤️`, `⏱️`, `Đợt 1/2`, huy hiệu nhỏ); thông tin chi tiết chỉ hiện khi cần.
  - **Khung Popup Cuộn Giấy Pixel (`Model/UI/scroll_frame.png`):** Dùng khung cuộn giấy da pixel viền nâu gỗ cho **Popup Quái Mới Xuất Hiện** & **Thẻ Chi Tiết Nhân Vật/Role** — bên trong chỉ đặt **ảnh pixel + tên + 1 dòng kỹ năng + 1 dòng khắc chế**, đơn giản, nhẹ nhàng, không nhồi chữ.
  - **Menu Cuốn Sách Mở (`TemplateObject/UI_BookMenu/book_menu_layout.png` — Ảnh 3):** Dùng làm giao diện **Sổ Bách Khoa Từ Vựng / Cẩm Nang / Menu Chính** (có 4 tab trên + 5 bookmark bên phải phân khu Chiến đấu, Từ vựng, Balo, Cài đặt, Lưu game).
  - **Hệ thống UI đồng bộ đã tách sạch nền trong `TemplateObject/`:** `UI_Buttons` (normal/pressed), `UI_Cursors`, `UI_Ribbons`, `UI_InventoryPanel`, `UI_CuteFantasy`, `UI_SkillIcons` (15 hệ kỹ năng), `RPG_Items_Tools`.

## 7. Kiến Trúc Kỹ Thuật 3 Môn Học (Front-End • OOP C# • Back-End)
- *(Chưa ghi nhận)*

## 8. Nhật Ký Thảo Luận & Đóng Góp Ý Kiến
- **Khởi tạo (2026-12-07):** Tạo bản ghi nhớ gốc tại `Pixel2DST/GAME_DESIGN_MEMORY.md`. Sẵn sàng đi từng bước.
- **Bước 1 (2026-12-07):** Chốt phong cách **2D Top-Down 3/4 kiểu Stardew Valley**, quy chuẩn **32×32** (tile/nhân vật/quái) & **16×16** (vật phẩm nhỏ).
- **Câu 1 (2026-12-07):** Chốt **Turn-based Stage Battle** (nhân vật trái — quái phải, UI gọn nhẹ không phóng to), **10 màn mở khóa tuần tự** (thắng màn trước mở màn sau), background pixel nhẹ nhàng dễ thay.
- **Câu 2 (2026-12-07):** Chốt giữ **5 Role, Luật Cấm/Quả Tủ & kỹ năng cũ**, nâng thời gian ghép từ lên **60 giây**, và **duyệt 3 tinh chỉnh cân bằng** (Sát Thủ, Xạ Thủ, Hộ Vệ).
- **Ghi chú đồ họa (2026-12-07):** Chốt nguyên tắc **KHÔNG vẽ đồ họa bằng code** — toàn bộ tile/nhà/nhân vật/quái/background dùng ảnh PNG pixel do bạn cung cấp qua thư mục chuẩn.
- **Câu 3 (2026-12-07):** Đã chốt phân tích **Map Nông Trại (tinh gọn từ Pelican Town)** — Giữ Nhà Chính, 1 Shop, Khu Vườn trung tâm, Sông/Thác/Cầu & thiên nhiên; Bỏ JojaMart/xe/nhà thừa/nghĩa trang/sân chơi; Thêm Cổng Hang 10 Màn ở vách đá trên-phải.
- **Câu 4 (2026-12-07):** Chốt toàn bộ bộ **`Pixel2DST/Model/Monster2D`** (12 chủng tộc quái + **🐉 Rồng Đá Cổ Đại** thay Boss Bí Ngô ở Màn 10), bổ sung **Level Design nhiều đợt (Multi-Wave)** tăng dần từ 2 → 4 đợt, nguyên tắc **UI tối giản ít chữ**, và **Popup Quái Mới (Hình + Kỹ năng + Cách khắc chế)** chỉ hiện lần đầu gặp. Đang chờ chốt Câu 5 & Câu 6.

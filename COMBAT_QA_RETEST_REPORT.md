# Báo Cáo Kiểm Thử Lại & Hoàn Thiện (Retest QA) — Word Farm Pixel 2D (Combat)

- **Ngày kiểm thử & hoàn thiện:** 09/12/2026
- **Dự án kiểm thử:** `D:\Bài Tập Lớn FullStack\Part5_Trình\Demo-WordFarm\1_FrontEnd_IN4529`
- **Tài liệu đối chiếu:** `COMBAT_QA_AND_IMPROVEMENT_PLAN.md`
- **Tài khoản Dev Admin:** `thaihiep` / `hiep123` (`Lv.21 → 120`, `99,999G → 100,059G`, `Màn 10/10`, `10/10 Roles`, `28/28 Quái`)
- **Môi trường:** Frontend Vite `http://localhost:5175/` (`1280×800`) · Build production `npm.cmd run build` (`✓ built in 3.63s`, `105 modules`, 0 lỗi)

---

## 1. Tóm Tắt Kết Quả Tổng Quan (Trước & Sau Khi Fix)

| Hạng mục | Tổng số | Lần Retest 1 (Trước fix) | Sau khi fix toàn bộ |
| :--- | :---: | :---: | :---: |
| **Lỗi chức năng (`BUG-01` → `BUG-07`)** | 7 | 4 PASS · 1 FAIL · 2 Rủi ro tiềm ẩn | **7/7 ĐÃ XỬ LÝ (PASS)** |
| **Lỗi hiển thị (`UI-1` → `UI-5`)** | 5 | 2 PASS · 3 FAIL | **5/5 ĐÃ XỬ LÝ (PASS)** |
| **Lỗi Console mới phát hiện (`NEW-BUG-08`)** | 1 | 1 FAIL (`PixelFxSprite.jsx:57`) | **1/1 ĐÃ FIX (0 Console Error)** |
| **Tính năng mới (10 Roles, 28 Quái, `pixelfx`, Dev Pop-out)** | 6 | 6 PASS | **6/6 PASS** |
| **Network Requests (HTTP `>= 400`)** | 50 req | 50/50 PASS | **50/50 PASS (0 lỗi HTTP)** |

---

## 2. Kết Quả Kiểm Thử & Khắc Phục Lỗi Chức Năng (`BUG-01` → `NEW-BUG-08`)

| Mã | Mức độ | Trạng thái | Kiểm thử thực tế & Giải pháp đã áp dụng |
| :---: | :---: | :---: | :--- |
| **`BUG-01`** | P0 | **PASS & ĐÃ FIX (Backend Sync)** | Trên Local Mirror (`thaihiep`), đổi Role (`Xạ Thủ`), lắp 3 quả HP (`9 HP`) và bấm `VÀO MÀN 1 CHIẾN ĐẤU!` vào thẳng `STAGE 1 - WAVE 1/2` bình thường. <br>**Đã bổ sung fix phòng ngừa (`wordFarmApi.js`):** Thêm `syncRemoteUserToLocal(snap)` khi `login`, `register`, `restoreSession` qua Backend API `5055` thành công → thao tác kho vật lý không bao giờ văng `"Chưa đăng nhập."`. |
| **`BUG-02`** | P0 | **PASS** | Click chuột trực tiếp vào cả 3 nút HUD Nông trại (`SHOP`, `HANG [I]`, `SÁCH [B]`) đều mở đúng modal tương ứng, đóng `ESC` mượt, không bị click xuyên xuống canvas. |
| **`BUG-03`** | P1 | **PASS** | Bảng `🛠️ DEV [F9]` hoạt động đầy đủ: đổi trực tiếp 10 Role, nút `🔓 Mở 10 Màn & 10 Role` mở đủ 10 màn, 10 role và 28 quái. |
| **`BUG-04`** | P1 | **PASS** | Sau khi kích hoạt Chiến Thắng Màn 1 (`🏆 Thắng Ngay`), đồng hồ đếm ngược dừng hoàn toàn và đóng băng ở `48s / 60s` phía sau màn hình `CHIẾN THẮNG`. |
| **`BUG-05`** | P1 | **PASS & ĐÃ FIX** | Bảng `📖 TỔNG KẾT TỪ VỰNG` không còn trùng lặp từ ngay cả trong trận dài: đã cập nhật `recordWord()` trong `BattleStageView.jsx` khử trùng lặp theo `vocabId` (cập nhật trạng thái mới nhất thay vì nối trùng). |
| **`BUG-06`** | P2 | **PASS** | Mục `✓ QUẢ CÒN NGUYÊN (GIỮ LẠI)` hiển thị dạng chip pixel kèm icon thật (`Dưa Hấu`, `Khoai Tây`, `Cà Rốt`), hết hoàn toàn lỗi chuỗi `", ,"`. |
| **`BUG-07`** | P2 | **FAIL → ĐÃ FIX** | Đã sửa `LoadoutStageModal.jsx`: khóa (`disabled`) nút `VÀO MÀN` khi chưa lắp đủ 3 quả máu (`TỔNG MÁU: 0 HP`), đổi nhãn nhắc rõ ràng và bổ sung nút **`⚡ LẮP NHANH`** tự chọn 3 quả mạnh nhất hợp lệ trong kho. |
| **`NEW-BUG-08`** | P1 | **FAIL → ĐÃ FIX** | Lỗi console `Uncaught TypeError: Cannot read properties of undefined (reading 'frame')` tại `PixelFxSprite.jsx:57` (do frame đầu `rAF` có `now < startMs` làm chỉ số âm). <br>**Đã sửa (`PixelFxSprite.jsx`):** Dùng `Math.max(0, (now - startMs) / 1000)` và kiểm tra `frames[idx]?.frame` trước khi vẽ. |

---

## 3. Kết Quả Kiểm Thử & Khắc Phục Giao Diện (`UI-1` → `UI-5`)

| Mã | Trạng thái | Kiểm thử thực tế & Giải pháp đã áp dụng |
| :---: | :---: | :--- |
| **`UI-1`** | **FAIL → ĐÃ FIX** | Nới rộng dải ruy-băng trên cùng (`minWidth: 23rem`, `padding: 0.48rem 3.9rem` trong `BattleStageView.jsx`) để chữ `STAGE 10 - WAVE 4/4` nằm thoáng giữa `ribbon_wide.png`, không chạm nếp gấp dọc. |
| **`UI-2`** | **FAIL → ĐÃ FIX** | Thay ô chữ nhật màu be `BN:2` bằng hàm **`drawPixelScarecrow`** trong `battleVfxCanvas.js`: vẽ **Bù Nhìn Rơm Pixel 16-bit** hoàn chỉnh (nón rơm chóp nhọn, đầu bao tải bố, áo kẻ nông dân, cọc gỗ & chùm rơm vàng đung đưa nhẹ kèm nhãn `BN:X`). |
| **`UI-3`** | **PASS** | Toàn bộ 28/28 quái trong `SÁCH [B] → QUÁI VẬT` (cả lưới 3×3 lẫn chân dung chi tiết) và popup `QUÁI MỚI XUẤT HIỆN!` đều hiển thị animation 1 frame sắc nét qua `<PixelFxSprite />`, không còn hiện cả tấm spritesheet. |
| **`UI-4`** | **FAIL → ĐÃ FIX** | Đã Việt hóa toàn bộ tiêu đề `COMBAT BAG (Keys 1–6)` → **`TÚI ĐỒ CHIẾN ĐẤU (Phím 1–6)`** và bổ sung đầy đủ mô tả tiếng Việt `descVi` cho cả 24 vật phẩm chiến đấu trong `gameCatalog.js`, `BattleStageView.jsx` và `ShopPixelModal.jsx`. |
| **`UI-5`** | **PASS** | Ở `1280×800`, nút `🛠️ DEV [F9]` (`y=51.66`) nằm gọn phía trên nút `◀ ESC` (`y=102.64`) của `SÁCH [B]`, không còn đè nhau. |

---

## 4. Kiểm Thử Các Tính Năng Mới Bổ Sung

| Tính năng | Trạng thái | Ghi chú kiểm thử |
| :--- | :---: | :--- |
| **Tài khoản Dev `thaihiep` / `hiep123`** | **PASS** | Đăng nhập, hiển thị HUD, giữ quyền mở `[F9]`, tự migrate từ `testfull`, lưu thưởng sau trận chuẩn xác. |
| **10 Chức vụ (Roles)** | **PASS** | Đủ 10/10 model 8 hướng (`Farmer`, `Ranger`, `Assassin`, `Paladin`, `Mage` + 5 role mới: `Trapper`, `Alchemist`, `Cleric`, `Blacksmith`, `Bard`) với kỹ năng, VFX riêng và phân trang gọn trong Shop/Codex/Loadout. |
| **28 Quái vật (gồm 5 quái động `pixelfx` mới)** | **PASS** | Đủ `28/28` trong `SÁCH [B]` (Trang `3/4` có `Dơi Sóng Âm`, `Rắn Hang Độc`, `Bướm Ảo Giác`, `Quạ Lửa Hang`, `Rương Giả Tham Lam`), cơ chế xáo chữ & thưởng `+40G` hoạt động đúng. |
| **Hiệu ứng chuyển Wave & Chiến Thắng `pixelfx`** | **PASS** | Chuyển đợt dùng `slash-wipe` / `star-iris` + `spawn-portal` + banner pixel; Chiến thắng dùng `confetti` + `chest-open` + `coin-spin` + modal Pixel RPG (`power-star`, `xp-orb`, `heart-lost`). |
| **Đồng bộ giao diện Pixel RPG cho toàn bộ Modal** | **PASS** | Nâng cấp đồng nhất cho `ShopPixelModal`, `LoadoutStageModal`, `ChestStorageModal`, `AuthPixelModal`, `PestQuiz` và bảng `Victory / Defeat`. |
| **Dev Admin dạng Popup kéo-thả & Pop-out (`🪟 Tách`)** | **PASS** | Không còn che dọc màn hình game; hỗ trợ kéo thả, thu gọn (`—`), và tách thành cửa sổ trình duyệt riêng đồng bộ real-time qua `createPortal`. |
| **Màn 10 Final Boss & `RÚT LUI [ESC]`** | **PASS** | Màn 10 Wave 4/4 (`Rồng Đá Cổ Đại 25/25 HP` + đồng minh) hiển thị đúng; bấm `RÚT LUI [ESC]` bật đúng hộp thoại `CẢNH BÁO RÚT LUI!` và thoát về Nông trại an toàn. |

---

## 5. Tổng Hợp Các File Mã Nguồn Đã Cập Nhật Trong Đợt Fix

- `src/components/PixelFxSprite.jsx` — Chặn `elapsedSec < 0` & null-guard `frames[idx]?.frame` (`NEW-BUG-08`).
- `src/services/wordFarmApi.js` — Đồng bộ `syncRemoteUserToLocal(snap)` khi dùng Backend `5055` (`BUG-01`), tài khoản `thaihiep` / `hiep123`, thưởng vàng Mimic & Bard.
- `src/components/LoadoutStageModal.jsx` — Khóa nút `VÀO MÀN` khi `0 HP` & thêm nút `⚡ LẮP NHANH` (`BUG-07`), bố cục 10 Roles.
- `src/components/BattleStageView.jsx` — Khử trùng lặp từ vựng (`BUG-05`), nới ribbon `STAGE X - WAVE Y/Z` (`UI-1`), Việt hóa `TÚI ĐỒ CHIẾN ĐẤU` (`UI-4`), hiệu ứng `pixelfx` chuyển đợt & Chiến thắng.
- `src/game/battleVfxCanvas.js` — Vẽ sprite **Bù Nhìn Rơm Pixel 16-bit** (`UI-2`), hỗ trợ render `fullscreen` cho `pixelfx` và banner chuyển đợt.
- `src/data/gameCatalog.js` — Thêm `descVi` tiếng Việt cho 24 vật phẩm (`UI-4`), 5 Role mới & 5 Quái `pixelfx` mới.
- `src/components/ShopPixelModal.jsx`, `src/components/BookCodexModal.jsx`, `src/components/ChestStorageModal.jsx`, `src/components/AuthPixelModal.jsx`, `src/components/DevAdminPanel.jsx`, `src/App.jsx`, `src/styles/components.css` — Hoàn thiện UI Pixel RPG, animation 1 frame trong Codex (`UI-3`) và Dev Tool pop-out.

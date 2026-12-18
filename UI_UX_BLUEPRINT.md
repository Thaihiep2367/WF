# BỘ NHỚ THIẾT KẾ GIAO DIỆN (UI/UX BLUEPRINT & KEYBINDS) — `Pixel2DST`

> **Triết lý UI:** Nhẹ nhàng kiểu **Stardew Valley**, **gọn gàng không phóng to quá lố**, **tối thiểu chữ dư thừa**, và **100% thao tác chính đều bấm được bằng bàn phím** (vẫn hỗ trợ click chuột).
> **Ảnh phác họa trực quan (dùng đúng nút & sprite thật):**
> - 🌾 Nông Trại: `Model/UI/mockup_farm_ui.png`
> - ⚔️ Chiến Đấu: `Model/UI/mockup_battle_ui.png`

---

## 1. MÀN HÌNH NÔNG TRẠI (FARM HUD & CAMERA ZOOM 2.5D)
- **Camera & Chiều Sâu kiểu Stardew Valley (QUAN TRỌNG ✅):**
  - **Zoom cận cảnh 3x–4x bám theo nhân vật** (giống ảnh mẫu Stardew Valley: nhà to rõ ấm cúng, nhân vật vừa tầm mắt, KHÔNG zoom xa như bản đồ vệ tinh).
  - **Chống cảm giác "dán 2D nhựa":** Mọi nhân vật, quái, cây, nhà đều có **bóng đổ mềm dưới chân** + **Y-sorting theo chiều sâu** (đi sau tán cây/mái nhà bị che tự nhiên) + **ô vuông nhắm trước mặt** khi cuốc/gieo/tưới.
- **Góc Trên - Trái (Compact Player Pill — Tông gỗ sáng/kem ấm):**
  - Avatar Hero (32×32) + Tên Role + **Vàng (`💰 320G`)** + **Tiến độ Từ Vựng (`📖 12/100`)**.
- **Góc Trên - Phải (3 Nút Gọn từ `UI_Buttons/`):**
  - `[B]` Mở **Sổ Cuốn Sách (`book_menu_layout.png`)** (Từ vựng, 5 Role, Bộ Quái, Lưu game).
  - `[I]` Mở **Balo (`inventory_panel_01.png`)** xem nông sản & vật phẩm.
  - `[M]` Bật/Tắt Âm thanh.
- **Giữa Màn Hình:** Bản đồ Nông Trại 2D Top-Down 3/4 (đi lại mượt, có biển gợi ý `[E]` nhỏ trên đầu khi lại gần Nhà / Shop / Cổng Hang).
- **Cạnh Dưới - Giữa (Stardew Hotbar — 7 Ô):**
  - `1` Cuốc đất | `2` Bình tưới | `3` Hạt Cà Rốt | `4` Hạt Cà Chua | `5` Hạt Khoai Tây | `6` Hạt Dưa Hấu | `7` Hạt Bí Ngô.

---

## 2. MÀN HÌNH SÂN KHẤU CHIẾN ĐẤU (BATTLE STAGE UI — KHUNG SÁNG NỔI BẬT TRÊN NỀN HANG TỐI)
- **Tông màu khung UI:** Vì nền hang tối nên **Top Bar & Bottom Deck dùng tông gỗ sáng / giấy da kem ấm (`#f3d5a5` / `#d99b52`)** + **nút sáng màu (`UI_Buttons` vàng/xanh lá/xanh dương)** để toàn màn hình sáng sủa, tương phản rõ, không bị tối om.
- **Chữ cái & Số:** Dùng **100% số pixel (`Model/UI/Numbers/`)** và **font/chữ cái pixel đậm** cho ô điền từ.
Chia làm **3 dải ngang cực kỳ thoáng mắt** (không chồng chéo):

### A. Dải Trên Cùng (Top Bar — Gọn nhẹ)
- **Trái:** **Thanh Trái Cây Máu (3 Quả HP)** nằm trên cùng — bị đánh bao nhiêu thì trái cây mất dần máu trực quan! + Ruy-băng `STAGE X • WAVE Y/Z`.
- **Phải:** Nút `[?]` xem nhanh Role & nút `[Esc]` Tạm dừng / Rút lui.

### B. Dải Giữa — Sân Khấu Chiến Đấu (Arena Stage — Tỉ lệ nhỏ gọn, không quá to)
- **Nền:** Môi trường hang có độ sâu nghiêng nhẹ tự nhiên, **nhân vật & quái thu nhỏ cân đối với môi trường** (không bị to nhựa).
- **Tâm ngắm chọn quái:** 100% **sprite pixel** từ `Effect/Pixel UI pack 3/` (tuyệt đối không vẽ vòng tròn vector mịn).
- **Bên dưới chân Nhân Vật & Quái:** CHỈ hiển thị **thanh icon Hiệu Ứng (Buff / Debuff)** để người chơi biết ngay mọi đối tượng đang có trạng thái gì.

### C. Dải Dưới Cùng — Ô Điền Chữ, Thời Gian & Nút Túi Đồ
- **Thanh Thời Gian 60s (kèm số Pixel `Model/UI/Numbers/0..9.png`):** Đặt **ngay phía trên ô điền chữ** để người chơi dễ nhìn còn bao nhiêu giây.
- **Ô Điền Từ + Gợi Ý:**
  - 1 dòng câu gợi ý ngắn + **nút `[Gợi ý Tiếng Việt]`** (bấm vào khi không hiểu câu gợi ý).
  - Hàng ô chữ cái (gõ thẳng `A–Z`, `Backspace`, `Enter`) + nút **`[ATTACK ↵]`**.
- **Nút Túi Đồ Gọn (`[I]` / Click):** Chỉ hiện **1 icon Túi** để tiết kiệm diện tích; bấm vào mới bung popup **6 vật phẩm đang mang** — **rê chuột (hover)** hiện kỹ năng, **click** (hoặc phím `1`–`6`) là dùng!

---

## 3. BẢNG PHÍM TẮT BÀN PHÍM (KEYBOARD-FIRST)

| Màn hình | Phím | Chức năng |
| :--- | :--- | :--- |
| **Nông Trại** | `W A S D` / `↑ ↓ ← →` | Di chuyển nhân vật 8 hướng |
| **Nông Trại** | `1` – `7` | Chọn nhanh dụng cụ / hạt giống trên Hotbar |
| **Nông Trại** | `Space` / `E` / Click | Cuốc đất, gieo hạt, tưới nước, thu hoạch, mở Nhà / Shop / Cổng Hang |
| **Nông Trại** | `B` / `I` | Mở Sổ Cuốn Sách (`B`) / Mở Balo (`I`) |
| **Chiến Đấu** | `A` – `Z` | Gõ thẳng chữ cái vào ô ghép từ |
| **Chiến Đấu** | `Backspace` | Xóa ký tự vừa gõ |
| **Chiến Đấu** | `Enter` | Xác nhận từ & Tung đòn đánh! |
| **Chiến Đấu** | `Tab` / `←` `→` | Chuyển nhanh mục tiêu quái vật (không reset đồng hồ) |
| **Chiến Đấu** | `1` – `6` *(hoặc `F1`–`F6`)* | Dùng nhanh vật phẩm ở ô 1–6 trong Balo chiến đấu |
| **Chung** | `Esc` | Đóng Popup / Mở menu Tạm dừng |

---

## 4. MAPPING ICON HIỆU ỨNG (`Effect/[VerArc Stash] Basic_Skills_and_Buffs/`)
- **Phe Ta (Buffs):** `attack_boost.png` (×2/×3 Dame), `defense_boost.png` (Khiên Thánh / Mai Rùa), `critical_boost.png` (Chí Mạng), `regeneration.png` (Hồi máu), `swiftness.png` (Thần Tốc 10s).
- **Phe Ta (Debuffs):** `bleeding.png` (Trúng Độc / Cháy), `blinded.png` (Mờ gợi ý), `confused.png` (Ẩn chữ bóng tối).
- **Phe Địch:** `defense_boost.png` (Giáp Đá / Khiêu Khích), `ghost_form` (Tàng Hình), `bleeding.png` (Trúng Độc / Thiêu Đốt), `attack_down` (Đóng Băng / Bị Trói).

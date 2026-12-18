# BẢNG KỸ NĂNG QUÁI VẬT & LEVEL DESIGN 10 MÀN ĐẤU (`Pixel2DST`)

> **Nguồn Model:** `Pixel2DST/Model/Monster2D/` (12 chủng tộc quái + biến thể màu + Boss Rồng Đá Cổ Đại).
> **Nguyên tắc hiển thị:** Hero đứng **trái** dùng góc nghiêng 3/4 **`south-east.png`** (nhìn sang phải, thấy rõ cả mặt lẫn vũ khí); Quái đứng **phải** lật ngang (`scaleX(-1)`) nhìn trái.
> **Nguyên tắc Popup Cuộn Giấy (`Model/UI/scroll_frame.png`):** Mỗi loài quái chỉ hiện Popup **1 lần duy nhất** ở lần đầu tiên người chơi chạm trán — nội dung cực ngắn (chỉ gồm **Hình ảnh + 1 dòng Kỹ năng + 1 dòng Khắc chế**) để không làm rối người chơi mới.

---

## PHẦN 1: BẢNG KỸ NĂNG 12 CHỦNG TỘC QUÁI (`Monster2D`)

| STT | Quái Vật | Thư mục Model | HP | ⏱️ | DMG | Nội dung Popup Cuộn Giấy (Ngắn gọn cho người chơi mới) |
| :-: | :--- | :--- | :-: | :-: | :-: | :--- |
| 1 | **Slime Hang** *(6 màu)* | `Slime/` | 2–3 | 2 | 1 | **Kỹ năng:** Quái cơ bản, nhảy tới húc gây 1 sát thương.<br>**Khắc chế:** Đánh bình thường bằng mọi chức vụ. |
| 2 | **Ếch Đầm Lầy** *(2 màu)* | `Frog/` | 2 | **1** | 1 | **Kỹ năng:** Cực nhanh — đánh liên tục mỗi lượt (⏱️ 1).<br>**Khắc chế:** Ưu tiên hạ trước hoặc dùng **Sát Thủ** / **Đồng Hồ Cát**. |
| 3 | **Xương Kiếm Sĩ** | `skeleton_swordsman/` | 3–4 | 2 | 1 | **Kỹ năng:** **Khiêu Khích (Taunt)** — buộc cận chiến đánh nó trước.<br>**Khắc chế:** Dùng **Xạ Thủ / Pháp Sư** bắn xuyên, hoặc ném **Nhựa Cây**. |
| 4 | **Nhện Hang Độc** | `cave_spider/` | 2 | 2 | 1 | **Kỹ năng:** Cắn gây **Trúng Độc** (mất thêm 1 HP cuối lượt sau).<br>**Khắc chế:** Uống **Sữa Giải Độc** hoặc hạ nhanh trước khi hết ⏱️. |
| 5 | **Nấm Cảm Tử** | `explosive_shroom/` | 2 | 3 | **2** | **Kỹ năng:** Hết 3 lượt sẽ **tự nổ** gây **2 sát thương** diện rộng.<br>**Khắc chế:** Dồn sát thương hạ sớm trước khi đồng hồ về 0. |
| 6 | **Bóng Ma Hang** *(3 màu)* | `Ghost/` | 2 | 2 | 1 | **Kỹ năng:** **Tàng Hình** — không thể chọn đánh khi còn ⏱️ > 1.<br>**Khắc chế:** Chờ lúc hiện hình (⏱️ 1) hoặc dùng **Sét lan Pháp Sư / Bom**. |
| 7 | **Sứa Điện** *(2 màu)* | `Jellyfish/` | 3 | 2 | 1 | **Kỹ năng:** **Phản Sốc Điện** — đòn cận chiến bị giật phản -1 HP.<br>**Khắc chế:** Dùng **Xạ Thủ / Pháp Sư** đánh xa, hoặc bật **Khiên Thánh Hộ Vệ**. |
| 8 | **Mắt Quỷ** | `Eye/` | 3 | 2 | 1 | **Kỹ năng:** Bắn tia tầm xa xuyên Bù Nhìn & **làm mờ gợi ý** 1 lượt.<br>**Khắc chế:** Uống **Sữa Giải Độc** hoặc dùng **Pháp Sư** mở lại gợi ý. |
| 9 | **Đom Đóm Hồi Sinh** | `Wisp/` | 2 | 2 | 0 | **Kỹ năng:** Không đánh — **hồi +1 HP** cho quái đồng minh yếu nhất.<br>**Khắc chế:** Bắn tỉa hạ đầu tiên để quái khác không được hồi máu. |
| 10 | **Đầu Lâu Bay** *(4 màu)* | `Skull/` | 3 | 2 | 1 | **Kỹ năng:** Bay trên không **né 50% đòn cận chiến** (hạ xuống 1 lượt sau khi đánh).<br>**Khắc chế:** **Xạ Thủ & Pháp Sư** bắn trúng 100%, hoặc chờ nó hạ cánh. |
| 11 | **Pháp Sư Bóng Tối** | `shadow_mage/` | 4 | 2 | 1 | **Kỹ năng:** **Ẩn chữ bóng tối** — che mất ký tự trên 1 ô chữ cái (vẫn giữ khung để tự đoán) + 1 DMG.<br>**Khắc chế:** Dựa vào ngữ cảnh ghép từ, hoặc dùng **Cuộn Giấy** / **Sữa Giải Độc**. |
| 12 | **🐉 Rồng Đá Cổ Đại (BOSS)** | `stone_dragon_boss/` | **25** | 2→1 | **2** | **Kỹ năng:** **Địa Chấn Thiêu Đốt** (2 DMG + cháy). Mốc 70% & 35% HP bật **Giáp Nham Thạch** (chặn 2 đòn). Dưới 40% HP **Cuồng Nộ** (⏱️ 1, cắt giờ còn 30s & gọi hộ vệ).<br>**Khắc chế:** Mang **Bí Ngô/Dưa Hấu** + **Sữa & Bom**, phá giáp nhanh rồi dồn Combo! |

### Hệ Thống Biến Thể Màu (Mỗi màu đều có kỹ năng riêng — từ yếu ở màn đầu đến mạnh ở màn sau ✅):
> **Quy tắc trực quan theo màu:** Nhìn màu sắc của quái là đoán được ngay hiệu ứng!
- **Slime (6 màu):**
  - `slime` (Thường — Màn 1): **Nhảy Húc** (2 HP, 1 DMG cơ bản).
  - `slime-glacial-blue` (Băng — Màn 4): **Nhầy Băng** (3 HP, 1 DMG + cắt 5s lượt kế).
  - `slime-golden-hour` (Vàng — Màn 5–6): **Giáp Vàng** (3 HP, chặn 1 đòn đầu; hạ được thưởng **+50% Vàng**).
  - `slime-toxic-green` (Độc — Màn 7): **Nhầy Độc** (3 HP, 1 DMG + trúng độc -1 HP lượt sau).
  - `slime-neon-pink` (Hồng — Màn 8): **Hút Máu** (3 HP, đánh trúng tự hồi +1 HP).
  - `slime-arcane-violet` (Tím — Màn 9): **Ma Thuật** (4 HP, che ẩn 1 ký tự trên ô chữ trong 1 lượt).
- **Frog (2 màu):**
  - `frog` (Thường — Màn 1–3): **Lưỡi Nhanh** (2 HP, `⏱️ 1`, 1 DMG).
  - `frog-glacial-blue` (Băng — Màn 6+): **Ếch Băng Tốc** (3 HP, `⏱️ 1`, 1 DMG + cắt 10s lượt kế).
- **Ghost (3 màu):**
  - `ghost` (Trắng): **Tàng Hình** (2 HP).
  - `ghost-glacial-blue` (Băng): **Tàng Hình + Băng** (3 HP, cắt 10s).
  - `ghost-neon-pink` (Hồng): **Tàng Hình + Hút Hồn** (3 HP, đánh trúng hồi +1 HP).
- **Jellyfish (2 màu):**
  - `jellyfish` (Thường): **Phản Điện** (3 HP, cận chiến bị phản 1 DMG).
  - `jellyfish-glacial-blue` (Băng): **Phản Điện Băng** (4 HP, phản 1 DMG + cắt 10s).
- **Flying Skull (4 màu):**
  - `flying-skull` (Trắng): **Bay Né** (3 HP, trên không né 50% cận chiến).
  - `flying-skull-glacial-blue` (Băng): **Bay Né + Băng** (3 HP, cắt 10s).
  - `flying-skull-toxic-green` (Độc): **Bay Né + Độc** (4 HP, gây trúng độc).
  - `flying-skull-arcane-violet` (Tím): **Bay Né + Ma Thuật** (4 HP, che ẩn 1 ký tự ô chữ).

---

## PHẦN 2: LEVEL DESIGN 10 MÀN ĐẤU (4 BẬC ĐỘ KHÓ — MULTI-WAVE)

> **Nguyên tắc mở khóa:** Thắng màn trước mới mở màn sau.
> **Nguyên tắc nhịp độ:** Mỗi màn chỉ giới thiệu **1–2 loài quái mới** để Popup Cuộn Giấy hiện ra nhẹ nhàng, người chơi tiếp thu tự nhiên.

### 🟢 BẬC 1: DỄ — LÀM QUEN (Màn 1 – Màn 3 | Hang Đất Vàng)
- **Màn 1 (2 Đợt — Ít quái):**
  - *Quái mới giới thiệu:* `Slime`, `Frog`
  - **Đợt 1/2:** 1 `Slime` (2 HP)
  - **Đợt 2/2:** 1 `Slime` (2 HP) + 1 `Frog` (2 HP)
- **Màn 2 (2 Đợt — Học phá Khiêu Khích):**
  - *Quái mới giới thiệu:* `Skeleton Swordsman`
  - **Đợt 1/2:** 1 `Skeleton Swordsman` (3 HP) + 1 `Slime` (2 HP)
  - **Đợt 2/2:** 1 `Skeleton Swordsman` (3 HP) + 1 `Frog` (2 HP)
- **Màn 3 (3 Đợt — Độc & Bom hẹn giờ):**
  - *Quái mới giới thiệu:* `Cave Spider`, `Explosive Shroom`
  - **Đợt 1/3:** 1 `Cave Spider` (2 HP) + 1 `Slime` (2 HP)
  - **Đợt 2/3:** 1 `Explosive Shroom` (2 HP) + 1 `Frog` (2 HP)
  - **Đợt 3/3:** 1 `Skeleton Swordsman` (3 HP) + 1 `Explosive Shroom` (2 HP)

### 🟡 BẬC 2: TRUNG BÌNH — PHỐI HỢP CƠ CHẾ (Màn 4 – Màn 6 | Hang Sàn Gỗ)
- **Màn 4 (3 Đợt — Tàng hình & Phản đòn):**
  - *Quái mới giới thiệu:* `Ghost`, `Jellyfish`
  - **Đợt 1/3:** 1 `Ghost` (2 HP) + 1 `Slime Băng` (3 HP)
  - **Đợt 2/3:** 1 `Jellyfish` (3 HP) + 1 `Frog` (2 HP)
  - **Đợt 3/3:** 1 `Skeleton Swordsman` (3 HP) + 1 `Ghost` (2 HP) + 1 `Jellyfish` (3 HP)
- **Màn 5 (3 Đợt — Hồi máu & Tầm xa):**
  - *Quái mới giới thiệu:* `Wisp`, `Eye`
  - **Đợt 1/3:** 1 `Skeleton Swordsman` (3 HP) + 1 `Wisp` (2 HP)
  - **Đợt 2/3:** 1 `Eye` (3 HP) + 1 `Cave Spider` (2 HP) + 1 `Slime Tím` (3 HP)
  - **Đợt 3/3:** 1 `Skeleton Swordsman` (4 HP) + 1 `Wisp` (2 HP) + 1 `Eye` (3 HP)
- **Màn 6 (3 Đợt — Quái bay & Hỗn chiến):**
  - *Quái mới giới thiệu:* `Flying Skull`
  - **Đợt 1/3:** 1 `Flying Skull` (3 HP) + 1 `Frog Băng` (3 HP)
  - **Đợt 2/3:** 1 `Flying Skull` (3 HP) + 1 `Jellyfish` (3 HP) + 1 `Explosive Shroom` (2 HP)
  - **Đợt 3/3:** 1 `Skeleton Swordsman` (4 HP) + 1 `Flying Skull` (3 HP) + 1 `Ghost Neon` (3 HP)

### 🟠 BẬC 3: KHÓ — BÙA CHÚ & TINH NHUỆ (Màn 7 – Màn 8 | Hang Mỏ Đường Ray)
- **Màn 7 (3 Đợt — Pháp Sư Bóng Tối xuất hiện):**
  - *Quái mới giới thiệu:* `Shadow Mage`
  - **Đợt 1/3:** 1 `Shadow Mage` (4 HP) + 1 `Slime Độc` (3 HP) + 1 `Frog Băng` (3 HP)
  - **Đợt 2/3:** 1 `Skeleton Swordsman` (4 HP) + 1 `Wisp` (2 HP) + 1 `Eye` (3 HP)
  - **Đợt 3/3:** 1 `Skeleton Swordsman` (4 HP) + 1 `Shadow Mage` (4 HP) + 1 `Flying Skull Băng` (3 HP)
- **Màn 8 (4 Đợt — Căng thẳng liên hoàn):**
  - **Đợt 1/4:** 1 `Jellyfish Băng` (3 HP) + 1 `Cave Spider` (2 HP) + 1 `Explosive Shroom` (2 HP)
  - **Đợt 2/4:** 1 `Ghost Băng` (3 HP) + 1 `Eye` (3 HP) + 1 `Wisp` (2 HP)
  - **Đợt 3/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Shadow Mage` (4 HP) + 1 `Explosive Shroom` (2 HP)
  - **Đợt 4/4:** 1 `Shadow Mage` (4 HP) + 1 `Flying Skull Độc` (4 HP) + 1 `Jellyfish Băng` (3 HP)

### 🔴 BẬC 4: SIÊU KHÓ & BOSS CUỐI (Màn 9 – Màn 10 | Hang Sâu Huyền Bí)
- **Màn 9 (4 Đợt — Siêu Khó, hội tụ đa chủng tộc):**
  - **Đợt 1/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Cave Spider` (3 HP) + 1 `Explosive Shroom` (2 HP)
  - **Đợt 2/4:** 1 `Ghost Neon` (3 HP) + 1 `Jellyfish Băng` (3 HP) + 1 `Eye` (3 HP) + 1 `Wisp` (2 HP)
  - **Đợt 3/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Shadow Mage` (4 HP) + 1 `Flying Skull Tím` (4 HP)
  - **Đợt 4/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Shadow Mage` (4 HP) + 1 `Wisp` (2 HP) + 1 `Explosive Shroom` (2 HP)
- **Màn 10 (4 Đợt — Nhiều quái, nhiều đợt & FINAL BOSS 🐉 Rồng Đá Cổ Đại):**
  - *Quái mới giới thiệu:* **🐉 Rồng Đá Cổ Đại (`stone_dragon_boss`)**
  - **Đợt 1/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Frog Băng` (3 HP) + 1 `Cave Spider` (3 HP)
  - **Đợt 2/4:** 1 `Jellyfish Băng` (3 HP) + 1 `Ghost Neon` (3 HP) + 1 `Eye` (3 HP) + 1 `Explosive Shroom` (2 HP)
  - **Đợt 3/4:** 1 `Skeleton Swordsman` (4 HP) + 1 `Shadow Mage` (4 HP) + 1 `Wisp` (2 HP) + 1 `Flying Skull Tím` (4 HP)
  - **Đợt 4/4 (BOSS):** **🐉 Rồng Đá Cổ Đại (25 HP — 3 Kỹ năng & Cuồng Nộ)** + 1 `Wisp` (2 HP) + 1 `Flying Skull Tím` (4 HP)!

# CHI TIẾT 10 CHỨC VỤ (ROLES) & KỸ NĂNG NHÂN VẬT (`Pixel2DST`)

> **Nhân vật chính:** **Trình** (hiển thị theo Role: `Trình (Nông Dân)`, `Trình (Xạ Thủ)`, ...).
> **Sprite chuẩn 32×32 px (`Model/Hero2D/`):** đủ 8 hướng; trên sân chiến đấu đứng **bên trái**, dùng hướng **`south-east.png`**.
> **Thời gian ghép từ toàn cục:** **60 giây** (đổi mục tiêu quái không reset đồng hồ).
> **Nông sản:** 10 loại, HP từ **1 → 5**, model lấy từ `Model/TemplateObject/crops/` (xem `ITEMS_AND_CROPS.md`).

---

## 0. HAI LOẠI KỸ NĂNG & QUẢ TỦ ẢNH HƯỞNG THẾ NÀO

### 0.1. Mỗi Role có 2 nhóm kỹ năng

| Nhóm | Khi nào kích hoạt | Ảnh hưởng bởi trái cây? |
| :--- | :--- | :--- |
| **A. Kỹ năng chiến đấu thường trực** (đánh, đỡ đòn, né, phép...) | Luôn có sẵn trong suốt màn | ✅ **Có** — mạnh/yếu tùy trái cây mang theo |
| **B. Kỹ năng Combo** (kích hoạt khi ghép đúng liên tiếp đạt mốc Combo) | Đạt mốc Combo của Role | ✅ Mốc Combo thấp hơn/hiệu ứng mạnh hơn khi có quả Tủ |

Kỹ năng Combo (nhóm B) của mỗi Role thuộc **1 trong 2 kiểu**:
- 📚 **Học tập** — hỗ trợ việc ghép từ (mở chữ cái, gợi ý nghĩa tiếng Việt, cộng giờ...).
- ⚔️ **Chiến đấu** — hồi máu, gỡ debuff, thêm sát thương, khiên...

**Role quá trâu/đã có kỹ năng chiến đấu rất mạnh thì KHÔNG có kỹ năng Combo kiểu Học tập** (Hộ Vệ, Nông Dân, Thầy Tu, Sát Thủ), để cân bằng.

### 0.2. Quả Tủ làm kỹ năng mạnh hay yếu — khi nào?

- **Quy tắc chung (áp dụng cho 8 Role, trừ Xạ Thủ & Sát Thủ):** Trạng thái được chốt **lúc bắt đầu màn**, dựa trên **3 ô máu (Loadout)** bạn mang vào, và giữ nguyên đến hết màn.
- **⭐ Cường Hóa:** mang **đủ 3/3 quả Tủ** của Role đó → dùng **bản mạnh** của mọi kỹ năng.
- **Thường:** mang **0–2 quả Tủ** (chưa đủ 3 quả Tủ) → dùng **bản thường** (nhẹ hơn, nhưng vẫn chơi được).
- **Quả Cấm:** không được mang (vi phạm → `InvalidRoleLoadoutException`).
- Quả Tủ **không +1 HP** nữa (HP quả luôn 1–5), nên phải đánh đổi rõ ràng: mang **đủ 3 quả Tủ** để bật Cường Hóa, hay pha thêm quả HP cao để trâu hơn (nhưng ở bản Thường).
- **Ví dụ:** Pháp Sư mang `[Dưa Hấu, Dưa Hấu, Dưa Hấu]` (đủ 3/3 Dưa Hấu) → **⭐ Cường Hóa**. Mang `[Dưa Hấu, Bí Ngô, Cà Chua]` (chỉ 1/3 Dưa Hấu) → **Thường**.
- **3 Ngoại lệ:**
  - **Nông Dân:** mọi quả đều là Tủ → **Cường Hóa khi mang đủ 3 loại quả khác nhau** trong 3 ô; còn lại là Thường.
  - **Xạ Thủ & Sát Thủ:** **không dùng** cơ chế Thường / Cường Hóa 3/3 — giữ nguyên cơ chế tương tác nông sản riêng (Cà Rốt tăng % Chí Mạng từng quả cho Xạ Thủ; Gánh Nặng Bí Ngô trừ giây Thần Tốc cho Sát Thủ).

Mỗi Role có **1 quả Tủ** và **1 quả Cấm**, không trùng Role nào khác (5 Role cũ giữ nguyên như thiết kế gốc).

---

## 1. BẢNG TỔNG QUAN 10 ROLE

| Role | Sprite (`Model/Hero2D/`) | ⭐ Quả TỦ | ❌ Quả CẤM | Kỹ năng Combo (nhóm B) |
| :--- | :--- | :--- | :--- | :--- |
| 🧑‍🌾 **Nông Dân** (`Farmer`) | `Farmer 2/` | **Mọi quả** (cần 3 loại khác nhau) | *Không cấm quả nào* | ⚔️ Vun Bón (hồi máu) |
| 🏹 **Xạ Thủ** (`Ranger`) | `Archer 3/` | **Cà Rốt** (1 HP) | **Bí Ngô** (5 HP) | 📚 Mắt Đại Bàng (mở chữ đầu) |
| 🗡️ **Sát Thủ** (`Assassin`) | `Assasin/` | **Cà Chua** (2 HP) | **Dưa Hấu** (4 HP)<br>⚠️ Tối đa 2 Bí Ngô | ⚔️ Ám Sát Thần Tốc (thêm lượt) |
| 🛡️ **Hộ Vệ** (`Paladin`) | `Tanker/` | **Bí Ngô** (5 HP) | **Cà Chua** (2 HP) | ⚔️ Khiên Thánh (chặn + phản) |
| 🧙 **Pháp Sư** (`Mage`) | `Mage/` | **Dưa Hấu** (4 HP) | **Khoai Tây** (3 HP) | 📚 Tuệ Nhãn (gợi ý nghĩa) |
| 🧪 **Dược Sư** (`Alchemist`) | `Alchemist/` | **Củ Dền** (2 HP) | **Cà Rốt** (1 HP) | ⚔️ Bình Thuốc (hồi máu) |
| 🔔 **Thầy Tu** (`Cleric`) | `Cleric/` | **Súp Lơ** (5 HP) | **Cà Tím** (3 HP) | ⚔️ Ánh Sáng Thánh (gỡ debuff) |
| 🪤 **Thợ Săn** (`Trapper`) | `Trapper/` | **Củ Cải** (1 HP) | **Củ Dền** (2 HP) | 📚 Ống Ngắm (lộ chữ & kháng mờ/ẩn chữ) |
| 🛠️ **Thợ Rèn** (`Blacksmith`) | `Blacksmith/` | **Bông Cải Xanh** (4 HP) | **Củ Cải** (1 HP) | ⚔️ Rèn Vũ Khí (cộng dồn +1 DMG mỗi 3 từ đúng, không cần Combo) |
| 🎵 **Thi Sĩ** (`Bard`) | `Bard/` | **Cà Tím** (3 HP) | **Bông Cải Xanh** (4 HP) | ⚔️ Khúc Ru Hoãn Nhịp (Combo ×3 → +1 `⏱️` cho quái) |

**Kiểm tra tính duy nhất:** Tủ = {Cà Rốt, Cà Chua, Bí Ngô, Dưa Hấu, Củ Dền, Súp Lơ, Củ Cải, Bông Cải Xanh, Cà Tím}; Cấm = {Bí Ngô, Dưa Hấu, Cà Chua, Khoai Tây, Cà Rốt, Cà Tím, Củ Dền, Củ Cải, Bông Cải Xanh}. Không trùng giữa 2 Role, không Role nào Tủ trùng Cấm. Khoai Tây là quả trung lập (không Role nào Tủ).

---

## 2. CHI TIẾT KỸ NĂNG TỪNG ROLE (Thường vs ⭐ Cường Hóa)

> Mỗi Role gồm: **A. Chiến đấu thường trực** và **B. Kỹ năng Combo**. Cột **Thường** = mang 0–2 quả Tủ; cột **⭐ Cường Hóa** = mang **đủ 3/3 quả Tủ** (Nông Dân: đủ 3 loại quả khác nhau). **Xạ Thủ & Sát Thủ** giữ cơ chế riêng, không dùng mốc 3/3.

### 🧑‍🌾 1. Nông Dân — Tủ: mọi quả (3 loại khác nhau) · Cấm: không
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| Cận chiến (bị Khiêu Khích chặn) | 1 DMG | 1 DMG |
| **Bù Nhìn Rơm** (đứng chắn, gánh đòn thay nông sản) | **1 HP** | **3 HP** |
| **Vàng thưởng** sau màn thắng | +10% | +30% |

**B. Combo ⚔️ Vun Bón** (hồi +1 HP cho Bù Nhìn/nông sản bị thương): Thường **Combo ×3** · Cường Hóa **Combo ×2**.
*(Không có kỹ năng Học tập — đã có Bù Nhìn đỡ đòn.)*

### 🏹 2. Xạ Thủ — Tủ: Cà Rốt · Cấm: Bí Ngô *(ngoại lệ, không dùng mốc 3/3)*
**A. Chiến đấu thường trực**
- **Bắn Tên Tầm Xa:** Bỏ qua Khiêu Khích (`Skeleton Swordsman`), bắn trúng **100%** Quái Bay (`Flying Skull`), không bị phản điện từ `Jellyfish`.
- **Chí Mạng Cà Rốt:** Mỗi quả Cà Rốt mang theo cộng **+15% Chí Mạng** (`0 quả = 0%`, `1 quả = 15%`, `2 quả = 30%`, `3 quả = 45%`). Nổ Chí Mạng gây **+1 DMG (Double Shot)**.

**B. Combo 📚 Mắt Đại Bàng:** Tự động mở sẵn **chữ cái đầu tiên** của từ ở đầu đợt và khi duy trì **Combo ≥ 2**.

### 🗡️ 3. Sát Thủ — Tủ: Cà Chua · Cấm: Dưa Hấu · Tối đa 2 Bí Ngô *(ngoại lệ, không dùng mốc 3/3)*
**A. Chiến đấu thường trực**
- **Cận chiến Tốc Biến:** Đòn đánh đầu tiên mỗi đợt gây **×2 DMG (2 DMG)**.
- **Thân Pháp Né Đòn:** **30%** né hoàn toàn đòn đánh của quái (0 DMG).
- **Gánh Nặng Bí Ngô:** Mang tối đa **2 quả Bí Ngô**; mỗi quả trừ **3.0s** thời gian Thần Tốc (`0 quả = 10s`, `1 quả = 7s`, `2 quả = 4s`).

**B. Combo ⚔️ Ám Sát Thần Tốc:** Ghép đúng trong thời hạn Thần Tốc → thưởng **+1 lượt đánh liên tiếp** (tối đa +1/hiệp). Ghép sai trong thời hạn Thần Tốc → tự thương **-1 HP** (hết thời hạn Thần Tốc vẫn ghép bình thường trong 60s không bị phạt).
*(Không có kỹ năng Học tập — đã nhiều sát thương & né đòn.)*

### 🛡️ 4. Hộ Vệ — Tủ: Bí Ngô · Cấm: Cà Chua
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Cận chiến Dập Búa** (bị Khiêu Khích chặn) | 1 DMG | 2 DMG |
| **Phản Đòn** | Không | Phản **1 DMG** lên quái vừa đánh |

**B. Combo ⚔️ Khiên Thánh** (chặn sát thương đợt quái kế tiếp): Thường **Combo ×4** → chặn **50%** · Cường Hóa **Combo ×3** → chặn **100%** (chặn cả phản điện `Jellyfish`).
*(Không có kỹ năng Học tập — đã quá trâu.)*

### 🧙 5. Pháp Sư — Tủ: Dưa Hấu · Cấm: Khoai Tây
**A. Chiến đấu thường trực** — bỏ qua Khiêu Khích & Quái Bay; mỗi đòn kích hoạt ngẫu nhiên 1 hệ (20% mỗi hệ):
| Hệ | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| 🔥 Lửa | Thiêu **1 lượt** (-1 HP) | Thiêu **2 lượt** |
| ⚡ Điện | Lan 1 quái kế bên, không trúng `Ghost` tàng hình | Lan 1 quái kế bên, **trúng cả** `Ghost` |
| 🌿 Thảo | Hồi **+1 HP** | Hồi **+2 HP** |
| ❄️ Băng | Chậm **+1 `⏱️`** | Chậm **+2 `⏱️`** |
| ✨ Arcane | +1 DMG | +1 DMG **xuyên giáp** |

**B. Combo 📚 Tuệ Nhãn** (mở gợi ý nghĩa tiếng Việt): Thường **Combo ≥ 3** · Cường Hóa **Combo ≥ 2**.

### 🧪 6. Dược Sư *(mới)* — Tủ: Củ Dền · Cấm: Cà Rốt
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Độc Dược** (quái mất 1 HP cuối lượt) | Ghép đúng liên tiếp **3** lần → độc **1 lượt** | Liên tiếp **2** lần → độc **2 lượt** |
| **Phân Tích** (ghép sai không mất Combo) | Không có | Mỗi đợt **1 lần** |

**B. Combo ⚔️ Bình Thuốc** (hồi +1 HP cho nông sản HP thấp nhất): Thường mỗi **4** lần ghép đúng · Cường Hóa mỗi **2** lần ghép đúng.

### 🔔 7. Thầy Tu *(mới)* — Tủ: Súp Lơ · Cấm: Cà Tím
Sát thương thấp (1 DMG), thiên về hỗ trợ.
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Phước Lành** (+1 HP tạm đầu đợt, không cộng dồn) | **1** nông sản | **Cả 3** nông sản |

**B. Combo ⚔️ Ánh Sáng Thánh** (gỡ debuff đóng băng/độc/cháy): Thường **Combo ×3** → gỡ **1** debuff · Cường Hóa **Combo ×2** → gỡ **toàn bộ** + miễn nhiễm 1 lượt.
*(Không có kỹ năng Học tập — hỗ trợ chiến đấu là đủ.)*

### 🪤 8. Thợ Săn *(mới, dùng súng)* — Tủ: Củ Cải · Cấm: Củ Dền
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Đặt Bẫy** (quái đánh vào bị choáng) | **1 bẫy**, choáng 1 lượt | **2 bẫy**, choáng 1 lượt + kéo Quái Bay xuống đất |
| **Thú Cưng** (đỡ đòn đầu mỗi đợt) | Không có | Đỡ **1 đòn** |

**B. Combo 📚 Ống Ngắm** (bắn tỉa lộ chữ cái & nhìn xuyên debuff): Thường **Combo ≥ 3** → lộ sẵn **1 chữ cái** (chữ cuối) + miễn nhiễm **Mờ gợi ý** lượt đó · Cường Hóa **Combo ≥ 2** → lộ sẵn **2 chữ cái** (1 chữ giữa + chữ cuối) + miễn nhiễm **Mờ gợi ý (`Eye`) & Ẩn chữ (`Shadow Mage`)** lượt đó.

### 🛠️ 9. Thợ Rèn *(mới)* — Tủ: Bông Cải Xanh · Cấm: Củ Cải
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Gia Cố** (xác suất vật phẩm Tier D→B không bị tiêu hao) | **15%** | **40%** |

**B. Tích Lũy ⚔️ Rèn Vũ Khí** *(không cần Combo, chỉ cần ghép đúng — cộng dồn suốt màn và reset về DMG gốc khi hết màn)*:
- **Thường:** Mỗi **3** lần ghép đúng → **+1 DMG** trong suốt màn đó (tối đa **+2 DMG**).
- **⭐ Cường Hóa:** Mỗi **3** lần ghép đúng → **+1 DMG** trong suốt màn đó (**không giới hạn** cộng dồn; từ mốc **+2 DMG** trở đi đòn đánh **xuyên giáp**).
*(Không có kỹ năng Học tập.)*

### 🎵 10. Thi Sĩ *(mới)* — Tủ: Cà Tím · Cấm: Bông Cải Xanh
**A. Chiến đấu thường trực**
| Kỹ năng | Thường | ⭐ Cường Hóa |
| :--- | :--- | :--- |
| **Tiếng Hát Mê Hoặc** (quái bỏ lượt) | **10%** | **25%** |

**B. Combo ⚔️ Khúc Ru Hoãn Nhịp** *(mỗi lần đạt **Combo ×3** cộng **+1 `⏱️`** làm chậm lượt đánh của quái)*:
- **Thường:** Cộng **+1 `⏱️`** cho **quái mục tiêu** (tối đa 1 lần/đợt với Boss).
- **⭐ Cường Hóa:** Cộng **+1 `⏱️`** cho **toàn bộ quái trên sân** (tối đa 2 lần/đợt với Boss).

---

## 3. TÓM TẮT KIỂU KỸ NĂNG COMBO
| Kiểu | Role |
| :--- | :--- |
| 📚 **Học tập** | Xạ Thủ, Pháp Sư, Thợ Săn |
| ⚔️ **Chiến đấu** | Nông Dân, Sát Thủ, Hộ Vệ, Dược Sư, Thầy Tu, Thợ Rèn, Thi Sĩ |
| ❌ Role trâu không cần Học tập | Hộ Vệ, Nông Dân, Thầy Tu, Sát Thủ, Thợ Rèn |

## 4. GHI CHÚ TRIỂN KHAI
- Domain: mỗi Role có `FavoriteCrop` / `BannedCrop`; `RoleLoadoutSpecification` kiểm tra Cấm; `IAttackStrategy` nhận cờ `IsEmpowered` (áp dụng chung: mang **đủ 3/3 quả Tủ** trong Loadout; Nông Dân: đủ 3 loại quả khác nhau; riêng **Xạ Thủ & Sát Thủ** giữ cơ chế riêng theo từng quả Cà Rốt / Bí Ngô).
- 5 Role mới cần sprite 32×32 đủ 8 hướng trong `Model/Hero2D/` (hiện chưa có).
- Mọi kỹ năng hồi/gỡ debuff có giới hạn theo đợt để tránh vòng lặp vô hạn.

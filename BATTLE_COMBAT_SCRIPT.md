# ⚔️ KỊCH BẢN & TÀI LIỆU CƠ CHẾ TRẬN ĐẤU (BẢN v2.0 — ĐÃ CHỈNH THEO ĐÁNH GIÁ SẾP)

> **Phạm vi:** Tài liệu thiết kế chuẩn hóa cho hệ thống chiến đấu Hang Động **Word Farm Pixel 2D** (**25 Màn**, **10 Chức Vụ**, **8 Thú Cưng Đồng Hành**, **24 Vật Phẩm D → SS**, **38 Quái Vật & Boss Rồng Đá**), đã cập nhật đầy đủ theo toàn bộ góp ý duyệt kịch bản của Sếp.

---

## 0. Tóm Tắt Phản Hồi Của Sếp & Phương Án Chốt (Review Summary)

| Hạng mục góp ý | Trạng thái | Phương án chốt trong bản v2.0 |
| :--- | :---: | :--- |
| **Dự báo ý định quái (`Enemy Intent`)** | ✅ **Duyệt** | Hiện biểu tượng ý định trên đầu quái trước lượt ra đòn (`⚔️`, `💣`, `💚`, `🔥 Bão Lửa`). |
| **Thanh Tuyệt Kỹ (`Ultimate 0–100%`)** | 🔧 **Chỉnh nhịp** | Giảm tốc độ tích Nộ từ `+25%` → **`+10%` mỗi lượt đúng thường**; đạt **Chuỗi Combo** mới cộng **`+20%` – `+25%`** (tránh chưa hết Wave 1 đã có Ulti). |
| **`Quick Hit` (Phản xạ nhanh)** | 🔧 **Chỉnh thời gian** | Nới ngưỡng từ `≤ 8s` (quá nhanh) lên **`≤ 15 giây`** để phù hợp tốc độ gõ từ vựng thực tế. |
| **Thang thưởng Combo & Danh hiệu** | 🔧 **Gọn logic & Đổi tên** | Giữ công thức Combo **đơn giản, cộng thẳng cuối công thức**; đổi danh hiệu sang phong cách **anh hùng RPG** (*Chiến Ý Bùng Cháy → Dũng Sĩ Bất Bại → Huyền Thoại Đấu Trường*). |
| **10 Tuyệt Kỹ Chức Vụ (Roles)** | 🔧 **Thiết kế lại, 0% trùng** | Tách rạch ròi 10 vai trò chuẩn RPG: chỉ **Xạ Thủ** chuyên mưa tên AoE sát thương; sửa **Sát Thủ** bỏ khiên thừa (chỉ giữ né 100%); sửa **Pháp Sư, Thợ Săn Bẫy, Giả Kim Sư, Mục Sư, Thợ Rèn** có bản sắc độc lập; giữ nguyên **Hộ Vệ** & **Nhạc Công**. |
| **Model Bù Nhìn cho Nông Dân** | 🎨 **Bổ sung Asset** | Bổ sung task vẽ sprite/model **Bù Nhìn Rơm (`Scarecrow`)** đứng chắn trước Nông Dân trên sân đấu kèm thanh HP riêng. |
| **Giải thích cơ chế Giáp (`Armor`)** | ❓ **Đã giải đáp rõ** | Viết riêng **Mục 4.3** giải thích trực quan sự khác nhau giữa **Giáp Quái (`Armor`)**, **Khiên Hero (`Shield`)**, và **Kết Giới (`Barrier`)** kèm ví dụ minh họa. |
| **Nút Gợi ý nghĩa Tiếng Việt tốn Vàng** | 💰 **Thêm mới** | Thêm nút **`💡 Gợi ý nghĩa VN (-15G)`** — chốt tạm mốc **`15 Vàng / lần`** (biến cấu hình `HINT_VN_COST = 15`) để dễ test & cân chỉnh kinh tế sau. |
| **Tương khắc Nguyên tố** | ❌ **Bỏ qua** | Không đưa vào phiên bản này vì game chưa xây dựng hệ thống nguyên tố toàn diện. |
| **Pha Ngắt Chiêu Trùm (`Boss Interrupt`)** | 🔧 **Duyệt + Nới giờ** | Giữ cơ chế chặn chiêu Boss, nhưng tăng thời gian từ `12s` (quá gắt) lên **`≤ 20 giây`** *(hoặc `25s` với từ dài ≥ 8 chữ)*. |
| **Ôn từ sai = Sâu Cây Trồng** | 🐛 **Chốt cơ chế mới** | Từ từng gõ sai (`NeedReview`) sinh ra **Sâu Hại bám lên cây trồng ngoài Nông Trại** — người chơi bấm bắt sâu bằng cách giải lại đúng từ đó để bảo vệ cây! |
| **Thú Cưng vs Chăn Nuôi** | ❓ **Đã phân tách rõ** | Chốt rạch ròi: **Thú Cưng (8 Chó/Mèo)** là đồng hành chiến đấu trong Hang, **không gộp với Chăn Nuôi** kinh tế (gà/bò lấy trứng sữa) để tránh rối hệ thống. |
| **Lỗi Taunt & Nhảy mục tiêu hàng sau** | 🐛 **Fix ngay** | Đã tìm ra nguyên nhân trong code: sửa lỗi nhấn `Enter` bị tự nhảy mục tiêu về con đầu, và rà soát/khóa chặt cơ chế **Khiêu Khích (`Taunt`)** của quái trên sân đấu. |

---

## 1. Tổng Quan Vòng Lặp Trận Đấu (Battle Loop v2.0)

Trận đấu trong Hang Động là dạng **Turn-Based Tactical RPG kết hợp Ghép Từ Vựng Tiếng Anh** gồm **25 Màn (5 Cấp Độ: Dễ → Trung bình → Khó → Siêu khó → Sử thi)**, mỗi màn có từ **2 đến 5 đợt quái (Multi-Wave)**.

```mermaid
flowchart TD
    A["Cổng Hang: Chọn Role + 3 Quả HP + 6 Vật Phẩm + 1 Thú Cưng"] --> B["Bắt đầu Đợt Quái: Hiện Ý Định Quái (Enemy Intent) trên đầu quái"]
    B --> C["Lượt Người Chơi (Player Turn): Khay chữ xáo + Đồng hồ + Nút Gợi ý VN (-15G)"]
    C --> D{"Hành động tự do (không mất lượt)?"}
    D -- "Dùng Vật phẩm (1-6) / Chiêu Thú Cưng / ⚡ Tuyệt Kỹ 100%" --> E["Thực thi ngay hiệu ứng (Hồi HP / Phá giáp / Đặt bẫy / Mưa tên...)"]
    E --> F{"Quái trong đợt đã chết hết?"}
    F -- "Có" --> W["Chuyển đợt kế tiếp hoặc CHIẾN THẮNG!"]
    F -- "Chưa" --> C
    D -- "Ghép từ & bấm ATTACK [Enter]" --> G{"Từ tiếng Anh ĐÚNG hay SAI / Hết giờ?"}
    G -- "ĐÚNG" --> H["Tăng Combo +1 • Tích Nộ (+10% thường / +20-25% khi có Combo) • Giảm hồi chiêu Pet"]
    H --> I{"Đang ở Pha ⚠️ NGẮT CHIÊU BOSS & giải ≤ 20s?"}
    I -- "Có" --> I1["⚡ PHÁ CHIÊU BOSS! Boss Choáng +2L & đòn đánh x2 DMG"]
    I -- "Không" --> I2["Pha 1: Hero đánh đúng mục tiêu đang chọn + Nội tại Role + Combo"]
    I1 --> J["Pha 2: Thú Cưng kích hoạt Nội tại hỗ trợ"]
    I2 --> J
    J --> K{"Quái chết hết / Extra Turn (Sát Thủ)?"}
    K -- "Chết hết" --> W
    K -- "Extra Turn" --> C
    K -- "Còn quái" --> M["Lượt Quái Vật (Monster Turn)"]
    G -- "SAI / Hết giờ" --> L["Reset Combo = 0 • Ghi từ vào danh sách Sâu Cây Trồng (NeedReview) • Phạt -5s từ Màn 5+"]
    L --> M
    M --> N["Trừ DoT (Độc/Cháy/Axit) • Từng quái giảm Timer -1; về 0 sẽ ra chiêu đúng như Ý Định đã báo"]
    N --> O{"Tổng HP 3 Quả Nông Sản <= 0?"}
    O -- "Có" --> Z["THẤT BẠI (Defeat) — Mất các quả đã bị cắn"]
    O -- "Chưa" --> P{"Quái chết hết do tự nổ / phản đòn / DoT?"}
    P -- "Có" --> W
    P -- "Chưa" --> C
```

---

## 2. Chuẩn Bị, Hệ Thống Máu 3 Quả & Kinh Tế Gợi Ý Từ Vựng

### 2.1. Quy tắc 3 Ô Máu Nông Sản (`loadoutCrops[0..2]`)
- Người chơi **bắt buộc mang đủ 3 quả nông sản** trồng từ Nông Trại làm thanh HP.
- **Công thức HP mỗi quả:**
  $$\text{HP}_{\text{quả}} = \text{HP}_{\text{gốc}} + \begin{cases} 1 & \text{nếu là Quả Tủ (Favorite) của Role} \\ 0 & \text{nếu không} \end{cases}$$
- **11 loại nông sản máu:**
  - `1 HP`: Cà Rốt (`carrot`), Ngô Vàng (`corn`)
  - `2 HP`: Cà Chua (`tomato`), Bông Cải Xanh (`broccoli`)
  - `3 HP`: Khoai Tây (`potato`), Cà Tím (`eggplant`)
  - `4 HP`: Dưa Hấu (`watermelon`), Quả Mọng (`berry`), Nho Tím (`grape`)
  - `5 HP`: Bí Ngô (`pumpkin`), Củ Dền (`beetroot`)
- **Luật Quả Tủ (`hasRoleSkill`):** Mang **≥ 1 Quả Tủ** của Role mới kích hoạt đầy đủ nội tại & tuyệt kỹ Role; mang `0` Quả Tủ chỉ giữ HP thuần.
- **Luật bảo toàn sau trận (Risk vs Reward):**
  - Quả **còn nguyên `hp === maxHp`** → **giữ lại** sau trận.
  - Quả **đã bị quái cắn (`hp < maxHp`)** → **tiêu hao** khi kết thúc trận.
  - Quả về **`0 HP`** không thể hồi bằng bình máu thường — chỉ cứu được bằng **Angel Wings Elixir (Tier SS)** hoặc **Tuyệt Kỹ `Phép Màu Tái Sinh` của Mục Sư**.

### 2.2. Nút Gợi Ý Nghĩa Tiếng Việt Tốn Vàng (Mới — Dùng Để Test Kinh Tế)
- **Mặc định đầu lượt:** Khung chiến đấu hiển thị **phát âm (`🔊`) + khay chữ cái xáo trộn** và **ẩn nghĩa tiếng Việt** (ngoại trừ khi đang có nội tại **Nhạc Công `Combo ≥ 1`**, **Pháp Sư `Combo ≥ 2`**, hoặc dùng **Cuộn Gợi Ý / Tuyệt Kỹ Nhạc Công**).
- **Nút mua gợi ý trực tiếp:** **`💡 Xem nghĩa VN (-15G)`** ngay cạnh ô từ vựng:
  - **Chi phí đề xuất khởi điểm:** **`15 Vàng / lần`** *(tách thành hằng số `HINT_VN_COST = 15` trong `gameCatalog.js` để sếp test cân bằng kinh tế và điều chỉnh nhanh, vd `10G` / `15G` / `20G` sau khi chơi thử)*.
  - Mỗi từ chỉ trả tiền **1 lần** (khi đã mở nghĩa sẽ đổi trạng thái thành đã hiện, không bị trừ tiền 2 lần).
  - Nếu người chơi không đủ `15G`, nút mờ đi kèm chú thích `"Cần 15G"`.

### 2.3. Áp Lực Thời Gian & Độ Khó Từ Vựng (25 Màn • 38 Quái Vật)

| Bậc Màn | Màn | Thời gian gốc/lượt | Độ dài từ vựng | Phạt gõ sai / hết giờ |
| :--- | :---: | :---: | :---: | :--- |
| 🌿 **Dễ** | 1 – 5 | **60 giây** | ≤ 5 chữ cái | Màn 1–4: không phạt; Màn 5+: **-5s** lượt kế |
| ⚔️ **Trung bình** | 6 – 10 | **55 giây** | 5 – 7 chữ cái | **-5s** lượt kế (tối thiểu 20s) |
| 🔥 **Khó** | 11 – 15 | **50 giây** | 6 – 8 chữ cái | **-5s** lượt kế + Tiểu Boss Màn 15 |
| 💀 **Siêu khó** | 16 – 20 | **45 giây** | 6 – 9 chữ cái | **-5s** lượt kế + Tiểu Boss Màn 20 |
| 🐉 **Sử thi** | 21 – 25 | **40 giây** | ≥ 7 chữ cái | **-5s** lượt kế + Boss Liên Hoàn & Rồng Đá Màn 25 |

---

## 3. Cách Đánh, Khóa Mục Tiêu & 2 Lỗi Thực Tế Cần Sửa Ngay (Bug Fix Spec)

### 3.1. Quy tắc Chọn Mục Tiêu (Cận Chiến vs Tầm Xa)

| Đặc tính quái | Đòn Cận Chiến (`Farmer`, `Assassin`, `Paladin`, `Blacksmith`) | Đòn Tầm Xa (`Ranger`, `Mage`, `Trapper`, `Alchemist`, `Cleric`, `Bard`) |
| :--- | :--- | :--- |
| **Khiêu Khích (`Taunt`)** | **BẮT BUỘC** đánh vào quái có Taunt trước — không được chọn quái đứng sau khi Taunt còn sống! | **Bỏ qua Taunt**, chọn & bắn tự do quái phía sau (như Đom Đóm Hồi Sinh) |
| **Quái Bay (`Flying`)** | **50% bị hụt (`MISS`)** khi quái đang bay | **Bắn trúng 100%** (Thợ Săn Bẫy kéo luôn quái bay xuống đất) |
| **Tàng Hình (`Stealth`)** | Không thể chọn khi `timer > 1` (lộ diện khi `timer <= 1` hoặc dùng `True Sight Eye` / AoE) | Tương tự |
| **Phản Gai / Điện (`Thorns`)** | Đánh cận chiến bị giật ngược **-1 HP** | **Miễn nhiễm phản đòn** |

### 3.2. Hai Lỗi Hiện Tại Sếp Phát Hiện & Yêu Cầu Fix Cứng Trong Code
1. **🐛 Lỗi 1 — Chọn quái hàng sau, nhấn `Enter` xong tự quay lại con đầu tiên:**
   - **Nguyên nhân thực tế trong `BattleStageView.jsx`:** Cuối hàm `runMonsterTurn` và pha `extraTurn`, code đang gọi cưỡng bức `setTargetIdx(nextAlive)` (tìm con đầu tiên từ trái sang phải), khiến mục tiêu mà người chơi vừa click chọn ở hàng sau lập tức bị reset về con số `0` sau mỗi lượt!
   - **Cách sửa chuẩn:** **Giữ nguyên `targetIdx` mà người chơi đã chọn xuyên suốt các lượt!** Chỉ tự động chuyển sang con kế tiếp khi **mục tiêu hiện tại đã chết (`!alive`)** hoặc **vừa biến mất vào trạng thái Tàng Hình (`stealth`)** hoặc **bị ép bởi Taunt (với Role Cận Chiến)**.
2. **🐛 Lỗi 2 — Cơ chế Khiêu Khích (`Taunt`) hiện nhãn nhưng chưa thực sự khóa trên quái:**
   - **Nguyên nhân thực tế:**
     - Trong toàn bộ 38 quái, hiện chỉ có duy nhất `skeleton_swordsman` có cờ `taunt: true` — một số quái tanker hàng đầu khác chưa được gắn `taunt` hoặc hiển thị dễ gây nhầm lẫn.
     - Khi dùng Role Cận Chiến click lên quái hàng sau, UI vẫn cho phép đặt khung ngắm lên con hàng sau mà không chặn hay báo lý do, tạo cảm giác Taunt không hoạt động.
   - **Cách sửa chuẩn:**
     - Gắn rõ `taunt: true` cho nhóm quái Khiêu Khích chuyên biệt (vd: **Xương Kiếm Sĩ `skeleton_swordsman`**, và cân nhắc bổ sung thêm cho 1 quái tanker bậc cao như **Golem Đá `stone_golem`** nếu muốn đa dạng), hiển thị **biểu tượng Khiên Khiêu Khích `🛡️ TAUNT` phát sáng rõ ràng** ngay trên sân đấu.
     - Với **Role Cận Chiến**: khi trên sân có quái `Taunt` còn sống, **tự động khóa hồng tâm vào quái Taunt**; nếu người chơi click sang quái hàng sau thì **không đổi mục tiêu** và hiện thông báo nhỏ **`🛡️ Bị Khiêu Khích bởi [Tên Quái]!`** (trừ khi dùng Role Tầm Xa hoặc đã phá Taunt bằng `Iron Bear Trap` / Thợ Săn Bẫy).

---

## 4. Công Thức Sát Thương (DMG) & Giải Thích Chi Tiết Cơ Chế GIÁP (`Armor`)

### 4.1. Công thức Sát Thương Đòn Đánh Chính (Gọn, Không Lạm Phát)

$$\text{DMG}_{\text{tổng}} = \left(\text{Base} \times \text{dmgMult} \times \text{CritMult}\right) + \text{BonusRole} + \text{ComboBonus}$$

Trong đó:
- $\text{Base} = 1$ (đòn thường) hoặc $2$ (khi dùng `Master Quill & Ink`).
- $\text{dmgMult} = 1$ mặc định; $= 2$ (`Spotted Mushroom`); $= 3$ (`Blood Rage Flask`).
- $\text{CritMult} = 2$ nếu nổ Chí Mạng (Sát Thủ đòn đầu Wave, Xạ Thủ theo số Cà Rốt, Mèo Đen Kuro 25%, hoặc **Phá Chiêu Boss `≤ 20s`**).
- $\text{BonusRole}$: cộng thêm từ nội tại Role (vd Thợ Rèn `+2 DMG` khi phá giáp, `+1 DMG` ở Combo chẵn; hoặc mục tiêu đang dính *Suy Yếu* từ Giả Kim Sư nhận `+1 DMG`).
- $\text{ComboBonus}$: **cộng thẳng vào cuối công thức** (`+1 DMG` khi Combo ≥ 5) — không bị nhân bội để tránh quá phức tạp và chống vỡ cân bằng Boss.

### 4.2. Thứ Tự Phòng Thủ Khi Quái Đánh Hero (`applyDamageToHero`)
1. **Lớp 1 — Trạng thái Né 100% (`Ảo Ảnh` từ Ulti Sát Thủ) / Né 30% Nội Tại Sát Thủ:** Nếu né thành công → `DODGE!` (0 sát thương).
2. **Lớp 2 — Khiên Thánh / Khiên Mai Rùa (`holyShield > 0`):** Trừ `1` tầng Khiên, chặn 100% đòn đánh (`BLOCKED!`); nếu là **Hộ Vệ** → phản ngược `-1 DMG`.
3. **Lớp 3 — Bù Nhìn Rơm (`scarecrowHp > 0` của Nông Dân):** Hút sát thương thay chủ *(bị xuyên bởi đòn Xuyên Bù Nhìn, Nổ AoE, Độc/Cháy)*.
4. **Lớp 4 — Trừ trực tiếp vào 3 Quả Nông Sản:** Đòn đơn trừ tuần tự **Quả #1 → #2 → #3**; đòn **AoE** trừ đồng thời cả 3 quả.

### 4.3. 🛡️ GIẢI THÍCH SIÊU DỄ HIỂU VỀ "GIÁP" (Trả Lời Câu Hỏi Của Sếp)

Trong game có **3 khái niệm phòng thủ khác nhau** — phân biệt cực gọn bằng bảng dưới đây:

| Khái niệm | Của ai? | Cơ chế hoạt động thực tế (Đơn giản 1 dòng) | Ví dụ dễ hiểu | Cách phá hiệu quả |
| :--- | :---: | :--- | :--- | :--- |
| **🛡️ Giáp (`Armor`)** | **Quái & Boss** | Tính theo **số lần chịu đòn (số tầng Giáp)**, **KHÔNG phải cộng thêm máu**. Mỗi đòn đánh thường đập vào sẽ **chỉ làm vỡ `1` tầng Giáp và chặn 100% sát thương HP** của đòn đó! | Quái có **`2 Giáp`** và `4 HP`. Bạn đánh đòn thường gây `3 DMG` → quái **không mất giọt HP nào**, chỉ vỡ `1 Giáp` (còn `1 Giáp`, `4 HP`). Đánh thêm 1 lượt nữa vỡ nốt Giáp về `0`. Từ lượt thứ 3 mới bắt đầu mất HP! | Dùng **Thợ Rèn** (đập phát vỡ sạch toàn bộ Giáp + `+2 DMG`), **Piercing Arrow**, **Mèo Đen Kuro**, **Pháp Sư hệ Phép Thuần**, hoặc **Ulti Giả Kim Sư**. |
| **✨ Khiên (`Shield`)** | **Hero (Người chơi)** | Giống hệt Giáp nhưng nằm trên người chơi: **`1` tầng Khiên chặn hoàn toàn `1` cú đánh bất kỳ** của quái (dù quái đánh `1 DMG` hay `3 DMG` cũng thành `0`!). | Bạn có `1 Khiên Thánh`, Boss Rồng Đá phun lửa `2 DMG` → Khiên vỡ (`1 → 0`), bạn **mất `0 HP`**! | Tạo từ **Hộ Vệ**, **Cún Nâu Rex**, **Khiên Mai Rùa (`Turtle Shell Shield`)**. |
| **💎 Kết Giới (`Barrier` / `maxDmgPerHit`)** | **1 số Quái đặc biệt (vd Golem Pha Lê)** | **Giới hạn sát thương tối đa mỗi phát đánh** (ví dụ tối đa `1 DMG / đòn`), dù bạn buff `x3` hay `Crit 6 DMG` thì đòn thường cũng chỉ trừ đúng `1 HP`! | Golem Pha Lê có `maxDmgPerHit = 1`. Bạn đánh `4 DMG` → Golem chỉ mất **`1 HP`**. | Dùng kỹ năng **Xuyên Kết Giới** (Ulti **Thợ Rèn**, Ulti **Sát Thủ**, chiêu **Mèo Đen Kuro**) hoặc đánh nhiều đòn nhỏ / DoT Axit. |

> **Tóm gọn 1 câu cho Giáp Quái:** **`1 Giáp = 1 lớp vỏ cứng đỡ trọn 1 phát đánh thường`**. Muốn đánh Boss/Golem nhiều Giáp không bị tốn lượt vô ích, người chơi cần mang **Thợ Rèn / Giả Kim / Mèo Kuro / Tên Xuyên Giáp (`Piercing Arrow`)**!

---

## 5. Thang Thưởng Combo, Danh Hiệu Anh Hùng & `Quick Hit`

### 5.1. Cơ chế `⚡ QUICK HIT` (Đã chỉnh từ 8s → `15 giây`)
- Khi người chơi giải **đúng** từ vựng trong **`≤ 15 giây`** (`elapsed = turnMaxSec - timeLeft <= 15`):
  - Hiện popup **`⚡ QUICK HIT!`** trên đầu Hero.
  - Giảm thêm **`-1` lượt hồi chiêu Thú Cưng** (tổng `-2` lượt trong pha đó).
  - Nếu đang có chuỗi Combo (`Combo ≥ 3`), đẩy mức tích Nộ lượt đó lên tối đa **`+25%`**.

### 5.2. Thang Danh Hiệu Anh Hùng & Thưởng Combo (Gọn Nhẹ, Rõ Ràng)
*Giữ logic tính toán đơn giản để không làm nặng công thức sát thương, đổi danh hiệu mang khí chất anh hùng RPG:*

| Mốc Combo | Danh Hiệu Anh Hùng (HUD) | Thưởng Tích Nộ / Lượt | Thưởng Chiến Đấu & Cuối Trận |
| :---: | :--- | :---: | :--- |
| `1 – 2` | *(Đang khởi động)* | **`+10% Nộ`** | Kích hoạt nội tại cơ bản của Role & Thú Cưng |
| `3 – 4` | **`⚔️ CHIẾN Ý BÙNG CHÁY`** *(Heroic Resolve)* | **`+20% Nộ`** *(Quick Hit: `+25%`)* | Nhịp tích Tuyệt Kỹ tăng tốc rõ rệt |
| `5 – 6` | **`🔥 DŨNG SĨ BẤT BẠI`** *(Unbroken Vanguard)* | **`+20% Nộ`** *(Quick Hit: `+25%`)* | Mọi đòn Hero cộng thẳng **`+1 DMG`** • Cuối trận **`+10% Vàng & EXP`** |
| `≥ 7` | **`👑 HUYỀN THOẠI ĐẤU TRƯỜNG`** *(Arena Legend)* | **`+25% Nộ`** | Mọi đòn Hero cộng thẳng **`+2 DMG`** • Cuối trận **`+20% Vàng & EXP`** |

> **Tại sao nhịp Nộ này chuẩn hơn bản cũ?**
> - Nếu đánh rải rác / hay sai từ (`Combo < 3`): mỗi lượt chỉ `+10% Nộ` → cần **10 lượt** (không bao giờ chưa qua Wave 1 đã có Ulti).
> - Nếu chơi chắc tay, giữ chuỗi `Combo ≥ 3` liên tục: lượt 1 (`10%`) + lượt 2 (`10%`) + lượt 3–6 (`20% × 4 = 80%`) = **6 lượt liên tiếp không sai mới đầy 100% Nộ** (~sang giữa Wave 2 hoặc đầu Wave Boss mới bung Tuyệt Kỹ đúng cao trào!).
> - Bị quái đánh mất máu vẫn cộng cứu trợ **`+10% Nộ`** để có cơ hội lật kèo khi gặp màn khó.

---

## 6. Thiết Kế Lại 10 Chức Vụ & 10 Tuyệt Kỹ Độc Bản (0% Trùng Lặp)

> **Nguyên tắc thiết kế (tham chiếu chuẩn RPG *Slay the Spire / Darkest Dungeon / Octopath Traveler*):**
> Mỗi chức vụ đại diện cho **1 vai trò chiến thuật duy nhất (Archetype)** — loại bỏ hoàn toàn tình trạng 5–6 Role cùng "nổ 2–3 dame toàn sân"!
> - **Duy nhất 1 Role chuyên AoE sát thương trực tiếp:** 🏹 **Xạ Thủ** (`Mưa Tên Bão Táp`).
> - **2 Role chuyên Burst Đơn Mục Tiêu:** 🗡️ **Sát Thủ** (đánh đơn + né 100% đòn kế) & 🔨 **Thợ Rèn** (phá sạch Giáp/Kết Giới + búa sát thương khủng diệt Boss).
> - **2 Role chuyên Khống Chế (CC):** 🔮 **Pháp Sư** (Đóng Băng + Thiêu Đốt + cường hóa 2 đòn phép xuyên giáp) & 🪤 **Thợ Săn Bẫy** (Lưới kéo Quái Bay + Choáng + Bẫy Gấu kích nổ).
> - **1 Role chuyên Debuff Khuếch Đại:** 🧪 **Giả Kim Sư** (Bào giáp + Axit đậm đặc + Suy Yếu `+1 DMG` mọi nguồn + pha thuốc).
> - **2 Role chuyên Phòng Thủ / Bảo Hộ:** 🛡️ **Hộ Vệ** (Khiên Thánh + Phản Gai) & 🌾 **Nông Dân** (Bù Nhìn Rơm chắn đòn + hồi máu nông sản).
> - **2 Role chuyên Hỗ Trợ / Hồi Phục / Học Từ:** ✨ **Mục Sư** (Thanh Tẩy + Hồi Sinh quả đã chết `0 HP`) & 🎵 **Nhạc Công** (Đóng băng đồng hồ + mở nghĩa VN miễn phí + hồi chiêu Pet + Combo).

| Chức Vụ (Role) | Kiểu đánh & Quả Tủ | Nội Tại Chiến Đấu | ⚡ Tuyệt Kỹ Tối Thượng (`100% Nộ` — Không Tốn Lượt) | Bản sắc riêng (Không trùng ai) |
| :--- | :--- | :--- | :--- | :--- |
| **🌾 Nông Dân** (`Farmer`) | Cận chiến • **Ngô Vàng** | Có **Bù Nhìn Rơm** (`= số Ngô Vàng` HP) đứng trước mặt đỡ đòn *(cần vẽ sprite/model Bù Nhìn trên sân!)*; **+10% Vàng/Ngô** khi thắng. | **Bù Nhìn Hộ Mệnh:** Hồi **`+2 HP`** cho quả bị thương, dựng/vá đầy **Bù Nhìn Rơm (`+3 HP`)** và tăng **`+1 DMG`** cho đòn đánh kế tiếp. | **Triệu hồi vật chắn (`Summon Tank`) & Farm Vàng** |
| **🏹 Xạ Thủ** (`Ranger`) | Tầm xa • **Cà Rốt** | Bỏ qua Taunt & Quái Bay; **+15% Crit x2 / Cà Rốt** (tối đa 45%); tự mở chữ đầu tiên. | **Mưa Tên Bão Táp:** Bắn mưa tên phủ **TẤT CẢ quái trên sân**, gây **`-2 DMG` mỗi con** *(có thể nâng `-3 DMG` khi test cân bằng)*, trúng 100% cả Quái Bay. | **Duy nhất chuyên AoE dọn sạch toàn sân** |
| **🗡️ Sát Thủ** (`Assassin`) | Cận chiến • **Cà Chua** | Đòn đầu Wave **x2 DMG**; **né 30%**; giải đúng trong **≤ 10s** nhận **+1 Lượt** *(gõ sai trong thời gian này tự mất -1 HP)*. | **Ảnh Bộ Liên Trảm:** Lao chém **`-4 DMG` đơn mục tiêu** (xuyên Kết Giới) + vào trạng thái **`Ảo Ảnh` (Né 100% đòn đánh kế tiếp)**. *(Đã bỏ `+1 Khiên` thừa!)* | **Ám sát đơn mục tiêu + Né 100% thuần túy** |
| **🛡️ Hộ Vệ** (`Paladin`) | Cận chiến • **Bí Ngô** | **Combo chia hết cho 3 (`x3, x6...`)**: tự dựng **`+1 Khiên Thánh`** chặn 100% & phản `-1 DMG`. | **Pháo Đài Ánh Sáng** *(Sếp duyệt ✅)*: Nhận ngay **`+2 Khiên Thánh`** + kích hoạt **Phản Gai 2 lượt** (quái đánh vào bị phản `-2 DMG`). | **Thuần Tanker Khiên Thánh + Phản đòn** |
| **🔮 Pháp Sư** (`Mage`) | Tầm xa • **Dưa Hấu** | Bỏ qua Taunt; **Combo ≥ 2** tự mở nghĩa VN; mỗi đòn xoay ngẫu nhiên **5 Hệ Phép** (Lửa / Điện / Thảo / Băng / Phép Thuần). | **Ấn Ký Ngũ Hành** *(Đã tách khỏi Xạ Thủ)*: **Đóng Băng (`+1 lượt`) toàn bộ quái**, gắn **Thiêu Đốt (`-1 HP/lượt` trong 2 lượt)** và cường hóa **2 đòn phép kế tiếp gây `x2 DMG` xuyên Giáp**. | **Khống chế diện rộng + DoT + Burst phép xuyên giáp** |
| **🪤 Thợ Săn Bẫy** (`Trapper`) | Tầm xa • **Bông Cải** | Bỏ qua Taunt, mỗi đòn kéo Quái Bay xuống đất & tắt Taunt của mục tiêu; **Combo chẵn** gây **Choáng (`+1L`)**. | **Trận Địa Thiên La** *(Đã bỏ phá Taunt thừa)*: Tung **Lưới Bẫy toàn sân** kéo sạch Quái Bay xuống đất, **Choáng (`+2L` quái thường / `+1L` Boss)** và đặt **Bẫy Gấu** (lần kế tiếp quái bị đánh sẽ nổ thêm **`+2 DMG`**). | **Chuyên Gia Bẫy: Khống chế dài + Kích nổ cộng dồn** |
| **🧪 Giả Kim Sư** (`Alchemist`) | Tầm xa • **Cà Tím** | Mỗi đòn gắn **Axit (`-1 HP/lượt` vĩnh viễn)**; **Combo ≥ 3** văng Axit `-1 DMG` sang quái kế bên. | **Dung Dịch Ăn Mòn** *(Đã bỏ nổ AoE trùng)*: Bào sạch **100% Giáp** mục tiêu đang chọn, áp **Axit Đậm Đặc (`-2 HP/lượt`)** + **Suy Yếu** (mục tiêu nhận **`+1 DMG` từ mọi nguồn** trong 3 lượt) & pha chế ngẫu nhiên **1 bình thuốc chiến đấu miễn phí**. | **Debuff Suy Yếu + Axit Đậm Đặc + Pha Chế Thuốc** |
| **✨ Mục Sư** (`Cleric`) | Tầm xa • **Quả Mọng** | Mỗi đòn **Thanh Tẩy** sạch bùa xấu (Độc/Cháy/Mù/Ẩn chữ); **Combo chẵn** hồi `+1 HP` & `+1L Miễn Nhiễm`. | **Phép Màu Tái Sinh** *(Đã đổi hoàn toàn)*: Thanh tẩy sạch bùa xấu, hồi **`+3 HP`** cho quả bị thương **HOẶC Hồi Sinh 1 Quả Nông Sản đã về `0 HP` sống lại với `2 HP`** + nhận **`+2 lượt Miễn Nhiễm`**. | **Duy nhất có khả năng Hồi Sinh Quả Nông Sản & Bảo Toàn Kho** |
| **🔨 Thợ Rèn** (`Blacksmith`) | Cận chiến • **Củ Dền** | Đòn đánh luôn xuyên & đập vỡ sạch **100% Giáp (`+2 DMG` nếu quái có Giáp)**; **Combo chẵn** `+1 DMG`. | **Nhất Chùy Phá Thạch** *(Đã tách khỏi AoE)*: Phá tan **100% Giáp & Kết Giới** của mục tiêu, nện **`-4 DMG` đơn mục tiêu** *(nếu quái đang có Giáp → cộng thêm `+2 DMG` = **`-6 DMG`**!)* + rèn búa **`+1 DMG`** trong 2 lượt kế. | **Khắc tinh số 1 của Boss & Quái Giáp Dày** |
| **🎵 Nhạc Công** (`Bard`) | Tầm xa • **Nho Tím** | **`+5s`/Nho Tím** mỗi lượt; **Combo ≥ 1** tự mở nghĩa VN; **Combo `x3`** sóng âm `-1 DMG` quái khác; **+10% EXP/Nho**. | **Khúc Khải Hoàn** *(Sếp duyệt ✅)*: Đóng băng đồng hồ lượt này, **mở nghĩa VN miễn phí**, hồi **`+1 HP`**, giảm **`-2 lượt`** hồi chiêu Thú Cưng và tặng **`+1 Combo`**. | **Thuần Hỗ Trợ Học Từ, Thời Gian & Tăng Tốc Pet** |

---

## 7. Dự Báo Ý Định Quái & Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE`)

### 7.1. Dự Báo Ý Định Quái (`Enemy Intent`) — ✅ Sếp Đã Duyệt
Trên Canvas sân đấu, ngay phía trên thanh máu mỗi con quái hiển thị **huy hiệu Ý Định** lượt sắp tới (nhấp nháy cảnh báo đỏ khi `timer === 1`):
- `💚 HỒI +1` — Quái hồi máu cho đồng minh (ưu tiên tiêu diệt trước!).
- `💣 NỔ 2 AoE` — Quái tự nổ trừ cả 3 quả cùng lúc (cần đóng băng hoặc giết trước khi `timer = 0`).
- `🔥 BÃO LỬA AoE` — Trùm đang tụ đại chiêu toàn sân (kích hoạt Pha Ngắt Chiêu!).
- `⚔️ {dmg}` / `☠️ {dmg} ĐỘC` / `🔥 {dmg} CHÁY` / `❄️ {dmg} -s` / `🌀 {dmg} BÙA` — Báo trước chính xác lượng sát thương & hiệu ứng quái sắp tung.

### 7.2. Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE`) — 🔧 Đã Nới Thời Gian Lên `20 Giây`
- **Áp dụng cho:** **Giun Lửa (`fire_worm_miniboss`, Màn 15/22)** khi `timer === 1` & `hp ≤ 6`, và **Rồng Đá Cổ Đại (`stone_dragon_boss`, Màn 24/25)** khi `timer === 1` & `hp ≤ 10`.
- **Diễn biến:**
  - Đầu lượt người chơi, banner đỏ nhấp nháy ngay trên khung từ vựng:
    > **`⚠️ BOSS ĐANG TỤ BÃO LỬA! Giải đúng từ trong ≤ 20 giây để NGẮT CHIÊU & gây x2 DMG!`**
    > *(Với từ dài ≥ 8 chữ cái, hệ thống tự động nới thêm lên **`≤ 25 giây`** để công bằng cho người học!)*
  - **Thành công (`≤ 20s` / `≤ 25s`):** Nổ hiệu ứng **`⚡ PHÁ CHIÊU BOSS!`**, đòn đánh được nhân **`x2 DMG`**, Boss bị **Choáng (`timer += 2`)** và **hủy hoàn toàn** đòn Bão Lửa AoE!
  - **Thất bại (quá giờ hoặc gõ sai):** Boss vẫn xả chiêu Bão Lửa bình thường ở lượt quái.

---

## 8. Cơ Chế Ôn Từ Sai Bằng "Sâu Cây Trồng" & Phân Tách Thú Cưng vs Chăn Nuôi

### 8.1. 🐛 Ôn Từ Sai Bằng "Sâu Cây Trồng" (`Vocab Pest Review`) — Theo Ý Tưởng Của Sếp
Thay vì chỉ trộn từ sai âm thầm trong Hang Động, hệ thống biến chính **từ tiếng Anh người chơi gõ sai (`NeedReview`)** thành cơ chế tương tác trực tiếp ngoài Nông Trại:
1. **Phát sinh Sâu Hại:** Mỗi khi người chơi gõ sai hoặc hết giờ 1 từ trong Hang Động, từ đó được đưa vào danh sách **`NeedReview`**.
2. **Sâu xuất hiện trên luống cây Nông Trại:** Khi quay về Nông Trại, tối đa `1–3` luống cây đang trồng sẽ xuất hiện **icon Sâu Pixel ngoe nguẩy (`🐛`)** kèm cảnh báo nhẹ trên cây. *(Cây bị sâu sẽ tạm dừng lớn hoặc giảm năng suất nếu chưa bắt sâu — không làm chết mất cây để tránh gây ức chế!).*
3. **Bắt Sâu = Ôn Đúng Từ Từng Sai:** Người chơi tiến lại gần cây bị sâu, click hoặc bấm **`[E]`** → mở mini-popup **"🐛 Bắt Sâu Bảo Vệ Cây"** yêu cầu ghép lại đúng từ tiếng Anh từng sai đó *(có thể nghe phát âm hoặc xem gợi ý)*.
   - **Giải đúng:** Diệt sạch sâu ngay lập tức (`vfx` lấp lánh), cây lớn bình thường trở lại, xóa từ khỏi danh sách `NeedReview`, thưởng **`+10G & +10 EXP`**!
   - **Giải sai:** Sâu vẫn ở đó, cho xem đáp án để ghi nhớ và thử lại sau.
4. *(Tùy chọn bổ trợ)* Trong Hang Động vẫn giữ xác suất nhỏ (~25%) bốc lại từ `NeedReview` nếu người chơi chưa ra Nông Trại bắt sâu.

### 8.2. 🐾 Làm Rõ: Thú Cưng Đồng Hành vs Chăn Nuôi (Trả Lời Câu Hỏi Của Sếp)
> **Câu hỏi của Sếp:** *"Vừa thú cưng vừa chăn nuôi hay sao?"*
> **Câu trả lời chốt kiến trúc:** **KHÔNG gộp làm một — tách rạch ròi 2 khái niệm!**

- **Hệ thống hiện tại — 🐾 THÚ CƯNG ĐỒNG HÀNH (Companion Pets — 8 Chó & Mèo):**
  - Là bạn đồng hành đi theo chủ trên cả 4 bản đồ (Nông Trại, Làng, Nhà, Đền Cổ) và **vào Hang Động trực tiếp tham chiến** (có Nội tại + Chiêu Chủ Động hồi `3–4` lượt).
  - **Không phải vật nuôi chăn nuôi lấy sản phẩm**, và **bỏ cơ chế "cho thú ăn nông sản lấy buff"** ở giai đoạn này để người chơi không bị rối giữa *máu nông sản* và *nuôi thú*.
- **Hệ thống Chăn Nuôi (Livestock — Gà/Bò/Cừu ngoài chuồng trại):**
  - Nếu sau này phát triển mở rộng Nông Trại, **Chăn Nuôi** là tính năng kinh tế độc lập (mua gà/bò thả chuồng → thu hoạch trứng/sữa bán lấy Vàng), **hoàn toàn không vào Hang Động đánh quái**.

### 8.3. Bảng 8 Thú Cưng Đồng Hành Trong Hang Động (Giữ Nguyên — Đã Vận Hành Ổn Định)

| Thú Cưng | Nội Tại Tự Động | Chiêu Chủ Động (Hồi chiêu) | Kết hợp Role mạnh nhất |
| :--- | :--- | :--- | :--- |
| **🐱 Mèo Cam Mochi** | **Combo chẵn**: lao cào bồi **`-1 DMG`** xuyên né | **Cào Liên Hoàn:** **`-2 DMG`** đơn mục tiêu *(3L)* | Sát Thủ / Xạ Thủ |
| **🐶 Cún Vàng Milo** | **Combo chẵn**: tự hồi **`+1 HP`** quả bị thương | **Sủa Hồi Phục:** **`+2 HP`** & giải Độc/Cháy *(3L)* | Nông Dân / Hộ Vệ |
| **🐱 Mèo Trắng Bông** | Tự cộng **`+8 giây`** mỗi lượt ghép từ | **Ngưng Đọng:** Đóng băng đồng hồ & mở nghĩa VN *(3L)* | Nhạc Công / Màn 16–25 |
| **🐶 Cún Nâu Rex** | Đầu mỗi Wave tặng **`+1 Khiên Thánh`** | **Khiên Trung Thành:** **`+1 Khiên`** & chậm quái `+1L` *(3L)* | Hộ Vệ |
| **🐱 Mèo Xám Luna** | Thắng màn nhận **`+35% Vàng thưởng`** | **Bắt Chuột Vàng:** **`-1 DMG`** & nhặt **`+35G`** *(3L)* | Nông Dân |
| **🐶 Cún Tuyết Shiro** | **Combo chẵn**: đóng băng mục tiêu **`+1 lượt`** | **Hơi Thở Băng Giá:** **`-1 DMG`** & Đóng Băng **toàn sân** *(3L)* | Pháp Sư / Thợ Săn Bẫy |
| **🐱 Mèo Đen Kuro** | Tăng **`+25% Chí Mạng (x2 DMG)`** cho chủ | **Vuốt Xuyên Giáp:** Phá sạch Giáp & **`-2 DMG`** xuyên Kết Giới *(3L)* | Thợ Rèn / Sát Thủ |
| **🐶 Hắc Khuyển Shadow** | **Combo chia hết cho 3**: quét **`-1 DMG` toàn sân** | **Xé Toạc Bóng Đêm:** **`-2 DMG` TẤT CẢ quái** *(4L)* | Xạ Thủ / Giả Kim Sư |

---

## 9. Kịch Bản Trận Đấu Trùm Thực Chiến Mẫu (Bản v2.0 — Màn 25 Boss Rồng Đá)

> **Đội hình mẫu:** **Thợ Rèn (`Blacksmith`)** + `3 Củ Dền` (`18 HP`) + **Mèo Đen Kuro** (`+25% Crit`, `Vuốt Xuyên Giáp`) + Túi Hang (`Piercing Arrow`, `Blood Rage Flask`, `Frost Freeze Vial`, `Health Jar`, `Green Antidote`, `Angel Wings Elixir`).
>
> **Wave 5/5:** **🐉 Rồng Đá Cổ Đại** (`25 HP`, `⏱️ 2`, `2 DMG`) + **Đom Đóm Hồi Sinh** (`2 HP`, Ý định `💚 HỒI +1`) + **Vua Sầu Riêng Gai** (`6 HP`, `2 Giáp`, Phản Gai).

1. **Lượt 1 (Mở màn — Khóa mục tiêu hàng sau):**
   - Thấy Ý Định của **Đom Đóm Hồi Sinh** là **`💚 HỒI +1`**, người chơi click chọn thẳng Đom Đóm, bấm chiêu **`Vuốt Xuyên Giáp` của Mèo Kuro** (`-2 DMG`) → hạ Đom Đóm ngay lập tức không tốn lượt ghép từ!
   - Click chọn **Rồng Đá**, ghép đúng `ARCHITECTURE` trong `12s` (**`⚡ QUICK HIT!`**): Thợ Rèn đập `-1 DMG` (Kuro Crit → **`-2 DMG`**, Boss còn `23/25 HP`).
   - *Tích Nộ:* `Combo = 1` → **`+10% Nộ`** (tổng `10%`). **Mục tiêu vẫn khóa nguyên ở Rồng Đá sang lượt sau** *(không bị nhảy về Vua Sầu Riêng!)*.
2. **Lượt 2–4 (Giữ chuỗi `⚔️ CHIẾN Ý BÙNG CHÁY` & Phá Giáp):**
   - Tiếp tục giải đúng liên tiếp lên `Combo 2 → 3 → 4`: từ `Combo 3` trở đi mỗi lượt tích **`+20%` – `+25% Nộ`**, kết hợp bị Boss phun lửa (`+10% Nộ`) giúp thanh Tuyệt Kỹ chạm mốc **`100%`** đúng vào giữa trận đánh Boss!
   - Gặp từ khó `SANCTUARY` chưa chắc nghĩa → bấm **`💡 Xem nghĩa VN (-15G)`** để giữ chuỗi Combo không bị gãy.
   - Khi Boss tụt xuống `≤ 17 HP`, Boss bật **`+2 Giáp Nham Thạch`**.
3. **Lượt 5 (Bung Tuyệt Kỹ Độc Bản `Nhất Chùy Phá Thạch`!):**
   - Thanh Nộ đã đầy **`100%`** → bấm **`⚡ NHẤT CHÙY PHÁ THẠCH`** (không tốn lượt ghép từ): Thợ Rèn đập vỡ sạch cả `2 Giáp` Boss và giáng **`-6 DMG`** (`-4` gốc + `-2` thưởng phá giáp!) thẳng vào Rồng Đá, đồng thời cường hóa búa **`+1 DMG`** trong 2 lượt kế!
4. **Lượt 6 (Cao Trào — Pha Ngắt Chiêu Trùm `≤ 20 Giây`):**
   - Boss tụt xuống `≤ 9 HP`, Ý Định đổi thành **`🔥 BÃO LỬA AoE`**! Banner đỏ bật lên: **`⚠️ Giải đúng trong ≤ 20s để NGẮT CHIÊU!`**
   - Người chơi giải đúng từ `CRAFTSMANSHIP` ở giây thứ `14` → **`⚡ PHÁ CHIÊU BOSS!`** Boss bị **Choáng (`+2L`)**, hủy hoàn toàn Bão Lửa, đồng thời nhận đòn đánh `x2 DMG` kết liễu → **CHIẾN THẮNG MÀN 25!**

---

## 10. Danh Sách Hạng Mục Triển Khai Theo Thứ Tự Ưu Tiên (Action Plan)

### 🔴 Ưu Tiên 1 — Sửa Lỗi & Bổ Sung Tài Nguyên (Bug Fix + Art)
- [ ] **Fix khóa mục tiêu (`BattleStageView.jsx`):** Không reset `targetIdx` về con đầu sau `runMonsterTurn` / `extraTurn` nếu mục tiêu đang chọn vẫn còn sống & không tàng hình.
- [ ] **Fix & siết chặt cơ chế Khiêu Khích (`Taunt`):** Rà soát danh sách quái có `taunt: true`, hiện nhãn `🛡️ TAUNT` rõ trên Canvas, chặn Role Cận Chiến click sang quái hàng sau kèm cảnh báo.
- [ ] **Vẽ model/sprite Bù Nhìn Rơm (`Scarecrow`):** Tạo ảnh pixel Bù Nhìn đứng trước Nông Dân trong `battleVfxCanvas.js` kèm thanh HP riêng & hiệu ứng rung/rơi rơm khi đỡ đòn.

### 🟡 Ưu Tiên 2 — Tinh Chỉnh Nhịp Chiến Đấu & 10 Tuyệt Kỹ Độc Bản
- [ ] **Cập nhật công thức Nộ & `Quick Hit ≤ 15s`:** `+10%` đúng thường, `+20%` từ `Combo ≥ 3`, `+25%` khi `Quick Hit` trong chuỗi Combo; đổi 3 mốc **Danh Hiệu Anh Hùng**.
- [ ] **Cập nhật bộ 10 Tuyệt Kỹ mới (`gameCatalog.js` + `BattleStageView.jsx`):** Đúng bảng Mục 6 — tách rạch ròi Xạ Thủ (AoE mưa tên), Sát Thủ (né 100%, bỏ khiên), Pháp Sư, Thợ Săn Bẫy, Giả Kim Sư, Mục Sư (hồi sinh quả `0 HP`), Thợ Rèn (đập giáp đơn `-6 DMG`), Nông Dân, Hộ Vệ, Nhạc Công.
- [ ] **Thêm nút `💡 Xem nghĩa VN (-15G)`** trừ Vàng trực tiếp trong trận (`HINT_VN_COST = 15`).

### 🟢 Ưu Tiên 3 — Cao Trào Boss & Ôn Từ Sai "Sâu Cây Trồng"
- [ ] **Dự báo ý định quái (`Enemy Intent`)** trên đầu từng quái trong `battleVfxCanvas.js`.
- [ ] **Pha Ngắt Chiêu Trùm (`Boss Interrupt QTE ≤ 20s` / `25s` từ dài)** cho Giun Lửa & Rồng Đá Cổ Đại.
- [ ] **Hệ thống Sâu Cây Trồng (`Vocab Pest`) ngoài Nông Trại:** Gắn từ `NeedReview` lên luống cây trồng để người chơi bấm bắt sâu ôn lại từ từng sai!

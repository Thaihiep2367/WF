# ĐẶC TẢ HIỆU ỨNG CHIẾN ĐẤU PIXELFX & MÀU SẮC (`Pixel2DST`)

> **Nguồn Sprite Sheet Animated (`.png` + `.json` chuẩn `pixelfx.io`):** `Pixel2DST/Effect/Combat/`
> **Ảnh tổng hợp trực quan:** `Model/UI/preview_combat_effects_map.png`
> **Nguyên tắc:** Mỗi Role, mỗi hệ nguyên tố của Pháp Sư và mỗi loài Quái có **hiệu ứng chiến đấu RIÊNG BIỆT khớp đúng vũ khí/kỹ năng**, KHÔNG trùng lặp đơn điệu!

---

## 1. HIỆU ỨNG CHIẾN ĐẤU 5 HERO ROLES (`Effect/Combat/`)

| Role | Kỹ Năng & Hiệu Ứng Riêng | Màu Chủ Đạo | File Sprite Sheet (`Effect/Combat/`) |
| :--- | :--- | :--- | :--- |
| **🧑‍🌾 Nông Dân (Farmer)** | **Đâm / Chọt thẳng tới** bằng cây chĩa (+ Hồi máu Combo ×2, +25% Vàng) | Xanh lá / Vàng đất | `Spear-thrust` *(chọt thẳng tới — xoay/định hướng thẳng hoặc file thrust từ `pixelfx.io/effects/`)* + `Heal/heal-aoe.png`, `Coin/coin-spin.png` |
| **🏹 Xạ Thủ (Archer)** | **Bắn mũi tên bay ngang** (+ Mũi tên thứ 2 khi nổ Chí Mạng) | Xanh lá / Vàng | `Arrow/arrow-original.png` (Crit: `Arrow/arrow-toxic-green.png`) |
| **🗡️ Sát Thủ (Assassin)** | **Chém 2 nhát liên hoàn (Double Slash)** bóng đêm | Tím đậm / Hồng neon | `Sword slash/sword-slash-arcane-violet.png` + `sword-slash-neon-pink.png` |
| **🛡️ Hộ Vệ (Paladin)** | **Nhát kiếm đơn uy lực** + **Dựng Khiên Thánh đỡ 100% đòn** | Vàng kim rực rỡ | `Sword slash/sword-slash-golden-hour.png` + `Shield/shield-block.png` |
| **🧙 Pháp Sư — 🔥 Lửa (20%)** | **Cầu lửa thiêu đốt** (-1 HP cuối lượt) | Đỏ / Cam lửa | `Fire/fireball.png` |
| **🧙 Pháp Sư — ⚡ Điện (20%)** | **Tia sét đánh lan** sang 1 quái kế bên (-1 HP) | Xanh điện / Trắng | `Lightning-strike/chain-lightning.png` |
| **🧙 Pháp Sư — 🌿 Thảo (20%)** | **Ánh sáng thảo mộc hồi +1 HP** cho nông sản | Xanh lục ngọc | `Heal/heal-aoe.png` |
| **🧙 Pháp Sư — ❄️ Băng (20%)** | **Thương băng làm chậm** (+1 `⏱️` lượt quái) | Xanh băng | `Frost/ice-lance.png` |
| **🧙 Pháp Sư — ✨ Phép Thường (20%)** | **Đạn năng lượng phép thuần** (+1 DMG xuyên giáp) | Tím Arcane | `Arcane/arcane-missiles.png` |

---

## 2. HIỆU ỨNG CHIẾN ĐẤU 12 LOÀI QUÁI, BIẾN THỂ MÀU & BOSS RỒNG ĐÁ

| Quái Vật | Kiểu Đánh & Hiệu Ứng | Màu Chủ Đạo | File Sprite Sheet (`Effect/Combat/`) |
| :--- | :--- | :--- | :--- |
| **Skeleton Swordsman** | Cận chiến **chém kiếm đơn** + bật Khiên Khiêu Khích | Bạc / Xanh thép | `Sword slash/sword-slash-glacial-blue.png` + `Shield/shield-block.png` |
| **Slime (Thường)** | Nhảy **húc dậm đất** cơ bản | Vàng nâu | `Ground-slam/ground-slam.png` |
| **Slime / Frog / Skull (Băng)** | **Bắn băng / Gai băng** làm chậm cắt 5–10s | Xanh băng | `Frost/snowflake-burst.png`, `Frost/ice-spikes.png`, `Frost/icicle-fall.png` |
| **Frog (Thường)** | Cận chiến **quất lưỡi siêu nhanh** (`⏱️ 1`) | Xanh lá | `Sword slash/sword-slash-toxic-green.png` |
| **Cave Spider / Quái Độc** | **Phun vũng axit độc** (-1 HP lượt sau) | Xanh độc | `Toxic/toxic-puddle.png` |
| **Explosive Shroom** | **Phát nổ bom AoE** (2 DMG toàn bộ 3 quả) | Đỏ cam rực | `Explosion/small-explosion.png` + `Nuke/nuke.png` |
| **Ghost (3 màu)** | **Khói tàng hình** ẩn thân + tia ma thuật | Xám khói / Băng / Hồng | `Smoke/smoke-bomb.png` (+ `Frost/frost-nova-glacial-blue.png` / `Arcane/arcane-missiles-neon-pink.png`) |
| **Jellyfish (2 màu)** | **Giật sốc điện phản đòn** khi bị đánh cận chiến | Xanh điện / Tím | `Lightning-strike/zap-hit.png` + `Lightning-strike/thunderclap.png` |
| **Eye** | **Bắn tia laser tầm xa** xuyên Bù Nhìn & làm mờ gợi ý | Tím / Xanh | `Arcane/arcane-beam.png` |
| **Wisp** | **Vòng sáng hồi máu** (+1 HP cho đồng minh yếu nhất) | Xanh ngọc | `Heal/heal-aoe.png` |
| **Flying Skull (4 màu)** | **Lao thiên thạch từ trên không** theo màu hệ | Cam / Băng / Độc / Tím | `Fire/meteor.png`, `Frost/icicle-fall.png`, `Fire/meteor-toxic-green.png`, `Fire/meteor-arcane-violet.png` |
| **Shadow Mage** | **Phép thuật bóng tối xoáy hút** che ẩn 1 ký tự ô chữ | Tím đen | `Implosion/implosion.png` + `Lightning-strike/lightning-strike-arcane-violet.png` |
| **🐉 BOSS Rồng Đá Cổ Đại** | **4 Chiêu Đa Hiệu Ứng:**<br>1. Thổi Lửa Rồng<br>2. Địa Chấn Nham Thạch<br>3. Giáp Nham Thạch (70%/35%)<br>4. Lốc Lửa & Thiên Thạch Cuồng Nộ (<40%) | Đỏ Nham Thạch / Cam / Vàng | 1. `Fire/fire-breath.png`<br>2. `Ground-slam/ground-slam.png` + `Explosion/plasma-explosion.png`<br>3. `Shield/shield-block.png` + `Lightning-strike/charge-up.png`<br>4. `Fire/fire-tornado.png` + `Fire/meteor.png` + `Nuke/nuke.png` |

---

## 3. HIỆU ỨNG VFX KHI SỬ DỤNG 24 VẬT PHẨM CHIẾN ĐẤU (`Effect/Combat/`)

| Nhóm Vật Phẩm | Các Món Áp Dụng | Hiệu Ứng VFX Bung Ra Trên Sân Đấu |
| :--- | :--- | :--- |
| **Hồi Máu / Hồi Sinh** | `Small Health Potion`, `Health Jar`, `Sparkling Tonic`, `Angel Wings Elixir` | `Heal/heal-aoe.png` (+ `Lightning-strike/charge-up.png` vàng rực cho Tier **SS**) |
| **Giải Độc / Thanh Tẩy** | `Green Antidote` | `Rain/rain-glacial-blue.png` (mưa thanh tẩy xóa sạch độc/cháy) |
| **Bom Nổ / Axit / Xuyên Giáp** | `Crimson Fire Bomb`, `Toxic Acid Flask`, `Piercing Arrow` | `Nuke/nuke.png` (Bom), `Toxic/toxic-puddle.png` (Axit), `Arrow/arrow-toxic-green.png` (Xuyên giáp) |
| **Đóng Băng / Thời Gian** | `Frost Freeze Vial`, `Void Hourglass`, `Espresso Shot`, `Orange Haste Vial` | `Frost/blizzard-vortex.png` (Đóng băng), `Lightning-strike/charge-up.png` (Tăng tốc/Đóng băng 60s) |
| **Khống Chế / Soi Ma / Khiên** | `Iron Bear Trap`, `True Sight Eye`, `Turtle Shell Shield`, `Iron Thorn Ring` | `Ground-slam/ground-slam.png` (Bẫy sập), `Arcane/arcane-beam-golden-hour.png` (Soi ma), `Shield/shield-block.png` (Khiên/Phản đòn) |
| **Học Từ / OP / Vàng / Troll** | `Ancient Hint Scroll`, `Master Quill & Ink`, `Blood Rage Flask`, `Emerald Gold Ring`, `Empty Water Vial`, `Spotted Mushroom`, `Mystery Pink Berry` | `Arcane/arcane-missiles-golden-hour.png` (Giải từ), `Lightning-strike/lightning-strike-neon-pink.png` (Cuồng nộ ×3), `Coin/coin-spin.png` (×2 Vàng), `Smoke/smoke-bomb.png` (Troll/Random) |

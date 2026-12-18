# 🛡️ KẾ HOẠCH LƯU TIẾN TRÌNH SERVER (FULL CLOUD SAVE) & ĐĂNG NHẬP DUY NHẤT (SINGLE SESSION)

> **Mục tiêu:**
> 1. **Server là nguồn lưu trữ duy nhất (Single Source of Truth):** Mọi tiến trình chơi của từng tài khoản (Nông Trại, 4 Kho Vật Lý, 11 Chức Vụ, 8 Thú Cưng, 20 Cổ Vật & Gacha, Nội Thất Nhà Chính, 25 Màn Hang Động, 100 Từ Vựng & 38 Quái Vật) đều được lưu bền vững trên **PostgreSQL + Redis** — đăng nhập ở bất kỳ máy/trình duyệt nào cũng nhận lại đúng 100% dữ liệu.
> 2. **Cơ chế Đăng Nhập Duy Nhất (Single Active Session):** Chống đăng nhập trùng, chống ghi đè dữ liệu & chống nhân đôi vật phẩm (item dupe) bằng kiểm soát phiên tập trung trên Server (`JWT sid + PostgreSQL + Redis + Heartbeat`).

---

## 1. Phân Tích Hiện Trạng & Khoảng Trống Cần Lấp (Gap Analysis)

Qua kiểm tra thực tế mã nguồn `2_OOP_CSharp_IN4211`, `3_BackEnd_IN4533` và `1_FrontEnd_IN4529`:

| Nhóm dữ liệu tiến trình | Đã lưu trên PostgreSQL? | Đang chỉ nằm ở `localStorage`? | Rủi ro hiện tại |
| :--- | :---: | :---: | :--- |
| Tài khoản, Mật khẩu PBKDF2, JWT, RefreshToken | ✅ Đã có | — | Chưa có bảng quản lý phiên đang online (`active_sessions`), 1 nick mở được nhiều tab/máy cùng lúc |
| Level, EXP, Gold, UnlockedStage, Vị trí X/Y, 16 Ô đất, 100 Từ vựng, SeenMonsters | ✅ Đã có | — | `CHECK` constraint DB thiếu Role `Gundam`; `RolePrices` Backend chỉ mới có 5/11 Role |
| **4 Kho Vật Lý chính xác** (`hotbarSlots`, `chestItems`, `combatBagSlots`, `waterCharges`) | ❌ Chưa | ⚠️ Chỉ có ở Local | Đổi máy sẽ bị mất cách sắp xếp Rương Gỗ & Túi 8 Ô |
| **Thú Cưng** (`unlockedPets`, `activePet`, `petBuffed`) | ❌ Chưa | ⚠️ Chỉ có ở Local | Đổi máy bị mất thú cưng đã mua |
| **Cổ Vật & Gacha** (`collectibles`, `gachaPity`, `houseCollectibles`) | ❌ Chưa | ⚠️ Chỉ có ở Local | Đổi máy mất toàn bộ 20 cổ vật & pity Gacha |
| **Trang Trí Nhà Chính** (`houseDecor`, `decorInventory`) | ❌ Chưa | ⚠️ Chỉ có ở Local | Đổi máy mất toàn bộ nội thất đã bày |
| **Sổ Hiệu Ứng & Khu Vực Hiện Tại** (`seenEffects`, `currentZone`) | ❌ Chưa | ⚠️ Chỉ có ở Local | Không nhớ đang đứng ở Nhà / Làng / Đền Cổ |

---

## 2. Chốt Chính Sách "Chỉ 1 Tài Khoản Được Đăng Nhập Trên 1 Server"

Cần phân biệt rõ **3 chế độ thực thi** (kiến trúc bên dưới hỗ trợ **cả 3 chế độ** chỉ qua 1 biến cấu hình `SessionPolicy:Mode` trong `appsettings.json` / `.env.prod`):

| Chế độ (`SessionPolicy:Mode`) | Cách hoạt động | Trạng thái HTTP khi trùng | Phù hợp khi |
| :--- | :--- | :---: | :--- |
| **`SingleSessionPerAccount_KickOld`** *(Khuyên dùng)* | **1 tài khoản chỉ có 1 phiên online.** Đăng nhập từ máy mới sẽ **tự động đá phiên cũ** (thu hồi JWT/RefreshToken cũ ngay lập tức). | Phiên cũ nhận `401 SESSION_REPLACED` | Trải nghiệm tốt nhất (quên đăng xuất ở máy cũ vẫn vào máy mới chơi ngay được, tuyệt đối không dupe đồ). |
| **`SingleSessionPerAccount_BlockNew`** | **1 tài khoản chỉ có 1 phiên online.** Nếu tài khoản đang online (heartbeat còn hạn 60s), **chặn đăng nhập mới** cho tới khi phiên cũ Đăng xuất hoặc hết hạn. | Máy mới nhận `409 ACCOUNT_ALREADY_ONLINE` | Muốn khóa chặt không cho ai chen vào khi nick đang chơi. |
| **`SingleAccountPerServer_GlobalLock`** | **Toàn bộ 1 Server tại 1 thời điểm chỉ cho ĐÚNG 1 tài khoản duy nhất đăng nhập** (tài khoản khác muốn vào phải đợi người hiện tại Đăng xuất hoặc hết timeout 60s). | Người thứ 2 nhận `423 SERVER_OCCUPIED` | Chế độ máy chủ cá nhân / demo chấm bài 1 người chơi duy nhất trên 1 VPS. |

---

## 3. Kiến Trúc Lưu Tiến Trình & Kiểm Soát Phiên (Sequence Flow)

```mermaid
sequenceDiagram
    participant C1 as Thiết bị A (Trình duyệt cũ)
    participant C2 as Thiết bị B (Trình duyệt mới)
    participant API as ASP.NET Core 10 API + SingleSessionMiddleware
    participant RD as Redis (Cache phiên + TTL 90s)
    participant PG as PostgreSQL 16 (Dữ liệu bền vững)

    C1->>API: POST /api/auth/login (user, pass)
    API->>PG: Verify PBKDF2 + Kiểm tra chính sách phiên
    API->>PG: INSERT/UPSERT active_sessions (sid = S1) + Revoke token cũ
    API->>RD: SET wf:session:user:{uid} = S1 (EX 90)
    API-->>C1: 200 OK { accessToken(sid=S1), refreshToken, fullSnapshot, stateVersion }

    loop Mỗi 25s (Heartbeat) & Khi thay đổi tiến trình (Cloud Save)
        C1->>API: PUT /api/player/cloud-state (Bearer S1, stateVersion, stateJson)
        API->>RD: Kiểm tra sid == S1? (Khớp!) -> Gia hạn TTL 90s
        API->>PG: UPDATE hero_profiles & player_cloud_states (WHERE state_version = v -> v+1)
        API-->>C1: 200 OK { stateVersion: v+1 }
    end

    Note over C2,API: Thiết bị B đăng nhập cùng tài khoản (Chế độ KickOld)
    C2->>API: POST /api/auth/login (user, pass)
    API->>PG: Cập nhật active_sessions -> sid = S2, thu hồi toàn bộ refresh_tokens cũ
    API->>RD: SET wf:session:user:{uid} = S2 (EX 90)
    API-->>C2: 200 OK { accessToken(sid=S2), refreshToken, fullSnapshot mới nhất }

    Note over C1,API: Thiết bị A gửi request tiếp theo với token cũ S1
    C1->>API: POST /api/auth/heartbeat hoặc PUT /api/player/cloud-state (Bearer S1)
    API->>RD: Đối chiếu sid (S1 != S2) -> TỪ CHỐI NGAY!
    API-->>C1: 401 Unauthorized { errorCode: "SESSION_REPLACED" }
    C1->>C1: Dừng Auto-Save, xóa Token, quay về màn Đăng Nhập + Hiện thông báo!
```

---

## 4. Thiết Kế Chi Tiết 4 Tầng Triển Khai

### Tầng 1 — Cơ Sở Dữ Liệu PostgreSQL (`3_BackEnd_IN4533/database/`)
Tạo script migration tự chạy an toàn (`05_cloud_save_and_single_session.sql` + tích hợp vào `Program.cs` lúc khởi động):

1. **Cập nhật bảng `hero_profiles`:**
   - Mở rộng ràng buộc `CHECK (role IN (... , 'Gundam'))` đủ **11 Chức Vụ**.
2. **Tạo bảng `player_cloud_states` (Lưu 100% tiến trình mở rộng có khóa chống ghi đè):**
   ```sql
   CREATE TABLE IF NOT EXISTS player_cloud_states (
       user_id           UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       state_version     BIGINT NOT NULL DEFAULT 1,        -- Optimistic Concurrency chống ghi đè bản cũ
       state_json        JSONB  NOT NULL DEFAULT '{}'::jsonb, -- hotbarSlots, chestItems, combatBagSlots, waterCharges, pets, collectibles, houseDecor, houseCollectibles, gachaPity, seenEffects, currentZone
       updated_at_utc    TIMESTAMPTZ NOT NULL DEFAULT NOW()
   );
   ```
3. **Tạo bảng `active_sessions` (Quản lý phiên đăng nhập duy nhất bền vững kể cả khi Redis restart):**
   ```sql
   CREATE TABLE IF NOT EXISTS active_sessions (
       user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       session_id         UUID NOT NULL,
       username           VARCHAR(32) NOT NULL,
       device_label       VARCHAR(128) NOT NULL DEFAULT 'Web Browser',
       ip_address         VARCHAR(64)  NOT NULL DEFAULT '',
       created_at_utc     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
       last_heartbeat_utc TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
       expires_at_utc     TIMESTAMPTZ  NOT NULL
   );
   CREATE INDEX IF NOT EXISTS ix_active_sessions_heartbeat ON active_sessions (last_heartbeat_utc DESC);
   ```

---

### Tầng 2 — Domain & Application C# (`2_OOP_CSharp_IN4211`)
1. **Cập nhật `HeroRole` & `GameCatalogs`:**
   - Thêm đầy đủ `Trapper`, `Alchemist`, `Cleric`, `Blacksmith`, `Bard`, `Gundam` vào `HeroRole`, `RolePrices`, và `RoleLoadoutSpecification`.
2. **Nâng cấp `JwtTokenService` (`SecurityAndCaching.cs`):**
   - Gắn thêm claim **`sid`** (`session_id`) vào JWT Access Token khi đăng ký, đăng nhập và refresh token.
3. **Thêm `ISessionManager` (Kết hợp Redis + PostgreSQL Fallback):**
   - `AcquireSessionAsync(userId, username, device, ip)`:
     - Kiểm tra `SessionPolicy:Mode`:
       - Nếu `GlobalLock`: kiểm tra có phiên active nào của `otherUserId != userId` còn heartbeat `< 90s` không → nếu có, ném `ServerOccupiedException` (**HTTP 423**).
       - Nếu `BlockNew`: kiểm tra chính `userId` có phiên active còn heartbeat `< 90s` không → nếu có, ném `AccountAlreadyLoggedInException` (**HTTP 409**).
       - Nếu `KickOld`: ghi đè `session_id` mới + thu hồi toàn bộ `refresh_tokens` cũ của `userId`.
   - `ValidateSessionAsync(userId, sessionId)`: tra cứu O(1) trên Redis (fallback PostgreSQL nếu cache miss), trả `true/false`.
   - `TouchHeartbeatAsync(userId, sessionId)`: gia hạn `last_heartbeat_utc` & Redis TTL `90s`.
   - `RevokeSessionAsync(userId, sessionId)`: xóa khỏi Redis & `active_sessions` + thu hồi `refresh_tokens` khi Logout.
4. **Thêm `CloudStateCommandHandler`:**
   - `SaveCloudStateAsync(userId, SaveCloudStateDto)`:
     - Kiểm tra **`expectedVersion == current.StateVersion`** (chống tab cũ ghi đè bản lưu mới hơn — nếu lệch trả `409 STATE_VERSION_CONFLICT` để client tải lại snapshot mới nhất!).
     - Trong cùng 1 Transaction: cập nhật `player_cloud_states.state_json` + đồng bộ các trường lõi (`gold`, `exp`, `level`, `role`, `unlocked_stage`, `unlocked_roles_json`, `pos_x/y/facing`, `farm_plots`, `vocabProgress`) vào bảng quan hệ để dữ liệu luôn khớp 100% cho cả báo cáo SQL lẫn API!
   - Cập nhật `SnapshotBuilder.BuildAsync` trả kèm `stateVersion` và `cloudState` vào `PlayerSnapshotDto`.

---

### Tầng 3 — API Middleware & Endpoints (`WordFarm.API`)
1. **Thêm `SingleSessionMiddleware.cs` (chạy ngay sau `UseAuthentication()` & trước `UseAuthorization()`):**
   - Bỏ qua các endpoint `[AllowAnonymous]` (`/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`, `/api/shop/catalog`, `/swagger`).
   - Với mọi endpoint cần đăng nhập: trích `sub` + `sid` từ `HttpContext.User` → gọi `ISessionManager.ValidateSessionAsync`.
   - Nếu không hợp lệ → trả ngay **HTTP `401`** chuẩn RFC 9457 (`code: "SESSION_REPLACED"`).
2. **Bổ sung 3 Endpoint mới trong `GameControllers.cs`:**
   - `POST /api/auth/logout` (`[Authorize]`): Lưu nốt trạng thái + xóa `active_sessions` + thu hồi `refresh_tokens`.
   - `POST /api/auth/heartbeat` (`[Authorize]`): Giữ phiên sống mỗi 25s & trả `{ active: true, serverUtc }`.
   - `PUT /api/player/cloud-state` (`[Authorize]`): Lưu toàn bộ tiến trình tài khoản có kiểm tra `stateVersion`.
3. **Nâng cấp `POST /api/auth/refresh`:**
   - Chỉ cấp Access Token mới nếu `refresh_token` chưa bị thu hồi **VÀ** thuộc đúng `session_id` đang active (đảm bảo phiên bị đá không thể tự refresh sống lại!).

---

### Tầng 4 — FrontEnd Đồng Bộ Cloud & Xử Lý Đá Phiên (`1_FrontEnd_IN4529`)
1. **Chế độ Cloud-First trong `wordFarmApi.js`:**
   - Thêm hàm **`scheduleCloudSave(profile, immediate = false)`**:
     - Hành động nhỏ (di chuyển, sắp xếp túi): gom nhóm **Debounce 1.5 giây** rồi gọi `PUT /api/player/cloud-state`.
     - Hành động quan trọng (thu hoạch, mua/bán Shop, quay Gacha, đặt/gỡ nội thất, cho thú cưng ăn, thắng/thua Hang Động, bấm Đăng xuất): **Flush lưu ngay lập tức (`immediate = true`)**!
   - Lưu `stateVersion` trong bộ nhớ; mỗi lần `PUT /api/player/cloud-state` thành công sẽ cập nhật `stateVersion = res.stateVersion`.
   - Khi `login` hoặc `restoreSession` từ Server thành công: lấy 100% dữ liệu từ Server (`snapshot` + `cloudState`) để dựng trạng thái game — **không để `localStorage` cũ ghi đè Server**.
2. **Heartbeat & Logout sạch trong `App.jsx` + `apiClient.js`:**
   - Khi đang đăng nhập Server online: chạy `setInterval` gọi `POST /api/auth/heartbeat` mỗi **25 giây**.
   - Bổ sung listener `pagehide` / nút **Đăng Xuất**: flush cloud-save lần cuối rồi gọi `POST /api/auth/logout` (dùng `fetch(..., { keepalive: true })` khi đóng tab để giải phóng slot đăng nhập nhanh).
   - Trong `apiClient.js` Response Interceptor:
     - Nếu bắt được `401` kèm `errorCode === 'SESSION_REPLACED'` (hoặc `423 SERVER_OCCUPIED`):
       - **Hủy ngay mọi timer Auto-Save & Heartbeat**.
       - Xóa `wf_access_token` / `wf_refresh_token`.
       - Bắn sự kiện `window.dispatchEvent(new CustomEvent('wf:session-kicked', { detail }))` → `App.jsx` lập tức đưa về màn hình Đăng Nhập và hiện hộp thoại thông báo rõ nguyên nhân!
3. **Hiển thị trạng thái đồng bộ trên HUD (góc nhỏ gọn):**
   - `☁️ Đã lưu Server` (xanh lá) / `🔄 Đang đồng bộ...` (vàng) / `⚠️ Mất kết nối Server` (đỏ).

---

## 5. Lộ Trình Triển Khai (4 Bước — Gọn & An Toàn)

- **Bước 1 — Database & Domain (`3_BackEnd_IN4533` + `WordFarm.Domain`):**
  - Thêm SQL migration (`player_cloud_states`, `active_sessions`, thêm `'Gundam'` vào `hero_profiles`).
  - Cập nhật `HeroRole`, `ActiveSession`, `PlayerCloudState` entities & repositories.
- **Bước 2 — Session Manager & Middleware (`WordFarm.Infrastructure` + `WordFarm.API`):**
  - Cài đặt `SingleSessionService` (PostgreSQL + `IMemoryCache`/Redis) hỗ trợ đủ 3 mode qua `SessionPolicy:Mode`.
  - Gắn `sid` vào JWT, gắn `SingleSessionMiddleware`, thêm `logout` & `heartbeat` endpoints.
- **Bước 3 — Full Cloud Save API (`WordFarm.Application` + `GameControllers.cs`):**
  - Thêm `PUT /api/player/cloud-state` với kiểm tra `stateVersion` + trả full `cloudState` trong `GET /api/player/snapshot`.
- **Bước 4 — FrontEnd Sync & Kiểm Thử 2 Trình Duyệt (`wordFarmApi.js`, `apiClient.js`, `App.jsx`):**
  - Đấu auto-save debounce + flush ngay + heartbeat 25s + popup thông báo khi bị đá/chặn phiên.
  - **Checklist test thực tế:**
    1. Đăng nhập tài khoản A trên Chrome → trồng cây, mua thú cưng, đặt nội thất, quay Gacha, thắng 1 màn Hang → F5 / đổi sang Edge đăng nhập lại → **đủ 100% tiến trình**.
    2. Mở song song 2 tab/2 trình duyệt cùng đăng nhập → kiểm chứng đúng chế độ đã chọn (đá tab cũ / chặn tab mới / khóa toàn server).
    3. Tắt tab đột ngột hoặc bấm Đăng Xuất → xác nhận phiên được giải phóng đúng hạn và không mất dữ liệu vừa chơi.

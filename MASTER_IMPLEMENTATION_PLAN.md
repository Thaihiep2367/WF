# KẾ HOẠCH TRIỂN KHAI TỔNG THỂ DỰ ÁN 3 MÔN HỌC (`Pixel2DST`)

> **Tài liệu nguồn đối chiếu (100% bám sát giáo trình trong `3_mon/`, không tự suy diễn):**
> - **Môn 1 — FrontEnd (`IN4529`):** Chương 01 (HTML5), Chương 02 (Kiến trúc 5 File CSS + `rem`), Chương 03 (JS hiện đại + DOM/Canvas), Chương 04 (React 18 Components/Hooks), Chương 05 (Axios Clean API Client + Interceptors), Chương 06 (Build & Deploy).
> - **Môn 2 — OOP C# (`IN4211`):** Chương 01–02 (4 trụ cột OOP, Encapsulation, SOLID, 5 Design Patterns), Chương 03 (Clean Architecture 4 lớp & REST API chuẩn `EduHub`), Chương 04 (EF Core + PostgreSQL), Chương 05 (Security: Password Hashing + JWT + RefreshToken), Chương 06 (xUnit Unit & Integration Tests).
> - **Môn 3 — BackEnd (`IN4533`):** Chương 01–02 (`IN4533-Ch02`, `backend_architecture_plan.html`, `openapi.json`: Request Lifecycle 6 trạm, PostgreSQL 3NF + Index + `FOR UPDATE` chống Race Condition, Cache-Aside, RFC 9457 Problem Details, Rate Limiting, Scalar/Swagger OpenAPI, Docker Compose).
> - **Tài liệu thiết kế Game `Pixel2DST`:** `GAME_DESIGN_MEMORY.md`, `HERO_ROLES_AND_SKILLS.md`, `ITEMS_AND_CROPS.md`, `MONSTER_SKILLS_AND_STAGES.md`, `COMBAT_EFFECTS_SPEC.md`, `UI_UX_BLUEPRINT.md`, `OOP_USE_CASES.md`.

---

## 1. CẤU TRÚC THƯ MỤC CHUẨN 3 MÔN TRONG `Pixel2DST/`

```text
Pixel2DST/
├── WordFarmPixel2D.sln                         # Solution .NET 8 nối chung OOP (Môn 2) & BackEnd (Môn 3), không trùng code
├── TRACEABILITY_MOCKUP_3_MON.html              # Bản Mockup HTML có Sidebar + Content truy vết chi tiết 3 môn (tới từng file & số dòng!)
│
├── 1_FrontEnd_IN4529/                          # [MÔN 1: FRONT-END — IN4529]
│   ├── index.html                              # Chương 01: HTML5 ngữ nghĩa + font pixel
│   ├── package.json & vite.config.js           # Chương 06: Vite + React 18 + Axios
│   ├── public/assets/                          # 100% Pixel Art thật (Hero2D, Monster2D, TemplateObject, CaveRef, UI, Effect)
│   └── src/
│       ├── styles/                             # Chương 02: Chuẩn 5 File CSS của Thầy
│       │   ├── tokens.css                      #   Design tokens màu gỗ sáng/kem Stardew, bậc Tier D..SS, rem
│       │   ├── base.css                        #   Reset CSS, image-rendering: pixelated, pixel cursors
│       │   ├── layout.css                      #   Khung game responsive, Top Bar, Arena, Bottom Deck
│       │   ├── components.css                  #   100% UI Pixel: Khung Đăng nhập, Cuộn giấy, Sổ sách, Nút bấm
│       │   └── main.css                        #   Điểm nạp @import duy nhất cho 4 file trên
│       ├── services/                           # Chương 05: Ráp API chuẩn Clean với Axios
│       │   ├── apiClient.js                    #   Axios instance + JWT Request Interceptor + 401 Refresh Interceptor
│       │   └── wordFarmApi.js                  #   Toàn bộ hàm gọi API Auth, Farm, Shop, Loadout, Battle, Codex
│       ├── game/                               # Chương 03: JS hiện đại + Canvas 2D Engine
│       │   ├── assetManifest.js                #   Nạp toàn bộ sprite PNG (Hero, Quái, Cây, 24 Vật phẩm, Effect, Số/Chữ pixel)
│       │   ├── farmCanvasEngine.js             #   Bản đồ Nông Trại 2.5D Zoom 3x-4x (WASD, bóng đổ, Y-sorting, 16 ô đất, ô đỏ nhắm)
│       │   ├── battleStageEngine.js            #   Sân khấu 10 Màn Multi-Wave (Hero trái, Quái phải lật ngang, VFX đạn/chém, 60s)
│       │   └── soundFx.js                      #   Web Audio API retro chiptune (gõ phím, thu hoạch, chém, thắng/thua)
│       └── components/                         # Chương 04: React 18 Components (100% Pixel UI!)
│           ├── AuthPixelModal.jsx              #   Khung Đăng ký / Đăng nhập 100% Pixel Art (dùng UI_Buttons & parchment frame)
│           ├── FarmHud.jsx                     #   Player Pill góc trái, 3 nút [B][I][M] góc phải, Stardew Hotbar 1-7
│           ├── ShopPixelModal.jsx              #   Chợ Quê: Tab Hạt giống (5 cây), Tab 24 Vật phẩm (Tier D→SS màu viền), Tab Bán
│           ├── LoadoutStageModal.jsx           #   Chọn 5 Role + 3 Quả Máu (kiểm tra luật cấm) + Chọn 10 Màn (khóa tuần tự)
│           ├── BattleStageView.jsx             #   Top Bar 3 Quả Máu + Sân đấu + Buff/Debuff dưới chân + Ô chữ 60s + Nút Túi [I]
│           ├── MonsterScrollPopup.jsx          #   Popup Cuộn Giấy (scroll_frame.png) hiện lần đầu gặp quái mới
│           ├── BookCodexModal.jsx              #   Menu Cuốn Sách Mở (book_menu_layout.png): 100 Từ vựng, Bộ Quái, 5 Role, Cài đặt
│           └── BattleSummaryModal.jsx          #   Bảng Tổng Kết Xanh/Đỏ (ĐÃ THUỘC ✅ / CẦN ÔN ❌) sau mỗi trận
│
├── 2_OOP_CSharp_IN4211/                        # [MÔN 2: OOP C# — IN4211]
│   ├── WordFarm.Domain/                        # Tầng 1 Clean Arch (KHÔNG phụ thuộc bên ngoài!)
│   │   ├── Entities/                           #   User, HeroProfile, FarmPlot (State), BattleSession (State), MonsterBase (Polymorphism), RefreshToken
│   │   ├── ValueObjects/                       #   CropCatalog (5 cây), CombatItemCatalog (24 món Tier D→SS), StageCatalog (10 màn Multi-Wave)
│   │   ├── Enums/                              #   HeroRole, PlotState, BattleState, ItemTier, MonsterColorTrait, VocabMastery
│   │   ├── Strategies/                         #   IAttackStrategy + 5 chiến lược Role đã cân bằng + AttackStrategyFactory
│   │   ├── Specifications/                     #   ISpecification<T>, RoleLoadoutSpecification (luật cấm 5 Role), BackpackSpec
│   │   ├── Factories/                          #   MonsterFactory (12 quái + biến thể màu + Boss Rồng Đá), CombatItemEffectFactory (24 hiệu ứng)
│   │   ├── Observers/                          #   ICombatObserver (nhật ký & cập nhật tiến trình)
│   │   ├── Exceptions/                         #   DomainException, InvalidRoleLoadoutException, InsufficientGoldException...
│   │   └── Interfaces/                         #   IUserRepository, IHeroRepository, IFarmRepository, IVocabRepository, IBattleRepository, IUnitOfWork, IPasswordHasher, IJwtTokenService
│   ├── WordFarm.Application/                   # Tầng 2 Clean Arch (CHỈ phụ thuộc WordFarm.Domain!)
│   │   ├── Auth/                               #   RegisterCommand, LoginCommand, RefreshTokenCommand (+ Handlers)
│   │   ├── Farm/                               #   InteractFarmPlotCommand, SolvePestQuizCommand, HarvestCropCommand, SavePositionCommand
│   │   ├── Shop/                               #   BuySeedCommand, BuyCombatItemCommand, SellCropCommand
│   │   ├── Loadout/                            #   ChangeHeroRoleCommand, EquipLoadoutCommand
│   │   ├── Battle/                             #   StartBattleStageCommand, SubmitWordAttackCommand, UseCombatItemCommand, ResolveMonsterTurnCommand
│   │   ├── Codex/                              #   GetVocabCodexQuery, RequestHintCommand
│   │   └── DTOs/                               #   Toàn bộ Request/Response DTOs
│   ├── WordFarm.Infrastructure/                # Tầng 3 Clean Arch (EF Core Npgsql, Security, Caching)
│   │   ├── Persistence/                        #   WordFarmDbContext, Repositories (dùng FOR UPDATE), UnitOfWork, DbSeeder
│   │   ├── Security/                           #   Pbkdf2PasswordHasher (có muối), JwtTokenService (HS256 + RefreshToken)
│   │   └── Caching/                            #   CacheAsideService (IMemoryCache / Redis TTL 10 phút cho 100 từ & Catalog)
│   ├── WordFarm.API/                           # Tầng 4 Presentation API (ASP.NET Core 8 Web API)
│   │   ├── Controllers/                        #   AuthController, PlayerController, FarmController, ShopController, BattleController, CodexController
│   │   ├── Middleware/                         #   GlobalExceptionMiddleware (RFC 9457 Problem Details), RateLimit, CORS
│   │   ├── Program.cs                          #   DI Container (AddScoped/AddSingleton chuẩn Câu 5d Đề thi IN4211!), Swagger/Scalar
│   │   └── appsettings.json                    #   ConnectionString PostgreSQL thật + JWT config
│   └── WordFarm.Tests/                         # Chương 06: xUnit Unit Tests (Domain State, Role Bans, 5 Strategies, 24 Items, Auth)
│
└── 3_BackEnd_IN4533/                           # [MÔN 3: BACK-END & CSDL — IN4533]
    ├── database/
    │   ├── 01_schema_full.sql                  #   DDL PostgreSQL chuẩn 3NF (12 bảng + Unique Index + Check + FK + Cascade)
    │   ├── 02_seed_catalogs_and_100_vocab.sql  #   Seed 5 cây, 24 vật phẩm Tier D→SS, 10 màn, & ĐỦ 100 TỪ VỰNG từ vocab_dataset.js!
    │   └── 03_queries_and_locking_demo.sql     #   Truy vấn mẫu ACID Transaction + SELECT ... FOR UPDATE chống Race Condition
    └── docker-compose.yml                      #   PostgreSQL 16 + Redis 7
```

---

## 2. KẾT NỐI CHẶT CHẼ GIỮA 3 MÔN (KHÔNG BỎ QUA BẤT KỲ MẮT XÍCH NÀO)

Mọi hành động trong game đều chạy thông suốt theo chuỗi:
1. **Front-End (`1_FrontEnd_IN4529`):** Bắt sự kiện bàn phím/chuột → gọi `wordFarmApi.js` qua `apiClient.js` (Axios tự đính kèm `Authorization: Bearer <JWT>`).
2. **Back-End API (`2_OOP_CSharp_IN4211/WordFarm.API`):** Qua CORS → Rate Limiter → JWT Auth Middleware → Controller validate DTO → gọi Application Handler.
3. **OOP Clean Architecture (`2_OOP_CSharp_IN4211`):** Application Handler gọi Domain Entity (`FarmPlot`, `HeroProfile`, `BattleSession`), `RoleLoadoutSpecification`, `IAttackStrategy`, `MonsterFactory`, `CombatItemEffectFactory`.
4. **Back-End Persistence (`2_OOP_CSharp_IN4211/WordFarm.Infrastructure`):** Repository thực thi EF Core / PostgreSQL thật (`SELECT ... FOR UPDATE` trong Transaction) + Cache-Aside → trả JSON Response (hoặc lỗi RFC 9457) về Front-End cập nhật Canvas & Pixel UI tức thì!

---

## 3. HIỆU ỨNG CHIẾN ĐẤU PIXEL ART & PIXELFX

- **Hiệu ứng đã có sẵn trong `Pixel2DST/Effect/`:**
  - Bộ 4 sheet đạn & hiệu ứng 16×16 (`Fire`, `Green`, `Purple`, `Water`) cho đòn đánh 5 Role, 5 hệ nguyên tố Pháp Sư, và đòn tấn công 12 loài Quái / Biến thể màu / Boss Rồng Đá.
  - Bộ icon Buff/Debuff (`[VerArc Stash] Basic_Skills_and_Buffs/`) hiển thị dưới chân nhân vật & quái.
  - Bộ `Pixel UI pack 3` + khung góc pixel cho tâm ngắm chọn quái.
- **Tích hợp & mở rộng hiệu ứng từ `pixelfx.io`:**
  - Nếu cần thêm hiệu ứng chém X-Slash (Sát Thủ), Khiên Thánh (Hộ Vệ), hoặc Nộ Địa Chấn (Boss Rồng Đá) từ `pixelfx.io` (cùng format `.png` + `.json` y hệt bộ `Slime`/`Ghost`/`Skull` bạn đã tải), engine `battleStageEngine.js` sẽ hỗ trợ **đọc trực tiếp cả 2 định dạng**: (1) Sprite Sheet 16×16 (`Effect and Bullet 16x16`) và (2) JSON Sprite Sheet chuẩn `pixelfx.io`!
  - Xuất kèm **1 ảnh PNG tổng hợp (`Model/UI/preview_combat_effects_map.png`)** hiển thị rõ từng Hero & từng Quái đi kèm hiệu ứng + màu gì để bạn kiểm tra trực quan.

---

## 4. TIÊU CHUẨN CHẤT LƯỢNG & KIỂM THỬ TRƯỚC KHI BÀN GIAO

1. **Chú thích tiếng Việt đầy đủ từng dòng / khối code** ở cả 3 môn (Front-End, OOP C#, Back-End SQL/API) để phục vụ đọc hiểu & bảo vệ báo cáo KTHP.
2. **100% UI Pixel Art:** Từ màn hình Đăng ký / Đăng nhập, nút bấm, ruy-băng, khung cuộn giấy, sổ cuốn sách, túi đồ, ô chữ cái & số đếm ngược — tuyệt đối không trộn nút web hiện đại hay hình vẽ vector mịn.
3. **Kiểm thử tự động trước khi bàn giao:**
   - Chạy `dotnet build WordFarmPixel2D.sln` & `dotnet test WordFarmPixel2D.sln` (xUnit Pass 100%).
   - Kiểm tra SQL script chuẩn PostgreSQL (đủ 100 từ vựng từ `vocab_dataset.js`, không lỗi cú pháp).
   - Chạy `npm run build` ở `1_FrontEnd_IN4529/` (0 lỗi build) và kiểm tra thực tế trên trình duyệt (Đăng ký/Đăng nhập → Nông trại WASD/trồng cây → Shop → Loadout → Chiến đấu 10 Màn Multi-Wave → Bảng tổng kết & Sổ 100 từ).
4. **Bản Mockup HTML Truy Vết 3 Môn (`TRACEABILITY_MOCKUP_3_MON.html`):**
   - Giao diện **Sidebar (chọn từng tác vụ) + Content (sơ đồ luồng tương tác chi tiết)** ghi rõ **đúng tên file & số dòng code thật** sau khi hoàn thiện code cả 3 môn (ví dụ: Nhấn phím `W` → `farmCanvasEngine.js` dòng X → `wordFarmApi.js` dòng Y → `PlayerController.cs` dòng Z → `SaveWorldPositionCommandHandler.cs` → `hero_profiles`).

---

## 5. LỘ TRÌNH THỰC HIỆN THEO ĐÚNG THỨ TỰ BẠN YÊU CẦU

- **Giai đoạn 1 (Đã hoàn tất ✅):** Đọc toàn bộ giáo trình `3_mon/`, viết & kiểm tra chéo **OOP Use Cases (`OOP_USE_CASES.md`)** + **Kế hoạch tổng thể (`MASTER_IMPLEMENTATION_PLAN.md`)** để bạn duyệt.
- **Giai đoạn 2 (Môn 2 — OOP C# `IN4211`):** Code hoàn chỉnh `WordFarm.Domain`, `WordFarm.Application`, `WordFarm.Tests` (chú thích tiếng Việt từng dòng) + chạy `dotnet test` xanh 100%.
- **Giai đoạn 3 (Môn 3 — Back-End `IN4533`):** Tạo SQL PostgreSQL thật (`01_schema_full.sql`, `02_seed_catalogs_and_100_vocab.sql` từ `vocab_dataset.js`), code `WordFarm.Infrastructure` (EF Core Npgsql, JWT, PasswordHash, Cache-Aside, `FOR UPDATE`) & `WordFarm.API` (Controllers, RFC 9457, Rate Limit, Swagger) + chạy `dotnet build` & test API sống.
- **Giai đoạn 4 (Môn 1 — Front-End `IN4529`):** Dựng React 18 + 5-file CSS + Axios Clean Client + Canvas 2D Stardew Zoom & Battle 10 Màn Multi-Wave + 100% Pixel Art UI (kể cả Đăng ký/Đăng nhập) + PNG tổng hợp hiệu ứng chiến đấu + kiểm tra thực tế chạy mượt.
- **Giai đoạn 5 (Bản Mockup HTML Truy Vết 3 Môn & Kiểm tra cuối):** Tạo `TRACEABILITY_MOCKUP_3_MON.html` (Sidebar + Content trỏ tới **đúng số dòng code thật** của cả 3 môn), rà soát sửa sạch lỗi vặt và bàn giao bản cuối hoàn chỉnh!

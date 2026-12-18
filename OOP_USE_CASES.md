# ĐẶC TẢ USE CASES HƯỚNG ĐỐI TƯỢNG (OOP C# — IN4211) & KIỂM TRA CHÉO (`Pixel2DST`)

> **Căn cứ học phần:** Giáo trình **Phát triển phần mềm hướng đối tượng (IN4211)** — Chương 1–6 (`EduHub` Clean Architecture, SOLID, 5 Design Patterns, Đề kiểm tra IN4211 2026–2027) kết hợp `Word_Farm_Full_UseCases.md`, `Word_Farm_Server_UseCase_Spec.html`, và bộ thiết kế `Pixel2DST`.
> **Mô hình đặc tả 4 cột chuẩn:** `[Tiền điều kiện] → [Hành động Actor] → [Xử lý OOP C# & Clean Architecture] → [Kết quả đầu ra / HTTP Status]`.

---

## PHẦN 1: TỔNG QUAN ACTORS & STATE MACHINES (CHUẨN CÂU 2 ĐỀ THI IN4211)

### 1.1. Danh sách Actor
1. **Guest (Khách chưa đăng nhập):** Thực hiện Đăng ký (`UC-01`), Đăng nhập (`UC-02`).
2. **Player (Người chơi đã xác thực JWT):** Quản lý Nông Trại (`UC-04`→`UC-07`), Giao thương Shop (`UC-08`→`UC-10`), Chuẩn bị Loadout 5 Role (`UC-11`→`UC-12`), Chiến đấu Hang Động 10 Màn Multi-Wave (`UC-13`→`UC-18`), Tra cứu Sổ Bách Khoa 100 Từ (`UC-19`→`UC-20`).
3. **System / Combat Engine (Hệ thống):** Tự động cập nhật đồng hồ 60s/10s, thực thi lượt phản công quái tuần tự, kích hoạt biến thể màu & Boss Rồng Đá, ghi nhận tiến trình học từ vựng vào PostgreSQL.

### 1.2. Hai Sơ Đồ Trạng Thái Thực Thể (Domain State Machines — `private set` + Factory `Create()`)
1. **Thực thể `FarmPlot` (`PlotState`):**
   - `Empty` —[`Till()`]→ `Tilled` —[`Plant(cropKey, nowUtc)`]→ `Growing`
   - `Growing` —[`Water()`]→ `Growing` *(giảm thời gian chín 20%)*
   - `Growing` —[`TriggerPest()`]→ `Pest` *(ngừng đếm giờ)* —[`CurePest()`]→ `Growing`
   - `Growing` —[`CheckMaturity(nowUtc)` khi `nowUtc >= MatureAtUtc`]→ `Harvestable`
   - `Harvestable` —[`Harvest()`]→ `Empty` *(các chuyển trạng thái sai luật ném `InvalidOperationException`!)*
2. **Thực thể `BattleSession` (`BattleState`):**
   - `Preparing` —[`StartWave(waveIndex)`]→ `InProgress`
   - `InProgress` —[`AdvanceWave()` khi hết quái đợt hiện tại & còn đợt sau]→ `InProgress`
   - `InProgress` —[`CompleteVictory()` khi sạch đợt cuối]→ `Victory` *(không thể sửa nữa)*
   - `InProgress` —[`CompleteDefeat()` khi cả 3 quả HP = 0]→ `Defeat` *(không thể sửa nữa)*
   - `InProgress` —[`Retreat()`]→ `Retreated` *(không thể sửa nữa)*

---

## PHẦN 2: CHI TIẾT 20 USE CASES HỆ THỐNG `Pixel2DST`

### NHÓM A: XÁC THỰC & TÀI KHOẢN (AUTH & SESSION — CHƯƠNG 5 IN4211)

#### UC-01: Đăng ký tài khoản mới (`RegisterCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# (Application + Domain + Infrastructure) | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `username` hợp lệ (`3–20` ký tự `a-zA-Z0-9_`), chưa tồn tại trong DB; `password >= 8` ký tự khớp `confirmPassword` | Nhập form Đăng ký trên khung Pixel → bấm `Register` | `RegisterCommandHandler`: kiểm tra `IUserRepository.ExistsByUsernameAsync()`, băm mật khẩu bằng `IPasswordHasher` (PBKDF2/Argon2), gọi `User.Create()`, khởi tạo `HeroProfile.CreateDefault()` (Farmer, Lv.1, 320G, Stage 1) + **16 ô `FarmPlot`** + hạt giống tân thủ trong 1 `IUnitOfWork` Transaction, ký JWT + `RefreshToken`. | `201 Created` + JWT + Snapshot vào thẳng Nông Trại. |
| `username` đã tồn tại (không phân biệt hoa thường) | Bấm `Register` | `ux_users_username_lower` / `ExistsByUsernameAsync() == true` → ném `DuplicateUsernameException`. | `409 Conflict` (RFC 9457 Problem Details). |
| `username` sai định dạng hoặc `password < 8` ký tự hoặc lệch `confirmPassword` | Bấm `Register` | DTO Validator + Domain guard ném `DomainValidationException`. | `400 Bad Request` + thông báo rõ trường bị lỗi. |

#### UC-02: Đăng nhập & Tải tiến trình Cloud (`LoginCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Tài khoản tồn tại, mật khẩu đúng, không vượt Rate Limit (10 lần/phút) | Nhập `username` + `password` trên khung Pixel → bấm `Login` | `LoginCommandHandler`: tìm `User`, xác thực `IPasswordHasher.Verify()`, cấp `AccessToken` (JWT) + `RefreshToken`, nạp toàn bộ `HeroProfile`, 16 `FarmPlot`, `CropInventories`, `BackpackItems`, `SeenMonsters`, `VocabProgress`. | `200 OK` + vào đúng vị trí, số vàng, màn đã mở & vườn cây đang trồng. |
| Sai `username` hoặc sai `password` | Bấm `Login` | Trả thông báo chung (không lộ sai user hay pass để chống dò tài khoản). | `401 Unauthorized` (RFC 9457). |

#### UC-03: Làm mới phiên & Đăng xuất (`RefreshTokenCommand` / `LogoutCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `AccessToken` hết hạn nhưng `RefreshToken` còn hạn & chưa bị thu hồi | Axios Interceptor tự động gọi `/api/auth/refresh` | `RefreshTokenCommandHandler`: kiểm tra `RefreshToken.IsActive`, xoay vòng token mới (`Revoke()` cũ → tạo mới). | `200 OK` + tiếp tục chơi mượt không bị văng ra. |
| Người chơi chủ động đăng xuất | Bấm `Logout` trong Sổ Cuốn Sách | Thu hồi `RefreshToken` trong DB, xóa token phía Client. | `200 OK` + quay về màn hình Đăng nhập Pixel. |

---

### NHÓM B: NÔNG TRẠI 2.5D STARDEW (FARM LOOP — 16 Ô ĐẤT)

#### UC-04: Di chuyển nhân vật & Đồng bộ vị trí (`SaveWorldPositionCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đang ở Nông Trại | Nhấn `W/A/S/D` hoặc phím mũi tên | FrontEnd Canvas cập nhật tọa độ `(x, y, facing)` 60fps kèm va chạm (collision) & Y-sorting; debounce gửi `SaveWorldPositionCommand` lưu tọa độ vào `HeroProfile.WorldStateJson`. | `200 OK`, đăng nhập máy khác vẫn đứng đúng vị trí cũ. |

#### UC-05: Cuốc đất, Gieo hạt & Tưới nước (`InteractFarmPlotCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đứng cạnh ô đất (`PlotState.Empty`), cầm Cuốc (Hotbar `1`) | Bấm `Space`/`E`/Click | `FarmPlot.Till()` chuyển `Empty → Tilled`. | Ô đất đổi sang nền đất cuốc ẩm. |
| Ô đất ở trạng thái `Tilled`, chọn hạt giống (`3–7`) còn số lượng > 0 | Bấm `Space`/`E`/Click | `CropInventory.ConsumeSeed(1)` + `FarmPlot.Plant(cropKey, utcNow)` tính `MatureAtUtc` theo giờ Server (chống hack đồng hồ máy khách!). | `200 OK`, cây hiện giai đoạn mầm & đếm ngược. |
| Ô đất ở trạng thái `Growing`, cầm Bình tưới (Hotbar `2`), chưa tưới | Bấm `Space`/`E`/Click | `FarmPlot.Water()` giảm 20% thời gian lớn còn lại & đánh dấu `IsWatered = true`. | Ô đất tối màu ẩm ướt, cây lớn nhanh hơn. |
| Không đủ hạt giống hoặc thao tác sai trạng thái ô đất | Bấm `Space`/`E` | Domain ném `InvalidOperationException` / `InsufficientStockException`. | `400 Bad Request` / `422 Unprocessable Entity`. |

#### UC-06: Bắt sâu bệnh bằng câu đố từ vựng (`SolvePestQuizCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Ô đất đang ở trạng thái `PlotState.Pest` | Lại gần bấm `E` → trả lời đúng từ tiếng Anh | `FarmPlot.CurePest(utcNow)` phục hồi trạng thái `Growing` & cộng thêm thời gian bị dừng vào `MatureAtUtc`; ghi nhận từ `Mastered`. | `200 OK`, sâu biến mất, cây lớn tiếp. |
| Trả lời sai câu đố bắt sâu | Gửi đáp án sai | Giữ nguyên `PlotState.Pest`, ghi nhận từ `NeedReview`. | `200 OK` (`isCorrect: false`), cho phép thử lại. |

#### UC-07: Thu hoạch nông sản (`HarvestCropCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Ô đất có `DateTime.UtcNow >= MatureAtUtc` (Server tự kiểm tra!) | Lại gần bấm `Space`/`E`/Click | `FarmPlot.Harvest()` chuyển `Harvestable → Empty`; cộng sản lượng (1–2 quả) vào `CropInventory.ProduceQty`, cộng `+10 EXP` cho `HeroProfile`. | `200 OK`, quả bay vào kho nông sản + cập nhật HUD. |
| Cây chưa chín (`UtcNow < MatureAtUtc`) | Cố gọi API thu hoạch sớm | Domain chặn & ném `CropNotMatureException` (chống cheat thời gian!). | `400 Bad Request` báo số giây còn lại. |

---

### NHÓM C: CỬA HÀNG CHỢ QUÊ (SHOP — 5 HẠT GIỐNG & 24 VẬT PHẨM TIER D→SS)

#### UC-08: Mua hạt giống nông sản (`BuySeedCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `HeroProfile.Gold >= CropSpec.SeedPrice * qty` | Mở Quầy Shop (`E`) → Tab Hạt Giống → bấm Mua | Khóa dòng PostgreSQL `SELECT ... FOR UPDATE` chống Race Condition; `HeroProfile.SpendGold()`, `CropInventory.AddSeeds(qty)`. | `200 OK`, trừ vàng & cộng hạt giống tức thì. |
| Không đủ vàng | Bấm Mua | `HeroProfile.SpendGold()` ném `InsufficientGoldException`. | `400 Bad Request` (RFC 9457). |

#### UC-09: Mua 24 Vật Phẩm Balo Chiến Đấu (`BuyCombatItemCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đủ vàng; tổng số loại vật phẩm mang ra trận hợp lệ (`ItemSpec` trong 24 món Tier `D`→`SS`) | Mở Shop → Tab Vật Phẩm (xem Tier màu `D..SS` & kỹ năng tiếng Anh) → bấm Mua | `FOR UPDATE` khóa dòng `hero_profiles`; trừ vàng; cộng số lượng vào `BackpackItem`. | `200 OK`, hiện ngay trong Balo `[I]`. |
| Vượt giới hạn số lượng hoặc không đủ vàng | Bấm Mua | Specification chặn & trả lỗi nghiệp vụ. | `400` / `422`. |

#### UC-10: Bán nông sản thừa lấy vàng (`SellCropCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `CropInventory.ProduceQty >= qty` | Shop → Tab Bán Nông Sản → bấm Bán | `CropInventory.ConsumeProduce(qty)`, `HeroProfile.AddGold(SellGold * qty)`. | `200 OK`, tăng Vàng & cập nhật kho. |

---

### NHÓM D: CHUẨN BỊ CHIẾN ĐẤU (5 ROLE & LUẬT CẤM QUẢ)

#### UC-11: Đổi chức vụ anh hùng (`ChangeHeroRoleCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đang ở Nhà Chính hoặc Bảng Chuẩn Bị trước Cổng Hang | Chọn 1 trong 5 Role (`Farmer`, `Ranger`, `Assassin`, `Paladin`, `Mage`) | `HeroProfile.ChangeRole(newRole)` cập nhật Role, gán `IAttackStrategy` qua `AttackStrategyFactory`, tự động gỡ các quả trong Loadout vi phạm luật cấm của Role mới. | `200 OK`, đổi sprite 8 hướng & hiển thị thẻ cuộn giấy kỹ năng Role. |

#### UC-12: Trang bị 3 ô Nông sản làm Máu & 6 ô Balo (`EquipLoadoutCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Chọn đúng 3 quả có đủ tồn kho thật (`ProduceQty`) & thỏa mãn `RoleLoadoutSpecification` | Bấm chọn 3 quả máu + chọn tối đa 6 vật phẩm từ kho vào Túi chiến đấu | `RoleLoadoutSpecification.IsSatisfiedBy()` kiểm tra: Xạ Thủ cấm Bí Ngô; Sát Thủ cấm Dưa Hấu & max 2 Bí Ngô; Hộ Vệ cấm Cà Chua; Pháp Sư cấm Khoai Tây. Cộng +1 HP cho Quả Tủ của từng Role. | `200 OK`, tính `TotalMaxHp` & sẵn sàng vào Hang. |
| Vi phạm luật cấm Role hoặc quá 2 Bí Ngô (Sát Thủ) hoặc thiếu tồn kho | Cố trang bị quả bị cấm | Specification trả về mã lỗi cụ thể (`ROLE_CROP_BANNED` / `HEAVY_LOAD_EXCEEDED`). | `422 Unprocessable Entity` + rung ô báo đỏ rõ lý do. |

---

### NHÓM E: SÂN KHẤU CHIẾN ĐẤU 10 MÀN MULTI-WAVE (COMBAT ENGINE)

#### UC-13: Khởi tạo màn đấu & Kiểm tra Quái Mới (`StartBattleStageCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `stageNumber <= HeroProfile.UnlockedStage` (thắng màn trước mới mở màn sau!) và Loadout đủ 3 quả hợp lệ | Tới Cổng Hang (`E`) → chọn Màn `1..10` → bấm `Start` | `MonsterFactory` sinh danh sách **Waves (2→4 đợt)** theo bảng `MONSTER_SKILLS_AND_STAGES.md`; đối chiếu `SeenMonsters` trả về danh sách `newMonstersToIntroduce` (để bật Popup Cuộn Giấy đúng 1 lần); rút từ vựng ngẫu nhiên không lặp từ 100 từ; đặt đồng hồ **60 giây**. | `200 OK` + `BattleSession` (`InProgress`) + nền hang HD riêng của màn. |
| Chọn màn chưa mở khóa (`stageNumber > UnlockedStage`) | Cố gửi API vào Màn cao hơn | Domain ném `StageLockedException`. | `403 Forbidden` / `422`. |

#### UC-14: Đánh dấu đã xem Popup Quái Mới (`MarkMonsterSeenCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Popup Cuộn Giấy (`scroll_frame.png`) hiện lần đầu gặp loài quái mới | Bấm `OK` / `Enter` đóng Popup | Lưu `(user_id, monster_code)` vào bảng `seen_monsters` để không hiện lại ở các màn sau. | `200 OK`, bắt đầu đếm giờ 60s. |

#### UC-15: Nộp từ vựng tiếng Anh & Thực thi đòn đánh đa hình (`SubmitWordAttackCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| `BattleSession.State == InProgress`, từ gõ khớp đáp án trong **60 giây** | Gõ phím `A–Z` → bấm `Enter` (hoặc click `ATTACK`) | Tăng `ComboCount`, ghi nhận từ vào `user_vocab_progress = Mastered`; gọi `IAttackStrategy.ExecuteAttack(hero, target, waveMonsters, elapsedSec)` (áp dụng đủ cân bằng: Xạ Thủ `+15% Crit/Carrot`, Sát Thủ tối đa `+1 lượt thưởng/hiệp` khi ≤ `10s/7s/4s`, Hộ Vệ Khiên Thánh Combo×3, Pháp Sư 5 hệ nguyên tố, Nông Dân hồi +1 HP Combo×2). Kiểm tra Giáp Đá, Quái Bay né 50%, Phản Điện Sứa. | `200 OK` + trả về chi tiết `CombatEvents` (hiệu ứng đạn/chém, sát thương, buff/debuff, chuyển Wave tiếp hoặc `Victory`!). |
| Gõ sai chính tả hoặc hết **60 giây** | Bấm `Enter` sai hoặc hết giờ | Reset `ComboCount = 0`, ghi nhận từ `NeedReview`; nếu Sát Thủ gõ sai trong thời gian Thần Tốc → tự thương `-1 HP`; chuyển sang `UC-16` (Quái phản công). | `200 OK` (`isCorrect: false`) + kích hoạt lượt quái. |

#### UC-16: Lượt Quái Vật phản công tuần tự & Kỹ năng theo Màu / Boss (`ResolveMonsterTurnCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Kết thúc đòn của Hero (và không phải lượt thưởng Thần Tốc của Sát Thủ) | Hệ thống tự động xử lý lượt quái | Giảm `CurrentTimer` của tất cả quái sống trong đợt. Quái có `Timer == 0` ra đòn **tuần tự từng con** qua đa hình `MonsterBase.ExecuteTurn()`: kích hoạt kỹ năng gốc + biến thể màu (`glacial-blue` cắt giây, `toxic-green` độc, `neon-pink` hút máu, `arcane-violet` ẩn 1 chữ) + **3 kỹ năng Boss Rồng Đá** (Địa Chấn Thiêu Đốt, Giáp Nham Thạch 70%/35%, Cuồng Nộ <40%). Kiểm tra Bù Nhìn Nông Dân / Khiên Thánh Hộ Vệ (+ phản 1 DMG) / Né 30% Sát Thủ. | `200 OK` + danh sách `MonsterActionEvents` (để FrontEnd chạy hoạt ảnh từng con cách nhau 700ms) + cập nhật HP 3 quả trên thanh trên cùng; nếu 3 quả = 0 → `Defeat`. |

#### UC-17: Sử dụng 1 trong 24 Vật Phẩm Balo trong trận (`UseCombatItemCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đang trong trận `InProgress`, vật phẩm có `Quantity > 0` | Bấm Túi `[I]` → rê chuột xem kỹ năng → bấm chọn (hoặc phím `1–6`) | Trừ 1 số lượng trong DB; gọi `CombatItemEffectFactory.Create(itemCode).Apply(session, target)` thực thi đúng 1 trong **24 hiệu ứng độc nhất** (Tier `D` → `SS`: từ `Empty Water Vial` +2s đến `Piercing Arrow` phá giáp Boss, `Master Quill & Ink` giải đúng 100% từ, `Angel Wings Elixir` hồi sinh 100% 3 quả). | `200 OK` + cập nhật Buff/Debuff icon dưới chân nhân vật/quái ngay lập tức! |

#### UC-18: Kết thúc trận đấu — Thắng / Thua & Mở khóa màn sau (`FinishBattleOutcome`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Quét sạch đợt cuối (`Victory`) | Tự động kích hoạt cuối `UC-15`/`UC-17` | Cộng Vàng (+25% nếu Nông Dân; ×2 nếu bật `Emerald Gold Ring`; +30G nếu giữ `Rusty Bronze Key`), cộng EXP, tăng `UnlockedStage = max(UnlockedStage, stage + 1)` (tối đa 10), lưu `battle_sessions` & `user_vocab_progress`. | Hiện Popup Thắng + **Bảng Tổng Kết Từ Vựng Xanh/Đỏ** (`ĐÃ THUỘC ✅` / `CẦN ÔN ❌`). |
| Cả 3 quả hết máu (`Defeat`) | Tự động kích hoạt cuối `UC-16` | Lưu `battle_sessions (victory=false)` & từ sai vào `NeedReview`. | Hiện Popup Thua + Bảng Từ Cần Ôn + nút Chơi lại / Về Nông Trại. |

---

### NHÓM F: SỔ BÁCH KHOA 100 TỪ VỰNG & GỢI Ý (CODEX — `book_menu_layout.png`)

#### UC-19: Tra cứu Sổ Bách Khoa 100 Từ Vựng (`GetVocabCodexQuery`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đã đăng nhập | Bấm `[B]` hoặc cửa Nhà Chính mở Sổ Cuốn Sách | `GetVocabCodexQueryHandler`: đọc danh sách 100 từ từ **Cache-Aside (TTL 10 phút)** kết hợp `user_vocab_progress` từ PostgreSQL; hỗ trợ phân trang (10 từ/trang) & lọc nhanh (`Tất cả`, `Đã thuộc ✅`, `Cần ôn ❌`, `Trận vừa đấu`). | `200 OK`, hiển thị sạch đẹp trên 2 trang sách mở. |

#### UC-20: Bấm Gợi Ý Tiếng Việt trong trận (`RequestVietnameseHintCommand`)
| Tiền điều kiện | Hành động | Xử lý OOP C# | Kết quả đầu ra |
| :--- | :--- | :--- | :--- |
| Đang giải đố trong trận | Bấm nút `Gợi ý VN [H]` | Trả về `MeaningVi` (nghĩa tiếng Việt chuẩn của quả/nông sản) để người chơi hiểu ngay nếu câu gợi ý tiếng Anh khó (miễn phí tự động mở nếu Pháp Sư đạt Combo ≥ 2). | `200 OK` + hiện nghĩa tiếng Việt ngay cạnh câu gợi ý. |

---

## PHẦN 3: BÁO CÁO TỰ PHÂN TÍCH & KIỂM TRA CHÉO USE CASES (SELF-AUDIT ✅)

Trước khi bắt tay vào code, mình đã tự rà soát chéo toàn bộ 20 Use Cases với **3 giáo trình (`IN4529`, `IN4211`, `IN4533`)** và **bộ thiết kế `Pixel2DST`** — phát hiện & xử lý triệt để **5 điểm dễ sai sót**:

1. **Chống lệch dữ liệu giữa 2 bản cũ (`v15`) và bản mới (`Pixel2DST`):**
   - ✅ Đã đồng bộ **Timer 60s** (thay cho 30s cũ), **16 ô đất** (thay 12 ô cũ), **24 Vật phẩm Tier D→SS** (thay 6 vật phẩm cũ), **12 Quái `Monster2D` + biến thể màu + Boss Rồng Đá 25 HP** (thay Boss Bí Ngô 100 HP cũ), và **3 cân bằng Role** đã duyệt (Sát Thủ max +1 lượt thưởng & né 30%, Xạ Thủ +15% Crit/Cà Rốt, Hộ Vệ Khiên Thánh phản 1 DMG).
2. **Bảo vệ toàn vẹn Domain (chuẩn Câu 1 & Câu 2 Đề thi IN4211):**
   - ✅ Mọi Entity (`HeroProfile`, `FarmPlot`, `BattleSession`, `User`) đều dùng `private set`, constructor `private` (kèm constructor `protected` cho EF Core), factory `static Create(...)`, và hàm chuyển trạng thái ném `InvalidOperationException` khi gọi sai trình tự.
3. **Chiều phụ thuộc Clean Architecture (chuẩn Câu 5b Đề thi IN4211):**
   - ✅ Tuyệt đối **KHÔNG** để `Domain → Infrastructure` hay `Application → Infrastructure`. Mọi truy cập DB/JWT/Hash/Cache đều đi qua Interface đặt trong `Domain` / `Application` và tiêm bằng Dependency Injection (`Program.cs`).
4. **Chống gian lận & Race Condition (chuẩn BackEnd IN4533):**
   - ✅ Thời gian chín cây (`MatureAtUtc`) và mở khóa 10 màn (`UnlockedStage`) kiểm soát 100% ở Server; giao dịch mua/bán dùng **PostgreSQL ACID Transaction + `SELECT ... FOR UPDATE`**; lỗi trả chuẩn **RFC 9457 Problem Details**.
5. **Đủ luồng cho bản HTML Traceability Mockup:**
   - ✅ Mỗi hành động người chơi (từ nhấn `W`, `E`, `A–Z`, `Enter`, `1–6`, `I`, `B`, Đăng ký/Đăng nhập) đều ánh xạ 1-1 tới đúng 1 Component/Engine FrontEnd → 1 API Endpoint BackEnd → 1 Command/Query Handler OOP → 1 Bảng PostgreSQL.

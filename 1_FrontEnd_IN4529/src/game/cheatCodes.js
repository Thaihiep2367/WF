// ============================================================================
// cheatCodes.js — Danh mục Mã Cheat kiểu GTA 5 cho Word Farm Pixel 2D
// Gõ trực tiếp ngoài hội thoại hoặc mở Console phím `~` / nút Mã bí mật (Mobile)
// ============================================================================

export const GTA_CHEAT_CODES = [
  { code: 'HESOYAM',    label: 'HESOYAM',    hint: 'Hồi sức +500 Vàng (1 lần/ngày, đánh dấu UsedCheat)', scope: 'village' },
  { code: 'RAINMAKER',  label: 'RAINMAKER',  hint: 'Gọi mưa rào tưới toàn bộ nông trại',                 scope: 'village' },
  { code: 'SUNNYDAY',   label: 'SUNNYDAY',   hint: 'Trời nắng quang đãng ngay lập tức',                  scope: 'village' },
  { code: 'NIGHTOWL',   label: 'NIGHTOWL',   hint: 'Chuyển sang ban đêm lung linh',                      scope: 'village' },
  { code: 'SPEEDYGONZ', label: 'SPEEDYGONZ', hint: 'Chạy nhanh x1.5 trong 10 phút (Làng/Nông trại)',     scope: 'village' },
  { code: 'MOONJUMP',   label: 'MOONJUMP',   hint: 'Hiệu ứng bước nhảy mặt trăng quanh Làng',            scope: 'village' },
  { code: 'FARMGROW',   label: 'FARMGROW',   hint: 'Thúc cây đang trồng lớn thêm 50% (1 lần/ngày)',      scope: 'village' },
  { code: 'CATRAIN',    label: 'CATRAIN',    hint: 'Mưa mèo & cún pixel siêu dễ thương',                 scope: 'any'     },
  { code: 'BIGHEAD',    label: 'BIGHEAD',    hint: 'Bật/tắt chế độ đầu to hài hước',                     scope: 'village' },
  { code: 'TINYHERO',   label: 'TINYHERO',   hint: 'Bật/tắt chế độ chiến binh tí hon',                   scope: 'village' },
  { code: 'HEROTIME',   label: 'HEROTIME',   hint: 'Hồi đầy 100% Nộ Ulti (Admin/Sandbox)',               scope: 'sandbox' },
  { code: 'GODMODE',    label: 'GODMODE',    hint: 'Bật/tắt Bất tử (Admin/Sandbox)',                     scope: 'sandbox' },
  { code: 'FULLBAG',    label: 'FULLBAG',    hint: 'Tặng gói hạt giống tân thủ (1 lần/tài khoản)',       scope: 'village' },
  { code: 'PIXELPARTY', label: 'PIXELPARTY', hint: 'Pháo hoa + nhạc tiệc toàn bản đồ Co-op!',            scope: 'coop'    },
  { code: 'GOLDRAIN',   label: 'GOLDRAIN',   hint: 'Mưa đồng xu vàng rực rỡ (hiệu ứng vui)',             scope: 'any'     },
  { code: 'UPUPDOWNDOWNLEFTRIGHTLEFTRIGHTBA', label: 'KONAMI CODE', hint: '↑↑↓↓←→←→BA — Hào quang cầu vồng huyền thoại', scope: 'any' },
];

export const KNOWN_CHEAT_STRINGS = GTA_CHEAT_CODES.map(c => c.code);

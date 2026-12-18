// ============================================================================
// villageScene.js — Khu Vực Mới: Làng Cổ (Thị Trấn Bên Sông)
// Load trực tiếp ảnh bản đồ nguyên tấm `village_town_map.png` (36x20 ô @ 48px)
// Dựng đầy đủ 8 công trình (có phiên bản sáng đèn ban đêm), cây cối, hoa cỏ,
// đèn đường tự bật tối, đồ vật thị trấn, Y-sorting 2.5D và va chạm chính xác!
// ============================================================================
import { ROLES, heroSpritePath, heroWalkFramePath } from '../data/gameCatalog';
import { getSprite, renderTimeAndWeatherOverlay } from './worldTilemapRenderer';
import { getAmbientLighting, getWeatherMix } from './worldTimeWeather';
import { getVillageNpcs, NPC_DIR_ROW } from './villageNpcs';
import { getCompanionPetState, renderCompanionPet } from './petCompanion';
import { renderTutorialGuidanceOnCanvas } from './newbieTutorial';
import { getRemotePlayersInZone, drawRemotePlayer } from './remotePlayersRenderer';

export const VILLAGE_COLS = 36;
export const VILLAGE_ROWS = 20;
export const VILLAGE_TILE = 48; // 16px * 3 = 48px chuẩn Pixel Crawler
export const VILLAGE_W = VILLAGE_COLS * VILLAGE_TILE;
export const VILLAGE_H = VILLAGE_ROWS * VILLAGE_TILE;

// Điểm xuất phát khi đi từ lối Tây Map Chính sang Làng Cổ (ngay đầu Cầu Gỗ phía Đông!)
export const VILLAGE_SPAWN_EAST = { x: 33.8, y: 7.15 };
// Tọa độ quay lại Map Chính Nông Trại (lối đi phía Tây ngay cạnh vườn trồng)
export const VILLAGE_RETURN_FARM = { x: 2.3, y: 12.6 };
// Tọa độ trung tâm quảng trường Làng Cổ (dùng cho Dev Tool dịch chuyển)
export const VILLAGE_CENTER = { x: 23.5, y: 7.2 };

export const VILLAGE_MAP_IMG = '/assets/PixelCrawler/CustomBuildings/village_town_map.png?v=1';

const VP = '/assets/VillageProps';
const CB = '/assets/PixelCrawler/CustomBuildings';
const PC_OAK  = '/assets/PixelCrawler/Props/Static/Trees/Model_01/Size_03.png';
const PC_PINE = '/assets/PixelCrawler/Props/Static/Trees/Model_02/Size_03.png';
const PC_VEG  = '/assets/PixelCrawler/Props/Static/Vegetation.png';

// ----------------------------------------------------------------------------
// 1. CÔNG TRÌNH & NHÀ CỬA TRONG LÀNG (đặt gọn trên 7 bãi đất cát & góc Đông Nam)
// - Mỗi công trình có phiên bản ban ngày & ban đêm (nightSrc) tự bật đèn khi tối!
// - footY là hàng chân móng dùng cho Y-sorting 2.5D và collider thân nhà.
// ----------------------------------------------------------------------------
const VILLAGE_BUILDINGS = [
  {
    id: 'cafe', label: '☕ QUÁN CÀ PHÊ LÀNG',
    src: `${VP}/cafe.png`, nightSrc: `${VP}/cafe-night.png`,
    cx: 18.6, footY: 5.35, w: 4.5, h: 4.5,
    box: { x1: 16.55, x2: 20.65, y1: 3.15, y2: 5.25 },
    glow: { dx: 0, dy: -1.1, r: 165 },
  },
  {
    id: 'bakery', label: '🥐 TIỆM BÁNH MÌ',
    src: `${VP}/bakery.png`, nightSrc: `${VP}/bakery-night.png`,
    cx: 30.2, footY: 5.15, w: 3.7, h: 4.6,
    box: { x1: 28.55, x2: 31.85, y1: 3.0, y2: 5.05 },
    glow: { dx: 0, dy: -1.1, r: 150 },
  },
  {
    id: 'flower_shop', label: '🌸 TIỆM HOA & NỘI THẤT',
    src: `${VP}/flower-shop.png`, nightSrc: `${VP}/flower-shop-night.png`,
    cx: 18.8, footY: 11.45, w: 3.7, h: 4.6,
    box: { x1: 17.15, x2: 20.45, y1: 9.25, y2: 11.35 },
    glow: { dx: 0, dy: -1.1, r: 155 },
  },
  {
    id: 'mayor_house', label: '🏠 NHÀ TRƯỞNG LÀNG',
    src: `${VP}/mayor-house.png`, nightSrc: `${VP}/mayor-house-night.png`,
    cx: 26.8, footY: 11.45, w: 3.7, h: 4.6,
    box: { x1: 25.15, x2: 28.45, y1: 9.25, y2: 11.35 },
    glow: { dx: 0, dy: -1.1, r: 150 },
  },
  {
    id: 'cottage_sw', label: '🏡 NHÀ GỖ BÊN CẦU',
    src: `${VP}/town-cottage.png`, nightSrc: `${VP}/town-cottage-night.png`,
    cx: 14.4, footY: 17.55, w: 4.4, h: 4.4,
    box: { x1: 12.4, x2: 16.4, y1: 15.35, y2: 17.45 },
    glow: { dx: 0, dy: -1.1, r: 160 },
  },
  {
    id: 'town_warehouse', label: '📦 NHÀ KHO THỊ TRẤN',
    src: `${VP}/town-warehouse.png`, nightSrc: `${VP}/town-warehouse-night.png`,
    cx: 24.3, footY: 17.55, w: 3.7, h: 4.6,
    box: { x1: 22.65, x2: 25.95, y1: 15.35, y2: 17.45 },
    glow: { dx: 0, dy: -1.1, r: 145 },
  },
  {
    id: 'waterfall_house', label: '🏡 NHÀ VEN THÁC NƯỚC',
    src: `${CB}/main_house_emerald.png?v=2`,
    cx: 4.4, footY: 4.75, w: 4.0, h: 2.8,
    box: { x1: 2.6, x2: 6.2, y1: 3.1, y2: 4.65 },
    glow: { dx: 0, dy: -0.8, r: 140 },
  },
  {
    id: 'east_stall', label: '🛒 QUẦY HÀNG VEN SÔNG',
    src: `${CB}/merchant_stall.png`,
    cx: 33.1, footY: 16.9, w: 2.8, h: 2.4,
    box: { x1: 31.85, x2: 34.35, y1: 15.65, y2: 16.8 },
    glow: { dx: 0, dy: -0.7, r: 115 },
  },
];

// ----------------------------------------------------------------------------
// 2. CÂY CỐI (ĐỒNG BỘ PIXEL CRAWLER NHƯ MAP CHÍNH), BỤI HOA, ĐÈN ĐƯỜNG & ĐỒ VẬT THỊ TRẤN
// ----------------------------------------------------------------------------
const PROP_SPECS = {
  // Cây sồi & cây thông chuẩn Pixel Crawler từ Map Chính (cắt sub-rect pixel-exact)
  tree_green:      { src: PC_OAK,  sx: 0,   sy: 0,   sw: 48, sh: 96, dw: 112, dh: 204, anchorY: 0.90, rx: 0.56, ry: 0.34, solid: true },
  tree_apple:      { src: PC_OAK,  sx: 48,  sy: 0,   sw: 48, sh: 96, dw: 112, dh: 204, anchorY: 0.90, rx: 0.56, ry: 0.34, solid: true },
  tree_autumn:     { src: PC_OAK,  sx: 0,   sy: 96,  sw: 48, sh: 96, dw: 112, dh: 204, anchorY: 0.90, rx: 0.56, ry: 0.34, solid: true },
  tree_pine:       { src: PC_PINE, sx: 52,  sy: 4,   sw: 37, sh: 76, dw: 94,  dh: 180, anchorY: 0.92, rx: 0.52, ry: 0.32, solid: true },
  bush:            { src: PC_VEG,  sx: 5,   sy: 34,  sw: 36, sh: 31, dw: 58,  dh: 50,  anchorY: 0.85, rx: 0.44, ry: 0.26, solid: true },
  wildflowers:     { src: PC_VEG,  sx: 100, sy: 389, sw: 8,  sh: 8,  dw: 22,  dh: 22,  anchorY: 0.80, rx: 0,    ry: 0,    solid: false },
  flower_blue:     { src: PC_VEG,  sx: 100, sy: 421, sw: 8,  sh: 8,  dw: 22,  dh: 22,  anchorY: 0.80, rx: 0,    ry: 0,    solid: false },
  lamppost:        { src: `${VP}/lamppost-classic-off.png`, nightSrc: `${VP}/lamppost-classic-on.png`, w: 0.9, h: 2.6, rx: 0.18, ry: 0.14, solid: true, lamp: true },
  bench_down:      { src: `${VP}/bench-wood-down.png`,      w: 1.8, h: 0.9, rx: 0.72, ry: 0.22, solid: true },
  bench_up:        { src: `${VP}/bench-wood-up.png`,        w: 1.8, h: 0.9, rx: 0.72, ry: 0.22, solid: true },
  bench_left:      { src: `${VP}/bench-wood-left.png`,      w: 0.9, h: 1.8, rx: 0.28, ry: 0.65, solid: true },
  bench_right:     { src: `${VP}/bench-wood-right.png`,     w: 0.9, h: 1.8, rx: 0.28, ry: 0.65, solid: true },
  umbrella_red:    { src: `${VP}/patio-umbrella-red.png`,   w: 1.9, h: 1.9, rx: 0.26, ry: 0.18, solid: true },
  umbrella_mint:   { src: `${VP}/patio-umbrella-mint.png`,  w: 1.9, h: 1.9, rx: 0.26, ry: 0.18, solid: true },
  terrace_table:   { src: `${VP}/terrace-table.png`,        w: 1.0, h: 1.0, rx: 0.34, ry: 0.22, solid: true },
  chair_left:      { src: `${VP}/terrace-chair-left.png`,   w: 0.9, h: 0.9, rx: 0.25, ry: 0.18, solid: true },
  chair_right:     { src: `${VP}/terrace-chair-right.png`,  w: 0.9, h: 0.9, rx: 0.25, ry: 0.18, solid: true },
  flower_buckets:  { src: `${VP}/flower-buckets.png`,       w: 1.7, h: 0.9, rx: 0.65, ry: 0.22, solid: true },
  flower_pot:      { src: `${VP}/flower-pot-red.png`,       w: 0.9, h: 0.9, rx: 0.26, ry: 0.18, solid: true },
  planter_pink:    { src: `${VP}/planter-box-pink.png`,     w: 1.7, h: 0.9, rx: 0.68, ry: 0.20, solid: true },
  planter_red:     { src: `${VP}/planter-box-red.png`,      w: 1.7, h: 0.9, rx: 0.68, ry: 0.20, solid: true },
  round_planter:   { src: `${VP}/round-planter.png`,        w: 0.95, h: 0.95, rx: 0.28, ry: 0.18, solid: true },
  hedge:           { src: `${VP}/hedge.png`,                w: 1.8, h: 0.9, rx: 0.72, ry: 0.22, solid: true },
  mailbox:         { src: `${VP}/mailbox-blue.png`,         w: 0.85, h: 1.65, rx: 0.22, ry: 0.16, solid: true },
  bike_red:        { src: `${VP}/bicycle-red.png`,          w: 1.6, h: 0.85, rx: 0.58, ry: 0.20, solid: true },
  bike_mint:       { src: `${VP}/bicycle-mint.png`,         w: 1.6, h: 0.85, rx: 0.58, ry: 0.20, solid: true },
  crate_stack:     { src: `${VP}/crate-stack.png`,          w: 0.95, h: 1.85, rx: 0.34, ry: 0.22, solid: true },
  wooden_crate:    { src: `${VP}/wooden-crate.png`,         w: 0.95, h: 0.95, rx: 0.34, ry: 0.22, solid: true },
  sign_cup:        { src: `${VP}/sidewalk-sign-cup.png`,    w: 0.85, h: 1.65, rx: 0.22, ry: 0.16, solid: true },
  sign_bread:      { src: `${VP}/sidewalk-sign-bread.png`,  w: 0.85, h: 1.65, rx: 0.22, ry: 0.16, solid: true },
  sign_flower:     { src: `${VP}/sidewalk-sign-flower.png`, w: 0.85, h: 1.65, rx: 0.22, ry: 0.16, solid: true },
  trash_can:       { src: `${VP}/trash-can-park.png`,       w: 0.85, h: 1.65, rx: 0.24, ry: 0.16, solid: true },
};

const VILLAGE_PROPS = [
  // --- ĐÈN ĐƯỜNG CỔ ĐIỂN DỌC CÁC NGÃ TƯ ĐÁ CUỘI (Tự động bật sáng khi tối!) ---
  { k: 'lamppost', x: 13.4, y: 5.9 },
  { k: 'lamppost', x: 22.9, y: 5.9 },
  { k: 'lamppost', x: 29.0, y: 5.9 },
  { k: 'lamppost', x: 13.4, y: 12.1 },
  { k: 'lamppost', x: 22.9, y: 12.1 },
  { k: 'lamppost', x: 28.9, y: 12.1 },
  { k: 'lamppost', x: 18.9, y: 14.3 },
  { k: 'lamppost', x: 28.9, y: 15.8 },
  { k: 'lamppost', x: 7.4,  y: 4.4 },

  // --- SÂN QUÁN CÀ PHÊ (Plot 1 — Top-Center) ---
  { k: 'umbrella_red',  x: 15.4, y: 4.5 },
  { k: 'terrace_table', x: 15.4, y: 5.15 },
  { k: 'chair_right',   x: 14.6, y: 5.15 },
  { k: 'chair_left',    x: 16.1, y: 5.15 },
  { k: 'sign_cup',      x: 21.4, y: 5.3 },
  { k: 'planter_red',   x: 22.2, y: 4.3 },
  { k: 'bench_down',    x: 15.5, y: 3.1 },

  // --- SÂN TIỆM BÁNH MÌ (Plot 2 — Top-Right) ---
  { k: 'sign_bread',    x: 27.9, y: 5.25 },
  { k: 'crate_stack',   x: 27.8, y: 4.1 },
  { k: 'bike_mint',     x: 32.7, y: 5.1 },
  { k: 'planter_pink',  x: 32.8, y: 3.8 },

  // --- SÂN TIỆM HOA LÁ & NỘI THẤT (Plot 3 — Center) ---
  { k: 'flower_buckets', x: 16.0, y: 11.4 },
  { k: 'flower_buckets', x: 21.6, y: 11.4 },
  { k: 'sign_flower',    x: 21.5, y: 10.1 },
  { k: 'planter_pink',   x: 16.1, y: 9.7 },
  { k: 'bench_down',     x: 21.7, y: 8.6 },
  { k: 'round_planter',  x: 15.8, y: 8.3 },
  { k: 'round_planter',  x: 22.2, y: 11.7 },

  // --- SÂN NHÀ TRƯỞNG LÀNG (Plot 4 — Center-Right) ---
  { k: 'mailbox',        x: 25.0, y: 11.7 },
  { k: 'flower_pot',     x: 28.4, y: 11.6 },
  { k: 'hedge',          x: 26.8, y: 8.15 },
  { k: 'bench_down',     x: 26.8, y: 12.05 },

  // --- SÂN NHÀ GỖ BÊN CẦU (Plot 5 — Bottom-Center) ---
  { k: 'bike_red',       x: 16.9, y: 17.35 },
  { k: 'wooden_crate',   x: 11.8, y: 17.2 },
  { k: 'bench_down',     x: 17.3, y: 15.6 },
  { k: 'planter_pink',   x: 11.6, y: 15.7 },
  { k: 'mailbox',        x: 12.1, y: 17.7 },

  // --- SÂN NHÀ KHO THỊ TRẤN (Plot 6 — Bottom-Right) ---
  { k: 'crate_stack',    x: 21.8, y: 17.35 },
  { k: 'wooden_crate',   x: 26.7, y: 17.35 },
  { k: 'wooden_crate',   x: 27.4, y: 17.0 },
  { k: 'trash_can',      x: 27.6, y: 15.2 },
  { k: 'bench_down',     x: 21.8, y: 15.2 },

  // --- GÓC QUẦY HÀNG VEN SÔNG ĐÔNG NAM ---
  { k: 'crate_stack',    x: 31.4, y: 16.9 },
  { k: 'flower_buckets', x: 34.4, y: 17.5 },
  { k: 'wooden_crate',   x: 31.7, y: 17.7 },

  // --- CÔNG VIÊN & KHU DÃ NGOẠI BỜ TÂY (bên Thác Nước & Hồ Tây) ---
  { k: 'mailbox',        x: 6.4,  y: 4.9 },
  { k: 'bench_down',     x: 1.9,  y: 4.9 },
  { k: 'umbrella_mint',  x: 4.2,  y: 12.4 },
  { k: 'terrace_table',  x: 4.2,  y: 13.05 },
  { k: 'chair_right',    x: 3.4,  y: 13.05 },
  { k: 'chair_left',     x: 5.0,  y: 13.05 },
  { k: 'bench_right',    x: 5.7,  y: 11.1 },
  { k: 'wooden_crate',   x: 2.2,  y: 5.5 },
  { k: 'trash_can',      x: 2.3,  y: 11.6 },

  // --- RỪNG CÂY XANH, CÂY TÁO, CÂY LÁ THU & CÂY THÔNG BAO QUANH LÀNG ---
  { k: 'tree_apple',     x: 1.3,  y: 3.4 },
  { k: 'tree_green',     x: 7.4,  y: 3.1 },
  { k: 'tree_pine',      x: 13.9, y: 2.9 },
  { k: 'tree_autumn',    x: 23.0, y: 3.0 },
  { k: 'tree_green',     x: 27.2, y: 2.8 },
  { k: 'tree_apple',     x: 34.2, y: 3.3 },
  { k: 'tree_green',     x: 1.3,  y: 11.2 },
  { k: 'tree_autumn',    x: 1.4,  y: 14.5 },
  { k: 'tree_apple',     x: 3.2,  y: 15.2 },
  { k: 'tree_pine',      x: 11.0, y: 14.9 },
  { k: 'tree_autumn',    x: 10.6, y: 17.8 },
  { k: 'tree_green',     x: 18.0, y: 17.9 },
  { k: 'tree_apple',     x: 21.4, y: 18.2 },
  { k: 'tree_pine',      x: 27.6, y: 18.3 },
  { k: 'tree_green',     x: 34.6, y: 15.2 },
  { k: 'tree_autumn',    x: 32.8, y: 18.5 },
  { k: 'tree_pine',      x: 12.3, y: 9.6 },

  // --- BỤI CÂY & THẢM HOA DẠI VEN ĐƯỜNG / BỜ SÔNG ---
  { k: 'bush',           x: 2.4,  y: 2.6 },
  { k: 'bush',           x: 6.7,  y: 2.5 },
  { k: 'bush',           x: 14.1, y: 4.5 },
  { k: 'bush',           x: 26.8, y: 4.9 },
  { k: 'bush',           x: 33.4, y: 4.6 },
  { k: 'bush',           x: 1.2,  y: 9.5 },
  { k: 'bush',           x: 4.9,  y: 8.5 },
  { k: 'bush',           x: 12.4, y: 10.8 },
  { k: 'bush',           x: 16.0, y: 14.4 },
  { k: 'bush',           x: 25.0, y: 14.3 },
  { k: 'bush',           x: 31.8, y: 14.3 },
  { k: 'bush',           x: 34.8, y: 17.8 },

  // Hoa dại không chặn chân (walkable!) tạo sức sống tự nhiên trên nền cỏ
  { k: 'wildflowers',    x: 3.2,  y: 5.4 },
  { k: 'wildflowers',    x: 6.6,  y: 5.5 },
  { k: 'wildflowers',    x: 8.6,  y: 5.3 },
  { k: 'wildflowers',    x: 15.8, y: 5.8 },
  { k: 'wildflowers',    x: 22.0, y: 5.8 },
  { k: 'wildflowers',    x: 27.6, y: 5.9 },
  { k: 'wildflowers',    x: 15.4, y: 8.0 },
  { k: 'wildflowers',    x: 22.4, y: 9.8 },
  { k: 'wildflowers',    x: 24.8, y: 8.2 },
  { k: 'wildflowers',    x: 28.8, y: 9.6 },
  { k: 'wildflowers',    x: 2.5,  y: 10.2 },
  { k: 'wildflowers',    x: 5.4,  y: 10.4 },
  { k: 'wildflowers',    x: 2.4,  y: 13.8 },
  { k: 'wildflowers',    x: 6.1,  y: 14.2 },
  { k: 'wildflowers',    x: 12.5, y: 14.6 },
  { k: 'wildflowers',    x: 17.8, y: 14.6 },
  { k: 'wildflowers',    x: 22.6, y: 14.5 },
  { k: 'wildflowers',    x: 27.2, y: 14.5 },
  { k: 'wildflowers',    x: 32.5, y: 14.4 },
  { k: 'wildflowers',    x: 34.2, y: 18.2 },
];

// Lazy preload toàn bộ ảnh Làng Cổ: chỉ tải khi người chơi thực sự bước vào Làng Cổ!
let _villagePreloaded = false;
function ensureVillageAssetsPreloaded() {
  if (_villagePreloaded) return;
  _villagePreloaded = true;
  getSprite(VILLAGE_MAP_IMG);
  for (const b of VILLAGE_BUILDINGS) {
    getSprite(b.src);
    if (b.nightSrc) getSprite(b.nightSrc);
  }
  for (const spec of Object.values(PROP_SPECS)) {
    getSprite(spec.src);
    if (spec.nightSrc) getSprite(spec.nightSrc);
  }
}

// Điểm tương tác [F] trước TẤT CẢ 8 công trình trong Làng Cổ, cửa hang & bến câu cá (KHÔNG có Rương trong thị trấn!)
export const VILLAGE_ZONES = [
  { id: 'village_cafe',      label: '[F] ⭐ QUÁN CÀ PHÊ (MÔI GIỚI HERO)',     x: 18.6, y: 5.85,  r: 1.5, color: '#38bdf8' },
  { id: 'village_bakery',    label: '[F] 🌱 TIỆM BÁNH (HẠT GIỐNG & QUẢ)',     x: 30.2, y: 5.7,   r: 1.5, color: '#4ade80' },
  { id: 'village_flower',    label: '[F] 🪑 TIỆM HOA & NỘI THẤT (HỒNG HIỆP)', x: 18.8, y: 12.0,  r: 1.5, color: '#f472b6' },
  { id: 'village_mayor',     label: '[F] 🏠 NHÀ TRƯỞNG LÀNG (SÁCH BÁCH KHOA)', x: 26.8, y: 11.9, r: 1.5, color: '#f59e0b' },
  { id: 'village_cottage',   label: '[F] 🐾 TRẠI THÚ CƯNG (QUẢN GIA KHIÊM)',  x: 14.4, y: 18.0,  r: 1.5, color: '#fb923c' },
  { id: 'village_warehouse', label: '[F] 🏛️ NHÀ KHO CỔ VẬT (NGỌC CHUNG)',     x: 24.3, y: 18.0,  r: 1.5, color: '#eab308' },
  { id: 'village_waterfall', label: '[F] 🧪 DƯỢC PHÒNG THÁC NƯỚC (NGỌC NHƯ)', x: 4.4,  y: 5.25,  r: 1.5, color: '#34d399' },
  { id: 'village_stall',     label: '[F] ⚙️ QUẦY VE CHAI CHIẾN THUẬT',        x: 33.1, y: 17.45, r: 1.5, color: '#ef4444' },
  { id: 'village_cave',      label: '[F] 🕳️ CỬA HANG CỔ PHÍA BẮC',            x: 25.5, y: 2.4,   r: 1.5, color: '#a78bfa' },
  { id: 'village_pier_w',    label: '[F] 🎣 BẾN CÂU CÁ HỒ TÂY',               x: 4.1,  y: 6.4,   r: 1.3, color: '#38bdf8' },
  { id: 'village_pier_e',    label: '[F] 🎣 BẾN CÂU CÁ SÔNG ĐÔNG',            x: 31.3, y: 11.2,  r: 1.3, color: '#38bdf8' },
];

// Lưới địa hình 36x20 khớp pixel trực tiếp với `village_town_map.png` (siết kín bờ nước, hồ, vách đá):
// '.' = đất/cỏ/đường đá/bến gỗ đi được | '=' = cầu gỗ bắc qua sông | '~' = sông/hồ/thác | '#' = vách đá/đá tảng
const VILLAGE_MASK = [
  '##########~~########################', // 0: vách đá Bắc + đỉnh thác nước
  '##########~~~############K##########', // 1: mặt vách đá Bắc + cửa hang cổ (col 25)
  '##.......~~~~......................#', // 2: chân thác & vách đá góc
  '#.......~~~~~~.....................#', // 3: hồ chân thác
  '#.......~~~~~......................#', // 4: sông uốn lượn phía Tây
  '~........~~~~.....................~~', // 5: khúc sông trước cầu trên + sông Đông Bắc
  '~~~~.~~..====..................===~~', // 6: hồ Tây (chừa bến tàu col 4) + bờ cỏ rộng + Cầu Tây Bắc + Cầu Đông
  '~~~~~~...~~~~..................===..', // 7: hồ Tây + đường đất nối Cầu Tây Bắc xuống Công Viên Tây
  '~~~~~~...~~~~...................~~~~', // 8: đáy hồ Tây + đường đất dọc bờ sông Tây
  '##......~~~~~..................~~~~~', // 9: bờ hồ Tây + đường đất rộng (cols 2..7) + sông Tây (cols 8..12)
  '#.......~~~~....................~~~~', // 10: đường đất rộng xuống khu dã ngoại (cols 1..7) + sông Tây
  '#.......~~~~....................~~~~', // 11: khu dã ngoại + lối lên Cầu Tây Nam + sông Tây
  '#.......====...................~~~~~', // 12: Cầu gỗ Tây Nam + bờ sông Đông
  '#.......====....................~~~~', // 13: Cầu gỗ Tây Nam + đường đá trung tâm
  '##.....~~~~~.....................~~~', // 14: sông Tây phía dưới cầu + góc Đông
  '###...~~~~~.........................', // 15: vách đá Tây Nam + sông Tây
  '###..~~~~~..........................', // 16: vách đá Tây Nam + sông Tây
  '##..~~~~~...........................', // 17: khúc sông Tây Nam
  '~~~~~~~~............................', // 18: cửa sông Tây Nam
  '~~~~~~~~###########..########..#####', // 19: vách đá Nam
];

/** Kiểm tra 1 ô (col, row) có bị chặn bởi nước hoặc vách đá không */
function isVillageTileSolid(col, row) {
  if (col < 0 || col >= VILLAGE_COLS || row < 0 || row >= VILLAGE_ROWS) return true;
  const ch = VILLAGE_MASK[row]?.[col] || '.';
  return ch === '~' || ch === '#' || ch === 'K';
}

/** Kiểm tra va chạm vùng chân nhân vật với địa hình, công trình & cây/đồ vật trong Làng Cổ */
export function isVillageBlocked(nx, ny) {
  // Lối Cầu Gỗ phía Đông (khớp đúng mặt ván cầu & đường đất y: 6.75..7.45, không cho lấn ra mép nước trên/dưới!)
  if (nx >= 30.8 && ny >= 6.75 && ny <= 7.45) return false;
  // Chặn chặt mép sông trên/dưới Cầu Gỗ phía Đông để nhân vật không bước xuống nước
  if (nx >= 31.0 && ((ny >= 5.5 && ny < 6.75) || (ny > 7.45 && ny <= 8.6))) return true;
  // Lối Cầu Gỗ phía Tây Bắc (nối Quảng trường sang Nhà Dược Sư Ngọc Như & Công viên Tây) thông thoáng mượt mà!
  if (nx >= 8.2 && nx <= 13.4 && ny >= 5.75 && ny <= 6.75) return false;
  // Lối Cầu Gỗ phía Tây Nam (nối Khu dã ngoại sang Quảng trường) thông thoáng mượt mà!
  if (nx >= 7.2 && nx <= 12.4 && ny >= 11.9 && ny <= 13.45) return false;
  // Đoạn đường đất nối từ Cầu Tây Bắc dọc bờ sông xuống Khu dã ngoại (x: 6.2..7.8, y: 6.5..11.2)
  if (nx >= 6.2 && nx <= 7.8 && ny >= 6.5 && ny <= 11.2) return false;
  // 2 bến gỗ nhỏ (col 4 row 6 và col 31 row 11) cho phép bước ra đứng câu cá
  if (nx >= 3.6 && nx <= 4.7 && ny >= 5.6 && ny <= 6.8) return false;
  if (nx >= 30.6 && nx <= 32.1 && ny >= 10.6 && ny <= 11.6) return false;

  // 1. Va chạm nước & vách đá theo lưới địa hình
  const samples = [
    [nx - 0.28, ny + 0.14],
    [nx + 0.28, ny + 0.14],
    [nx - 0.28, ny + 0.36],
    [nx + 0.28, ny + 0.36],
  ];
  for (const [sx, sy] of samples) {
    if (isVillageTileSolid(Math.floor(sx), Math.floor(sy))) return true;
  }

  // 2. Va chạm thân công trình & nhà cửa
  const px1 = nx - 0.28, px2 = nx + 0.28;
  const py1 = ny + 0.12, py2 = ny + 0.36;
  for (const b of VILLAGE_BUILDINGS) {
    const { x1, x2, y1, y2 } = b.box;
    if (px2 > x1 && px1 < x2 && py2 > y1 && py1 < y2) return true;
  }

  // 3. Va chạm gốc cây, đèn đường, ghế gỗ, thùng hàng & đồ vật cứng
  const fy = ny + 0.24;
  for (const p of VILLAGE_PROPS) {
    const spec = PROP_SPECS[p.k];
    if (!spec || !spec.solid) continue;
    if (Math.abs(nx - p.x) < spec.rx + 0.22 && Math.abs(fy - (p.y - 0.08)) < spec.ry + 0.14) {
      return true;
    }
  }
  return false;
}

export function findNearVillageZone(player) {
  let best = null;
  let bestD = 999;
  for (const z of VILLAGE_ZONES) {
    const d = Math.hypot(player.x - z.x, player.y - z.y);
    if (d <= z.r && d < bestD) {
      best = z;
      bestD = d;
    }
  }
  return best;
}

// Cache độ mờ mượt (alpha 0.36..1.0) khi nhân vật đi ra sau nhà cửa, cây cối hoặc đồ vật trong Làng
const villageFadeMap = new Map();
function stepVillageAlpha(key, occluded, minAlpha = 0.36) {
  const prev = villageFadeMap.get(key) ?? 1;
  const target = occluded ? minAlpha : 1;
  const next = Math.abs(target - prev) < 0.015 ? target : prev + (target - prev) * 0.22;
  villageFadeMap.set(key, next);
  return next;
}

/** Tính toán Camera cho Làng Cổ (dùng chung cho render & chuyển đổi tọa độ click chuột) */
export function getVillageCamera(width, height, player) {
  const scale = Math.max(1.05, Math.min(1.45, width / (VILLAGE_W * 0.72)));
  const viewW = width / scale;
  const viewH = height / scale;
  const cx = viewW >= VILLAGE_W
    ? VILLAGE_W / 2
    : Math.max(viewW / 2, Math.min(VILLAGE_W - viewW / 2, player.x * VILLAGE_TILE));
  const cy = viewH >= VILLAGE_H
    ? VILLAGE_H / 2
    : Math.max(viewH / 2, Math.min(VILLAGE_H - viewH / 2, player.y * VILLAGE_TILE));
  return { scale, viewW, viewH, cx, cy };
}

/** Chuyển tọa độ click chuột trên Canvas sang tọa độ ô thế giới (wx, wy) trong Làng Cổ */
export function screenToVillageWorld(clientX, clientY, canvas, player) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  const { scale, cx, cy } = getVillageCamera(canvas.width, canvas.height, player);
  const wx = (cx + (sx - canvas.width / 2) / scale) / VILLAGE_TILE;
  const wy = (cy + (sy - canvas.height / 2) / scale) / VILLAGE_TILE;
  return { wx, wy, col: Math.floor(wx), row: Math.floor(wy) };
}

/** Vẽ 1 frame hoàn chỉnh của Làng Cổ (bản đồ + nhà cửa + cây cỏ + đồ vật + 4 NPC Y-sort 2.5D + Hero + Ánh sáng/Thời tiết) */
export function renderVillageCanvas(ctx, width, height, state, timeMs) {
  ensureVillageAssetsPreloaded();
  ctx.imageSmoothingEnabled = false;
  const { player, role, worldEnv, nearZone, nearNpc, talkingNpcId, activePet, guideTarget } = state;

  // Zoom vừa mắt chuẩn Stardew Valley, camera bám mượt theo nhân vật trong phạm vi bản đồ 36x20
  const { scale, viewW, viewH, cx, cy } = getVillageCamera(width, height, player);

  const vMin = worldEnv ? (worldEnv.visualMinutes ?? worldEnv.minutes) : 720;
  const mix = worldEnv ? getWeatherMix(worldEnv) : { sunny: 1, cloudy: 0, rain: 0, storm: 0 };
  const amb = worldEnv ? getAmbientLighting(vMin, worldEnv.weather, mix) : { r: 0, g: 0, b: 0, a: 0, nightFactor: 0 };
  const isNightLights = amb.nightFactor > 0.32 || (mix.storm || 0) > 0.45;

  ctx.fillStyle = '#151b18';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  // 1. NỀN BẢN ĐỒ LÀNG CỔ NGUYÊN TẤM PNG
  const mapImg = getSprite(VILLAGE_MAP_IMG);
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, VILLAGE_W, VILLAGE_H);
  } else {
    ctx.fillStyle = '#3c6e47';
    ctx.fillRect(0, 0, VILLAGE_W, VILLAGE_H);
  }

  // 2. HOA DẠI NỀN CỎ (vẽ phẳng dưới chân mọi vật thể để nhân vật đi xuyên tự nhiên)
  for (let fi = 0; fi < VILLAGE_PROPS.length; fi++) {
    const p = VILLAGE_PROPS[fi];
    const spec = (p.k === 'wildflowers' && fi % 2 === 1) ? PROP_SPECS.flower_blue : PROP_SPECS[p.k];
    if (!spec || spec.solid) continue;
    const sp = getSprite(spec.src);
    if (!sp) continue;
    const dw = spec.dw ?? Math.round((spec.w || 1) * VILLAGE_TILE);
    const dh = spec.dh ?? Math.round((spec.h || 1) * VILLAGE_TILE);
    const ay = spec.anchorY ?? 1.0;
    const dx = Math.round(p.x * VILLAGE_TILE - dw / 2);
    const dy = Math.round(p.y * VILLAGE_TILE - dh * ay);
    if (spec.sw && spec.sh) ctx.drawImage(sp, spec.sx, spec.sy, spec.sw, spec.sh, dx, dy, dw, dh);
    else ctx.drawImage(sp, dx, dy, dw, dh);
  }

  // 3. MẶT NƯỚC CHUYỂN ĐỘNG LẤP LÁNH ĐỒNG BỘ NÔNG TRẠI (sóng ngang nhẹ trên mọi ô '~' + thác đổ + bọt chân thác!)
  const waterPhase = timeMs / 520;
  ctx.save();
  for (let row = 0; row < VILLAGE_ROWS; row++) {
    const maskRow = VILLAGE_MASK[row];
    if (!maskRow) continue;
    for (let col = 0; col < VILLAGE_COLS; col++) {
      if (maskRow[col] !== '~') continue;
      const wx = col * VILLAGE_TILE;
      const wy = row * VILLAGE_TILE;
      const drift = Math.sin(waterPhase + col * 0.9 + row * 1.3) * 6;
      const alpha = 0.22 + 0.14 * Math.sin(waterPhase * 1.4 + col * 1.7 + row * 0.8);
      ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
      ctx.fillRect(Math.round(wx + 8 + drift), Math.round(wy + 12 + ((row + col) % 3) * 8), 16, 2.5);
      ctx.fillStyle = `rgba(224, 242, 254, ${(alpha * 0.85).toFixed(2)})`;
      ctx.fillRect(Math.round(wx + 22 - drift * 0.7), Math.round(wy + 30), 11, 2);
    }
  }
  // Dòng thác đổ dọc phía Bắc (col 10..11, row 0..2)
  for (let i = 0; i < 8; i++) {
    const t = ((timeMs / 480 + i * 0.14) % 1);
    const fx = (10.15 + (i % 4) * 0.42) * VILLAGE_TILE;
    const fy = (0.3 + t * 2.25) * VILLAGE_TILE;
    ctx.fillStyle = `rgba(224, 242, 254, ${(0.75 - t * 0.35).toFixed(2)})`;
    ctx.fillRect(Math.round(fx), Math.round(fy), 3, 14);
  }
  // Bọt nước tung trắng ở chân thác phía Bắc
  for (let i = 0; i < 8; i++) {
    const life = ((timeMs / 650 + i * 0.13) % 1);
    const fx = (10.55 + Math.sin(i * 2.1 + life * 4) * 0.72) * VILLAGE_TILE;
    const fy = (2.3 + life * 0.55) * VILLAGE_TILE;
    ctx.fillStyle = `rgba(240, 249, 255, ${((1 - life) * 0.82).toFixed(2)})`;
    ctx.fillRect(Math.round(fx), Math.round(fy), 5, 3);
  }
  ctx.restore();

  // 4. DANH SÁCH Y-SORT 2.5D: NHÀ CỬA + CÂY CỐI + ĐỒ VẬT CỨNG + NHÂN VẬT (tự động làm mờ khi che khuất nhân vật!)
  const hx = player.x * VILLAGE_TILE;
  const hy = player.y * VILLAGE_TILE;
  const heroSortY = player.y + 0.25;
  const isBehindBox = (sortY, dx, dy, dw, dh) =>
    sortY > heroSortY
    && (hx + 18 > dx + 6) && (hx - 18 < dx + dw - 6)
    && (hy + 10 > dy + 6) && (hy - 42 < dy + dh - 4);

  const drawables = [];

  for (const b of VILLAGE_BUILDINGS) {
    drawables.push({
      sortY: b.footY,
      draw: () => {
        const useSrc = (isNightLights && b.nightSrc) ? b.nightSrc : b.src;
        const sp = getSprite(useSrc) || getSprite(b.src);
        if (!sp) return;
        const dw = Math.round(b.w * VILLAGE_TILE);
        const dh = Math.round(b.h * VILLAGE_TILE);
        const dx = Math.round(b.cx * VILLAGE_TILE - dw / 2);
        const dy = Math.round(b.footY * VILLAGE_TILE - dh);
        const alpha = stepVillageAlpha(`b:${b.id}`, isBehindBox(b.footY, dx, dy, dw, dh), 0.36);
        ctx.save();
        // Bóng đổ mềm dưới chân móng nhà
        ctx.fillStyle = `rgba(18, 12, 8, ${(0.25 * alpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(b.cx * VILLAGE_TILE, b.footY * VILLAGE_TILE - 4, dw * 0.46, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        if (alpha < 0.99) ctx.globalAlpha = alpha;
        ctx.drawImage(sp, dx, dy, dw, dh);
        ctx.restore();
      },
    });
  }

  for (let pi = 0; pi < VILLAGE_PROPS.length; pi++) {
    const p = VILLAGE_PROPS[pi];
    const spec = PROP_SPECS[p.k];
    if (!spec || !spec.solid) continue;
    drawables.push({
      sortY: p.y,
      draw: () => {
        const useSrc = (isNightLights && spec.nightSrc) ? spec.nightSrc : spec.src;
        const sp = getSprite(useSrc) || getSprite(spec.src);
        if (!sp) return;
        const dw = spec.dw ?? Math.round((spec.w || 1) * VILLAGE_TILE);
        const dh = spec.dh ?? Math.round((spec.h || 1) * VILLAGE_TILE);
        const ay = spec.anchorY ?? 1.0;
        const dx = Math.round(p.x * VILLAGE_TILE - dw / 2);
        const dy = Math.round(p.y * VILLAGE_TILE - dh * ay);
        const alpha = stepVillageAlpha(`p:${pi}`, isBehindBox(p.y, dx, dy, dw, dh), 0.38);
        ctx.save();
        const shadowRx = p.k.startsWith('tree_') ? 30 : Math.max(8, dw * 0.34);
        const shadowRy = p.k.startsWith('tree_') ? 11 : 5;
        ctx.fillStyle = `rgba(16, 12, 8, ${(0.22 * alpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(p.x * VILLAGE_TILE, p.y * VILLAGE_TILE - 2, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();
        if (alpha < 0.99) ctx.globalAlpha = alpha;
        if (spec.sw && spec.sh) ctx.drawImage(sp, spec.sx, spec.sy, spec.sw, spec.sh, dx, dy, dw, dh);
        else ctx.drawImage(sp, dx, dy, dw, dh);
        ctx.restore();
      },
    });
  }

  // 4b. 4 NPC CƯ DÂN TỰ DI CHUYỂN TRONG LÀNG CỔ (Y-sort cùng nhà cửa, cây cối & nhân vật chính!)
  const villageNpcs = getVillageNpcs();
  for (let ni = 0; ni < villageNpcs.length; ni++) {
    const npc = villageNpcs[ni];
    drawables.push({
      sortY: npc.y + 0.25,
      draw: () => {
        const nx = npc.x * VILLAGE_TILE;
        const ny = npc.y * VILLAGE_TILE;
        const stepBob = npc.moving ? Math.abs(Math.sin(npc.walkPhase * 1.6)) * 2.2 : 0;

        // Vòng sáng tương tác dưới chân NPC khi người chơi đứng gần
        if (nearNpc && nearNpc.id === npc.id && !talkingNpcId) {
          const ringPulse = 0.5 + 0.35 * Math.sin(timeMs / 240);
          ctx.save();
          ctx.strokeStyle = npc.def.accentColor || '#fde047';
          ctx.globalAlpha = ringPulse;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(nx, ny + 14, 21, 9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Bóng đổ mềm dưới chân NPC
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(nx, ny + 14, npc.moving ? 14 : 15, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Hạt bụi nhỏ khi NPC đang sải bước
        if (npc.moving) {
          const dustPhase = ((timeMs + ni * 170) % 340) / 340;
          ctx.save();
          ctx.globalAlpha = 0.45 * (1 - dustPhase);
          ctx.fillStyle = '#e7d2a7';
          const dr = Math.max(1.5, 3.2 * (1 - dustPhase));
          ctx.fillRect(Math.round(nx - 8 - dustPhase * 6), Math.round(ny + 12 - dustPhase * 3), Math.round(dr * 2), Math.round(dr * 1.4));
          ctx.restore();
        }

        // Vẽ frame pixel-art từ sprite sheet 96x128 (6 cột x 4 hàng @ 16x32)
        const sheet = getSprite(npc.def.sheet);
        if (sheet) {
          const row = NPC_DIR_ROW[npc.dir] ?? 0;
          const col = npc.moving
            ? (Math.floor(npc.walkPhase) % 4)
            : (4 + (Math.floor(timeMs / 560 + ni * 1.3) % 2));
          const dw = 42;
          const dh = 84;
          ctx.drawImage(
            sheet,
            col * 16, row * 32, 16, 32,
            Math.round(nx - dw / 2), Math.round(ny + 15 - dh - stepBob),
            dw, dh,
          );
        }
      },
    });
  }

  // Thú cưng đồng hành đi theo chủ trong Làng Cổ (Y-sort tự nhiên cùng NPC & nhà cửa!)
  if (activePet) {
    const petSt = getCompanionPetState();
    drawables.push({
      sortY: petSt.y + 0.22,
      draw: () => renderCompanionPet(ctx, VILLAGE_TILE, timeMs, activePet),
    });
  }

  // Hero nằm trong cùng danh sách Y-sort để đi sau mái nhà/tán cây & đi trước mặt tiền cực tự nhiên!
  drawables.push({
    sortY: heroSortY,
    draw: () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 14, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const hasWalk = Boolean(ROLES[role]?.walkFrames);
      const stepBob = player.moving ? Math.abs(Math.sin(timeMs / 88)) * (hasWalk ? 2.5 : 5.5) : 0;
      const walkSrc = (player.moving && hasWalk)
        ? heroWalkFramePath(role, player.facing, Math.floor(timeMs / 115) % 4)
        : null;
      const rotSp = getSprite(heroSpritePath(role, player.facing));
      const walkSp = walkSrc ? getSprite(walkSrc) : null;
      const sp = walkSp || rotSp;
      if (sp) {
        if (walkSp) {
          const baseW = (rotSp && rotSp.naturalWidth > 0) ? rotSp.naturalWidth : 32;
          const baseH = (rotSp && rotSp.naturalHeight > 0) ? rotSp.naturalHeight : 32;
          const dw = Math.round(60 * (sp.naturalWidth / baseW));
          const dh = Math.round(60 * (sp.naturalHeight / baseH));
          ctx.drawImage(sp, Math.round(hx - dw / 2), Math.round(hy - 14 - dh / 2 - stepBob), dw, dh);
        } else {
          ctx.drawImage(sp, hx - 30, hy - 44 - stepBob, 60, 60);
        }
      }
    },
  });

  drawables.sort((a, b) => a.sortY - b.sortY);
  for (const item of drawables) item.draw();

  // 4b2. HÀO QUANG ĐÈN ĐƯỜNG & CỬA SỔ PHÁT SÁNG RỰC RỠ KHI TRỜI TỐI / GIÔNG BÃO!
  const glowStrength = Math.max(amb.nightFactor || 0, (mix.storm || 0) * 0.65);
  if (glowStrength > 0.18) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flick = Math.sin(timeMs / 170) * 0.06;
    const gAlpha = Math.min(0.95, glowStrength * 1.05 + flick);
    for (const p of VILLAGE_PROPS) {
      const spec = PROP_SPECS[p.k];
      if (!spec?.lamp) continue;
      const lx = p.x * VILLAGE_TILE;
      const ly = (p.y - 2.15) * VILLAGE_TILE;
      const rad = 115 + Math.sin(timeMs / 210 + p.x) * 8;
      const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
      grad.addColorStop(0, `rgba(255, 244, 180, ${(0.85 * gAlpha).toFixed(2)})`);
      grad.addColorStop(0.32, `rgba(251, 191, 36, ${(0.42 * gAlpha).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of VILLAGE_BUILDINGS) {
      if (!b.glow) continue;
      const bx = (b.cx + b.glow.dx) * VILLAGE_TILE;
      const by = (b.footY + b.glow.dy) * VILLAGE_TILE;
      const rad = b.glow.r * 0.78;
      const grad = ctx.createRadialGradient(bx, by, 6, bx, by, rad);
      grad.addColorStop(0, `rgba(254, 240, 138, ${(0.34 * gAlpha).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4c. BIỂN TÊN & BONG BÓNG THOẠI CỦA 4 NPC (vẽ phía trên lớp vật thể để luôn rõ ràng dễ đọc)
  for (const npc of villageNpcs) {
    const nx = npc.x * VILLAGE_TILE;
    const ny = npc.y * VILLAGE_TILE;
    const isNear = nearNpc && nearNpc.id === npc.id;
    const isTalking = talkingNpcId === npc.id;

    // Biển tên đầy đủ của NPC phía trên đầu
    ctx.save();
    ctx.font = 'bold 10px monospace';
    const nameText = npc.def.name;
    const nw = Math.ceil(ctx.measureText(nameText).width) + 18;
    const tagX = Math.round(nx - nw / 2);
    const tagY = Math.round(ny - 62);
    ctx.fillStyle = isNear || isTalking ? 'rgba(30, 20, 10, 0.94)' : 'rgba(18, 16, 14, 0.80)';
    ctx.fillRect(tagX, tagY, nw, 17);
    ctx.strokeStyle = isNear || isTalking ? (npc.def.accentColor || '#fde047') : 'rgba(255, 241, 200, 0.42)';
    ctx.lineWidth = isNear || isTalking ? 1.6 : 1;
    ctx.strokeRect(tagX, tagY, nw, 17);
    // Chấm màu nhận diện vai trò
    ctx.fillStyle = npc.def.accentColor || '#fde047';
    ctx.fillRect(tagX + 4, tagY + 5, 5, 7);
    ctx.fillStyle = isNear || isTalking ? '#fef9c3' : '#f5f0e1';
    ctx.textAlign = 'left';
    ctx.fillText(nameText, tagX + 12, tagY + 12);

    // Bong bóng thoại ngắn tự hiện khi NPC đang dạo làng
    if (npc.bubbleText && !isTalking) {
      const fade = npc.bubbleTimer < 0.45 ? npc.bubbleTimer / 0.45 : 1;
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      ctx.font = 'bold 9.5px monospace';
      const bw = Math.ceil(ctx.measureText(npc.bubbleText).width) + 16;
      const bx = Math.round(nx - bw / 2);
      const by = tagY - 25;
      ctx.fillStyle = 'rgba(255, 248, 228, 0.96)';
      ctx.fillRect(bx, by, bw, 19);
      ctx.strokeStyle = '#5c3a21';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, 19);
      // Đuôi tam giác chỉ xuống NPC
      ctx.fillStyle = 'rgba(255, 248, 228, 0.96)';
      ctx.beginPath();
      ctx.moveTo(nx - 4, by + 19);
      ctx.lineTo(nx + 4, by + 19);
      ctx.lineTo(nx, by + 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2c180a';
      ctx.textAlign = 'center';
      ctx.fillText(npc.bubbleText, nx, by + 13);
    }

    // Biểu tượng cảm xúc (♥) bay nhẹ sau khi trò chuyện
    if (npc.emote) {
      const lift = (1.8 - npc.emoteTimer) * 8;
      ctx.globalAlpha = Math.min(1, npc.emoteTimer * 1.4);
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fb7185';
      ctx.fillText(npc.emote, nx, tagY - 8 - lift);
    }
    ctx.restore();
  }

  // 5. BIỂN CHỈ DẪN NHẸ NGAY ĐẦU CẦU GỖ PHÍA ĐÔNG (HƯỚNG VỀ NÔNG TRẠI)
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 320);
  const exitX = 34.5 * VILLAGE_TILE;
  const exitY = 6.45 * VILLAGE_TILE;
  ctx.save();
  ctx.fillStyle = 'rgba(26, 18, 12, 0.84)';
  ctx.fillRect(exitX - 58, exitY - 22, 116, 20);
  ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(exitX - 58, exitY - 22, 116, 20);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VỀ NÔNG TRẠI ➡', exitX, exitY - 9);
  ctx.restore();

  // Bạn bè Co-op đang ở cùng trong Làng Cổ Bên Sông
  const remoteVillageFriends = getRemotePlayersInZone('village');
  for (const rp of remoteVillageFriends) {
    drawRemotePlayer(ctx, rp, VILLAGE_TILE, timeMs);
  }

  // Nhãn tương tác [F] khi đứng gần NPC (ưu tiên nói chuyện!) hoặc các công trình trong Làng Cổ
  const promptTarget = (!talkingNpcId && nearNpc)
    ? { label: `[F] 💬 NÓI CHUYỆN: ${nearNpc.def.name.toUpperCase()}`, color: nearNpc.def.accentColor || '#fde047' }
    : (!talkingNpcId ? nearZone : null);

  if (promptTarget) {
    ctx.save();
    ctx.font = 'bold 11px monospace';
    const tw = ctx.measureText(promptTarget.label).width + 18;
    const lx = hx - tw / 2;
    const ly = hy - 64;
    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    ctx.fillRect(lx, ly, tw, 22);
    ctx.strokeStyle = promptTarget.color || '#fde047';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(lx, ly, tw, 22);
    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.fillText(promptTarget.label, hx, ly + 15);
    ctx.restore();
  }

  ctx.restore();

  // 6. DÙNG CHUNG 100% HỆ THỐNG THỜI TIẾT & NGÀY/ĐÊM Y HỆT MAP CHÍNH
  // (Tia nắng God-rays + bướm + bóng mây/gió/lá bay + đục lỗ ánh sáng đèn đường & cửa tiệm ban đêm + mưa 2 tầng vòng nước kép + sét phân nhánh!)
  if (worldEnv) {
    const cam = {
      scale,
      cx,
      cy,
      viewW,
      viewH,
      camX: cx - viewW / 2,
      camY: cy - viewH / 2,
    };
    const villageLights = [];
    const lampFlick = Math.sin(timeMs / 130) * 5;
    for (const p of VILLAGE_PROPS) {
      const spec = PROP_SPECS[p.k];
      if (spec?.lamp) {
        villageLights.push({ wx: p.x, wy: p.y - 1.9, r: 125 + lampFlick });
      }
    }
    for (const b of VILLAGE_BUILDINGS) {
      if (b.glow) {
        villageLights.push({ wx: b.cx + b.glow.dx, wy: b.footY + b.glow.dy, r: b.glow.r });
      }
    }
    renderTimeAndWeatherOverlay(ctx, width, height, cam, player, worldEnv, timeMs, {
      worldW: VILLAGE_W,
      worldH: VILLAGE_H,
      mapCols: VILLAGE_COLS,
      mapRows: VILLAGE_ROWS,
      tileSize: VILLAGE_TILE,
      lights: villageLights,
    });
  }

  if (guideTarget) {
    renderTutorialGuidanceOnCanvas(ctx, width, height, { scale, cx, cy }, player, guideTarget, VILLAGE_TILE, timeMs);
  }

  // Banner tên khu vực góc trên-trái
  ctx.fillStyle = 'rgba(22, 28, 20, 0.88)';
  ctx.fillRect(14, 14, 238, 34);
  ctx.strokeStyle = '#84cc16';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 238, 34);
  ctx.fillStyle = '#ecfccb';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('🏘️ LÀNG CỔ BÊN SÔNG', 24, 35);
}

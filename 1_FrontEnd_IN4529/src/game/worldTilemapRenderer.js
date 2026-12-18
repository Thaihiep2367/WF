// ============================================================================
// worldTilemapRenderer.js — Trình vẽ Tilemap Canvas 60fps từ Pixel Crawler Pack
// Hỗ trợ: Multi-layer terrain, nước & thác nước động, Y-sorting cây/nhà/Hero,
// vật thể động (lửa trại, khói, lò rèn), Zone Banner & Mini-map trực quan.
// ============================================================================

import {
  MAP_COLS, MAP_ROWS, TILE_SIZE, TILE, WORLD_DATA,
  INTERACT_ZONES, hash2D, getZoneAt, GROUND_IMAGE, GROUND_MASK, WORLD_W, WORLD_H,
} from './worldTilemapData';
import { getAmbientLighting, getWeatherMix } from './worldTimeWeather';

const ASSET_BASE = '/assets/PixelCrawler';

const SHEETS = {
  floors:    `${ASSET_BASE}/Tilesets/Floors_Tiles.png`,
  water:     `${ASSET_BASE}/Tilesets/Water_tiles.png`,
  walls:     `${ASSET_BASE}/Tilesets/Wall_Tiles.png`,
  dungeon:   `${ASSET_BASE}/Tilesets/Dungeon_Tiles.png`,
  farm:      `${ASSET_BASE}/Props/Static/Farm.png`,
  veg:       `${ASSET_BASE}/Props/Static/Vegetation.png`,
  rocks:     `${ASSET_BASE}/Props/Static/Rocks.png`,
  treeOak:   `${ASSET_BASE}/Props/Static/Trees/Model_01/Size_03.png`,
  treePine:  `${ASSET_BASE}/Props/Static/Trees/Model_02/Size_03.png`,
  bWalls:    `${ASSET_BASE}/Structures/Buildings/Walls.png`,
  bRoofs:    `${ASSET_BASE}/Structures/Buildings/Roofs.png`,
  bProps:    `${ASSET_BASE}/Structures/Buildings/Props.png`,
  bonfire:   `${ASSET_BASE}/Structures/Stations/Bonfire/Bonfire_01-Sheet.png`,
  fire:      `${ASSET_BASE}/Structures/Stations/Bonfire/Fire_01-Sheet.png`,
  smoke:     `${ASSET_BASE}/Structures/Stations/Bonfire/Smoke-Sheet.png`,
  furnace:   `${ASSET_BASE}/Structures/Stations/Furnace/Stone_01-Sheet.png`,
  workbench:       `${ASSET_BASE}/Structures/Stations/Workbench/Workbench.png`,
  merchantNpc:     `${ASSET_BASE}/Npc/Merchant_Idle-Sheet.png`,
  customHouse:     `${ASSET_BASE}/CustomBuildings/main_house_emerald.png?v=2`,
  customWarehouse: `${ASSET_BASE}/CustomBuildings/warehouse_barn.png?v=1`,
  customShop:      `${ASSET_BASE}/CustomBuildings/merchant_stall.png`,
  fxRain:          '/assets/Effect/Combat/Rain/rain.png',
  fxRainStorm:     '/assets/Effect/Combat/Rain/rain-glacial-blue.png',
  fxLightning:     '/assets/Effect/Combat/Lightning-strike/lightning-strike.png',
  ground:          GROUND_IMAGE,
};

const imgCache = new Map();
export function getSprite(src) {
  if (!src) return null;
  if (!imgCache.has(src)) {
    const im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  const im = imgCache.get(src);
  return im.complete && im.naturalWidth > 0 ? im : null;
}

// Preload toàn bộ tileset ngay khi module được nạp
Object.values(SHEETS).forEach(getSprite);

// Danh sách tọa độ cắt chuẩn 16px từ Pixel Crawler Pack (đã kiểm chứng pixel-exact)
const PROP_DEFS = {
  oak_green:     { sheet: 'treeOak',   sx: 0,   sy: 0,   sw: 48, sh: 96, dw: 126, dh: 230, anchorY: 0.90 },
  oak_yellow:    { sheet: 'treeOak',   sx: 48,  sy: 0,   sw: 48, sh: 96, dw: 126, dh: 230, anchorY: 0.90 },
  oak_autumn:    { sheet: 'treeOak',   sx: 0,   sy: 96,  sw: 48, sh: 96, dw: 126, dh: 230, anchorY: 0.90 },
  pine_teal:     { sheet: 'treePine',  sx: 4,   sy: 4,   sw: 37, sh: 76, dw: 102, dh: 196, anchorY: 0.92 },
  pine_emerald:  { sheet: 'treePine',  sx: 52,  sy: 4,   sw: 37, sh: 76, dw: 102, dh: 196, anchorY: 0.92 },
  pine_forest:   { sheet: 'treePine',  sx: 4,   sy: 84,  sw: 37, sh: 76, dw: 102, dh: 196, anchorY: 0.92 },
  pine_bright:   { sheet: 'treePine',  sx: 52,  sy: 84,  sw: 37, sh: 76, dw: 102, dh: 196, anchorY: 0.92 },
  stump:         { sheet: 'treeOak',   sx: 193, sy: 10,  sw: 14, sh: 22, dw: 38,  dh: 56,  anchorY: 0.85 },

  bush_sm:       { sheet: 'veg',       sx: 2,   sy: 5,   sw: 29, sh: 29, dw: 54,  dh: 54,  anchorY: 0.85 },
  bush_md:       { sheet: 'veg',       sx: 5,   sy: 34,  sw: 36, sh: 31, dw: 68,  dh: 58,  anchorY: 0.85 },
  bush_lg:       { sheet: 'veg',       sx: 2,   sy: 100, sw: 43, sh: 42, dw: 82,  dh: 78,  anchorY: 0.88 },
  cattail:       { sheet: 'veg',       sx: 128, sy: 166, sw: 16, sh: 26, dw: 36,  dh: 56,  anchorY: 0.90 },
  flower_purple: { sheet: 'veg',       sx: 195, sy: 161, sw: 11, sh: 32, dw: 26,  dh: 62,  anchorY: 0.92 },
  flower_orange: { sheet: 'veg',       sx: 100, sy: 389, sw: 8,  sh: 8,  dw: 22,  dh: 22,  anchorY: 0.80 },
  flower_blue:   { sheet: 'veg',       sx: 100, sy: 421, sw: 8,  sh: 8,  dw: 22,  dh: 22,  anchorY: 0.80 },
  mushroom_red:  { sheet: 'veg',       sx: 3,   sy: 353, sw: 11, sh: 14, dw: 28,  dh: 34,  anchorY: 0.90 },

  rock_gray_lg:  { sheet: 'rocks',     sx: 98,  sy: 19,  sw: 28, sh: 43, dw: 66,  dh: 96,  anchorY: 0.86 },
  rock_gray_md:  { sheet: 'rocks',     sx: 131, sy: 19,  sw: 26, sh: 27, dw: 60,  dh: 62,  anchorY: 0.85 },
  rock_gray_sm:  { sheet: 'rocks',     sx: 161, sy: 19,  sw: 14, sh: 11, dw: 34,  dh: 28,  anchorY: 0.85 },
  crystals:      { sheet: 'rocks',     sx: 146, sy: 279, sw: 57, sh: 25, dw: 92,  dh: 44,  anchorY: 0.85 },

  scarecrow:     { sheet: 'farm',      sx: 244, sy: 33,  sw: 24, sh: 47, dw: 54,  dh: 102, anchorY: 0.92 },
  crate_closed:  { sheet: 'farm',      sx: 288, sy: 9,   sw: 16, sh: 23, dw: 42,  dh: 58,  anchorY: 0.88 },
  crate_open:    { sheet: 'farm',      sx: 304, sy: 9,   sw: 16, sh: 23, dw: 42,  dh: 58,  anchorY: 0.88 },
  sack:          { sheet: 'farm',      sx: 256, sy: 16,  sw: 15, sh: 16, dw: 36,  dh: 38,  anchorY: 0.88 },
  fence_h:       { sheet: 'farm',      sx: 284, sy: 32,  sw: 56, sh: 20, dw: 102, dh: 36,  anchorY: 0.85 },
  picket_h:      { sheet: 'bProps',    sx: 22,  sy: 174, sw: 36, sh: 22, dw: 72,  dh: 44,  anchorY: 0.85 },
  shop_stall:    { sheet: 'bProps',    sx: 145, sy: 128, sw: 30, sh: 32, dw: 72,  dh: 74,  anchorY: 0.90 },
  bench:         { sheet: 'bProps',    sx: 83,  sy: 160, sw: 58, sh: 32, dw: 104, dh: 58,  anchorY: 0.85 },
  workbench:     { sheet: 'workbench', sx: 0,   sy: 0,   sw: 48, sh: 48, dw: 86,  dh: 86,  anchorY: 0.88 },
};

/** Vẽ Layer 0: Ảnh nền vẽ tay (cỏ, đất, sông, thác, vách đá) + dòng chảy sông suối & thác nước động 60fps */
export function renderTerrainLayer(ctx, camX, camY, viewW, viewH, timeMs) {
  const groundImg = getSprite(SHEETS.ground);
  if (groundImg) {
    ctx.drawImage(groundImg, 0, 0, WORLD_W, WORLD_H);
    renderAnimatedWaterFlow(ctx, camX, camY, viewW, viewH, timeMs);
    renderVillageWestPathway(ctx, timeMs);
    renderMagicGachaSouthPathway(ctx, timeMs);
    return;
  }
  renderTerrainTiles(ctx, camX, camY, viewW, viewH, timeMs);
  renderVillageWestPathway(ctx, timeMs);
  renderMagicGachaSouthPathway(ctx, timeMs);
}

/** Vẽ con đường đá cuội & biển gỗ chỉ dẫn ở mép Tây Nông Trại dẫn thẳng sang Làng Cổ Bên Sông */
function renderVillageWestPathway(ctx, timeMs) {
  ctx.save();
  // Lối đá cuội pixel nối từ sân vườn ra mép Tây (cols 0..4.2, rows 11.8..13.4)
  const stones = [
    [0.15, 12.0, 0.72, 0.52], [0.95, 11.95, 0.82, 0.56], [1.85, 12.02, 0.78, 0.52], [2.72, 12.08, 0.74, 0.50], [3.52, 12.22, 0.58, 0.44],
    [0.25, 12.62, 0.78, 0.54], [1.12, 12.58, 0.80, 0.56], [2.02, 12.64, 0.76, 0.54], [2.88, 12.70, 0.70, 0.50], [3.62, 12.78, 0.54, 0.42],
    [0.10, 13.18, 0.68, 0.46], [0.88, 13.20, 0.74, 0.46], [1.74, 13.22, 0.70, 0.44], [2.56, 13.24, 0.62, 0.42],
  ];
  for (const [sc, sr, sw, sh] of stones) {
    const x = Math.round(sc * TILE_SIZE);
    const y = Math.round(sr * TILE_SIZE);
    const w = Math.round(sw * TILE_SIZE);
    const h = Math.round(sh * TILE_SIZE);
    ctx.fillStyle = 'rgba(72, 56, 40, 0.42)';
    ctx.fillRect(x - 2, y - 1, w + 4, h + 4);
    ctx.fillStyle = '#a89f91';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c4bbb0';
    ctx.fillRect(x + 2, y + 2, w - 5, Math.max(4, h - 7));
  }

  // Biển gỗ chỉ đường nhỏ ngay mép trên lối đi (col 1.8, row 11.15)
  const sx = Math.round(1.85 * TILE_SIZE);
  const sy = Math.round(11.35 * TILE_SIZE);
  ctx.fillStyle = 'rgba(20, 12, 6, 0.35)';
  ctx.fillRect(sx - 6, sy + 16, 14, 5);
  ctx.fillStyle = '#5c3818';
  ctx.fillRect(sx - 3, sy - 6, 6, 24);
  ctx.fillStyle = '#9c6332';
  ctx.fillRect(sx - 20, sy - 16, 40, 14);
  ctx.strokeStyle = '#3b210d';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - 20, sy - 16, 40, 14);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(sx - 14, sy - 10, 10, 2);
  ctx.fillRect(sx - 12, sy - 12, 3, 6);

  // Nhãn nổi nhẹ phía trên biển gỗ báo lối sang Làng Cổ
  const pulse = 0.68 + 0.32 * Math.sin(timeMs / 340);
  ctx.fillStyle = 'rgba(22, 28, 20, 0.86)';
  ctx.fillRect(sx - 46, sy - 42, 92, 20);
  ctx.strokeStyle = `rgba(132, 204, 22, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sx - 46, sy - 42, 92, 20);
  ctx.fillStyle = '#ecfccb';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('⬅ LÀNG CỔ', sx, sy - 29);
  ctx.restore();
}

/** Vẽ biển gỗ chỉ dẫn & lối đá phép dẫn xuống Khu Ma Thuật (Gacha) ở dải cỏ giữa Cầu #2 và Cầu #3 */
function renderMagicGachaSouthPathway(ctx, timeMs) {
  ctx.save();
  // Các phiến đá dẫn hướng nhỏ dọc lối cỏ xuống phía Nam (cols 34.4..35.4, rows 15.2..22.2)
  const stones = [
    [34.65, 15.4, 0.62, 0.44], [34.85, 16.5, 0.58, 0.42], [34.60, 17.6, 0.64, 0.44],
    [34.90, 18.7, 0.56, 0.42], [34.68, 19.8, 0.62, 0.44], [34.82, 20.9, 0.60, 0.42],
    [34.70, 22.0, 0.68, 0.46],
  ];
  for (const [sc, sr, sw, sh] of stones) {
    const x = Math.round(sc * TILE_SIZE);
    const y = Math.round(sr * TILE_SIZE);
    const w = Math.round(sw * TILE_SIZE);
    const h = Math.round(sh * TILE_SIZE);
    ctx.fillStyle = 'rgba(46, 28, 66, 0.36)';
    ctx.fillRect(x - 2, y - 1, w + 4, h + 4);
    ctx.fillStyle = '#9b93a8';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c4bad4';
    ctx.fillRect(x + 2, y + 2, w - 5, Math.max(4, h - 7));
  }

  // Biển gỗ chỉ xuống ngay đầu lối cỏ phía Nam (col 35.15, row 14.35 — nhìn thấy ngay khi đi qua Cầu #2/#3!)
  const sx = Math.round(35.15 * TILE_SIZE);
  const sy = Math.round(14.35 * TILE_SIZE);
  ctx.fillStyle = 'rgba(20, 12, 6, 0.35)';
  ctx.fillRect(sx - 6, sy + 16, 14, 5);
  ctx.fillStyle = '#5c3818';
  ctx.fillRect(sx - 3, sy - 6, 6, 24);
  ctx.fillStyle = '#9c6332';
  ctx.fillRect(sx - 20, sy - 16, 40, 14);
  ctx.strokeStyle = '#3b210d';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - 20, sy - 16, 40, 14);
  // Mũi tên pixel chỉ xuống trên mặt biển gỗ
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(sx - 1, sy - 13, 3, 7);
  ctx.fillRect(sx - 4, sy - 8, 9, 2);
  ctx.fillRect(sx - 2, sy - 6, 5, 2);

  // Nhãn nổi phát sáng tím-vàng phía trên biển gỗ báo lối xuống Khu Gacha
  const pulse = 0.68 + 0.32 * Math.sin(timeMs / 320);
  const bob = Math.sin(timeMs / 280) * 2;
  ctx.fillStyle = 'rgba(24, 14, 38, 0.90)';
  ctx.fillRect(sx - 50, sy - 44 + bob, 100, 20);
  ctx.strokeStyle = `rgba(192, 132, 252, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sx - 50, sy - 44 + bob, 100, 20);
  ctx.fillStyle = '#f3e8ff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('⬇ KHU GACHA ✨', sx, sy - 31 + bob);

  // Mũi tên nhấp nháy nhẹ ở cuối mép Nam (row 22.35) báo điểm chuyển cảnh sang Khu Ma Thuật
  const ex = Math.round(35.0 * TILE_SIZE);
  const ey = Math.round(22.45 * TILE_SIZE);
  ctx.fillStyle = `rgba(216, 180, 254, ${(0.55 + 0.4 * pulse).toFixed(2)})`;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('⬇ ĐI XUỐNG GACHA ⬇', ex, ey + bob);
  ctx.restore();
}

/** Hiệu ứng dòng chảy nối tiếp liền mạch từng frame (cuối ô trên là đầu ô dưới, bảng màu Poisson 23, lưới 3px) */
function renderAnimatedWaterFlow(ctx, camX, camY, viewW, viewH, timeMs) {
  const cStart = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
  const cEnd   = Math.min(MAP_COLS - 1, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
  const rStart = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
  const rEnd   = Math.min(MAP_ROWS - 1, Math.ceil((camY + viewH) / TILE_SIZE) + 1);

  // 16 frame rời rạc * 3px = 48px (= đúng 1 TILE_SIZE) -> nối khít tuyệt đối từ ô này sang ô kế tiếp!
  const riverOff = (Math.floor(timeMs / 95) % 16) * 3;
  const wfOff    = (Math.floor(timeMs / 45) % 16) * 3;
  const lakeOff  = (Math.floor(timeMs / 150) % 16) * 3;

  // Vẽ hình lặp theo chu kỳ dọc TILE_SIZE để đầu-cuối mỗi ô nối liền 100% không bao giờ bị đứt đoạn
  const drawWrapV = (x, y, ox, oy, w, h, color) => {
    ctx.fillStyle = color;
    const ly = ((oy % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
    ctx.fillRect(x + ox, y + ly, w, h);
    if (ly + h > TILE_SIZE) {
      ctx.fillRect(x + ox, y + ly - TILE_SIZE, w, h);
    }
  };

  // Vẽ hình lặp theo chu kỳ ngang TILE_SIZE cho mặt hồ/ao
  const drawWrapH = (x, y, ox, oy, w, h, color) => {
    ctx.fillStyle = color;
    const lx = ((ox % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
    ctx.fillRect(x + lx, y + oy, w, h);
    if (lx + w > TILE_SIZE) {
      ctx.fillRect(x + lx - TILE_SIZE, y + oy, w, h);
    }
  };

  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      if (GROUND_MASK[r][c] !== '~') continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      const isWaterfall = (c === 36 || c === 37) && r >= 3 && r <= 7;
      const waterL = c > 0 && GROUND_MASK[r][c - 1] === '~';
      const waterR = c < MAP_COLS - 1 && GROUND_MASK[r][c + 1] === '~';
      const waterU = r > 0 && GROUND_MASK[r - 1][c] === '~';
      const waterD = r < MAP_ROWS - 1 && GROUND_MASK[r + 1][c] === '~';
      const isRiver = (waterU || waterD) && !(waterL && waterR);

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, TILE_SIZE, TILE_SIZE);
      ctx.clip();

      if (isWaterfall) {
        // Thác nước: 4 dải bọt xanh-trắng đổ liền mạch theo màu nước pack mới!
        const laneShift = (c === 37) ? 18 : 0;
        drawWrapV(x, y, 6,  wfOff + laneShift,      3, 21, 'rgba(125, 211, 252, 0.78)');
        drawWrapV(x, y, 21, wfOff + 15 + laneShift, 6, 24, 'rgba(240, 250, 255, 0.86)');
        drawWrapV(x, y, 36, wfOff + 30 + laneShift, 3, 18, 'rgba(125, 211, 252, 0.78)');
        drawWrapV(x, y, 12, wfOff + 24 + laneShift, 3, 12, 'rgba(240, 250, 255, 0.72)');

        if (r === 7) {
          const splashF = Math.floor(timeMs / 95) % 4;
          const sy = splashF === 1 || splashF === 2 ? 3 : 0;
          ctx.fillStyle = 'rgba(240, 252, 255, 0.92)';
          ctx.fillRect(x + 3, y + TILE_SIZE - 12 + sy, TILE_SIZE - 6, 6);
          ctx.fillStyle = 'rgba(125, 211, 252, 0.80)';
          ctx.fillRect(x, y + TILE_SIZE - 6, TILE_SIZE, 6);
        }
      } else if (isRiver) {
        // Sông & Suối: cùng 1 pha liên tục theo cột (màu xanh ngọc sáng đồng bộ Tile #6)
        const colPhase = (c % 2) * 24;
        drawWrapV(x, y, 12, riverOff + colPhase,      3, 15, 'rgba(186, 230, 253, 0.62)');
        drawWrapV(x, y, 30, riverOff + colPhase + 24, 3, 15, 'rgba(186, 230, 253, 0.58)');
        drawWrapV(x, y, 21, riverOff + colPhase + 12, 3, 12, 'rgba(3, 105, 161, 0.38)');

        const wy = riverOff + colPhase + 6;
        drawWrapV(x, y, 18, wy,     6, 3, 'rgba(240, 252, 255, 0.72)');
        drawWrapV(x, y, 15, wy + 3, 3, 3, 'rgba(125, 211, 252, 0.68)');
        drawWrapV(x, y, 24, wy + 3, 3, 3, 'rgba(125, 211, 252, 0.68)');

        if (!waterL) drawWrapV(x, y, 6,              riverOff + 18, 3, 12, 'rgba(186, 230, 253, 0.55)');
        if (!waterR) drawWrapV(x, y, TILE_SIZE - 9,  riverOff + 36, 3, 12, 'rgba(186, 230, 253, 0.55)');
      } else {
        // Ao & Hồ: gợn sóng trôi ngang liền mạch từ ô (c) sang ô (c+1)
        const rowPhase = (r % 2) * 24;
        drawWrapH(x, y, lakeOff + rowPhase,      12, 12, 3, 'rgba(186, 230, 253, 0.56)');
        drawWrapH(x, y, lakeOff + rowPhase + 3,  12, 6,  3, 'rgba(240, 252, 255, 0.60)');
        drawWrapH(x, y, lakeOff + rowPhase + 24, 33, 9,  3, 'rgba(125, 211, 252, 0.50)');
      }

      ctx.restore();
    }
  }

  // Vòng sóng bọt nước đổ loang dần ra Hồ Đáy Thác (c=35..38, r=7..9, cắt gọn trong mặt nước!)
  renderWaterfallBaseSpread(ctx, camX, camY, viewW, viewH, timeMs);
}

/** Vẽ hiệu ứng nước đổ loang thành các vòng sóng pixel lan tỏa liên tục ở chân thác */
function renderWaterfallBaseSpread(ctx, camX, camY, viewW, viewH, timeMs) {
  const cx = 37.0 * TILE_SIZE;
  const cy = 7.95 * TILE_SIZE;
  if (cx + 120 < camX || cx - 120 > camX + viewW || cy + 90 < camY || cy - 90 > camY + viewH) return;

  ctx.save();
  // Chỉ vẽ trong phạm vi các ô nước của Hồ Đáy Thác để sóng loang không tràn lên đá/cỏ
  ctx.beginPath();
  for (let r = 7; r <= 10; r++) {
    for (let c = 35; c <= 39; c++) {
      if (GROUND_MASK[r]?.[c] === '~') {
        ctx.rect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }
  ctx.clip();

  const snap = (v) => Math.round(v / 3) * 3;
  // 3 vòng sóng nối tiếp nhau (lệch pha 1/3 chu kỳ -> vòng này tan thì vòng mới vừa nở từ chân thác!)
  for (let i = 0; i < 3; i++) {
    const t = ((timeMs / 1650) + i / 3) % 1;
    const rx = 20 + t * 64;
    const ry = 6 + t * 28;
    const alpha = Math.sin(t * Math.PI) * (1 - t * 0.35);
    if (alpha <= 0.05) continue;

    // Vẽ cung sóng elip loang ra phía trước & 2 bên chân thác bằng từng điểm pixel 3px sắc nét
    const color = t < 0.42
      ? `rgba(240, 252, 255, ${(alpha * 0.90).toFixed(2)})`
      : `rgba(125, 211, 252, ${(alpha * 0.80).toFixed(2)})`;
    ctx.fillStyle = color;

    const steps = 26;
    for (let s = 0; s <= steps; s++) {
      // Nửa dưới hình elip (từ -0.12π đến 1.12π) loang từ chân thác ra lòng hồ
      const ang = -0.12 * Math.PI + (s / steps) * (1.24 * Math.PI);
      const px = snap(cx + Math.cos(ang) * rx);
      const py = snap(cy + Math.sin(ang) * ry);
      ctx.fillRect(px, py, 6, 3);
    }
  }

  // Hạt bọt nước nhỏ bắn nhảy liên tục ngay mép chân thác
  for (let k = 0; k < 6; k++) {
    const bt = ((timeMs / 700) + k * 0.17) % 1;
    const bx = snap(cx - 36 + k * 14 + (k % 2 === 0 ? -bt * 9 : bt * 9));
    const by = snap(cy - 6 - Math.sin(bt * Math.PI) * 12);
    const ba = Math.sin(bt * Math.PI) * 0.9;
    if (ba > 0.1) {
      ctx.fillStyle = `rgba(240, 252, 255, ${ba.toFixed(2)})`;
      ctx.fillRect(bx, by, 3, 3);
    }
  }

  ctx.restore();
}

function renderTerrainTiles(ctx, camX, camY, viewW, viewH, timeMs) {
  const floors  = getSprite(SHEETS.floors);
  const water   = getSprite(SHEETS.water);
  const walls   = getSprite(SHEETS.walls);
  const dungeon = getSprite(SHEETS.dungeon);

  const cStart = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
  const cEnd   = Math.min(MAP_COLS - 1, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
  const rStart = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
  const rEnd   = Math.min(MAP_ROWS - 1, Math.ceil((camY + viewH) / TILE_SIZE) + 1);

  const animFrame4 = Math.floor(timeMs / 260) % 4;
  const g = WORLD_DATA.ground;

  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      const t = g[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const h = hash2D(c, r);
      const variant = h % 3;

      if (t === TILE.GRASS) {
        if (floors) {
          ctx.drawImage(floors, (1 + variant) * 16, 160, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#5a9e43';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Sắc độ sinh thái nhẹ theo từng khu vực (Rừng xanh thẫm hơn, Vách Núi hơi lạnh)
        if (c >= 18 && c <= 32) {
          ctx.fillStyle = 'rgba(16, 62, 34, 0.14)';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else if (c >= 33) {
          ctx.fillStyle = 'rgba(48, 62, 74, 0.22)';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Điểm xuyết cụm cỏ non & sỏi nhỏ pixel tự nhiên (giảm cảm giác lặp ô vuông)
        drawGrassMicroDetails(ctx, c, r, x, y, h);
      } else if (t === TILE.DIRT) {
        if (floors) {
          ctx.drawImage(floors, (11 + variant) * 16, 160, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#b98856';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Chi tiết đất tự nhiên + viền cỏ autotile THẬT từ Floors_Tiles.png (giống ảnh mẫu 2 & 3!)
        drawDirtMicroDetails(ctx, c, r, x, y, h);
        drawAutotileGrassOverhang(ctx, floors, g, c, r, x, y, h);
      } else if (t === TILE.COBBLE || t === TILE.STEPS) {
        if (floors) {
          ctx.drawImage(floors, (6 + variant) * 16, 160, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#9b9182';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Chuyển tiếp mềm mại giữa Đá Cuội với Cỏ & Đất bằng autotile thật của pack!
        drawAutotileGrassOverhang(ctx, floors, g, c, r, x, y, h);
        drawCobbleToDirtBlend(ctx, g, c, r, x, y, h);
        if (t === TILE.STEPS && dungeon) {
          ctx.drawImage(dungeon, 144, 208, 16, 32, x, y - 6, TILE_SIZE, TILE_SIZE + 6);
        }
      } else if (t === TILE.DARK_FLOOR) {
        if (dungeon) {
          ctx.drawImage(dungeon, 64 + (variant * 16), 0, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#1e2024';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      } else if (t === TILE.WATER) {
        if (water) {
          // Nền nước xanh ngọc từ Water_tiles + gợn sóng động 4 frame
          const isDeep = r > 0 && g[r - 1][c] === TILE.WATER && r < MAP_ROWS - 1 && g[r + 1][c] === TILE.WATER;
          const baseX = isDeep ? 112 : 32;
          ctx.drawImage(water, baseX, 96, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
          // Lớp sóng lăn tăn động 4 frame (cột 5, 11, 17, 23 trong Water_tiles.png)
          if ((h % 3) === 0) {
            const rippleCol = 5 + animFrame4 * 6;
            const rippleRow = (h % 4);
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.drawImage(water, rippleCol * 16, rippleRow * 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = '#2d82b7';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Bờ đất + viền bọt trắng khi mặt nước giáp đất liền
        drawWaterShoreline(ctx, g, c, r, x, y, timeMs);
      } else if (t === TILE.WATERFALL) {
        if (water) {
          // Thác nước đổ dọc từ vách đá (dòng nước cuộn liên tục theo thời gian!)
          const wfCol = 1 + ((c + animFrame4) % 3);
          const wfRow = 8 + (animFrame4 % 2);
          ctx.drawImage(water, wfCol * 16, wfRow * 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#67c6e3';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Tia bọt nước rơi dọc sống động
        const flow = (timeMs * 0.08 + (c * 17) + (r * 11)) % TILE_SIZE;
        ctx.fillStyle = 'rgba(235, 250, 255, 0.72)';
        ctx.fillRect(x + 8, y + flow, 4, 14);
        ctx.fillRect(x + 28, y + ((flow + 22) % TILE_SIZE), 5, 12);
        // Sương bọt trắng ở chân thác (Hàng 7 giáp Hồ Đáy Thác)
        if (r < MAP_ROWS - 1 && g[r + 1][c] === TILE.WATER) {
          const pulse = Math.sin(timeMs / 150 + c) * 3;
          ctx.fillStyle = 'rgba(240, 252, 255, 0.85)';
          ctx.fillRect(x + 4, y + TILE_SIZE - 10 + pulse * 0.4, TILE_SIZE - 8, 10);
        }
      } else if (t === TILE.BRIDGE_H || t === TILE.BRIDGE_V) {
        // Vẽ nước phía dưới cầu trước
        if (water) {
          ctx.drawImage(water, 32, 96, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#2d82b7';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Mặt cầu gỗ từ Dungeon_Tiles.png (224, 0, 48, 48)
        if (dungeon) {
          ctx.drawImage(dungeon, 240, 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        // Lan can gỗ & thanh ván nổi cho cầu
        ctx.fillStyle = '#4e2f16';
        ctx.fillRect(x, y + 2, TILE_SIZE, 3);
        ctx.fillRect(x, y + TILE_SIZE - 5, TILE_SIZE, 3);
        // Đường kẻ ván gỗ dọc
        ctx.fillStyle = 'rgba(56, 30, 12, 0.45)';
        ctx.fillRect(x + 15, y + 5, 2, TILE_SIZE - 10);
        ctx.fillRect(x + 31, y + 5, 2, TILE_SIZE - 10);
      } else if (t === TILE.CLIFF_TOP) {
        if (walls) {
          const isLeftEdge = c > 0 && g[r][c - 1] !== TILE.CLIFF_TOP && g[r][c - 1] !== TILE.CLIFF_FACE;
          const srcX = isLeftEdge ? 96 : (112 + (variant * 16));
          ctx.drawImage(walls, srcX, 32, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#626a75';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      } else if (t === TILE.CLIFF_FACE) {
        if (walls) {
          const isLeftEdge = c > 0 && g[r][c - 1] !== TILE.CLIFF_FACE && g[r][c - 1] !== TILE.CLIFF_TOP;
          const rowOff = (r % 2) * 16;
          const srcX = isLeftEdge ? 96 : (112 + (variant * 16));
          ctx.drawImage(walls, srcX, 64 + rowOff, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#474e57';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      } else if (t === TILE.CLIFF_BASE) {
        if (walls) {
          const isLeftEdge = c > 0 && g[r][c - 1] !== TILE.CLIFF_BASE;
          const srcX = isLeftEdge ? 96 : (112 + (variant * 16));
          ctx.drawImage(walls, srcX, 128, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#3b424a';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      }
    }
  }
}

function isLand(t) {
  return t !== TILE.WATER && t !== TILE.WATERFALL && t !== TILE.BRIDGE_H && t !== TILE.BRIDGE_V;
}

/** Thêm cụm cỏ non & sắc độ tự nhiên trên thảm cỏ */
function drawGrassMicroDetails(ctx, c, r, x, y, h) {
  if ((h & 3) === 0) {
    const ox = 6 + ((h >> 2) % 30);
    const oy = 8 + ((h >> 7) % 28);
    ctx.fillStyle = 'rgba(26, 78, 18, 0.42)';
    ctx.fillRect(x + ox, y + oy + 3, 9, 3);
    ctx.fillStyle = '#6ec23a';
    ctx.fillRect(x + ox, y + oy, 3, 6);
    ctx.fillRect(x + ox + 6, y + oy - 3, 3, 9);
    ctx.fillStyle = '#8ad64f';
    ctx.fillRect(x + ox + 3, y + oy + 3, 3, 3);
  } else if ((h & 7) === 3) {
    const ox = 10 + ((h >> 4) % 26);
    const oy = 10 + ((h >> 9) % 26);
    ctx.fillStyle = 'rgba(22, 66, 16, 0.25)';
    ctx.fillRect(x + ox, y + oy, 6, 3);
  }
}

/** Tạo độ chân thực cho nền đất (vân đất ẩm, hạt sỏi nhỏ, mảng màu tự nhiên — hết phẳng/giả!) */
function drawDirtMicroDetails(ctx, c, r, x, y, h) {
  // Mảng đất đậm/nhạt xen kẽ theo từng ô
  if ((h & 1) === 0) {
    ctx.fillStyle = 'rgba(112, 66, 30, 0.14)';
    ctx.fillRect(x + ((h >> 2) % 18), y + ((h >> 6) % 18), 18, 12);
  } else {
    ctx.fillStyle = 'rgba(224, 178, 118, 0.14)';
    ctx.fillRect(x + ((h >> 3) % 20), y + ((h >> 7) % 20), 15, 9);
  }
  // Hạt sỏi & vết đất nhỏ pixel 3x3
  const px1 = 6 + ((h >> 4) % 33);
  const py1 = 6 + ((h >> 9) % 33);
  ctx.fillStyle = 'rgba(92, 54, 24, 0.42)';
  ctx.fillRect(x + px1, y + py1, 3, 3);
  ctx.fillStyle = 'rgba(232, 196, 146, 0.48)';
  ctx.fillRect(x + px1, y + py1 - 3, 3, 3);

  if ((h % 3) === 0) {
    const px2 = 9 + ((h >> 12) % 30);
    const py2 = 9 + ((h >> 16) % 30);
    ctx.fillStyle = 'rgba(128, 98, 72, 0.55)';
    ctx.fillRect(x + px2, y + py2, 6, 3);
    ctx.fillStyle = 'rgba(72, 44, 22, 0.35)';
    ctx.fillRect(x + px2, y + py2 + 3, 6, 3);
  }
}

/** Dùng trực tiếp bộ autotile viền cỏ Pixel Crawler (Floors_Tiles.png c=0..4, r=0..4) để đường mòn & trảng đất có răng cưa tự nhiên như ảnh mẫu! */
function drawAutotileGrassOverhang(ctx, floors, g, c, r, x, y, h) {
  const grassN = r > 0 && g[r - 1][c] === TILE.GRASS;
  const grassS = r < MAP_ROWS - 1 && g[r + 1][c] === TILE.GRASS;
  const grassW = c > 0 && g[r][c - 1] === TILE.GRASS;
  const grassE = c < MAP_COLS - 1 && g[r][c + 1] === TILE.GRASS;

  if (!grassN && !grassS && !grassW && !grassE) return;

  if (floors) {
    const v = 1 + (h % 3); // 1, 2, hoặc 3 cho 3 biến thể cạnh
    // Cạnh thẳng Bắc / Nam / Tây / Đông từ vòng autotile cỏ (c=0..4, r=0..4)
    if (grassN) ctx.drawImage(floors, v * 16, 0,  16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassS) ctx.drawImage(floors, v * 16, 64, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassW) ctx.drawImage(floors, 0,  v * 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassE) ctx.drawImage(floors, 64, v * 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    // 4 Góc bo tròn khi 2 cạnh kề cùng giáp cỏ
    if (grassN && grassW) ctx.drawImage(floors, 16, 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassN && grassE) ctx.drawImage(floors, 48, 16, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassS && grassW) ctx.drawImage(floors, 16, 48, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
    if (grassS && grassE) ctx.drawImage(floors, 48, 48, 16, 16, x, y, TILE_SIZE, TILE_SIZE);
  }
}

/** Chuyển tiếp tự nhiên giữa nền Đá Cuội và Đất (viên đá rải nhẹ sang mép đất) */
function drawCobbleToDirtBlend(ctx, g, c, r, x, y, h) {
  const dirtS = r < MAP_ROWS - 1 && g[r + 1][c] === TILE.DIRT;
  const dirtW = c > 0 && g[r][c - 1] === TILE.DIRT;
  const dirtE = c < MAP_COLS - 1 && g[r][c + 1] === TILE.DIRT;
  const dirtCol = '#a77446';

  ctx.fillStyle = dirtCol;
  if (dirtS) {
    for (let i = 0; i < 8; i++) {
      const len = ((h + i * 5) % 2) * 3 + 3;
      ctx.fillRect(x + i * 6, y + TILE_SIZE - len, 6, len);
    }
  }
  if (dirtW) {
    for (let i = 0; i < 8; i++) {
      const len = ((h + i * 7) % 2) * 3 + 3;
      ctx.fillRect(x, y + i * 6, len, 6);
    }
  }
  if (dirtE) {
    for (let i = 0; i < 8; i++) {
      const len = ((h + i * 9) % 2) * 3 + 3;
      ctx.fillRect(x + TILE_SIZE - len, y + i * 6, len, 6);
    }
  }
}

function drawWaterShoreline(ctx, g, c, r, x, y, timeMs) {
  const wave = Math.sin(timeMs / 320 + c * 0.9 + r * 0.5) * 1.5;
  // Bờ phía Bắc (đất ở trên -> đổ bóng đất + bọt nước)
  if (r > 0 && isLand(g[r - 1][c])) {
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(x, y, TILE_SIZE, 8);
    ctx.fillStyle = '#3b2514';
    ctx.fillRect(x, y + 8, TILE_SIZE, 3);
    ctx.fillStyle = 'rgba(220, 245, 255, 0.55)';
    ctx.fillRect(x + 4, y + 12 + wave * 0.4, TILE_SIZE - 8, 3);
  }
  // Bờ phía Nam
  if (r < MAP_ROWS - 1 && isLand(g[r + 1][c])) {
    ctx.fillStyle = 'rgba(220, 245, 255, 0.45)';
    ctx.fillRect(x + 4, y + TILE_SIZE - 6, TILE_SIZE - 8, 3);
  }
  // Bờ phía Tây
  if (c > 0 && isLand(g[r][c - 1])) {
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(x, y, 5, TILE_SIZE);
    ctx.fillStyle = 'rgba(220, 245, 255, 0.45)';
    ctx.fillRect(x + 6, y + 4, 3, TILE_SIZE - 8);
  }
  // Bờ phía Đông
  if (c < MAP_COLS - 1 && isLand(g[r][c + 1])) {
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(x + TILE_SIZE - 5, y, 5, TILE_SIZE);
    ctx.fillStyle = 'rgba(220, 245, 255, 0.45)';
    ctx.fillRect(x + TILE_SIZE - 9, y + 4, 3, TILE_SIZE - 8);
  }
}

/** Vẽ các công trình kiến trúc từ Structures/Buildings & Dungeon_Tiles */
function drawBuilding(ctx, b, timeMs) {
  const bWalls  = getSprite(SHEETS.bWalls);
  const bRoofs  = getSprite(SHEETS.bRoofs);
  const bProps  = getSprite(SHEETS.bProps);
  const dungeon = getSprite(SHEETS.dungeon);

  const bx = b.col * TILE_SIZE;
  const by = b.row * TILE_SIZE;
  const bw = b.wCols * TILE_SIZE;
  const bh = b.hRows * TILE_SIZE;

  if (b.kind === 'warehouse') {
    // NHÀ KHO NÔNG TRẠI (chính diện: nhà kho mái rơm vàng có gà trống xoay gió & đống rơm!)
    const im = getSprite(SHEETS.customWarehouse);
    const cx = bx + bw / 2;
    const baseY = b.footY * TILE_SIZE + 8;
    ctx.fillStyle = 'rgba(25, 31, 34, 0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 6, 108, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    if (im) {
      const sw = im.naturalWidth - 4;
      const sh = im.naturalHeight - 14; // cắt bỏ mép lá cờ xanh thừa dưới cùng
      const dw = 232;
      const dh = Math.round(dw * (sh / sw));
      ctx.drawImage(im, 4, 0, sw, sh, Math.round(cx - dw / 2), Math.round(baseY - dh), dw, dh);
    }
  } else if (b.kind === 'house') {
    // NHÀ CHÍNH NÔNG TRẠI (chính diện: nhà mái ngói xanh rêu, ống khói đá, cửa vòm & bồn hoa!)
    const im = getSprite(SHEETS.customHouse);
    const cx = bx + bw / 2;
    const baseY = b.footY * TILE_SIZE + 12;
    if (im) {
      const sw = im.naturalWidth;
      const sh = im.naturalHeight;
      const dw = 248;
      const dh = Math.round(dw * (sh / sw));
      const dx = Math.round(cx - dw / 2);
      const dy = Math.round(baseY - dh);

      // 1. Bóng đổ nền bám sát chân tường + đổ nghiêng nhẹ sang phải-dưới (khớp góc nắng map!)
      ctx.save();
      ctx.fillStyle = 'rgba(20, 26, 22, 0.34)';
      ctx.beginPath();
      ctx.moveTo(dx + 8, baseY - 2);
      ctx.lineTo(dx + dw + 14, baseY - 2);
      ctx.lineTo(dx + dw + 18, baseY + 12);
      ctx.lineTo(dx + 4, baseY + 12);
      ctx.closePath();
      ctx.fill();
      // Bóng đổ hông phải căn nhà xuống nền đất
      ctx.fillStyle = 'rgba(20, 26, 22, 0.24)';
      ctx.fillRect(dx + dw - 2, dy + 22, 14, dh - 22);

      // 2. Vẽ thân nhà đồng bộ tông màu nhẹ với bảng màu Pixel Crawler (không bị chói như dán giấy)
      ctx.filter = 'saturate(0.88) brightness(0.95) contrast(1.03)';
      ctx.drawImage(im, 0, 0, sw, sh, dx, dy, dw, dh);
      ctx.filter = 'none';

      // 3. Bóng tiếp xúc chân móng (ambient occlusion) giúp nhà cắm chặt xuống nền đất
      const aoGrad = ctx.createLinearGradient(0, baseY - 8, 0, baseY + 2);
      aoGrad.addColorStop(0, 'rgba(22, 18, 12, 0)');
      aoGrad.addColorStop(1, 'rgba(22, 18, 12, 0.38)');
      ctx.fillStyle = aoGrad;
      ctx.fillRect(dx, baseY - 8, dw, 10);
      ctx.restore();
    }
  } else if (b.kind === 'merchant_cart') {
    // QUẦY / XE BÁN HÀNG TRONG RỪNG (dùng trực tiếp sprite từ pack bạn gửi) + NPC THƯƠNG NHÂN ĐỘNG
    drawMerchantCartAndNpc(ctx, bx, by, bw, bh, b.footY * TILE_SIZE, timeMs);
  } else if (b.kind === 'cave') {
    // Vòm Cổng Hang Động Đá Rêu từ Dungeon_Tiles.png (160, 96, 32, 64)
    const cx = bx + bw / 2;
    const pulse = 0.55 + Math.sin(timeMs / 350) * 0.18;
    // Hào quang bí ẩn bên trong miệng hang
    const grad = ctx.createRadialGradient(cx, by + bh - 34, 8, cx, by + bh - 34, 76);
    grad.addColorStop(0, `rgba(239, 68, 68, ${pulse * 0.45})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, by + bh - 34, 76, 0, Math.PI * 2);
    ctx.fill();

    if (dungeon && !getSprite(SHEETS.ground)) {
      ctx.drawImage(dungeon, 160, 96, 32, 64, cx - 54, by - 14, 108, 176);
    } else if (!getSprite(SHEETS.ground)) {
      ctx.fillStyle = '#141412';
      ctx.fillRect(cx - 40, by + 20, 80, 120);
    }
  }

  // Biển tên gỗ pixel phía trên công trình
  if (b.label) {
    drawPixelSign(ctx, b.labelX * TILE_SIZE, b.labelY * TILE_SIZE, b.label);
  }
}

/** Vẽ Quầy / Xe Bán Vật Phẩm từ sprite pack mới + ánh đèn lồng ấm + NPC Thương Nhân động */
function drawMerchantCartAndNpc(ctx, bx, by, bw, bh, footY, timeMs) {
  const shopIm = getSprite(SHEETS.customShop);
  const cx = Math.round(bx + bw / 2 - 12);
  const baseY = Math.round(footY + 12);

  // 1. Bóng đổ mềm dưới quầy hàng & NPC
  ctx.fillStyle = 'rgba(25, 31, 34, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx + 14, baseY - 6, 114, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Vẽ sprite quầy bán hàng (mái sọc đỏ trắng, đèn lồng, thùng gỗ, hàng hóa)
  if (shopIm) {
    const dw = 204;
    const dh = Math.round(dw * (shopIm.naturalHeight / shopIm.naturalWidth));
    ctx.drawImage(shopIm, Math.round(cx - dw / 2), Math.round(baseY - dh), dw, dh);

    // Ánh đèn lồng tỏa sáng ấm nhấp nháy nhẹ bên phải mái quầy
    const lanternGlow = 0.24 + Math.sin(timeMs / 180) * 0.07;
    const lx = cx + dw / 2 - 12;
    const ly = baseY - dh * 0.48;
    const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 42);
    grad.addColorStop(0, `rgba(247, 239, 199, ${lanternGlow})`);
    grad.addColorStop(1, 'rgba(224, 186, 139, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx, ly, 42, 0, Math.PI * 2); ctx.fill();
  }

  // 3. NPC THƯƠNG NHÂN ĐỘNG (Merchant_Idle-Sheet.png: 4 frames 64x64) đứng ngay bên phải quầy hàng!
  const npcImg = getSprite(SHEETS.merchantNpc);
  const nx = cx + 112;
  const ny = baseY - 6;
  ctx.fillStyle = 'rgba(25, 31, 34, 0.32)';
  ctx.beginPath(); ctx.ellipse(nx, ny + 4, 14, 5, 0, 0, Math.PI * 2); ctx.fill();

  if (npcImg) {
    const frame = Math.floor(timeMs / 210) % 4;
    ctx.drawImage(npcImg, frame * 64, 0, 64, 64, nx - 44, ny - 74, 88, 88);
  }

  // Bong bóng lời mời nhỏ nhấp nháy nhẹ phía trên đầu NPC
  const greetPhase = Math.floor(timeMs / 2600) % 3;
  if (greetPhase !== 2) {
    const msg = greetPhase === 0 ? 'Mua đồ đi!' : 'Hạt giống đây!';
    const bob = Math.sin(timeMs / 320) * 2;
    ctx.save();
    ctx.font = 'bold 9px monospace';
    const mw = Math.ceil(ctx.measureText(msg).width) + 12;
    const mx = nx - mw / 2;
    const my = ny - 78 + bob;
    ctx.fillStyle = '#f7efc7';
    ctx.fillRect(mx, my, mw, 16);
    ctx.strokeStyle = '#44271f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mw, 16);
    ctx.fillStyle = '#44271f';
    ctx.textAlign = 'center';
    ctx.fillText(msg, nx, my + 11);
    ctx.restore();
  }
}

// Cache làm mờ mượt khi nhân vật đi ra sau công trình / cây / đồ vật trên Map Chính Nông Trại
const worldFadeMap = new Map();
function stepWorldAlpha(key, occluded, minAlpha = 0.38) {
  const prev = worldFadeMap.get(key) ?? 1;
  const target = occluded ? minAlpha : 1;
  const next = Math.abs(target - prev) < 0.015 ? target : prev + (target - prev) * 0.22;
  worldFadeMap.set(key, next);
  return next;
}

/** Vẽ vật thể tĩnh từ PROP_DEFS hoặc Rương Đồ pixel */
function drawProp(ctx, p, timeMs, playerX = null, playerFootY = null, propKey = '') {
  const cx = p.col * TILE_SIZE;
  const cy = p.row * TILE_SIZE;

  if (p.type === 'chest') {
    // Rương gỗ kho báu viền vàng nổi bật ngay cạnh Nhà Chính
    const glow = 0.25 + Math.sin(timeMs / 300) * 0.12;
    ctx.fillStyle = `rgba(250, 204, 21, ${glow})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(cx - 20, cy - 10, 40, 28);
    ctx.fillStyle = '#8b4d23';
    ctx.fillRect(cx - 18, cy - 8, 36, 10);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 20, cy - 10, 40, 28);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 4, cy - 2, 8, 9);
    return;
  }

  const def = PROP_DEFS[p.type];
  if (!def) return;
  const sheet = getSprite(SHEETS[def.sheet]);
  if (!sheet) return;

  // Bóng đổ mềm dưới gốc cây / tảng đá lớn
  if (p.type.startsWith('oak_') || p.type.startsWith('pine_')) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type.startsWith('rock_gray_lg') || p.type === 'scarecrow') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 18, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const dx = Math.round(cx - def.dw / 2);
  const dy = Math.round((p.footY * TILE_SIZE) - def.dh * def.anchorY);
  let heroBehind = false;
  if (playerX !== null && playerFootY !== null && playerFootY < p.footY) {
    const hx = playerX * TILE_SIZE;
    const hy = playerFootY * TILE_SIZE;
    // Làm mờ mượt khi thân nhân vật bị cây, bụi, đá lớn, bù nhìn hoặc đồ vật che khuất!
    heroBehind = (hx + 16 > dx + 6) && (hx - 16 < dx + def.dw - 6)
      && (hy + 8 > dy + 6) && (hy - 40 < dy + def.dh - 4);
  }
  const alpha = stepWorldAlpha(propKey || `prop:${p.type}:${p.col}:${p.row}`, heroBehind, 0.38);
  if (alpha < 0.99) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(sheet, def.sx, def.sy, def.sw, def.sh, dx, dy, def.dw, def.dh);
    ctx.restore();
  } else {
    ctx.drawImage(sheet, def.sx, def.sy, def.sw, def.sh, dx, dy, def.dw, def.dh);
  }
}

/** Vẽ vật thể động (Lửa trại + ngọn lửa + khói bay, Lò rèn bập bùng) */
function drawAnimatedObject(ctx, obj, timeMs) {
  const cx = obj.col * TILE_SIZE;
  const cy = obj.row * TILE_SIZE;

  if (obj.kind === 'bonfire') {
    const f4 = Math.floor(timeMs / 130) % 4;
    const bon   = getSprite(SHEETS.bonfire);
    const fire  = getSprite(SHEETS.fire);
    const smoke = getSprite(SHEETS.smoke);

    // Vầng sáng lửa ấm áp nhấp nháy
    const flicker = 0.30 + Math.sin(timeMs / 95 + obj.col) * 0.08;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 88);
    grad.addColorStop(0, `rgba(255, 160, 45, ${flicker})`);
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();

    // Khói bay phía trên
    if (smoke) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.drawImage(smoke, f4 * 32, 0, 32, 48, cx - 32, cy - 104, 64, 96);
      ctx.restore();
    }
    // Bệ đá + củi lửa (32x32 x 4 frames)
    if (bon) ctx.drawImage(bon, f4 * 32, 0, 32, 32, cx - 30, cy - 28, 60, 60);
    // Ngọn lửa bập bùng (32x48 x 4 frames)
    if (fire) ctx.drawImage(fire, f4 * 32, 0, 32, 48, cx - 28, cy - 66, 56, 84);
  } else if (obj.kind === 'furnace') {
    const fur = getSprite(SHEETS.furnace);
    const f2 = Math.floor(timeMs / 200) % 2;
    const flicker = 0.24 + Math.sin(timeMs / 120) * 0.06;
    const grad = ctx.createRadialGradient(cx, cy + 8, 4, cx, cy + 8, 64);
    grad.addColorStop(0, `rgba(251, 146, 60, ${flicker})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 64, 0, Math.PI * 2);
    ctx.fill();
    if (fur) {
      // Stone_01-Sheet.png (64x96 -> 2 frames ngang 32x48 ở hàng trên)
      ctx.drawImage(fur, f2 * 32, 0, 32, 48, cx - 32, cy - 52, 64, 96);
    }
  }
}

/** Bọc khử nghiêng tại chân vật thể (ax, ay) để Nhà, Cây, Đá, Lửa đứng thẳng đẹp trên mặt đất nghiêng 2.5D */
function drawUpright(ctx, ax, ay, tiltInfo, fn) {
  if (!tiltInfo || (!tiltInfo.skewX && tiltInfo.tiltY === 1)) {
    fn();
    return;
  }
  ctx.save();
  ctx.translate(ax, ay);
  ctx.transform(1, 0, -tiltInfo.skewX / tiltInfo.tiltY, 1 / tiltInfo.tiltY, 0, 0);
  ctx.translate(-ax, -ay);
  fn();
  ctx.restore();
}

/** Vẽ Layer 2: Toàn bộ Công trình + Cây + Props + Vật thể động + Hero (+ Thú Cưng) theo chuẩn Y-Sorting */
export function renderDepthSortedLayer(ctx, camX, camY, viewW, viewH, playerFootY, drawHeroFn, timeMs, tiltInfo = null, playerX = null, extraDrawables = null) {
  const margin = TILE_SIZE * 5;
  const minX = camX - margin;
  const maxX = camX + viewW + margin;

  const list = [];

  for (const b of WORLD_DATA.buildings) {
    const px = (b.col + b.wCols / 2) * TILE_SIZE;
    const py = b.footY * TILE_SIZE;
    if (px >= minX && px <= maxX) {
      let heroBehindBuilding = false;
      if (playerX !== null && playerFootY !== null && playerFootY < b.footY) {
        const hx = playerX * TILE_SIZE;
        const hy = playerFootY * TILE_SIZE;
        const bx1 = (b.col - 0.35) * TILE_SIZE;
        const bx2 = (b.col + b.wCols + 0.35) * TILE_SIZE;
        const by1 = (b.footY - (b.hRows || 4.2)) * TILE_SIZE;
        const by2 = b.footY * TILE_SIZE;
        heroBehindBuilding = (hx + 18 > bx1) && (hx - 18 < bx2) && (hy + 10 > by1) && (hy - 42 < by2);
      }
      const bAlpha = stepWorldAlpha(`bld:${b.id || b.col}`, heroBehindBuilding, 0.36);
      list.push({
        y: b.footY,
        draw: () => drawUpright(ctx, px, py, tiltInfo, () => {
          if (bAlpha < 0.99) {
            ctx.save();
            ctx.globalAlpha = bAlpha;
            drawBuilding(ctx, b, timeMs);
            ctx.restore();
          } else {
            drawBuilding(ctx, b, timeMs);
          }
        }),
      });
    }
  }
  for (let pi = 0; pi < WORLD_DATA.props.length; pi++) {
    const p = WORLD_DATA.props[pi];
    const px = p.col * TILE_SIZE;
    const py = p.footY * TILE_SIZE;
    if (px >= minX && px <= maxX) {
      // Hàng rào nằm dọc theo mặt đất thì giữ nguyên độ nghiêng; cây, đá, bù nhìn, rương đứng thẳng!
      const keepTilted = p.type === 'fence_h';
      const pKey = `prop:${pi}`;
      list.push({
        y: p.footY,
        draw: () => keepTilted
          ? drawProp(ctx, p, timeMs, playerX, playerFootY, pKey)
          : drawUpright(ctx, px, py, tiltInfo, () => drawProp(ctx, p, timeMs, playerX, playerFootY, pKey)),
      });
    }
  }
  for (const a of WORLD_DATA.animatedObjects) {
    const px = a.col * TILE_SIZE;
    const py = a.footY * TILE_SIZE;
    if (px >= minX && px <= maxX) {
      list.push({ y: a.footY, draw: () => drawUpright(ctx, px, py, tiltInfo, () => drawAnimatedObject(ctx, a, timeMs)) });
    }
  }

  // Đưa Hero (và Thú Cưng nếu có) vào cùng danh sách sắp xếp theo độ sâu Y!
  list.push({ y: playerFootY, draw: drawHeroFn });
  if (Array.isArray(extraDrawables)) {
    for (const ex of extraDrawables) list.push(ex);
  }

  list.sort((a, b) => a.y - b.y);
  for (const item of list) item.draw();
}

/** Vẽ HUD Khu Vực hiện tại + Mini-map góc phải dưới trên màn hình Canvas */
export function renderWorldHudAndMinimap(ctx, width, height, player) {
  const zone = getZoneAt(player.x);

  // Nhãn Khu Vực hiện tại (góc trên trái — Bản đồ đã chuyển vào Cuốn Sách Bách Khoa)
  const bx = 14;
  const by = 14;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 14, 10, 0.78)';
  ctx.fillRect(bx, by, 214, 42);
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, 214, 42);

  ctx.fillStyle = zone.color;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(zone.name, bx + 10, by + 18);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '10px monospace';
  ctx.fillText(zone.sub, bx + 10, by + 33);
  ctx.restore();
}

/** Vẽ bản đồ thế giới 3 khu vực lên Canvas lớn bên trong tab BẢN ĐỒ của Cuốn Sách */
export function renderCodexWorldMap(canvas, playerPos, currentScene = 'farm') {
  if (!canvas) return;
  const scale = 8; // 48*8 = 384px, 24*8 = 192px
  const mw = MAP_COLS * scale;
  const mh = MAP_ROWS * scale;
  canvas.width = mw;
  canvas.height = mh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const g = WORLD_DATA.ground;
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const t = g[r][c];
      if (t === TILE.WATER || t === TILE.WATERFALL) ctx.fillStyle = '#0ea5e9';
      else if (t === TILE.BRIDGE_H || t === TILE.BRIDGE_V) ctx.fillStyle = '#92400e';
      else if (t === TILE.CLIFF_TOP || t === TILE.CLIFF_FACE || t === TILE.CLIFF_BASE) ctx.fillStyle = '#64748b';
      else if (t === TILE.DARK_FLOOR) ctx.fillStyle = '#1e293b';
      else if (t === TILE.DIRT) ctx.fillStyle = '#c08b57';
      else if (t === TILE.COBBLE || t === TILE.STEPS) ctx.fillStyle = '#94a3b8';
      else ctx.fillStyle = c < 18 ? '#65a30d' : (c < 33 ? '#16a34a' : '#4d7c0f');
      ctx.fillRect(c * scale, r * scale, scale, scale);
    }
  }

  // Điểm đánh dấu công trình / lối đi
  for (const z of INTERACT_ZONES) {
    const zx = Math.round(z.x * scale);
    const zy = Math.round(z.y * scale);
    ctx.fillStyle = '#111827';
    ctx.fillRect(zx - 5, zy - 5, 10, 10);
    ctx.fillStyle = z.color || '#facc15';
    ctx.fillRect(zx - 4, zy - 4, 8, 8);
  }

  // Chấm vị trí người chơi hiện tại (nếu đang ở Nông Trại hoặc Nhà Chính)
  if (playerPos && (currentScene === 'farm' || currentScene === 'house')) {
    const px = currentScene === 'house' ? 8 * scale : Math.round((playerPos.x || 8) * scale);
    const py = currentScene === 'house' ? 7 * scale : Math.round((playerPos.y || 8) * scale);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPixelSign(ctx, cx, cy, text) {
  ctx.save();
  ctx.font = 'bold 11px monospace';
  const tw = Math.max(88, Math.ceil(ctx.measureText(text).width) + 20);
  ctx.fillStyle = '#f6dfba';
  ctx.fillRect(cx - tw / 2, cy - 10, tw, 20);
  ctx.strokeStyle = '#4b2d18';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - tw / 2, cy - 10, tw, 20);
  ctx.fillStyle = '#381e0e';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, cy + 4);
  ctx.restore();
}

// Offscreen canvas tái sử dụng cho lớp phủ Ngày/Đêm + đục lỗ ánh sáng đèn lồng/lửa trại (0 GC!)
let lightCanvas = null;
function getLightCanvas(w, h) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== w || lightCanvas.height !== h) {
    lightCanvas.width = w;
    lightCanvas.height = h;
  }
  return lightCanvas;
}

/**
 * Vẽ toàn bộ hiệu ứng Khí Quyển: Chu kỳ Ngày/Đêm + Đèn lồng & Lửa trại phát sáng ban đêm
 * + Đom đóm bay + Bóng mây + Mưa rào / Giông bão + Tia chớp!
 */
export function renderTimeAndWeatherOverlay(ctx, width, height, cam, player, worldEnv, timeMs, opts = null) {
  if (!worldEnv) return;
  const minutes = worldEnv.visualMinutes ?? worldEnv.minutes;
  const { weather, lightningAlpha } = worldEnv;
  const mix = getWeatherMix(worldEnv);
  const { scale, cx, cy } = cam;
  const ambient = getAmbientLighting(minutes, weather, mix);
  const wW = opts?.worldW ?? WORLD_W;
  const wH = opts?.worldH ?? WORLD_H;
  const mCols = opts?.mapCols ?? MAP_COLS;
  const mRows = opts?.mapRows ?? MAP_ROWS;
  const tileSz = opts?.tileSize ?? TILE_SIZE;

  const worldToScreen = (wxTile, wyTile) => ({
    sx: width / 2 + (wxTile * tileSz - cx) * scale,
    sy: height / 2 + (wyTile * tileSz - cy) * scale,
  });

  // 1. HIỆU ỨNG NẮNG ĐẸP & CÓ MÂY TRONG KHÔNG GIAN THẾ GIỚI (WORLD-SPACE — KHÔNG ĐI THEO CAMERA!)
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  const minX = cam.camX - 180;
  const maxX = cam.camX + cam.viewW + 180;
  const minY = cam.camY - 180;
  const maxY = cam.camY + cam.viewH + 180;

  const sunnyWeight = (mix.sunny || 0) * Math.max(0, 1 - ambient.nightFactor * 2.2);
  if (sunnyWeight > 0.02) {
    ctx.save();
    ctx.globalAlpha = sunnyWeight;
    // Tia nắng chiếu xiên (God-rays) cố định trên bản đồ — nhân vật đi xuyên qua vùng nắng vàng rực rỡ!
    const rayAlpha = 0.16;
    const isWarm = (minutes / 60 >= 16.0 || minutes / 60 <= 7.5);
    const rayCol = isWarm ? `rgba(255, 190, 92, ${(rayAlpha * 1.35).toFixed(3)})` : `rgba(254, 249, 195, ${rayAlpha.toFixed(3)})`;
    for (let i = 0; i < 8; i++) {
      const rx = 140 + i * 295 + Math.sin(timeMs / 4500 + i) * 28;
      const rw = 85 + (i % 3) * 35;
      if (rx + rw + 260 < minX || rx - 120 > maxX) continue;
      const grad = ctx.createLinearGradient(rx, 0, rx + 220, wH);
      grad.addColorStop(0, rayCol);
      grad.addColorStop(0.55, rayCol);
      grad.addColorStop(1, 'rgba(255, 245, 200, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + rw, 0);
      ctx.lineTo(rx + rw + 260, wH);
      ctx.lineTo(rx + 260, wH);
      ctx.closePath();
      ctx.fill();
    }

    // Bướm nhiều màu & cánh hoa bay lơ lửng tự nhiên trong thế giới
    for (let i = 0; i < 36; i++) {
      const wx = ((i * 151.3 + timeMs * 0.016 * (0.6 + (i % 4) * 0.22)) % wW);
      const wy = ((i * 89.7 + Math.sin(timeMs / 750 + i * 1.3) * 34) % (wH - 100)) + 50;
      if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;
      const flap = Math.sin(timeMs / 115 + i * 2.1) > 0;
      if (i % 3 === 0) {
        const wingCol = i % 9 === 0 ? '#fde047' : (i % 9 === 3 ? '#f9a8d4' : '#7dd3fc');
        ctx.fillStyle = wingCol;
        ctx.fillRect(Math.round(wx) - (flap ? 5 : 2), Math.round(wy) - 2, flap ? 4 : 2, 4);
        ctx.fillRect(Math.round(wx) + 1, Math.round(wy) - 2, flap ? 4 : 2, 4);
        ctx.fillStyle = '#381e0e';
        ctx.fillRect(Math.round(wx) - 1, Math.round(wy) - 1, 2, 4);
      } else {
        const a = 0.35 + 0.50 * Math.sin(timeMs / 520 + i * 1.9);
        ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round(wx), Math.round(wy), 4, 4);
      }
    }
    ctx.restore();
  }
  const cloudyWeight = mix.cloudy || 0;
  if (cloudyWeight > 0.02) {
    ctx.save();
    ctx.globalAlpha = cloudyWeight;
    // 1. Mảng bóng mây nhiều tầng cuộn trôi độc lập trên toàn bản đồ
    for (let i = 0; i < 12; i++) {
      const cw = 340 + (i % 3) * 160;
      const ch = 160 + (i % 2) * 80;
      const wx = ((timeMs * 0.036 + i * 290) % (wW + cw * 2)) - cw;
      const wy = ((i * 173 + 80) % (wH - 120)) + 60;
      if (wx + cw < minX || wx - cw > maxX || wy + ch < minY || wy - ch > maxY) continue;
      ctx.fillStyle = 'rgba(15, 28, 48, 0.20)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, cw * 0.52, ch * 0.44, 0, 0, Math.PI * 2);
      ctx.ellipse(wx + cw * 0.24, wy - ch * 0.16, cw * 0.36, ch * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(wx - cw * 0.22, wy + ch * 0.14, cw * 0.32, ch * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // 2. Dải gió lượn sóng + lá cây cuốn bay trong không gian thế giới
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 10; i++) {
      const gx = ((timeMs * 0.16 + i * 330) % (wW + 240)) - 120;
      const gy = ((i * 131 + 70) % (wH - 100)) + 50;
      if (gx + 140 < minX || gx - 40 > maxX || gy < minY || gy > maxY) continue;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + 48, gy - 14, gx + 96, gy + 4);
      ctx.quadraticCurveTo(gx + 124, gy + 12, gx + 142, gy - 6);
      ctx.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const lx = ((timeMs * 0.075 * (0.7 + (i % 3) * 0.25) + i * 187) % wW);
      const ly = ((i * 97 + Math.sin(timeMs / 420 + i) * 32 + timeMs * 0.015) % wH);
      if (lx < minX || lx > maxX || ly < minY || ly > maxY) continue;
      ctx.fillStyle = i % 3 === 0 ? '#d97706' : (i % 3 === 1 ? '#65a30d' : '#f59e0b');
      ctx.fillRect(Math.round(lx), Math.round(ly), 5, 3);
      ctx.fillRect(Math.round(lx) + 2, Math.round(ly) + 2, 3, 2);
    }
    ctx.restore();
  }
  ctx.restore();

  // 2. ĐOM ĐÓM PHÁT SÁNG BAY LƠ LỬNG KHI TRỜI TỐI (19:00 -> 05:00)
  if (ambient.nightFactor > 0.35 && weather !== 'storm') {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const baseWx = 1.5 + ((i * 7.31) % Math.max(4, mCols - 3));
      const baseWy = 3.0 + ((i * 4.77) % Math.max(4, mRows - 5));
      const wx = baseWx + Math.sin(timeMs / 1300 + i * 1.7) * 0.9;
      const wy = baseWy + Math.cos(timeMs / 1100 + i * 2.3) * 0.6;
      const { sx, sy } = worldToScreen(wx, wy);
      if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;
      const pulse = (0.4 + 0.6 * Math.sin(timeMs / 420 + i * 2.1)) * ambient.nightFactor;
      if (pulse < 0.15) continue;
      ctx.fillStyle = `rgba(217, 249, 157, ${(pulse * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(254, 249, 195, ${pulse.toFixed(2)})`;
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
    }
    ctx.restore();
  }

  // 3. LỚP PHỦ ÁNH SÁNG NGÀY/ĐÊM + ĐỤC LỖ ÁNH SÁNG ĐÈN LỒNG / NHÀ / LỬA TRẠI / HERO
  if (ambient.a > 0.015) {
    const lc = getLightCanvas(width, height);
    const lctx = lc.getContext('2d');
    lctx.clearRect(0, 0, width, height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(${ambient.r}, ${ambient.g}, ${ambient.b}, ${ambient.a.toFixed(3)})`;
    lctx.fillRect(0, 0, width, height);

    const lights = [];
    if (ambient.nightFactor > 0.12) {
      const flicker = Math.sin(timeMs / 110) * 6;
      // Ánh sáng đèn lồng mang theo người Hero
      lights.push({ wx: player.x, wy: player.y - 0.3, r: 130 + flicker * 0.5 });
      if (Array.isArray(opts?.lights)) {
        for (const pt of opts.lights) lights.push(pt);
      } else {
        // Cửa sổ sáng đèn Nhà Chính & Nhà Kho
        lights.push({ wx: 11.5, wy: 6.2, r: 175 });
        lights.push({ wx: 4.5,  wy: 6.5, r: 120 });
        // Quầy Bán Hàng trong Rừng (đèn lồng treo)
        lights.push({ wx: 25.1, wy: 8.6, r: 170 + flicker * 0.4 });
        // Lò rèn & các đống lửa trại
        for (const a of WORLD_DATA.animatedObjects) {
          lights.push({ wx: a.col, wy: a.row, r: 155 + flicker });
        }
      }

      lctx.globalCompositeOperation = 'destination-out';
      for (const pt of lights) {
        const { sx, sy } = worldToScreen(pt.wx, pt.wy);
        const rad = pt.r * scale;
        if (sx + rad < 0 || sx - rad > width || sy + rad < 0 || sy - rad > height) continue;
        const g = lctx.createRadialGradient(sx, sy, rad * 0.08, sx, sy, rad);
        g.addColorStop(0, `rgba(0,0,0,${(0.92 * ambient.nightFactor).toFixed(2)})`);
        g.addColorStop(0.55, `rgba(0,0,0,${(0.45 * ambient.nightFactor).toFixed(2)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(sx, sy, rad, 0, Math.PI * 2);
        lctx.fill();
      }
    }

    ctx.save();
    ctx.drawImage(lc, 0, 0);

    // Tỏa vầng sáng vàng ấm nhẹ quanh các nguồn sáng vào ban đêm
    if (ambient.nightFactor > 0.25) {
      for (const pt of lights) {
        const { sx, sy } = worldToScreen(pt.wx, pt.wy);
        const rad = pt.r * scale * 0.85;
        if (sx + rad < 0 || sx - rad > width || sy + rad < 0 || sy - rad > height) continue;
        const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad);
        g.addColorStop(0, `rgba(255, 204, 112, ${(0.20 * ambient.nightFactor).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 168, 76, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 4. MƯA RÀO & GIÔNG BÃO — FADE MƯỢT THEO weatherMix.rain + weatherMix.storm!
  const rainWeight = Math.min(1, (mix.rain || 0) + (mix.storm || 0));
  if (rainWeight > 0.02) {
    const isStorm = (mix.storm || 0) > (mix.rain || 0);
    const rMinX = cam.camX - 90;
    const rMaxX = cam.camX + cam.viewW + 90;
    const rMinY = cam.camY - 120;
    const rMaxY = cam.camY + cam.viewH + 90;

    ctx.save();
    ctx.globalAlpha = rainWeight;
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);

    // 4A. Sương mù ẩm bảng lảng trôi chậm sát mặt đất thế giới
    for (let i = 0; i < 8; i++) {
      const mw = 380 + (i % 3) * 140;
      const mh = 110 + (i % 2) * 45;
      const mx = ((timeMs * (isStorm ? 0.065 : 0.028) + i * 370) % (wW + mw * 2)) - mw;
      const my = ((i * 181 + 110) % (wH - 140)) + 70;
      if (mx + mw < rMinX || mx - mw > rMaxX || my + mh < rMinY || my - mh > rMaxY) continue;
      const grad = ctx.createRadialGradient(mx, my, 12, mx, my, mw * 0.5);
      grad.addColorStop(0, isStorm ? 'rgba(148, 197, 235, 0.16)' : 'rgba(186, 230, 253, 0.11)');
      grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(mx, my, mw * 0.5, mh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4B. 2 Tầng mưa rơi theo tọa độ thế giới (Tầng nền hạt dày + Tầng cận hạt sáng sắc & vòng nước kép)
    const layers = isStorm
      ? [
          { cellSz: 54, cycleMs: 420, fallH: 185, windDx: -62, len: 22, lw: 2.2, col: 'rgba(224, 242, 254, 0.85)', tailCol: 'rgba(56, 189, 248, 0.55)', splash: true },
          { cellSz: 66, cycleMs: 520, fallH: 155, windDx: -48, len: 14, lw: 1.4, col: 'rgba(125, 211, 252, 0.45)', tailCol: null, splash: false },
        ]
      : [
          { cellSz: 76, cycleMs: 560, fallH: 145, windDx: -22, len: 16, lw: 1.8, col: 'rgba(224, 242, 254, 0.78)', tailCol: 'rgba(125, 211, 252, 0.45)', splash: true },
          { cellSz: 92, cycleMs: 680, fallH: 120, windDx: -16, len: 10, lw: 1.2, col: 'rgba(186, 230, 253, 0.38)', tailCol: null, splash: false },
        ];

    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const gx0 = Math.max(0, Math.floor(rMinX / L.cellSz) - 1);
      const gx1 = Math.min(Math.ceil(wW / L.cellSz), Math.ceil(rMaxX / L.cellSz) + 1);
      const gy0 = Math.max(0, Math.floor(rMinY / L.cellSz) - 1);
      const gy1 = Math.min(Math.ceil(wH / L.cellSz), Math.ceil(rMaxY / L.cellSz) + 1);

      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const h = hash2D(gx * 17 + li * 53 + 3, gy * 31 + li * 29 + 11);
          const phaseOffset = (h % 1000) / 1000;
          const cycleIdx = Math.floor(timeMs / L.cycleMs + phaseOffset);
          const t = (timeMs / L.cycleMs + phaseOffset) % 1;

          const h2 = hash2D(gx * 13 + cycleIdx * 7 + li * 41, gy * 29 + cycleIdx * 19);
          const landX = gx * L.cellSz + (h2 % L.cellSz);
          const landY = gy * L.cellSz + ((h2 >> 8) % L.cellSz);
          if (landX < rMinX || landX > rMaxX || landY < rMinY || landY > rMaxY) continue;

          if (t < 0.70) {
            const ft = t / 0.70;
            const px = landX - L.windDx * (1 - ft);
            const py = landY - L.fallH * (1 - ft);
            const sx = (L.windDx / L.fallH) * L.len;

            if (L.tailCol) {
              ctx.strokeStyle = L.tailCol;
              ctx.lineWidth = L.lw + 1.2;
              ctx.beginPath();
              ctx.moveTo(px - sx * 1.45, py - L.len * 1.45);
              ctx.lineTo(px, py);
              ctx.stroke();
            }
            ctx.strokeStyle = L.col;
            ctx.lineWidth = L.lw;
            ctx.beginPath();
            ctx.moveTo(px - sx, py - L.len);
            ctx.lineTo(px, py);
            ctx.stroke();
          } else if (L.splash) {
            // Vòng sóng nước kép + 3 giọt văng tỏa tròn đúng tọa độ điểm chạm trên mặt đất!
            const st = (t - 0.70) / 0.30;
            const rx = 2.5 + st * (isStorm ? 12 : 9.5);
            const ry = rx * 0.46;
            const a = (1 - st) * (isStorm ? 0.85 : 0.72);
            ctx.strokeStyle = `rgba(224, 242, 254, ${a.toFixed(2)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(landX, landY, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();

            if (st > 0.25) {
              const rx2 = rx * 0.55;
              ctx.strokeStyle = `rgba(125, 211, 252, ${(a * 0.8).toFixed(2)})`;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.ellipse(landX, landY, rx2, rx2 * 0.46, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (st < 0.55) {
              const hop = Math.sin((st / 0.55) * Math.PI) * (isStorm ? 8 : 6);
              ctx.fillStyle = `rgba(240, 249, 255, ${a.toFixed(2)})`;
              ctx.fillRect(Math.round(landX - rx * 0.75), Math.round(landY - 2 - hop), 2.5, 2.5);
              ctx.fillRect(Math.round(landX + rx * 0.65), Math.round(landY - 1 - hop * 0.8), 2.5, 2.5);
              ctx.fillRect(Math.round(landX), Math.round(landY - 4 - hop * 1.15), 2, 2);
            }
          }
        }
      }
    }

    // 4C. Dải gió giật mạnh xé ngang không trung khi Giông Bão
    if (isStorm) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.26)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const gx = ((wW + 200) - ((timeMs * 0.42 + i * 260) % (wW + 240)));
        const gy = ((i * 113 + 60) % (wH - 80)) + 40;
        if (gx + 160 < rMinX || gx - 60 > rMaxX || gy < rMinY || gy > rMaxY) continue;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 110, gy + 26);
        ctx.stroke();
      }
    }

    // 5. TIA SÉT PHÂN NHÁNH HOÀNH TRÁNG + SÓNG XUNG KÍCH TẠI TỌA ĐỘ CỐ ĐỊNH TRÊN BẢN ĐỒ
    if (isStorm) {
      const boltElapsed = timeMs - (worldEnv.lightningStartMs ?? -99999);
      if (boltElapsed >= 0 && boltElapsed < 420) {
        // Nháy 2 nhịp đặc trưng của sét thật!
        const flicker = boltElapsed < 90 ? 1.0 : (boltElapsed < 150 ? 0.35 : (1 - (boltElapsed - 150) / 270));
        const tx = Math.max(140, Math.min(wW - 140, (worldEnv.lightningWorldX ?? 1100) * (wW / WORLD_W)));
        const ty = Math.max(180, Math.min(wH - 120, (worldEnv.lightningWorldY ?? 520) * (wH / WORLD_H)));
        const topY = ty - 480;

        const pts = [
          [tx - 24, topY],
          [tx + 18, topY + 95],
          [tx - 28, topY + 195],
          [tx + 24, topY + 290],
          [tx - 14, topY + 385],
          [tx, ty],
        ];
        const drawMain = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        };
        const drawBranches = () => {
          ctx.beginPath();
          ctx.moveTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[1][0] + 44, pts[1][1] + 58); ctx.lineTo(pts[1][0] + 62, pts[1][1] + 92);
          ctx.moveTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[2][0] - 48, pts[2][1] + 54); ctx.lineTo(pts[2][0] - 32, pts[2][1] + 88);
          ctx.moveTo(pts[3][0], pts[3][1]); ctx.lineTo(pts[3][0] + 38, pts[3][1] + 46);
        };

        // Hào quang điện xanh rực ngoài cùng
        ctx.strokeStyle = `rgba(56, 189, 248, ${(flicker * 0.55).toFixed(2)})`;
        ctx.lineWidth = 16;
        drawMain(); ctx.stroke();
        ctx.lineWidth = 7;
        drawBranches(); ctx.stroke();

        // Lớp giữa xanh sáng
        ctx.strokeStyle = `rgba(186, 230, 253, ${(flicker * 0.90).toFixed(2)})`;
        ctx.lineWidth = 7;
        drawMain(); ctx.stroke();
        ctx.lineWidth = 3.5;
        drawBranches(); ctx.stroke();

        // Lõi trắng chói
        ctx.strokeStyle = `rgba(255, 255, 255, ${flicker.toFixed(2)})`;
        ctx.lineWidth = 3;
        drawMain(); ctx.stroke();

        // Quầng sáng + vòng sóng xung kích lan rộng ngay điểm sét đánh xuống mặt đất
        const shockT = boltElapsed / 420;
        const glow = ctx.createRadialGradient(tx, ty, 4, tx, ty, 84);
        glow.addColorStop(0, `rgba(255, 255, 255, ${(flicker * 0.85).toFixed(2)})`);
        glow.addColorStop(0.4, `rgba(125, 211, 252, ${(flicker * 0.45).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(tx, ty, 84, 42, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - shockT) * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(tx, ty, 12 + shockT * 64, 6 + shockT * 30, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();

    // Chớp sáng bầu trời 2 nhịp khi sét đánh
    if (isStorm && lightningAlpha > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(224, 242, 254, ${(lightningAlpha * 0.52).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}

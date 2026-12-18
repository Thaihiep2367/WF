// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] farmCanvasEngine.js — Thế Giới Pixel 3 Khu Vực
// Dựng trực tiếp trên Canvas từ Tilemap Pixel Crawler - Free Pack:
//   Khu 1: Làng Nông Trại (Ao Làng + Sông Làng + Cầu gỗ #1)
//   Khu 2: Khu Rừng Nguyên Sinh (Suối Bắc + Hồ Rừng + Lửa Trại + Cầu gỗ #2)
//   Khu 3: Vách Núi & Cổng Hang Động (Thác Nước + Hồ Đáy Thác + Sông Núi + Cầu #3)
// ============================================================================
import { CROPS, ROLES, heroSpritePath, heroWalkFramePath } from '../data/gameCatalog';
import {
  MAP_COLS, MAP_ROWS, TILE_SIZE, WORLD_W, WORLD_H,
  PLOT_ORIGIN_X, PLOT_ORIGIN_Y, DEFAULT_SPAWN, INTERACT_ZONES, GROUND_MASK,
  TILE, WORLD_DATA, isTileBlocked, getZoneAt,
} from './worldTilemapData';
import {
  renderTerrainLayer, renderDepthSortedLayer, renderWorldHudAndMinimap,
  renderTimeAndWeatherOverlay, getSprite,
} from './worldTilemapRenderer';
import { getCompanionPetState, renderCompanionPet } from './petCompanion';
import { renderTutorialGuidanceOnCanvas } from './newbieTutorial';
import { getRemotePlayersInZone, drawRemotePlayer } from './remotePlayersRenderer';

export {
  MAP_COLS, MAP_ROWS, TILE_SIZE, WORLD_W, WORLD_H,
  PLOT_ORIGIN_X, PLOT_ORIGIN_Y, DEFAULT_SPAWN, INTERACT_ZONES, getZoneAt,
};

// Giữ tỷ lệ Pixel Art chuẩn 1:1 sắc nét (hình dáng nghiêng/uốn lượn tự nhiên đến từ địa hình, sông suối & vách núi xéo!)
export const MAP_SKEW_X = 0;
export const MAP_TILT_Y = 1.0;

// Danh sách các ô đất trồng tự nhiên trong khu vườn (giữ 16 ô gốc 0..15 + mở rộng ra các khoảng đất trống xung quanh)
export const FARM_PLOT_TILES = (() => {
  const tiles = [];
  const seen = new Set();
  const add = (col, row) => {
    const key = `${col},${row}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push({ col, row });
  };
  // 16 ô gốc (4x4) để giữ tương thích hoàn toàn với save cũ
  for (let r = PLOT_ORIGIN_Y; r < PLOT_ORIGIN_Y + 4; r++) {
    for (let c = PLOT_ORIGIN_X; c < PLOT_ORIGIN_X + 4; c++) {
      add(c, r);
    }
  }
  // Tự động cho phép trồng trọt trên TẤT CẢ các ô đất màu nâu (TILE.DIRT) thông thoáng trên toàn bản đồ!
  for (let r = 1; r < MAP_ROWS - 1; r++) {
    for (let c = 1; c < MAP_COLS - 1; c++) {
      if (WORLD_DATA.ground[r][c] === TILE.DIRT && !isTileBlocked(c + 0.5, r + 0.5)) {
        add(c, r);
      }
    }
  }
  return tiles;
})();

export const FARM_PLOT_COUNT = FARM_PLOT_TILES.length;

/** Tính tâm (x, y theo đơn vị ô) của 1 ô đất canh tác */
export function plotIndexToCenter(plotIndex) {
  const t = FARM_PLOT_TILES[plotIndex];
  if (t) return { x: t.col + 0.5, y: t.row + 0.5 };
  return {
    x: PLOT_ORIGIN_X + (plotIndex % 4) + 0.5,
    y: PLOT_ORIGIN_Y + Math.floor(plotIndex / 4) + 0.5,
  };
}

/** Tính toán Camera 2.5D nghiêng nhẹ theo chân Hero (không bao giờ lộ viền đen!) */
export function getFarmCamera(width, height, player) {
  const minScaleY = height / (WORLD_H * MAP_TILT_Y);
  const minScaleX = (width + Math.abs(MAP_SKEW_X) * height / MAP_TILT_Y) / WORLD_W;
  const scale = Math.max(1.0, minScaleX, minScaleY);
  const viewW = width / scale;
  const viewH = height / (scale * MAP_TILT_Y);
  const skewPadX = Math.abs(MAP_SKEW_X) * (viewH / 2);

  const minCx = Math.min(WORLD_W / 2, viewW / 2 + skewPadX);
  const maxCx = Math.max(WORLD_W / 2, WORLD_W - viewW / 2 - skewPadX);
  const minCy = Math.min(WORLD_H / 2, viewH / 2);
  const maxCy = Math.max(WORLD_H / 2, WORLD_H - viewH / 2);

  const cx = Math.max(minCx, Math.min(maxCx, player.x * TILE_SIZE));
  const cy = Math.max(minCy, Math.min(maxCy, player.y * TILE_SIZE));
  const camX = cx - viewW / 2;
  const camY = cy - viewH / 2;
  return { scale, camX, camY, cx, cy, viewW, viewH, skewPadX };
}

/** Chuyển tọa độ click/tap trên Canvas sang tọa độ ô (col, row) (nghịch đảo chuẩn ma trận nghiêng 2.5D!) */
export function screenToFarmWorld(clientX, clientY, canvas, player) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  const { scale, cx, cy } = getFarmCamera(canvas.width, canvas.height, player);
  const hw = canvas.width / 2;
  const hh = canvas.height / 2;
  const dy = (sy - hh) / (scale * MAP_TILT_Y);
  const dx = (sx - hw) / scale - MAP_SKEW_X * dy;
  const wx = (cx + dx) / TILE_SIZE;
  const wy = (cy + dy) / TILE_SIZE;
  return { wx, wy, col: Math.floor(wx), row: Math.floor(wy) };
}

/** Kiểm tra điểm (nx, ny) có bị chặn bởi Sông/Hồ, Vách núi, Nhà cửa hay Cây cối không */
export function isFarmBlocked(nx, ny) {
  return isTileBlocked(nx, ny);
}

/** Vẽ 1 frame hoàn chỉnh của Thế Giới 3 Khu Vực (Góc nghiêng 2.5D + Nước động + Y-Sorting + Hero + Minimap) */
export function renderFarmCanvas(ctx, width, height, state, timeMs) {
  ctx.imageSmoothingEnabled = false; // Giữ nét Pixel Art tuyệt đối!

  const { player, plots, role, nearZone, worldEnv, activePet, guideTarget } = state;
  const cam = getFarmCamera(width, height, player);
  const { scale, camX, camY, cx, cy, viewW, viewH, skewPadX } = cam;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  // Áp dụng phép biến đổi Camera nghiêng 2.5D (nghiêng mặt đất & sông hồ, giữ nét sắc!)
  ctx.translate(width / 2, height / 2);
  ctx.transform(scale, 0, MAP_SKEW_X * scale, MAP_TILT_Y * scale, 0, 0);
  ctx.translate(-cx, -cy);

  // 1. LAYER 0: ĐỊA HÌNH TILEMAP (Mở rộng vùng cắt ngang theo độ nghiêng để luôn phủ kín góc!)
  renderTerrainLayer(ctx, camX - skewPadX - TILE_SIZE, camY, viewW + (skewPadX + TILE_SIZE) * 2, viewH, timeMs);

  // 2. LAYER 1: CÁC Ô ĐẤT CANH TÁC TẠI KHU VƯỜN NÔNG TRẠI
  renderFarmPlots(ctx, plots, player, timeMs, worldEnv);

  // 3. LAYER 2: Y-SORTED DEPTH LAYER (Vật thể đứng thẳng tự nhiên trên mặt đất nghiêng 2.5D!)
  const tiltInfo = { skewX: MAP_SKEW_X, tiltY: MAP_TILT_Y };
  const drawHero = () => {
    const hx = player.x * TILE_SIZE;
    const hy = player.y * TILE_SIZE;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.transform(1, 0, -MAP_SKEW_X / MAP_TILT_Y, 1 / MAP_TILT_Y, 0, 0);
    ctx.translate(-hx, -hy);
    renderHero(ctx, player, role, timeMs);
    ctx.restore();
  };
  const extraDrawables = [];
  if (activePet) {
    const petSt = getCompanionPetState();
    extraDrawables.push({
      y: petSt.y,
      draw: () => renderCompanionPet(ctx, TILE_SIZE, timeMs, activePet),
    });
  }
  const remoteFriends = getRemotePlayersInZone('farm');
  for (const rp of remoteFriends) {
    extraDrawables.push({
      y: rp.y,
      draw: () => drawRemotePlayer(ctx, rp, TILE_SIZE, timeMs),
    });
  }
  renderDepthSortedLayer(ctx, camX - skewPadX, camY, viewW + skewPadX * 2, viewH, player.y, drawHero, timeMs, tiltInfo, player.x, extraDrawables);

  ctx.restore();

  // 4.5. LAYER KHÍ QUYỂN: NGÀY/ĐÊM + ĐÈN LỒNG / LỬA TRẠI + ĐOM ĐÓM + MƯA / GIÔNG BÃO + SÉT
  renderTimeAndWeatherOverlay(ctx, width, height, cam, player, worldEnv, timeMs);

  // 4.6. MŨI TÊN DẪN ĐƯỜNG TÂN THỦ (STEP-BY-STEP)
  if (guideTarget) {
    renderTutorialGuidanceOnCanvas(ctx, width, height, cam, player, guideTarget, TILE_SIZE, timeMs);
  }

  // 5. LAYER 4 (SCREEN HUD): TÊN KHU VỰC HIỆN TẠI + MINI-MAP 3 KHU VỰC
  renderWorldHudAndMinimap(ctx, width, height, player, timeMs);
}

function renderFarmPlots(ctx, plots, player, timeMs, worldEnv) {
  const P = 3; // 1 pixel nghệ thuật = 3px canvas (16x16 * 3 = 48px)
  const Y_OFF = -6; // Nhích ruộng lên trên 2 pixel nghệ thuật cho khớp nền đất
  const isRaining = worldEnv?.weather === 'rain' || worldEnv?.weather === 'storm';

  // Tập các ô đã tưới (hoặc đang có mưa) để nối liền mạch giữa các ô kề nhau và tạo răng cưa ở rìa ngoài
  const wateredSet = new Set();
  for (let i = 0; i < FARM_PLOT_TILES.length; i++) {
    const pl = plots?.[i];
    if (pl && pl.state !== 'Empty' && (pl.isWatered || isRaining)) {
      wateredSet.add(`${FARM_PLOT_TILES[i].col},${FARM_PLOT_TILES[i].row}`);
    }
  }

  for (let i = 0; i < FARM_PLOT_TILES.length; i++) {
    const { col, row } = FARM_PLOT_TILES[i];
    const px = col * TILE_SIZE;
    const py = row * TILE_SIZE + Y_OFF;
    const pl = plots?.[i] || { state: 'Empty' };
    const isWet = Boolean(pl.isWatered || isRaining);

    if (pl.state !== 'Empty') {
      // Đất xới khô giữ nguyên màu đất gốc; khi tưới/mưa vẽ mảng đất ẩm răng cưa pixel-art (nối liền ô kề nhau)
      if (isWet) {
        const hasN = wateredSet.has(`${col},${row - 1}`);
        const hasS = wateredSet.has(`${col},${row + 1}`);
        const hasW = wateredSet.has(`${col - 1},${row}`);
        const hasE = wateredSet.has(`${col + 1},${row}`);

        ctx.fillStyle = 'rgba(44, 22, 6, 0.64)';
        // Lõi trung tâm (nối kín các cạnh kề ô ướt khác)
        const x0 = hasW ? px : px + P;
        const y0 = hasN ? py : py + P;
        const x1 = hasE ? px + TILE_SIZE : px + TILE_SIZE - P;
        const y1 = hasS ? py + TILE_SIZE : py + TILE_SIZE - P;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

        // Răng cưa pixel-art ở các rìa ngoài (không vuông sắc cạnh)
        if (!hasN) {
          for (let sx = 2; sx <= 12; sx += 3) ctx.fillRect(px + sx * P, py, 2 * P, P);
        }
        if (!hasS) {
          for (let sx = 1; sx <= 13; sx += 3) ctx.fillRect(px + sx * P, py + TILE_SIZE - P, 2 * P, P);
        }
        if (!hasW) {
          for (let sy = 2; sy <= 12; sy += 3) ctx.fillRect(px, py + sy * P, P, 2 * P);
        }
        if (!hasE) {
          for (let sy = 1; sy <= 13; sy += 3) ctx.fillRect(px + TILE_SIZE - P, py + sy * P, P, 2 * P);
        }
      }

      // 3 rãnh luống pixel-art (khớp lưới 3px, hơi lệch tự nhiên)
      ctx.fillStyle = pl.isWatered ? 'rgba(26, 12, 2, 0.65)' : 'rgba(104, 64, 28, 0.40)';
      ctx.fillRect(px + 2 * P, py + 3 * P, 11 * P, P);
      ctx.fillRect(px + 3 * P, py + 7 * P, 11 * P, P);
      ctx.fillRect(px + 2 * P, py + 11 * P, 12 * P, P);

      if (pl.state === 'Harvestable' || pl.state === 'Pest') {
        ctx.strokeStyle = pl.state === 'Harvestable' ? '#ffe066' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + P, py + P, TILE_SIZE - 2 * P, TILE_SIZE - 2 * P);
      }
    }

    if (pl.cropKey && pl.state !== 'Empty' && pl.state !== 'Tilled') {
      const spec = CROPS.find(x => x.key === pl.cropKey);
      const sheet = getSprite(spec?.growth);
      if (sheet && spec?.growthFrames && spec.growthFrames.length > 0) {
        const fw = spec.frameW || 16;
        const fh = spec.frameH || 16;
        let frameIdx = spec.growthFrames[0];
        if (pl.state === 'Harvestable') {
          // Chín: cây vẫn cắm thẳng chắc chắn xuống đất ở frame trưởng thành cuối cùng (không lơ lửng!)
          frameIdx = spec.growthFrames[spec.growthFrames.length - 1];
        } else if (pl.isWatered) {
          const prog = Math.max(0, Math.min(0.99, 1 - (pl.remainingSeconds || 0) / Math.max(1, spec.growSec)));
          const stageIdx = Math.min(spec.growthFrames.length - 2, 1 + Math.floor(prog * (spec.growthFrames.length - 2)));
          frameIdx = spec.growthFrames[stageIdx];
        }
        const drawW = 32;
        const drawH = fh === 32 ? 44 : 32;
        // Cắm gốc cây sát xuống mặt đất ô ruộng
        const drawY = fh === 32 ? (py + TILE_SIZE - drawH - 4) : (py + TILE_SIZE - drawH - 6);
        ctx.drawImage(sheet, frameIdx * fw, 0, fw, fh, px + (TILE_SIZE - drawW) / 2, drawY, drawW, drawH);

        // Khi cây chín -> hiện biểu tượng quả/sản phẩm nhún nhẹ ngay phía trên tán cây!
        if (pl.state === 'Harvestable') {
          const icon = getSprite(spec?.icon);
          if (icon) {
            const bounce = Math.sin(timeMs / 170 + i) * 2.5;
            const iconSz = 20;
            ctx.drawImage(icon, px + (TILE_SIZE - iconSz) / 2, drawY - iconSz + 4 + bounce, iconSz, iconSz);
          }
        }
      } else {
        const icon = getSprite(pl.state === 'Harvestable' ? spec?.icon : (spec?.seedIcon || spec?.icon));
        const bounce = pl.state === 'Harvestable' ? Math.sin(timeMs / 170 + i) * 3 : 0;
        if (icon) ctx.drawImage(icon, px + 9, py + 7 + bounce, 30, 30);
      }

      if (pl.state === 'Growing' && !pl.isWatered) {
        ctx.fillStyle = 'rgba(24, 96, 178, 0.92)';
        ctx.fillRect(px + 3, py + TILE_SIZE - 15, TILE_SIZE - 6, 12);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TUOI [2]', px + TILE_SIZE / 2, py + TILE_SIZE - 6);
      }
      if (pl.state === 'Growing' && pl.isWatered && pl.remainingSeconds > 0) {
        ctx.fillStyle = 'rgba(32, 18, 8, 0.85)';
        ctx.fillRect(px + 5, py + TILE_SIZE - 15, TILE_SIZE - 10, 12);
        ctx.fillStyle = '#fff3cf';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${pl.remainingSeconds}s`, px + TILE_SIZE / 2, py + TILE_SIZE - 6);
      }
      if (pl.state === 'Pest') {
        const pulse = Math.sin(timeMs / 140) > 0;
        ctx.fillStyle = pulse ? '#d63031' : '#991b1b';
        ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, 13);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, 13);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SAU! [F]', px + TILE_SIZE / 2, py + 12);
      }
    }
  }

  // Ô vuông đỏ pixel nhắm ngay trước mặt nhân vật (khớp Y_OFF của ruộng)
  const aim = getAimTile(player);
  if (tileToPlotIndex(aim.col, aim.row) >= 0) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(aim.col * TILE_SIZE + 2, aim.row * TILE_SIZE + Y_OFF + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }
}

function renderHero(ctx, player, role, timeMs) {
  const hx = player.x * TILE_SIZE;
  const hy = player.y * TILE_SIZE;
  const hasWalkFrames = Boolean(ROLES[role]?.walkFrames);
  const walkCycle = timeMs / 88;
  const stepBob = player.moving ? Math.abs(Math.sin(walkCycle)) * (hasWalkFrames ? 2.5 : 5.5) : 0;

  // Bóng đổ mềm dưới chân Hero
  const shadowRx = player.moving ? 15 - stepBob * 0.45 : 16;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 14, shadowRx, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hạt bụi bước chân pixel khi di chuyển
  if (player.moving) {
    const dustPhase = (timeMs % 280) / 280;
    const dustR = Math.max(1.5, 4.0 * (1 - dustPhase));
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - dustPhase);
    ctx.fillStyle = '#e7d2a7';
    ctx.fillRect(Math.round(hx - 10 - dustPhase * 8), Math.round(hy + 12 - dustPhase * 4), Math.round(dustR * 2), Math.round(dustR * 1.4));
    ctx.fillRect(Math.round(hx + 6 + dustPhase * 6), Math.round(hy + 13 - dustPhase * 3), Math.round(dustR * 1.6), Math.round(dustR * 1.2));
    ctx.restore();
  }

  const rotSp = getSprite(heroSpritePath(role, player.facing));
  let sp = rotSp;
  let isWalkSprite = false;
  if (player.moving && hasWalkFrames) {
    const frameIdx = Math.floor(timeMs / 95) % ROLES[role].walkFrames;
    const wPath = heroWalkFramePath(role, player.facing, frameIdx);
    getSprite(heroWalkFramePath(role, player.facing, (frameIdx + 1) % ROLES[role].walkFrames));
    const walkSp = getSprite(wPath);
    if (walkSp) {
      sp = walkSp;
      isWalkSprite = true;
    }
  }

  if (sp) {
    if (player.moving && !hasWalkFrames) {
      const stride = Math.sin(walkCycle);
      const tilt = stride * 0.085;
      const sx = 1 + Math.abs(stride) * 0.04;
      const sy = 1 - Math.abs(stride) * 0.04;
      ctx.save();
      ctx.translate(hx, hy + 14 - stepBob);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);
      ctx.drawImage(sp, -30, -58, 60, 60);
      ctx.restore();
    } else if (isWalkSprite) {
      const baseW = (rotSp && rotSp.naturalWidth > 0) ? rotSp.naturalWidth : 32;
      const baseH = (rotSp && rotSp.naturalHeight > 0) ? rotSp.naturalHeight : 32;
      const dw = Math.round(60 * (sp.naturalWidth / baseW));
      const dh = Math.round(60 * (sp.naturalHeight / baseH));
      ctx.drawImage(sp, Math.round(hx - dw / 2), Math.round(hy - 14 - dh / 2 - stepBob), dw, dh);
    } else {
      ctx.drawImage(sp, hx - 30, hy - 44 - stepBob, 60, 60);
    }
  }
}

/** Tính ô đất phía trước mặt nhân vật dựa theo hướng nhìn hiện tại */
export function getAimTile(player) {
  let dc = 0, dr = 0;
  if (player.facing.includes('north')) dr = -1;
  if (player.facing.includes('south')) dr = 1;
  if (player.facing.includes('west'))  dc = -1;
  if (player.facing.includes('east'))  dc = 1;
  return {
    col: Math.max(0, Math.min(MAP_COLS - 1, Math.floor(player.x) + dc)),
    row: Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(player.y) + dr)),
  };
}

/** Chuyển tọa độ ô (col, row) sang chỉ số ô đất canh tác (-1 nếu nằm ngoài khu đất trồng) */
export function tileToPlotIndex(col, row) {
  return FARM_PLOT_TILES.findIndex(t => t.col === col && t.row === row);
}

/** Kiểm tra tọa độ ô (wx, wy) có phải mặt nước (Ao Làng, Sông, Hồ Rừng) để múc nước không */
export function isClickOnWaterSource(wx, wy) {
  const col = Math.floor(wx);
  const row = Math.floor(wy);
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return false;
  return GROUND_MASK[row]?.[col] === '~';
}

/** Kiểm tra nhân vật (px, py) có đang đứng sát bờ nước (Ao Làng, Sông, Hồ) để múc nước vào bình tưới không */
export function isNearWaterSource(px, py) {
  const r0 = Math.max(0, Math.floor(py - 1.6));
  const r1 = Math.min(MAP_ROWS - 1, Math.floor(py + 1.6));
  const c0 = Math.max(0, Math.floor(px - 1.6));
  const c1 = Math.min(MAP_COLS - 1, Math.floor(px + 1.6));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (GROUND_MASK[r]?.[c] === '~') {
        const dist = Math.hypot(px - (c + 0.5), py - (r + 0.5));
        if (dist <= 1.75) return 'pond';
      }
    }
  }
  return null;
}

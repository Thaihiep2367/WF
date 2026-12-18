// ============================================================================
// houseInteriorScene.js — Không Gian Bên Trong Nhà Chính (Sàn Gỗ Trống)
// Bấm [E] trước cửa Nhà Chính để vào; đi xuống ô cửa phía dưới-giữa để ra ngoài.
// ============================================================================
import { ROLES, HOUSE_DECOR_MAP, COLLECTIBLE_MAP, COLLECTIBLE_RARITIES, heroSpritePath, heroWalkFramePath } from '../data/gameCatalog';
import { getSprite } from './worldTilemapRenderer';
import { getAmbientLighting, getSkyColors, getWeatherMix } from './worldTimeWeather';
import { getCompanionPetState, renderCompanionPet } from './petCompanion';

export const HOUSE_COLS = 16;
export const HOUSE_ROWS = 12;
export const HOUSE_TILE = 48;
export const HOUSE_W = HOUSE_COLS * HOUSE_TILE;
export const HOUSE_H = HOUSE_ROWS * HOUSE_TILE;

/** Tính toán vị trí và tỷ lệ zoom chuẩn của căn phòng trên Canvas (dùng chung cho render + click chuột!) */
export function getHouseLayout(width, height) {
  const scale = Math.min((width * 0.92) / HOUSE_W, (height * 0.86) / HOUSE_H);
  const drawW = Math.round(HOUSE_W * scale);
  const drawH = Math.round(HOUSE_H * scale);
  const ox = Math.round((width - drawW) / 2);
  const oy = Math.round((height - drawH) / 2) - 14;
  return { scale, drawW, drawH, ox, oy };
}

/** Chuyển tọa độ chuột trên màn hình sang tọa độ ô (col, row) trong Nhà Chính (16x12) */
export function screenToHouseTile(clientX, clientY, canvas) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
  const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
  const { scale, ox, oy } = getHouseLayout(canvas.width, canvas.height);
  const wx = (sx - ox) / (scale * HOUSE_TILE);
  const wy = (sy - oy) / (scale * HOUSE_TILE);
  const col = Math.floor(wx);
  const row = Math.floor(wy);
  const inside = wx >= 0 && wx <= HOUSE_COLS && wy >= 0 && wy <= HOUSE_ROWS;
  return { wx, wy, col, row, inside };
}

/** Lấy ô ngắm phía trước mặt nhân vật (khi dùng phím Space/E mà không rê chuột) */
export function getHouseAimTile(player) {
  const f = player?.facing || 'south';
  let dx = 0, dy = 0;
  if (f.includes('north')) dy = -1;
  if (f.includes('south')) dy = 1;
  if (f.includes('west')) dx = -1;
  if (f.includes('east')) dx = 1;
  return {
    col: Math.floor((player?.x ?? 4.5) + dx * 0.95),
    row: Math.floor((player?.y ?? 9.0) + dy * 0.95),
  };
}

/** Tính toán hướng xoay thực tế của 1 món nội thất (sprite đa hướng / xoay thảm 90° / lật ngang pixel-art) */
export function getDecorOrientation(spec, rawRot = 0) {
  if (!spec) return { rot: 0, w: 1, h: 1, drawW: 1, drawH: 1, sprite: '', flipX: false, rotate90: false, dirLabel: 'Mặc định', maxRot: 1 };
  const rotInt = Math.floor(Number(rawRot) || 0);

  // 1. Đồ có sprite riêng theo từng hướng (Ghế 4 hướng Xuống/Phải/Lên/Trái, Sofa 2 hướng Xuống/Lên)
  if (Array.isArray(spec.rotSprites) && spec.rotSprites.length > 1) {
    const len = spec.rotSprites.length;
    const r = ((rotInt % len) + len) % len;
    return {
      rot: r,
      w: spec.w,
      h: spec.h,
      drawW: spec.drawW,
      drawH: spec.drawH,
      sprite: spec.rotSprites[r],
      flipX: false,
      rotate90: false,
      dirLabel: spec.rotLabels?.[r] || `Hướng ${r + 1}`,
      maxRot: len,
    };
  }

  // 2. Thảm trải sàn chữ nhật xoay ngang/dọc 90° (đổi kích thước chân đế w <-> h!)
  if (spec.rotate90) {
    const r = ((rotInt % 2) + 2) % 2;
    const w = r === 1 ? spec.h : spec.w;
    const h = r === 1 ? spec.w : spec.h;
    const drawW = r === 1 ? spec.drawH : spec.drawW;
    const drawH = r === 1 ? spec.drawW : spec.drawH;
    return {
      rot: r,
      w,
      h,
      drawW,
      drawH,
      sprite: spec.sprite,
      flipX: false,
      rotate90: r === 1,
      dirLabel: r === 1 ? `Dọc (${w}×${h})` : `Ngang (${w}×${h})`,
      maxRot: 2,
    };
  }

  // 3. Các món 3/4 khác -> lật gương ngang sắc nét (không xoay ngược gây vỡ góc nhìn 3/4)
  const r = ((rotInt % 2) + 2) % 2;
  return {
    rot: r,
    w: spec.w,
    h: spec.h,
    drawW: spec.drawW,
    drawH: spec.drawH,
    sprite: spec.sprite,
    flipX: r === 1,
    rotate90: false,
    dirLabel: r === 1 ? 'Lật ngang' : 'Mặc định',
    maxRot: 2,
  };
}

/** Kiểm tra xem 1 món nội thất có đặt hợp lệ tại (col, row) với hướng xoay rot hay không */
export function canPlaceHouseDecor(decorKey, rawCol, rawRow, houseDecor = [], player = null, rawRot = 0) {
  const spec = HOUSE_DECOR_MAP[decorKey];
  if (!spec) return { ok: false, reason: 'Món nội thất không hợp lệ!', col: rawCol, row: rawRow, rot: 0 };

  const ori = getDecorOrientation(spec, rawRot);
  const col = Math.floor(rawCol);
  // Với đồ treo tường: tự động bám đúng hàng tường gỗ (row = 2) nếu người chơi rê vào vùng tường (row 1..3)
  const row = spec.layer === 'wall' && rawRow >= 1 && rawRow <= 3 ? 2 : Math.floor(rawRow);
  const list = Array.isArray(houseDecor) ? houseDecor : [];

  if (spec.layer === 'wall') {
    if (row !== 2) return { ok: false, reason: 'Đồ treo tường chỉ đặt được lên mảng tường gỗ phía trên!', col, row, rot: ori.rot };
    if (col < 1 || col + ori.w > HOUSE_COLS - 1) return { ok: false, reason: 'Vượt quá mép tường gỗ!', col, row, rot: ori.rot };
    // Không che 2 ô cửa sổ (cột 4..5 và cột 10..11)
    if ((col < 6 && col + ori.w > 4) || (col < 12 && col + ori.w > 10)) {
      return { ok: false, reason: 'Không thể treo che lên khung cửa sổ!', col, row, rot: ori.rot };
    }
    for (const d of list) {
      const ds = HOUSE_DECOR_MAP[d.decorKey];
      if (!ds || ds.layer !== 'wall') continue;
      const dOri = getDecorOrientation(ds, d.rot);
      if (col < d.col + dOri.w && col + ori.w > d.col) {
        return { ok: false, reason: `Vị trí này đã treo ${ds.nameVi}!`, col, row, rot: ori.rot };
      }
    }
    return { ok: true, reason: '', col, row, rot: ori.rot };
  }

  // Đồ đặt sàn (floor) & thảm sàn (rug): nằm trong sàn gỗ (col 1..14, row 4..9)
  if (col < 1 || col + ori.w > HOUSE_COLS - 1 || row < 4 || row + ori.h > 10) {
    return { ok: false, reason: 'Hãy đặt vào các ô sàn gỗ sáng bên trong phòng!', col, row, rot: ori.rot };
  }

  // Không cho đặt đồ cứng (floor) chặn ngay cửa ra vào (col 3..5, row 9)
  if (spec.layer === 'floor' && col < 6 && col + ori.w > 3 && row + ori.h > 9) {
    return { ok: false, reason: 'Không thể đặt đồ chặn lối cửa ra vào!', col, row, rot: ori.rot };
  }

  // Không chồng lên đồ cùng tầng (rug không chồng rug; floor không chồng floor — nhưng floor ĐƯỢC đặt lên rug!)
  for (const d of list) {
    const ds = HOUSE_DECOR_MAP[d.decorKey];
    if (!ds || ds.layer !== spec.layer) continue;
    const dOri = getDecorOrientation(ds, d.rot);
    const overlap = col < d.col + dOri.w && col + ori.w > d.col && row < d.row + dOri.h && row + ori.h > d.row;
    if (overlap) {
      return { ok: false, reason: `Vị trí đang có ${ds.nameVi}!`, col, row, rot: ori.rot };
    }
  }

  // Đồ cứng không đặt đè ngay chỗ nhân vật đang đứng (tránh kẹt người)
  if (spec.layer === 'floor' && player) {
    const px1 = player.x - 0.30, px2 = player.x + 0.30;
    const py1 = player.y + 0.08, py2 = player.y + 0.36;
    if (px2 > col + 0.08 && px1 < col + ori.w - 0.08 && py2 > row + 0.08 && py1 < row + ori.h - 0.08) {
      return { ok: false, reason: 'Hãy bước ra khỏi ô này trước khi đặt đồ!', col, row, rot: ori.rot };
    }
  }

  return { ok: true, reason: '', col, row, rot: ori.rot };
}

/** Tìm món nội thất tại tọa độ (wx, wy) để gỡ bằng Búa (ưu tiên đồ đứng/treo tường trước, rồi mới tới thảm!) */
export function findHouseDecorAt(wx, wy, houseDecor = []) {
  const list = Array.isArray(houseDecor) ? houseDecor : [];
  const hitTest = (d, spec) => {
    const ori = getDecorOrientation(spec, d.rot);
    const x1 = d.col;
    const x2 = d.col + ori.drawW;
    const y2 = spec.layer === 'wall' ? (d.row + 0.8) : (d.row + ori.h);
    const y1 = y2 - ori.drawH;
    return wx >= x1 && wx <= x2 && wy >= y1 && wy <= y2;
  };
  // 1. Ưu tiên đồ treo tường & đồ đặt sàn (duyệt ngược để trúng món vẽ đè trên cùng)
  for (let i = list.length - 1; i >= 0; i--) {
    const d = list[i];
    const spec = HOUSE_DECOR_MAP[d.decorKey];
    if (spec && spec.layer !== 'rug' && hitTest(d, spec)) return { ...d, spec };
  }
  // 2. Sau đó mới tới thảm trải sàn nằm bên dưới
  for (let i = list.length - 1; i >= 0; i--) {
    const d = list[i];
    const spec = HOUSE_DECOR_MAP[d.decorKey];
    if (spec && spec.layer === 'rug' && hitTest(d, spec)) return { ...d, spec };
  }
  return null;
}

// Tọa độ 2 ô kính cửa sổ trên ảnh gốc house_interior_floor.png (863x724)
const HOUSE_WINDOWS = [
  { id: 'left',  imgX: 217, imgY: 55, imgW: 84, imgH: 65, seed: 1 },
  { id: 'right', imgX: 563, imgY: 55, imgW: 83, imgH: 65, seed: 2 },
];

let houseWindowCache = null;

/** Tách riêng song gỗ khung cửa sổ 1 lần để vẽ đè lên bầu trời & thời tiết sống động phía sau kính */
function getHouseWindowCache(floorImg) {
  if (!floorImg || !floorImg.naturalWidth) return null;
  if (houseWindowCache && houseWindowCache.srcImg === floorImg) return houseWindowCache;

  const w = floorImg.naturalWidth;
  const h = floorImg.naturalHeight;
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(floorImg, 0, 0);

  const sx = w / 863;
  const sy = h / 724;
  const windows = HOUSE_WINDOWS.map((win) => {
    const x0 = Math.round(win.imgX * sx);
    const y0 = Math.round(win.imgY * sy);
    const ww = Math.round(win.imgW * sx);
    const wh = Math.round(win.imgH * sy);
    const data = tctx.getImageData(x0, y0, ww, wh);
    const d = data.data;

    // Tạo lớp song gỗ cửa sổ trong suốt (bỏ các ô kính sáng vàng trắng gốc)
    const mullion = document.createElement('canvas');
    mullion.width = ww;
    mullion.height = wh;
    const mctx = mullion.getContext('2d');
    const out = mctx.createImageData(ww, wh);
    for (let i = 0; i < ww * wh; i++) {
      const p = i * 4;
      const r = d[p], g = d[p + 1], b = d[p + 2], a = d[p + 3];
      const isGlass = r > 222 && g > 208 && b > 150;
      if (!isGlass && a > 0) {
        out.data[p] = r;
        out.data[p + 1] = g;
        out.data[p + 2] = b;
        out.data[p + 3] = a;
      }
    }
    mctx.putImageData(out, 0, 0);

    return {
      mullion,
      worldX: (x0 / w) * HOUSE_W,
      worldY: (y0 / h) * HOUSE_H,
      worldW: (ww / w) * HOUSE_W,
      worldH: (wh / h) * HOUSE_H,
      seed: win.seed,
    };
  });

  houseWindowCache = { srcImg: floorImg, windows };
  return houseWindowCache;
}

/** Vẽ bầu trời, mặt trời/trăng/sao, mây, mưa & tia chớp chuyển mượt liên tục qua từng ô cửa sổ */
function renderHouseWindows(ctx, floorImg, env, timeMs) {
  const cache = getHouseWindowCache(floorImg);
  if (!cache) return;

  const minutes = env?.visualMinutes ?? env?.minutes ?? (12 * 60);
  const mix = getWeatherMix(env);
  const lightningAlpha = env?.lightningAlpha ?? 0;
  const ambient = getAmbientLighting(minutes, env?.weather, mix);
  const sky = getSkyColors(minutes, mix);
  const h = (((minutes % 1440) + 1440) % 1440) / 60;

  const rainWeight = Math.min(1, (mix.rain || 0) + (mix.storm || 0));
  const stormWeight = mix.storm || 0;
  const nightW = Math.max(0, Math.min(1, (ambient.nightFactor - 0.15) / 0.75));
  const daySunW = Math.max(0, 1 - nightW) * Math.min(1, (mix.sunny || 0) + (mix.cloudy || 0) * 0.45);
  // Độ ấm bình minh/hoàng hôn mượt liên tục
  const warmSun = Math.max(
    Math.max(0, 1 - Math.abs(h - 6.2) / 1.8),
    Math.max(0, 1 - Math.abs(h - 17.5) / 1.8)
  );

  for (const win of cache.windows) {
    const { worldX: wx, worldY: wy, worldW: ww, worldH: wh, seed } = win;
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();

    // 1. Nền bầu trời nội suy liên tục 24h + thời tiết
    const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(1, sky.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(wx, wy, ww, wh);

    // 2A. Sao lấp lánh & Trăng lưỡi liềm hiện/ẩn mượt theo nightW
    const starVis = nightW * (1 - rainWeight * 0.78);
    if (starVis > 0.03) {
      for (let i = 0; i < 8; i++) {
        const sx = wx + 5 + ((i * 19 + seed * 13) % Math.max(10, Math.floor(ww - 10)));
        const sy = wy + 4 + ((i * 11 + seed * 7) % Math.max(8, Math.floor(wh * 0.65)));
        const tw = (0.45 + 0.55 * Math.abs(Math.sin(timeMs / 520 + i * 1.7 + seed))) * starVis;
        ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
      if (seed === 2) {
        const moonAlpha = nightW * (1 - stormWeight * 0.85);
        if (moonAlpha > 0.04) {
          const mx = Math.round(wx + ww * 0.68);
          const my = Math.round(wy + wh * 0.34);
          ctx.save();
          ctx.globalAlpha = moonAlpha;
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(mx - 4, my - 4, 8, 8);
          ctx.fillStyle = sky.top;
          ctx.fillRect(mx - 1, my - 4, 4, 4);
          ctx.restore();
        }
      }
    }

    // 2B. Mặt trời di chuyển & mờ dần mượt khi chuyển ngày/đêm hoặc kéo mây mưa
    if (daySunW > 0.03) {
      const dayT = Math.max(0, Math.min(1, (h - 5.2) / 13.4));
      const sunX = Math.round(wx + ww * (0.16 + dayT * 0.68));
      const sunY = Math.round(wy + wh * (0.72 - Math.sin(dayT * Math.PI) * 0.50));
      const sr = 254;
      const sg = Math.round(240 - warmSun * 94);
      const sb = Math.round(138 - warmSun * 78);
      ctx.save();
      ctx.globalAlpha = daySunW;
      ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.30)`;
      ctx.fillRect(sunX - 7, sunY - 7, 14, 14);
      ctx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
      ctx.fillRect(sunX - 4, sunY - 4, 8, 8);
      ctx.restore();
    }

    // 3. Mây trôi ngang (độ dày & tốc độ thay đổi mượt theo weatherMix)
    const cloudSpeed = 0.005 + (mix.cloudy || 0) * 0.002 + (mix.rain || 0) * 0.004 + stormWeight * 0.009;
    for (let c = 0; c < 4; c++) {
      // Mây thứ 0 luôn hiện nhẹ; mây 1..3 hiện dần khi chuyển sang Có Mây / Mưa / Bão
      const cWeight = c === 0 ? 1 : Math.min(1, (mix.cloudy || 0) * (c <= 2 ? 1 : 0.4) + rainWeight);
      if (cWeight < 0.03) continue;
      const cw = 18 + (c % 2) * 8;
      const ch = 6 + (c % 2) * 2;
      const travel = ww + cw + 12;
      const cx = wx - cw + ((timeMs * cloudSpeed + c * 29 + seed * 17) % travel);
      const cy = wy + 6 + (c % 3) * 11;
      const baseR = Math.round(255 - nightW * 165 - rainWeight * 145 - stormWeight * 65 + warmSun * (1 - rainWeight) * 10);
      const baseG = Math.round(255 - nightW * 155 - rainWeight * 135 - stormWeight * 70 - warmSun * (1 - rainWeight) * 45);
      const baseB = Math.round(255 - nightW * 135 - rainWeight * 110 - stormWeight * 60 - warmSun * (1 - rainWeight) * 110);
      const cAlpha = cWeight * (0.76 - nightW * 0.28);
      ctx.fillStyle = `rgba(${Math.max(25, Math.min(255, baseR))}, ${Math.max(32, Math.min(255, baseG))}, ${Math.max(45, Math.min(255, baseB))}, ${cAlpha.toFixed(2)})`;
      ctx.fillRect(Math.round(cx), Math.round(cy), cw, ch);
      ctx.fillRect(Math.round(cx + 3), Math.round(cy - 3), cw - 6, 3);
    }

    // 4. Hạt mưa rơi xiên ngoài kính hiện/tắt mượt theo rainWeight
    if (rainWeight > 0.02) {
      const dropCount = Math.round(10 + stormWeight * 7);
      const fallSpeed = 0.08 + stormWeight * 0.045;
      ctx.save();
      ctx.globalAlpha = rainWeight;
      ctx.strokeStyle = stormWeight > 0.4 ? 'rgba(186, 230, 253, 0.72)' : 'rgba(186, 230, 253, 0.56)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let d = 0; d < dropCount; d++) {
        const px = wx + ((d * 13 + seed * 7 + timeMs * 0.025) % (ww + 10)) - 5;
        const py = wy + ((d * 17 + seed * 11 + timeMs * fallSpeed) % (wh + 10)) - 6;
        ctx.moveTo(px, py);
        ctx.lineTo(px - (2.2 + stormWeight * 1.4), py + 7);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. Chớp sét sáng lóe qua cửa sổ khi Giông Bão
    if (lightningAlpha > 0.02) {
      ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(0.85, lightningAlpha * 1.25).toFixed(2)})`;
      ctx.fillRect(wx, wy, ww, wh);
    }

    ctx.restore();

    // 6. Vẽ lại song gỗ khung cửa sổ sắc nét đè lên phía trước kính
    ctx.drawImage(win.mullion, wx, wy, ww, wh);
  }
}

// Điểm xuất phát ngay cửa vào phía dưới-trái phòng (khớp vị trí cửa xanh bên ngoài!)
export const HOUSE_SPAWN = { x: 4.5, y: 9.6 };
// Tọa độ trả về ngay trước cửa xanh Nhà Chính ngoài nông trại
export const HOUSE_EXIT_FARM = { x: 10.3, y: 8.25 };

export const HOUSE_FLOOR_IMG = '/assets/PixelCrawler/CustomBuildings/house_interior_floor.png?v=3';
getSprite(HOUSE_FLOOR_IMG);

/** Kiểm tra va chạm tường xung quanh & đồ nội thất cứng bên trong Nhà Chính (chừa ô cửa dưới-trái để đi ra!) */
export function isHouseBlocked(nx, ny, houseDecor = []) {
  // Cho phép bước vào cửa phía dưới-trái (x: 3.6..5.4, y: 9.8..11.4) để tự động ra ngoài
  if (nx >= 3.6 && nx <= 5.4 && ny >= 9.8 && ny <= 11.4) return false;
  if (nx < 1.1 || nx > HOUSE_COLS - 1.1) return true;
  if (ny < 3.75 || ny > HOUSE_ROWS - 1.55) return true;

  // Va chạm vùng chân nhân vật với đồ nội thất đặt sàn (layer === 'floor'); thảm (rug) & tranh treo (wall) đi qua tự do!
  if (Array.isArray(houseDecor) && houseDecor.length > 0) {
    const px1 = nx - 0.28;
    const px2 = nx + 0.28;
    const py1 = ny + 0.14;
    const py2 = ny + 0.36;
    for (const d of houseDecor) {
      const spec = HOUSE_DECOR_MAP[d.decorKey];
      if (!spec || spec.layer !== 'floor') continue;
      const ori = getDecorOrientation(spec, d.rot);
      if (px2 > d.col + 0.08 && px1 < d.col + ori.w - 0.08 && py2 > d.row + 0.10 && py1 < d.row + ori.h - 0.08) {
        return true;
      }
    }
  }
  return false;
}

/** Kiểm tra nhân vật có đang đứng gần cửa chính phía dưới-trái để bấm [E] ra ngoài không */
export function isNearHouseExit(player) {
  return player.y >= 9.2 && player.x >= 3.4 && player.x <= 5.6;
}

// Cache làm mờ mượt khi nhân vật đứng phía sau đồ nội thất cao trong Nhà Chính
const houseFadeMap = new Map();
function stepHouseAlpha(key, occluded, minAlpha = 0.42) {
  const prev = houseFadeMap.get(key) ?? 1;
  const target = occluded ? minAlpha : 1;
  const next = Math.abs(target - prev) < 0.015 ? target : prev + (target - prev) * 0.22;
  houseFadeMap.set(key, next);
  return next;
}

/** Hàm vẽ 1 món nội thất (hỗ trợ sprite đa hướng, xoay thảm 90°, lật gương ngang & spritesheet animation!) */
function drawHouseDecorSprite(ctx, spec, col, row, timeMs, alpha = 1, rawRot = 0) {
  const ori = getDecorOrientation(spec, rawRot);
  const sp = getSprite(ori.sprite);
  if (!sp) return;
  const dw = Math.round(ori.drawW * HOUSE_TILE);
  const dh = Math.round(ori.drawH * HOUSE_TILE);
  const dx = Math.round(col * HOUSE_TILE);
  const baseY = spec.layer === 'wall' ? Math.round((row + 0.8) * HOUSE_TILE) : Math.round((row + ori.h) * HOUSE_TILE);
  const dy = baseY - dh;

  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;

  // Bóng đổ dịu nhẹ dưới chân đồ nội thất đặt sàn
  if (spec.layer === 'floor' && alpha >= 0.99) {
    ctx.fillStyle = 'rgba(20, 10, 4, 0.24)';
    ctx.fillRect(dx + 4, baseY - 6, dw - 8, 8);
  }

  const drawRaw = (x, y, w, h) => {
    if (spec.frames && spec.frames > 1 && spec.frameW && spec.frameH) {
      const fIdx = Math.floor((timeMs / 1000) * (spec.fps || 6)) % spec.frames;
      ctx.drawImage(sp, fIdx * spec.frameW, 0, spec.frameW, spec.frameH, x, y, w, h);
    } else {
      ctx.drawImage(sp, x, y, w, h);
    }
  };

  if (ori.rotate90) {
    // Xoay thảm phẳng 90° quanh tâm ô chân đế
    ctx.translate(dx + dw / 2, dy + dh / 2);
    ctx.rotate(Math.PI / 2);
    drawRaw(-dh / 2, -dw / 2, dh, dw);
  } else if (ori.flipX) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    drawRaw(0, 0, dw, dh);
  } else {
    drawRaw(dx, dy, dw, dh);
  }
  ctx.restore();
}

/** Kiểm tra có thể đặt Cổ Vật Sưu Tập lên ô (col, row) trong Nhà Chính (đặt được cả trên sàn lẫn mặt bàn!) */
export function canPlaceHouseCollectible(col, row, houseCollectibles = [], player = null) {
  if (col < 1 || col > 14 || row < 4 || row > 9) {
    return { ok: false, reason: 'Hãy đặt cổ vật trong khu vực sàn gỗ bên trong nhà!' };
  }
  if (row === 9 && col >= 3 && col <= 5) {
    return { ok: false, reason: 'Không thể chặn lối cửa ra vào!' };
  }
  const dup = (houseCollectibles || []).find(c => c.col === col && c.row === row);
  if (dup) {
    return { ok: false, reason: 'Ô này đã có cổ vật trưng bày rồi!' };
  }
  if (player && Math.floor(player.x) === col && Math.floor(player.y) === row) {
    return { ok: false, reason: 'Hãy bước ra khỏi ô này trước khi đặt bệ trưng bày!' };
  }
  return { ok: true, col, row };
}

/** Tìm cổ vật đang trưng bày tại tọa độ (wx, wy) để gỡ bằng Búa Gỡ Đồ */
export function findHouseCollectibleAt(wx, wy, houseCollectibles = []) {
  const col = Math.floor(wx);
  const row = Math.floor(wy);
  const hit = (houseCollectibles || []).find(c => c.col === col && c.row === row);
  if (!hit) return null;
  const spec = COLLECTIBLE_MAP[hit.itemId];
  return spec ? { ...hit, spec } : null;
}

/** Vẽ 1 cổ vật trưng bày trên Bệ Gỗ-Vàng (hoặc đặt trực tiếp trên mặt bàn) kèm hào quang độ hiếm */
function drawHouseCollectibleSprite(ctx, itemId, col, row, timeMs, alpha = 1, onTable = false) {
  const spec = COLLECTIBLE_MAP[itemId];
  if (!spec) return;
  const rar = COLLECTIBLE_RARITIES[spec.rarity] || COLLECTIBLE_RARITIES.common;
  const sp = getSprite(spec.icon);
  const cx = (col + 0.5) * HOUSE_TILE;
  const baseY = (row + 1) * HOUSE_TILE;
  const floatAmp = (spec.rarity === 'legendary' || spec.rarity === 'epic') ? 3.2 : 1.2;
  const bob = Math.sin(timeMs / 420 + col * 1.3 + row) * floatAmp;

  ctx.save();
  ctx.globalAlpha = alpha;

  const glowY = onTable ? baseY - 30 : baseY - 22;
  const grad = ctx.createRadialGradient(cx, glowY, 3, cx, glowY, 26);
  grad.addColorStop(0, rar.glow);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, glowY, 26, 0, Math.PI * 2);
  ctx.fill();

  if (!onTable) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 4, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c3317';
    ctx.fillRect(Math.round(cx - 14), Math.round(baseY - 19), 28, 15);
    ctx.fillStyle = '#7c4722';
    ctx.fillRect(Math.round(cx - 12), Math.round(baseY - 17), 24, 11);
    ctx.fillStyle = '#3b1e0d';
    ctx.fillRect(Math.round(cx - 15), Math.round(baseY - 22), 30, 5);
    ctx.fillStyle = rar.color;
    ctx.fillRect(Math.round(cx - 13), Math.round(baseY - 21), 26, 3);
  } else {
    ctx.fillStyle = rar.color;
    ctx.globalAlpha = alpha * 0.65;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 22, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }

  if (sp) {
    const sz = 32;
    const itemY = (onTable ? baseY - 52 : baseY - 50) + bob;
    ctx.drawImage(sp, Math.round(cx - sz / 2), Math.round(itemY), sz, sz);
  }

  if (spec.rarity === 'epic' || spec.rarity === 'legendary') {
    const spA = 0.45 + 0.55 * Math.abs(Math.sin(timeMs / 280 + col));
    ctx.fillStyle = `rgba(254, 240, 138, ${spA.toFixed(2)})`;
    ctx.fillRect(Math.round(cx + Math.cos(timeMs / 600 + row) * 14), Math.round(glowY - 10 + Math.sin(timeMs / 480) * 6), 3, 3);
  }
  ctx.restore();
}

/** Vẽ 1 frame bên trong Nhà Chính (sàn gỗ + cửa sổ thời tiết + nội thất & cổ vật Y-sort + lưới đặt đồ / khung gỡ bằng Búa) */
export function renderHouseInteriorCanvas(ctx, width, height, state, timeMs) {
  ctx.imageSmoothingEnabled = false;
  const {
    player, role, worldEnv, houseDecor = [], houseCollectibles = [],
    heldMeta = null, hoverTile = null, placeRot = 0, activePet = null,
    placingCollectibleId = null,
  } = state;

  // Nền tối ấm xung quanh căn phòng (chuẩn Stardew Valley khi vào trong nhà!)
  ctx.fillStyle = '#181210';
  ctx.fillRect(0, 0, width, height);

  // Phóng to căn phòng rộng rõ ràng trên màn hình (chừa khoảng trống gọn cho thanh hotbar phía dưới)
  const { scale, ox, oy } = getHouseLayout(width, height);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const floorImg = getSprite(HOUSE_FLOOR_IMG);
  if (floorImg) {
    ctx.drawImage(floorImg, 0, 0, HOUSE_W, HOUSE_H);
    // Đồng bộ bầu trời, ngày/đêm & thời tiết hiển thị trực tiếp qua 2 ô cửa sổ!
    renderHouseWindows(ctx, floorImg, worldEnv, timeMs);
  } else {
    // Fallback tạm nếu ảnh đang tải
    ctx.fillStyle = '#c89252';
    ctx.fillRect(HOUSE_TILE, HOUSE_TILE * 2, HOUSE_W - HOUSE_TILE * 2, HOUSE_H - HOUSE_TILE * 3);
  }

  const decorList = Array.isArray(houseDecor) ? houseDecor : [];
  const colList = Array.isArray(houseCollectibles) ? houseCollectibles : [];
  const isPlacingCol = Boolean(placingCollectibleId && COLLECTIBLE_MAP[placingCollectibleId]);
  const isPlacing = !isPlacingCol && heldMeta?.kind === 'decor' && Boolean(heldMeta.decor);
  const isHammer = !isPlacingCol && heldMeta?.id === 'tool:hammer';

  // 1a. LƯỚI VÀNG KHI ĐANG CHỌN ĐẶT TRƯNG BÀY CỔ VẬT SƯU TẬP
  if (isPlacingCol) {
    ctx.save();
    for (let r = 4; r <= 9; r++) {
      for (let c = 1; c <= 14; c++) {
        const isDoor = r === 9 && c >= 3 && c <= 5;
        ctx.fillStyle = isDoor ? 'rgba(239, 68, 68, 0.14)' : 'rgba(250, 204, 21, 0.10)';
        ctx.fillRect(c * HOUSE_TILE, r * HOUSE_TILE, HOUSE_TILE, HOUSE_TILE);
        ctx.strokeStyle = isDoor ? 'rgba(239, 68, 68, 0.35)' : 'rgba(250, 204, 21, 0.42)';
        ctx.lineWidth = 1;
        ctx.strokeRect(c * HOUSE_TILE + 0.5, r * HOUSE_TILE + 0.5, HOUSE_TILE - 1, HOUSE_TILE - 1);
      }
    }
    ctx.restore();
  }

  // 1. VẼ LƯỚI Ô ĐẶT ĐỒ KHI NGƯỜI CHƠI ĐANG CẦM MÓN NỘI THẤT TRÊN TAY!
  if (isPlacing) {
    const spec = heldMeta.decor;
    ctx.save();
    if (spec.layer === 'wall') {
      // Hiện các ô tường gỗ có thể treo tranh/khiên (bỏ qua 2 khung cửa sổ)
      for (let c = 1; c < HOUSE_COLS - 1; c++) {
        const isWin = (c >= 4 && c <= 5) || (c >= 10 && c <= 11);
        ctx.fillStyle = isWin ? 'rgba(239, 68, 68, 0.14)' : 'rgba(253, 224, 71, 0.14)';
        ctx.fillRect(c * HOUSE_TILE, 1 * HOUSE_TILE, HOUSE_TILE, HOUSE_TILE * 2);
        ctx.strokeStyle = isWin ? 'rgba(239, 68, 68, 0.35)' : 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(c * HOUSE_TILE + 0.5, 1 * HOUSE_TILE + 0.5, HOUSE_TILE - 1, HOUSE_TILE * 2 - 1);
      }
    } else {
      // Hiện lưới sàn 14x6 ô gọn gàng cho đồ đặt sàn / thảm
      ctx.strokeStyle = 'rgba(255, 248, 220, 0.28)';
      ctx.lineWidth = 1;
      for (let r = 4; r <= 9; r++) {
        for (let c = 1; c <= 14; c++) {
          const isDoor = spec.layer === 'floor' && r === 9 && c >= 3 && c <= 5;
          if (isDoor) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
            ctx.fillRect(c * HOUSE_TILE, r * HOUSE_TILE, HOUSE_TILE, HOUSE_TILE);
          }
          ctx.strokeRect(c * HOUSE_TILE + 0.5, r * HOUSE_TILE + 0.5, HOUSE_TILE - 1, HOUSE_TILE - 1);
        }
      }
    }
    ctx.restore();
  }

  // 2. VẼ ĐỒ TREO TƯỜNG (layer === 'wall')
  for (const d of decorList) {
    const spec = HOUSE_DECOR_MAP[d.decorKey];
    if (spec && spec.layer === 'wall') drawHouseDecorSprite(ctx, spec, d.col, d.row, timeMs, 1, d.rot);
  }

  // 3. VẼ THẢM TRẢI SÀN (layer === 'rug' — luôn nằm dưới bàn ghế & nhân vật!)
  for (const d of decorList) {
    const spec = HOUSE_DECOR_MAP[d.decorKey];
    if (spec && spec.layer === 'rug') drawHouseDecorSprite(ctx, spec, d.col, d.row, timeMs, 1, d.rot);
  }

  // 4. SẮP XẾP CHIỀU SÂU 2.5D (Y-SORT) CHO NỘI THẤT ĐẶT SÀN & NHÂN VẬT
  const drawHero = () => {
    const hx = player.x * HOUSE_TILE;
    const hy = player.y * HOUSE_TILE;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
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
  };

  const heroSortY = player.y + 0.25;
  const hxPx = player.x * HOUSE_TILE;
  const hyPx = player.y * HOUSE_TILE;
  const depthItems = [{ type: 'hero', sortY: heroSortY }];
  if (activePet) {
    const petSt = getCompanionPetState();
    depthItems.push({ type: 'pet', sortY: petSt.y + 0.22 });
  }
  for (const d of decorList) {
    const spec = HOUSE_DECOR_MAP[d.decorKey];
    if (spec && spec.layer === 'floor') {
      const ori = getDecorOrientation(spec, d.rot);
      depthItems.push({ type: 'decor', d, spec, ori, sortY: d.row + ori.h });
    }
  }
  const hasTableAt = (c, r) => decorList.some(d => {
    const sp = HOUSE_DECOR_MAP[d.decorKey];
    if (!sp || sp.layer !== 'floor') return false;
    const ori = getDecorOrientation(sp, d.rot);
    return c >= d.col && c < d.col + ori.w && r >= d.row && r < d.row + ori.h;
  });
  for (const colItem of colList) {
    const onTable = hasTableAt(colItem.col, colItem.row);
    depthItems.push({
      type: 'collectible',
      colItem,
      onTable,
      sortY: colItem.row + (onTable ? 1.42 : 0.95),
    });
  }
  depthItems.sort((a, b) => a.sortY - b.sortY);
  for (const item of depthItems) {
    if (item.type === 'hero') drawHero();
    else if (item.type === 'pet') renderCompanionPet(ctx, HOUSE_TILE, timeMs, activePet);
    else if (item.type === 'collectible') {
      drawHouseCollectibleSprite(ctx, item.colItem.itemId, item.colItem.col, item.colItem.row, timeMs, 1, item.onTable);
    } else {
      const dx = item.d.col * HOUSE_TILE;
      const dw = item.ori.drawW * HOUSE_TILE;
      const dh = item.ori.drawH * HOUSE_TILE;
      const dy = (item.d.row + item.ori.h) * HOUSE_TILE - dh;
      const occluded = item.sortY > heroSortY
        && (hxPx + 18 > dx + 4) && (hxPx - 18 < dx + dw - 4)
        && (hyPx + 10 > dy + 4) && (hyPx - 40 < dy + dh - 4);
      const alpha = stepHouseAlpha(item.d.uid || `${item.d.decorKey}:${item.d.col}:${item.d.row}`, occluded, 0.42);
      drawHouseDecorSprite(ctx, item.spec, item.d.col, item.d.row, timeMs, alpha, item.d.rot);
    }
  }

  // 5a. BÓNG MỜ GHOST PREVIEW KHI ĐANG ĐẶT CỔ VẬT TRƯNG BÀY
  if (isPlacingCol && hoverTile && hoverTile.inside) {
    const chk = canPlaceHouseCollectible(hoverTile.col, hoverTile.row, colList, player);
    const gx = hoverTile.col * HOUSE_TILE;
    const gy = hoverTile.row * HOUSE_TILE;
    ctx.save();
    ctx.fillStyle = chk.ok ? 'rgba(250, 204, 21, 0.28)' : 'rgba(239, 68, 68, 0.30)';
    ctx.fillRect(gx, gy, HOUSE_TILE, HOUSE_TILE);
    ctx.strokeStyle = chk.ok ? '#fde047' : '#f87171';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(gx + 1, gy + 1, HOUSE_TILE - 2, HOUSE_TILE - 2);
    ctx.restore();
    drawHouseCollectibleSprite(ctx, placingCollectibleId, hoverTile.col, hoverTile.row, timeMs, chk.ok ? 0.85 : 0.45, hasTableAt(hoverTile.col, hoverTile.row));
  }

  // 5b. KHUNG ĐỎ NHẬN DIỆN KHI CẦM BÚA RÊ LÊN CỔ VẬT TRƯNG BÀY
  if (isHammer && hoverTile && hoverTile.inside) {
    const hitCol = findHouseCollectibleAt(hoverTile.wx, hoverTile.wy, colList);
    if (hitCol) {
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(hitCol.col * HOUSE_TILE + 2, hitCol.row * HOUSE_TILE + 2, HOUSE_TILE - 4, HOUSE_TILE - 4);
      ctx.restore();
    }
  }

  // 5. Ô GHOST PREVIEW XANH/ĐỎ KHI CẦM ĐỒ NỘI THẤT ĐỂ ĐẶT (HỖ TRỢ XOAY [R] / CHUỘT PHẢI!)
  const activeOri = isPlacing ? getDecorOrientation(heldMeta.decor, placeRot) : null;
  if (isPlacing && activeOri) {
    const spec = heldMeta.decor;
    const aim = (hoverTile && hoverTile.inside) ? hoverTile : getHouseAimTile(player);
    const check = canPlaceHouseDecor(spec.key, aim.col, aim.row, decorList, player, placeRot);
    const pulse = 0.72 + 0.28 * Math.sin(timeMs / 170);

    // Tô ô chân đế (footprint) Xanh (đặt được) / Đỏ (bị vướng)
    const fx = check.col * HOUSE_TILE;
    const fy = (spec.layer === 'wall' ? 1 : check.row) * HOUSE_TILE;
    const fw = activeOri.w * HOUSE_TILE;
    const fh = (spec.layer === 'wall' ? 2 : activeOri.h) * HOUSE_TILE;

    ctx.save();
    ctx.fillStyle = check.ok ? `rgba(34, 197, 94, ${(0.28 * pulse).toFixed(2)})` : `rgba(239, 68, 68, ${(0.34 * pulse).toFixed(2)})`;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeStyle = check.ok ? '#4ade80' : '#f87171';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(fx + 1.5, fy + 1.5, fw - 3, fh - 3);
    ctx.restore();

    // Vẽ bóng mờ (ghost preview) đúng món đồ theo hướng xoay hiện tại
    drawHouseDecorSprite(ctx, spec, check.col, check.row, timeMs, check.ok ? 0.75 : 0.42, placeRot);
  }

  // 6. KHUNG HIGHLIGHT GỠ ĐỒ KHI CẦM BÚA GỠ ĐỒ (tool:hammer)
  if (isHammer) {
    const probe = (hoverTile && hoverTile.inside)
      ? { wx: hoverTile.wx, wy: hoverTile.wy }
      : (() => { const a = getHouseAimTile(player); return { wx: a.col + 0.5, wy: a.row + 0.5 }; })();
    const target = findHouseDecorAt(probe.wx, probe.wy, decorList);
    if (target) {
      const { spec } = target;
      const tOri = getDecorOrientation(spec, target.rot);
      const dx = target.col * HOUSE_TILE;
      const baseY = spec.layer === 'wall' ? (target.row + 0.8) * HOUSE_TILE : (target.row + tOri.h) * HOUSE_TILE;
      const dy = baseY - tOri.drawH * HOUSE_TILE;
      const dw = tOri.drawW * HOUSE_TILE;
      const dh = tOri.drawH * HOUSE_TILE;
      const pulse = 0.65 + 0.35 * Math.sin(timeMs / 150);

      ctx.save();
      ctx.fillStyle = `rgba(245, 158, 11, ${(0.22 * pulse).toFixed(2)})`;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(dx + 1.5, dy + 1.5, dw - 3, dh - 3);
      ctx.setLineDash([]);

      // Nhãn nhỏ ngay trên món đồ đang nhắm gỡ
      const tag = `🔨 Gỡ: ${spec.nameVi}`;
      ctx.font = 'bold 11px monospace';
      const tw = ctx.measureText(tag).width + 14;
      const tx = Math.max(4, Math.min(HOUSE_W - tw - 4, dx + dw / 2 - tw / 2));
      const ty = Math.max(6, dy - 22);
      ctx.fillStyle = 'rgba(28, 16, 8, 0.92)';
      ctx.fillRect(tx, ty, tw, 18);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, 18);
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(tag, tx + tw / 2, ty + 13);
      ctx.restore();
    }
  }

  // 7. PHỦ ÁNH SÁNG PHÒNG + ÁNH SÁNG ẤM TỪ LÒ SƯỞI, ĐÈN ĐỨNG, CHÂN NẾN, VẠC PHÉP!
  if (worldEnv) {
    const vMin = worldEnv.visualMinutes ?? worldEnv.minutes;
    const amb = getAmbientLighting(vMin, worldEnv.weather, getWeatherMix(worldEnv));
    const indoorAlpha = Math.min(0.38, amb.a * 0.58);
    if (indoorAlpha > 0.01) {
      ctx.fillStyle = `rgba(${amb.r}, ${amb.g}, ${amb.b}, ${indoorAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, HOUSE_W, HOUSE_H);
    }
    // Ánh sáng ấm tỏa ra từ các món nội thất phát sáng (rõ nhất vào chiều/tối/mưa)
    const glowBoost = 0.45 + 0.55 * Math.min(1, amb.nightFactor + amb.a);
    for (const d of decorList) {
      const spec = HOUSE_DECOR_MAP[d.decorKey];
      if (!spec?.glow) continue;
      const gx = (d.col + spec.drawW * 0.5) * HOUSE_TILE;
      const gy = (d.row + spec.h - spec.drawH * 0.45) * HOUSE_TILE;
      const flick = 0.94 + 0.06 * Math.sin(timeMs / 110 + d.col * 2.1 + d.row);
      const rad = spec.glow.radius * flick;
      const grad = ctx.createRadialGradient(gx, gy, 6, gx, gy, rad);
      grad.addColorStop(0, spec.glow.color);
      grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glowBoost * flick;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Chớp sét hắt nhẹ ánh sáng xanh trắng vào phòng khi Giông Bão
    if ((worldEnv.lightningAlpha ?? 0) > 0.02) {
      ctx.fillStyle = `rgba(210, 232, 255, ${(worldEnv.lightningAlpha * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, HOUSE_W, HOUSE_H);
    }
  }

  ctx.restore();

  // Banner nhỏ góc trên-trái báo đang ở trong Nhà Chính + hướng dẫn chế độ Trang Trí / Gỡ Đồ
  ctx.fillStyle = 'rgba(28, 18, 12, 0.88)';
  ctx.fillRect(14, 14, 215, 34);
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 215, 34);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('🏠 BÊN TRONG NHÀ CHÍNH', 24, 35);

  if (isPlacing || isHammer) {
    const hint = isPlacing && activeOri
      ? `🪑 ${heldMeta.label} (${activeOri.w}×${activeOri.h} • ${activeOri.dirLabel}) — [Click] Đặt • [R] Xoay`
      : '🔨 Đang cầm Búa Gỡ Đồ — Click vào nội thất để gỡ về túi';
    ctx.font = 'bold 11px monospace';
    const hw = Math.max(215, ctx.measureText(hint).width + 22);
    ctx.fillStyle = isPlacing ? 'rgba(20, 48, 28, 0.90)' : 'rgba(54, 30, 12, 0.90)';
    ctx.fillRect(14, 54, hw, 28);
    ctx.strokeStyle = isPlacing ? '#4ade80' : '#f59e0b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(14, 54, hw, 28);
    ctx.fillStyle = isPlacing ? '#dcfce7' : '#fde68a';
    ctx.fillText(hint, 24, 72);
  }
}

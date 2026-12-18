// ============================================================================
// magicSanctumScene.js — Khu Vực Riêng: Đền Cổ Ma Thuật & Cửa Hàng Gacha
// Load trực tiếp ảnh bản đồ nguyên tấm `magic_temple_gacha_map.png` (không ghép ô lẻ).
// ============================================================================
import { ROLES, heroSpritePath, heroWalkFramePath } from '../data/gameCatalog';
import { getSprite } from './worldTilemapRenderer';
import { getCompanionPetState, renderCompanionPet } from './petCompanion';

export const MAGIC_COLS = 26;
export const MAGIC_ROWS = 18;
export const MAGIC_TILE = 48; // 16px * 3 = 48px chuẩn Pixel Crawler
export const MAGIC_W = MAGIC_COLS * MAGIC_TILE;
export const MAGIC_H = MAGIC_ROWS * MAGIC_TILE;

// Điểm xuất phát khi bước từ bờ sông phía Nam nông trại vào Đền Cổ Gacha
export const MAGIC_SPAWN = { x: 13.0, y: 2.8 };
// Tọa độ quay lại Nông Trại (dải đất cỏ thông thoáng giữa Cầu #2 và Cầu #3)
export const MAGIC_RETURN_FARM = { x: 35.0, y: 20.4 };

// Điểm tương tác tại bệ đá ma thuật trung tâm sân đền
export const MAGIC_ZONES = [
  { id: 'magic_gacha', label: '[F] CỬA HÀNG MA THUẬT (GACHA)', x: 13.0, y: 9.2, r: 2.2, color: '#c084fc' },
];

export const MAGIC_MAP_IMG = '/assets/PixelCrawler/CustomBuildings/magic_temple_gacha_map.png?v=2';
export const MAGIC_FIRE_IMG = '/assets/Effect/PixelFire/brazier_fire_red.png';
getSprite(MAGIC_MAP_IMG);
getSprite(MAGIC_FIRE_IMG);

// 4 trụ đá trên sân Đền Cổ (tọa độ tâm mặt trên trụ đá theo lưới 26x18)
const MAGIC_BRAZIERS = [
  { x: 6.08, y: 7.02, baseY: 7.45, frameOffset: 0, flip: false, phase: 0.0 },
  { x: 6.08, y: 12.02, baseY: 12.45, frameOffset: 2, flip: true, phase: 1.8 },
  { x: 19.92, y: 7.02, baseY: 7.45, frameOffset: 5, flip: true, phase: 3.6 },
  { x: 19.92, y: 12.02, baseY: 12.45, frameOffset: 7, flip: false, phase: 5.1 },
];

// Hitbox tường, cột đổ, hồ nước và 4 trụ lửa (khớp pixel bản đồ 26x18, chừa thông 4 lối đi Bắc/Nam/Đông/Tây)
const MAGIC_COLLIDERS = [
  // Tường đá phía Bắc (chừa lối cầu thang Bắc: x = 11.35..14.65)
  { x1: 0.0, y1: 0.0, x2: 11.35, y2: 5.0 },
  { x1: 14.65, y1: 0.0, x2: 26.0, y2: 5.0 },
  // Cột đổ & đá vỡ góc trên-trái và trên-phải
  { x1: 1.6, y1: 5.0, x2: 3.4, y2: 6.9 },
  { x1: 22.6, y1: 5.0, x2: 24.4, y2: 6.9 },
  // Tường đá phía Tây (chừa lối đi Tây: y = 7.95..10.05)
  { x1: 0.0, y1: 5.0, x2: 1.6, y2: 7.95 },
  { x1: 0.0, y1: 10.05, x2: 1.6, y2: 18.0 },
  // Tường đá phía Đông (chừa lối đi Đông: y = 7.95..10.05)
  { x1: 24.4, y1: 5.0, x2: 26.0, y2: 7.95 },
  { x1: 24.4, y1: 10.05, x2: 26.0, y2: 18.0 },
  // 2 hồ nước trũng và viền đá góc dưới-trái, dưới-phải
  { x1: 1.6, y1: 12.4, x2: 5.2, y2: 16.0 },
  { x1: 20.8, y1: 12.4, x2: 24.4, y2: 16.0 },
  // Tường đá phía Nam (chừa lối đi Nam: x = 11.35..14.65)
  { x1: 0.0, y1: 16.0, x2: 11.35, y2: 18.0 },
  { x1: 14.65, y1: 16.0, x2: 26.0, y2: 18.0 },
  // 4 bệ trụ lửa trong sân đền
  { x1: 5.65, y1: 6.7, x2: 6.55, y2: 7.8 },
  { x1: 5.65, y1: 11.7, x2: 6.55, y2: 12.8 },
  { x1: 19.45, y1: 6.7, x2: 20.35, y2: 7.8 },
  { x1: 19.45, y1: 11.7, x2: 20.35, y2: 12.8 },
];

/** Kiểm tra va chạm vùng chân nhân vật với tường đá, hồ nước & trụ lửa của Đền Cổ */
export function isMagicBlocked(nx, ny) {
  // Vùng chân nhân vật khớp bóng đổ (hx, hy + 14px, bán kính 16x6px trên tile 48px)
  const px1 = nx - 0.32;
  const px2 = nx + 0.32;
  const py1 = ny + 0.12;
  const py2 = ny + 0.38;

  for (const c of MAGIC_COLLIDERS) {
    if (px2 > c.x1 && px1 < c.x2 && py2 > c.y1 && py1 < c.y2) {
      return true;
    }
  }
  return false;
}

export function findNearMagicZone(player) {
  let best = null, bestD = 999;
  for (const z of MAGIC_ZONES) {
    const d = Math.hypot(player.x - z.x, player.y - z.y);
    if (d <= z.r && d < bestD) { best = z; bestD = d; }
  }
  return best;
}

/** Vẽ 1 frame hoàn chỉnh của Đền Cổ Ma Thuật (ảnh bản đồ nguyên tấm PNG + Hero + đom đóm nhẹ) */
export function renderMagicSanctumCanvas(ctx, width, height, state, timeMs) {
  ctx.imageSmoothingEnabled = false;
  const { player, role, activePet } = state;

  const scale = Math.max(1.0, width / MAGIC_W, height / MAGIC_H);
  const viewW = width / scale;
  const viewH = height / scale;
  const cx = Math.max(viewW / 2, Math.min(MAGIC_W - viewW / 2, player.x * MAGIC_TILE));
  const cy = Math.max(viewH / 2, Math.min(MAGIC_H - viewH / 2, player.y * MAGIC_TILE));

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  // 1. NỀN BẢN ĐỒ ĐỀN CỔ NGUYÊN TẤM PNG
  const mapImg = getSprite(MAGIC_MAP_IMG);
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, MAGIC_W, MAGIC_H);
  } else {
    ctx.fillStyle = '#1b1a24';
    ctx.fillRect(0, 0, MAGIC_W, MAGIC_H);
  }

  // 1b. QUẦNG ÁNH SÁNG LỬA ẤM NHẤP NHÁY LAN RA NỀN ĐÁ QUANH 4 TRỤ ĐÁ
  for (let i = 0; i < MAGIC_BRAZIERS.length; i++) {
    const b = MAGIC_BRAZIERS[i];
    const bx = b.x * MAGIC_TILE;
    const by = (b.y - 0.15) * MAGIC_TILE;
    const flicker = 0.90 + 0.07 * Math.sin(timeMs / 95 + b.phase) + 0.04 * Math.sin(timeMs / 53 + i * 2.3);
    const radius = 148 * flicker;
    const grad = ctx.createRadialGradient(bx, by, 6, bx, by, radius);
    grad.addColorStop(0, `rgba(255, 200, 95, ${(0.32 * flicker).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(255, 132, 38, ${(0.16 * flicker).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hàm vẽ lửa Pixel Fire Asset Pack v1.2 (brazier_fire_red.png Floored: 8 frame 32x48, phủ khít mặt trên 4 trụ đá 42px)
  const fireImg = getSprite(MAGIC_FIRE_IMG);
  const drawBrazierFlame = (b) => {
    if (!fireImg || fireImg.naturalWidth < 256) return;
    const bx = Math.round(b.x * MAGIC_TILE);
    const by = Math.round(b.y * MAGIC_TILE);
    const frameIdx = (Math.floor(timeMs / 95) + b.frameOffset) % 8;
    const sx = frameIdx * 32;
    const drawW = 48; // 32 * 1.5 -> phần lửa thật rộng 28 * 1.5 = 42px khớp đúng 1:1 mặt trên bệ đá
    const drawH = 72; // 48 * 1.5 -> ngọn lửa cao ~54px sắc nét

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(bx, by);
    if (b.flip) ctx.scale(-1, 1);
    // Tâm phần lửa thật trong frame 32px nằm ở x=14 -> dịch nhẹ +3px để căn giữa tuyệt đối trên bệ đá
    ctx.drawImage(fireImg, sx, 0, 32, 48, -Math.round(drawW / 2) + 3, -drawH, drawW, drawH);
    ctx.restore();
  };

  // Vẽ lửa của các trụ nằm phía sau (phía trên) nhân vật trước
  for (let i = 0; i < MAGIC_BRAZIERS.length; i++) {
    if (MAGIC_BRAZIERS[i].baseY <= player.y) drawBrazierFlame(MAGIC_BRAZIERS[i]);
  }

  // 2. VẼ HERO & THÚ CƯNG ĐỒNG HÀNH (Y-SORT ĐƠN GIẢN)
  const petSt = activePet ? getCompanionPetState() : null;
  if (activePet && petSt && petSt.y <= player.y) {
    renderCompanionPet(ctx, MAGIC_TILE, timeMs, activePet);
  }
  const hx = player.x * MAGIC_TILE;
  const hy = player.y * MAGIC_TILE;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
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

  if (activePet && petSt && petSt.y > player.y) {
    renderCompanionPet(ctx, MAGIC_TILE, timeMs, activePet);
  }

  // Vẽ lửa của các trụ nằm phía trước (phía dưới) nhân vật để đúng chiều sâu 2.5D
  for (let i = 0; i < MAGIC_BRAZIERS.length; i++) {
    if (MAGIC_BRAZIERS[i].baseY > player.y) drawBrazierFlame(MAGIC_BRAZIERS[i]);
  }

  // 3. ĐOM ĐÓM LỬA / MA THUẬT NHẸ BAY LƠ LỬNG
  for (let i = 0; i < 20; i++) {
    const fx = ((i * 197 + timeMs * 0.011 * ((i % 3) + 1)) % MAGIC_W);
    const fy = ((i * 131 + Math.sin(timeMs / 700 + i) * 22) % MAGIC_H);
    const a = 0.3 + 0.5 * Math.abs(Math.sin(timeMs / 600 + i * 1.7));
    ctx.fillStyle = i % 2 === 0 ? `rgba(253, 186, 116, ${a})` : `rgba(244, 114, 182, ${a})`;
    ctx.fillRect(Math.round(fx), Math.round(fy), 4, 4);
  }

  ctx.restore();

  // Banner tên khu vực góc trên-trái
  ctx.fillStyle = 'rgba(24, 16, 22, 0.88)';
  ctx.fillRect(14, 14, 240, 34);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 240, 34);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('🔥 ĐỀN CỔ MA THUẬT (GACHA)', 24, 35);
}

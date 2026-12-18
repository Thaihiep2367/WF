// ============================================================================
// petCompanion.js — Thú Cưng Đồng Hành chạy theo chủ nhân qua cả 4 khu vực
// (Nông Trại • Làng Cổ • Bên Trong Nhà Chính • Đền Cổ Ma Thuật)
// Sprite sheet 64x96 (4 cột x 6 hàng @ 16x16):
//   row 0=walk_down, 1=walk_up, 2=walk_right, 3=walk_left, 4=idle, 5=sleep
// ============================================================================
import { PETS, PET_MAP } from '../data/gameCatalog';
import { getSprite } from './worldTilemapRenderer';

// Preload toàn bộ sprite sheet & icon thú cưng
for (const p of PETS) {
  getSprite(p.sheet);
  getSprite(p.icon);
}

export const PET_DIR_ROW = {
  down: 0,
  up: 1,
  right: 2,
  left: 3,
  idle: 4,
  sleep: 5,
};

const petState = {
  petId: 'cat_orange',
  sceneKey: '',
  x: 11.8,
  y: 5.5,
  dir: 'down',
  moving: false,
  walkPhase: 0,
  idleSec: 0,
  sleeping: false,
  loveTimer: 0,
  loveText: '',
};

export function getCompanionPetState() {
  return petState;
}

/** Vuốt ve thú cưng -> nhảy lên vui vẻ, thả tim ♥ & kêu tiếng dễ thương! */
export function triggerPetLove(petId = petState.petId) {
  const spec = PET_MAP[petId];
  if (!spec) return null;
  petState.sleeping = false;
  petState.idleSec = 0;
  petState.loveTimer = 2.4;
  petState.loveText = spec.cry || '♥';
  return spec;
}

/** Kiểm tra click chuột có trúng thú cưng đang đi theo không (tọa độ world tile wx, wy) */
export function isClickOnCompanionPet(wx, wy, activePetId) {
  if (!activePetId || !PET_MAP[activePetId]) return false;
  return Math.hypot(wx - petState.x, wy - (petState.y - 0.25)) <= 0.9;
}

function snapNearPlayer(player, sceneKey) {
  let ox = -0.95;
  let oy = 0.2;
  if (player.facing?.includes('west')) { ox = 0.95; oy = 0.15; }
  else if (player.facing?.includes('north')) { ox = -0.65; oy = 0.85; }
  else if (player.facing?.includes('south')) { ox = -0.75; oy = -0.65; }
  petState.x = player.x + ox;
  petState.y = player.y + oy;
  petState.sceneKey = sceneKey;
  petState.moving = false;
  petState.idleSec = 0;
  petState.sleeping = false;
}

/**
 * Cập nhật AI thú cưng chạy theo chủ 60fps
 * @param {number} dt - giây
 * @param {object} player - { x, y, facing, moving }
 * @param {string|null} activePetId - id thú cưng đang trang bị
 * @param {string} sceneKey - 'farm' | 'village' | 'house' | 'magic'
 * @param {function|null} isBlockedFn - hàm kiểm tra va chạm (tùy chọn)
 */
export function updateCompanionPet(dt, player, activePetId, sceneKey, isBlockedFn = null) {
  if (!activePetId || !PET_MAP[activePetId] || !player) {
    petState.petId = null;
    return;
  }

  const safeDt = Math.min(0.05, Math.max(0, dt));
  const changedPet = petState.petId !== activePetId;
  petState.petId = activePetId;

  if (petState.loveTimer > 0) {
    petState.loveTimer = Math.max(0, petState.loveTimer - safeDt);
    if (petState.loveTimer === 0) petState.loveText = '';
  }

  // Chuyển bản đồ hoặc vừa đổi thú cưng hoặc bị bỏ quá xa (> 8 ô) -> dịch chuyển nhẹ ngay cạnh chủ!
  const rawDist = Math.hypot(player.x - petState.x, player.y - petState.y);
  if (petState.sceneKey !== sceneKey || changedPet || rawDist > 8.2) {
    snapNearPlayer(player, sceneKey);
    if (changedPet) triggerPetLove(activePetId);
    return;
  }

  // Điểm đích thoải mái ngay sau/cạnh chủ nhân
  let followOx = -0.82;
  let followOy = 0.25;
  if (player.facing?.includes('west')) { followOx = 0.85; followOy = 0.18; }
  else if (player.facing?.includes('north')) { followOx = -0.52; followOy = 0.82; }
  else if (player.facing?.includes('south')) { followOx = 0.58; followOy = -0.72; }

  const tx = player.x + followOx;
  const ty = player.y + followOy;
  const dx = tx - petState.x;
  const dy = ty - petState.y;
  const distToTarget = Math.hypot(dx, dy);
  const distToPlayer = Math.hypot(player.x - petState.x, player.y - petState.y);

  // Giữ khoảng cách tự nhiên: chỉ chạy theo khi xa hơn 1.25 ô (hoặc đang chạy thì áp sát tới 0.45 ô)
  const shouldMove = petState.moving ? distToTarget > 0.42 : (distToPlayer > 1.55 || distToTarget > 1.35);

  if (shouldMove && distToTarget > 0.08) {
    petState.sleeping = false;
    petState.idleSec = 0;
    const speed = distToPlayer > 3.2 ? 6.8 : (distToPlayer > 2.0 ? 5.2 : 3.9);
    const step = Math.min(distToTarget, speed * safeDt);
    const stepX = (dx / distToTarget) * step;
    const stepY = (dy / distToTarget) * step;
    const nx = petState.x + stepX;
    const ny = petState.y + stepY;

    // Ưu tiên né vật cản nhưng nếu chủ vượt cầu/kẹt góc xa > 4.2 ô thì trượt mượt theo chủ
    if (!isBlockedFn || distToPlayer > 4.2 || !isBlockedFn(nx, ny)) {
      petState.x = nx;
      petState.y = ny;
    } else if (!isBlockedFn(nx, petState.y)) {
      petState.x = nx;
    } else if (!isBlockedFn(petState.x, ny)) {
      petState.y = ny;
    } else {
      petState.x = nx;
      petState.y = ny;
    }

    petState.moving = true;
    petState.walkPhase += safeDt * (speed * 1.9);
    if (Math.abs(dx) >= Math.abs(dy)) {
      petState.dir = dx >= 0 ? 'right' : 'left';
    } else {
      petState.dir = dy >= 0 ? 'down' : 'up';
    }
  } else {
    petState.moving = false;
    if (player.moving) {
      petState.idleSec = 0;
      petState.sleeping = false;
    } else {
      petState.idleSec += safeDt;
      if (petState.idleSec >= 5.5) {
        petState.sleeping = true;
      }
    }
  }
}

/**
 * Vẽ thú cưng đồng hành trực tiếp trên Canvas thế giới (dùng chung cho cả 4 bản đồ!)
 */
export function renderCompanionPet(ctx, tileSize, timeMs, activePetId) {
  if (!activePetId) return;
  const spec = PET_MAP[activePetId];
  if (!spec) return;
  const sheet = getSprite(spec.sheet);
  if (!sheet) return;

  const px = petState.x * tileSize;
  const py = petState.y * tileSize;
  const hop = petState.loveTimer > 1.7
    ? Math.abs(Math.sin((2.4 - petState.loveTimer) * 14)) * 9
    : (petState.moving ? Math.abs(Math.sin(petState.walkPhase * 1.4)) * 2.2 : 0);

  // Bóng đổ mềm dưới chân thú cưng
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(px, py + 12, petState.sleeping ? 14 : 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hạt bụi nhỏ khi chạy lúp xúp theo chủ
  if (petState.moving) {
    const dustPhase = (timeMs % 280) / 280;
    ctx.save();
    ctx.globalAlpha = 0.42 * (1 - dustPhase);
    ctx.fillStyle = '#e7d2a7';
    const dr = Math.max(1.2, 2.8 * (1 - dustPhase));
    ctx.fillRect(Math.round(px - 6 - dustPhase * 5), Math.round(py + 10 - dustPhase * 2), Math.round(dr * 2), Math.round(dr * 1.3));
    ctx.restore();
  }

  // Chọn hàng & cột chuẩn từ sprite sheet 64x96 (16x16)
  let row = PET_DIR_ROW.idle;
  let col = Math.floor(timeMs / 260) % 4;
  if (petState.moving) {
    row = PET_DIR_ROW[petState.dir] ?? 0;
    col = Math.floor(petState.walkPhase) % 4;
  } else if (petState.sleeping) {
    row = PET_DIR_ROW.sleep;
    col = Math.floor(timeMs / 440) % 4;
  }

  const drawSz = 44;
  ctx.drawImage(
    sheet,
    col * 16, row * 16, 16, 16,
    Math.round(px - drawSz / 2), Math.round(py + 14 - drawSz - hop),
    drawSz, drawSz,
  );

  // Ký hiệu zZz nổi nhẹ khi thú cưng cuộn tròn nằm ngủ
  if (petState.sleeping) {
    const zPhase = (timeMs % 1800) / 1800;
    ctx.save();
    ctx.globalAlpha = Math.sin(zPhase * Math.PI) * 0.9;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('zZz', px + 10 + zPhase * 6, py - 18 - zPhase * 12);
    ctx.restore();
  }

  // Bong bóng tim ♥ khi được chủ vuốt ve hoặc vừa đổi thú cưng!
  if (petState.loveTimer > 0 && petState.loveText) {
    const alpha = petState.loveTimer < 0.45 ? petState.loveTimer / 0.45 : 1;
    const lift = (2.4 - petState.loveTimer) * 5;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = 'bold 10px monospace';
    const tw = Math.ceil(ctx.measureText(petState.loveText).width) + 12;
    const bx = Math.round(px - tw / 2);
    const by = Math.round(py - 44 - lift * 0.4);
    ctx.fillStyle = 'rgba(255, 245, 232, 0.95)';
    ctx.fillRect(bx, by, tw, 17);
    ctx.strokeStyle = spec.accent || '#f97316';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, tw, 17);
    ctx.fillStyle = '#9a3412';
    ctx.textAlign = 'center';
    ctx.fillText(petState.loveText, px, by + 12);
    ctx.restore();
  }
}

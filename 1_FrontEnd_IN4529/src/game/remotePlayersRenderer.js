// ============================================================================
// remotePlayersRenderer.js — Lưu trữ, Nội suy 60fps & Vẽ Bạn Bè Co-op trên Canvas
// Hỗ trợ vẽ Sprite 8 hướng + Walk Animation + Bảng tên + Vương miện Host + Bong bóng Chat!
// ============================================================================
import { ROLES, heroSpritePath, heroWalkFramePath } from '../data/gameCatalog';

const remoteMap = new Map(); // userId -> runtime interpolated state
const spriteCache = new Map();

function loadRemoteSprite(src) {
  if (!src) return null;
  let im = spriteCache.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    spriteCache.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

export function clearRemotePlayers() {
  remoteMap.clear();
}

export function syncRemoteMembers(members = [], myUserId = '') {
  const myId = String(myUserId || '').toLowerCase();
  const validIds = new Set();

  for (const m of members) {
    const uid = String(m.userId || '').toLowerCase();
    if (!uid || uid === myId) continue;
    validIds.add(uid);
    const existing = remoteMap.get(uid);
    if (existing) {
      existing.username = m.username;
      existing.displayName = m.displayName || m.username;
      existing.role = m.role || 'Farmer';
      existing.level = m.level || 1;
      existing.activePet = m.activePet || null;
      existing.isHost = Boolean(m.isHost);
      existing.mapZone = m.mapZone || 'farm';
      existing.targetX = Number(m.x) || existing.x;
      existing.targetY = Number(m.y) || existing.y;
      existing.facing = m.facing || existing.facing;
      existing.moving = Boolean(m.moving);
    } else {
      const sx = Number(m.x) || 11.5;
      const sy = Number(m.y) || 9.2;
      remoteMap.set(uid, {
        userId: uid,
        username: m.username,
        displayName: m.displayName || m.username,
        role: m.role || 'Farmer',
        level: m.level || 1,
        activePet: m.activePet || null,
        isHost: Boolean(m.isHost),
        mapZone: m.mapZone || 'farm',
        x: sx,
        y: sy,
        targetX: sx,
        targetY: sy,
        facing: m.facing || 'south',
        moving: Boolean(m.moving),
        chatText: '',
        chatUntilMs: 0,
      });
    }
  }

  for (const uid of remoteMap.keys()) {
    if (!validIds.has(uid)) remoteMap.delete(uid);
  }
}

export function applyRemotePlayerMove(m, myUserId = '') {
  const uid = String(m?.userId || '').toLowerCase();
  if (!uid || uid === String(myUserId || '').toLowerCase()) return;
  const existing = remoteMap.get(uid);
  if (existing) {
    const zoneChanged = existing.mapZone !== (m.mapZone || 'farm');
    existing.mapZone = m.mapZone || 'farm';
    existing.targetX = Number(m.x) || existing.x;
    existing.targetY = Number(m.y) || existing.y;
    if (zoneChanged || Math.hypot(existing.targetX - existing.x, existing.targetY - existing.y) > 5) {
      existing.x = existing.targetX;
      existing.y = existing.targetY;
    }
    existing.facing = m.facing || existing.facing;
    existing.moving = Boolean(m.moving);
    existing.role = m.role || existing.role;
    existing.level = m.level || existing.level;
    existing.activePet = m.activePet || null;
    existing.displayName = m.displayName || existing.displayName;
    existing.isHost = Boolean(m.isHost);
  } else {
    syncRemoteMembers([m], myUserId);
  }
}

export function attachRemoteChatBubble(userId, text, emote) {
  const uid = String(userId || '').toLowerCase();
  const rp = remoteMap.get(uid);
  if (!rp) return;
  const display = [emote, text].filter(Boolean).join(' ').trim();
  if (!display) return;
  rp.chatText = display.slice(0, 60);
  rp.chatUntilMs = performance.now() + 4500;
}

/** Nội suy mượt vị trí toàn bộ bạn bè ở 60fps */
export function stepRemotePlayers(dt) {
  const factor = Math.min(1, dt * 11);
  for (const rp of remoteMap.values()) {
    rp.x += (rp.targetX - rp.x) * factor;
    rp.y += (rp.targetY - rp.y) * factor;
  }
}

/** Lấy danh sách bạn bè trong 1 khu vực (để vẽ theo Y-Sorting trên Canvas) */
export function getRemotePlayersInZone(mapZone) {
  const list = [];
  for (const rp of remoteMap.values()) {
    if (rp.mapZone === mapZone) list.push(rp);
  }
  return list;
}

/** Vẽ 1 nhân vật bạn bè Co-op trên Canvas (tọa độ thế giới theo tileSize) */
export function drawRemotePlayer(ctx, rp, tileSize, timeMs) {
  const hx = rp.x * tileSize;
  const hy = rp.y * tileSize;
  const roleKey = ROLES[rp.role] ? rp.role : 'Farmer';
  const hasWalk = Boolean(ROLES[roleKey]?.walkFrames);
  const rotSp = loadRemoteSprite(heroSpritePath(roleKey, rp.facing || 'south'));
  let sp = rotSp;
  let isWalk = false;

  if (rp.moving && hasWalk) {
    const fIdx = Math.floor(timeMs / 95) % ROLES[roleKey].walkFrames;
    const wSp = loadRemoteSprite(heroWalkFramePath(roleKey, rp.facing || 'south', fIdx));
    if (wSp) {
      sp = wSp;
      isWalk = true;
    }
  }

  ctx.save();
  // Bóng đổ dưới chân
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 13, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const stepBob = rp.moving ? Math.abs(Math.sin(timeMs / 100)) * 2.5 : 0;
  if (sp) {
    if (isWalk) {
      const baseW = (rotSp && rotSp.naturalWidth > 0) ? rotSp.naturalWidth : 32;
      const baseH = (rotSp && rotSp.naturalHeight > 0) ? rotSp.naturalHeight : 32;
      const dw = Math.round(60 * (sp.naturalWidth / baseW));
      const dh = Math.round(60 * (sp.naturalHeight / baseH));
      ctx.drawImage(sp, Math.round(hx - dw / 2), Math.round(hy - 14 - dh / 2 - stepBob), dw, dh);
    } else {
      ctx.drawImage(sp, hx - 30, hy - 44 - stepBob, 60, 60);
    }
  }

  // Bảng tên + Lv + Vương miện nếu là Chủ Thế Giới
  const label = `${rp.isHost ? '👑 ' : ''}${rp.displayName} (Lv.${rp.level})`;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width + 12;
  const ly = hy - 54 - stepBob;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(hx - tw / 2, ly - 11, tw, 15);
  ctx.strokeStyle = rp.isHost ? '#fbbf24' : '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(hx - tw / 2, ly - 11, tw, 15);
  ctx.fillStyle = rp.isHost ? '#fef08a' : '#e0f2fe';
  ctx.fillText(label, hx, ly);

  // Bong bóng thoại Chat / Emote (tự ẩn sau 4.5s)
  if (rp.chatText && timeMs < rp.chatUntilMs) {
    const bText = rp.chatText;
    ctx.font = 'bold 11px sans-serif';
    const bw = Math.min(180, ctx.measureText(bText).width + 18);
    const by = ly - 32;
    ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
    ctx.fillRect(hx - bw / 2, by, bw, 20);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(hx - bw / 2, by, bw, 20);
    ctx.fillStyle = '#291507';
    ctx.fillText(bText, hx, by + 14);
  }

  ctx.restore();
}

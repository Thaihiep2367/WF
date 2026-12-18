// ============================================================================
// newbieTutorial.js — Hệ thống Hướng Dẫn Tân Thủ Step-by-Step + Pop-up Ngữ Cảnh
// Tự động theo dõi hành động thật của người chơi (Cuốc -> Gieo -> Tưới -> Hang
// Học Từ Vựng -> Làng Cổ gặp NPC) và dẫn đường bằng mũi tên trên bản đồ.
// ============================================================================

export const TUTORIAL_STEPS = [
  {
    id: 'till',
    stepNum: 1,
    total: 5,
    icon: '⛏️',
    title: 'Cuốc ô đất đầu tiên',
    shortHint: 'Chọn phím [1] Cuốc Đất rồi bấm vào 1 ô đất nâu trước nhà để xới đất.',
    tipKey: 'Phím [1] + Click ô đất (hoặc bấm [F])',
    rewardGold: 30,
    target: { scene: 'farm', x: 8.5, y: 13.5, label: 'ĐẤT TRỒNG', color: '#fbbf24' },
  },
  {
    id: 'plant',
    stepNum: 2,
    total: 5,
    icon: '🌱',
    title: 'Gieo hạt & học từ mới',
    shortHint: 'Chọn gói Hạt giống trên thanh đồ (phím [3–8], hoặc bấm [E] mở Túi đồ lấy hạt) rồi bấm vào ô đất vừa cuốc.',
    tipKey: 'Mỗi lần gieo hạt sẽ mở thẻ Học Từ Vựng!',
    rewardGold: 40,
    target: { scene: 'farm', x: 8.5, y: 13.5, label: 'GIEO HẠT', color: '#4ade80' },
  },
  {
    id: 'water',
    stepNum: 3,
    total: 5,
    icon: '💧',
    title: 'Tưới nước cho cây mọc',
    shortHint: 'Chọn phím [2] Bình Tưới rồi bấm vào cây vừa trồng để bắt đầu đếm giờ chín (trời mưa tự động tưới).',
    tipKey: 'Phím [2] + Click cây vừa trồng',
    rewardGold: 40,
    target: { scene: 'farm', x: 8.5, y: 13.5, label: 'TƯỚI NƯỚC', color: '#38bdf8' },
  },
  {
    id: 'cave',
    stepNum: 4,
    total: 5,
    icon: '⚔️',
    title: 'Vào Hang Động học Từ Vựng',
    shortHint: 'Đi theo mũi tên sang phía Đông tới Cổng Hang (hoặc bấm phím [I]), chọn Màn 1 và gõ từ tiếng Anh đánh quái!',
    tipKey: 'Đi sang phải tới Cổng Hang hoặc bấm [I]',
    rewardGold: 80,
    target: { scene: 'farm', x: 41.5, y: 8.95, label: 'CỔNG HANG', color: '#a78bfa' },
  },
  {
    id: 'village',
    stepNum: 5,
    total: 5,
    icon: '🏘️',
    title: 'Ghé Làng Cổ gặp Dân Làng',
    shortHint: 'Đi thẳng sang mép Tây Nông Trại để vào Làng Cổ Bên Sông, rồi bấm [F] nói chuyện với 1 NPC để mua bán!',
    tipKey: 'Đi sang trái qua Làng → bấm [F] gặp NPC',
    rewardGold: 80,
    target: { scene: 'farm', x: 1.15, y: 12.6, label: 'SANG LÀNG CỔ', color: '#f59e0b' },
    villageTarget: { scene: 'village', x: 24.5, y: 8.5, label: 'GẶP NPC [F]', color: '#f59e0b' },
  },
];

export const CONTEXTUAL_AREA_TIPS = {
  chest: {
    id: 'chest',
    icon: '📦',
    title: 'Nhà Kho (Rương Gỗ)',
    body: 'Bấm [F] hoặc Click vào Rương để cất & lấy Hạt giống, Quả chín, Thuốc, Búa và Nội thất. Bấm [E] mọi lúc để mở Túi đồ!',
  },
  house: {
    id: 'house',
    icon: '🏡',
    title: 'Nhà Chính Của Bạn',
    body: 'Bấm [F] để bước vào trong! Bạn có thể đặt 26 món Nội thất (phím [R] xoay đồ) và trưng bày Cổ Vật sưu tầm.',
  },
  shop: {
    id: 'shop',
    icon: '🛒',
    title: 'Xe Thu Mua Cổ Vật',
    body: 'Bấm [F] để bán các Cổ Vật nhặt từ Hang Động, Câu cá hoặc quay Gacha lấy thật nhiều Vàng!',
  },
  cave: {
    id: 'cave',
    icon: '🕳️',
    title: 'Cổng Hang Động — Học Từ Vựng Chiến Đấu',
    body: 'Bấm [F] (hoặc phím [I]) để chọn Màn 1–25! Gõ đúng từ tiếng Anh theo nghĩa tiếng Việt để tung chiêu hạ Quái & Boss.',
  },
  village_entry: {
    id: 'village_entry',
    icon: '🏘️',
    title: 'Làng Cổ Bên Sông (7 Gian Hàng NPC)',
    body: 'Đi gặp các NPC và bấm [F] để mua Hạt giống, Thuốc, mở khóa 11 Hero (có Gundam!), Đồ chiến thuật, Nội thất & Thú Cưng.',
  },
  magic_entry: {
    id: 'magic_entry',
    icon: '✨',
    title: 'Khu Ma Thuật — Đài Triệu Hồi Gacha',
    body: 'Đi lại sát Đài Triệu Hồi giữa sân rồi bấm [F] hoặc Click để quay Cổ Vật hiếm (mọi cổ vật đều về túi đồ).',
  },
};

const STORAGE_PREFIX = 'wf_tutorial_v1_';
const TIPS_PREFIX = 'wf_area_tips_v1_';

export function loadTutorialState(username, snapshot) {
  const key = `${STORAGE_PREFIX}${String(username || 'guest').toLowerCase()}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        active: Boolean(parsed.active),
        stepIndex: Math.max(0, Math.min(TUTORIAL_STEPS.length, Number(parsed.stepIndex) || 0)),
        completed: Boolean(parsed.completed),
        dismissed: Boolean(parsed.dismissed),
        minimized: Boolean(parsed.minimized),
        justFinished: false,
      };
    }
  } catch {}

  // Tài khoản tân thủ (Lv.1 & chưa mở màn 2) -> tự bật hướng dẫn từng bước!
  const isNewbie = (snapshot?.level ?? 1) <= 1 && (snapshot?.unlockedStage ?? 1) <= 1;
  return {
    active: isNewbie,
    stepIndex: 0,
    completed: !isNewbie,
    dismissed: !isNewbie,
    minimized: false,
    justFinished: false,
  };
}

export function saveTutorialState(username, state) {
  const key = `${STORAGE_PREFIX}${String(username || 'guest').toLowerCase()}`;
  try {
    localStorage.setItem(key, JSON.stringify({
      active: Boolean(state.active),
      stepIndex: state.stepIndex,
      completed: Boolean(state.completed),
      dismissed: Boolean(state.dismissed),
      minimized: Boolean(state.minimized),
    }));
  } catch {}
}

export function loadSeenAreaTips(username) {
  const key = `${TIPS_PREFIX}${String(username || 'guest').toLowerCase()}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {}
  return new Set();
}

export function saveSeenAreaTips(username, seenSet) {
  const key = `${TIPS_PREFIX}${String(username || 'guest').toLowerCase()}`;
  try {
    localStorage.setItem(key, JSON.stringify([...seenSet]));
  } catch {}
}

/**
 * Vẽ mũi tên chỉ đường + vòng sáng mục tiêu trực tiếp trên Canvas (không gây rối mắt)
 */
export function renderTutorialGuidanceOnCanvas(ctx, width, height, cam, player, target, tileSize, timeMs) {
  if (!target || !player || !cam) return;
  const dxTiles = target.x - player.x;
  const dyTiles = target.y - player.y;
  const distTiles = Math.hypot(dxTiles, dyTiles);
  const angle = Math.atan2(dyTiles, dxTiles);
  const color = target.color || '#fbbf24';

  // Chuyển tọa độ mục tiêu từ thế giới sang màn hình
  const hw = width / 2;
  const hh = height / 2;
  const tx = hw + (target.x * tileSize - cam.cx) * cam.scale;
  const ty = hh + (target.y * tileSize - cam.cy) * cam.scale;
  const px = hw + (player.x * tileSize - cam.cx) * cam.scale;
  const py = hh + (player.y * tileSize - cam.cy) * cam.scale;

  const pulse = 0.5 + 0.5 * Math.sin(timeMs / 220);
  const bob = Math.sin(timeMs / 180) * 5;

  ctx.save();

  // 1. Nếu mục tiêu đang nằm trong khung hình -> vẽ vòng tròn nhịp thở + mũi tên nhún phía trên
  const onScreen = tx > 36 && tx < width - 36 && ty > 36 && ty < height - 36;
  if (onScreen) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.45 + pulse * 0.45;
    ctx.beginPath();
    ctx.arc(tx, ty, 16 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();

    // Mũi tên chỉ xuống nhún nhẹ phía trên mục tiêu
    const ay = ty - 34 + bob;
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1e130c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx, ay + 12);
    ctx.lineTo(tx - 9, ay);
    ctx.lineTo(tx + 9, ay);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nhãn nhỏ
    if (target.label) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const labelW = ctx.measureText(target.label).width + 12;
      ctx.fillStyle = 'rgba(18, 12, 8, 0.86)';
      ctx.fillRect(tx - labelW / 2, ay - 18, labelW, 15);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx - labelW / 2, ay - 18, labelW, 15);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(target.label, tx, ay - 7);
    }
  }

  // 2. Nếu mục tiêu ở cách nhân vật > 2.8 ô -> vẽ mũi tên la bàn xoay quanh nhân vật chỉ đúng hướng đi!
  if (distTiles > 2.8) {
    const orbitR = 46;
    const ax = px + Math.cos(angle) * orbitR;
    const ay = py - 8 + Math.sin(angle) * orbitR;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#18100a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Hiện khoảng cách ngắn gọn nếu mục tiêu ngoài màn hình
    if (!onScreen && target.label) {
      const distText = `${target.label} (${Math.round(distTiles)}m)`;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const lx = Math.max(80, Math.min(width - 80, ax));
      const ly = Math.max(80, Math.min(height - 90, ay - 16));
      const tw = ctx.measureText(distText).width + 12;
      ctx.fillStyle = 'rgba(18, 12, 8, 0.88)';
      ctx.fillRect(lx - tw / 2, ly - 11, tw, 15);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - tw / 2, ly - 11, tw, 15);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(distText, lx, ly);
    }
  }

  ctx.restore();
}

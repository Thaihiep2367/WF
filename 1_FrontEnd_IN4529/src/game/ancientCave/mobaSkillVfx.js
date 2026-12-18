// ============================================================================
// mobaSkillVfx.js — VFX Engine v2 cho 44 Chiêu Thức (11 Role × Q / W / E / R)
// 3 Lớp vẽ: Vết sàn (Decals) & Báo trước (Telegraphs) → Hạt & Ánh sáng cộng dồn → 44 VFX
// ============================================================================
import { getSkillTimeline } from './skillTimelines.js';
import { getCachedGlow } from './vfxParticles.js';

export function createMobaVfxSystem({ particles = null, lighting = null } = {}) {
  const effects = [];
  const decals = [];
  const telegraphs = [];

  function spawn(vfxKey, opts = {}) {
    const dur = Number(opts.duration) || (vfxKey.endsWith('_r') ? 0.88 : 0.54);
    const x = Number(opts.x) || 0;
    const y = Number(opts.y) || 0;
    const tx = Number(opts.tx ?? opts.x) || x;
    const ty = Number(opts.ty ?? opts.y) || y;
    const seed = opts.seed != null ? Number(opts.seed) : ((Math.random() * 99999) | 0) + 1;
    const tl = vfxKey !== 'lol_move_click' ? getSkillTimeline(vfxKey) : null;

    effects.push({
      key: vfxKey,
      x, y, tx, ty,
      dirX: Number(opts.dirX) || 1,
      dirY: Number(opts.dirY) || 0,
      radius: Number(opts.radius) || 64,
      age: 0,
      duration: dur,
      seed,
      tl,
    });

    if (tl) {
      // Pha 2 & 3: Hạt có seed đồng bộ + ánh sáng động
      particles?.burst(tx, ty, {
        count: tl.particles,
        color: tl.c1,
        color2: tl.c2,
        shape: tl.shape,
        seed,
        speedMin: tl.isUlt ? 55 : 32,
        speedMax: tl.isUlt ? 165 : 112,
        sizeMin: tl.isUlt ? 2.4 : 1.8,
        sizeMax: tl.isUlt ? 5.2 : 3.8,
        lifeMin: 0.28,
        lifeMax: tl.isUlt ? 0.72 : 0.48,
        additive: tl.shape === 'spark' || tl.shape === 'star' || tl.shape === 'shard',
      });
      lighting?.addLight(tx, ty, tl.lightRadius, tl.c1, tl.lightDur, tl.lightAlpha);

      // Pha 4: Vết dư âm trên sàn (Decal)
      if (decals.length >= 18) decals.shift();
      decals.push({
        kind: tl.decal,
        x: tx,
        y: ty,
        r: Math.min(tl.decalRadius, (Number(opts.radius) || 48) * 0.75),
        c1: tl.c1,
        c2: tl.c2,
        age: 0,
        duration: tl.decalDur,
        angle: Math.atan2(Number(opts.dirY) || 0, Number(opts.dirX) || 1),
      });
    }
  }

  function spawnTelegraph({ x, y, radius = 48, duration = 0.45, color = '#ef4444' }) {
    telegraphs.push({ x, y, radius, age: 0, duration: Math.max(0.15, duration), color });
  }

  function spawnMoveMarker(x, y) {
    effects.push({
      key: 'lol_move_click',
      x, y, tx: x, ty: y, dirX: 0, dirY: 1, radius: 14,
      age: 0, duration: 0.36, seed: 0, tl: null,
    });
  }

  function update(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].age += dt;
      if (effects[i].age >= effects[i].duration) effects.splice(i, 1);
    }
    for (let i = decals.length - 1; i >= 0; i--) {
      decals[i].age += dt;
      if (decals[i].age >= decals[i].duration) decals.splice(i, 1);
    }
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      telegraphs[i].age += dt;
      if (telegraphs[i].age >= telegraphs[i].duration) telegraphs.splice(i, 1);
    }
  }

  /** Lớp 1 (dưới chân nhân vật): Vết nứt đất, vết cháy, vòng cổ ngữ, vũng axit mờ dần */
  function renderGroundDecals(c) {
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      const frac = Math.max(0, 1 - d.age / d.duration);
      const alpha = Math.min(0.45, frac * 0.65);
      c.save();
      c.translate(d.x, d.y);
      c.scale(1, 0.56);
      c.globalAlpha = alpha;
      if (d.kind === 'cracked_soil' || d.kind === 'metal_crater') {
        c.strokeStyle = d.c2;
        c.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + d.angle;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a) * d.r, Math.sin(a) * d.r);
          c.stroke();
        }
      } else if (d.kind === 'rune_circle' || d.kind === 'holy_sigil' || d.kind === 'music_ring') {
        c.strokeStyle = d.c1;
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, 0, d.r, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([4, 4]);
        c.beginPath();
        c.arc(0, 0, d.r * 0.62, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      } else {
        c.fillStyle = d.c1;
        c.beginPath();
        c.arc(0, 0, d.r * 0.72, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // Chỉ báo báo trước (Telegraph) vòng đang nở dần tới viền ngoài
    for (let i = 0; i < telegraphs.length; i++) {
      const tg = telegraphs[i];
      const p = Math.min(1, tg.age / tg.duration);
      c.save();
      c.translate(tg.x, tg.y);
      c.scale(1, 0.62);
      c.strokeStyle = tg.color;
      c.lineWidth = 2;
      c.globalAlpha = 0.75;
      c.beginPath();
      c.arc(0, 0, tg.radius, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = tg.color;
      c.globalAlpha = 0.16 + p * 0.22;
      c.beginPath();
      c.arc(0, 0, tg.radius * p, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  function drawStar(c, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    c.beginPath();
    c.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      c.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      c.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    c.closePath();
  }

  function drawHexagon(c, cx, cy, r, rot = 0) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  }

  function drawZigzag(c, x1, y1, x2, y2, segs, amp, seed) {
    c.beginPath();
    c.moveTo(x1, y1);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = Math.sin(seed * 17 + i * 9.3) * amp;
      c.lineTo(x1 + dx * t + px * jitter, y1 + dy * t + py * jitter);
    }
    c.lineTo(x2, y2);
    c.stroke();
  }

  function render(c) {
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i];
      const p = Math.min(1, e.age / Math.max(0.01, e.duration));
      const inv = 1 - p;
      const ang = Math.atan2(e.dirY, e.dirX);
      c.save();

      // Lớp phát sáng cộng dồn mềm sau mỗi chiêu thức
      if (e.tl) {
        const glow = getCachedGlow(e.tl.c1, 32);
        if (glow) {
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = inv * (e.tl.isUlt ? 0.52 : 0.32);
          const gr = e.radius * (0.75 + p * 0.45);
          c.drawImage(glow, e.tx - gr, e.ty - gr, gr * 2, gr * 2);
          c.restore();
        }
        c.globalCompositeOperation = 'lighter';
      }

      switch (e.key) {
        // ---- VÒNG CLICK CHUỘT PHẢI CHUẨN LMHT ----
        case 'lol_move_click': {
          c.strokeStyle = `rgba(74, 222, 128, ${inv})`;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(e.x, e.y, 4 + p * 12, 2 + p * 6, 0, 0, Math.PI * 2);
          c.stroke();
          // 4 mũi tên hướng tâm
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            const d = 14 - p * 8;
            c.fillStyle = `rgba(134, 239, 172, ${inv})`;
            c.fillRect(e.x + Math.cos(a) * d - 1.5, e.y + Math.sin(a) * d * 0.55 - 1.5, 3, 3);
          }
          break;
        }

        // ==================== 1. NÔNG DÂN (4 VFX) ====================
        case 'farmer_q': { // Phóng Liềm Xoay — vệt bán nguyệt vàng xoay tít
          c.translate(e.x, e.y);
          c.rotate(p * Math.PI * 5);
          c.strokeStyle = `rgba(250, 204, 21, ${inv})`;
          c.lineWidth = 4;
          c.beginPath();
          c.arc(0, 0, 18 + p * 10, -0.6, 2.2);
          c.stroke();
          break;
        }
        case 'farmer_w': { // Luống Đất Nứt — rãnh nứt đất nâu + mảnh đá văng
          c.strokeStyle = `rgba(146, 64, 14, ${inv})`;
          c.lineWidth = 3;
          for (let k = -2; k <= 2; k++) {
            const a = ang + k * 0.28;
            drawZigzag(c, e.x, e.y, e.x + Math.cos(a) * e.radius * (0.4 + p * 0.6), e.y + Math.sin(a) * e.radius * (0.4 + p * 0.6), 4, 5, e.seed + k);
          }
          c.fillStyle = `rgba(217, 119, 6, ${inv})`;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + e.seed;
            const r = 10 + p * e.radius * 0.85;
            c.fillRect(e.x + Math.cos(a) * r - 2, e.y + Math.sin(a) * r - p * 14, 4, 4);
          }
          break;
        }
        case 'farmer_e': { // Cọc Bù Nhìn — vòng rơm bay tỏa tròn
          c.strokeStyle = `rgba(234, 179, 8, ${inv})`;
          c.lineWidth = 2;
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + p * 2.5;
            const r = 8 + p * 44;
            c.beginPath();
            c.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
            c.lineTo(e.x + Math.cos(a) * (r + 10), e.y + Math.sin(a) * (r + 10));
            c.stroke();
          }
          break;
        }
        case 'farmer_r': { // Bão Mùa Vàng — cơn lốc xoắn ốc lúa vàng + bí ngô
          for (let ring = 0; ring < 3; ring++) {
            c.strokeStyle = `rgba(250, 204, 21, ${inv * (0.9 - ring * 0.2)})`;
            c.lineWidth = 3 - ring * 0.6;
            c.beginPath();
            c.arc(e.x, e.y, (0.3 + p * 0.7) * e.radius * (0.55 + ring * 0.25), p * 8 + ring, p * 8 + ring + 4.2);
            c.stroke();
          }
          break;
        }

        // ==================== 2. XẠ THỦ (4 VFX) ====================
        case 'ranger_q': { // Tên Xuyên Gió — đường gió xoáy xanh lục dài
          c.strokeStyle = `rgba(74, 222, 128, ${inv})`;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          c.strokeStyle = `rgba(220, 252, 231, ${inv})`;
          c.lineWidth = 1.5;
          drawZigzag(c, e.x, e.y, e.tx, e.ty, 7, 4, e.seed);
          break;
        }
        case 'ranger_w': { // Tên Lửa Pháo Hoa — chùm tia pháo hoa cam-vàng tỏa tia
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * Math.PI * 2;
            const r1 = p * e.radius * 0.35;
            const r2 = p * e.radius;
            c.strokeStyle = k % 2 === 0 ? `rgba(249, 115, 22, ${inv})` : `rgba(253, 224, 71, ${inv})`;
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1);
            c.lineTo(e.x + Math.cos(a) * r2, e.y + Math.sin(a) * r2);
            c.stroke();
          }
          break;
        }
        case 'ranger_e': { // Bật Nhảy Lùi — vệt vòng cung không khí trắng-xanh
          c.strokeStyle = `rgba(134, 239, 172, ${inv})`;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(e.x, e.y, 14 + p * 26, ang - 0.9, ang + 0.9);
          c.stroke();
          break;
        }
        case 'ranger_r': { // Vũ Bão Thiên Tiễn — tâm ngắm tròn + mưa vệt tên rơi từ trên cao
          c.strokeStyle = `rgba(74, 222, 128, ${inv * 0.85})`;
          c.lineWidth = 2;
          c.setLineDash([6, 4]);
          c.beginPath();
          c.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
          for (let k = 0; k < 12; k++) {
            const a = e.seed + k * 2.1;
            const rx = e.x + Math.cos(a) * (e.radius * 0.82 * ((k % 3 + 1) / 3));
            const ry = e.y + Math.sin(a) * (e.radius * 0.82 * ((k % 3 + 1) / 3));
            const dropY = (1 - p) * 95;
            c.strokeStyle = `rgba(187, 247, 208, ${inv})`;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(rx + 8, ry - dropY - 18);
            c.lineTo(rx, ry - dropY);
            c.stroke();
          }
          break;
        }

        // ==================== 3. SÁT THỦ (4 VFX) ====================
        case 'assassin_q': { // Phi Tiêu Huyết Nguyệt — ngôi sao 4 cánh đỏ xoay
          c.translate(e.x, e.y);
          c.rotate(p * Math.PI * 6);
          c.fillStyle = `rgba(244, 63, 94, ${inv})`;
          drawStar(c, 0, 0, 4, 15, 5);
          c.fill();
          break;
        }
        case 'assassin_w': { // Bước Chân Bóng Tối — vệt chớp đen-đỏ kéo dài
          c.strokeStyle = `rgba(15, 23, 42, ${inv * 0.9})`;
          c.lineWidth = 10 * inv;
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          c.strokeStyle = `rgba(244, 63, 94, ${inv})`;
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          break;
        }
        case 'assassin_e': { // Khói Mù Ẩn Thân — 6 cụm mây khói tím-đen nở rộng
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + e.seed;
            const r = 10 + p * 36;
            c.fillStyle = `rgba(88, 28, 135, ${inv * 0.55})`;
            c.beginPath();
            c.arc(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 14 + p * 12, 0, Math.PI * 2);
            c.fill();
          }
          break;
        }
        case 'assassin_r': { // Thập Tự Ảnh Trảm — dấu chém chữ X đỏ-đen cực sắc
          const r = e.radius * (0.4 + p * 0.65);
          c.strokeStyle = `rgba(225, 29, 72, ${inv})`;
          c.lineWidth = 5 * inv + 1;
          c.beginPath();
          c.moveTo(e.x - r, e.y - r * 0.7);
          c.lineTo(e.x + r, e.y + r * 0.7);
          c.moveTo(e.x + r, e.y - r * 0.7);
          c.lineTo(e.x - r, e.y + r * 0.7);
          c.stroke();
          c.strokeStyle = `rgba(255, 255, 255, ${inv})`;
          c.lineWidth = 1.5;
          c.stroke();
          break;
        }

        // ==================== 4. HỘ VỆ (4 VFX) ====================
        case 'paladin_q': { // Húc Khiên Kim Cương — mũi khiên vàng hình chữ V lao tới
          c.translate(e.x, e.y);
          c.rotate(ang);
          c.strokeStyle = `rgba(253, 224, 71, ${inv})`;
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(-12, -24);
          c.lineTo(24 + p * 14, 0);
          c.lineTo(-12, 24);
          c.stroke();
          break;
        }
        case 'paladin_w': { // Phản Đòn Thánh Giáp — vòng lục giác vàng xoay phản đòn
          c.strokeStyle = `rgba(250, 204, 21, ${inv})`;
          c.lineWidth = 3;
          drawHexagon(c, e.x, e.y - 8, 22 + p * 20, p * 2);
          c.stroke();
          c.fillStyle = `rgba(254, 240, 138, ${inv * 0.25})`;
          c.fill();
          break;
        }
        case 'paladin_e': { // Búa Ánh Sáng — 2 vòng sóng xung kích vàng đồng tâm
          c.strokeStyle = `rgba(251, 191, 36, ${inv})`;
          c.lineWidth = 4 * inv;
          c.beginPath();
          c.arc(e.x, e.y, p * e.radius, 0, Math.PI * 2);
          c.stroke();
          c.strokeStyle = `rgba(255, 255, 255, ${inv})`;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(e.x, e.y, p * e.radius * 0.6, 0, Math.PI * 2);
          c.stroke();
          break;
        }
        case 'paladin_r': { // Thánh Đường Pháo Đài — kết giới lục giác kép bùng nổ
          c.strokeStyle = `rgba(253, 224, 71, ${inv})`;
          c.lineWidth = 3.5;
          drawHexagon(c, e.x, e.y, e.radius * (0.5 + p * 0.5), p * 0.8);
          c.stroke();
          drawHexagon(c, e.x, e.y, e.radius * (0.3 + p * 0.45), -p * 0.8);
          c.stroke();
          break;
        }

        // ==================== 5. PHÁP SƯ (4 VFX) ====================
        case 'mage_q': { // Cầu Lửa Phượng Hoàng — vòng lửa phượng cam-đỏ có cánh
          c.fillStyle = `rgba(249, 115, 22, ${inv * 0.4})`;
          c.beginPath();
          c.arc(e.x, e.y, p * e.radius, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = `rgba(254, 215, 170, ${inv})`;
          c.lineWidth = 3;
          drawStar(c, e.x, e.y, 6, p * e.radius, p * e.radius * 0.45);
          c.stroke();
          break;
        }
        case 'mage_w': { // Tường Băng Pha Lê — tinh thể kim cương xanh băng trồi lên
          c.fillStyle = `rgba(125, 211, 252, ${inv * 0.7})`;
          c.strokeStyle = `rgba(224, 242, 254, ${inv})`;
          c.lineWidth = 2;
          const h = 26 * Math.sin(p * Math.PI);
          c.beginPath();
          c.moveTo(e.x, e.y - h - 10);
          c.lineTo(e.x + 12, e.y);
          c.lineTo(e.x, e.y + 8);
          c.lineTo(e.x - 12, e.y);
          c.closePath();
          c.fill();
          c.stroke();
          break;
        }
        case 'mage_e': { // Sét Dây Chuyền — tia sét zích-zắc xanh tím sáng chói
          c.strokeStyle = `rgba(192, 132, 252, ${inv})`;
          c.lineWidth = 4;
          drawZigzag(c, e.x, e.y, e.tx, e.ty, 8, 9, e.seed + Math.floor(p * 6));
          c.strokeStyle = `rgba(240, 249, 255, ${inv})`;
          c.lineWidth = 1.5;
          drawZigzag(c, e.x, e.y, e.tx, e.ty, 8, 5, e.seed + Math.floor(p * 6));
          break;
        }
        case 'mage_r': { // Thiên Thạch Tinh Tú — vòng cổ ngữ tím + quả thiên thạch giáng xuống
          c.strokeStyle = `rgba(192, 132, 252, ${inv})`;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
          c.stroke();
          drawStar(c, e.x, e.y, 5, e.radius * 0.85, e.radius * 0.38);
          c.stroke();
          const drop = Math.max(0, 1 - p * 2.2) * 140;
          c.fillStyle = `rgba(168, 85, 247, ${inv})`;
          c.beginPath();
          c.arc(e.x, e.y - drop, 18 + p * 22, 0, Math.PI * 2);
          c.fill();
          break;
        }

        // ==================== 6. THỢ SĂN BẪY (4 VFX) ====================
        case 'trapper_q': { // Bẫy Kẹp Răng Cưa — 2 hàm răng thép sập vào giữa
          const gap = (1 - p) * 16;
          c.strokeStyle = `rgba(74, 222, 128, ${inv})`;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(e.x, e.y - gap, 16, 0, Math.PI);
          c.stroke();
          c.beginPath();
          c.arc(e.x, e.y + gap, 16, Math.PI, Math.PI * 2);
          c.stroke();
          break;
        }
        case 'trapper_w': { // Đạn Đinh Rải Thảm — 5 tam giác gai thép hình quạt
          c.fillStyle = `rgba(148, 163, 184, ${inv})`;
          for (let k = -2; k <= 2; k++) {
            const a = ang + k * 0.25;
            const px = e.x + Math.cos(a) * (35 + p * 25);
            const py = e.y + Math.sin(a) * (35 + p * 25);
            c.beginPath();
            c.moveTo(px, py - 5);
            c.lineTo(px + 5, py + 4);
            c.lineTo(px - 5, py + 4);
            c.closePath();
            c.fill();
          }
          break;
        }
        case 'trapper_e': { // Dây Móc Kéo — sợi xích xanh-bạc nối từ điểm đầu tới đích
          c.strokeStyle = `rgba(203, 213, 225, ${inv})`;
          c.lineWidth = 2.5;
          c.setLineDash([5, 4]);
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          c.setLineDash([]);
          break;
        }
        case 'trapper_r': { // Lưới Gai Thiên La — mạng nhện 8 nan + 3 vòng đồng tâm
          const r = e.radius * Math.min(1, p * 1.6);
          c.strokeStyle = `rgba(34, 197, 94, ${inv})`;
          c.lineWidth = 2;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            c.beginPath();
            c.moveTo(e.x, e.y);
            c.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
            c.stroke();
          }
          [0.35, 0.68, 1].forEach((f) => {
            c.beginPath();
            c.arc(e.x, e.y, r * f, 0, Math.PI * 2);
            c.stroke();
          });
          break;
        }

        // ==================== 7. GIẢ KIM SƯ (4 VFX) ====================
        case 'alchemist_q': { // Bình Axit Sủi Bọt — vòng bong bóng xanh lục nổi lên
          c.fillStyle = `rgba(132, 204, 22, ${inv * 0.35})`;
          c.beginPath();
          c.arc(e.x, e.y, e.radius * (0.4 + p * 0.6), 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = `rgba(217, 249, 157, ${inv})`;
          c.lineWidth = 1.5;
          for (let k = 0; k < 7; k++) {
            const a = e.seed + k * 1.4;
            const bx = e.x + Math.cos(a) * e.radius * 0.55;
            const by = e.y + Math.sin(a) * e.radius * 0.45 - p * 18;
            c.beginPath();
            c.arc(bx, by, 3 + (k % 3) * 2, 0, Math.PI * 2);
            c.stroke();
          }
          break;
        }
        case 'alchemist_w': { // Khói Độc Hóa Học — vòng mây tím-xanh xoáy
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + p * 2;
            c.fillStyle = k % 2 === 0 ? `rgba(163, 230, 53, ${inv * 0.32})` : `rgba(168, 85, 247, ${inv * 0.28})`;
            c.beginPath();
            c.arc(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 18, 20 + p * 14, 0, Math.PI * 2);
            c.fill();
          }
          break;
        }
        case 'alchemist_e': { // Thuốc Biến Dị — vòng xoắn DNA đỏ-xanh bay lên quanh người
          for (let k = 0; k < 10; k++) {
            const t = k / 10;
            const a = p * 10 + t * Math.PI * 3;
            c.fillStyle = k % 2 === 0 ? `rgba(248, 113, 113, ${inv})` : `rgba(163, 230, 53, ${inv})`;
            c.fillRect(e.x + Math.cos(a) * 18 - 2, e.y - t * 38 - p * 12, 4, 4);
          }
          break;
        }
        case 'alchemist_r': { // Đại Hồng Thủy Luyện Kim — sóng xoắn huỳnh quang tràn rộng
          c.strokeStyle = `rgba(163, 230, 53, ${inv})`;
          c.lineWidth = 5 * inv + 1;
          c.beginPath();
          c.arc(e.x, e.y, p * e.radius, 0, Math.PI * 2);
          c.stroke();
          c.fillStyle = `rgba(101, 163, 13, ${inv * 0.25})`;
          c.fill();
          break;
        }

        // ==================== 8. MỤC SƯ (4 VFX) ====================
        case 'cleric_q': { // Tia Sáng Phán Quyết — cột ánh sáng thẳng đứng từ trời
          const w = 26 * inv + 4;
          c.fillStyle = `rgba(254, 240, 138, ${inv * 0.65})`;
          c.fillRect(e.x - w / 2, e.y - 190, w, 195);
          c.fillStyle = `rgba(255, 255, 255, ${inv})`;
          c.fillRect(e.x - w / 5, e.y - 190, w * 0.4, 195);
          break;
        }
        case 'cleric_w': { // Cánh Thiên Thần — đôi cánh cong trắng-vàng mở rộng 2 bên
          c.strokeStyle = `rgba(254, 249, 195, ${inv})`;
          c.lineWidth = 3.5;
          [-1, 1].forEach((side) => {
            c.beginPath();
            c.moveTo(e.x, e.y - 12);
            c.quadraticCurveTo(e.x + side * (22 + p * 24), e.y - 38, e.x + side * (32 + p * 26), e.y - 4);
            c.stroke();
          });
          break;
        }
        case 'cleric_e': { // Vòng Xích Ánh Sáng — vòng halo vàng siết chặt vào tâm
          const r = e.radius * (1.2 - p * 0.55);
          c.strokeStyle = `rgba(250, 204, 21, ${inv})`;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(e.x, e.y, r, 0, Math.PI * 2);
          c.stroke();
          break;
        }
        case 'cleric_r': { // Thánh Địa Bất Diệt — chữ thập thánh quang lớn tỏa sáng
          const r = e.radius * 0.85;
          c.fillStyle = `rgba(254, 240, 138, ${inv * 0.55})`;
          c.fillRect(e.x - 10, e.y - r, 20, r * 2);
          c.fillRect(e.x - r, e.y - 10, r * 2, 20);
          c.strokeStyle = `rgba(255, 255, 255, ${inv})`;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(e.x, e.y, r, 0, Math.PI * 2);
          c.stroke();
          break;
        }

        // ==================== 9. THỢ RÈN (4 VFX) ====================
        case 'blacksmith_q': { // Ném Búa Hồi Quy — vòng lửa xoay quanh búa
          c.strokeStyle = `rgba(251, 146, 60, ${inv})`;
          c.lineWidth = 3.5;
          c.beginPath();
          c.arc(e.x, e.y, 16 + p * 12, p * 9, p * 9 + 4);
          c.stroke();
          break;
        }
        case 'blacksmith_w': { // Đập Đe Tỏa Nhiệt — chùm tia lửa hàn hình nón
          for (let k = -4; k <= 4; k++) {
            const a = ang + k * 0.16;
            const r = (0.3 + p * 0.7) * e.radius;
            c.strokeStyle = k % 2 === 0 ? `rgba(251, 146, 60, ${inv})` : `rgba(254, 240, 138, ${inv})`;
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(e.x, e.y);
            c.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
            c.stroke();
          }
          break;
        }
        case 'blacksmith_e': { // Rèn Giáp Sắt Nóng — vòng xích đứt đoạn đỏ rực xoay quanh người
          c.strokeStyle = `rgba(239, 68, 68, ${inv})`;
          c.lineWidth = 4;
          c.setLineDash([8, 6]);
          c.beginPath();
          c.arc(e.x, e.y - 8, 28 + p * 10, p * 4, p * 4 + Math.PI * 2);
          c.stroke();
          c.setLineDash([]);
          break;
        }
        case 'blacksmith_r': { // Lò Rèn Dung Nham — 6 rãnh dung nham đỏ-cam phun cột lửa
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const ex = e.x + Math.cos(a) * e.radius * p;
            const ey = e.y + Math.sin(a) * e.radius * p;
            c.strokeStyle = `rgba(234, 88, 12, ${inv})`;
            c.lineWidth = 5 * inv + 1;
            drawZigzag(c, e.x, e.y, ex, ey, 5, 6, e.seed + k);
            c.fillStyle = `rgba(254, 215, 170, ${inv})`;
            c.fillRect(ex - 4, ey - 18 * inv, 8, 18 * inv);
          }
          break;
        }

        // ==================== 10. NHẠC CÔNG (4 VFX) ====================
        case 'bard_q': { // Sóng Âm Nốt Nhạc — sóng hình sin màu hồng
          c.strokeStyle = `rgba(244, 114, 182, ${inv})`;
          c.lineWidth = 3;
          c.beginPath();
          for (let t = 0; t <= 1; t += 0.1) {
            const bx = e.x + (e.tx - e.x) * t;
            const by = e.y + (e.ty - e.y) * t + Math.sin(t * Math.PI * 4 + p * 10) * 8;
            if (t === 0) c.moveTo(bx, by);
            else c.lineTo(bx, by);
          }
          c.stroke();
          break;
        }
        case 'bard_w': { // Điệu Nhảy Tăng Tốc — 2 vòng khuông nhạc hồng-vàng xoay
          c.strokeStyle = `rgba(244, 114, 182, ${inv})`;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(e.x, e.y, 26 + p * 22, 12 + p * 10, 0, 0, Math.PI * 2);
          c.stroke();
          c.fillStyle = `rgba(253, 224, 71, ${inv})`;
          c.font = 'bold 12px sans-serif';
          c.fillText('♪', e.x - 16, e.y - 16 - p * 16);
          c.fillText('♫', e.x + 12, e.y - 22 - p * 12);
          break;
        }
        case 'bard_e': { // Hợp Âm Dội Ngược — 3 vòng sóng âm đồng tâm dội ra
          [0.45, 0.72, 1].forEach((f, idx) => {
            c.strokeStyle = idx % 2 === 0 ? `rgba(232, 121, 249, ${inv})` : `rgba(244, 114, 182, ${inv})`;
            c.lineWidth = 2.5;
            c.beginPath();
            c.arc(e.x, e.y, p * e.radius * f, 0, Math.PI * 2);
            c.stroke();
          });
          break;
        }
        case 'bard_r': { // Đại Giao Hưởng Vũ Trụ — vòng tròn equalizer 16 thanh đa sắc
          const r = e.radius * (0.45 + p * 0.55);
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2 + p * 1.5;
            const bar = 10 + Math.abs(Math.sin(p * 12 + k)) * 22;
            c.strokeStyle = `hsla(${(k * 24 + p * 180) % 360}, 90%, 68%, ${inv})`;
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
            c.lineTo(e.x + Math.cos(a) * (r + bar), e.y + Math.sin(a) * (r + bar));
            c.stroke();
          }
          break;
        }

        // ==================== 11. CƠ GIÁP GUNDAM (4 VFX) ====================
        case 'gundam_q': { // Súng Beam Xung Kích — tia laser plasma dày xanh dương + lõi trắng
          c.strokeStyle = `rgba(56, 189, 248, ${inv})`;
          c.lineWidth = 10 * inv + 2;
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          c.strokeStyle = `rgba(255, 255, 255, ${inv})`;
          c.lineWidth = 3 * inv + 1;
          c.stroke();
          break;
        }
        case 'gundam_w': { // Tên Lửa Dẫn Đường — vòng khóa mục tiêu radar xanh
          c.strokeStyle = `rgba(56, 189, 248, ${inv})`;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(e.x, e.y, 18 * inv + 8, 0, Math.PI * 2);
          c.stroke();
          c.beginPath();
          c.moveTo(e.x - 16, e.y); c.lineTo(e.x + 16, e.y);
          c.moveTo(e.x, e.y - 16); c.lineTo(e.x, e.y + 16);
          c.stroke();
          break;
        }
        case 'gundam_e': { // Đẩy Phản Lực Thruster — luồng lửa phản lực xanh + vòng kiếm Beam
          c.strokeStyle = `rgba(14, 165, 233, ${inv})`;
          c.lineWidth = 8 * inv;
          c.beginPath();
          c.moveTo(e.x, e.y);
          c.lineTo(e.tx, e.ty);
          c.stroke();
          c.strokeStyle = `rgba(186, 230, 253, ${inv})`;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(e.tx, e.ty, 36 + p * 26, p * 6, p * 6 + 4.8);
          c.stroke();
          break;
        }
        case 'gundam_r': { // Pháo Laser Overdrive — 8 chùm tia laser cầu vồng năng lượng quét vòng
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + p * 0.9;
            const len = e.radius * (0.4 + p * 0.75);
            c.strokeStyle = `hsla(${195 + k * 14}, 95%, 65%, ${inv})`;
            c.lineWidth = 5 * inv + 1.5;
            c.beginPath();
            c.moveTo(e.x, e.y);
            c.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len);
            c.stroke();
          }
          c.strokeStyle = `rgba(224, 242, 254, ${inv})`;
          c.lineWidth = 2.5;
          drawHexagon(c, e.x, e.y, 34 + p * 18, p * 3);
          c.stroke();
          break;
        }

        default:
          break;
      }
      c.restore();
    }
  }

  return {
    spawn,
    spawnTelegraph,
    spawnMoveMarker,
    update,
    renderGroundDecals,
    render,
    clear: () => {
      effects.length = 0;
      decals.length = 0;
      telegraphs.length = 0;
    },
  };
}

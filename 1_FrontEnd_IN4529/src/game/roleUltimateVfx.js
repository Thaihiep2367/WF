// ============================================================================
// roleUltimateVfx.js — Hiệu Ứng Tuyệt Kỹ (Ulti) Chuẩn Pixel RPG / Anime Cut-In
// Không dùng hình khối vector phẳng ("nhựa"):
// - Kết hợp Atmospheric Vignette (giữ chiều sâu sân đấu) + Cinema Letterbox Bars
// - Hero Pixel-Art Cut-In Banner chéo sắc nét + Impact Frame chớp sáng
// - Texture ánh sáng cộng màu (Additive KenneyParticles) + Hạt Pixel 3x3 riêng từng Role!
// ============================================================================
import { heroSpritePath } from '../data/gameCatalog';

/** Vẽ hạt pixel vuông sắc nét (khóa lưới 3px để khớp 100% thẩm mỹ Pixel Art) */
function drawPixelSpark(ctx, x, y, size, color, alpha) {
  const px = Math.round(x / 3) * 3;
  const py = Math.round(y / 3) * 3;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fillRect(px, py, size, size);
}

/**
 * Vẽ lớp Khai Triển Lãnh Địa + Cut-In điện ảnh cho 11 Role
 */
export function renderRoleDomainBackdrop(ctx, w, h, floorY, domainFx, nowMs, loadImg, VFX_FILES) {
  const def = domainFx.def;
  if (!def) return;
  const roleId = domainFx.roleId || 'Farmer';
  const elapsed = nowMs - domainFx.startMs;
  const p = Math.max(0, Math.min(1, elapsed / domainFx.durationMs));
  const alpha = p < 0.10 ? (p / 0.10) : (p > 0.84 ? (1 - p) / 0.16 : 1);
  const style = def.style || 'golden';
  const accent = def.accent || '#fde047';

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // =========================================================================
  // 1. LỚP NỀN KHÍ QUYỂN (ATMOSPHERIC COLOR GRADE — KHÔNG PHỦ PHẲNG ĐỤC!)
  // =========================================================================
  if (style === 'ink_scroll') {
    // PHÁP SƯ — HỌA QUYỂN NGŨ HÀNH (Nền đêm mực tím huyền bí + Núi thủy mặc + Pháp trận Ngũ Hành)
    ctx.globalAlpha = alpha * 0.86;
    const inkGrad = ctx.createLinearGradient(0, 0, 0, h);
    inkGrad.addColorStop(0, '#0f0a21');
    inkGrad.addColorStop(0.55, '#1e1138');
    inkGrad.addColorStop(1, '#120a24');
    ctx.fillStyle = inkGrad;
    ctx.fillRect(0, 0, w, h);

    // Ánh sáng huyền ảo ngũ hành tỏa nhẹ phía sau núi
    const auraGrad = ctx.createRadialGradient(w * 0.5, floorY - h * 0.24, 16, w * 0.5, floorY - h * 0.24, Math.max(w, h) * 0.52);
    auraGrad.addColorStop(0, 'rgba(192, 132, 252, 0.34)');
    auraGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
    auraGrad.addColorStop(1, 'rgba(15, 10, 33, 0)');
    ctx.fillStyle = auraGrad;
    ctx.fillRect(0, 0, w, h);

    // Núi thủy mặc bóng đêm 2 lớp tạo chiều sâu
    ctx.fillStyle = 'rgba(12, 8, 28, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w * 0.18, floorY - h * 0.30);
    ctx.lineTo(w * 0.38, floorY - h * 0.14);
    ctx.lineTo(w * 0.58, floorY - h * 0.36);
    ctx.lineTo(w * 0.80, floorY - h * 0.18);
    ctx.lineTo(w, floorY - h * 0.26);
    ctx.lineTo(w, floorY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(7, 5, 18, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w * 0.15, floorY - h * 0.18);
    ctx.lineTo(w * 0.32, floorY - h * 0.08);
    ctx.lineTo(w * 0.48, floorY - h * 0.22);
    ctx.lineTo(w * 0.68, floorY - h * 0.09);
    ctx.lineTo(w * 0.88, floorY - h * 0.19);
    ctx.lineTo(w, floorY);
    ctx.closePath();
    ctx.fill();

    // Trục cuộn gỗ cổ viền tím-vàng 2 mép
    ctx.fillStyle = 'rgba(42, 26, 58, 0.85)';
    ctx.fillRect(0, 0, 10, h);
    ctx.fillRect(w - 10, 0, 10, h);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.fillRect(10, 0, 2, h);
    ctx.fillRect(w - 12, 0, 2, h);
  } else {
    // 10 Role còn lại: Làm tối sân đấu có chiều sâu (Radial Vignette + Color Grade)
    // giúp sân hang động vẫn thoáng hiện phía sau và các PixelFX sáng rực cực nổi!
    const tintMap = {
      golden:       ['rgba(24, 15, 4, 0.74)',  'rgba(120, 72, 8, 0.32)'],
      starlight:    ['rgba(4, 18, 16, 0.78)',  'rgba(16, 105, 78, 0.28)'],
      void_crimson: ['rgba(6, 3, 10, 0.86)',   'rgba(159, 18, 57, 0.30)'],
      holy_gold:    ['rgba(18, 14, 5, 0.74)',  'rgba(202, 138, 4, 0.30)'],
      emerald_net:  ['rgba(5, 18, 10, 0.80)',  'rgba(21, 128, 61, 0.28)'],
      toxic_mist:   ['rgba(6, 18, 8, 0.80)',   'rgba(101, 163, 13, 0.30)'],
      celestial:    ['rgba(14, 12, 28, 0.72)', 'rgba(250, 204, 21, 0.26)'],
      forge_ember:  ['rgba(22, 6, 4, 0.82)',   'rgba(194, 65, 12, 0.34)'],
      nebula_song:  ['rgba(18, 7, 28, 0.78)',  'rgba(192, 38, 211, 0.30)'],
      newtype_cyan: ['rgba(3, 10, 24, 0.84)',  'rgba(14, 165, 233, 0.30)'],
    };
    const [darkTint, glowTint] = tintMap[style] || tintMap.golden;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = darkTint;
    ctx.fillRect(0, 0, w, h);

    // Ánh sáng bầu khí quyển tụ từ trung tâm & chân sân đấu
    const radGlow = ctx.createRadialGradient(w * 0.52, floorY - h * 0.18, 24, w * 0.52, floorY - h * 0.18, Math.max(w, h) * 0.62);
    radGlow.addColorStop(0, glowTint);
    radGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radGlow;
    ctx.fillRect(0, 0, w, h);
  }

  // =========================================================================
  // 2. HIỆU ỨNG KHÍ QUYỂN & TEXTURE ĐỘC BẢN THEO TỪNG ROLE (ADDITIVE + PIXEL)
  // =========================================================================
  const kpMagic = loadImg(VFX_FILES.kp_magic.img);
  const kpFlare = loadImg(VFX_FILES.kp_flare.img);
  const kpSlash = loadImg(VFX_FILES.kp_slash.img);

  ctx.save();
  if (style === 'ink_scroll') {
    // PHÁP SƯ: Pháp trận Ngũ Hành cộng màu xoay chậm + hạt pixel 5 nguyên tố (Hỏa/Băng/Lôi/Thảo/Bí Ẩn)
    ctx.globalCompositeOperation = 'lighter';
    if (kpMagic) {
      ctx.save();
      ctx.translate(w * 0.52, floorY - h * 0.22);
      ctx.rotate(nowMs / 1000);
      ctx.globalAlpha = alpha * 0.48;
      const msz = Math.min(w, h) * 0.68;
      ctx.drawImage(kpMagic, -msz / 2, -msz / 2, msz, msz);
      ctx.restore();
    }
    const elemCols = ['#fb923c', '#38bdf8', '#facc15', '#4ade80', '#c084fc'];
    for (let i = 0; i < 35; i++) {
      const ang = nowMs / 480 + i * 0.55;
      const rad = 36 + ((i * 29) % Math.round(Math.min(w, h) * 0.46));
      const ex = w * 0.52 + Math.cos(ang) * rad * 1.45;
      const ey = (floorY - h * 0.22) + Math.sin(ang) * rad * 0.65;
      drawPixelSpark(ctx, ex, ey, i % 3 === 0 ? 6 : 3, elemCols[i % 5], alpha * 0.86);
    }
  } else if (style === 'golden') {
    // FARMER: Luồng sáng nắng ấm mềm + hạt phấn vàng pixel bay ngang
    const sunBeam = ctx.createLinearGradient(0, 0, w * 0.75, floorY);
    sunBeam.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    sunBeam.addColorStop(0.6, 'rgba(250, 204, 21, 0.08)');
    sunBeam.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = sunBeam;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 32; i++) {
      const gx = ((i * 67 + nowMs * 0.24) % (w + 60)) - 30;
      const gy = floorY - 12 - ((i * 39 + Math.sin(nowMs / 260 + i) * 18) % (h * 0.62));
      drawPixelSpark(ctx, gx, gy, i % 3 === 0 ? 6 : 3, i % 2 === 0 ? '#fef08a' : '#f59e0b', alpha * 0.78);
    }
  } else if (style === 'starlight') {
    // RANGER: Các vệt tia sao bắn chéo cực mảnh sắc nét + hạt lục bảo pixel
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const prog = (nowMs * 0.0026 + i * 0.19) % 1;
      const ax = w * 0.05 + i * (w * 0.062) + prog * (w * 0.38);
      const ay = -16 + prog * (floorY + 24);
      ctx.strokeStyle = i % 2 === 0 ? '#86efac' : '#e0f2fe';
      ctx.globalAlpha = alpha * 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax - 34, ay - 26);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      drawPixelSpark(ctx, ax, ay, 3, '#ffffff', alpha * 0.9);
    }
  } else if (style === 'void_crimson') {
    // ASSASSIN: Vết xé không gian sắc lẹm bằng kp_slash + vệt chém 1px đỏ-trắng
    ctx.globalCompositeOperation = 'lighter';
    if (kpSlash) {
      for (let k = 0; k < 3; k++) {
        const sp = Math.max(0, Math.min(1, (p - 0.12 - k * 0.12) * 3.5));
        if (sp <= 0 || sp >= 1) continue;
        ctx.save();
        ctx.translate(w * (0.56 + k * 0.09), floorY - h * (0.14 + k * 0.07));
        ctx.rotate(-0.55 + k * 0.72);
        ctx.globalAlpha = alpha * Math.sin(sp * Math.PI) * 0.85;
        const sz = 210 + k * 36;
        ctx.drawImage(kpSlash, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }
    const cuts = [
      [0.04, 0.24, 0.96, 0.66],
      [0.94, 0.18, 0.10, 0.74],
      [0.20, 0.78, 0.90, 0.28],
    ];
    cuts.forEach(([x1, y1, x2, y2], idx) => {
      const sp = Math.max(0, Math.min(1, (p - idx * 0.10) * 3.6));
      if (sp <= 0) return;
      ctx.strokeStyle = '#f43f5e';
      ctx.globalAlpha = alpha * 0.82;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * x1, h * y1);
      ctx.lineTo(w * (x1 + (x2 - x1) * sp), h * (y1 + (y2 - y1) * sp));
      ctx.stroke();
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  } else if (style === 'holy_gold' || style === 'celestial') {
    // PALADIN & CLERIC: Cột sáng mềm cộng màu + Pháp trận KenneyParticles + hạt sáng bay lên
    ctx.globalCompositeOperation = 'lighter';
    const beamCount = style === 'celestial' ? 4 : 3;
    for (let i = 0; i < beamCount; i++) {
      const bx = w * (style === 'celestial' ? (0.24 + i * 0.19) : (0.22 + i * 0.28));
      const bw = style === 'celestial' ? 58 : 76;
      const g = ctx.createLinearGradient(bx, 0, bx, floorY + 18);
      g.addColorStop(0, style === 'celestial' ? 'rgba(255, 255, 255, 0.28)' : 'rgba(254, 240, 138, 0.26)');
      g.addColorStop(0.7, 'rgba(250, 204, 21, 0.08)');
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = alpha;
      ctx.fillRect(bx - bw / 2, 0, bw, floorY + 18);
    }
    if (kpMagic && style === 'holy_gold') {
      ctx.save();
      ctx.translate(w * 0.5, floorY - h * 0.22);
      ctx.rotate(nowMs / 1200);
      ctx.globalAlpha = alpha * 0.42;
      const msz = Math.min(w, h) * 0.62;
      ctx.drawImage(kpMagic, -msz / 2, -msz / 2, msz, msz);
      ctx.restore();
    }
    if (kpFlare && style === 'celestial') {
      ctx.save();
      ctx.translate(w * 0.28, floorY - h * 0.20);
      ctx.globalAlpha = alpha * (0.48 + 0.18 * Math.sin(nowMs / 160));
      const fsz = Math.min(w, h) * 0.65;
      ctx.drawImage(kpFlare, -fsz / 2, -fsz / 2, fsz, fsz);
      ctx.restore();
    }
    for (let i = 0; i < 26; i++) {
      const sx = (i * 79 + 29) % w;
      const sy = h - ((nowMs * 0.11 + i * 53) % (h + 30));
      drawPixelSpark(ctx, sx, sy, i % 3 === 0 ? 6 : 3, i % 2 === 0 ? '#ffffff' : '#fef08a', alpha * 0.78);
    }
  } else if (style === 'emerald_net') {
    // TRAPPER: Đường ngắm laser mảnh lục bảo + hạt lá/năng lượng pixel
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = alpha * 0.34;
    const snap = Math.min(1, p * 2.5);
    for (let i = 0; i < 7; i++) {
      const y = h * (0.16 + i * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w * snap, y + (i % 2 === 0 ? 18 : -18));
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const ex = (i * 71 + 19) % w;
      const ey = (i * 47 + Math.sin(nowMs / 200 + i) * 14) % floorY;
      drawPixelSpark(ctx, ex, ey, 3, '#4ade80', alpha * 0.75);
    }
  } else if (style === 'toxic_mist') {
    // ALCHEMIST: Sương axit mềm ở sàn + pháp trận luyện kim cộng màu + hạt axit pixel nổi lên
    const mist = ctx.createLinearGradient(0, floorY - 64, 0, h);
    mist.addColorStop(0, 'rgba(132, 204, 22, 0)');
    mist.addColorStop(1, 'rgba(101, 163, 13, 0.42)');
    ctx.fillStyle = mist;
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, floorY - 64, w, h - (floorY - 64));

    if (kpMagic) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(w * 0.64, floorY - 12);
      ctx.scale(1.4, 0.42);
      ctx.rotate(-nowMs / 750);
      ctx.globalAlpha = alpha * 0.46;
      const msz = Math.min(w, h) * 0.68;
      ctx.drawImage(kpMagic, -msz / 2, -msz / 2, msz, msz);
      ctx.restore();
    }
    for (let i = 0; i < 30; i++) {
      const bx = (i * 61 + 13) % w;
      const by = floorY + 18 - ((nowMs * (0.09 + (i % 3) * 0.03) + i * 43) % (h * 0.72));
      drawPixelSpark(ctx, bx + Math.sin(nowMs / 240 + i) * 8, by, i % 3 === 0 ? 6 : 3, i % 2 === 0 ? '#bef264' : '#4ade80', alpha * 0.8);
    }
  } else if (style === 'forge_ember') {
    // BLACKSMITH: Ánh lửa lò rèn rực dưới sàn + mưa tàn lửa pixel bay nhanh lên trời
    const lava = ctx.createLinearGradient(0, floorY - 90, 0, h);
    lava.addColorStop(0, 'rgba(251, 146, 60, 0)');
    lava.addColorStop(0.65, 'rgba(234, 88, 12, 0.32)');
    lava.addColorStop(1, 'rgba(153, 27, 27, 0.68)');
    ctx.fillStyle = lava;
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, floorY - 90, w, h - (floorY - 90));

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const ex = ((i * 53 + nowMs * 0.16) % w);
      const ey = h - ((nowMs * (0.22 + (i % 4) * 0.05) + i * 31) % h);
      drawPixelSpark(ctx, ex, ey, i % 4 === 0 ? 6 : 3, i % 2 === 0 ? '#fde047' : '#fb923c', alpha * 0.85);
    }
  } else if (style === 'nebula_song') {
    // BARD: Sóng âm ánh sáng mềm + pháp trận xoay hồng-tím + bụi sao pixel
    ctx.globalCompositeOperation = 'lighter';
    for (let l = 0; l < 3; l++) {
      ctx.strokeStyle = l === 1 ? '#fde047' : '#f472b6';
      ctx.globalAlpha = alpha * 0.36;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const baseY = floorY - h * 0.22 + (l - 1) * 26;
      for (let x = 0; x <= w; x += 18) {
        const y = baseY + Math.sin(x * 0.016 + nowMs / 210 + l * 1.1) * 16;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (kpMagic) {
      ctx.save();
      ctx.translate(w * 0.5, floorY - h * 0.22);
      ctx.rotate(nowMs / 950);
      ctx.globalAlpha = alpha * 0.36;
      const msz = Math.min(w, h) * 0.58;
      ctx.drawImage(kpMagic, -msz / 2, -msz / 2, msz, msz);
      ctx.restore();
    }
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 89 + nowMs * 0.18) % (w + 40)) - 20;
      const sy = h * 0.18 + ((i * 41) % (h * 0.58));
      drawPixelSpark(ctx, sx, sy, i % 3 === 0 ? 6 : 3, i % 2 === 0 ? '#fbcfe8' : '#fde047', alpha * 0.82);
    }
  } else if (style === 'newtype_cyan') {
    // GUNDAM: Vệt sao siêu tốc 1px + lưới HUD cực mảnh + tia chớp Newtype cộng màu
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i++) {
      const sy = (i * 31 + 17) % h;
      const sx = ((i * 107 + nowMs * 0.95) % (w + 180)) - 90;
      ctx.strokeStyle = i % 3 === 0 ? '#38bdf8' : '#e0f2fe';
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 64, sy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    // Khung khóa mục tiêu 1px sắc nét bên sân địch
    const lx = w * 0.68;
    const ly = floorY - h * 0.18;
    const lockSz = 56 + Math.sin(nowMs / 95) * 4;
    ctx.strokeStyle = '#38bdf8';
    ctx.globalAlpha = alpha * 0.82;
    ctx.lineWidth = 2;
    const cLen = 14;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(lx + sx * lockSz, ly + sy * (lockSz - cLen));
      ctx.lineTo(lx + sx * lockSz, ly + sy * lockSz);
      ctx.lineTo(lx + sx * (lockSz - cLen), ly + sy * lockSz);
      ctx.stroke();
    });
  }
  ctx.restore();

  // =========================================================================
  // 3. ANIME / JRPG HERO CUT-IN STRIP (LƯỚT VÀO MẠNH MẼ TỪ 0.0 -> 0.48)
  // Dùng chính Sprite Pixel Art của Hero + Speedlines sắc nét!
  // =========================================================================
  if (p < 0.56) {
    const enter = Math.min(1, p / 0.12);
    const exit = p > 0.42 ? Math.max(0, 1 - (p - 0.42) / 0.14) : 1;
    const cutAlpha = enter * exit;
    const slideX = (1 - enter) * -w * 0.35;
    const bandY = h * 0.24;
    const bandH = Math.min(92, h * 0.24);

    ctx.save();
    ctx.globalAlpha = cutAlpha;

    // Dải nền Cut-in tối sắc nét viền màu Role
    ctx.fillStyle = style === 'ink_scroll' ? 'rgba(28, 25, 23, 0.90)' : 'rgba(10, 10, 18, 0.88)';
    ctx.fillRect(0, bandY, w, bandH);
    ctx.fillStyle = accent;
    ctx.fillRect(0, bandY, w, 3);
    ctx.fillRect(0, bandY + bandH - 3, w, 3);

    // Speedlines chạy ngang tốc độ cao trong dải Cut-in
    ctx.fillStyle = accent;
    for (let i = 0; i < 10; i++) {
      const ly = bandY + 8 + ((i * 19) % (bandH - 16));
      const lx = ((i * 131 + nowMs * 1.35) % (w + 220)) - 180;
      ctx.globalAlpha = cutAlpha * 0.32;
      ctx.fillRect(lx, ly, 95 + (i % 3) * 45, 2);
    }

    // Sprite Hero Pixel Art phóng sắc nét (KHÔNG mờ!) bên trái dải Cut-in
    const heroImg = loadImg(heroSpritePath(roleId, 'east'));
    if (heroImg) {
      ctx.globalAlpha = cutAlpha;
      const hSz = Math.round(bandH * 1.18);
      ctx.drawImage(heroImg, Math.round(w * 0.10 + slideX), Math.round(bandY + (bandH - hSz) / 2), hSz, hSz);
    }

    // Ấn chữ lớn mờ phía sau chữ
    ctx.globalAlpha = cutAlpha * 0.22;
    ctx.font = 'bold 74px serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.sealChar || '封', w * 0.92, bandY + bandH / 2 + 2);

    // Tên Lãnh Địa & Chiêu Thức sắc nét kiểu JRPG
    ctx.globalAlpha = cutAlpha;
    ctx.textAlign = 'left';
    const textX = Math.round(w * 0.10 + bandH * 1.25 + slideX);
    ctx.font = 'bold 11px Silkscreen, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(`« KHAI TRIỂN LÃNH ĐỊA • ${def.domainTitle} »`, textX, bandY + bandH * 0.34);

    ctx.font = 'bold 20px Silkscreen, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.skillName.toUpperCase(), textX, bandY + bandH * 0.68);
    ctx.restore();
  }

  // =========================================================================
  // 4. THANH ĐIỆN ẢNH LETTERBOX TRÊN/DƯỚI + NHÃN LÃNH ĐỊA GỌN GÀNG
  // =========================================================================
  const barH = Math.round(22 * alpha);
  ctx.fillStyle = 'rgba(6, 5, 10, 0.92)';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillRect(0, h - barH, w, barH);

  // =========================================================================
  // 5. IMPACT FRAME CHỚP TRẮNG SẮC LẸM LÚC KÍCH HOẠT (0.0 -> 0.06)
  // =========================================================================
  if (p < 0.06) {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = (1 - p / 0.06) * 0.65;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

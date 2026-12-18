// ============================================================================
// vfxLighting.js — Ánh Sáng Động Trong Hang + Hậu Kỳ Màn Hình (Post-FX)
// • Quầng sáng cộng dồn nhẹ từ đuốc, tinh thể, nhân vật và chiêu thức
// • Hậu kỳ: Chớp sáng (flash), viền tối (vignette), phóng nhẹ camera (zoom punch)
// ============================================================================
import { getCachedGlow } from './vfxParticles.js';

export function createVfxLighting() {
  const dynamicLights = []; // { x, y, r, color, life, maxLife, alpha }
  let screenFlash = { alpha: 0, color: '#ffffff', decay: 3.5 };
  let vignettePulse = { alpha: 0, color: '#050816', decay: 1.8 };
  let zoomPunch = 0;       // 0..0.09 (phóng to nhẹ camera khi nổ đòn nặng / Ulti)
  let quality = 'high';    // 'low' | 'medium' | 'high'

  function setQuality(q) {
    quality = q || 'high';
  }

  function addLight(x, y, radius = 64, color = '#38bdf8', duration = 0.45, alpha = 0.42) {
    if (quality === 'low') return;
    if (dynamicLights.length > 24) dynamicLights.shift();
    dynamicLights.push({ x, y, r: radius, color, life: duration, maxLife: Math.max(0.05, duration), alpha });
  }

  function triggerFlash(color = '#ffffff', alpha = 0.28, decay = 3.2) {
    if (quality === 'low') return;
    screenFlash.color = color;
    screenFlash.alpha = Math.max(screenFlash.alpha, alpha);
    screenFlash.decay = decay;
  }

  function triggerVignette(color = '#040712', alpha = 0.48, decay = 1.6) {
    vignettePulse.color = color;
    vignettePulse.alpha = Math.max(vignettePulse.alpha, alpha);
    vignettePulse.decay = decay;
  }

  function triggerZoomPunch(amount = 0.045) {
    if (quality === 'low') return;
    zoomPunch = Math.min(0.085, Math.max(zoomPunch, amount));
  }

  function update(dt) {
    for (let i = dynamicLights.length - 1; i >= 0; i--) {
      dynamicLights[i].life -= dt;
      if (dynamicLights[i].life <= 0) dynamicLights.splice(i, 1);
    }
    if (screenFlash.alpha > 0) screenFlash.alpha = Math.max(0, screenFlash.alpha - dt * screenFlash.decay);
    if (vignettePulse.alpha > 0) vignettePulse.alpha = Math.max(0, vignettePulse.alpha - dt * vignettePulse.decay);
    if (zoomPunch > 0) zoomPunch = Math.max(0, zoomPunch - dt * 0.24);
  }

  /** Vẽ ánh sáng cộng dồn trong thế giới (world-space) — giữ map rõ nét, không làm tối mù */
  function renderWorldLights(ctx, hero, kitAccent, animTime) {
    if (quality === 'low') return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Ánh sáng dịu quanh nhân vật theo màu Role
    const heroGlow = getCachedGlow(kitAccent || '#38bdf8', 36);
    if (heroGlow && hero) {
      ctx.globalAlpha = 0.14 + Math.sin(animTime * 3.5) * 0.03;
      ctx.drawImage(heroGlow, hero.x - 42, hero.y - 52, 84, 84);
    }

    // Tinh thể sáng cố định 2 bên vách hang cổ
    if (quality === 'high') {
      const crystalSpots = [
        { x: 60, y: 318, c: '#a855f7' },
        { x: 900, y: 318, c: '#38bdf8' },
        { x: 480, y: 352, c: '#38bdf8' },
      ];
      for (let i = 0; i < crystalSpots.length; i++) {
        const sp = crystalSpots[i];
        const gl = getCachedGlow(sp.c, 32);
        if (gl) {
          ctx.globalAlpha = 0.12 + Math.sin(animTime * 2.4 + i) * 0.04;
          ctx.drawImage(gl, sp.x - 48, sp.y - 48, 96, 96);
        }
      }
    }

    // Đèn động sinh ra từ chiêu thức / nổ
    for (let i = 0; i < dynamicLights.length; i++) {
      const l = dynamicLights[i];
      const frac = Math.max(0, l.life / l.maxLife);
      const gl = getCachedGlow(l.color, 32);
      if (!gl) continue;
      const rr = l.r * (0.75 + 0.25 * frac);
      ctx.globalAlpha = l.alpha * frac;
      ctx.drawImage(gl, l.x - rr, l.y - rr, rr * 2, rr * 2);
    }
    ctx.restore();
  }

  /** Vẽ hậu kỳ toàn màn hình (screen-space): ánh sáng hang dịu + vignette + flash */
  function renderPostFX(ctx, viewW, viewH) {
    // 1. Viền tối hang cổ dịu nhẹ (giúp chiêu thức nổi bật hơn mà vẫn thấy rõ 100% map)
    if (quality !== 'low') {
      ctx.save();
      const vg = ctx.createRadialGradient(viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(5, 8, 18, 0.32)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 2. Xung tối kịch tính khi tung Ulti
    if (vignettePulse.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = vignettePulse.alpha;
      const vg2 = ctx.createRadialGradient(viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.16, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.65);
      vg2.addColorStop(0, 'rgba(0,0,0,0)');
      vg2.addColorStop(1, vignettePulse.color);
      ctx.fillStyle = vg2;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 3. Chớp sáng màn hình (crit nặng / Ulti)
    if (screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = screenFlash.alpha;
      ctx.fillStyle = screenFlash.color;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }

  function clear() {
    dynamicLights.length = 0;
    screenFlash.alpha = 0;
    vignettePulse.alpha = 0;
    zoomPunch = 0;
  }

  return {
    setQuality,
    addLight,
    triggerFlash,
    triggerVignette,
    triggerZoomPunch,
    update,
    renderWorldLights,
    renderPostFX,
    getZoomScale: () => 1 + zoomPunch,
    clear,
  };
}

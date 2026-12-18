// ============================================================================
// vfxParticles.js — Hệ Thống Hạt Có Tái Sử Dụng (Object Pool) + Glow Cache
// Hỗ trợ: circle, spark, ring, petal, note, shard, smoke + 3 mức chất lượng
// ============================================================================

const glowSpriteCache = new Map();

/** Tạo & cache ảnh quầng sáng tròn (radial gradient) 1 lần duy nhất để vẽ 60 FPS */
export function getCachedGlow(color = '#38bdf8', radius = 32) {
  const key = `${color}_${radius}`;
  const cached = glowSpriteCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const size = radius * 2;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const g = cvs.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.85;
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  glowSpriteCache.set(key, cvs);
  return cvs;
}

/** PRNG nhanh có seed để hạt đồng bộ giống nhau giữa các máy PvP/Co-op */
function makeRng(seed) {
  let s = (seed | 0) || 1337;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

export function createVfxParticlePool(initialMax = 650) {
  let maxParticles = initialMax;
  let qualityMult = 1.0; // high=1.0, medium=0.65, low=0.35
  const pool = [];
  let activeCount = 0;

  for (let i = 0; i < 750; i++) {
    pool.push({
      alive: false,
      x: 0, y: 0, vx: 0, vy: 0,
      size: 2, endSize: 0.5,
      color: '#ffffff',
      alpha: 1,
      life: 0, maxLife: 0.4,
      gravity: 0,
      drag: 0.94,
      rot: 0, vrot: 0,
      additive: false,
      shape: 'circle', // circle | spark | shard | leaf | note | smoke | star
      layer: 'front',  // back | front
    });
  }

  function setQuality(level) {
    if (level === 'low') {
      maxParticles = 200;
      qualityMult = 0.38;
    } else if (level === 'medium') {
      maxParticles = 420;
      qualityMult = 0.7;
    } else {
      maxParticles = 700;
      qualityMult = 1.0;
    }
  }

  function spawn(opts) {
    if (activeCount >= maxParticles) return;
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i];
      if (!p.alive) {
        p.alive = true;
        p.x = opts.x ?? 0;
        p.y = opts.y ?? 0;
        p.vx = opts.vx ?? 0;
        p.vy = opts.vy ?? 0;
        p.size = opts.size ?? 2.5;
        p.endSize = opts.endSize ?? (p.size * 0.2);
        p.color = opts.color ?? '#ffffff';
        p.alpha = opts.alpha ?? 1;
        p.life = opts.life ?? 0.45;
        p.maxLife = Math.max(0.05, p.life);
        p.gravity = opts.gravity ?? 0;
        p.drag = opts.drag ?? 0.94;
        p.rot = opts.rot ?? (Math.random() * Math.PI * 2);
        p.vrot = opts.vrot ?? ((Math.random() - 0.5) * 8);
        p.additive = Boolean(opts.additive);
        p.shape = opts.shape ?? 'circle';
        p.layer = opts.layer ?? 'front';
        activeCount++;
        return;
      }
    }
  }

  function burst(x, y, cfg = {}) {
    const rawCount = cfg.count ?? 12;
    const count = Math.max(1, Math.round(rawCount * qualityMult));
    const rng = cfg.seed ? makeRng(cfg.seed) : Math.random;
    const baseAngle = cfg.angle ?? 0;
    const spread = cfg.spread ?? Math.PI * 2;
    const spdMin = cfg.speedMin ?? 30;
    const spdMax = cfg.speedMax ?? 110;
    const szMin = cfg.sizeMin ?? 2;
    const szMax = cfg.sizeMax ?? 4.5;
    const lifeMin = cfg.lifeMin ?? 0.28;
    const lifeMax = cfg.lifeMax ?? 0.58;

    for (let i = 0; i < count; i++) {
      const a = spread >= Math.PI * 2
        ? rng() * Math.PI * 2
        : baseAngle + (rng() - 0.5) * spread;
      const spd = spdMin + rng() * (spdMax - spdMin);
      const col = cfg.color2 && rng() < 0.45 ? cfg.color2 : (cfg.color || '#fde047');
      spawn({
        x: x + (rng() - 0.5) * (cfg.jitter || 4),
        y: y + (rng() - 0.5) * (cfg.jitter || 4),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + (cfg.vyBias || 0),
        size: szMin + rng() * (szMax - szMin),
        endSize: cfg.endSize ?? 0.4,
        color: col,
        alpha: cfg.alpha ?? 1,
        life: lifeMin + rng() * (lifeMax - lifeMin),
        gravity: cfg.gravity ?? 0,
        drag: cfg.drag ?? 0.92,
        rot: a,
        vrot: (rng() - 0.5) * 10,
        additive: cfg.additive ?? false,
        shape: cfg.shape ?? 'circle',
        layer: cfg.layer ?? 'front',
      });
    }
  }

  function update(dt) {
    if (activeCount === 0) return;
    const dragPow = dt * 60;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        activeCount--;
        continue;
      }
      const d = Math.pow(p.drag, dragPow);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  function render(ctx, targetLayer = 'front') {
    if (activeCount === 0) return;
    ctx.save();
    let curAdditive = false;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive || p.layer !== targetLayer) continue;

      if (p.additive !== curAdditive) {
        ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';
        curAdditive = p.additive;
      }

      const frac = Math.max(0, p.life / p.maxLife);
      const sz = p.endSize + (p.size - p.endSize) * frac;
      ctx.globalAlpha = p.alpha * Math.min(1, frac * 1.4);
      ctx.fillStyle = p.color;

      if (p.shape === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-sz * 1.6, -sz * 0.42, sz * 3.2, sz * 0.84);
        ctx.restore();
      } else if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.5);
        ctx.lineTo(sz * 0.8, 0);
        ctx.lineTo(0, sz * 1.2);
        ctx.lineTo(-sz * 0.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 1.4, sz * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'note') {
        ctx.font = `bold ${Math.max(8, Math.round(sz * 3.2))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('♪', p.x, p.y);
      } else if (p.shape === 'star') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-sz * 1.4, -sz * 0.3, sz * 2.8, sz * 0.6);
        ctx.fillRect(-sz * 0.3, -sz * 1.4, sz * 0.6, sz * 2.8);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, sz), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function clear() {
    for (let i = 0; i < pool.length; i++) pool[i].alive = false;
    activeCount = 0;
  }

  return {
    spawn,
    burst,
    update,
    render,
    clear,
    setQuality,
    getActiveCount: () => activeCount,
  };
}

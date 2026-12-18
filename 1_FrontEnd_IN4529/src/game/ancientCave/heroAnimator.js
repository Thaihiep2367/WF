// ============================================================================
// heroAnimator.js — Máy Trạng Thái Hoạt Ảnh Thủ Tục cho 11 Role Hang Cổ
// 10 trạng thái: idle, run, attack_1, attack_2, attack_3, cast, channel,
//                dash, hurt, stun, death, victory
// Mỗi Role có "chữ ký chuyển động" riêng (tốc độ, độ nghiêng, hào quang, vệt vũ khí)
// ============================================================================

export const ROLE_ANIM_SIGNATURES = {
  Farmer:     { speed: 1.0,  lean: 0.08, breathAmp: 0.025, lunge: 8,  color: '#facc15', weaponArc: '#fde047', style: 'sweep',   dustColor: '#d6b47c' },
  Ranger:     { speed: 1.15, lean: 0.06, breathAmp: 0.02,  lunge: -3, color: '#4ade80', weaponArc: '#86efac', style: 'recoil',  dustColor: '#86efac' },
  Assassin:   { speed: 1.42, lean: 0.16, breathAmp: 0.02,  lunge: 12, color: '#e11d48', weaponArc: '#fb7185', style: 'flash',   dustColor: '#c084fc' },
  Paladin:    { speed: 0.85, lean: 0.05, breathAmp: 0.018, lunge: 7,  color: '#fbbf24', weaponArc: '#fef08a', style: 'heavy',   dustColor: '#fde68a' },
  Mage:       { speed: 1.05, lean: 0.04, breathAmp: 0.03,  lunge: 2,  color: '#38bdf8', weaponArc: '#a855f7', style: 'float',   dustColor: '#818cf8' },
  Trapper:    { speed: 1.12, lean: 0.09, breathAmp: 0.022, lunge: 4,  color: '#22c55e', weaponArc: '#a3e635', style: 'agile',   dustColor: '#a3e635' },
  Alchemist:  { speed: 1.0,  lean: 0.07, breathAmp: 0.025, lunge: 3,  color: '#84cc16', weaponArc: '#bef264', style: 'toss',    dustColor: '#bef264' },
  Cleric:     { speed: 0.95, lean: 0.03, breathAmp: 0.028, lunge: 2,  color: '#fef08a', weaponArc: '#ffffff', style: 'grace',   dustColor: '#fef9c3' },
  Blacksmith: { speed: 0.82, lean: 0.09, breathAmp: 0.02,  lunge: 10, color: '#f97316', weaponArc: '#fb923c', style: 'smash',   dustColor: '#fdba74' },
  Bard:       { speed: 1.1,  lean: 0.07, breathAmp: 0.038, lunge: 3,  color: '#ec4899', weaponArc: '#f472b6', style: 'bounce',  dustColor: '#f9a8d4' },
  Gundam:     { speed: 1.18, lean: 0.14, breathAmp: 0.014, lunge: 6,  color: '#06b6d4', weaponArc: '#67e8f9', style: 'thruster',dustColor: '#38bdf8' },
};

export function getRoleAnimSig(roleId) {
  return ROLE_ANIM_SIGNATURES[roleId] || ROLE_ANIM_SIGNATURES.Farmer;
}

export function createHeroAnimator() {
  return {
    state: 'idle',      // idle | run | attack_1 | attack_2 | attack_3 | cast | channel | dash | hurt | stun | death | victory
    time: 0,
    duration: 0,
    priority: 0,
    stepAccum: 0,
    whiteFlash: 0,
    castColor: '#38bdf8',
    afterimages: [],
    afterimageAccum: 0,
    weaponArc: null,    // { angle, dirX, dirY, life, maxLife, color, heavy }
  };
}

const STATE_PRIORITY = {
  idle: 0,
  run: 1,
  attack_1: 3,
  attack_2: 3,
  attack_3: 4,
  cast: 4,
  channel: 4,
  dash: 5,
  hurt: 5,
  stun: 6,
  victory: 7,
  death: 10,
};

export function triggerHeroAnim(anim, nextState, opts = {}) {
  if (!anim) return;
  const nextPri = STATE_PRIORITY[nextState] ?? 0;
  const curLocked = anim.duration > 0 && anim.time < anim.duration;
  if (curLocked && nextPri < anim.priority && !opts.force) return;

  anim.state = nextState;
  anim.time = 0;
  anim.duration = opts.duration ?? (
    nextState.startsWith('attack_') ? (nextState === 'attack_3' ? 0.32 : 0.24)
      : nextState === 'cast' ? 0.34
      : nextState === 'channel' ? 0.65
      : nextState === 'dash' ? 0.26
      : nextState === 'hurt' ? 0.2
      : nextState === 'death' ? 1.2
      : nextState === 'victory' ? 2.0
      : 0
  );
  anim.priority = nextPri;
  if (opts.color) anim.castColor = opts.color;
  if (nextState === 'hurt') anim.whiteFlash = 0.085;

  if (nextState.startsWith('attack_') && opts.dirX != null) {
    anim.weaponArc = {
      angle: Math.atan2(opts.dirY || 0, opts.dirX || 1),
      dirX: opts.dirX || 1,
      dirY: opts.dirY || 0,
      life: nextState === 'attack_3' ? 0.26 : 0.18,
      maxLife: nextState === 'attack_3' ? 0.26 : 0.18,
      color: opts.color || '#fde047',
      heavy: nextState === 'attack_3',
    };
  }
}

export function updateHeroAnimator(anim, dt, hero, roleId, particles) {
  if (!anim) return;
  const sig = getRoleAnimSig(roleId);
  anim.time += dt;
  if (anim.whiteFlash > 0) anim.whiteFlash = Math.max(0, anim.whiteFlash - dt);

  if (anim.weaponArc) {
    anim.weaponArc.life -= dt;
    if (anim.weaponArc.life <= 0) anim.weaponArc = null;
  }

  for (let i = anim.afterimages.length - 1; i >= 0; i--) {
    anim.afterimages[i].life -= dt;
    if (anim.afterimages[i].life <= 0) anim.afterimages.splice(i, 1);
  }

  // Hết thời lượng state tạm → quay về run / idle / stun
  if (anim.duration > 0 && anim.time >= anim.duration && anim.state !== 'death') {
    anim.state = hero.stunTimer > 0 ? 'stun' : (hero.moving ? 'run' : 'idle');
    anim.time = 0;
    anim.duration = 0;
    anim.priority = STATE_PRIORITY[anim.state] ?? 0;
  }

  // Đồng bộ tự động stun / dash / run / idle khi không bị state cao hơn khóa
  if (anim.state !== 'death' && anim.state !== 'victory') {
    if (hero.stunTimer > 0 && anim.state !== 'stun') {
      triggerHeroAnim(anim, 'stun', { duration: 0, force: true });
    } else if (hero.stunTimer <= 0 && anim.state === 'stun') {
      anim.state = hero.moving ? 'run' : 'idle';
      anim.priority = STATE_PRIORITY[anim.state];
    } else if (hero.dodgeTimer > 0 && anim.state !== 'dash') {
      triggerHeroAnim(anim, 'dash', { duration: hero.dodgeTimer, color: sig.color, force: true });
    } else if (anim.priority <= 1) {
      const want = hero.moving ? 'run' : 'idle';
      if (anim.state !== want) {
        anim.state = want;
        anim.time = 0;
        anim.priority = STATE_PRIORITY[want];
      }
    }
  }

  // Hạt bụi bước chân / phản lực Gundam / bóng mờ Sát Thủ khi chạy & lướt
  if (particles) {
    if (anim.state === 'run') {
      anim.stepAccum += dt * sig.speed;
      if (anim.stepAccum >= 0.24) {
        anim.stepAccum = 0;
        if (sig.style === 'thruster') {
          particles.burst(hero.x - hero.facingX * 8, hero.y - 4, {
            count: 3, color: '#38bdf8', color2: '#e0f2fe', speedMin: 24, speedMax: 52,
            angle: Math.atan2(-hero.facingY, -hero.facingX), spread: 0.55,
            sizeMin: 1.5, sizeMax: 3, lifeMin: 0.16, lifeMax: 0.28, additive: true, shape: 'spark',
          });
        } else {
          particles.burst(hero.x, hero.y + 1, {
            count: 2, color: sig.dustColor, speedMin: 8, speedMax: 24,
            angle: Math.atan2(-hero.facingY, -hero.facingX), spread: 1.1,
            sizeMin: 1.5, sizeMax: 3, lifeMin: 0.22, lifeMax: 0.36, gravity: -12, shape: 'circle',
          });
        }
      }
    }
    if (anim.state === 'dash' || (sig.style === 'flash' && anim.state.startsWith('attack_'))) {
      anim.afterimageAccum += dt;
      if (anim.afterimageAccum >= 0.036) {
        anim.afterimageAccum = 0;
        anim.afterimages.push({
          x: hero.x, y: hero.y, dirKey: hero.dirKey, color: sig.color, life: 0.22, maxLife: 0.22,
        });
      }
    }
    if (anim.state === 'cast' || anim.state === 'channel') {
      if (Math.random() < dt * 24) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 12 + Math.random() * 10;
        particles.spawn({
          x: hero.x + Math.cos(ang) * dist,
          y: hero.y - 6 + Math.sin(ang) * dist * 0.5,
          vx: -Math.cos(ang) * 18,
          vy: -26 - Math.random() * 20,
          size: 2.2,
          color: anim.castColor || sig.color,
          life: 0.32,
          additive: true,
          shape: 'spark',
        });
      }
    }
  }
}

/** Tính biến đổi hình học (scaleX, scaleY, rot, offsetX, offsetY, alpha) cho frame hiện tại */
export function computeHeroTransform(anim, hero, roleId, animTime) {
  const sig = getRoleAnimSig(roleId);
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let ox = 0;
  let oy = 0;
  let alpha = 1;

  const st = anim?.state || 'idle';
  const t = anim?.time || 0;
  const dur = Math.max(0.01, anim?.duration || 0.25);
  const p = Math.min(1, t / dur);

  if (st === 'idle') {
    const breath = Math.sin(animTime * (sig.style === 'bounce' ? 5.2 : 3.2));
    sy = 1 + breath * sig.breathAmp;
    sx = 1 - breath * (sig.breathAmp * 0.55);
    if (sig.style === 'float') oy = Math.sin(animTime * 3.4) * 2.4 - 2;
    else if (sig.style === 'bounce') oy = -Math.abs(Math.sin(animTime * 4.5)) * 2;
  } else if (st === 'run') {
    const bob = Math.abs(Math.sin(hero.walkPhase || 0));
    oy = -bob * (sig.style === 'heavy' ? 1.4 : 2.5);
    if (sig.style === 'float') oy -= 2.2;
    rot = (hero.facingX || 0) * sig.lean;
    sx = 1 + bob * 0.04;
    sy = 1 - bob * 0.04;
  } else if (st === 'attack_1' || st === 'attack_2' || st === 'attack_3') {
    const isHeavy = st === 'attack_3';
    // Pha 1 (0..0.28): Lùi lấy đà (windup) -> Pha 2 (0.28..0.65): Giật tới -> Pha 3: Hồi về
    if (p < 0.28) {
      const k = p / 0.28;
      ox = -hero.facingX * (isHeavy ? 4.5 : 2.5) * k;
      oy = -hero.facingY * (isHeavy ? 3 : 1.5) * k - (isHeavy ? 2 * k : 0);
      sx = 1 - 0.1 * k;
      sy = 1 + 0.12 * k;
      rot = -(hero.facingX >= 0 ? 1 : -1) * (isHeavy ? 0.22 : 0.12) * k;
    } else if (p < 0.68) {
      const k = Math.sin(((p - 0.28) / 0.4) * Math.PI);
      const reach = sig.lunge * (isHeavy ? 1.45 : 1.0);
      ox = hero.facingX * reach * k;
      oy = hero.facingY * reach * 0.65 * k;
      sx = 1 + (isHeavy ? 0.22 : 0.14) * k;
      sy = 1 - (isHeavy ? 0.16 : 0.1) * k;
      rot = (hero.facingX >= 0 ? 1 : -1) * (isHeavy ? 0.25 : 0.14) * k;
    } else {
      const k = 1 - (p - 0.68) / 0.32;
      sx = 1 + 0.04 * k;
      sy = 1 - 0.04 * k;
    }
  } else if (st === 'cast' || st === 'channel') {
    const lift = st === 'channel' ? 3.5 : Math.sin(p * Math.PI) * 4.5;
    oy = -lift;
    const pulse = Math.sin(animTime * 22) * 0.04;
    sx = 1 - 0.05 + pulse;
    sy = 1 + 0.08 - pulse;
    if (st === 'channel') ox = Math.sin(animTime * 48) * 1.1;
  } else if (st === 'dash') {
    rot = (hero.dodgeDirX >= 0 ? 1 : -1) * p * Math.PI * 0.48;
    sx = 1.18;
    sy = 0.82;
  } else if (st === 'hurt') {
    const k = 1 - p;
    ox = -hero.facingX * 4 * k;
    rot = -(hero.facingX >= 0 ? 1 : -1) * 0.2 * k;
    sx = 1 + 0.1 * k;
    sy = 1 - 0.1 * k;
  } else if (st === 'stun') {
    ox = Math.sin(animTime * 24) * 2;
    rot = Math.sin(animTime * 12) * 0.14;
  } else if (st === 'death') {
    rot = (hero.facingX >= 0 ? 1 : -1) * Math.min(1, p * 1.8) * (Math.PI * 0.5);
    oy = Math.min(1, p * 1.8) * 6;
    alpha = Math.max(0, 1 - Math.max(0, p - 0.35) / 0.65);
  } else if (st === 'victory') {
    oy = -Math.abs(Math.sin(animTime * 7.5)) * 7;
    sy = 1 + Math.abs(Math.sin(animTime * 7.5)) * 0.08;
  }

  return { sx, sy, rot, ox, oy, alpha };
}

/** Vẽ vòng niệm phép dưới chân, vệt vũ khí & sao choáng */
export function renderHeroAnimOverlays(ctx, anim, hero, roleId, animTime, layer = 'front') {
  if (!anim) return;
  const sig = getRoleAnimSig(roleId);

  if (layer === 'back') {
    // Vòng phép xoay dưới chân khi cast / channel
    if (anim.state === 'cast' || anim.state === 'channel') {
      const col = anim.castColor || sig.color;
      ctx.save();
      ctx.translate(Math.round(hero.x), Math.round(hero.y));
      ctx.scale(1, 0.52);
      ctx.rotate(animTime * 4.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    return;
  }

  // Front layer: vệt cung vũ khí (weapon arc) khi đánh thường
  if (anim.weaponArc) {
    const wa = anim.weaponArc;
    const frac = Math.max(0, wa.life / wa.maxLife);
    const r = wa.heavy ? 32 : 24;
    const span = wa.heavy ? 2.2 : 1.5;
    ctx.save();
    ctx.translate(Math.round(hero.x + wa.dirX * 8), Math.round(hero.y - 12 + wa.dirY * 6));
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = wa.color || sig.weaponArc;
    ctx.lineWidth = (wa.heavy ? 5.5 : 3.5) * frac;
    ctx.lineCap = 'round';
    ctx.globalAlpha = frac * 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, r, wa.angle - span * 0.5, wa.angle + span * 0.5);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = (wa.heavy ? 2.2 : 1.4) * frac;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, wa.angle - span * 0.42, wa.angle + span * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  // Sao xoay trên đầu khi bị choáng (stun)
  if (anim.state === 'stun') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = animTime * 5.2 + (i * Math.PI * 2) / 3;
      const sx = hero.x + Math.cos(a) * 12;
      const sy = hero.y - 38 + Math.sin(a) * 4;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

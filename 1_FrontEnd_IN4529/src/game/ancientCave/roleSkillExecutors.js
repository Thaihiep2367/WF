// ============================================================================
// roleSkillExecutors.js — Thực Thi Toàn Bộ 44 Chiêu Thức (11 Role × Q / W / E / R)
// Mỗi chiêu gọi đúng mobaVfx.spawn(skill.vfxKey) riêng biệt — 0 trùng hiệu ứng!
// ============================================================================
import { BattleProjectile } from './battlefieldMonsterBase.js';

function clampAimPoint(hero, cursorWorld, maxRange, aimOverride = null) {
  if (aimOverride && Number.isFinite(aimOverride.dirX) && Number.isFinite(aimOverride.dirY)) {
    const len = Math.hypot(aimOverride.dirX, aimOverride.dirY) || 1;
    const fx = aimOverride.dirX / len;
    const fy = aimOverride.dirY / len;
    return { x: hero.x + fx * Math.min(maxRange, 130), y: hero.y + fy * Math.min(maxRange, 130), dirX: fx, dirY: fy };
  }
  if (cursorWorld && cursorWorld.active) {
    const dx = cursorWorld.x - hero.x;
    const dy = cursorWorld.y - hero.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const clamped = Math.min(maxRange, d);
      return { x: hero.x + (dx / d) * clamped, y: hero.y + (dy / d) * clamped, dirX: dx / d, dirY: dy / d };
    }
  }
  const len = Math.hypot(hero.facingX, hero.facingY) || 1;
  const fx = hero.facingX / len;
  const fy = hero.facingY / len;
  return { x: hero.x + fx * Math.min(maxRange, 125), y: hero.y + fy * Math.min(maxRange, 125), dirX: fx, dirY: fy };
}

function dashHero(hero, dirX, dirY, dist, isBlocked2D) {
  const steps = Math.max(6, Math.ceil(dist / 10));
  const stepLen = dist / steps;
  let cx = hero.x;
  let cy = hero.y;
  for (let s = 0; s < steps; s++) {
    const nx = cx + dirX * stepLen;
    const ny = cy + dirY * stepLen;
    if (!isBlocked2D(nx, cy, 9)) cx = nx;
    if (!isBlocked2D(cx, ny, 9)) cy = ny;
  }
  hero.x = cx;
  hero.y = cy;
  return { x: cx, y: cy };
}

function detonateTrapperTrap(trap, api, reasonLabel = '🪤 BẪY NỔ!') {
  const { mobaVfx, spawnFloatingText, hitAreaDual, playSound } = api;
  mobaVfx?.spawn('trapper_q', { x: trap.x, y: trap.y, radius: 56 });
  spawnFloatingText(trap.x, trap.y - 24, reasonLabel, '#22c55e', true);
  playSound?.('hit');
  hitAreaDual({
    x: trap.x,
    y: trap.y,
    radius: trap.triggered ? 62 : 56,
    pveDmg: trap.triggered ? trap.pveDmg : 5,
    pvpDmg: trap.triggered ? trap.pvpDmg : 120,
    knock: 110,
    cc: trap.triggered ? { root: 1.5, pvpRoot: 1.0 } : { slow: 1.5 },
    fxId: 'nature/spore-burst',
    color: '#22c55e',
  });
}

// ==================== THỰC THI 44 CHIÊU THỨC THEO SLOT (Q / W / E / R) ====================
export function executeRoleSkill(kit, slotKey, api, aimOverride = null) {
  const {
    hero,
    cursorWorld,
    monsters,
    remotePlayers,
    projectiles,
    skillZones,
    pendingEffects,
    mobaVfx,
    isBlocked2D,
    isEnemyRemote,
    spawnFloatingText,
    playSound,
    addHeroShield,
    healHeroAmount,
    cleanseHeroDebuffs,
    applyHasteBuff,
    hitAreaDual,
    getCombatCtx,
  } = api;

  const sk = kit.skills?.[slotKey];
  if (!sk) return;
  const aim = clampAimPoint(hero, cursorWorld, 185, aimOverride);
  hero.facingX = aim.dirX;
  hero.facingY = aim.dirY;

  const spawnBoomerang = (color, core, vfxKey, armorPierce = false, ccTag = '') => {
    let returning = false;
    projectiles.push(
      new BattleProjectile({
        owner: 'player', isArrow: false, pierce: 99,
        x: hero.x + aim.dirX * 14, y: hero.y - 8 + aim.dirY * 12,
        vx: aim.dirX * 320, vy: aim.dirY * 320,
        radius: 9, damage: sk.pveDmg, pvpDamage: sk.pvpDmg, ccOnHit: ccTag, maxDist: 999,
        color, core,
        onCustomUpdate: (pr) => {
          if (Math.random() < 0.35) mobaVfx?.spawn(vfxKey, { x: pr.x, y: pr.y, duration: 0.22 });
          if (!returning && pr.traveled >= 170) {
            returning = true;
            pr.hitIds.clear();
            pr._pvpHitSet?.clear?.();
          }
          if (returning) {
            const dx = hero.x - pr.x;
            const dy = (hero.y - 8) - pr.y;
            const d = Math.hypot(dx, dy);
            if (d <= 18 || pr.traveled >= 420) { pr.removed = true; return; }
            pr.vx = (dx / d) * 350;
            pr.vy = (dy / d) * 350;
          }
        },
        onHitMonster: (m) => {
          const wCtx = armorPierce ? { ...getCombatCtx(), armorPierce: true } : getCombatCtx();
          const r = m.takeDamage(sk.pveDmg, aim.dirX * 160, aim.dirY * 160, true, wCtx);
          if (r.hit) spawnFloatingText(m.x, m.y - 24, `-${r.dmg}!`, color, true);
        },
      })
    );
  };

  switch (sk.id) {
    // ==================== 1. NÔNG DÂN ====================
    case 'farmer_q':
      playSound?.('arrow');
      mobaVfx?.spawn('farmer_q', { x: hero.x, y: hero.y - 8 });
      spawnBoomerang('#facc15', '#fef9c3', 'farmer_q', false, '');
      break;
    case 'farmer_w': {
      const tx = hero.x + aim.dirX * 48;
      const ty = hero.y + aim.dirY * 44;
      playSound?.('roar');
      mobaVfx?.spawn('farmer_w', { x: tx, y: ty, dirX: aim.dirX, dirY: aim.dirY, radius: 70 });
      hitAreaDual({ x: tx, y: ty, radius: 70, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 180, cc: { slow: 2.2 }, color: '#facc15' });
      break;
    }
    case 'farmer_e': {
      const sx = hero.x + aim.dirX * 42;
      const sy = hero.y + aim.dirY * 38;
      playSound?.('plant');
      mobaVfx?.spawn('farmer_e', { x: sx, y: sy });
      healHeroAmount(2);
      skillZones.push({ kind: 'scarecrow', x: sx, y: sy, radius: 52, life: 4.0, maxLife: 4.0, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, color: '#eab308' });
      break;
    }
    case 'farmer_r': {
      healHeroAmount(4);
      mobaVfx?.spawn('farmer_r', { x: hero.x, y: hero.y, radius: 135, duration: 0.9 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 130, pveDmg: 6, pvpDmg: 145, knock: 180, color: '#facc15' });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const sx = hero.x + Math.cos(a) * 68;
        const sy = hero.y + Math.sin(a) * 54;
        pendingEffects.push({
          timer: 0.25 + k * 0.04,
          run: () => {
            mobaVfx?.spawn('farmer_e', { x: sx, y: sy, radius: 56 });
            hitAreaDual({ x: sx, y: sy, radius: 56, pveDmg: 5, pvpDmg: 110, knock: 110, cc: { slow: 1.5 }, color: '#facc15' });
          },
        });
      }
      break;
    }

    // ==================== 2. XẠ THỦ ====================
    case 'ranger_q': {
      playSound?.('arrow');
      const ex = hero.x + aim.dirX * 250;
      const ey = hero.y - 8 + aim.dirY * 250;
      mobaVfx?.spawn('ranger_q', { x: hero.x, y: hero.y - 8, tx: ex, ty: ey });
      projectiles.push(new BattleProjectile({
        owner: 'player', isArrow: true, pierce: 4,
        x: hero.x + aim.dirX * 12, y: hero.y - 8 + aim.dirY * 10,
        vx: aim.dirX * 450, vy: aim.dirY * 450, radius: 5,
        damage: sk.pveDmg, pvpDamage: sk.pvpDmg, maxDist: 270, color: '#4ade80', core: '#dcfce7',
        onHitMonster: (m) => {
          const r = m.takeDamage(sk.pveDmg, aim.dirX * 120, aim.dirY * 120, true, getCombatCtx());
          if (r.hit) spawnFloatingText(m.x, m.y - 24, `-${r.dmg}!`, '#4ade80', true);
        },
      }));
      break;
    }
    case 'ranger_w': {
      playSound?.('arrow');
      let boom = false;
      const fireBoom = (bx, by) => {
        if (boom) return;
        boom = true;
        mobaVfx?.spawn('ranger_w', { x: bx, y: by, radius: 70 });
        hitAreaDual({ x: bx, y: by, radius: 70, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 150, cc: { burn: 2.5 }, color: '#f97316' });
      };
      projectiles.push(new BattleProjectile({
        owner: 'player', isArrow: true, pierce: 0,
        x: hero.x + aim.dirX * 12, y: hero.y - 8 + aim.dirY * 10,
        vx: aim.dirX * 390, vy: aim.dirY * 390, radius: 6,
        damage: sk.pveDmg, pvpDamage: sk.pvpDmg, ccOnHit: 'burn:2.5', maxDist: 235, color: '#f97316', core: '#fef08a',
        onHitMonster: (_m, hx, hy) => fireBoom(hx, hy),
        onExpire: (hx, hy) => fireBoom(hx, hy),
      }));
      break;
    }
    case 'ranger_e': {
      playSound?.('dodge');
      mobaVfx?.spawn('ranger_e', { x: hero.x, y: hero.y, dirX: aim.dirX, dirY: aim.dirY });
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.28);
      dashHero(hero, -aim.dirX, -aim.dirY, 75, isBlocked2D);
      const baseAng = Math.atan2(aim.dirY, aim.dirX);
      [-0.24, 0, 0.24].forEach((off) => {
        const a = baseAng + off;
        projectiles.push(new BattleProjectile({
          owner: 'player', isArrow: true, pierce: 0,
          x: hero.x, y: hero.y - 8, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
          radius: 4, damage: sk.pveDmg, pvpDamage: sk.pvpDmg, ccOnHit: 'slow:1.8', maxDist: 210, color: '#4ade80', core: '#fef9c3',
          onHitMonster: (m) => { m.applySlow(1.8); m.takeDamage(sk.pveDmg, Math.cos(a) * 80, Math.sin(a) * 80, false, getCombatCtx()); },
        }));
      });
      break;
    }
    case 'ranger_r': {
      const tx = aim.x;
      const ty = aim.y;
      [0, 0.26, 0.52].forEach((delay, idx) => {
        pendingEffects.push({
          timer: delay,
          run: () => {
            mobaVfx?.spawn('ranger_r', { x: tx, y: ty, radius: 98, duration: 0.45 });
            hitAreaDual({ x: tx, y: ty, radius: 98, pveDmg: 4, pvpDmg: 90, knock: 65, cc: idx === 2 ? { slow: 1.8 } : null, color: '#4ade80' });
          },
        });
      });
      break;
    }

    // ==================== 3. SÁT THỦ ====================
    case 'assassin_q': {
      playSound?.('arrow');
      projectiles.push(new BattleProjectile({
        owner: 'player', isArrow: false, pierce: 1,
        x: hero.x + aim.dirX * 12, y: hero.y - 8 + aim.dirY * 10,
        vx: aim.dirX * 420, vy: aim.dirY * 420, radius: 5,
        damage: sk.pveDmg, pvpDamage: sk.pvpDmg, ccOnHit: 'slow:1.6', maxDist: 230, color: '#f43f5e', core: '#ffe4e6',
        onCustomUpdate: (pr) => { if (Math.random() < 0.4) mobaVfx?.spawn('assassin_q', { x: pr.x, y: pr.y, duration: 0.18 }); },
        onHitMonster: (m) => { m.applySlow(1.6); const r = m.takeDamage(sk.pveDmg, 0, 0, true, getCombatCtx()); if (r.hit) spawnFloatingText(m.x, m.y - 24, `-${r.dmg}!`, '#f43f5e', true); },
      }));
      break;
    }
    case 'assassin_w': {
      const sx = hero.x;
      const sy = hero.y;
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.36);
      const dst = dashHero(hero, aim.dirX, aim.dirY, 125, isBlocked2D);
      playSound?.('dodge');
      mobaVfx?.spawn('assassin_w', { x: sx, y: sy - 8, tx: dst.x, ty: dst.y - 8 });
      hitAreaDual({ x: (sx + dst.x) * 0.5, y: (sy + dst.y) * 0.5, radius: 68, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 110, color: '#f43f5e' });
      break;
    }
    case 'assassin_e': {
      playSound?.('dodge');
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.45);
      applyHasteBuff?.(3.2);
      mobaVfx?.spawn('assassin_e', { x: hero.x, y: hero.y, radius: 65 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 68, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 90, cc: { slow: 1.5 }, color: '#a855f7' });
      break;
    }
    case 'assassin_r': {
      addHeroShield(2, 6, 6);
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.78);
      for (let step = 0; step < 4; step++) {
        pendingEffects.push({
          timer: step * 0.14,
          run: () => {
            let target = null;
            let bestD = 220;
            monsters.forEach((m) => { if (m.isAlive()) { const d = Math.hypot(m.x - hero.x, m.y - hero.y); if (d < bestD) { bestD = d; target = m; } } });
            remotePlayers.forEach((rp) => { if (isEnemyRemote(rp)) { const d = Math.hypot(rp.x - hero.x, rp.y - hero.y); if (d < bestD) { bestD = d; target = rp; } } });
            if (target) {
              const offX = step % 2 === 0 ? 18 : -18;
              if (!isBlocked2D(target.x + offX, target.y, 9)) { hero.x = target.x + offX; hero.y = target.y; }
            }
            mobaVfx?.spawn('assassin_r', { x: hero.x, y: hero.y - 6, radius: 64, duration: 0.36 });
            hitAreaDual({ x: hero.x, y: hero.y, radius: 74, pveDmg: 4, pvpDmg: 75, knock: 85, color: '#f43f5e' });
          },
        });
      }
      break;
    }

    // ==================== 4. HỘ VỆ ====================
    case 'paladin_q': {
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.32);
      addHeroShield(1, 7, 5);
      const dst = dashHero(hero, aim.dirX, aim.dirY, 95, isBlocked2D);
      playSound?.('shieldBlock');
      mobaVfx?.spawn('paladin_q', { x: dst.x, y: dst.y - 6, dirX: aim.dirX, dirY: aim.dirY });
      hitAreaDual({ x: dst.x + aim.dirX * 18, y: dst.y + aim.dirY * 16, radius: 62, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 250, cc: { stun: 1.1, pvpStun: 1.0 }, color: '#fde047' });
      break;
    }
    case 'paladin_w': {
      playSound?.('shieldBlock');
      const sh = addHeroShield(3, 8, 7);
      mobaVfx?.spawn('paladin_w', { x: hero.x, y: hero.y });
      spawnFloatingText(hero.x, hero.y - 36, `🛡️ +${sh} THÁNH GIÁP!`, '#fde047', true);
      hitAreaDual({ x: hero.x, y: hero.y, radius: 78, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 220, color: '#fde047' });
      break;
    }
    case 'paladin_e': {
      const tx = hero.x + aim.dirX * 56;
      const ty = hero.y + aim.dirY * 50;
      playSound?.('roar');
      mobaVfx?.spawn('paladin_e', { x: tx, y: ty, radius: 76 });
      hitAreaDual({ x: tx, y: ty, radius: 76, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 210, cc: { slow: 2.0 }, color: '#fbbf24' });
      break;
    }
    case 'paladin_r': {
      addHeroShield(5, 9, 8);
      mobaVfx?.spawn('paladin_r', { x: hero.x, y: hero.y, radius: 110, duration: 0.8 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 135, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 260, cc: { stun: 0.9, pvpStun: 0.8 }, color: '#fde047' });
      skillZones.push({ kind: 'fortress_dome', x: hero.x, y: hero.y, radius: 96, life: 4.5, maxLife: 4.5, color: '#fde047' });
      break;
    }

    // ==================== 5. PHÁP SƯ ====================
    case 'mage_q': {
      playSound?.('artifact');
      let hit = false;
      const burst = (bx, by) => {
        if (hit) return;
        hit = true;
        mobaVfx?.spawn('mage_q', { x: bx, y: by, radius: 66 });
        hitAreaDual({ x: bx, y: by, radius: 66, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 130, cc: { burn: 2.5 }, color: '#fb923c' });
      };
      projectiles.push(new BattleProjectile({
        owner: 'player', isArrow: false, pierce: 0,
        x: hero.x + aim.dirX * 12, y: hero.y - 8 + aim.dirY * 10,
        vx: aim.dirX * 330, vy: aim.dirY * 330, radius: 7,
        damage: sk.pveDmg, pvpDamage: sk.pvpDmg, ccOnHit: 'burn:2.5', maxDist: 240, color: '#f97316', core: '#fef08a',
        onHitMonster: (_m, hx, hy) => burst(hx, hy),
        onExpire: (hx, hy) => burst(hx, hy),
      }));
      break;
    }
    case 'mage_w': {
      const cx = hero.x + aim.dirX * 76;
      const cy = hero.y + aim.dirY * 68;
      const px = -aim.dirY;
      const py = aim.dirX;
      playSound?.('frost');
      [-34, 0, 34].forEach((off) => {
        const ix = cx + px * off;
        const iy = cy + py * off;
        mobaVfx?.spawn('mage_w', { x: ix, y: iy, duration: 0.85 });
        hitAreaDual({ x: ix, y: iy, radius: 36, pveDmg: sk.pveDmg, pvpDmg: Math.round(sk.pvpDmg / 2), knock: 80, cc: { slow: 2.5 }, color: '#7dd3fc' });
        skillZones.push({ kind: 'ice_pillar', x: ix, y: iy, radius: 26, life: 3.2, maxLife: 3.2, tickSec: 0.9, tickCd: 0.4, pveDmg: 2, pvpDmg: 40, color: '#7dd3fc' });
      });
      break;
    }
    case 'mage_e': {
      playSound?.('artifact');
      const targets = [];
      monsters.forEach((m) => { if (m.isAlive() && Math.hypot(m.x - hero.x, m.y - hero.y) <= 215) targets.push({ isMon: true, obj: m, x: m.x, y: m.y }); });
      remotePlayers.forEach((rp) => { if (isEnemyRemote(rp) && Math.hypot(rp.x - hero.x, rp.y - hero.y) <= 215) targets.push({ isMon: false, obj: rp, x: rp.x, y: rp.y }); });
      targets.sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
      let prevX = hero.x;
      let prevY = hero.y - 10;
      const picked = targets.slice(0, 3);
      if (picked.length === 0) {
        mobaVfx?.spawn('mage_e', { x: prevX, y: prevY, tx: aim.x, ty: aim.y });
      } else {
        picked.forEach((t) => {
          mobaVfx?.spawn('mage_e', { x: prevX, y: prevY, tx: t.x, ty: t.y - 8 });
          hitAreaDual({ x: t.x, y: t.y, radius: 34, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 70, color: '#c084fc' });
          prevX = t.x;
          prevY = t.y - 8;
        });
      }
      break;
    }
    case 'mage_r': {
      const tx = aim.x;
      const ty = aim.y;
      mobaVfx?.spawn('mage_r', { x: tx, y: ty, radius: 118, duration: 0.95 });
      pendingEffects.push({
        timer: 0.3,
        run: () => {
          hitAreaDual({ x: tx, y: ty, radius: 118, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 190, cc: { slow: 3.0, burn: 2.5 }, color: '#c084fc' });
        },
      });
      break;
    }

    // ==================== 6. THỢ SĂN BẪY ====================
    case 'trapper_q': {
      const existing = skillZones.filter((z) => z.kind === 'bear_trap' && !z.removed);
      if (existing.length >= 3) {
        const oldest = existing[0];
        oldest.removed = true;
        detonateTrapperTrap(oldest, api, '💥 BẪY CŨ PHÁT NỔ!');
      }
      const tx = hero.x + aim.dirX * 30;
      const ty = hero.y + aim.dirY * 26;
      playSound?.('plant');
      mobaVfx?.spawn('trapper_q', { x: tx, y: ty, duration: 0.35 });
      skillZones.push({ kind: 'bear_trap', x: tx, y: ty, radius: 26, life: 12.0, maxLife: 12.0, armDelay: 0.22, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, color: '#22c55e' });
      break;
    }
    case 'trapper_w': {
      playSound?.('arrow');
      mobaVfx?.spawn('trapper_w', { x: hero.x, y: hero.y, dirX: aim.dirX, dirY: aim.dirY });
      const baseAng = Math.atan2(aim.dirY, aim.dirX);
      [-0.4, -0.2, 0, 0.2, 0.4].forEach((off) => {
        const a = baseAng + off;
        const cx = hero.x + Math.cos(a) * 65;
        const cy = hero.y + Math.sin(a) * 58;
        skillZones.push({ kind: 'caltrop', x: cx, y: cy, radius: 22, life: 5.0, maxLife: 5.0, tickSec: 1.0, tickCd: 0.1, pveDmg: 3, pvpDmg: 55, color: '#94a3b8' });
      });
      break;
    }
    case 'trapper_e': {
      const sx = hero.x;
      const sy = hero.y;
      playSound?.('dodge');
      const dst = dashHero(hero, aim.dirX, aim.dirY, 130, isBlocked2D);
      mobaVfx?.spawn('trapper_e', { x: sx, y: sy - 8, tx: dst.x, ty: dst.y - 8 });
      hitAreaDual({ x: dst.x, y: dst.y, radius: 58, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 130, cc: { slow: 1.8 }, color: '#22c55e' });
      break;
    }
    case 'trapper_r': {
      const tx = aim.x;
      const ty = aim.y;
      mobaVfx?.spawn('trapper_r', { x: tx, y: ty, radius: 135, duration: 0.9 });
      hitAreaDual({ x: tx, y: ty, radius: 135, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 90, cc: { root: 1.8, pvpRoot: 1.0 }, color: '#22c55e' });
      break;
    }

    // ==================== 7. GIẢ KIM SƯ ====================
    case 'alchemist_q': {
      const tx = aim.x;
      const ty = aim.y;
      playSound?.('plant');
      mobaVfx?.spawn('alchemist_q', { x: tx, y: ty, radius: 62 });
      hitAreaDual({ x: tx, y: ty, radius: 62, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 90, cc: { corrode: 3.5 }, color: '#84cc16' });
      break;
    }
    case 'alchemist_w': {
      const tx = aim.x;
      const ty = aim.y;
      playSound?.('plant');
      mobaVfx?.spawn('alchemist_w', { x: tx, y: ty, radius: 64, duration: 0.7 });
      skillZones.push({ kind: 'poison_cloud', x: tx, y: ty, radius: 60, life: 4.0, maxLife: 4.0, tickSec: 0.85, tickCd: 0.08, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, color: '#84cc16' });
      break;
    }
    case 'alchemist_e': {
      playSound?.('harvest');
      const healed = healHeroAmount(3);
      applyHasteBuff?.(4.0);
      mobaVfx?.spawn('alchemist_e', { x: hero.x, y: hero.y });
      spawnFloatingText(hero.x, hero.y - 36, `🧪 BIẾN DỊ +${healed} HP!`, '#a3e635', true);
      break;
    }
    case 'alchemist_r': {
      mobaVfx?.spawn('alchemist_r', { x: hero.x, y: hero.y, radius: 155, duration: 0.85 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 155, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 140, cc: { corrode: 4.0, slow: 2.0 }, color: '#84cc16' });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        skillZones.push({ kind: 'poison_cloud', x: hero.x + Math.cos(a) * 62, y: hero.y + Math.sin(a) * 48, radius: 44, life: 4.0, maxLife: 4.0, tickSec: 0.9, tickCd: 0.25, pveDmg: 2, pvpDmg: 45, color: '#84cc16' });
      }
      break;
    }

    // ==================== 8. MỤC SƯ ====================
    case 'cleric_q': {
      const tx = aim.x;
      const ty = aim.y;
      playSound?.('artifact');
      mobaVfx?.spawn('cleric_q', { x: tx, y: ty, radius: 62 });
      hitAreaDual({ x: tx, y: ty, radius: 62, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 120, color: '#fef08a' });
      break;
    }
    case 'cleric_w': {
      playSound?.('harvest');
      const healed = healHeroAmount(4);
      cleanseHeroDebuffs?.();
      mobaVfx?.spawn('cleric_w', { x: hero.x, y: hero.y });
      spawnFloatingText(hero.x, hero.y - 38, `🕊️ +${healed} HP & TỊNH HÓA!`, '#fef08a', true);
      hitAreaDual({ x: hero.x, y: hero.y, radius: 75, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 160, color: '#fde047' });
      break;
    }
    case 'cleric_e': {
      const tx = aim.x;
      const ty = aim.y;
      playSound?.('artifact');
      mobaVfx?.spawn('cleric_e', { x: tx, y: ty, radius: 68 });
      hitAreaDual({ x: tx, y: ty, radius: 68, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 40, cc: { root: 1.4, pvpRoot: 1.0 }, color: '#facc15' });
      break;
    }
    case 'cleric_r': {
      healHeroAmount(4);
      cleanseHeroDebuffs?.();
      mobaVfx?.spawn('cleric_r', { x: hero.x, y: hero.y, radius: 115, duration: 0.9 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 125, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 180, color: '#fef08a' });
      skillZones.push({ kind: 'sanctuary', x: hero.x, y: hero.y, radius: 112, life: 4.5, maxLife: 4.5, tickSec: 1.0, tickCd: 0.35, pveDmg: 3, pvpDmg: 60, healRaw: 2, color: '#fef08a' });
      break;
    }

    // ==================== 9. THỢ RÈN ====================
    case 'blacksmith_q':
      playSound?.('roar');
      spawnBoomerang('#fb923c', '#fef08a', 'blacksmith_q', true, 'sbreak:1');
      break;
    case 'blacksmith_w': {
      const tx = hero.x + aim.dirX * 52;
      const ty = hero.y + aim.dirY * 46;
      playSound?.('roar');
      mobaVfx?.spawn('blacksmith_w', { x: hero.x, y: hero.y, dirX: aim.dirX, dirY: aim.dirY, radius: 95 });
      hitAreaDual({ x: tx, y: ty, radius: 74, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 200, cc: { burn: 2.5, shieldBreak: true }, armorPierce: true, color: '#fb923c' });
      break;
    }
    case 'blacksmith_e': {
      playSound?.('shieldBlock');
      const sh = addHeroShield(3, 8, 6);
      mobaVfx?.spawn('blacksmith_e', { x: hero.x, y: hero.y });
      spawnFloatingText(hero.x, hero.y - 36, `⚒️ GIÁP SẮT +${sh}🛡️!`, '#fb923c', true);
      hitAreaDual({ x: hero.x, y: hero.y, radius: 78, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 150, cc: { burn: 2.0 }, color: '#ef4444' });
      break;
    }
    case 'blacksmith_r': {
      mobaVfx?.spawn('blacksmith_r', { x: hero.x, y: hero.y, radius: 155, duration: 0.9 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 155, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 270, cc: { stun: 1.1, pvpStun: 1.0, burn: 3.0, shieldBreak: true }, armorPierce: true, color: '#fb923c' });
      break;
    }

    // ==================== 10. NHẠC CÔNG ====================
    case 'bard_q': {
      playSound?.('harvest');
      mobaVfx?.spawn('bard_q', { x: hero.x, y: hero.y - 8, tx: aim.x, ty: aim.y });
      const baseAng = Math.atan2(aim.dirY, aim.dirX);
      [-0.18, 0, 0.18].forEach((off) => {
        const a = baseAng + off;
        projectiles.push(new BattleProjectile({
          owner: 'player', isArrow: false, pierce: 2,
          x: hero.x, y: hero.y - 8, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330,
          radius: 6, damage: sk.pveDmg, pvpDamage: Math.round(sk.pvpDmg * 0.55), maxDist: 235, color: '#f472b6', core: '#fbcfe8',
          onHitMonster: (m) => { const r = m.takeDamage(sk.pveDmg, Math.cos(a) * 80, Math.sin(a) * 80, false, getCombatCtx()); if (r.hit) spawnFloatingText(m.x, m.y - 22, `♪ -${r.dmg}`, '#f472b6'); },
        }));
      });
      break;
    }
    case 'bard_w': {
      playSound?.('harvest');
      applyHasteBuff?.(4.5);
      const healed = healHeroAmount(2);
      mobaVfx?.spawn('bard_w', { x: hero.x, y: hero.y });
      spawnFloatingText(hero.x, hero.y - 36, `🎵 TĂNG TỐC +${healed} HP!`, '#f472b6', true);
      break;
    }
    case 'bard_e': {
      playSound?.('artifact');
      mobaVfx?.spawn('bard_e', { x: hero.x, y: hero.y, radius: 105 });
      hitAreaDual({ x: hero.x, y: hero.y, radius: 105, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 240, cc: { slow: 1.8 }, color: '#e879f9' });
      break;
    }
    case 'bard_r': {
      healHeroAmount(3);
      applyHasteBuff?.(5.0);
      [0, 0.25, 0.5].forEach((delay, idx) => {
        pendingEffects.push({
          timer: delay,
          run: () => {
            mobaVfx?.spawn('bard_r', { x: hero.x, y: hero.y, radius: 115 + idx * 25, duration: 0.45 });
            hitAreaDual({ x: hero.x, y: hero.y, radius: 120 + idx * 25, pveDmg: idx === 2 ? 4 : 3, pvpDmg: 80, knock: 140, cc: { slow: 1.4 }, color: '#f472b6' });
          },
        });
      });
      break;
    }

    // ==================== 11. CƠ GIÁP GUNDAM ====================
    case 'gundam_q': {
      playSound?.('arrow');
      const ex = hero.x + aim.dirX * 265;
      const ey = hero.y - 8 + aim.dirY * 265;
      mobaVfx?.spawn('gundam_q', { x: hero.x, y: hero.y - 8, tx: ex, ty: ey });
      projectiles.push(new BattleProjectile({
        owner: 'player', isArrow: false, pierce: 5,
        x: hero.x + aim.dirX * 14, y: hero.y - 8 + aim.dirY * 12,
        vx: aim.dirX * 520, vy: aim.dirY * 520, radius: 7,
        damage: sk.pveDmg, pvpDamage: sk.pvpDmg, maxDist: 280, color: '#38bdf8', core: '#ffffff',
        onHitMonster: (m) => { const r = m.takeDamage(sk.pveDmg, aim.dirX * 130, aim.dirY * 130, true, getCombatCtx()); if (r.hit) spawnFloatingText(m.x, m.y - 24, `BEAM -${r.dmg}!`, '#38bdf8', true); },
      }));
      break;
    }
    case 'gundam_w': {
      playSound?.('arrow');
      mobaVfx?.spawn('gundam_w', { x: aim.x, y: aim.y });
      [-0.38, 0, 0.38].forEach((angOff, idx) => {
        pendingEffects.push({
          timer: idx * 0.08,
          run: () => {
            const baseAng = Math.atan2(aim.dirY, aim.dirX) + angOff;
            const spd = 290;
            projectiles.push(new BattleProjectile({
              owner: 'player', isArrow: true, pierce: 0,
              x: hero.x + Math.cos(baseAng) * 12, y: hero.y - 10 + Math.sin(baseAng) * 10,
              vx: Math.cos(baseAng) * spd, vy: Math.sin(baseAng) * spd,
              radius: 5, damage: sk.pveDmg, pvpDamage: sk.pvpDmg, maxDist: 295, color: '#38bdf8', core: '#fef08a',
              onCustomUpdate: (pr, dt) => {
                let best = null;
                let bestD = 230;
                for (let i = 0; i < monsters.length; i++) {
                  const m = monsters[i];
                  if (m.isAlive()) { const d = Math.hypot(m.x - pr.x, m.y - 8 - pr.y); if (d < bestD) { bestD = d; best = { x: m.x, y: m.y - 8 }; } }
                }
                remotePlayers.forEach((rp) => { if (isEnemyRemote(rp)) { const d = Math.hypot(rp.x - pr.x, rp.y - 10 - pr.y); if (d < bestD) { bestD = d; best = { x: rp.x, y: rp.y - 10 }; } } });
                if (best && bestD > 4) {
                  const curSpd = Math.hypot(pr.vx, pr.vy) || spd;
                  const steer = Math.min(1, dt * 7.5);
                  const nx = (pr.vx / curSpd) * (1 - steer) + ((best.x - pr.x) / bestD) * steer;
                  const ny = (pr.vy / curSpd) * (1 - steer) + ((best.y - pr.y) / bestD) * steer;
                  const nLen = Math.hypot(nx, ny) || 1;
                  pr.vx = (nx / nLen) * curSpd;
                  pr.vy = (ny / nLen) * curSpd;
                }
              },
              onHitMonster: (m) => { const r = m.takeDamage(sk.pveDmg, 0, 0, true, getCombatCtx()); if (r.hit) spawnFloatingText(m.x, m.y - 24, `🚀 -${r.dmg}`, '#38bdf8', true); },
            }));
          },
        });
      });
      break;
    }
    case 'gundam_e': {
      const sx = hero.x;
      const sy = hero.y;
      playSound?.('dodge');
      addHeroShield(1, 7, 5);
      const dst = dashHero(hero, aim.dirX, aim.dirY, 115, isBlocked2D);
      mobaVfx?.spawn('gundam_e', { x: sx, y: sy - 8, tx: dst.x, ty: dst.y - 8 });
      hitAreaDual({ x: dst.x, y: dst.y, radius: 74, pveDmg: sk.pveDmg, pvpDmg: sk.pvpDmg, knock: 170, color: '#38bdf8' });
      break;
    }
    case 'gundam_r': {
      addHeroShield(3, 8, 7);
      mobaVfx?.spawn('gundam_r', { x: hero.x, y: hero.y - 8, radius: 175, duration: 0.9 });
      const pvpHitOnce = new Set();
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const pr = new BattleProjectile({
          owner: 'player', isArrow: false, pierce: 3,
          x: hero.x + dx * 12, y: hero.y - 8 + dy * 12,
          vx: dx * 410, vy: dy * 410, radius: 7,
          damage: sk.pveDmg, pvpDamage: sk.pvpDmg, maxDist: 280, color: '#0284c7', core: '#e0f2fe',
          onHitMonster: (m) => { const r = m.takeDamage(sk.pveDmg, dx * 160, dy * 160, true, getCombatCtx()); if (r.hit) spawnFloatingText(m.x, m.y - 24, `LASER -${r.dmg}!`, '#38bdf8', true); },
        });
        pr._sharedPvpHitSet = pvpHitOnce;
        projectiles.push(pr);
      }
      break;
    }

    default:
      break;
  }
}

// ==================== VÙNG KỸ NĂNG (BÙ NHÌN / BẪY / CHÔNG / TƯỜNG BĂNG / ĐỘC / PHÁO ĐÀI / THÁNH ĐỊA) ====================
export function updateSkillZones(skillZones, dt, api) {
  const { hero, monsters, remotePlayers, projectiles, isEnemyRemote, healHeroAmount, spawnFloatingText, hitAreaDual, mobaVfx, vfxLayer } = api;

  for (let i = skillZones.length - 1; i >= 0; i--) {
    const z = skillZones[i];
    if (z.removed) { skillZones.splice(i, 1); continue; }
    z.life -= dt;
    if (z.life <= 0) {
      if (z.kind === 'bear_trap') detonateTrapperTrap(z, api, '💥 BẪY HẾT HẠN NỔ!');
      if (z.kind === 'scarecrow') {
        mobaVfx?.spawn('farmer_e', { x: z.x, y: z.y });
        hitAreaDual({ x: z.x, y: z.y, radius: 72, pveDmg: z.pveDmg, pvpDmg: z.pvpDmg, knock: 160, color: '#facc15' });
      }
      skillZones.splice(i, 1);
      continue;
    }

    if (z.kind === 'bear_trap') {
      if (z.armDelay > 0) { z.armDelay -= dt; continue; }
      let trig = false;
      for (let j = 0; j < monsters.length; j++) {
        if (monsters[j].isAlive() && Math.hypot(monsters[j].x - z.x, monsters[j].y - z.y) <= z.radius + monsters[j].radius) { trig = true; break; }
      }
      if (!trig) {
        remotePlayers.forEach((rp) => { if (!trig && isEnemyRemote(rp) && Math.hypot(rp.x - z.x, rp.y - z.y) <= z.radius + 10) trig = true; });
      }
      if (trig) {
        z.triggered = true;
        z.removed = true;
        detonateTrapperTrap(z, api, '🪤 SẬP BẪY TRÓI!');
        skillZones.splice(i, 1);
      }
    } else if (z.kind === 'poison_cloud' || z.kind === 'ice_pillar' || z.kind === 'caltrop') {
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = z.tickSec;
        hitAreaDual({
          x: z.x, y: z.y, radius: z.radius, pveDmg: z.pveDmg, pvpDmg: z.pvpDmg, knock: 15,
          cc: z.kind === 'poison_cloud' ? { corrode: 3.0, slow: 1.2 } : { slow: 1.8 },
          color: z.color, quiet: true,
        });
      }
    } else if (z.kind === 'fortress_dome') {
      for (let pIdx = projectiles.length - 1; pIdx >= 0; pIdx--) {
        const pr = projectiles[pIdx];
        if (!pr.removed && pr.owner !== 'player' && Math.hypot(pr.x - z.x, pr.y - z.y) <= z.radius) {
          pr.removed = true;
          vfxLayer?.spawn('impacts/shield-block', { x: Math.round(pr.x), y: Math.round(pr.y) });
        }
      }
    } else if (z.kind === 'sanctuary') {
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = z.tickSec;
        if (Math.hypot(hero.x - z.x, hero.y - z.y) <= z.radius) {
          const healed = healHeroAmount(z.healRaw || 2);
          spawnFloatingText(hero.x, hero.y - 32, `✝️ +${healed} HP`, '#fef08a');
          api.refreshHUD?.();
        }
        hitAreaDual({ x: z.x, y: z.y, radius: z.radius, pveDmg: z.pveDmg, pvpDmg: z.pvpDmg, knock: 30, color: '#fef08a', quiet: true });
      }
    }
  }
}

export function renderSkillZones(c, skillZones, animTime) {
  for (let i = 0; i < skillZones.length; i++) {
    const z = skillZones[i];
    if (z.removed) continue;
    const px = Math.round(z.x);
    const py = Math.round(z.y);
    const pulse = 0.78 + Math.sin(animTime * 6 + i) * 0.2;
    c.save();
    if (z.kind === 'scarecrow') {
      c.fillStyle = '#92400e'; c.fillRect(px - 2, py - 18, 4, 20); c.fillRect(px - 10, py - 12, 20, 3);
      c.fillStyle = '#facc15'; c.beginPath(); c.arc(px, py - 19, 6, 0, Math.PI * 2); c.fill();
    } else if (z.kind === 'bear_trap') {
      c.fillStyle = 'rgba(20, 28, 22, 0.8)'; c.beginPath(); c.arc(px, py, 10, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#4ade80'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#e2e8f0'; c.fillRect(px - 6, py - 2, 12, 4);
    } else if (z.kind === 'caltrop') {
      c.fillStyle = '#cbd5e1';
      c.beginPath(); c.moveTo(px, py - 5); c.lineTo(px + 5, py + 4); c.lineTo(px - 5, py + 4); c.closePath(); c.fill();
    } else if (z.kind === 'ice_pillar') {
      c.fillStyle = `rgba(125, 211, 252, ${0.45 * pulse})`;
      c.beginPath(); c.moveTo(px, py - 18); c.lineTo(px + 10, py); c.lineTo(px, py + 8); c.lineTo(px - 10, py); c.closePath(); c.fill();
      c.strokeStyle = '#e0f2fe'; c.lineWidth = 1.5; c.stroke();
    } else if (z.kind === 'poison_cloud') {
      c.fillStyle = `rgba(132, 204, 22, ${0.22 * pulse})`; c.beginPath(); c.arc(px, py, z.radius, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(163, 230, 53, 0.65)'; c.lineWidth = 1.5; c.stroke();
    } else if (z.kind === 'fortress_dome') {
      c.fillStyle = `rgba(253, 224, 71, ${0.14 * pulse})`; c.beginPath(); c.arc(px, py, z.radius, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(250, 204, 21, 0.85)'; c.lineWidth = 2.5; c.stroke();
    } else if (z.kind === 'sanctuary') {
      c.fillStyle = `rgba(254, 240, 138, ${0.16 * pulse})`; c.beginPath(); c.arc(px, py, z.radius, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(253, 224, 71, 0.8)'; c.lineWidth = 2; c.stroke();
    }
    c.restore();
  }
}

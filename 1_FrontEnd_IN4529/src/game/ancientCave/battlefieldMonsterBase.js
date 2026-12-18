let nextEntityId = 1;
let flashCanvas = null;
let flashCtx = null;

function getFlashBuffer(w, h) {
  if (!flashCanvas) {
    flashCanvas = document.createElement('canvas');
    flashCtx = flashCanvas.getContext('2d');
  }
  if (flashCanvas.width !== w || flashCanvas.height !== h) {
    flashCanvas.width = w;
    flashCanvas.height = h;
  }
  flashCtx.imageSmoothingEnabled = false;
  flashCtx.clearRect(0, 0, w, h);
  return { canvas: flashCanvas, ctx: flashCtx };
}

export class BaseMonster {
  constructor(typeKey, x, y, cfg) {
    this.id = nextEntityId++;
    this.type = typeKey;
    this.cfg = cfg;
    this.name = cfg.name || typeKey;

    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.radius = cfg.radius || 12;

    this.hp = cfg.maxHp || 10;
    this.maxHp = this.hp;

    this.facingX = 0;
    this.facingY = 1;
    this.knockVx = 0;
    this.knockVy = 0;

    this.state = 'patrol';
    this.stateTimer = 0;
    this.animTime = Math.random() * 4;
    this.hitFlashTimer = 0;
    this.hurtTimer = 0;
    this.slowTimer = 0;
    this.stunTimer = 0;
    this.rootTimer = 0;
    this.burnTimer = 0;
    this.burnTickTimer = 0.85;
    this.corrodeTimer = 0;
    this.deathTimer = 0;
    this.removed = false;

    this.patrolTarget = null;
    this.patrolWait = 0.4 + Math.random() * 0.9;

    this.currentAttack = null;
    this.attackDidHit = false;
    this.alertedPack = false;

    this.idleImg = null;
    this.idleImgLoaded = false;
    this.tryLoadRealAsset();
  }

  tryLoadRealAsset() {
    const src = this.cfg.assets?.idle;
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        this.idleImg = img;
        this.idleImgLoaded = true;
      }
    };
    img.onerror = () => {
      this.idleImgLoaded = false;
    };
    img.src = src;
  }

  isAlive() {
    return this.state !== 'dead' && this.hp > 0;
  }

  setState(nextState, duration = 0) {
    this.state = nextState;
    this.stateTimer = duration;
  }

  applySlow(sec) {
    this.slowTimer = Math.max(this.slowTimer, sec);
  }

  applyStun(sec) {
    const eff = this.cfg.isBoss ? sec * 0.45 : sec;
    this.stunTimer = Math.max(this.stunTimer, eff);
  }

  applyRoot(sec) {
    const eff = this.cfg.isBoss ? sec * 0.55 : sec;
    this.rootTimer = Math.max(this.rootTimer, eff);
  }

  applyBurn(sec) {
    if (this.burnTimer <= 0) this.burnTickTimer = 0.75;
    this.burnTimer = Math.max(this.burnTimer, sec);
  }

  applyCorrode(sec) {
    this.corrodeTimer = Math.max(this.corrodeTimer, sec);
  }

  moveWithCollision(dx, dy, speed, dt, ctx) {
    if (this.stunTimer > 0 || this.rootTimer > 0) return false;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return false;
    const nxDir = dx / len;
    const nyDir = dy / len;
    this.facingX = nxDir;
    this.facingY = nyDir;

    const effSpeed = speed * (this.slowTimer > 0 ? 0.5 : 1.0);
    const stepX = nxDir * effSpeed * dt;
    const stepY = nyDir * effSpeed * dt;
    let moved = false;

    if (!ctx.isBlocked(this.x + stepX, this.y, this.radius)) {
      this.x += stepX;
      moved = true;
    }
    if (!ctx.isBlocked(this.x, this.y + stepY, this.radius)) {
      this.y += stepY;
      moved = true;
    }
    return moved;
  }

  applyKnockbackAndSeparation(dt, ctx) {
    if (Math.hypot(this.knockVx, this.knockVy) > 2) {
      const kx = this.knockVx * dt;
      const ky = this.knockVy * dt;
      if (!ctx.isBlocked(this.x + kx, this.y, this.radius)) this.x += kx;
      if (!ctx.isBlocked(this.x, this.y + ky, this.radius)) this.y += ky;
      const damp = Math.pow(0.002, dt);
      this.knockVx *= damp;
      this.knockVy *= damp;
    } else {
      this.knockVx = 0;
      this.knockVy = 0;
    }

    if (!this.isAlive()) return;
    const list = ctx.monsters;
    for (let i = 0; i < list.length; i++) {
      const other = list[i];
      if (other === this || !other.isAlive()) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const d = Math.hypot(dx, dy);
      const minGap = this.radius + other.radius + 2;
      if (d > 0.01 && d < minGap) {
        const push = ((minGap - d) / minGap) * 48 * dt;
        const px = (dx / d) * push;
        const py = (dy / d) * push;
        if (!ctx.isBlocked(this.x + px, this.y, this.radius)) this.x += px;
        if (!ctx.isBlocked(this.x, this.y + py, this.radius)) this.y += py;
      }
    }
  }

  alertNearbyPack(ctx) {
    if (this.alertedPack) return;
    this.alertedPack = true;
    const r = this.cfg.packAlertRadius || 0;
    if (r <= 0) return;
    for (let i = 0; i < ctx.monsters.length; i++) {
      const other = ctx.monsters[i];
      if (other === this || !other.isAlive() || other.type !== this.type) continue;
      if (other.state === 'patrol' && Math.hypot(other.x - this.x, other.y - this.y) <= r) {
        other.alertedPack = true;
        other.setState('detect', 0.18);
      }
    }
  }

  takeDamage(amount, kbX, kbY, isCrit, ctx) {
    if (!this.isAlive()) return { hit: false, blocked: false, dmg: 0 };

    if (this.corrodeTimer > 0 && amount > 0) {
      amount = Math.max(1, Math.round(amount * 1.2));
    }

    if (typeof this.onBeforeDamage === 'function') {
      const mod = this.onBeforeDamage(amount, kbX, kbY, isCrit, ctx);
      if (mod && mod.blocked) {
        return { hit: false, blocked: true, dmg: 0 };
      }
      if (mod && typeof mod.amount === 'number') {
        amount = mod.amount;
      }
    }

    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = isCrit ? 0.16 : 0.12;
    this.hurtTimer = 0.18;
    const kbMult = this.cfg.isBoss ? 0.15 : 1.0;
    this.knockVx += kbX * kbMult;
    this.knockVy += kbY * kbMult;

    if (ctx?.particles) {
      ctx.particles.burst(this.x, this.y - 12, {
        count: isCrit ? 12 : 6,
        color: isCrit ? '#fde047' : '#ffffff',
        color2: isCrit ? '#f97316' : '#fca5a5',
        speedMin: 35,
        speedMax: isCrit ? 135 : 85,
        sizeMin: 1.6,
        sizeMax: isCrit ? 3.8 : 2.6,
        lifeMin: 0.18,
        lifeMax: 0.36,
        additive: true,
        shape: 'spark',
      });
    }

    if (this.state === 'patrol') {
      this.alertNearbyPack(ctx);
      this.setState('chase', 0);
    }

    if (this.hp <= 0) {
      this.setState('dead', 0.55);
      this.deathTimer = 0.55;
      this.onDeath(ctx);
    } else if (typeof this.onDamaged === 'function') {
      this.onDamaged(amount, isCrit, ctx);
    }

    return { hit: true, blocked: false, dmg: amount };
  }

  onDeath(ctx, skipPoof = false) {
    if (!skipPoof && ctx.vfx) {
      ctx.vfx.spawn(this.cfg.isBoss ? 'explosions/big-explosion' : 'spawn/disintegrate', {
        x: Math.round(this.x),
        y: Math.round(this.y),
      });
    }
    if (ctx?.particles) {
      ctx.particles.burst(this.x, this.y - 12, {
        count: this.cfg.isBoss ? 36 : 16,
        color: this.cfg.isBoss ? '#fb923c' : '#fde047',
        color2: '#f8fafc',
        speedMin: 40,
        speedMax: this.cfg.isBoss ? 180 : 115,
        sizeMin: 2,
        sizeMax: this.cfg.isBoss ? 5 : 3.5,
        lifeMin: 0.35,
        lifeMax: 0.72,
        gravity: 90,
        additive: true,
        shape: 'shard',
      });
    }
    ctx.grantMonsterKillRewards(this);
  }

  chooseAttack() {
    return null;
  }

  onAttackStart() {}
  onAttackTick() {}
  drawTelegraph() {}

  update(dt, ctx) {
    this.animTime += dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (this.corrodeTimer > 0) this.corrodeTimer = Math.max(0, this.corrodeTimer - dt);
    if (this.burnTimer > 0 && this.isAlive()) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      this.burnTickTimer -= dt;
      if (this.burnTickTimer <= 0) {
        this.burnTickTimer = 0.85;
        const bRes = this.takeDamage(1, 0, 0, false, ctx);
        if (bRes.hit) ctx.spawnFloatingText?.(this.x, this.y - 26, '🔥 -1', '#fb923c');
      }
    }

    if (this.state === 'dead') {
      this.deathTimer -= dt;
      this.applyKnockbackAndSeparation(dt, ctx);
      if (this.deathTimer <= 0) {
        this.removed = true;
      }
      return;
    }

    this.applyKnockbackAndSeparation(dt, ctx);
    if (this.stunTimer > 0) return;

    const dx = ctx.hero.x - this.x;
    const dy = ctx.hero.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'patrol') {
      this.alertedPack = false;
      if (dist <= this.cfg.detectRange) {
        this.alertNearbyPack(ctx);
        this.setState('detect', 0.24);
        return;
      }

      if (this.patrolWait > 0) {
        this.patrolWait -= dt;
        return;
      }

      if (!this.patrolTarget) {
        for (let tries = 0; tries < 6; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 24 + Math.random() * 44;
          const tx = this.homeX + Math.cos(ang) * r;
          const ty = this.homeY + Math.sin(ang) * r;
          if (!ctx.isBlocked(tx, ty, this.radius + 4)) {
            this.patrolTarget = { x: tx, y: ty };
            break;
          }
        }
        if (!this.patrolTarget) {
          this.patrolWait = 0.8;
          return;
        }
      }

      const pdx = this.patrolTarget.x - this.x;
      const pdy = this.patrolTarget.y - this.y;
      if (Math.hypot(pdx, pdy) < 6) {
        this.patrolTarget = null;
        this.patrolWait = 0.7 + Math.random() * 1.1;
      } else {
        const moved = this.moveWithCollision(pdx, pdy, this.cfg.speed * 0.72, dt, ctx);
        if (!moved) {
          this.patrolTarget = null;
          this.patrolWait = 0.6;
        }
      }
    } else if (this.state === 'detect') {
      if (dist > 0.01) {
        this.facingX = dx / dist;
        this.facingY = dy / dist;
      }
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.setState('chase', 0);
      }
    } else if (this.state === 'chase') {
      const distHome = Math.hypot(this.x - this.homeX, this.y - this.homeY);
      if (dist > this.cfg.loseRange && distHome > 40) {
        this.setState('return', 0);
        return;
      }

      const atk = this.chooseAttack(dist, ctx);
      if (atk) {
        this.currentAttack = atk;
        this.attackDidHit = false;
        if (dist > 0.01) {
          this.facingX = dx / dist;
          this.facingY = dy / dist;
        }
        this.setState('telegraph', atk.telegraphSec || this.cfg.telegraphSec);
        return;
      }

      this.updateChaseMovement(dt, dx, dy, dist, ctx);
    } else if (this.state === 'return') {
      if (dist <= this.cfg.detectRange * 0.85) {
        this.setState('chase', 0);
        return;
      }
      const hdx = this.homeX - this.x;
      const hdy = this.homeY - this.y;
      if (Math.hypot(hdx, hdy) < 10) {
        this.setState('patrol', 0);
      } else {
        this.moveWithCollision(hdx, hdy, this.cfg.speed, dt, ctx);
      }
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.setState('attack', this.currentAttack?.durationSec || 0.28);
        this.onAttackStart(ctx);
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      this.onAttackTick(dt, ctx);
      if (this.stateTimer <= 0) {
        this.setState('cooldown', this.currentAttack?.cooldownSec || this.cfg.cooldownSec);
        this.currentAttack = null;
      }
    } else if (this.state === 'cooldown') {
      if (dist > 0.01) {
        this.facingX = dx / dist;
        this.facingY = dy / dist;
      }
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.setState('chase', 0);
      }
    }
  }

  updateChaseMovement(dt, dx, dy, dist, ctx) {
    if (dist > 6) {
      this.moveWithCollision(dx, dy, this.cfg.chaseSpeed, dt, ctx);
    }
  }

  getAnimState() {
    if (this.state === 'dead') return 'death';
    if (this.hurtTimer > 0) return 'hit';
    if (this.state === 'telegraph' || this.state === 'attack') return 'attack';
    if (this.state === 'chase' || this.state === 'return' || (this.state === 'patrol' && this.patrolTarget)) {
      return 'move';
    }
    return 'idle';
  }

  drawProceduralSprite(c) {
    c.fillStyle = '#e74c3c';
    c.fillRect(-10, -20, 20, 20);
  }

  render(c) {
    if (this.removed) return;

    if (this.state === 'telegraph') {
      this.drawTelegraph(c);
    }

    const animState = this.getAnimState();
    const px = Math.round(this.x);
    const py = Math.round(this.y);

    c.save();
    if (this.state === 'dead') {
      c.globalAlpha = Math.max(0, Math.min(1, this.deathTimer / 0.55));
    }

    if (this.cfg.isBoss && this.phase === 2 && this.isAlive()) {
      const auraA = 0.28 + Math.sin(this.animTime * 9) * 0.12;
      c.fillStyle = `rgba(255, 71, 87, ${auraA})`;
      c.beginPath();
      c.ellipse(px, py - 1, this.radius + 8, 9, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = this.stunTimer > 0
      ? 'rgba(250, 204, 21, 0.55)'
      : this.rootTimer > 0
        ? 'rgba(34, 197, 94, 0.52)'
        : this.corrodeTimer > 0
          ? 'rgba(163, 230, 53, 0.45)'
          : this.slowTimer > 0
            ? 'rgba(72, 219, 251, 0.38)'
            : 'rgba(0, 0, 0, 0.35)';
    c.fillRect(px - this.radius + 1, py - 3, (this.radius - 1) * 2, 5);
    if (this.isAlive() && (this.stunTimer > 0 || this.rootTimer > 0 || this.burnTimer > 0 || this.corrodeTimer > 0)) {
      const tags = [];
      if (this.stunTimer > 0) tags.push('💫');
      if (this.rootTimer > 0) tags.push('🌿');
      if (this.burnTimer > 0) tags.push('🔥');
      if (this.corrodeTimer > 0) tags.push('☣️');
      c.font = '9px sans-serif';
      c.textAlign = 'center';
      c.fillText(tags.join(''), px, py - (this.cfg.spriteSize || 44) - 4);
    }

    const sz = Math.max(64, (this.cfg.spriteSize || 44) + 28);
    if (this.hitFlashTimer > 0) {
      const fb = getFlashBuffer(sz, sz);
      fb.ctx.save();
      fb.ctx.translate(sz / 2, sz - 10);
      if (this.idleImgLoaded && this.idleImg) {
        const ds = this.cfg.spriteSize || 44;
        if (this.facingX < -0.15) fb.ctx.scale(-1, 1);
        fb.ctx.drawImage(this.idleImg, -ds / 2, -ds + 4, ds, ds);
      } else {
        this.drawProceduralSprite(fb.ctx, animState, this.animTime);
      }
      fb.ctx.globalCompositeOperation = 'source-atop';
      fb.ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      fb.ctx.fillRect(0, 0, sz, sz);
      fb.ctx.restore();
      c.drawImage(fb.canvas, px - sz / 2, py - (sz - 10));
    } else {
      c.save();
      c.translate(px, py);
      if (this.idleImgLoaded && this.idleImg) {
        const ds = this.cfg.spriteSize || 44;
        if (this.facingX < -0.15) c.scale(-1, 1);
        if (this.type === 'explosive_shroom' && this.state === 'telegraph') {
          const pulse = 1 + Math.sin(this.animTime * 26) * 0.12;
          c.scale(pulse, pulse);
        }
        const bob = animState === 'move' ? Math.round(Math.abs(Math.sin(this.animTime * 11)) * 2) : 0;
        const windupLift = this.state === 'telegraph' ? 2.5 + Math.sin(this.animTime * 22) * 1.2 : 0;
        const hurtShake = this.hurtTimer > 0 ? Math.sin(this.animTime * 55) * 2.5 : 0;
        const lunge = animState === 'attack' ? 4 : 0;
        if (this.state === 'telegraph') {
          c.save();
          c.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(0, -1, this.radius + 6, (this.radius + 6) * 0.45, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
        c.drawImage(this.idleImg, -ds / 2 + lunge + hurtShake, -ds + 4 - bob - windupLift, ds, ds);
        if (this.isGuarding) {
          c.strokeStyle = 'rgba(241, 196, 15, 0.92)';
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(8, -ds * 0.42, ds * 0.36, -Math.PI * 0.45, Math.PI * 0.45);
          c.stroke();
        }
      } else {
        this.drawProceduralSprite(c, animState, this.animTime);
      }
      c.restore();
    }

    if (this.state === 'detect') {
      c.fillStyle = '#f1c40f';
      c.font = 'bold 10px monospace';
      c.textAlign = 'center';
      c.fillText('!', px, py - (this.cfg.spriteSize || 34) - 2);
    }

    if (
      this.isAlive() &&
      (this.hp < this.maxHp || this.state === 'chase' || this.state === 'telegraph' || this.state === 'attack')
    ) {
      const bw = Math.max(24, this.radius * 2 + 4);
      const bh = 4;
      const bx = Math.round(px - bw / 2);
      const by = Math.round(py - (this.cfg.spriteSize || 34) + 2);
      c.fillStyle = '#141013';
      c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = '#3d1c22';
      c.fillRect(bx, by, bw, bh);
      const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
      c.fillStyle = this.slowTimer > 0 ? '#48dbfb' : this.state === 'telegraph' ? '#f39c12' : '#ff4757';
      c.fillRect(bx, by, Math.round(bw * ratio), bh);
      if (this.slowTimer > 0) {
        c.fillStyle = '#a6ecff';
        c.fillRect(bx - 5, by, 3, bh);
      }
    }

    c.restore();
  }
}

export class BattleProjectile {
  constructor({
    x,
    y,
    vx,
    vy,
    radius = 5,
    damage = 1,
    maxDist = 200,
    color = '#2ecc71',
    core = '#eaffd0',
    owner = 'enemy',
    isArrow = false,
    pierce = 0,
    onHitMonster = null,
    onHitPlayer = null,
    onExpire = null,
    onCustomUpdate = null,
    pvpDamage = null,
    ccOnHit = null
  }) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.damage = damage;
    this.maxDist = maxDist;
    this.traveled = 0;
    this.color = color;
    this.core = core;
    this.owner = owner;
    this.isArrow = isArrow;
    this.pierce = pierce;
    this.onHitMonster = onHitMonster;
    this.onHitPlayer = onHitPlayer;
    this.onExpire = onExpire;
    this.onCustomUpdate = onCustomUpdate;
    this.pvpDamage = pvpDamage;
    this.ccOnHit = ccOnHit;
    this.hitIds = new Set();
    this.removed = false;
  }

  update(dt, ctx) {
    if (this.removed) return;
    if (this.onCustomUpdate) {
      this.onCustomUpdate(this, dt, ctx);
      if (this.removed) return;
    }
    const stepX = this.vx * dt;
    const stepY = this.vy * dt;
    this.x += stepX;
    this.y += stepY;
    this.traveled += Math.hypot(stepX, stepY);

    if (ctx.isBlocked(this.x, this.y, this.radius)) {
      this.removed = true;
      this.onExpire?.(this.x, this.y, ctx);
      return;
    }

    if (this.owner === 'player') {
      for (let i = 0; i < ctx.monsters.length; i++) {
        const m = ctx.monsters[i];
        if (!m.isAlive() || this.hitIds.has(m.id)) continue;
        if (Math.hypot(m.x - this.x, (m.y - 10) - this.y) <= this.radius + m.radius + 2) {
          this.hitIds.add(m.id);
          this.onHitMonster?.(m, this.x, this.y, ctx);
          if (this.pierce > 0) {
            this.pierce -= 1;
          } else {
            this.removed = true;
            return;
          }
        }
      }
    } else if (!(ctx.hero.dodgeTimer > 0)) {
      if (Math.hypot(ctx.hero.x - this.x, ctx.hero.y - 8 - this.y) <= this.radius + 10) {
        this.removed = true;
        this.onHitPlayer?.(this.x, this.y, ctx);
        return;
      }
    }

    if (this.traveled >= this.maxDist) {
      this.removed = true;
      this.onExpire?.(this.x, this.y, ctx);
    }
  }

  render(c) {
    if (this.removed) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(px - 3, py + 4, 6, 3);
    if (this.isArrow) {
      const ang = Math.atan2(this.vy, this.vx);
      c.save();
      c.translate(px, py);
      c.rotate(ang);
      c.fillStyle = '#e6b97a';
      c.fillRect(-6, -1, 10, 2);
      c.fillStyle = this.core || '#fff6d6';
      c.fillRect(3, -2, 4, 4);
      c.fillStyle = '#55efc4';
      c.fillRect(-8, -2, 3, 4);
      c.restore();
      return;
    }
    c.fillStyle = this.color;
    c.fillRect(px - this.radius, py - this.radius, this.radius * 2, this.radius * 2);
    c.fillStyle = this.core;
    c.fillRect(px - 2, py - 2, 4, 4);
  }
}

export class HazardZone {
  constructor({
    x,
    y,
    radius = 22,
    duration = 3.2,
    tickSec = 0.75,
    damage = 1,
    applyPoison = false,
    fxId = 'nature/toxic-puddle',
    ctx = null
  }) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.life = duration;
    this.maxLife = duration;
    this.tickSec = tickSec;
    this.tickCooldown = 0.1;
    this.damage = damage;
    this.applyPoison = applyPoison;
    this.removed = false;
    this.fxHandle = null;

    if (ctx?.vfx && fxId) {
      this.fxHandle = ctx.vfx.spawn(
        fxId,
        { x: Math.round(x), y: Math.round(y), seed: ((Math.random() * 9999) | 0) + 1 },
        { layer: 'back' }
      );
    }
  }

  update(dt, ctx) {
    if (this.removed) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.removed = true;
      this.fxHandle?.fx?.stop?.();
      return;
    }

    if (this.tickCooldown > 0) this.tickCooldown -= dt;
    const dist = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y);
    if (dist <= this.radius && this.tickCooldown <= 0) {
      this.tickCooldown = this.tickSec;
      if (this.applyPoison) ctx.applyPoisonToHero();
      ctx.damageHero(this.damage, 0, 0, 'ĐỘC');
    }
  }

  render(c) {
    if (this.removed) return;
    const a = Math.min(0.45, (this.life / this.maxLife) * 0.55);
    c.save();
    c.strokeStyle = `rgba(116, 235, 92, ${a})`;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(Math.round(this.x), Math.round(this.y), this.radius, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}

export class LootDrop {
  constructor(type, x, y, amount = 1) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.z = 8;
    this.vz = 75;
    this.vx = (Math.random() - 0.5) * 44;
    this.vy = (Math.random() - 0.5) * 34;
    this.amount = amount;
    this.age = 0;
    this.removed = false;
  }

  update(dt, ctx) {
    if (this.removed) return;
    this.age += dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 260 * dt;
      this.z += this.vz * dt;
      if (!ctx.isBlocked(this.x + this.vx * dt, this.y, 4)) this.x += this.vx * dt;
      if (!ctx.isBlocked(this.x, this.y + this.vy * dt, 4)) this.y += this.vy * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.vx = 0;
        this.vy = 0;
      }
    }

    const dist = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - 6 - this.y);
    if (this.age > 0.25 && dist < 44) {
      const pull = 145 * dt;
      if (dist > 1) {
        this.x += ((ctx.hero.x - this.x) / dist) * pull;
        this.y += ((ctx.hero.y - 6 - this.y) / dist) * pull;
      }
    }
    if (this.age > 0.2 && dist < 14) {
      this.removed = true;
      ctx.collectLoot(this);
    }
  }

  render(c) {
    if (this.removed) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y - this.z + Math.sin(this.age * 5) * 1.5);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(px - 3, Math.round(this.y) + 1, 6, 3);

    if (this.type === 'gold') {
      c.fillStyle = '#d4ac0d';
      c.fillRect(px - 4, py - 4, 8, 8);
      c.fillStyle = '#f9e79f';
      c.fillRect(px - 2, py - 2, 4, 4);
    } else if (this.type === 'heart') {
      c.fillStyle = '#e74c3c';
      c.fillRect(px - 4, py - 4, 3, 3);
      c.fillRect(px + 1, py - 4, 3, 3);
      c.fillRect(px - 4, py - 2, 8, 4);
      c.fillRect(px - 2, py + 2, 4, 2);
    } else {
      c.fillStyle = '#2ecc71';
      c.fillRect(px - 3, py - 4, 6, 8);
      c.fillStyle = '#a9dfbf';
      c.fillRect(px - 1, py - 2, 2, 4);
    }
  }
}

export class RewardChest {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.opened = false;
    this.pulse = 0;
  }

  update(dt, ctx) {
    this.pulse += dt;
    if (!this.opened) {
      const dist = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y);
      if (dist <= 26) {
        this.open(ctx);
      }
    }
  }

  open(ctx) {
    if (this.opened) return;
    this.opened = true;
    if (ctx.vfx) {
      ctx.vfx.spawn('pickups/chest-open', { x: Math.round(this.x), y: Math.round(this.y) });
    }
    ctx.grantChestRewards(this);
  }

  render(c) {
    const px = Math.round(this.x);
    const py = Math.round(this.y);
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.fillRect(px - 12, py + 4, 24, 6);

    if (!this.opened) {
      const glow = 0.25 + Math.sin(this.pulse * 4) * 0.12;
      c.fillStyle = `rgba(241, 196, 15, ${glow})`;
      c.beginPath();
      c.arc(px, py - 4, 18, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = '#5c3317';
    c.fillRect(px - 11, py - 10, 22, 15);
    c.fillStyle = '#8b4513';
    c.fillRect(px - 10, py - 9, 20, 6);
    c.fillStyle = '#f1c40f';
    c.fillRect(px - 11, py - 4, 22, 2);
    c.fillRect(px - 2, py - 5, 4, 5);
    if (this.opened) {
      c.fillStyle = '#1e1208';
      c.fillRect(px - 9, py - 8, 18, 4);
    }

    if (!this.opened) {
      c.fillStyle = 'rgba(20, 14, 9, 0.85)';
      c.fillRect(px - 28, py - 27, 56, 12);
      c.fillStyle = '#f1c40f';
      c.font = 'bold 8px monospace';
      c.textAlign = 'center';
      c.fillText('RƯƠNG THƯỞNG', px, py - 18);
    }
  }
}

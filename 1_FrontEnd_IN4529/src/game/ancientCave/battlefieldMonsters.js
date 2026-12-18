import { BaseMonster, BattleProjectile, HazardZone } from './battlefieldMonsterBase.js';

export class CaveSpider extends BaseMonster {
  constructor(x, y, cfg) {
    super('cave_spider', x, y, cfg);
    this.flankSign = this.id % 2 === 0 ? 1 : -1;
    this.leapDirX = 0;
    this.leapDirY = 1;
    this.spitTargetX = x;
    this.spitTargetY = y;
  }

  updateChaseMovement(dt, dx, dy, dist, ctx) {
    if (dist <= 6) return;
    const baseAng = Math.atan2(dy, dx);
    const flankOffset = dist > 50 ? this.flankSign * 0.34 : 0;
    const moveX = Math.cos(baseAng + flankOffset);
    const moveY = Math.sin(baseAng + flankOffset);
    this.moveWithCollision(moveX, moveY, this.cfg.chaseSpeed, dt, ctx);
  }

  chooseAttack(dist, ctx) {
    if (dist > this.cfg.attackRange) return null;

    const useLeap = dist <= this.cfg.leapRange && Math.random() < 0.62;
    if (useLeap) {
      const len = Math.max(1, Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y));
      this.leapDirX = (ctx.hero.x - this.x) / len;
      this.leapDirY = (ctx.hero.y - this.y) / len;
      return {
        kind: 'leap_bite',
        telegraphSec: 0.45,
        durationSec: 0.28,
        cooldownSec: this.cfg.cooldownSec
      };
    }

    this.spitTargetX = ctx.hero.x;
    this.spitTargetY = ctx.hero.y - 6;
    return {
      kind: 'venom_spit',
      telegraphSec: 0.52,
      durationSec: 0.22,
      cooldownSec: this.cfg.cooldownSec + 0.25
    };
  }

  drawTelegraph(c) {
    if (!this.currentAttack) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y - 6);
    const frac = Math.max(0, Math.min(1, 1 - this.stateTimer / (this.currentAttack.telegraphSec || 0.5)));

    c.save();
    if (this.currentAttack.kind === 'leap_bite') {
      const endX = Math.round(px + this.leapDirX * 56);
      const endY = Math.round(py + this.leapDirY * 56);
      c.strokeStyle = `rgba(255, 71, 87, ${0.45 + frac * 0.45})`;
      c.lineWidth = 2;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(endX, endY);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#ff4757';
      c.fillRect(endX - 3, endY - 3, 6, 6);
    } else {
      const tx = Math.round(this.spitTargetX);
      const ty = Math.round(this.spitTargetY);
      const r = Math.round(8 + frac * 12);
      c.strokeStyle = `rgba(116, 235, 92, ${0.45 + frac * 0.45})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(tx, ty, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  onAttackStart(ctx) {
    if (!this.currentAttack) return;
    if (this.currentAttack.kind === 'venom_spit') {
      const sx = this.x + this.facingX * 10;
      const sy = this.y - 8 + this.facingY * 6;
      const dx = this.spitTargetX - sx;
      const dy = this.spitTargetY - sy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const speed = 175;
      const maxDist = Math.min(135, Math.max(60, dist + 14));

      const spawnAcidPool = (hx, hy, worldCtx) => {
        if (worldCtx.vfx) {
          worldCtx.vfx.spawn('nature/acid-splash', {
            x: Math.round(hx),
            y: Math.round(hy),
            seed: ((Math.random() * 9999) | 0) + 1
          });
        }
        if (worldCtx.hazards.length < 4) {
          worldCtx.hazards.push(
            new HazardZone({
              x: hx,
              y: hy,
              radius: 20,
              duration: 3.0,
              tickSec: 0.75,
              damage: this.cfg.poisonDamage || 1,
              applyPoison: true,
              fxId: 'nature/toxic-puddle',
              ctx: worldCtx
            })
          );
        }
      };

      ctx.projectiles.push(
        new BattleProjectile({
          x: sx,
          y: sy,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed,
          radius: 4,
          damage: this.cfg.damage,
          maxDist,
          color: '#55b92f',
          core: '#cfff63',
          onHitPlayer: (hx, hy, worldCtx) => {
            worldCtx.applyPoisonToHero();
            worldCtx.damageHero(this.cfg.damage, (dx / dist) * 90, (dy / dist) * 90, 'ĐỘC');
            spawnAcidPool(hx, hy, worldCtx);
          },
          onExpire: (hx, hy, worldCtx) => {
            spawnAcidPool(hx, hy, worldCtx);
          }
        })
      );
    }
  }

  onAttackTick(dt, ctx) {
    if (!this.currentAttack) return;
    if (this.currentAttack.kind === 'leap_bite') {
      const step = (this.cfg.leapSpeed || 220) * dt;
      const nx = this.x + this.leapDirX * step;
      const ny = this.y + this.leapDirY * step;
      if (!ctx.isBlocked(nx, this.y, this.radius)) this.x = nx;
      if (!ctx.isBlocked(this.x, ny, this.radius)) this.y = ny;

      if (!this.attackDidHit) {
        const dHero = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y);
        if (dHero <= this.radius + 13) {
          this.attackDidHit = true;
          if (ctx.vfx) {
            ctx.vfx.spawn('impacts/hit-spark', {
              x: Math.round(ctx.hero.x),
              y: Math.round(ctx.hero.y - 10),
              angle: Math.atan2(this.leapDirY, this.leapDirX)
            });
          }
          ctx.damageHero(this.cfg.damage, this.leapDirX * 145, this.leapDirY * 145);
        }
      }
    }
  }

  drawProceduralSprite(c, animState, t) {
    const isDead = animState === 'death';
    const isHit = animState === 'hit';
    const isAtk = animState === 'attack';
    const isMove = animState === 'move';

    const bobY = isDead
      ? 4
      : isAtk
        ? 2
        : isMove
          ? Math.round(Math.abs(Math.sin(t * 14)) * -2)
          : Math.round(Math.sin(t * 4) * 1);
    const flip = this.facingX < -0.15 ? -1 : 1;

    c.save();
    c.scale(flip, isDead ? -1 : 1);
    c.translate(0, isDead ? 10 : bobY);

    const legCol = isHit ? '#ffffff' : '#2b2033';
    const tipCol = isHit ? '#ffffff' : '#513c61';
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const phase = t * (isMove ? 18 : 5) + i * 1.5 + (side > 0 ? Math.PI : 0);
        const lift = isDead ? -4 : isMove ? Math.round(Math.sin(phase) * 2) : 0;
        const lx = side * (6 + i * 2);
        const ly = -10 + i * 2;
        const kneeX = side * (11 + (i === 1 || i === 2 ? 3 : 1));
        const kneeY = -14 + i * 2 + lift;
        const footX = side * (14 + (i === 1 || i === 2 ? 2 : 0));
        const footY = -4 + i * 1.5 + (isDead ? -5 : lift);

        c.fillStyle = legCol;
        c.fillRect(
          Math.round(Math.min(lx, kneeX)),
          Math.round(Math.min(ly, kneeY)),
          Math.abs(kneeX - lx) + 2,
          2
        );
        c.fillStyle = tipCol;
        c.fillRect(Math.round(footX - 1), Math.round(Math.min(kneeY, footY)), 2, Math.abs(footY - kneeY) + 2);
      }
    }

    c.fillStyle = isHit ? '#ffffff' : '#3a2947';
    c.fillRect(-8, -19, 16, 11);
    c.fillStyle = isHit ? '#ffffff' : '#573d6b';
    c.fillRect(-6, -18, 12, 7);
    c.fillStyle = isAtk && this.currentAttack?.kind === 'venom_spit' ? '#cfff63' : '#55b92f';
    c.fillRect(-3, -17, 6, 3);

    c.fillStyle = isHit ? '#ffffff' : '#261a30';
    c.fillRect(-6, -11, 12, 8);
    c.fillStyle = isHit ? '#ffffff' : '#433054';
    c.fillRect(-5, -10, 10, 5);

    const eyeColor = isAtk && this.currentAttack?.kind === 'venom_spit' ? '#8eea3f' : '#ff4757';
    c.fillStyle = isDead ? '#636e72' : eyeColor;
    c.fillRect(-4, -8, 2, 2);
    c.fillRect(2, -8, 2, 2);
    c.fillRect(-2, -6, 1, 1);
    c.fillRect(1, -6, 1, 1);

    c.fillStyle = isAtk ? '#cfff63' : '#dfe6e9';
    c.fillRect(-3, -4, 2, isAtk ? 4 : 2);
    c.fillRect(1, -4, 2, isAtk ? 4 : 2);

    c.restore();
  }
}

export class SkeletonSwordsman extends BaseMonster {
  constructor(x, y, cfg) {
    super('skeleton_swordsman', x, y, cfg);
    this.isGuarding = false;
    this.guardActiveTimer = 0;
    this.guardCooldown = 1.6;
    this.lungeDirX = 0;
    this.lungeDirY = 1;
    this._justBlocked = false;
  }

  update(dt, ctx) {
    if (this.state === 'chase') {
      const dist = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y);
      if (this.isGuarding) {
        this.guardActiveTimer -= dt;
        if (this.guardActiveTimer <= 0) {
          this.isGuarding = false;
        }
      } else {
        this.guardCooldown = Math.max(0, this.guardCooldown - dt);
        if (this.guardCooldown <= 0 && dist < 135) {
          this.isGuarding = true;
          this.guardActiveTimer = 1.8;
          this.guardCooldown = 4.2;
        }
      }
    } else if (this.state === 'telegraph' || this.state === 'attack' || this.state === 'dead') {
      this.isGuarding = false;
    }

    super.update(dt, ctx);
  }

  onBeforeDamage(amount, kbX, kbY, isCrit, ctx) {
    if (this.isGuarding && ctx?.armorPierce) {
      this.isGuarding = false;
      ctx.spawnFloatingText?.(this.x, this.y - 28, '🔨 PHÁ KHIÊN!', '#fb923c', true);
      return null;
    }
    if (this.isGuarding && !isCrit) {
      this.isGuarding = false;
      this._justBlocked = true;
      const reduced = Math.max(1, Math.floor(amount * 0.5));
      if (ctx.vfx) {
        ctx.vfx.spawn('impacts/shield-block', {
          x: Math.round(this.x),
          y: Math.round(this.y - 10),
          angle: Math.atan2(this.facingY, this.facingX)
        });
      }
      ctx.playSound?.('shieldBlock');
      ctx.spawnFloatingText?.(this.x, this.y - 28, '🛡️ ĐỠ!', '#ffeaa7');
      return { amount: reduced };
    }
    return null;
  }

  onDamaged() {
    if (this._justBlocked) {
      this._justBlocked = false;
      this.knockVx *= 0.35;
      this.knockVy *= 0.35;
    }
  }

  chooseAttack(dist, ctx) {
    if (dist <= 54 && Math.random() < 0.62) {
      return {
        kind: 'bone_slash',
        telegraphSec: 0.48,
        durationSec: 0.24,
        cooldownSec: 1.4
      };
    }
    if (dist <= 78) {
      const len = Math.max(1, Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y));
      this.lungeDirX = (ctx.hero.x - this.x) / len;
      this.lungeDirY = (ctx.hero.y - this.y) / len;
      return {
        kind: 'shield_lunge',
        telegraphSec: 0.54,
        durationSec: 0.26,
        cooldownSec: 1.6
      };
    }
    return null;
  }

  drawTelegraph(c) {
    if (!this.currentAttack) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y - 6);
    const frac = Math.max(0, Math.min(1, 1 - this.stateTimer / (this.currentAttack.telegraphSec || 0.5)));

    c.save();
    if (this.currentAttack.kind === 'bone_slash') {
      const ang = Math.atan2(this.facingY, this.facingX);
      c.fillStyle = `rgba(255, 71, 87, ${0.16 + frac * 0.24})`;
      c.strokeStyle = `rgba(255, 107, 129, ${0.55 + frac * 0.4})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px, py);
      c.arc(px, py, 50, ang - 0.85, ang + 0.85);
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      const endX = Math.round(px + this.lungeDirX * 64);
      const endY = Math.round(py + this.lungeDirY * 64);
      c.strokeStyle = `rgba(255, 159, 67, ${0.5 + frac * 0.45})`;
      c.lineWidth = 2;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(endX, endY);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#ff9f43';
      c.fillRect(endX - 3, endY - 3, 6, 6);
    }
    c.restore();
  }

  onAttackStart(ctx) {
    if (!this.currentAttack) return;
    if (this.currentAttack.kind === 'bone_slash') {
      const flip = this.facingX < -0.15;
      const rawAng = Math.atan2(this.facingY, this.facingX);
      ctx.vfx?.spawn('melee/sword-slash', {
        x: Math.round(this.x + this.facingX * 10),
        y: Math.round(this.y - 5 + this.facingY * 6),
        flip,
        angle: flip ? rawAng - Math.PI : rawAng,
        seed: ((Math.random() * 999) | 0) + 1
      });

      const dx = ctx.hero.x - this.x;
      const dy = ctx.hero.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= 54) {
        const nx = d > 0.01 ? dx / d : this.facingX;
        const ny = d > 0.01 ? dy / d : this.facingY;
        const dot = nx * this.facingX + ny * this.facingY;
        if (d < 22 || dot >= 0.2) {
          this.attackDidHit = true;
          ctx.damageHero(this.cfg.damage, nx * 135, ny * 135);
        }
      }
    }
  }

  onAttackTick(dt, ctx) {
    if (!this.currentAttack || this.currentAttack.kind !== 'shield_lunge') return;
    const step = (this.cfg.lungeSpeed || 195) * dt;
    const nx = this.x + this.lungeDirX * step;
    const ny = this.y + this.lungeDirY * step;
    if (!ctx.isBlocked(nx, this.y, this.radius)) this.x = nx;
    if (!ctx.isBlocked(this.x, ny, this.radius)) this.y = ny;

    if (!this.attackDidHit) {
      const dHero = Math.hypot(ctx.hero.x - this.x, ctx.hero.y - this.y);
      if (dHero <= this.radius + 14) {
        this.attackDidHit = true;
        ctx.vfx?.spawn('impacts/blunt-hit', {
          x: Math.round(ctx.hero.x),
          y: Math.round(ctx.hero.y - 10),
          angle: Math.atan2(this.lungeDirY, this.lungeDirX)
        });
        ctx.damageHero(this.cfg.damage, this.lungeDirX * 160, this.lungeDirY * 160);
      }
    }
  }

  onDeath(ctx) {
    ctx.vfx?.spawn('spawn/disintegrate', { x: Math.round(this.x), y: Math.round(this.y) });
    super.onDeath(ctx, true);
  }

  drawProceduralSprite(c, animState, t) {
    const isDead = animState === 'death';
    const isHit = animState === 'hit';
    const isAtk = animState === 'attack';
    const isMove = animState === 'move';
    const bobY = isDead ? 4 : isMove ? Math.round(Math.abs(Math.sin(t * 11)) * -2) : Math.round(Math.sin(t * 3.5) * 1);
    const flip = this.facingX < -0.15 ? -1 : 1;

    c.save();
    c.scale(flip, isDead ? -1 : 1);
    c.translate(0, isDead ? 10 : bobY);

    const bone = isHit ? '#ffffff' : '#dfe6e9';
    const boneDark = isHit ? '#ffffff' : '#95a5a6';

    // Legs
    const legSwing = isMove ? Math.round(Math.sin(t * 12) * 2) : 0;
    c.fillStyle = boneDark;
    c.fillRect(-5, -8 + legSwing, 3, 8);
    c.fillRect(2, -8 - legSwing, 3, 8);

    // Ribcage & Armor
    c.fillStyle = isHit ? '#ffffff' : '#4a3b32';
    c.fillRect(-7, -20, 14, 12);
    c.fillStyle = bone;
    c.fillRect(-5, -19, 10, 2);
    c.fillRect(-4, -15, 8, 2);
    c.fillRect(-4, -11, 8, 2);

    // Skull
    c.fillStyle = bone;
    c.fillRect(-6, -31, 12, 11);
    c.fillStyle = boneDark;
    c.fillRect(-5, -22, 10, 2);
    c.fillStyle = isDead ? '#636e72' : '#ff4757';
    c.fillRect(-4, -28, 3, 3);
    c.fillRect(1, -28, 3, 3);

    // Sword
    c.fillStyle = isHit ? '#ffffff' : '#bdc3c7';
    if (isAtk) {
      c.fillRect(8, -22, 12, 3);
      c.fillStyle = '#f39c12';
      c.fillRect(7, -24, 2, 7);
    } else {
      c.fillRect(8, -27, 3, 13);
      c.fillStyle = '#f39c12';
      c.fillRect(6, -16, 7, 2);
    }

    // Shield (glows gold when guarding)
    c.fillStyle = this.isGuarding ? '#f1c40f' : '#576574';
    c.fillRect(-12, -22, 6, 12);
    c.fillStyle = this.isGuarding ? '#fff6d6' : '#8395a7';
    c.fillRect(-11, -20, 4, 8);

    c.restore();
  }
}

export class ShadowMage extends BaseMonster {
  constructor(x, y, cfg) {
    super('shadow_mage', x, y, cfg);
    this.strafeSign = this.id % 2 === 0 ? 1 : -1;
    this.hexX = x;
    this.hexY = y;
    this.castAng = 0;
  }

  updateChaseMovement(dt, dx, dy, dist, ctx) {
    const minD = this.cfg.preferredMinDist || 86;
    const maxD = this.cfg.preferredMaxDist || 158;
    const baseAng = Math.atan2(dy, dx);
    let moveAng = baseAng;
    if (dist < minD) {
      moveAng = baseAng + Math.PI + this.strafeSign * 0.45;
    } else if (dist <= maxD) {
      moveAng = baseAng + this.strafeSign * (Math.PI * 0.52);
    } else {
      moveAng = baseAng + this.strafeSign * 0.25;
    }
    this.moveWithCollision(Math.cos(moveAng), Math.sin(moveAng), this.cfg.chaseSpeed, dt, ctx);
    if (dist > 0.01) {
      this.facingX = dx / dist;
      this.facingY = dy / dist;
    }
  }

  chooseAttack(dist, ctx) {
    if (dist > this.cfg.attackRange) return null;
    if (Math.random() < 0.58) {
      this.castAng = Math.atan2(ctx.hero.y - 6 - this.y, ctx.hero.x - this.x);
      return {
        kind: 'void_bolts',
        telegraphSec: 0.58,
        durationSec: 0.22,
        cooldownSec: this.cfg.cooldownSec
      };
    }
    this.hexX = ctx.hero.x;
    this.hexY = ctx.hero.y;
    return {
      kind: 'hex_zone',
      telegraphSec: 0.78,
      durationSec: 0.24,
      cooldownSec: this.cfg.cooldownSec + 0.2
    };
  }

  drawTelegraph(c) {
    if (!this.currentAttack) return;
    const frac = Math.max(0, Math.min(1, 1 - this.stateTimer / (this.currentAttack.telegraphSec || 0.6)));
    c.save();
    if (this.currentAttack.kind === 'void_bolts') {
      const sx = Math.round(this.x);
      const sy = Math.round(this.y - 10);
      const ex = Math.round(sx + Math.cos(this.castAng) * 95);
      const ey = Math.round(sy + Math.sin(this.castAng) * 95);
      c.strokeStyle = `rgba(187, 107, 217, ${0.45 + frac * 0.45})`;
      c.lineWidth = 1.5;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(ex, ey);
      c.stroke();
      c.setLineDash([]);
    } else {
      const tx = Math.round(this.hexX);
      const ty = Math.round(this.hexY);
      c.fillStyle = `rgba(155, 89, 182, ${0.14 + frac * 0.22})`;
      c.strokeStyle = `rgba(224, 86, 253, ${0.55 + frac * 0.45})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(tx, ty, 28, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(tx, ty, Math.max(4, Math.round(frac * 28)), 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  onAttackStart(ctx) {
    if (!this.currentAttack) return;
    if (this.currentAttack.kind === 'void_bolts') {
      const spreads = [-0.18, 0, 0.18];
      spreads.forEach((off) => {
        const ang = this.castAng + off;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        ctx.projectiles.push(
          new BattleProjectile({
            x: this.x + dx * 10,
            y: this.y - 10 + dy * 8,
            vx: dx * 155,
            vy: dy * 155,
            radius: 4,
            damage: this.cfg.damage,
            maxDist: 205,
            color: '#9b59b6',
            core: '#f5c6ff',
            onHitPlayer: (hx, hy, worldCtx) => {
              worldCtx.vfx?.spawn('shadow/dark-explosion', {
                x: Math.round(hx),
                y: Math.round(hy),
                seed: ((Math.random() * 9999) | 0) + 1
              });
              worldCtx.damageHero(this.cfg.damage, dx * 95, dy * 95);
            }
          })
        );
      });
    } else {
      ctx.vfx?.spawn(
        'shadow/hex-sigil',
        { x: Math.round(this.hexX), y: Math.round(this.hexY), seed: ((Math.random() * 9999) | 0) + 1 },
        { layer: 'back' }
      );
      ctx.vfx?.spawn('shadow/dark-explosion', {
        x: Math.round(this.hexX),
        y: Math.round(this.hexY),
        seed: ((Math.random() * 9999) | 0) + 1
      });
      ctx.playSound?.('explode');
      const dHero = Math.hypot(ctx.hero.x - this.hexX, ctx.hero.y - this.hexY);
      if (dHero <= 30) {
        const nx = dHero > 0.01 ? (ctx.hero.x - this.hexX) / dHero : 0;
        const ny = dHero > 0.01 ? (ctx.hero.y - this.hexY) / dHero : 1;
        ctx.damageHero(this.cfg.damage, nx * 120, ny * 120);
      }
    }
  }

  drawProceduralSprite(c, animState, t) {
    const isDead = animState === 'death';
    const isHit = animState === 'hit';
    const isAtk = animState === 'attack';
    const floatY = isDead ? 4 : Math.round(Math.sin(t * 4.5) * 2) - 2;
    const flip = this.facingX < -0.15 ? -1 : 1;

    c.save();
    c.scale(flip, isDead ? -1 : 1);
    c.translate(0, isDead ? 10 : floatY);

    // Cloak
    c.fillStyle = isHit ? '#ffffff' : '#2c1847';
    c.fillRect(-8, -22, 16, 19);
    c.fillStyle = isHit ? '#ffffff' : '#4a2575';
    c.fillRect(-6, -20, 12, 14);
    c.fillStyle = isHit ? '#ffffff' : '#8e44ad';
    c.fillRect(-2, -18, 4, 12);

    // Hood & glowing eyes
    c.fillStyle = isHit ? '#ffffff' : '#1b0e2e';
    c.fillRect(-7, -32, 14, 11);
    c.fillStyle = isDead ? '#636e72' : '#e056fd';
    c.fillRect(-4, -27, 2, 2);
    c.fillRect(2, -27, 2, 2);

    // Staff & pulsing orb
    c.fillStyle = '#5c3c24';
    c.fillRect(9, -28, 2, 24);
    c.fillStyle = isAtk ? '#ffffff' : '#e056fd';
    c.fillRect(7, -33, 6, 6);
    c.fillStyle = '#f5c6ff';
    c.fillRect(9, -31, 2, 2);

    c.restore();
  }
}

export class ExplosiveShroom extends BaseMonster {
  constructor(x, y, cfg) {
    super('explosive_shroom', x, y, cfg);
    this.exploded = false;
  }

  chooseAttack(dist) {
    if (dist <= this.cfg.attackRange) {
      return {
        kind: 'fuse_blast',
        telegraphSec: this.cfg.telegraphSec || 0.85,
        durationSec: 0.15,
        cooldownSec: 1.0
      };
    }
    return null;
  }

  drawTelegraph(c) {
    if (!this.currentAttack) return;
    const rMax = this.cfg.blastRadius || 56;
    const frac = Math.max(0, Math.min(1, 1 - this.stateTimer / (this.currentAttack.telegraphSec || 0.85)));
    const px = Math.round(this.x);
    const py = Math.round(this.y - 4);

    c.save();
    c.fillStyle = `rgba(231, 76, 60, ${0.14 + frac * 0.25})`;
    c.strokeStyle = `rgba(255, 71, 87, ${0.6 + frac * 0.4})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(px, py, rMax, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.strokeStyle = '#ffeaa7';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(px, py, Math.max(4, Math.round(frac * rMax)), 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  detonate(ctx) {
    if (this.exploded) return;
    this.exploded = true;
    const blastR = this.cfg.blastRadius || 56;

    ctx.vfx?.spawn('explosions/big-explosion', {
      x: Math.round(this.x),
      y: Math.round(this.y - 4),
      seed: ((Math.random() * 9999) | 0) + 1
    });
    ctx.vfx?.spawn('nature/spore-burst', {
      x: Math.round(this.x),
      y: Math.round(this.y - 6),
      seed: ((Math.random() * 9999) | 0) + 1
    });
    ctx.triggerShake?.(0.28, 3.2);
    ctx.playSound?.('explode');

    const dx = ctx.hero.x - this.x;
    const dy = ctx.hero.y - this.y;
    const dHero = Math.hypot(dx, dy);
    if (dHero <= blastR + 8) {
      const nx = dHero > 0.01 ? dx / dHero : 0;
      const ny = dHero > 0.01 ? dy / dHero : 1;
      ctx.damageHero(this.cfg.damage, nx * 195, ny * 195);
    }

    const ffDmg = this.cfg.friendlyFireDmg || 4;
    for (let i = 0; i < ctx.monsters.length; i++) {
      const other = ctx.monsters[i];
      if (other === this || !other.isAlive()) continue;
      const odx = other.x - this.x;
      const ody = other.y - this.y;
      const od = Math.hypot(odx, ody);
      if (od <= blastR + other.radius) {
        const onx = od > 0.01 ? odx / od : 1;
        const ony = od > 0.01 ? ody / od : 0;
        const res = other.takeDamage(ffDmg, onx * 135, ony * 135, false, ctx);
        if (res.hit) {
          ctx.spawnFloatingText?.(other.x, other.y - 24, `🍄 NỔ LAN -${res.dmg}`, '#ff9f43', true);
        }
      }
    }

    if (ctx.hazards.length < 4) {
      ctx.hazards.push(
        new HazardZone({
          x: this.x,
          y: this.y,
          radius: 22,
          duration: 2.8,
          tickSec: 0.75,
          damage: 1,
          applyPoison: true,
          fxId: 'nature/toxic-puddle',
          ctx
        })
      );
    }

    this.hp = 0;
    this.setState('dead', 0.35);
    this.deathTimer = 0.35;
    ctx.grantMonsterKillRewards(this);
  }

  onAttackStart(ctx) {
    this.detonate(ctx);
  }

  drawProceduralSprite(c, animState, t) {
    const isDead = animState === 'death';
    const isHit = animState === 'hit';
    const isTelegraph = this.state === 'telegraph';
    const pulse = isTelegraph ? 1 + Math.sin(t * 26) * 0.14 : 1;
    const flashCap = isTelegraph && Math.floor(t * 16) % 2 === 0;
    const bobY = isDead ? 4 : animState === 'move' ? Math.round(Math.abs(Math.sin(t * 14)) * -2) : 0;

    c.save();
    c.translate(0, isDead ? 10 : bobY);
    c.scale(pulse, isDead ? -1 : pulse);

    // Stem
    c.fillStyle = isHit ? '#ffffff' : '#f5ebd6';
    c.fillRect(-5, -13, 10, 13);
    c.fillStyle = '#2d3436';
    c.fillRect(-3, -10, 2, 2);
    c.fillRect(1, -10, 2, 2);
    c.fillRect(-2, -6, 4, 1);

    // Cap
    c.fillStyle = isHit || flashCap ? '#ffffff' : '#d63031';
    c.fillRect(-10, -23, 20, 11);
    c.fillStyle = isHit || flashCap ? '#ff7675' : '#e17055';
    c.fillRect(-8, -26, 16, 4);
    c.fillStyle = '#ffeaa7';
    c.fillRect(-6, -22, 3, 3);
    c.fillRect(2, -21, 3, 3);
    c.fillRect(-1, -25, 3, 2);

    c.restore();
  }
}

export class StoneDragonBoss extends BaseMonster {
  constructor(x, y, cfg) {
    super('stone_dragon_boss', x, y, cfg);
    this.phase = 1;
    this.attackCounter = 0;
    this.breathAng = 0;
    this.barrageAng = 0;
    this.meteorZones = [];
  }

  onDamaged(amount, isCrit, ctx) {
    this.knockVx *= 0.25;
    this.knockVy *= 0.25;

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      ctx.vfx?.spawn('fire/fire-ring', {
        x: Math.round(this.x),
        y: Math.round(this.y),
        seed: ((Math.random() * 9999) | 0) + 1
      });
      ctx.triggerShake?.(0.35, 3.8);
      ctx.playSound?.('roar');
      ctx.spawnFloatingText?.(this.x, this.y - 44, '🔥 PHA 2: CUỒNG NỘ!', '#ff9f43', true);
      ctx.showToast?.('🐉 Rồng Đá Cổ Đại bước vào PHA 2 CUỒNG NỘ!');

      const dx = ctx.hero.x - this.x;
      const dy = ctx.hero.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 56) {
        ctx.hero.knockVx += (dx / d) * 180;
        ctx.hero.knockVy += (dy / d) * 180;
      }
    }
  }

  updateChaseMovement(dt, dx, dy, dist, ctx) {
    if (dist <= 6) return;
    const mult = this.phase === 2 ? 1.22 : 1.0;
    this.moveWithCollision(dx, dy, this.cfg.chaseSpeed * mult, dt, ctx);
  }

  chooseAttack(dist, ctx) {
    if (dist > 220) return null;
    this.attackCounter += 1;
    const tScale = this.phase === 2 ? 0.84 : 1.0;
    const cScale = this.phase === 2 ? 0.82 : 1.0;

    if (dist <= 76 && (this.attackCounter % 3 === 1 || dist <= 52)) {
      return {
        kind: 'earth_slam',
        telegraphSec: 0.72 * tScale,
        durationSec: 0.3,
        cooldownSec: 1.45 * cScale
      };
    }

    if (this.phase === 2 && this.attackCounter % 4 === 0) {
      this.meteorZones = [
        { x: ctx.hero.x, y: ctx.hero.y },
        { x: ctx.hero.x + (Math.random() - 0.5) * 76, y: ctx.hero.y + (Math.random() - 0.5) * 64 },
        { x: this.x + (Math.random() - 0.5) * 90, y: this.y + 42 + Math.random() * 35 },
        { x: ctx.hero.x - 36 + Math.random() * 72, y: ctx.hero.y + 32 }
      ];
      return {
        kind: 'meteor_ring',
        telegraphSec: 0.85,
        durationSec: 0.28,
        cooldownSec: 1.5
      };
    }

    if (dist <= 155 && this.attackCounter % 2 === 0) {
      this.breathAng = Math.atan2(ctx.hero.y - this.y, ctx.hero.x - this.x);
      return {
        kind: 'fire_breath',
        telegraphSec: 0.68 * tScale,
        durationSec: 0.3,
        cooldownSec: 1.4 * cScale
      };
    }

    this.barrageAng = Math.atan2(ctx.hero.y - 6 - this.y, ctx.hero.x - this.x);
    return {
      kind: 'boulder_barrage',
      telegraphSec: 0.75 * tScale,
      durationSec: 0.25,
      cooldownSec: 1.55 * cScale
    };
  }

  drawTelegraph(c) {
    if (!this.currentAttack) return;
    const px = Math.round(this.x);
    const py = Math.round(this.y - 6);
    const frac = Math.max(0, Math.min(1, 1 - this.stateTimer / (this.currentAttack.telegraphSec || 0.75)));
    c.save();

    if (this.currentAttack.kind === 'earth_slam') {
      c.fillStyle = `rgba(231, 76, 60, ${0.15 + frac * 0.24})`;
      c.strokeStyle = `rgba(255, 71, 87, ${0.65 + frac * 0.35})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(px, py, 70, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (this.currentAttack.kind === 'fire_breath') {
      c.fillStyle = `rgba(230, 126, 34, ${0.18 + frac * 0.25})`;
      c.strokeStyle = '#ff9f43';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px, py);
      c.arc(px, py, 130, this.breathAng - 0.45, this.breathAng + 0.45);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (this.currentAttack.kind === 'boulder_barrage') {
      [-0.24, 0, 0.24].forEach((off) => {
        const a = this.barrageAng + off;
        c.strokeStyle = `rgba(189, 195, 199, ${0.45 + frac * 0.45})`;
        c.lineWidth = 1.5;
        c.setLineDash([4, 3]);
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + Math.cos(a) * 120, py + Math.sin(a) * 120);
        c.stroke();
      });
      c.setLineDash([]);
    } else if (this.currentAttack.kind === 'meteor_ring') {
      this.meteorZones.forEach((pt) => {
        c.fillStyle = `rgba(231, 76, 60, ${0.18 + frac * 0.28})`;
        c.strokeStyle = '#ff6b6b';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(Math.round(pt.x), Math.round(pt.y), 26, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      });
    }

    c.restore();
  }

  onAttackStart(ctx) {
    if (!this.currentAttack) return;
    if (this.currentAttack.kind === 'earth_slam') {
      ctx.vfx?.spawn('impacts/ground-slam', {
        x: Math.round(this.x),
        y: Math.round(this.y),
        seed: ((Math.random() * 9999) | 0) + 1
      });
      ctx.vfx?.spawn('nature/quake', {
        x: Math.round(this.x),
        y: Math.round(this.y),
        seed: ((Math.random() * 9999) | 0) + 1
      });
      ctx.triggerShake?.(0.32, 3.5);
      ctx.playSound?.('explode');

      const dx = ctx.hero.x - this.x;
      const dy = ctx.hero.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= 72) {
        const nx = d > 0.01 ? dx / d : 0;
        const ny = d > 0.01 ? dy / d : 1;
        ctx.damageHero(this.cfg.heavyDamage || 3, nx * 210, ny * 210);
      }
    } else if (this.currentAttack.kind === 'fire_breath') {
      ctx.vfx?.spawn('fire/fire-breath', {
        x: Math.round(this.x + Math.cos(this.breathAng) * 16),
        y: Math.round(this.y - 12 + Math.sin(this.breathAng) * 12),
        flip: Math.cos(this.breathAng) < 0,
        angle: this.breathAng,
        seed: ((Math.random() * 9999) | 0) + 1
      });
      ctx.playSound?.('roar');
      [-0.36, -0.18, 0, 0.18, 0.36].forEach((off) => {
        const a = this.breathAng + off;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        ctx.projectiles.push(
          new BattleProjectile({
            x: this.x + dx * 16,
            y: this.y - 12 + dy * 12,
            vx: dx * 175,
            vy: dy * 175,
            radius: 5,
            damage: this.cfg.damage,
            maxDist: 175,
            color: '#e67e22',
            core: '#ffeaa7',
            onHitPlayer: (hx, hy, worldCtx) => {
              worldCtx.vfx?.spawn('explosions/small-explosion', {
                x: Math.round(hx),
                y: Math.round(hy)
              });
              worldCtx.damageHero(this.cfg.damage, dx * 125, dy * 125);
            }
          })
        );
      });
    } else if (this.currentAttack.kind === 'boulder_barrage') {
      [-0.24, 0, 0.24].forEach((off) => {
        const a = this.barrageAng + off;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const burstBoulder = (hx, hy, worldCtx) => {
          worldCtx.vfx?.spawn('explosions/dirt-explosion', {
            x: Math.round(hx),
            y: Math.round(hy),
            seed: ((Math.random() * 9999) | 0) + 1
          });
        };
        ctx.projectiles.push(
          new BattleProjectile({
            x: this.x + dx * 18,
            y: this.y - 14 + dy * 12,
            vx: dx * 145,
            vy: dy * 145,
            radius: 6,
            damage: this.cfg.damage,
            maxDist: 235,
            color: '#7f8c8d',
            core: '#dcdde1',
            onHitPlayer: (hx, hy, worldCtx) => {
              burstBoulder(hx, hy, worldCtx);
              worldCtx.damageHero(this.cfg.damage, dx * 145, dy * 145);
            },
            onExpire: (hx, hy, worldCtx) => {
              burstBoulder(hx, hy, worldCtx);
            }
          })
        );
      });
    } else if (this.currentAttack.kind === 'meteor_ring') {
      ctx.playSound?.('explode');
      ctx.triggerShake?.(0.3, 3.0);
      let hitOnce = false;
      this.meteorZones.forEach((pt) => {
        ctx.vfx?.spawn('fire/fire-ring', {
          x: Math.round(pt.x),
          y: Math.round(pt.y),
          seed: ((Math.random() * 9999) | 0) + 1
        });
        ctx.vfx?.spawn('explosions/small-explosion', {
          x: Math.round(pt.x),
          y: Math.round(pt.y)
        });
        if (!hitOnce) {
          const d = Math.hypot(ctx.hero.x - pt.x, ctx.hero.y - pt.y);
          if (d <= 28) {
            hitOnce = true;
            const nx = d > 0.01 ? (ctx.hero.x - pt.x) / d : 0;
            const ny = d > 0.01 ? (ctx.hero.y - pt.y) / d : 1;
            ctx.damageHero(this.cfg.heavyDamage || 3, nx * 165, ny * 165);
          }
        }
      });
    }
  }

  onDeath(ctx) {
    ctx.vfx?.spawn('explosions/big-explosion', { x: Math.round(this.x), y: Math.round(this.y - 10) });
    ctx.vfx?.spawn('fire/fire-ring', { x: Math.round(this.x), y: Math.round(this.y) });
    ctx.triggerShake?.(0.45, 4.0);
    ctx.playSound?.('explode');
    super.onDeath(ctx, true);
  }

  drawProceduralSprite(c, animState, t) {
    const isDead = animState === 'death';
    const isHit = animState === 'hit';
    const isMove = animState === 'move';
    const isP2 = this.phase === 2;
    const flap = Math.round(Math.sin(t * (isP2 ? 12 : 7)) * 4);
    const bobY = isDead ? 6 : isMove ? Math.round(Math.abs(Math.sin(t * 9)) * -2) : Math.round(Math.sin(t * 3) * 1);
    const flip = this.facingX < -0.15 ? -1 : 1;

    c.save();
    c.scale(flip, isDead ? -1 : 1);
    c.translate(0, isDead ? 14 : bobY);

    const stoneDark = isHit ? '#ffffff' : '#3d4248';
    const stoneMid = isHit ? '#ffffff' : '#636e72';
    const stoneLight = isHit ? '#ffffff' : '#95a5a6';
    const magma = isP2 ? '#ff4757' : '#ff9f43';

    // Wings
    c.fillStyle = stoneDark;
    c.fillRect(-26, -38 + flap, 14, 16);
    c.fillRect(12, -38 + flap, 14, 16);
    c.fillStyle = stoneMid;
    c.fillRect(-23, -35 + flap, 10, 10);
    c.fillRect(13, -35 + flap, 10, 10);

    // Tail spikes
    c.fillStyle = stoneDark;
    c.fillRect(-22, -12, 10, 6);
    c.fillStyle = magma;
    c.fillRect(-24, -14, 3, 4);

    // Body armor
    c.fillStyle = stoneDark;
    c.fillRect(-15, -34, 30, 26);
    c.fillStyle = stoneMid;
    c.fillRect(-12, -31, 24, 20);
    c.fillStyle = stoneLight;
    c.fillRect(-9, -28, 18, 6);

    // Magma chest cracks
    c.fillStyle = magma;
    c.fillRect(-4, -22, 8, 3);
    c.fillRect(-2, -19, 4, 6);

    // Legs
    c.fillStyle = stoneDark;
    c.fillRect(-12, -9, 8, 9);
    c.fillRect(4, -9, 8, 9);

    // Dragon head & horns
    c.fillStyle = stoneMid;
    c.fillRect(-10, -47, 22, 15);
    c.fillStyle = stoneLight;
    c.fillRect(-12, -53, 5, 8);
    c.fillRect(7, -53, 5, 8);

    // Glowing eyes & maw
    c.fillStyle = isDead ? '#636e72' : magma;
    c.fillRect(-4, -43, 4, 3);
    c.fillRect(4, -43, 4, 3);
    c.fillRect(-4, -36, 10, 2);

    c.restore();
  }
}

export function createBattlefieldMonster(typeKey, x, y, cfg) {
  if (typeKey === 'cave_spider') {
    return new CaveSpider(x, y, cfg);
  }
  if (typeKey === 'skeleton_swordsman') {
    return new SkeletonSwordsman(x, y, cfg);
  }
  if (typeKey === 'shadow_mage') {
    return new ShadowMage(x, y, cfg);
  }
  if (typeKey === 'explosive_shroom') {
    return new ExplosiveShroom(x, y, cfg);
  }
  if (typeKey === 'stone_dragon_boss') {
    return new StoneDragonBoss(x, y, cfg);
  }
  throw new Error(`Monster type not yet unlocked: ${typeKey}`);
}

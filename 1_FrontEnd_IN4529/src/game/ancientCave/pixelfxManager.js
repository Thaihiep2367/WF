// Direct browser ES-module integration of patch-gg/pixelfx
import { createFrame, clearFrame, createFx, composite, actTiming } from './pixelfx/core/index.js';
import * as irisFx from './pixelfx/fx/transitions/iris.js';

import * as swordSlashFx from './pixelfx/fx/melee/sword-slash.js';
import * as spearSweepFx from './pixelfx/fx/melee/spear-sweep.js';
import * as spinSlashFx from './pixelfx/fx/melee/spin-slash.js';
import * as clawSwipeFx from './pixelfx/fx/melee/claw-swipe.js';
import * as hitSparkFx from './pixelfx/fx/impacts/hit-spark.js';
import * as critHitFx from './pixelfx/fx/impacts/crit-hit.js';
import * as bluntHitFx from './pixelfx/fx/impacts/blunt-hit.js';
import * as groundSlamFx from './pixelfx/fx/impacts/ground-slam.js';
import * as parryFx from './pixelfx/fx/impacts/parry.js';
import * as shieldBlockFx from './pixelfx/fx/impacts/shield-block.js';

import * as acidSplashFx from './pixelfx/fx/nature/acid-splash.js';
import * as toxicPuddleFx from './pixelfx/fx/nature/toxic-puddle.js';
import * as boulderFx from './pixelfx/fx/nature/boulder.js';
import * as earthSpikeFx from './pixelfx/fx/nature/earth-spike.js';
import * as quakeFx from './pixelfx/fx/nature/quake.js';
import * as sporeBurstFx from './pixelfx/fx/nature/spore-burst.js';
import * as poisonedFx from './pixelfx/fx/status/poisoned.js';
import * as hasteFx from './pixelfx/fx/status/haste.js';
import * as frostNovaFx from './pixelfx/fx/ice/frost-nova.js';
import * as divineShieldFx from './pixelfx/fx/holy/divine-shield.js';

import * as hexSigilFx from './pixelfx/fx/shadow/hex-sigil.js';
import * as voidOrbFx from './pixelfx/fx/shadow/void-orb.js';
import * as darkExplosionFx from './pixelfx/fx/shadow/dark-explosion.js';
import * as magicMissileFx from './pixelfx/fx/projectiles/magic-missile.js';

import * as smallExplosionFx from './pixelfx/fx/explosions/small-explosion.js';
import * as bigExplosionFx from './pixelfx/fx/explosions/big-explosion.js';
import * as dirtExplosionFx from './pixelfx/fx/explosions/dirt-explosion.js';
import * as campfireFx from './pixelfx/fx/fire/campfire.js';
import * as torchFx from './pixelfx/fx/fire/torch.js';
import * as fireBreathFx from './pixelfx/fx/fire/fire-breath.js';
import * as fireRingFx from './pixelfx/fx/fire/fire-ring.js';

import * as spawnPortalFx from './pixelfx/fx/spawn/spawn-portal.js';
import * as poofFx from './pixelfx/fx/spawn/poof.js';
import * as coinDropFx from './pixelfx/fx/spawn/coin-drop.js';
import * as disintegrateFx from './pixelfx/fx/spawn/disintegrate.js';
import * as chestOpenFx from './pixelfx/fx/pickups/chest-open.js';
import * as collectBurstFx from './pixelfx/fx/pickups/collect-burst.js';
import * as firefliesFx from './pixelfx/fx/weather/fireflies.js';
import * as fallingLeavesFx from './pixelfx/fx/weather/falling-leaves.js';

const FX_MODULES = {
  'transitions/iris': irisFx,
  'melee/sword-slash': swordSlashFx,
  'melee/spear-sweep': spearSweepFx,
  'melee/spin-slash': spinSlashFx,
  'melee/claw-swipe': clawSwipeFx,
  'impacts/hit-spark': hitSparkFx,
  'impacts/crit-hit': critHitFx,
  'impacts/blunt-hit': bluntHitFx,
  'impacts/ground-slam': groundSlamFx,
  'impacts/parry': parryFx,
  'impacts/shield-block': shieldBlockFx,
  'nature/acid-splash': acidSplashFx,
  'nature/toxic-puddle': toxicPuddleFx,
  'nature/boulder': boulderFx,
  'nature/earth-spike': earthSpikeFx,
  'nature/quake': quakeFx,
  'nature/spore-burst': sporeBurstFx,
  'status/poisoned': poisonedFx,
  'status/haste': hasteFx,
  'ice/frost-nova': frostNovaFx,
  'holy/divine-shield': divineShieldFx,
  'holy/heal': collectBurstFx,
  'shadow/hex-sigil': hexSigilFx,
  'shadow/void-orb': voidOrbFx,
  'shadow/dark-explosion': darkExplosionFx,
  'projectiles/magic-missile': magicMissileFx,
  'explosions/small-explosion': smallExplosionFx,
  'explosions/big-explosion': bigExplosionFx,
  'explosions/dirt-explosion': dirtExplosionFx,
  'fire/campfire': campfireFx,
  'fire/torch': torchFx,
  'fire/fire-breath': fireBreathFx,
  'fire/fire-ring': fireRingFx,
  'spawn/spawn-portal': spawnPortalFx,
  'spawn/poof': poofFx,
  'spawn/coin-drop': coinDropFx,
  'spawn/disintegrate': disintegrateFx,
  'pickups/chest-open': chestOpenFx,
  'pickups/collect-burst': collectBurstFx,
  'weather/fireflies': firefliesFx,
  'weather/falling-leaves': fallingLeavesFx
};

export function createPixelFXManager() {
  let activeTransition = null;
  const actorCache = new Map();

  function buildActorFromImage(img, targetW = 34, targetH = 41, cacheKey = '') {
    if (!img || !img.complete || img.naturalWidth <= 0) return null;
    const fullKey = `${cacheKey || img.src}_${targetW}x${targetH}`;
    if (actorCache.has(fullKey)) return actorCache.get(fullKey);

    const off = document.createElement('canvas');
    off.width = targetW;
    off.height = targetH;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.imageSmoothingEnabled = false;
    octx.clearRect(0, 0, targetW, targetH);
    octx.drawImage(img, 0, 0, targetW, targetH);

    const raw = octx.getImageData(0, 0, targetW, targetH).data;
    const maskData = new Uint8Array(targetW * targetH);
    const pixels = new Uint32Array(targetW * targetH);

    for (let i = 0; i < targetW * targetH; i++) {
      const j = i * 4;
      const a = raw[j + 3];
      if (a > 40) {
        maskData[i] = 1;
        const r = raw[j];
        const g = raw[j + 1];
        const b = raw[j + 2];
        pixels[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      }
    }

    const actor = {
      mask: { w: targetW, h: targetH, data: maskData },
      pixels,
      x: -Math.floor(targetW / 2),
      y: -targetH,
      w: targetW,
      h: targetH,
      k: 2,
      head: [0, -targetH],
      chest: [0, -Math.round(targetH * 0.6)]
    };
    actorCache.set(fullKey, actor);
    return actor;
  }

  function cancelTransition() {
    if (activeTransition) {
      if (activeTransition.rafId) cancelAnimationFrame(activeTransition.rafId);
      if (activeTransition.canvas) {
        const ctx = activeTransition.canvas.getContext('2d');
        ctx?.clearRect(0, 0, activeTransition.canvas.width, activeTransition.canvas.height);
        activeTransition.canvas.style.display = 'none';
      }
      activeTransition = null;
    }
  }

  function playIrisTransition({
    canvas,
    focusXNorm = 0.5,
    focusYNorm = 0.5,
    onMidpoint = null,
    onComplete = null
  } = {}) {
    if (!canvas) {
      onMidpoint?.();
      onComplete?.();
      return;
    }

    cancelTransition();

    const W = 320;
    const H = 180;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const frame = createFrame(W, H);
    const img = new ImageData(W, H);
    const fxX = Math.max(16, Math.min(W - 16, Math.round(focusXNorm * W)));
    const fxY = Math.max(16, Math.min(H - 16, Math.round(focusYNorm * H)));

    const fx = createFx(irisFx, {
      focus: [fxX, fxY],
      color: '#0e0b12',
      seed: ((Date.now() % 9973) + 1) | 0
    });

    canvas.style.display = 'block';

    const job = {
      canvas,
      rafId: null,
      midpointFired: false,
      lastTime: performance.now()
    };
    activeTransition = job;

    function step(now) {
      if (activeTransition !== job) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - job.lastTime) / 1000));
      job.lastTime = now;

      fx.update(dt);
      clearFrame(frame);
      fx.draw(frame);
      composite(frame, img.data, null);
      ctx.putImageData(img, 0, 0);

      if (!job.midpointFired && fx.t >= 1.05) {
        job.midpointFired = true;
        if (onMidpoint) {
          try {
            onMidpoint();
          } catch (err) {
            console.error('Transition midpoint error:', err);
          }
        }
      }

      if (fx.done()) {
        if (!job.midpointFired && onMidpoint) {
          job.midpointFired = true;
          onMidpoint();
        }
        ctx.clearRect(0, 0, W, H);
        canvas.style.display = 'none';
        activeTransition = null;
        onComplete?.();
        return;
      }

      job.rafId = requestAnimationFrame(step);
    }

    job.rafId = requestAnimationFrame(step);
  }

  function createBattleVFXLayer(w = 320, h = 180) {
    let width = Math.max(64, w | 0);
    let height = Math.max(64, h | 0);

    function makeLayerBuffer() {
      const frame = createFrame(width, height);
      const imgData = new ImageData(width, height);
      const offCanvas = document.createElement('canvas');
      offCanvas.width = width;
      offCanvas.height = height;
      const offCtx = offCanvas.getContext('2d');
      offCtx.imageSmoothingEnabled = false;
      return { frame, imgData, offCanvas, offCtx };
    }

    let backBuf = makeLayerBuffer();
    let frontBuf = makeLayerBuffer();
    const entries = [];

    return {
      resize(nw, nh) {
        const rw = Math.max(64, nw | 0);
        const rh = Math.max(64, nh | 0);
        if (rw === width && rh === height) return;
        width = rw;
        height = rh;
        backBuf = makeLayerBuffer();
        frontBuf = makeLayerBuffer();
      },
      spawn(id, opts = {}, extra = {}) {
        const mod = FX_MODULES[id];
        if (!mod) {
          console.warn('Missing pixelfx module:', id);
          return null;
        }
        const fx = createFx(mod, opts);
        const entry = {
          id,
          fx,
          layer: extra.layer || 'front',
          screenSpace: Boolean(extra.screenSpace),
          onComplete: extra.onComplete || null
        };
        entries.push(entry);
        return entry;
      },
      remove(entry) {
        const idx = entries.indexOf(entry);
        if (idx !== -1) entries.splice(idx, 1);
      },
      clear() {
        entries.length = 0;
      },
      update(dt) {
        for (let i = entries.length - 1; i >= 0; i--) {
          const e = entries[i];
          e.fx.update(dt);
          if (e.fx.done()) {
            entries.splice(i, 1);
            e.onComplete?.();
          }
        }
      },
      renderLayer(targetCtx, layerName, camX, camY) {
        if (entries.length === 0) return;

        const ox = Math.round(camX);
        const oy = Math.round(camY);
        const buf = layerName === 'back' ? backBuf : frontBuf;

        let drewAny = false;
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const wantsLayer =
            e.layer === 'both' ||
            e.layer === layerName ||
            (layerName === 'front' && !e.layer);
          if (!wantsLayer) continue;

          if (!drewAny) {
            clearFrame(buf.frame);
            drewAny = true;
          }
          buf.frame.ox = e.screenSpace ? 0 : ox;
          buf.frame.oy = e.screenSpace ? 0 : oy;
          if (layerName === 'back' && e.layer === 'back') {
            e.fx.draw(buf.frame);
          } else {
            e.fx.draw(buf.frame, e.layer === 'both' ? layerName : undefined);
          }
        }

        if (!drewAny) return;
        composite(buf.frame, buf.imgData.data, null);
        buf.offCtx.putImageData(buf.imgData, 0, 0);
        targetCtx.drawImage(buf.offCanvas, 0, 0);
      },
      getCount() {
        return entries.length;
      }
    };
  }

  return {
    isTransitioning: () => activeTransition !== null,
    playIrisTransition,
    cancelTransition,
    getModule: (id) => FX_MODULES[id] || null,
    getActTiming(id) {
      const mod = FX_MODULES[id];
      if (!mod || !mod.act) return null;
      try {
        return actTiming(mod);
      } catch (_) {
        return null;
      }
    },
    getActHits(id) {
      const mod = FX_MODULES[id];
      if (!mod || !mod.act || !Array.isArray(mod.act.hits)) return [];
      return mod.act.hits.map((h) => ({
        t: h.t ?? 0,
        freeze: h.stop ?? h.freeze ?? 0,
        shake: h.shake ?? 0,
        amp: h.amp ?? 0,
        push: h.push ?? 0
      }));
    },
    createEffect(id, opts = {}) {
      const mod = FX_MODULES[id];
      if (!mod) throw new Error(`Unknown pixelfx module: ${id}`);
      return createFx(mod, opts);
    },
    buildActorFromImage,
    createBattleVFXLayer
  };
}

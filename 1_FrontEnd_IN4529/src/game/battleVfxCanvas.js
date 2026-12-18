// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] battleVfxCanvas.js — Sân Khấu 10 Màn Multi-Wave
// Render 60fps PixelFX Engine:
// - Cận chiến (Melee): Hero / Quái lao sát mục tiêu theo cung nhảy + bóng mờ ->
//   tung hiệu ứng PixelFX riêng -> bật về vị trí ban đầu!
// - Tầm xa (Ranged): Giật lùi / tụ phép tại chỗ -> phóng đạn xoay đúng góc bay /
//   tia laser nối liền mục tiêu -> hiệu ứng nổ tác động khi chạm đích!
// - Rung màn hình nhẹ (Screen Shake) + hạt tia lửa/bụi pixel 60fps!
// ============================================================================
import { ROLES, PET_MAP, heroSpritePath, heroWalkFramePath, EFFECT_GUIDE } from '../data/gameCatalog';
import { renderRoleDomainBackdrop } from './roleUltimateVfx';

// Bảng ánh xạ đầy đủ thư viện PixelFX trong public/assets/Effect/Combat/
// mode: 'travel' (bay xoay hướng từ nguồn -> đích) | 'beam' (tia nối liền nguồn -> đích) | 'impact' (nổ tại đích)
export const VFX_FILES = {
  spear_thrust:         { img: '/assets/Effect/Combat/Spear-sweep/spear-sweep.png',                         json: '/assets/Effect/Combat/Spear-sweep/spear-sweep.json', rotate: -14, mode: 'impact' },
  arrow_original:       { img: '/assets/Effect/Combat/Arrow/arrow-original.png',                            json: '/assets/Effect/Combat/Arrow/arrow-origin.json', autoRotate: true, mode: 'travel', trailColor: '#fde68a' },
  arrow_green:          { img: '/assets/Effect/Combat/Arrow/arrow-toxic-green.png',                         json: '/assets/Effect/Combat/Arrow/arrow-toxic-green.json', autoRotate: true, mode: 'travel', trailColor: '#4ade80' },
  double_slash:         { img: '/assets/Effect/Combat/Sword slash/sword-slash-arcane-violet.png',           json: '/assets/Effect/Combat/Sword slash/sword-slash-arcane-violet.json', mode: 'impact' },
  sword_pink:           { img: '/assets/Effect/Combat/Sword slash/sword-slash-neon-pink.png',               json: '/assets/Effect/Combat/Sword slash/sword-slash-neon-pink.json', mode: 'impact' },
  sword_gold:           { img: '/assets/Effect/Combat/Sword slash/sword-slash-golden-hour.png',             json: '/assets/Effect/Combat/Sword slash/sword-slash-golden-hour.json', mode: 'impact' },
  sword_slash_blue:     { img: '/assets/Effect/Combat/Sword slash/sword-slash-glacial-blue.png',            json: '/assets/Effect/Combat/Sword slash/sword-slash-glacial-blue.json', mode: 'impact' },
  sword_slash_green:    { img: '/assets/Effect/Combat/Sword slash/sword-slash-toxic-green.png',             json: '/assets/Effect/Combat/Sword slash/sword-slash-toxic-green.json', mode: 'impact' },
  shield_block:         { img: '/assets/Effect/Combat/Shield/shield-block.png',                             json: '/assets/Effect/Combat/Shield/shield-block.json', mode: 'impact' },
  fireball:             { img: '/assets/Effect/Combat/Fire/fireball.png',                                   json: '/assets/Effect/Combat/Fire/fireball.json', autoRotate: true, usePivot: true, mode: 'travel', trailColor: '#fb923c' },
  fire_breath:          { img: '/assets/Effect/Combat/Fire/fire-breath.png',                                json: '/assets/Effect/Combat/Fire/fire-breath.json', mode: 'beam' },
  fire_breath_blue:     { img: '/assets/Effect/Combat/Fire/fire-breath-glacial-blue.png',                   json: '/assets/Effect/Combat/Fire/fire-breath-glacial-blue.json', mode: 'beam' },
  fire_tornado:         { img: '/assets/Effect/Combat/Fire/fire-tornado.png',                               json: '/assets/Effect/Combat/Fire/fire-tornado.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  fire_tornado_blue:    { img: '/assets/Effect/Combat/Fire/fire-tornado-glacial-blue.png',                  json: '/assets/Effect/Combat/Fire/fire-tornado-glacial-blue.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  campfire:             { img: '/assets/Effect/Combat/Fire/campfire.png',                                   json: '/assets/Effect/Combat/Fire/campfire.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  brazier:              { img: '/assets/Effect/Combat/Fire/brazier.png',                                    json: '/assets/Effect/Combat/Fire/brazier.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  chain_lightning:      { img: '/assets/Effect/Combat/Lightning-strike/chain-lightning.png',                json: '/assets/Effect/Combat/Lightning-strike/chain-lightning.json', mode: 'beam' },
  lightning_strike:     { img: '/assets/Effect/Combat/Lightning-strike/lightning-strike.png',               json: '/assets/Effect/Combat/Lightning-strike/lightning-strike.json', mode: 'impact' },
  lightning_violet:     { img: '/assets/Effect/Combat/Lightning-strike/lightning-strike-arcane-violet.png', json: '/assets/Effect/Combat/Lightning-strike/lightning-strike-arcane-violet.json', mode: 'impact' },
  lightning_pink:       { img: '/assets/Effect/Combat/Lightning-strike/lightning-strike-neon-pink.png',     json: '/assets/Effect/Combat/Lightning-strike/lightning-strike-neon-pink.json', mode: 'impact' },
  zap_hit:              { img: '/assets/Effect/Combat/Lightning-strike/zap-hit.png',                        json: '/assets/Effect/Combat/Lightning-strike/zap-hit.json', mode: 'impact' },
  thunderclap:          { img: '/assets/Effect/Combat/Lightning-strike/thunderclap.png',                    json: '/assets/Effect/Combat/Lightning-strike/thunderclap.json', mode: 'impact' },
  charge_up:            { img: '/assets/Effect/Combat/Lightning-strike/charge-up.png',                      json: '/assets/Effect/Combat/Lightning-strike/charge-up.json', mode: 'impact' },
  heal_aoe:             { img: '/assets/Effect/Combat/Heal/heal-aoe.png',                                   json: '/assets/Effect/Combat/Heal/heal-aoe.json', mode: 'impact' },
  angel_revive:         { img: '/assets/Effect/Combat/Heal/heal-aoe.png',                                   json: '/assets/Effect/Combat/Heal/heal-aoe.json', mode: 'impact' },
  ice_lance:            { img: '/assets/Effect/Combat/Frost/ice-lance.png',                                 json: '/assets/Effect/Combat/Frost/ice-lance.json', autoRotate: true, mode: 'travel', trailColor: '#7dd3fc' },
  ice_spikes:           { img: '/assets/Effect/Combat/Frost/ice-spikes.png',                                json: '/assets/Effect/Combat/Frost/ice-spikes.json', mode: 'impact' },
  ice_shatter:          { img: '/assets/Effect/Combat/Frost/ice-shatter.png',                               json: '/assets/Effect/Combat/Frost/ice-shatter.json', mode: 'impact' },
  icicle_fall:          { img: '/assets/Effect/Combat/Frost/icicle-fall.png',                               json: '/assets/Effect/Combat/Frost/icicle-fall.json', mode: 'impact' },
  frost_breath:         { img: '/assets/Effect/Combat/Frost/frost-breath.png',                              json: '/assets/Effect/Combat/Frost/frost-breath.json', mode: 'impact' },
  frost_nova_blue:      { img: '/assets/Effect/Combat/Frost/frost-nova-glacial-blue.png',                   json: '/assets/Effect/Combat/Frost/frost-nova-glacial-blue.json', mode: 'impact' },
  snowflake_burst:      { img: '/assets/Effect/Combat/Frost/snowflake-burst.png',                           json: '/assets/Effect/Combat/Frost/snowflake-burst.json', mode: 'impact' },
  blizzard_vortex:      { img: '/assets/Effect/Combat/Frost/blizzard-vortex.png',                           json: '/assets/Effect/Combat/Frost/blizzard-vortex.json', mode: 'impact' },
  arcane_missiles:      { img: '/assets/Effect/Combat/Arcane/arcane-missiles.png',                          json: '/assets/Effect/Combat/Arcane/arcane-missiles.json', autoRotate: true, mode: 'travel', trailColor: '#c084fc' },
  arcane_missiles_blue: { img: '/assets/Effect/Combat/Arcane/arcane-missiles-glacial-blue.png',             json: '/assets/Effect/Combat/Arcane/arcane-missiles-glacial-blue.json', autoRotate: true, mode: 'travel', trailColor: '#38bdf8' },
  arcane_missiles_gold: { img: '/assets/Effect/Combat/Arcane/arcane-missiles-golden-hour.png',              json: '/assets/Effect/Combat/Arcane/arcane-missiles-golden-hour.json', autoRotate: true, mode: 'travel', trailColor: '#fde047' },
  arcane_missiles_pink: { img: '/assets/Effect/Combat/Arcane/arcane-missiles-neon-pink.png',                json: '/assets/Effect/Combat/Arcane/arcane-missiles-neon-pink.json', autoRotate: true, mode: 'travel', trailColor: '#f472b6' },
  arcane_missiles_green:{ img: '/assets/Effect/Combat/Arcane/arcane-missiles-toxic-green.png',              json: '/assets/Effect/Combat/Arcane/arcane-missiles-toxic-green.json', autoRotate: true, mode: 'travel', trailColor: '#4ade80' },
  arcane_beam:          { img: '/assets/Effect/Combat/Arcane/arcane-beam.png',                              json: '/assets/Effect/Combat/Arcane/arcane-beam.json', mode: 'beam' },
  arcane_beam_blue:     { img: '/assets/Effect/Combat/Arcane/arcane-beam-glacial-blue.png',                 json: '/assets/Effect/Combat/Arcane/arcane-beam-glacial-blue.json', mode: 'beam' },
  arcane_beam_gold:     { img: '/assets/Effect/Combat/Arcane/arcane-beam-golden-hour.png',                  json: '/assets/Effect/Combat/Arcane/arcane-beam-golden-hour.json', mode: 'beam' },
  arcane_beam_pink:     { img: '/assets/Effect/Combat/Arcane/arcane-beam-neon-pink.png',                    json: '/assets/Effect/Combat/Arcane/arcane-beam-neon-pink.json', mode: 'beam' },
  arcane_beam_green:    { img: '/assets/Effect/Combat/Arcane/arcane-beam-toxic-green.png',                  json: '/assets/Effect/Combat/Arcane/arcane-beam-toxic-green.json', mode: 'beam' },
  ground_slam:          { img: '/assets/Effect/Combat/Ground-slam/ground-slam.png',                         json: '/assets/Effect/Combat/Ground-slam/ground-slam.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  small_explosion:      { img: '/assets/Effect/Combat/Explosion/small-explosion.png',                       json: '/assets/Effect/Combat/Explosion/small-explosion.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  plasma_explosion:     { img: '/assets/Effect/Combat/Explosion/plasma-explosion.png',                      json: '/assets/Effect/Combat/Explosion/plasma-explosion.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  nuke:                 { img: '/assets/Effect/Combat/Nuke/nuke.png',                                       json: '/assets/Effect/Combat/Nuke/nuke.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  smoke_bomb:           { img: '/assets/Effect/Combat/Smoke/smoke-bomb.png',                                json: '/assets/Effect/Combat/Smoke/smoke-bomb.json', mode: 'impact' },
  implosion:            { img: '/assets/Effect/Combat/Implosion/implosion.png',                             json: '/assets/Effect/Combat/Implosion/implosion.json', mode: 'impact' },
  meteor:               { img: '/assets/Effect/Combat/Fire/meteor.png',                                     json: '/assets/Effect/Combat/Fire/meteor.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  meteor_blue:          { img: '/assets/Effect/Combat/Fire/meteor-glacial-blue.png',                        json: '/assets/Effect/Combat/Fire/meteor-glacial-blue.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  meteor_green:         { img: '/assets/Effect/Combat/Fire/meteor-toxic-green.png',                         json: '/assets/Effect/Combat/Fire/meteor-toxic-green.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  meteor_purple:        { img: '/assets/Effect/Combat/Fire/meteor-arcane-violet.png',                       json: '/assets/Effect/Combat/Fire/meteor-arcane-violet.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  toxic_puddle:         { img: '/assets/Effect/Combat/Toxic/toxic-puddle.png',                              grid: [4, 2], mode: 'impact' },
  rain_blue:            { img: '/assets/Effect/Combat/Rain/rain-glacial-blue.png',                          json: '/assets/Effect/Combat/Rain/rain-glacial-blue.json', mode: 'impact' },
  coin_spin:            { img: '/assets/Effect/Combat/Coin/coin-spin.png',                                  json: '/assets/Effect/Combat/Coin/coin-spin.json', mode: 'impact' },
  slash_wipe:           { img: '/assets/Effect/Combat/Transitions/slash-wipe.png',                          json: '/assets/Effect/Combat/Transitions/slash-wipe.json', mode: 'fullscreen' },
  star_iris:            { img: '/assets/Effect/Combat/Transitions/star-iris.png',                           json: '/assets/Effect/Combat/Transitions/star-iris.json', mode: 'fullscreen' },
  iris_open:            { img: '/assets/Effect/Combat/Transitions/iris.png',                                json: '/assets/Effect/Combat/Transitions/iris.json', mode: 'fullscreen' },
  spawn_portal:         { img: '/assets/Effect/Combat/Spawn/spawn-portal.png',                              json: '/assets/Effect/Combat/Spawn/spawn-portal.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  victory_confetti:     { img: '/assets/Effect/Combat/Victory/confetti.png',                                json: '/assets/Effect/Combat/Victory/confetti.json', mode: 'fullscreen' },
  victory_chest:        { img: '/assets/Effect/Combat/Victory/chest-open.png',                              json: '/assets/Effect/Combat/Victory/chest-open.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  quest_complete:       { img: '/assets/Effect/Combat/Victory/quest-complete.png',                          json: '/assets/Effect/Combat/Victory/quest-complete.json', mode: 'impact' },
  shatter_wipe:         { img: '/assets/Effect/Combat/Defeat/shatter-wipe.png',                             json: '/assets/Effect/Combat/Defeat/shatter-wipe.json', mode: 'fullscreen' },
  soul_rise:            { img: '/assets/Effect/Combat/Defeat/soul-rise.png',                                json: '/assets/Effect/Combat/Defeat/soul-rise.json', usePivot: true, anchor: 'feet', mode: 'impact' },
  itch_fire_burst:      { img: '/assets/Effect/Combat/Itch/itch-fire-burst.png',                            json: '/assets/Effect/Combat/Itch/itch-fire-burst.json', mode: 'impact' },
  // --- SPELLSPARK CC0 PIXEL COMBAT VFX (PackMoi -> public/assets/Effect/Spellspark/) ---
  ss_hit_spark:         { img: '/assets/Effect/Spellspark/hit_spark_strip8.png',                            grid: [8, 1], mode: 'impact' },
  ss_hit_star:          { img: '/assets/Effect/Spellspark/hit_star_strip8.png',                             grid: [8, 1], mode: 'impact' },
  ss_slash_arc:         { img: '/assets/Effect/Spellspark/slash_arc_strip8.png',                            grid: [8, 1], mode: 'impact' },
  ss_explosion:         { img: '/assets/Effect/Spellspark/explosion_small_strip10.png',                     grid: [10, 1], mode: 'impact' },
  ss_fireball:          { img: '/assets/Effect/Spellspark/fireball_strip6.png',                             grid: [6, 1], autoRotate: true, mode: 'travel', trailColor: '#fb923c' },
  ss_lightning:         { img: '/assets/Effect/Spellspark/lightning_bolt_strip8.png',                       grid: [8, 1], mode: 'impact' },
  ss_magic_circle:      { img: '/assets/Effect/Spellspark/magic_circle_strip12.png',                        grid: [12, 1], anchor: 'feet', mode: 'impact' },
  ss_heal_plus:         { img: '/assets/Effect/Spellspark/heal_plus_strip12.png',                           grid: [12, 1], mode: 'impact' },
  ss_poof:              { img: '/assets/Effect/Spellspark/poof_strip10.png',                                grid: [10, 1], mode: 'impact' },
  ss_pickup_burst:      { img: '/assets/Effect/Spellspark/pickup_burst_strip8.png',                         grid: [8, 1], mode: 'impact' },
  ss_smoke_rise:        { img: '/assets/Effect/Spellspark/smoke_rise_strip12.png',                          grid: [12, 1], mode: 'impact' },
  ss_sparkle:           { img: '/assets/Effect/Spellspark/sparkle_strip8.png',                              grid: [8, 1], mode: 'impact' },
  // --- OGA COMBAT PIXEL EXPLOSION (12 frames) ---
  oga_explosion:        { img: '/assets/Effect/OGA_CombatVFX/pixel_explosion/Explosion_2.png',              grid: [12, 1], mode: 'impact' },
  // --- KENNEY PARTICLES ADDITIVE OVERLAYS (Sóng xung kích, lóe sáng Crit, Pháp trận!) ---
  kp_shockwave:         { img: '/assets/Effect/KenneyParticles/circle_05.png',                              additive: true, growFade: true, mode: 'impact' },
  kp_flare:             { img: '/assets/Effect/KenneyParticles/flare_01.png',                               additive: true, growFade: true, mode: 'impact' },
  kp_magic:             { img: '/assets/Effect/KenneyParticles/magic_05.png',                               additive: true, spinFade: true, mode: 'impact' },
  kp_slash:             { img: '/assets/Effect/KenneyParticles/slash_02.png',                               additive: true, growFade: true, mode: 'impact' },
};

const imgPool = new Map();
const jsonPool = new Map();

function loadImg(src) {
  if (!src) return null;
  if (!imgPool.has(src)) {
    const im = new Image();
    im.src = src;
    imgPool.set(src, im);
  }
  const im = imgPool.get(src);
  return im.complete && im.naturalWidth > 0 ? im : null;
}

function loadJsonData(src) {
  if (!src) return null;
  if (!jsonPool.has(src)) {
    jsonPool.set(src, { loading: true, frames: null, pivot: null, frameSize: null });
    fetch(src).then(r => r.json()).then(d => {
      const pfx = d?.meta?.pixelfx;
      jsonPool.set(src, {
        loading: false,
        frames: Array.isArray(d.frames) ? d.frames : [],
        pivot: Array.isArray(pfx?.pivot) ? pfx.pivot : null,
        frameSize: Array.isArray(pfx?.frameSize) ? pfx.frameSize : null,
      });
    }).catch(() => jsonPool.set(src, { loading: false, frames: [], pivot: null, frameSize: null }));
  }
  return jsonPool.get(src);
}

function loadJsonFrames(src) {
  return loadJsonData(src)?.frames || null;
}

/** Vẽ ngọn lửa thiêu đốt (burning) khớp đúng tỉ lệ & vị trí chân của model Hero / Quái */
function drawBurningFlameOnModel(ctx, cx, footY, modelSize, nowMs) {
  const def = VFX_FILES.campfire;
  const im = loadImg(def.img);
  const data = loadJsonData(def.json);
  if (!im || !data?.frames?.length) return;
  const fi = Math.floor(nowMs / 42) % data.frames.length;
  const fr = data.frames[fi].frame;
  const dw = modelSize * 1.18;
  const dh = dw * (fr.h / Math.max(1, fr.w));
  const pxNorm = data.pivot && data.frameSize ? data.pivot[0] / data.frameSize[0] : 0.5;
  const pyNorm = data.pivot && data.frameSize ? data.pivot[1] / data.frameSize[1] : 0.88;
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.drawImage(im, fr.x, fr.y, fr.w, fr.h, cx - dw * pxNorm, footY - dh * pyNorm, dw, dh);
  ctx.restore();
}

const effectIconByKey = Object.fromEntries(EFFECT_GUIDE.map(e => [e.key, e.icon]));

/** Nạp trước toàn bộ sprite VFX & icon Buff/Debuff ngay khi vào Hang (không bao giờ mất hiệu ứng đòn đầu!) */
export function preloadBattleVfx() {
  Object.values(VFX_FILES).forEach(def => {
    loadImg(def.img);
    if (def.json) loadJsonFrames(def.json);
  });
  EFFECT_GUIDE.forEach(ef => loadImg(ef.icon));
}

/** Tính toán vị trí động (dx, dy), giãn-nén (scaleX, scaleY), góc nghiêng (rot) & bóng mờ 60fps */
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutExpo(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t); }
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

const IDLE_MOTION = { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rot: 0, phase: 'idle', afterimages: [], auraColor: null };

export function evalActorAnim(anim, nowMs) {
  if (!anim) return IDLE_MOTION;
  const elapsed = nowMs - anim.startMs;
  if (elapsed < 0) return IDLE_MOTION;

  if (anim.type === 'dash') {
    const dashMs = anim.dashMs || 220;
    const holdMs = anim.holdMs || 220;
    const retMs = anim.returnMs || 230;
    const total = dashMs + holdMs + retMs;
    if (elapsed >= total) return IDLE_MOTION;

    const dirSign = anim.toDx >= 0 ? 1 : -1;
    const arc = anim.arcHeight || 18;
    const windupMs = Math.min(48, dashMs * 0.22);

    // Pha 0: Nhún người lấy đà (Anticipation crouch)
    if (elapsed < windupMs) {
      const wt = elapsed / windupMs;
      const pull = Math.sin(wt * Math.PI) * -11 * dirSign;
      return {
        dx: pull,
        dy: Math.sin(wt * Math.PI) * 3,
        scaleX: 1 + 0.14 * wt,
        scaleY: 1 - 0.15 * wt,
        rot: -0.11 * dirSign * wt,
        phase: 'windup',
        afterimages: [],
        auraColor: null,
      };
    }

    // Pha 1: Lao bùng nổ theo cung parabol + giãn thân + 3 bóng mờ tốc biến!
    if (elapsed < dashMs) {
      const t = (elapsed - windupMs) / Math.max(1, dashMs - windupMs);
      const e = easeOutExpo(t);
      const dx = anim.toDx * e;
      const dy = anim.toDy * e - Math.sin(t * Math.PI) * arc;
      const stretch = Math.sin(t * Math.PI);
      const afterimages = anim.trailColor
        ? [0.11, 0.22, 0.34].map((lag, i) => {
            const lt = Math.max(0, t - lag);
            const le = easeOutExpo(lt);
            return {
              dx: anim.toDx * le,
              dy: anim.toDy * le - Math.sin(lt * Math.PI) * arc,
              alpha: 0.42 - i * 0.12,
            };
          })
        : [];
      return {
        dx, dy,
        scaleX: 1 + 0.18 * stretch,
        scaleY: 1 - 0.12 * stretch,
        rot: 0.18 * dirSign * stretch,
        phase: 'dash',
        afterimages,
        auraColor: null,
      };
    }

    // Pha 2: Chém / đánh dứt khoát (Strike impact & follow-through)
    if (elapsed < dashMs + holdMs) {
      const ht = (elapsed - dashMs) / holdMs;
      const strikeKick = Math.sin(ht * Math.PI) * 14 * dirSign;
      const slashSwing = Math.sin(ht * Math.PI) * 0.24 * dirSign;
      const impactSquash = Math.sin(ht * Math.PI);
      return {
        dx: anim.toDx + strikeKick,
        dy: anim.toDy,
        scaleX: 1 + 0.10 * impactSquash,
        scaleY: 1 - 0.08 * impactSquash,
        rot: slashSwing,
        phase: 'hold',
        afterimages: [],
        auraColor: null,
      };
    }

    // Pha 3: Bật nhảy lộn về chỗ cũ + nhún tiếp đất êm ái!
    const rt = (elapsed - dashMs - holdMs) / retMs;
    const re = 1 - easeInOutQuad(rt);
    const dx = anim.toDx * re;
    const dy = anim.toDy * re - Math.sin(rt * Math.PI) * (arc * 0.78);
    const land = rt > 0.80 ? Math.sin(((rt - 0.80) / 0.20) * Math.PI) : 0;
    return {
      dx, dy,
      scaleX: 1 + 0.12 * land,
      scaleY: 1 - 0.12 * land,
      rot: -0.14 * dirSign * Math.sin(rt * Math.PI),
      phase: 'return',
      afterimages: [],
      auraColor: null,
    };
  }

  if (anim.type === 'recoil') {
    const dur = anim.durationMs || 320;
    if (elapsed >= dur) return IDLE_MOTION;
    const t = elapsed / dur;
    const k = Math.sin(t * Math.PI);
    const dirSign = (anim.toDx || -18) <= 0 ? 1 : -1;
    return {
      dx: (anim.toDx || -18) * k,
      dy: (anim.toDy || -4) * k,
      scaleX: 1 - 0.11 * k,
      scaleY: 1 + 0.12 * k,
      rot: -0.14 * dirSign * k,
      phase: 'recoil',
      afterimages: [],
      auraColor: anim.auraColor || null,
    };
  }

  if (anim.type === 'cast') {
    const dur = anim.durationMs || 460;
    if (elapsed >= dur) return IDLE_MOTION;
    const t = elapsed / dur;
    const env = Math.sin(t * Math.PI);
    const lift = env * 13;
    const hover = Math.sin(t * Math.PI * 3) * 2.5 * env;
    return {
      dx: hover,
      dy: -lift,
      scaleX: 1 - 0.06 * env,
      scaleY: 1 + 0.09 * env,
      rot: Math.sin(t * Math.PI * 2) * 0.05 * env,
      phase: 'cast',
      afterimages: [],
      auraColor: anim.auraColor || '#a855f7',
    };
  }

  // MỚI: Giật lùi & chao đảo khi trúng đòn đánh (Knockback & Hit Stagger!)
  if (anim.type === 'knockback') {
    const dur = anim.durationMs || 320;
    if (elapsed >= dur) return IDLE_MOTION;
    const t = elapsed / dur;
    const dirSign = anim.dirSign ?? 1; // +1 đẩy sang phải (Quái trúng đòn), -1 đẩy sang trái (Hero trúng đòn)
    const power = anim.power || 20;
    const decay = Math.pow(1 - t, 1.75);
    const kick = Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * decay;
    const jitter = Math.sin(t * Math.PI * 7) * 3.5 * decay;
    return {
      dx: dirSign * power * kick + jitter,
      dy: -Math.sin(t * Math.PI) * 6 * decay,
      scaleX: 1 - 0.14 * decay,
      scaleY: 1 + 0.14 * decay,
      rot: dirSign * 0.22 * decay,
      phase: 'knockback',
      afterimages: [],
      auraColor: null,
    };
  }

  return IDLE_MOTION;
}

/** Trả về danh sách mã hiệu ứng đang hoạt động dưới chân 1 con quái */
export function getMonsterEffectKeys(m) {
  const mEffects = [];
  if (m.taunt) mEffects.push('taunt');
  if (m.stealth) mEffects.push('stealth');
  if (m.flying) mEffects.push('flying');
  if (m.armor > 0) mEffects.push('shield');
  if (m.maxDmgPerHit > 0) mEffects.push('crystal_barrier');
  if (m.thorns) mEffects.push('thorns_buff');
  if (m.healer) mEffects.push('regen');
  if (m.lifesteal) mEffects.push('lifesteal');
  if (m.bomb) mEffects.push('self_destruct');
  if (m.maxTimer === 1) mEffects.push('rapid_strike');
  if (m.pierceScarecrow) mEffects.push('pierce_scarecrow');
  if (m.shuffleTiles) mEffects.push('shuffle_tiles');
  if (m.burning) mEffects.push('burning');
  if (m.frozen) mEffects.push('frozen');
  if (m.acid) mEffects.push('acid');
  if (m.paralyzed) mEffects.push('paralyzed');
  if (m.stunned) mEffects.push('stunned');
  if (m.armorBroken) mEffects.push('armor_break');
  if (m.boss && m.hp <= 10) mEffects.push('cursed');
  return mEffects;
}

/** Tính vùng bấm (hitbox) của mọi icon Buff/Debuff dưới chân Hero & Quái để click mở popup giải thích! */
export function getStatusIconHitboxes(w, h, state) {
  const boxes = [];
  const sz = 22;
  const gap = 4;

  const pushRow = (cx, y, keys, ownerName) => {
    if (!keys || !keys.length) return;
    const totalW = keys.length * sz + (keys.length - 1) * gap;
    keys.forEach((k, i) => {
      boxes.push({
        x: cx - totalW / 2 + i * (sz + gap) - 2,
        y: y - 2,
        w: sz + 4,
        h: sz + 4,
        key: k,
        ownerName,
      });
    });
  };

  // Hitbox dưới chân Hero (tại vị trí gốc)
  const hx = w * 0.28;
  const hy = h * 0.62;
  const heroSize = Math.min(78, h * 0.28);
  pushRow(hx, hy + heroSize * 0.62, state.heroEffects || [], 'Anh Hùng');

  // Hitbox dưới chân từng Quái đang sống
  const positions = getMonsterPositions((state.monsters || []).length, w, h);
  (state.monsters || []).forEach((m, idx) => {
    if (!m.alive) return;
    const pos = positions[idx] || { x: w * 0.7, y: hy };
    const mSize = m.boss ? Math.min(126, h * 0.44) : Math.min(76, h * 0.27);
    pushRow(pos.x, pos.y + mSize * 0.58, getMonsterEffectKeys(m), m.name);
  });

  return boxes;
}

/** Tính tọa độ (x, y) cho từng quái bên phải sân đấu để đứng vững trên nền hang (không chạm rìa đen) */
export function getMonsterPositions(count, w, h) {
  const baseY = h * 0.62;
  if (count === 1) return [{ x: w * 0.70, y: baseY }];
  if (count === 2) return [{ x: w * 0.61, y: baseY - 12 }, { x: w * 0.77, y: baseY + 14 }];
  if (count === 3) return [{ x: w * 0.56, y: baseY - 16 }, { x: w * 0.69, y: baseY + 14 }, { x: w * 0.81, y: baseY - 8 }];
  return [
    { x: w * 0.54, y: baseY - 20 }, { x: w * 0.65, y: baseY + 18 },
    { x: w * 0.75, y: baseY - 16 }, { x: w * 0.84, y: baseY + 14 }
  ];
}

/** Vẽ 1 frame Sân Khấu Chiến Đấu lên Canvas 2D */
export function renderBattleCanvas(ctx, w, h, state, nowMs) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  // Hiệu ứng rung màn hình pixel khi ăn đòn mạnh / Chí Mạng / Nổ / Boss
  let shakeX = 0, shakeY = 0;
  if (state.shakeUntil && state.shakeUntil > nowMs) {
    const p = Math.min(1, (state.shakeUntil - nowMs) / 240);
    const amp = (state.shakePower || 5) * p;
    shakeX = Math.round((Math.random() - 0.5) * 2 * amp);
    shakeY = Math.round((Math.random() - 0.5) * 2 * amp);
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. Nền hang HD riêng của từng màn (hoặc biến đổi sang LÃNH ĐỊA TUYỆT KỸ khi kích hoạt!)
  const baseHx = w * 0.28;
  const baseHy = h * 0.62;
  const heroSize = Math.min(78, h * 0.28);
  const floorY = baseHy + heroSize * 0.48;
  const domainActive = state.domainFx && nowMs >= state.domainFx.startMs && nowMs <= state.domainFx.startMs + state.domainFx.durationMs;

  const bg = loadImg(state.bgSrc);
  if (bg) {
    const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
    const dw = bg.naturalWidth * scale;
    const dh = bg.naturalHeight * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(bg, dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(18, 11, 7, 0.18)';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#2a1d15';
    ctx.fillRect(0, 0, w, h);
  }

  // 1b. KHAI TRIỂN LÃNH ĐỊA (DOMAIN EXPANSION — phong cách Họa Quyển Thủy Mặc / Vực Cổ!)
  if (domainActive) {
    renderDomainBackdrop(ctx, w, h, floorY, state.domainFx, nowMs);
  }

  // 1c. ĐỒNG ĐỘI CO-OP TRONG ĐỘI HÌNH (Vẽ toàn bộ người chơi cùng vào trận xếp lớp gọn bên trái!)
  const coopTeammates = Array.isArray(state.coopTeammates) ? state.coopTeammates : [];
  if (coopTeammates.length > 0) {
    const formationOffsets = [
      { dx: -heroSize * 1.15, dy: -heroSize * 0.56 },
      { dx: -heroSize * 0.82, dy: heroSize * 0.58 },
      { dx: -heroSize * 1.75, dy: 0 },
    ];
    coopTeammates.forEach((tm, idx) => {
      const off = formationOffsets[idx % formationOffsets.length];
      const tx = Math.max(heroSize * 0.65, baseHx + off.dx) + (tm.lungePx || 0);
      const ty = Math.max(heroSize * 0.85, Math.min(h - heroSize * 0.7, baseHy + off.dy));
      const tmSize = Math.round(heroSize * 0.92);
      const tmBob = tm.alive !== false ? Math.sin(nowMs / 250 + idx * 1.4) * 2.2 : 0;

      ctx.save();
      if (tm.alive === false) ctx.globalAlpha = 0.42;

      // Vòng sáng vàng nổi bật khi đang tới lượt đồng đội này đánh!
      if (tm.isActiveTurn && tm.alive !== false) {
        const pulse = 0.65 + 0.35 * Math.sin(nowMs / 170);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.ellipse(tx, ty + tmSize * 0.44, tmSize * 0.52, tmSize * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Bóng đổ dưới chân đồng đội
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + tmSize * 0.46, tmSize * 0.38, tmSize * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      const tmRole = ROLES[tm.role] ? tm.role : 'Farmer';
      const tmImg = loadImg(heroSpritePath(tmRole, 'east'));
      if (tmImg) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmImg, Math.round(tx - tmSize / 2), Math.round(ty - tmSize / 2 + tmBob), tmSize, tmSize);
      }

      // Bảng tên đồng đội + Vương miện Host / Đang đánh
      const tmLabel = `${tm.isHost ? '👑 ' : ''}${tm.displayName || 'Bạn'}${tm.alive === false ? ' 💀' : ''}`;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const lw = ctx.measureText(tmLabel).width + 12;
      const ly = ty - tmSize * 0.54 + tmBob;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fillRect(tx - lw / 2, ly - 11, lw, 15);
      ctx.strokeStyle = tm.isActiveTurn ? '#fbbf24' : '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tx - lw / 2, ly - 11, lw, 15);
      ctx.fillStyle = tm.isActiveTurn ? '#fef08a' : '#e0f2fe';
      ctx.fillText(tmLabel, tx, ly);
      ctx.restore();
    });
  }

  // 2. HERO (Bên trái — lao sát mục tiêu nếu cận chiến, tụ phép/giật lùi nếu tầm xa!)
  const heroMotion = evalActorAnim(state.heroAnim, nowMs);
  const hx = baseHx + heroMotion.dx + (state.heroLungePx || 0);
  const hy = baseHy + heroMotion.dy;
  const heroBob = heroMotion.phase === 'idle' ? Math.sin(nowMs / 260) * 2.5 : 0;

  // Vòng sáng vàng dưới chân Hero khi đang tới lượt của bản thân trong Co-op
  if (state.myIsActiveTurn) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(nowMs / 170);
    ctx.beginPath();
    ctx.ellipse(baseHx, baseHy + heroSize * 0.46, heroSize * 0.54, heroSize * 0.17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Vòng sáng tụ phép tầm xa dưới chân Hero
  if (heroMotion.auraColor) {
    ctx.save();
    ctx.strokeStyle = heroMotion.auraColor;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(baseHx, baseHy + heroSize * 0.44, heroSize * 0.55, heroSize * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Bóng đổ mềm dưới chân Hero (trượt theo X, giữ mặt đất!)
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(hx, baseHy + heroSize * 0.48, heroSize * 0.42, heroSize * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nếu là Nông Dân & Bù Nhìn Rơm còn HP -> vẽ Bù Nhìn Rơm Pixel 16-bit đứng che ngay vị trí gốc!
  if (state.role === 'Farmer' && state.scarecrowHp > 0) {
    drawPixelScarecrow(ctx, baseHx + heroSize * 0.56, baseHy + heroSize * 0.44, state.scarecrowHp, nowMs);
  }

  // 2b. THÚ CƯNG ĐỒNG HÀNH TRONG HANG (đứng ngay bên cạnh Hero, biết lao lên cào/phóng phép hỗ trợ!)
  const petDef = state.activePet ? PET_MAP[state.activePet] : null;
  if (petDef) {
    const petBaseX = baseHx - heroSize * 0.88;
    const petBaseY = baseHy + heroSize * 0.24;
    const petMotion = evalActorAnim(state.petAnim, nowMs);
    const px = petBaseX + petMotion.dx;
    const py = petBaseY + petMotion.dy;
    const petBob = petMotion.phase === 'idle' ? Math.sin(nowMs / 210 + 1.1) * 2.2 : 0;
    const petSize = Math.round(heroSize * 0.62);

    // Vòng sáng khi thú cưng đang tung chiêu hỗ trợ chủ
    if (petMotion.auraColor) {
      ctx.save();
      ctx.strokeStyle = petMotion.auraColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(px, py + petSize * 0.36, petSize * 0.58, petSize * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bóng đổ mềm dưới chân thú cưng
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(px, petBaseY + petSize * 0.36, petSize * 0.36, petSize * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    const petSheet = loadImg(petDef.sheet);
    if (petSheet) {
      // row 2 = walk_right (lao tới quái / đối mặt quái), row 3 = walk_left (bật về), row 4 = idle
      const isDash = petMotion.phase === 'dash' || petMotion.phase === 'hold';
      const isRet = petMotion.phase === 'return';
      const pRow = isRet ? 3 : (isDash ? 2 : 2);
      const pCol = (isDash || isRet)
        ? (Math.floor(nowMs / 85) % 4)
        : (Math.floor(nowMs / 320) % 2) * 2; // đứng nhịp nhún hướng phải nhìn về phía quái
      const petBreathe = petMotion.phase === 'idle' ? Math.sin(nowMs / 300 + 0.8) * 0.04 : 0;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py + petSize * 0.36 + petBob);
      ctx.rotate(petMotion.rot || 0);
      ctx.scale((petMotion.scaleX || 1) - petBreathe * 0.6, (petMotion.scaleY || 1) + petBreathe);
      ctx.drawImage(
        petSheet,
        pCol * 16, pRow * 16, 16, 16,
        Math.round(-petSize / 2), Math.round(-petSize * 0.86),
        petSize, petSize,
      );
      ctx.restore();
    }

    // Nhãn nhỏ tên thú cưng dưới chân
    ctx.save();
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    const label = `🐾 ${petDef.nameVi}`;
    const lw = Math.ceil(ctx.measureText(label).width) + 10;
    const lx = Math.round(petBaseX - lw / 2);
    const ly = Math.round(petBaseY + petSize * 0.48);
    if (state.petBuffed) {
      const auraPulse = 0.62 + 0.32 * Math.sin(nowMs / 170);
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = auraPulse;
      ctx.beginPath();
      ctx.ellipse(petBaseX, petBaseY + petSize * 0.34, petSize * 0.56, petSize * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 9px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✨ HƯNG PHẤN', petBaseX, petBaseY - petSize * 0.52);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(24, 14, 8, 0.84)';
    ctx.fillRect(lx, ly, lw, 14);
    ctx.strokeStyle = state.petBuffed ? '#fde047' : (petDef.accent || '#f59e0b');
    ctx.lineWidth = 1.2;
    ctx.strokeRect(lx, ly, lw, 14);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(label, petBaseX, ly + 10);
    ctx.restore();
  }

  // Đổi hướng sprite sang east.png (quay thẳng mặt về phía Quái bên phải!) & phát animation Walking khi lao tới!
  const heroDir = 'east';
  const isHeroRunning = heroMotion.phase === 'dash' || heroMotion.phase === 'return';
  const heroRoleDef = ROLES[state.role];
  const rotHeroImg = loadImg(heroSpritePath(state.role, heroDir)) || loadImg(heroSpritePath(state.role, 'south-east'));
  let heroImg = rotHeroImg;
  let heroDrawSize = heroSize;
  if (isHeroRunning && heroRoleDef?.walkFrames) {
    const wDir = heroMotion.phase === 'return' ? 'west' : 'east';
    const fi = Math.floor(nowMs / 65) % heroRoleDef.walkFrames;
    const walkImg = loadImg(heroWalkFramePath(state.role, wDir, fi));
    if (walkImg) {
      heroImg = walkImg;
      const basePx = (rotHeroImg && rotHeroImg.naturalWidth > 0) ? rotHeroImg.naturalWidth : 32;
      if (walkImg.naturalWidth > basePx) {
        heroDrawSize = heroSize * (walkImg.naturalWidth / basePx);
      }
    }
  }

  // Bóng mờ (afterimage) khi Sát Thủ / Cận chiến tốc biến lao tới!
  if (heroImg && heroMotion.afterimages.length > 0) {
    heroMotion.afterimages.forEach((ai) => {
      ctx.save();
      ctx.globalAlpha = ai.alpha;
      ctx.filter = 'brightness(1.4) hue-rotate(240deg)';
      ctx.drawImage(heroImg, baseHx + ai.dx - heroDrawSize / 2, baseHy + ai.dy - heroDrawSize / 2, heroDrawSize, heroDrawSize);
      ctx.restore();
    });
  }

  if (heroImg) {
    const heroBreathe = heroMotion.phase === 'idle' ? Math.sin(nowMs / 340) * 0.032 : 0;
    ctx.save();
    if (state.heroFlashUntil > nowMs) ctx.filter = 'brightness(2.5) saturate(2)';
    ctx.translate(hx, hy + heroDrawSize * 0.45 + heroBob);
    ctx.rotate(heroMotion.rot || 0);
    ctx.scale((heroMotion.scaleX || 1) - heroBreathe * 0.65, (heroMotion.scaleY || 1) + heroBreathe);
    ctx.drawImage(heroImg, -heroDrawSize / 2, -heroDrawSize * 0.95, heroDrawSize, heroDrawSize);
    ctx.restore();
  }

  // KHIÊN NĂNG LƯỢNG HÌNH VÒNG CUNG (LINH THUẪN) TRƯỚC MẶT HERO KHI CÓ KHIÊN THÁNH / KHIÊN MAI RÙA!
  if ((state.holyShield || 0) > 0) {
    drawCurvedEnergyShield(ctx, hx + heroSize * 0.42, hy + 2, heroSize * 0.56, 1, '#fde047', '#f59e0b', state.holyShield, nowMs);
  }

  // Nếu Hero đang bị Thiêu Đốt (Burning) -> vẽ ngọn lửa bám khớp chân & thân model Hero!
  if (state.heroBurn) {
    drawBurningFlameOnModel(ctx, hx, hy + heroSize * 0.44 + heroBob, heroSize, nowMs);
  }

  // THANH MÁU HP TRÊN ĐẦU HERO (đồng bộ trực quan với thanh máu quái vật!)
  const heroHp = Math.max(0, state.heroHp ?? 0);
  const heroMaxHp = Math.max(1, state.heroMaxHp ?? 1);
  const heroRatio = Math.max(0, Math.min(1, heroHp / heroMaxHp));
  const hBarW = 74;
  const hBarY = baseHy - heroSize * 0.58;
  ctx.fillStyle = '#24140d';
  ctx.fillRect(baseHx - hBarW / 2 - 2, hBarY - 2, hBarW + 4, 10);
  ctx.fillStyle = heroRatio > 0.5 ? '#3ec954' : (heroRatio > 0.25 ? '#f59e0b' : '#ef4444');
  ctx.fillRect(baseHx - hBarW / 2, hBarY, Math.round(hBarW * heroRatio), 6);
  ctx.fillStyle = '#fff4d2';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  const shieldLabel = (state.holyShield || 0) > 0 ? `  [S:${state.holyShield}]` : '';
  ctx.fillText(`HP ${heroHp}/${heroMaxHp}${shieldLabel}`, baseHx, hBarY - 6);

  // ICON BUFF / DEBUFF NGAY DƯỚI CHÂN HERO (tại vị trí gốc để dễ bấm!)
  drawStatusRow(ctx, baseHx, baseHy + heroSize * 0.62, state.heroEffects || []);

  // 3. ĐỘI HÌNH QUÁI VẬT (Bên phải — cận chiến lao sát Hero, tầm xa tụ lực & phóng đạn!)
  const positions = getMonsterPositions(state.monsters.length, w, h);
  state.monsters.forEach((m, idx) => {
    if (!m.alive) return;
    const pos = positions[idx] || { x: w * 0.72, y: baseHy };
    const mobMotion = evalActorAnim(m.anim, nowMs);
    const mx = pos.x + mobMotion.dx - (m.lungePx || 0);
    const my = pos.y + mobMotion.dy;
    const mSize = m.boss ? Math.min(126, h * 0.44) : Math.min(76, h * 0.27);
    const flyDriftX = (mobMotion.phase === 'idle' && m.flying) ? Math.sin(nowMs / 520 + idx * 1.9) * 5.5 : 0;
    const bob = mobMotion.phase === 'idle' ? Math.sin(nowMs / 240 + idx * 1.4) * (m.flying ? 8.5 : 2.2) : 0;
    const mobBreathe = (mobMotion.phase === 'idle' && !m.flying) ? Math.sin(nowMs / 310 + idx * 1.5) * 0.036 : 0;
    const drawMx = mx + flyDriftX;

    // Vòng tụ lực tầm xa dưới chân quái
    if (mobMotion.auraColor) {
      ctx.save();
      ctx.strokeStyle = mobMotion.auraColor;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + mSize * 0.42, mSize * 0.56, mSize * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bóng đổ dưới chân Quái (tự thu nhỏ khi quái bay cao hoặc bật nhảy!)
    const heightScale = Math.max(0.55, 1 - Math.max(0, -(mobMotion.dy + bob)) / 95);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(drawMx, pos.y + mSize * 0.45, mSize * 0.42 * heightScale, mSize * 0.13 * heightScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tâm ngắm chọn mục tiêu 100% PIXEL (khung góc vàng nhấp nháy)
    if (idx === state.targetIdx) {
      drawPixelTargetBrackets(ctx, drawMx, my + bob, mSize * 0.56, mSize * 0.56, nowMs);
    }

    // Vẽ sprite Quái (có giãn-nén, nghiêng góc lao/knockback & bóng mờ tốc biến!)
    const mImg = loadImg(m.img);
    const frames = m.json ? loadJsonFrames(m.json) : null;
    if (mImg) {
      const mobFaceDir = m.faceLeft ? 1 : -1; // Ảnh gốc quái quay phải -> lật ngang (-1) để quay mặt sang trái đối đầu trực diện Hero!
      const drawMobSprite = (drawX, drawY, alphaMul = 1, tint = false, useTransform = true) => {
        ctx.save();
        ctx.translate(drawX, drawY + mSize * 0.44);
        if (useTransform) {
          ctx.rotate(mobMotion.rot || 0);
          ctx.scale(mobFaceDir * ((mobMotion.scaleX || 1) - mobBreathe * 0.6), (mobMotion.scaleY || 1) + mobBreathe);
        } else {
          ctx.scale(mobFaceDir, 1);
        }
        ctx.globalAlpha = (m.stealth ? 0.28 : 1) * alphaMul;
        if (m.flashUntil > nowMs && !tint) ctx.filter = 'brightness(3)';
        else if (tint) ctx.filter = 'brightness(1.5) saturate(1.8)';

        if (frames && frames.length > 0) {
          const fi = Math.floor(nowMs / 45) % frames.length;
          const fr = frames[fi].frame;
          ctx.drawImage(mImg, fr.x, fr.y, fr.w, fr.h, -mSize * 0.65, -mSize * 1.04, mSize * 1.3, mSize * 1.2);
        } else {
          ctx.drawImage(mImg, -mSize / 2, -mSize * 0.94, mSize, mSize);
        }
        ctx.restore();
      };

      if (mobMotion.afterimages.length > 0) {
        mobMotion.afterimages.forEach((ai) => {
          drawMobSprite(pos.x + ai.dx, pos.y + ai.dy, ai.alpha, true, false);
        });
      }
      drawMobSprite(drawMx, my + bob, 1, false, true);
    }

    // KHIÊN NĂNG LƯỢNG HÌNH VÒNG CUNG TRƯỚC QUÁI CÓ GIÁP (Linh Thuẫn bảo hộ!)
    if ((m.armor || 0) > 0) {
      drawCurvedEnergyShield(
        ctx,
        mx - mSize * 0.46,
        my + bob,
        mSize * 0.52,
        -1,
        m.boss ? '#fb923c' : '#38bdf8',
        m.boss ? '#f59e0b' : '#0284c7',
        m.armor,
        nowMs,
      );
    }

    // Nếu Quái đang bị Thiêu Đốt (Burning) -> vẽ ngọn lửa bám khớp chân & kích thước model Quái!
    if (m.burning) {
      drawBurningFlameOnModel(ctx, mx, my + mSize * 0.42 + bob, mSize, nowMs);
    }

    // Thanh HP + Đồng hồ lượt [Xt] trên đầu quái (bám theo vị trí gốc để dễ nhìn)
    const barW = m.boss ? 96 : 64;
    const barY = pos.y - mSize * 0.58;
    ctx.fillStyle = '#24140d';
    ctx.fillRect(pos.x - barW / 2 - 2, barY - 2, barW + 4, 10);
    ctx.fillStyle = m.boss ? '#f97316' : '#e04646';
    ctx.fillRect(pos.x - barW / 2, barY, Math.max(0, barW * (m.hp / m.maxHp)), 6);

    ctx.fillStyle = '#fff4d2';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${m.hp}/${m.maxHp}  [${m.timer}t]`, pos.x, barY - 6);

    // #1 DỰ BÁO Ý ĐỊNH QUÁI (ENEMY INTENT TELEGRAPH) — nhấp nháy cảnh báo đỏ khi timer === 1!
    let intentText = `⚔️ ${m.dmg} DMG`;
    let intentColor = '#fde047';
    let intentDanger = false;
    if (m.healer) {
      intentText = '💚 HỒI +1';
      intentColor = '#4ade80';
    } else if (m.bomb) {
      intentText = '💣 NỔ 2 AoE';
      intentColor = '#f87171';
      intentDanger = true;
    } else if ((m.code === 'stone_dragon_boss' && m.hp <= 10) || (m.code === 'fire_worm_miniboss' && m.hp <= 6)) {
      intentText = '🔥 BÃO LỬA AoE';
      intentColor = '#fb923c';
      intentDanger = true;
    } else if (m.poison) {
      intentText = `☠️ ${m.dmg}+ĐỘC`;
      intentColor = '#a3e635';
    } else if (m.burn) {
      intentText = `🔥 ${m.dmg}+CHÁY`;
      intentColor = '#fb923c';
    } else if (m.cutSec > 0) {
      intentText = `❄️ ${m.dmg} -${m.cutSec}s`;
      intentColor = '#38bdf8';
    } else if (m.blind || m.hideChar || m.shuffleTiles) {
      intentText = `🌀 ${m.dmg}+BÙA`;
      intentColor = '#c084fc';
    }
    const isImminent = m.timer <= 1;
    const pulseAlert = isImminent ? (0.55 + 0.45 * Math.sin(nowMs / 130)) : 0.86;
    const intentHop = isImminent ? Math.sin(nowMs / 140) * 1.8 : 0;
    ctx.save();
    ctx.font = 'bold 10px monospace';
    const iw = Math.max(58, Math.ceil(ctx.measureText(intentText).width + 12));
    const ix = Math.round(pos.x - iw / 2);
    const iy = Math.round(barY - 35 + intentHop);
    ctx.globalAlpha = pulseAlert;
    ctx.fillStyle = isImminent && (intentDanger || m.dmg >= 2) ? 'rgba(127, 29, 29, 0.94)' : 'rgba(20, 12, 10, 0.88)';
    ctx.fillRect(ix, iy, iw, 16);
    ctx.strokeStyle = isImminent ? '#ef4444' : intentColor;
    ctx.lineWidth = isImminent ? 1.8 : 1.2;
    ctx.strokeRect(ix, iy, iw, 16);
    ctx.fillStyle = intentColor;
    ctx.textAlign = 'center';
    ctx.fillText(intentText, pos.x, iy + 12);
    ctx.restore();

    // ICON HIỆU ỨNG DƯỚI CHÂN QUÁI
    drawStatusRow(ctx, pos.x, pos.y + mSize * 0.58, getMonsterEffectKeys(m));
  });

  // 4. HẠT PIXEL BỤI LAO / TIA LỬA TÁC ĐỘNG (60fps sắc nét)
  (state.particles || []).forEach((pt) => {
    const p = (nowMs - pt.startMs) / pt.durationMs;
    if (p < 0 || p > 1) return;
    const px = pt.x + pt.vx * p;
    const py = pt.y + pt.vy * p + (pt.gravity || 26) * p * p;
    const sz = Math.max(2, Math.round((pt.size || 5) * (1 - p * 0.6)));
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = pt.color || '#fde047';
    ctx.fillRect(Math.round(px - sz / 2), Math.round(py - sz / 2), sz, sz);
    ctx.restore();
  });

  // 5. PHÁT HIỆU ỨNG VFX CHIẾN ĐẤU THẬT TỪ Effect/Combat/ (travel / beam / impact!)
  (state.activeVfx || []).forEach((fx) => {
    const startAt = fx.startMs + (fx.delayMs || 0);
    const progress = (nowMs - startAt) / fx.durationMs;
    if (progress < 0 || progress > 1) return;
    const def = VFX_FILES[fx.vfxKey] || VFX_FILES.fireball;
    const im = loadImg(def.img);
    if (!im) return;

    const mode = fx.modeOverride || def.mode || 'impact';
    const size = Math.max(110, fx.size || 150);

    // Helper vẽ 1 frame từ JSON hoặc Grid
    const drawFrame = (dw, dh) => {
      if (def.json) {
        const frames = loadJsonFrames(def.json);
        if (frames && frames.length > 0) {
          const fi = Math.min(frames.length - 1, Math.floor(progress * frames.length));
          const fr = frames[fi].frame;
          ctx.drawImage(im, fr.x, fr.y, fr.w, fr.h, -dw / 2, -dh / 2, dw, dh);
        }
      } else if (def.grid) {
        const [cols, rows] = def.grid;
        const total = cols * rows;
        const fi = Math.min(total - 1, Math.floor(progress * total));
        const fw = im.naturalWidth / cols;
        const fh = im.naturalHeight / rows;
        ctx.drawImage(im, (fi % cols) * fw, Math.floor(fi / cols) * fh, fw, fh, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      }
    };

    if (mode === 'fullscreen') {
      // HIỆU ỨNG CHUYỂN CẢNH / PHÁO GIẤY PIXELFX PHỦ TOÀN SÂN KHẤU!
      if (def.json) {
        const frames = loadJsonFrames(def.json);
        if (frames && frames.length > 0) {
          const fi = Math.min(frames.length - 1, Math.floor(progress * frames.length));
          const fr = frames[fi].frame;
          ctx.save();
          ctx.drawImage(im, fr.x, fr.y, fr.w, fr.h, 0, 0, w, h);
          ctx.restore();
        }
      }
      return;
    }

    if (mode === 'beam') {
      // TIA LASER / SÉT NỐI LIỀN TỪ NGƯỜI RA ĐÒN TỚI THẲNG MỤC TIÊU!
      const dx = fx.toX - fx.fromX;
      const dy = fx.toY - fx.fromY;
      const dist = Math.max(60, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);
      const midX = (fx.fromX + fx.toX) / 2;
      const midY = (fx.fromY + fx.toY) / 2;
      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(angle);
      drawFrame(dist + 36, Math.max(68, size * 0.58));
      ctx.restore();
      return;
    }

    const isImpact = mode === 'impact';
    const easeP = isImpact ? progress : easeOutCubic(Math.min(1, progress * 1.06));
    const anchorFootY = isImpact && def.anchor === 'feet' ? (fx.footOffset ?? 28) : 0;
    const x = isImpact ? fx.toX : (fx.fromX + (fx.toX - fx.fromX) * easeP);
    const y = (isImpact ? fx.toY : (fx.fromY + (fx.toY - fx.fromY) * easeP)) + anchorFootY;

    // Đuôi hạt ánh sáng cho đạn tầm xa đang bay
    if (!isImpact && def.trailColor) {
      ctx.save();
      for (let t = 1; t <= 4; t++) {
        const tp = Math.max(0, easeP - t * 0.055);
        const tx = fx.fromX + (fx.toX - fx.fromX) * tp;
        const ty = fx.fromY + (fx.toY - fx.fromY) * tp;
        ctx.globalAlpha = 0.55 - t * 0.11;
        ctx.fillStyle = def.trailColor;
        const r = Math.max(3, 9 - t * 1.5);
        ctx.fillRect(Math.round(tx - r / 2), Math.round(ty - r / 2), r, r);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    if (!isImpact && def.autoRotate) {
      const angle = Math.atan2(fx.toY - fx.fromY, fx.toX - fx.fromX);
      ctx.rotate(angle);
    } else {
      if (fx.flip) ctx.scale(-1, 1);
      if (def.rotate) ctx.rotate((def.rotate * Math.PI) / 180);
    }

    // Giữ đúng tỉ lệ khung hình pixel & căn chuẩn pivot PixelFX (đặc biệt hiệu ứng lửa/nổ/thiên thạch!)
    if (def.additive) {
      ctx.globalCompositeOperation = 'lighter';
      if (def.growFade) {
        const sc = 0.45 + easeOutCubic(progress) * 1.15;
        ctx.scale(sc, sc);
        ctx.globalAlpha = Math.max(0, 1 - progress * progress) * 0.88;
      } else if (def.spinFade) {
        ctx.rotate(progress * Math.PI * 1.4);
        const sc = 0.7 + Math.sin(progress * Math.PI) * 0.45;
        ctx.scale(sc, sc);
        ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.85;
      }
      drawFrame(size, size);
    } else if (def.json) {
      const data = loadJsonData(def.json);
      const frames = data?.frames;
      if (frames && frames.length > 0) {
        const fi = Math.min(frames.length - 1, Math.floor(progress * frames.length));
        const fr = frames[fi].frame;
        const aspect = fr.w / Math.max(1, fr.h);
        const dw = aspect >= 1 ? size * 1.15 : size * aspect;
        const dh = aspect >= 1 ? (size * 1.15) / aspect : size;
        const pxNorm = (def.usePivot && data.pivot && data.frameSize) ? (data.pivot[0] / data.frameSize[0]) : 0.5;
        const pyNorm = (def.usePivot && data.pivot && data.frameSize) ? (data.pivot[1] / data.frameSize[1]) : 0.5;
        ctx.drawImage(im, fr.x, fr.y, fr.w, fr.h, -dw * pxNorm, -dh * pyNorm, dw, dh);
      }
    } else if (def.grid) {
      const [cols, rows] = def.grid;
      const fw = im.naturalWidth / cols;
      const fh = im.naturalHeight / rows;
      const aspect = fw / Math.max(1, fh);
      const dw = aspect >= 1 ? size : size * aspect;
      const dh = aspect >= 1 ? size / aspect : size;
      drawFrame(dw, dh);
    } else {
      drawFrame(size, size);
    }
    ctx.restore();
  });

  // 6. SỐ SÁT THƯƠNG / CHỮ CRIT KIỂU « 4! » BAY LÊN
  (state.popTexts || []).forEach((pt) => {
    const dur = pt.style === 'crit' ? 1050 : 950;
    const p = (nowMs - pt.startMs) / dur;
    if (p < 0 || p > 1) return;
    ctx.save();
    if (pt.style === 'crit') {
      const popScale = p < 0.15 ? (0.65 + (p / 0.15) * 0.62) : (p < 0.30 ? (1.27 - ((p - 0.15) / 0.15) * 0.27) : 1.0);
      ctx.globalAlpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
      ctx.translate(pt.x, pt.y - p * 44);
      ctx.scale(popScale, popScale);
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px Silkscreen, monospace';
      const critLabel = `« ${pt.text} »`;
      ctx.fillStyle = '#1b0a04';
      ctx.fillText(critLabel, 2, 2);
      ctx.fillText(critLabel, -1, 1);
      ctx.fillStyle = pt.color || '#fde047';
      ctx.fillText(critLabel, 0, 0);
    } else {
      ctx.globalAlpha = 1 - p;
      ctx.font = 'bold 18px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b0e06';
      ctx.fillText(pt.text, pt.x + 2, pt.y - p * 38 + 2);
      ctx.fillStyle = pt.color || '#ffe066';
      ctx.fillText(pt.text, pt.x, pt.y - p * 38);
    }
    ctx.restore();
  });

  // 6b. BONG BÓNG THOẠI KHIÊU CHIẾN ĐẦU TRẬN (Hero ↔ Boss / Quái dẫn đầu)
  if (state.banter && nowMs >= state.banter.startMs && nowMs <= state.banter.startMs + state.banter.durationMs) {
    const b = state.banter;
    const elapsed = nowMs - b.startMs;
    const p = elapsed / b.durationMs;
    const alpha = p < 0.08 ? p / 0.08 : (p > 0.85 ? (1 - p) / 0.15 : 1);
    const leadIdx = state.monsters.findIndex(m => m.alive && m.boss);
    const mobIdx = leadIdx >= 0 ? leadIdx : state.monsters.findIndex(m => m.alive);
    const mobPos = mobIdx >= 0 ? (positions[mobIdx] || { x: w * 0.72, y: baseHy }) : null;
    if (b.heroText && elapsed >= 0) {
      const chars = Math.min(b.heroText.length, Math.floor(elapsed / 26) + 1);
      drawBattleSpeechBubble(ctx, baseHx, baseHy - heroSize * 0.92, b.heroText.slice(0, chars), alpha);
    }
    if (b.mobText && mobPos && elapsed >= 680) {
      const mChars = Math.min(b.mobText.length, Math.floor((elapsed - 680) / 26) + 1);
      drawBattleSpeechBubble(ctx, mobPos.x, mobPos.y - (state.monsters[mobIdx]?.boss ? 98 : 74), b.mobText.slice(0, mChars), alpha);
    }
  }

  // 6c. BẢNG ĐẾM HIT COMBO • TỔNG DMG GÓC PHẢI SÂN ĐẤU (phong cách @goldenzeroz!)
  if (state.comboHud && state.comboHud.hits > 0 && nowMs - state.comboHud.updatedMs < 6500) {
    const ch = state.comboHud;
    const age = nowMs - ch.updatedMs;
    const alpha = age > 5500 ? Math.max(0, 1 - (age - 5500) / 1000) : 1;
    const punch = age < 140 ? (1 + (1 - age / 140) * 0.22) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    const rx = w - 26;
    const ry = h * 0.34;
    ctx.translate(rx, ry);
    ctx.scale(punch, punch);
    ctx.textAlign = 'right';
    ctx.font = 'italic bold 26px Silkscreen, monospace';
    ctx.fillStyle = '#0f0a06';
    ctx.fillText(`${ch.hits}`, -46 + 2, 2);
    ctx.fillStyle = ch.isCrit ? '#fde047' : '#f8fafc';
    ctx.fillText(`${ch.hits}`, -46, 0);
    ctx.font = 'italic bold 12px Silkscreen, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('HITS', 0, -2);
    // Đường kẻ sáng ngăn cách
    const gradL = ctx.createLinearGradient(-150, 0, 0, 0);
    gradL.addColorStop(0, 'rgba(253, 224, 71, 0)');
    gradL.addColorStop(1, ch.isCrit ? '#facc15' : '#94a3b8');
    ctx.fillStyle = gradL;
    ctx.fillRect(-150, 6, 150, 2);
    ctx.font = 'bold 11px Silkscreen, monospace';
    ctx.fillStyle = ch.isCrit ? '#fbbf24' : '#cbd5e1';
    ctx.fillText(ch.isCrit ? 'HIT COMBO • CRIT!' : (ch.hits >= 4 ? 'LIÊN KÍCH!' : 'HIT COMBO'), 0, 22);
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${ch.totalDmg} TOTAL DMG`, 0, 36);
    ctx.restore();
  }

  // 6d. BANNER TÊN CHIÊU THỨC GÓC DƯỚI-TRÁI (hiện mượt khi tung kỹ năng / thú cưng / tuyệt kỹ!)
  if (state.skillBanner && nowMs >= state.skillBanner.startMs && nowMs <= state.skillBanner.startMs + state.skillBanner.durationMs) {
    const sb = state.skillBanner;
    const elapsed = nowMs - sb.startMs;
    const p = elapsed / sb.durationMs;
    const alpha = p < 0.14 ? p / 0.14 : (p > 0.80 ? (1 - p) / 0.20 : 1);
    const slideX = p < 0.14 ? (1 - p / 0.14) * -28 : 0;
    const bx = 14 + slideX;
    const by = h - 122;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = 'bold 11px Silkscreen, monospace';
    const w1 = ctx.measureText(sb.category || '').width;
    ctx.font = 'bold 12px monospace';
    const w2 = ctx.measureText(sb.title || '').width;
    const bw = Math.max(175, Math.ceil(Math.max(w1, w2)) + 28);
    ctx.fillStyle = 'rgba(14, 12, 18, 0.86)';
    ctx.fillRect(bx, by, bw, 42);
    ctx.fillStyle = sb.accent || '#facc15';
    ctx.fillRect(bx, by, 4, 42);
    ctx.textAlign = 'left';
    ctx.font = 'bold 10px Silkscreen, monospace';
    ctx.fillStyle = sb.accent || '#fde047';
    ctx.fillText(sb.category || 'KỸ NĂNG', bx + 12, by + 16);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(sb.title || '', bx + 12, by + 33);
    ctx.restore();
  }

  // 6e. CHỚP SÁNG HIT-STOP KHI ĐÁNH CHÍ MẠNG / PHÁ GIÁP / TUYỆT KỸ
  if (state.hitStopFlashUntil && state.hitStopFlashUntil > nowMs) {
    const a = Math.min(0.28, ((state.hitStopFlashUntil - nowMs) / 90) * 0.28);
    ctx.fillStyle = `rgba(255, 250, 220, ${a.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 7. BANNER PIXEL CHUYỂN ĐỢT / CHIẾN THẮNG GIỮA SÂN KHẤU
  if (state.stageBanner) {
    const bn = state.stageBanner;
    const elapsed = nowMs - bn.startMs;
    if (elapsed >= 0 && elapsed <= bn.durationMs) {
      const p = elapsed / bn.durationMs;
      const alpha = p < 0.16 ? (p / 0.16) : (p > 0.82 ? (1 - p) / 0.18 : 1);
      const lift = (1 - Math.min(1, p * 4)) * 12;
      const bw = Math.min(w * 0.72, 420);
      const bh = bn.subtitle ? 64 : 44;
      const bx = (w - bw) / 2;
      const by = h * 0.22 - lift;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(20, 13, 9, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = bn.color || '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.strokeStyle = '#3b2413';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px Silkscreen, monospace';
      ctx.fillStyle = '#140c06';
      ctx.fillText(bn.title, w / 2 + 2, by + 28 + 2);
      ctx.fillStyle = bn.color || '#fde047';
      ctx.fillText(bn.title, w / 2, by + 28);
      if (bn.subtitle) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(bn.subtitle, w / 2, by + 49);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawPixelScarecrow(ctx, cx, footY, hp, nowMs) {
  const sway = Math.round(Math.sin(nowMs / 420) * 1.2);
  const x = Math.round(cx + sway);
  const y = Math.round(footY);
  ctx.save();
  // Bóng đổ nhỏ dưới chân cọc gỗ
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cọc gỗ đứng & thanh ngang dang tay
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(x - 3, y - 34, 6, 36);
  ctx.fillStyle = '#7c4a24';
  ctx.fillRect(x - 2, y - 34, 4, 35);
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(x - 17, y - 27, 34, 6);
  ctx.fillStyle = '#8b552b';
  ctx.fillRect(x - 16, y - 26, 32, 4);
  // Chùm rơm vàng ở 2 đầu tay & gấu áo
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x - 19, y - 26, 3, 5);
  ctx.fillRect(x + 16, y - 26, 3, 5);
  ctx.fillRect(x - 8, y - 12, 16, 4);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(x - 7, y - 10, 3, 4);
  ctx.fillRect(x + 4, y - 10, 3, 4);
  // Áo nông dân kẻ đỏ-nâu
  ctx.fillStyle = '#2d160b';
  ctx.fillRect(x - 9, y - 28, 18, 17);
  ctx.fillStyle = '#b93829';
  ctx.fillRect(x - 8, y - 27, 16, 15);
  ctx.fillStyle = '#e05a47';
  ctx.fillRect(x - 6, y - 25, 4, 4);
  ctx.fillRect(x + 2, y - 25, 4, 4);
  ctx.fillRect(x - 6, y - 18, 4, 4);
  ctx.fillRect(x + 2, y - 18, 4, 4);
  // Đầu bao tải bố & mắt nút áo
  ctx.fillStyle = '#3a2210';
  ctx.fillRect(x - 8, y - 41, 16, 13);
  ctx.fillStyle = '#e5c185';
  ctx.fillRect(x - 7, y - 40, 14, 11);
  ctx.fillStyle = '#231309';
  ctx.fillRect(x - 4, y - 36, 2, 2);
  ctx.fillRect(x + 2, y - 36, 2, 2);
  ctx.fillRect(x - 3, y - 32, 6, 1);
  // Nón rơm chóp nhọn viền nâu
  ctx.fillStyle = '#3a2210';
  ctx.fillRect(x - 12, y - 43, 24, 4);
  ctx.fillRect(x - 7, y - 48, 14, 6);
  ctx.fillRect(x - 3, y - 51, 6, 4);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(x - 11, y - 42, 22, 2);
  ctx.fillRect(x - 6, y - 47, 12, 5);
  ctx.fillRect(x - 2, y - 50, 4, 3);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(x - 6, y - 43, 12, 2);
  // Nhãn HP pixel sắc nét trên đỉnh nón
  ctx.fillStyle = 'rgba(24, 14, 8, 0.88)';
  ctx.fillRect(x - 17, y - 65, 34, 12);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 17, y - 65, 34, 12);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`BN:${hp}`, x, y - 56);
  ctx.restore();
}

function drawStatusRow(ctx, cx, y, keys) {
  if (!keys.length) return;
  const sz = 22;
  const gap = 4;
  const totalW = keys.length * sz + (keys.length - 1) * gap;
  keys.forEach((k, i) => {
    const im = loadImg(effectIconByKey[k]);
    const x = cx - totalW / 2 + i * (sz + gap);
    ctx.fillStyle = 'rgba(28,18,12,0.88)';
    ctx.fillRect(x - 1, y - 1, sz + 2, sz + 2);
    ctx.strokeStyle = '#d9a44b';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 1, y - 1, sz + 2, sz + 2);
    if (im) ctx.drawImage(im, x, y, sz, sz);
  });
}

function drawPixelTargetBrackets(ctx, cx, cy, hw, hh, nowMs) {
  const pulse = Math.sin(nowMs / 150) > 0 ? '#ffe066' : '#ff6b6b';
  ctx.fillStyle = pulse;
  const L = 12, T = 3;
  // 4 góc vuông pixel sắc nét tuyệt đối
  ctx.fillRect(cx - hw, cy - hh, L, T); ctx.fillRect(cx - hw, cy - hh, T, L);
  ctx.fillRect(cx + hw - L, cy - hh, L, T); ctx.fillRect(cx + hw - T, cy - hh, T, L);
  ctx.fillRect(cx - hw, cy + hh - T, L, T); ctx.fillRect(cx - hw, cy + hh - L, T, L);
  ctx.fillRect(cx + hw - L, cy + hh - T, L, T); ctx.fillRect(cx + hw - T, cy + hh - L, T, L);
}

/** 1. Vẽ nền KHAI TRIỂN LÃNH ĐỊA (11 Lãnh Địa độc bản cho 11 Chức Vụ trong roleUltimateVfx.js!) */
function renderDomainBackdrop(ctx, w, h, floorY, domainFx, nowMs) {
  renderRoleDomainBackdrop(ctx, w, h, floorY, domainFx, nowMs, loadImg, VFX_FILES);
}

/** 2. Vẽ KHIÊN NĂNG LƯỢNG HÌNH VÒNG CUNG (Linh Thuẫn bảo hộ Hero & Quái có Giáp!) */
function drawCurvedEnergyShield(ctx, cx, cy, radius, facingSign, outerColor, coreColor, stacks, nowMs) {
  const pulse = 0.84 + 0.16 * Math.sin(nowMs / 180);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facingSign, 1);
  // Hào quang ngoài
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.32 * pulse;
  ctx.beginPath();
  ctx.arc(-radius * 0.45, 0, radius, -Math.PI * 0.38, Math.PI * 0.38);
  ctx.stroke();
  // Lõi vòng cung sắc nét
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 3.5;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.arc(-radius * 0.45, 0, radius, -Math.PI * 0.36, Math.PI * 0.36);
  ctx.stroke();
  // Đường sáng trắng bên trong
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.85 * pulse;
  ctx.beginPath();
  ctx.arc(-radius * 0.48, 0, radius - 2, -Math.PI * 0.30, Math.PI * 0.30);
  ctx.stroke();
  ctx.restore();

  // Số tầng Khiên / Giáp nhỏ gọn
  if (stacks > 0) {
    ctx.save();
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    const sx = cx + facingSign * (radius * 0.56);
    const sy = cy - radius * 0.45;
    ctx.fillStyle = 'rgba(18, 12, 8, 0.88)';
    ctx.fillRect(sx - 13, sy - 9, 26, 13);
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - 13, sy - 9, 26, 13);
    ctx.fillStyle = outerColor;
    ctx.fillText(`🛡${stacks}`, sx, sy + 1);
    ctx.restore();
  }
}

/** 3. Vẽ BONG BÓNG THOẠI KHIÊU CHIẾN ĐẦU TRẬN */
function drawBattleSpeechBubble(ctx, cx, cy, text, alpha) {
  if (!text) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 11px monospace';
  const maxW = 240;
  const tw = Math.min(maxW, Math.ceil(ctx.measureText(text).width) + 20);
  const bx = Math.round(cx - tw / 2);
  const by = Math.round(cy - 26);
  ctx.fillStyle = 'rgba(255, 248, 230, 0.94)';
  ctx.fillRect(bx, by, tw, 24);
  ctx.strokeStyle = '#5c3a21';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bx, by, tw, 24);
  ctx.fillStyle = '#241105';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, by + 16, maxW - 12);
  ctx.restore();
}

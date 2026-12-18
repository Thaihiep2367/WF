// ============================================================================
// skillTimelines.js — Cấu Hình 4 Pha (Chuẩn bị → Phát → Va chạm → Dư âm)
// cho toàn bộ 44 Chiêu Thức (11 Role × 4 Chiêu) — Bảng màu & mô-típ không trùng!
// ============================================================================

const ROLE_THEMES = {
  farmer:     { c1: '#facc15', c2: '#a16207', shape: 'leaf',   decal: 'cracked_soil', pixelFx: 'nature/earth-spike' },
  ranger:     { c1: '#4ade80', c2: '#ecfdf5', shape: 'spark',  decal: 'arrow_marks',  pixelFx: 'projectiles/arrow' },
  assassin:   { c1: '#e11d48', c2: '#7e22ce', shape: 'shard',  decal: 'shadow_scar',  pixelFx: 'shadow/dark-explosion' },
  paladin:    { c1: '#fbbf24', c2: '#e2e8f0', shape: 'star',   decal: 'holy_sigil',   pixelFx: 'holy/divine-shield' },
  mage:       { c1: '#10b981', c2: '#a855f7', shape: 'spark',  decal: 'rune_circle',  pixelFx: 'arcane/mana-burst' },
  trapper:    { c1: '#22c55e', c2: '#94a3b8', shape: 'leaf',   decal: 'trap_marks',   pixelFx: 'impacts/ground-slam' },
  alchemist:  { c1: '#84cc16', c2: '#f97316', shape: 'circle', decal: 'acid_stain',   pixelFx: 'nature/acid-splash' },
  cleric:     { c1: '#fef08a', c2: '#ffffff', shape: 'star',   decal: 'holy_sigil',   pixelFx: 'holy/heal' },
  blacksmith: { c1: '#f97316', c2: '#94a3b8', shape: 'spark',  decal: 'metal_crater', pixelFx: 'nature/quake' },
  bard:       { c1: '#ec4899', c2: '#a855f7', shape: 'note',   decal: 'music_ring',   pixelFx: 'arcane/mana-burst' },
  gundam:     { c1: '#06b6d4', c2: '#e0f2fe', shape: 'spark',  decal: 'beam_burn',    pixelFx: 'explosions/big-explosion' },
};

// Tinh chỉnh riêng cho các chiêu đặc biệt (hướng, chớp, rung, hoạt ảnh, thời gian dư âm)
const SKILL_OVERRIDES = {
  // Mage 4 nguyên tố: Băng / Điện / Ngọc Ma Pháp / Thiên Thạch Tím-Cyan (tuyệt đối không dính màu quốc kỳ)
  mage_q: { c1: '#38bdf8', c2: '#e0f2fe', shape: 'shard', decal: 'frost_ring', pixelFx: 'ice/frost-nova', anim: 'cast' },
  mage_w: { c1: '#22d3ee', c2: '#c084fc', shape: 'spark', decal: 'rune_circle', pixelFx: 'arcane/mana-burst', anim: 'cast' },
  mage_e: { c1: '#10b981', c2: '#34d399', shape: 'star',  decal: 'rune_circle', pixelFx: 'shadow/hex-sigil', anim: 'cast' },
  mage_r: { c1: '#a855f7', c2: '#38bdf8', shape: 'shard', decal: 'rune_circle', pixelFx: 'shadow/void-orb', anim: 'channel', zoomPunch: 0.06 },

  assassin_q: { anim: 'dash',  particles: 16 },
  assassin_w: { anim: 'cast',  particles: 18, c1: '#a855f7', c2: '#1e1b4b' },
  assassin_e: { anim: 'attack_3', particles: 16 },
  assassin_r: { anim: 'dash',  particles: 34, zoomPunch: 0.065, flash: '#fb7185' },

  gundam_q: { anim: 'cast',    particles: 16 },
  gundam_w: { anim: 'attack_3', particles: 20, c1: '#38bdf8', c2: '#f472b6' },
  gundam_e: { anim: 'dash',    particles: 18 },
  gundam_r: { anim: 'channel', particles: 40, zoomPunch: 0.075, flash: '#67e8f9' },

  blacksmith_r: { anim: 'attack_3', particles: 34, zoomPunch: 0.065, flash: '#fb923c', pixelFx: 'fire/fire-ring' },
  paladin_r:    { anim: 'cast',     particles: 30, zoomPunch: 0.055, flash: '#fef08a' },
  farmer_r:     { anim: 'attack_3', particles: 32, zoomPunch: 0.05,  flash: '#fde047' },
  ranger_r:     { anim: 'cast',     particles: 32, zoomPunch: 0.05,  flash: '#86efac' },
  trapper_r:    { anim: 'cast',     particles: 28, zoomPunch: 0.05,  flash: '#a3e635' },
  alchemist_r:  { anim: 'cast',     particles: 34, zoomPunch: 0.055, flash: '#bef264', pixelFx: 'nature/toxic-puddle' },
  cleric_r:     { anim: 'cast',     particles: 34, zoomPunch: 0.05,  flash: '#ffffff' },
  bard_r:       { anim: 'channel',  particles: 36, zoomPunch: 0.055, flash: '#f472b6' },
};

/** Trả về cấu hình 4 pha đầy đủ cho bất kỳ vfxKey nào (`farmer_q` .. `gundam_r`) */
export function getSkillTimeline(vfxKey) {
  const key = String(vfxKey || 'farmer_q');
  const [rolePrefix, slot] = key.split('_');
  const base = ROLE_THEMES[rolePrefix] || ROLE_THEMES.farmer;
  const ov = SKILL_OVERRIDES[key] || {};
  const isUlt = slot === 'r';

  return {
    vfxKey: key,
    rolePrefix,
    isUlt,
    anim: ov.anim || (isUlt ? 'cast' : (slot === 'q' ? 'attack_3' : 'cast')),
    c1: ov.c1 || base.c1,
    c2: ov.c2 || base.c2,
    shape: ov.shape || base.shape,
    decal: ov.decal || base.decal,
    decalDur: isUlt ? 3.2 : 1.5,
    decalRadius: isUlt ? 66 : 34,
    particles: ov.particles ?? (isUlt ? 30 : 14),
    lightRadius: isUlt ? 128 : 74,
    lightDur: isUlt ? 0.85 : 0.42,
    lightAlpha: isUlt ? 0.58 : 0.36,
    hitStop: isUlt ? 0.11 : (slot === 'e' ? 0.055 : 0.035),
    zoomPunch: ov.zoomPunch ?? (isUlt ? 0.055 : 0.015),
    flash: ov.flash || (isUlt ? base.c1 : null),
    pixelFx: ov.pixelFx || base.pixelFx,
  };
}

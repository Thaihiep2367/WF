// ============================================================================
// stageVfxProfile.js — Bảng đồng bộ hiệu ứng môi trường & Boss cho 25 Màn Co-op
// Cả Host & Guest đọc chung 1 bảng + PRNG theo battleSeed → mọi máy khớp 100%!
// ============================================================================

/** Bộ sinh số ngẫu nhiên xác định (Mulberry32) dùng chung battleSeed cho Co-op */
export function createSeededRng(seed = 123456) {
  let a = (Number(seed) || 123456) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Danh mục 5 Biomes × 5 Màn = 25 Màn Hang Động */
const STAGE_THEMES = [
  // Màn 1-5: Hang Đất Rêu Phong
  { biome: 'moss_cave',     nameVi: 'Hang Đất Rêu Phong',   tint: 'rgba(34,197,94,0.10)',   weather: 'spores',    particleColor: '#86efac', bossColor: '#22c55e', bossTitle: 'VUA SLIME RÊU PHONG' },
  // Màn 6-10: Hầm Nấm Độc
  { biome: 'toxic_marsh',   nameVi: 'Hầm Nấm Độc Tố',       tint: 'rgba(168,85,247,0.12)',  weather: 'miasma',    particleColor: '#c084fc', bossColor: '#a855f7', bossTitle: 'CHÚA TỂ NẤM ĐỘC' },
  // Màn 11-15: Động Băng Vĩnh Cửu
  { biome: 'frost_cavern',  nameVi: 'Động Băng Vĩnh Cửu',   tint: 'rgba(56,189,248,0.14)',  weather: 'snow',      particleColor: '#bae6fd', bossColor: '#38bdf8', bossTitle: 'CỰU LONG BĂNG GIÁ' },
  // Màn 16-20: Lò Dung Nham Cổ
  { biome: 'magma_core',    nameVi: 'Lò Dung Nham Cổ',      tint: 'rgba(249,115,22,0.14)',  weather: 'embers',    particleColor: '#fdba74', bossColor: '#f97316', bossTitle: 'MA THẦN DUNG NHAM' },
  // Màn 21-25: Hư Không Cổ Đại
  { biome: 'ancient_void',  nameVi: 'Hư Không Cổ Đại',      tint: 'rgba(244,63,94,0.15)',   weather: 'void_rift', particleColor: '#fda4af', bossColor: '#f43f5e', bossTitle: 'HOÀNG ĐẾ HƯ KHÔNG' },
];

export const STAGE_VFX_PROFILES = Array.from({ length: 25 }, (_, i) => {
  const stageNumber = i + 1;
  const themeIdx = Math.min(STAGE_THEMES.length - 1, Math.floor(i / 5));
  const theme = STAGE_THEMES[themeIdx];
  const isBossStage = stageNumber % 5 === 0;
  const intensity = 0.6 + ((i % 5) * 0.14);

  return {
    stageNumber,
    biome: theme.biome,
    nameVi: `${theme.nameVi} • Tầng ${stageNumber}`,
    tint: theme.tint,
    weather: theme.weather,
    particleColor: theme.particleColor,
    intensity,
    isBossStage,
    bossIntro: isBossStage
      ? {
          title: `☠️ BOSS MÀN ${stageNumber}: ${theme.bossTitle}`,
          color: theme.bossColor,
          shakeMs: 650,
          flashColor: theme.bossColor,
        }
      : null,
    onWaveStart: {
      bannerColor: theme.bossColor,
      particleBurst: Math.round(14 * intensity),
    },
    onClear: {
      celebrationColor: '#facc15',
      confettiCount: isBossStage ? 48 : 24,
    },
  };
});

export function getStageVfxProfile(stageNumber = 1) {
  const idx = Math.max(0, Math.min(24, (Number(stageNumber) || 1) - 1));
  return STAGE_VFX_PROFILES[idx];
}

export const COOP_BATTLE_PINGS = [
  { id: 'focus',   icon: '🎯', label: 'Tập trung đánh!',   color: '#ef4444' },
  { id: 'danger',  icon: '⚠️', label: 'Cẩn thận quái mạnh!', color: '#f59e0b' },
  { id: 'heal',    icon: '💚', label: 'Cần hồi máu!',       color: '#22c55e' },
  { id: 'ulti',    icon: '⚡', label: 'Sắp tung Ulti!',     color: '#a855f7' },
  { id: 'nice',    icon: '👍', label: 'Đánh đẹp quá!',      color: '#38bdf8' },
  { id: 'revive',  icon: '✨', label: 'Cứu đồng đội!',      color: '#f472b6' },
];

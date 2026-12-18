import { BattlefieldConfig } from './battlefieldConfig.js';
import { LootDrop, RewardChest, BattleProjectile } from './battlefieldMonsterBase.js';
import { createBattlefieldMonster } from './battlefieldMonsters.js';
import { heroSpritePath, heroWalkFramePath, PET_MAP } from '../../data/gameCatalog.js';
import { getSprite } from '../worldTilemapRenderer.js';
import { getRoleCombatKit } from './roleCombatKit.js';
import { executeRoleSkill, updateSkillZones, renderSkillZones } from './roleSkillExecutors.js';
import { createMobaVfxSystem } from './mobaSkillVfx.js';
import {
  createHeroAnimator,
  triggerHeroAnim,
  updateHeroAnimator,
  computeHeroTransform,
  renderHeroAnimOverlays,
} from './heroAnimator.js';
import { createVfxParticlePool } from './vfxParticles.js';
import { createVfxLighting } from './vfxLighting.js';
import { getSkillTimeline } from './skillTimelines.js';
import { createUltiCinematicController } from './ultiCinematic.js';

// Pixel Crawler assets chuẩn đồ họa Part6 (cùng bộ với Nông Trại, Làng Cổ & Đền Ma Thuật)
const PC_ROCKS   = '/assets/PixelCrawler/Props/Static/Rocks.png';
const PC_VEG     = '/assets/PixelCrawler/Props/Static/Vegetation.png';
const PC_PINE    = '/assets/PixelCrawler/Props/Static/Trees/Model_02/Size_02.png';
const PC_BONFIRE = '/assets/PixelCrawler/Structures/Stations/Bonfire/Bonfire_01-Sheet.png';
const PC_FIRE    = '/assets/PixelCrawler/Structures/Stations/Bonfire/Fire_01-Sheet.png';
const PC_SMOKE   = '/assets/PixelCrawler/Structures/Stations/Bonfire/Smoke-Sheet.png';
const PC_DUNGEON = '/assets/PixelCrawler/Tilesets/Dungeon_Tiles.png';
const PC_BRAZIER = '/assets/Effect/PixelFire/brazier_fire_red.png';
const ANCIENT_CAVE_MAP_IMG = '/assets/PixelCrawler/CustomBuildings/ancient_cave_arena_map.jpg';
[PC_ROCKS, PC_VEG, PC_PINE, PC_BONFIRE, PC_FIRE, PC_SMOKE, PC_DUNGEON, PC_BRAZIER, ANCIENT_CAVE_MAP_IMG].forEach(getSprite);

const TILE = 32;
const COLS = 30;
const ROWS = 22;
const MAP_W = COLS * TILE;
const MAP_H = ROWS * TILE;

const EXIT_ZONE = {
  minX: 13.3 * TILE,
  maxX: 16.7 * TILE,
  minY: 19.75 * TILE
};

const SPAWN_POS = {
  x: 15 * TILE,
  y: 17.5 * TILE
};

const TREES = [
  { x: 165, y: 170, variant: 0, r: 12 },
  { x: 785, y: 175, variant: 1, r: 12 },
  { x: 145, y: 505, variant: 1, r: 12 },
  { x: 815, y: 500, variant: 0, r: 12 }
];

const ROCKS = [
  { x: 280, y: 245, r: 14 },
  { x: 685, y: 245, r: 14 },
  { x: 265, y: 445, r: 13 },
  { x: 700, y: 445, r: 13 }
];

const BUSHES = [
  { x: 215, y: 315, r: 10 },
  { x: 745, y: 325, r: 10 },
  { x: 385, y: 140, r: 10 },
  { x: 575, y: 140, r: 10 }
];

const PUDDLES = [
  { x: 350, y: 395, rx: 22, ry: 13 },
  { x: 615, y: 265, rx: 20, ry: 12 }
];

const MUSHROOMS = [
  { x: 195, y: 230, glow: '#55efc4' },
  { x: 760, y: 235, glow: '#a29bfe' },
  { x: 225, y: 530, glow: '#55efc4' },
  { x: 735, y: 535, glow: '#fdcb6e' },
  { x: 405, y: 555, glow: '#a29bfe' },
  { x: 555, y: 555, glow: '#55efc4' }
];

const TORCHES = [
  { x: 12.6 * TILE, y: 19.3 * TILE },
  { x: 17.4 * TILE, y: 19.3 * TILE }
];

const CAMPFIRE = { x: 480, y: 210, r: 12 };

function hashTile(x, y) {
  let n = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  return (n % 1000) / 1000;
}

function compute8DirKey(fx, fy) {
  const deg = (Math.atan2(fx, fy) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return 'south';
  if (deg >= 22.5 && deg < 67.5) return 'south-east';
  if (deg >= 67.5 && deg < 112.5) return 'east';
  if (deg >= 112.5 && deg < 157.5) return 'north-east';
  if (deg >= 157.5 || deg < -157.5) return 'north';
  if (deg >= -157.5 && deg < -112.5) return 'north-west';
  if (deg >= -112.5 && deg < -67.5) return 'west';
  return 'south-west';
}

export function createBattlefieldScene({ canvas, stageEl, host, pixelFX, worldTextures }) {
  let ctx = canvas ? canvas.getContext('2d') : null;
  let active = false;
  let scale = 3;
  let viewW = 320;
  let viewH = 180;

  let camX = 0;
  let camY = 0;
  let animTime = 0;
  let exitTriggered = false;
  let exitUnlocked = false;

  let vfxLayer = null;
  let hitStopTimer = 0;
  let shakeTimer = 0;
  let shakeAmp = 0;
  let fpsSmooth = 60;

  let currentWaveIdx = 0;
  let waveBannerTimer = 0;
  let waveBannerText = '';
  let nextWaveDelay = 0;
  let battlefieldCleared = false;
  let rewardChest = null;

  const monsters = [];
  const projectiles = [];
  const hazards = [];
  const skillZones = [];
  const heroAnim = createHeroAnimator();
  const particles = createVfxParticlePool(650);
  const lighting = createVfxLighting();
  const ultiCinematic = createUltiCinematicController();
  const mobaVfx = createMobaVfxSystem({ particles, lighting });
  let vfxQuality = (typeof window !== 'undefined' && (window.innerWidth <= 920 || navigator.maxTouchPoints > 0)) ? 'medium' : 'high';
  particles.setQuality(vfxQuality);
  lighting.setQuality(vfxQuality);
  let lowFpsAccum = 0;
  let timeScaleOverride = 1.0;
  const cursorWorld = { x: SPAWN_POS.x, y: SPAWN_POS.y - 60, active: false };
  const cursorScreen = { x: 0.5, y: 0.5, inside: false };
  let controlMode = 'wasd'; // 'wasd' (mặc định PC: WASD đi + 1/2/3/4 chiêu) | 'moba' (LMHT right-click + QWER)
  let camLocked = true;
  let moveTarget = null;
  const joystickVec = { x: 0, y: 0 };
  const lootDrops = [];
  const floatingTexts = [];
  const pendingSwings = [];
  const pendingEffects = [];
  const dodgeTrails = [];
  const artifactCooldowns = [0, 0, 0];
  let dodgeTrailAccum = 0;
  let hudSyncAccum = 0;
  const ambientFxHandles = [];
  const spriteImgCache = {};
  let battleMode = 'solo'; // 'solo' | 'coop' | 'pvp' | 'training'
  let spectating = false;
  let spectateTargetId = null;
  let infiniteManaMode = false;
  const gmFlags = { infiniteSouls: false, noCooldown: false, godMode: false };
  const dpsStats = { totalDmg: 0, hits: 0, firstHitAt: 0, lastHitAt: 0 };
  const remotePlayers = new Map();
  // Các điểm spawn PvP xa nhau tối đa ở 4 góc & 4 hướng đối diện, né hoàn toàn MAP_COLLIDERS
  const PVP_SPAWNS = [
    { x: 180, y: 520, fx: 1, fy: -1 },
    { x: 765, y: 170, fx: -1, fy: 1 },
    { x: 205, y: 170, fx: 1, fy: 1 },
    { x: 780, y: 520, fx: -1, fy: -1 },
    { x: 480, y: 145, fx: 0, fy: 1 },
    { x: 480, y: 575, fx: 0, fy: -1 },
    { x: 145, y: 345, fx: 1, fy: 0 },
    { x: 815, y: 345, fx: -1, fy: 0 },
  ];

  const hero = {
    x: SPAWN_POS.x,
    y: SPAWN_POS.y,
    facingX: 0,
    facingY: -1,
    dirKey: 'north',
    speed: 112,
    walkPhase: 0,
    knockVx: 0,
    knockVy: 0,
    attackCooldown: 0,
    attackAnimTimer: 0,
    invulnTimer: 0,
    damageFlickerTimer: 0,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirY: -1,
    postRollBuffTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    shotCounter: 0,
    hasteTimer: 0,
    hasteFxEntry: null,
    shieldHp: 0,
    shieldTimer: 0,
    shieldFxEntry: null,
    poisonTimer: 0,
    poisonTickTimer: 0,
    poisonFxEntry: null,
    skillCooldownQ: 0,
    skillCooldowns: { Q: 0, W: 0, E: 0, R: 0 },
    ultCooldown: 0,
    petCooldown: 0,
    mageElemIdx: 0,
    hitCounter: 0,
    standStillSec: 0,
    paladinRegenSec: 0,
    stunTimer: 0,
    rootTimer: 0,
    slowTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0.85,
    corrodeTimer: 0,
    ccImmuneTimer: 0,
    moving: false
  };
  const petPos = { x: SPAWN_POS.x - 24, y: SPAWN_POS.y + 8 };

  function pvpScale() {
    return battleMode === 'pvp' ? 25 : 1;
  }

  function addHeroShield(rawAmt, maxCapRaw, durationSec) {
    const mult = pvpScale();
    const added = Math.round(rawAmt * mult);
    const cap = Math.round(maxCapRaw * mult);
    hero.shieldHp = Math.min(cap, hero.shieldHp + added);
    if (durationSec > 0) hero.shieldTimer = Math.max(hero.shieldTimer, durationSec);
    return added;
  }

  function healHeroAmount(rawAmt) {
    const st = host?.getState?.();
    const amt = Math.round(rawAmt * pvpScale());
    if (st) st.hp = Math.min(st.maxHp, (st.hp || 0) + amt);
    return amt;
  }

  function cleanseHeroDebuffs() {
    stopPoisonEffect();
    hero.burnTimer = 0;
    hero.slowTimer = 0;
    hero.corrodeTimer = 0;
  }

  function applyHeroStatusFromTag(tagStr) {
    if (!tagStr) return;
    const parts = String(tagStr).split('|');
    for (let i = 0; i < parts.length; i++) {
      const [k, rawV] = parts[i].split(':');
      const sec = Math.max(0.2, Number(rawV) || 1.0);
      if (k === 'stun') {
        if (hero.ccImmuneTimer > 0) {
          spawnFloatingText(hero.x, hero.y - 34, '✨ MIỄN CHOÁNG!', '#fde047');
        } else {
          hero.stunTimer = Math.max(hero.stunTimer, Math.min(1.0, sec));
          hero.ccImmuneTimer = 2.2;
          spawnFloatingText(hero.x, hero.y - 34, '💫 CHOÁNG!', '#facc15', true);
        }
      } else if (k === 'root') {
        if (hero.ccImmuneTimer > 0) {
          spawnFloatingText(hero.x, hero.y - 34, '✨ MIỄN TRÓI!', '#86efac');
        } else {
          hero.rootTimer = Math.max(hero.rootTimer, Math.min(1.0, sec));
          hero.ccImmuneTimer = 2.2;
          spawnFloatingText(hero.x, hero.y - 34, '🌿 TRÓI CHÂN!', '#22c55e', true);
        }
      } else if (k === 'slow') {
        hero.slowTimer = Math.max(hero.slowTimer, Math.min(2.0, sec));
      } else if (k === 'burn') {
        if (hero.burnTimer <= 0) hero.burnTickTimer = 0.85;
        hero.burnTimer = Math.max(hero.burnTimer, Math.min(3.0, sec));
      } else if (k === 'corrode') {
        hero.corrodeTimer = Math.max(hero.corrodeTimer, Math.min(3.5, sec));
      } else if (k === 'sbreak' && hero.shieldHp > 0) {
        const broken = Math.min(hero.shieldHp, Math.round(60));
        hero.shieldHp = Math.max(0, hero.shieldHp - broken);
        spawnFloatingText(hero.x, hero.y - 36, '🔨 PHÁ KHIÊN!', '#fb923c', true);
      }
    }
  }

  function registerRoleHitPassives(kit, hitX, hitY) {
    hero.hitCounter = (hero.hitCounter || 0) + 1;
    const st = host?.getState?.();
    if (!st) return;
    // Nông Dân: mỗi 5 đòn trúng rơi thêm +8 Vàng & +4 Linh Hồn
    if (kit.id === 'Farmer' && hero.hitCounter % 5 === 0) {
      st.gold = (st.gold || 0) + 8;
      gainSouls(4);
      vfxLayer?.spawn('spawn/coin-drop', { x: Math.round(hitX), y: Math.round(hitY) });
      spawnFloatingText(hero.x, hero.y - 36, '🌾 BỘI THU +8🪙!', '#facc15', true);
      host?.refreshHUD?.();
    }
    // Nhạc Công: mỗi 4 đòn trúng hồi thêm +3 Linh Hồn
    if (kit.id === 'Bard' && hero.hitCounter % 4 === 0) {
      gainSouls(3);
      spawnFloatingText(hero.x, hero.y - 34, '🎼 +3⚡!', '#f472b6');
    }
    // Gundam: mỗi 5 đòn trúng nạp +1 Khiên GN (+25 Khiên PvP)
    if (kit.id === 'Gundam' && hero.hitCounter % 5 === 0) {
      const sh = addHeroShield(1, 6, 6);
      spawnFloatingText(hero.x, hero.y - 36, `🤖 LÕI GN +${sh}🛡️!`, '#38bdf8', true);
    }
  }

  function getActiveRoleKit() {
    const st = host?.getState?.();
    return getRoleCombatKit(st?.activeRole || 'Farmer');
  }

  function getPart6HeroImg(roleId, dirKey, isMoving, walkPhase) {
    const rotImg = getSprite(heroSpritePath(roleId, dirKey));
    if (isMoving) {
      const fIdx = Math.floor(walkPhase * 0.9) % 8;
      const walkUrl = heroWalkFramePath(roleId, dirKey, fIdx);
      const nextUrl = heroWalkFramePath(roleId, dirKey, (fIdx + 1) % 8);
      if (nextUrl) getSprite(nextUrl); // Preload frame kế tiếp để chuyển mượt
      if (walkUrl) {
        const wImg = getSprite(walkUrl);
        if (wImg) return { img: wImg, rotImg, isWalk: true };
      }
    }
    if (rotImg) return { img: rotImg, rotImg, isWalk: false };
    const spr = worldTextures?.modelSprites?.[dirKey];
    const fallback = spr ? getCachedSpriteImg(dirKey, spr.dataUrl) : null;
    return { img: fallback, rotImg: fallback, isWalk: false };
  }

  function getCachedSpriteImg(key, dataUrl) {
    if (!dataUrl) return null;
    const cached = spriteImgCache[key];
    if (cached && cached.src === dataUrl) return cached;
    const img = new Image();
    img.src = dataUrl;
    spriteImgCache[key] = img;
    return img;
  }

  function preloadHeroSprites() {
    const sprites = worldTextures?.modelSprites;
    if (!sprites) return;
    Object.keys(sprites).forEach((k) => {
      if (sprites[k]?.dataUrl) {
        getCachedSpriteImg(k, sprites[k].dataUrl);
      }
    });
  }

  function resizeViewport() {
    if (!canvas || !stageEl) return;
    const winW = Math.max(320, stageEl.clientWidth || window.innerWidth || 800);
    const winH = Math.max(180, stageEl.clientHeight || window.innerHeight || 600);

    // Camera rộng kiểu Liên Minh Huyền Thoại — khớp độ thoáng của map Nông Trại / Làng Cổ bên ngoài
    const minScaleToFitMap = Math.max(winW / MAP_W, winH / MAP_H);
    const idealScale = Math.min(winW / 680, winH / 420);
    scale = Number(Math.max(1.08, minScaleToFitMap, Math.min(1.55, idealScale)).toFixed(2));
    viewW = Math.ceil(winW / scale);
    viewH = Math.ceil(winH / scale);

    canvas.width = viewW;
    canvas.height = viewH;
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    if (ctx) {
      ctx.imageSmoothingEnabled = false;
    }
    vfxLayer?.resize?.(viewW, viewH);
  }

  function isSolidTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    if (ty >= ROWS - 2 && tx >= 13 && tx <= 16) {
      return !exitUnlocked;
    }
    if (tx === 0 || tx === COLS - 1 || ty === 0 || ty === ROWS - 1) {
      return true;
    }
    return false;
  }

  // Vùng va chạm tường đá, vách núi, trụ cột, thác nước & tinh thể khớp ảnh ancient_cave_arena_map.jpg (960x704)
  const MAP_COLLIDERS = [
    // Hồ thác nước góc trên-trái
    { x1: 0,   y1: 0,   x2: 142, y2: 286 },
    // Trụ đá hai bên cổng hang phía Bắc & 2 trụ rêu hai bên
    { x1: 306, y1: 52,  x2: 348, y2: 140 },
    { x1: 370, y1: 42,  x2: 410, y2: 136 },
    { x1: 550, y1: 42,  x2: 590, y2: 136 },
    { x1: 612, y1: 52,  x2: 654, y2: 140 },
    // 2 trụ nhỏ đầu cầu thang Bắc
    { x1: 396, y1: 148, x2: 428, y2: 202 },
    { x1: 532, y1: 148, x2: 564, y2: 202 },
    // Vách đá ngang trên-trái & trên-phải (chừa cầu thang xuống 2 cầu gỗ)
    { x1: 36,  y1: 244, x2: 190, y2: 298 },
    { x1: 770, y1: 244, x2: 924, y2: 298 },
    // Vách chéo + trụ đá ngăn giữa sân trên-trái/trên-phải với đấu trường giữa
    { x1: 256, y1: 222, x2: 316, y2: 304 },
    { x1: 312, y1: 178, x2: 376, y2: 260 },
    { x1: 644, y1: 222, x2: 704, y2: 304 },
    { x1: 584, y1: 178, x2: 648, y2: 260 },
    // Tường đá dưới-trái & dưới-phải (chừa 2 cầu gỗ thông thoáng)
    { x1: 36,  y1: 386, x2: 186, y2: 448 },
    { x1: 774, y1: 386, x2: 924, y2: 448 },
    // Hàng trụ & tường chéo ngăn sân dưới-trái với đấu trường giữa
    { x1: 292, y1: 374, x2: 328, y2: 446 },
    { x1: 322, y1: 432, x2: 388, y2: 506 },
    { x1: 404, y1: 500, x2: 438, y2: 576 },
    // Hàng trụ & tường chéo ngăn sân dưới-phải với đấu trường giữa
    { x1: 632, y1: 374, x2: 668, y2: 446 },
    { x1: 572, y1: 432, x2: 638, y2: 506 },
    { x1: 522, y1: 500, x2: 556, y2: 576 },
    // Tinh thể lớn ở 2 bên vách hang & 2 góc dưới
    { x1: 36,  y1: 296, x2: 84,  y2: 344 },
    { x1: 876, y1: 296, x2: 924, y2: 344 },
    { x1: 18,  y1: 550, x2: 70,  y2: 606 },
    { x1: 890, y1: 550, x2: 942, y2: 606 },
  ];

  function isBlocked2D(px, py, radius = 9) {
    const r = Math.max(4, radius);
    const inSouthExitLane = px >= 13.8 * TILE && px <= 16.2 * TILE;
    const inNorthArch = px >= 13.8 * TILE && px <= 16.2 * TILE;

    // Biên vách đá 4 phía
    if (px - r < 42 || px + r > MAP_W - 42) return true;
    if (py - r < (inNorthArch ? 92 : 104)) return true;
    if (!inSouthExitLane && py + r > MAP_H - 86) return true;
    if (inSouthExitLane && !exitUnlocked && py + r > MAP_H - 86) return true;
    if (py + r > MAP_H - 10) return true;

    // Va chạm AABB với từng tường đá, trụ cột, thác nước & tinh thể
    const hx1 = px - r;
    const hx2 = px + r;
    const hy1 = py - r * 0.65;
    const hy2 = py + r * 0.55;
    for (let i = 0; i < MAP_COLLIDERS.length; i++) {
      const b = MAP_COLLIDERS[i];
      if (hx2 > b.x1 && hx1 < b.x2 && hy2 > b.y1 && hy1 < b.y2) return true;
    }
    return false;
  }

  function spawnFloatingText(x, y, text, color = '#ffffff', big = false) {
    floatingTexts.push({
      x,
      y,
      vy: -28,
      text,
      color,
      big,
      life: 0.78,
      maxLife: 0.78
    });
  }

  function spawnAmbientEnvironmentVFX() {
    ambientFxHandles.length = 0;
    if (!vfxLayer) return;
    ambientFxHandles.push(
      vfxLayer.spawn('weather/fireflies', { seed: 77 }, { layer: 'front', screenSpace: true })
    );
  }

  function isSafeSpawnPoint(x, y, radius = 14) {
    if (x < TILE * 2.5 || x > MAP_W - TILE * 2.5 || y < TILE * 2.5 || y > MAP_H - TILE * 3.5) {
      return false;
    }
    if (isBlocked2D(x, y, radius + 4)) return false;

    const minHeroDist = BattlefieldConfig.MAP.minSpawnPlayerDist || 112;
    if (Math.hypot(x - hero.x, y - hero.y) < minHeroDist) return false;

    const minMonGap = BattlefieldConfig.MAP.minSpawnMonsterGap || 36;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m.isAlive()) continue;
      if (Math.hypot(x - m.x, y - m.y) < minMonGap) return false;
    }
    return true;
  }

  function findSafeSpawnPoint(radius = 14) {
    for (let tries = 0; tries < 60; tries++) {
      const x = TILE * 3 + Math.random() * (MAP_W - TILE * 6);
      const y = TILE * 3 + Math.random() * (MAP_H - TILE * 7);
      if (isSafeSpawnPoint(x, y, radius)) return { x, y };
    }
    return { x: 240, y: 160 };
  }

  function findSafeSpawnNear(ax, ay, spread, radius = 12) {
    for (let tries = 0; tries < 30; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * spread;
      const x = ax + Math.cos(ang) * dist;
      const y = ay + Math.sin(ang) * dist;
      if (isSafeSpawnPoint(x, y, radius)) return { x, y };
    }
    return findSafeSpawnPoint(radius);
  }

  function getBattleCombatSnapshot() {
    const dodgeCfg = BattlefieldConfig.DODGE;
    const artifactsCfg = BattlefieldConfig.ARTIFACTS || [];
    const st = host?.getState?.();
    const souls = st?.souls ?? 0;
    return {
      dodgeCd: Number(hero.dodgeCooldown.toFixed(2)),
      dodgeMaxCd: dodgeCfg.cooldown,
      dodging: hero.dodgeTimer > 0,
      postRollReady: hero.postRollBuffTimer > 0,
      comboStep: hero.comboStep,
      hasteTimer: Number(hero.hasteTimer.toFixed(1)),
      shieldHp: hero.shieldHp,
      shieldTimer: Number(hero.shieldTimer.toFixed(1)),
      artifacts: artifactsCfg.map((art, idx) => ({
        id: art.id,
        keyNum: art.keyNum,
        icon: art.icon,
        name: art.name,
        cost: art.cost,
        cd: Number((artifactCooldowns[idx] || 0).toFixed(2)),
        maxCd: art.cooldown,
        canAfford: souls >= art.cost,
        activeTimer:
          art.id === 'death_cap'
            ? Number(hero.hasteTimer.toFixed(1))
            : art.id === 'divine_shield'
              ? Number(hero.shieldTimer.toFixed(1))
              : 0
      }))
    };
  }

  function updateBattleHUD() {
    const alive = monsters.filter((m) => m.isAlive()).length;
    const totalWaves = BattlefieldConfig.WAVES.length;
    const boss = monsters.find((m) => m.isAlive() && m.cfg.isBoss);
    const st = host?.getState?.();
    const kit = getActiveRoleKit();
    const snap = getBattleCombatSnapshot();
    const waveText = battlefieldCleared
      ? '🏆 Đã dọn sạch hang • Lối ra mở'
      : `⚔️ Đợt ${currentWaveIdx + 1}/${totalWaves} • Còn ${alive} quái`;
    host?.onBattleHudChange?.({
      waveText,
      wave: currentWaveIdx + 1,
      totalWaves,
      remainingMonsters: alive,
      cleared: battlefieldCleared,
      battleCleared: battlefieldCleared,
      isPoisoned: hero.poisonTimer > 0,
      hp: st?.hp ?? 12,
      maxHp: st?.maxHp ?? 12,
      souls: st?.souls ?? 0,
      maxSouls: st?.maxSouls ?? 100,
      roleId: kit.id,
      shieldHp: hero.shieldHp,
      hasteSec: Number(hero.hasteTimer.toFixed(1)),
      skillQCd: Number((hero.skillCooldowns?.Q || 0).toFixed(1)),
      skillQMaxCd: Number(((kit.skills?.Q?.cooldown || 5) * (kit.cdrMult || 1)).toFixed(1)),
      skillQCost: kit.skills?.Q?.cost ?? 12,
      ultCd: Number((hero.skillCooldowns?.R || 0).toFixed(1)),
      ultMaxCd: Number(((kit.skills?.R?.cooldown || 15) * (kit.cdrMult || 1)).toFixed(1)),
      ultCost: kit.skills?.R?.cost ?? 50,
      skillCds: {
        Q: Number((hero.skillCooldowns?.Q || 0).toFixed(1)),
        W: Number((hero.skillCooldowns?.W || 0).toFixed(1)),
        E: Number((hero.skillCooldowns?.E || 0).toFixed(1)),
        R: Number((hero.skillCooldowns?.R || 0).toFixed(1)),
      },
      skillMaxCds: {
        Q: Number(((kit.skills?.Q?.cooldown || 5) * (kit.cdrMult || 1)).toFixed(1)),
        W: Number(((kit.skills?.W?.cooldown || 8) * (kit.cdrMult || 1)).toFixed(1)),
        E: Number(((kit.skills?.E?.cooldown || 10) * (kit.cdrMult || 1)).toFixed(1)),
        R: Number(((kit.skills?.R?.cooldown || 15) * (kit.cdrMult || 1)).toFixed(1)),
      },
      camLocked,
      vfxQuality,
      fps: Math.round(fpsSmooth),
      ultiCinematic: ultiCinematic.getSnapshot(),
      spectating,
      spectateTarget: (() => {
        if (!spectating) return null;
        const aliveRemotes = Array.from(remotePlayers.values()).filter((rp) => (rp.hp || 0) > 0);
        const cur = aliveRemotes.find((rp) => String(rp.userId) === String(spectateTargetId)) || aliveRemotes[0] || null;
        return cur ? { userId: cur.userId, displayName: cur.displayName, role: cur.role, hp: cur.hp, maxHp: cur.maxHp, team: cur.team } : null;
      })(),
      aliveSpectateCount: spectating ? Array.from(remotePlayers.values()).filter((rp) => (rp.hp || 0) > 0).length : 0,
      minimapData: {
        mapW: MAP_W,
        mapH: MAP_H,
        hero: { x: hero.x, y: hero.y },
        camRect: { x: camX, y: camY, w: viewW, h: viewH },
        monsters: monsters.filter((m) => m.isAlive()).map((m) => ({ x: m.x, y: m.y, isBoss: Boolean(m.cfg?.isBoss) })),
        remotePlayers: Array.from(remotePlayers.values())
          .filter((rp) => (rp.hp || 0) > 0)
          .map((rp) => ({ x: rp.x, y: rp.y, isEnemy: battleMode === 'pvp' && isEnemyRemote(rp) })),
      },
      petCd: Number((hero.petCooldown || 0).toFixed(1)),
      passiveReady:
        (kit.id === 'Ranger' && hero.standStillSec >= 1.0) ||
        (kit.id === 'Paladin' && hero.standStillSec >= 0.8),
      statuses: {
        stun: Number(hero.stunTimer.toFixed(1)),
        root: Number(hero.rootTimer.toFixed(1)),
        slow: Number(hero.slowTimer.toFixed(1)),
        burn: Number(hero.burnTimer.toFixed(1)),
        corrode: Number(hero.corrodeTimer.toFixed(1)),
        poison: Number(hero.poisonTimer.toFixed(1)),
        ccImmune: Number(hero.ccImmuneTimer.toFixed(1)),
      },
      dpsHud: battleMode === 'training' ? {
        totalDmg: dpsStats.totalDmg,
        hits: dpsStats.hits,
        dps: dpsStats.firstHitAt > 0
          ? Number((dpsStats.totalDmg / Math.max(0.5, (performance.now() - dpsStats.firstHitAt) / 1000)).toFixed(1))
          : 0,
      } : null,
      artifacts: snap.artifacts.map((a) => ({ ...a, cdLeft: a.cd })),
      battleCombat: snap,
      bossHud: boss
        ? {
            name: boss.name,
            hp: boss.hp,
            maxHp: boss.maxHp,
            phase: boss.phase || 1,
            slowed: boss.slowTimer > 0
          }
        : null
    });
  }

  function startWave(idx) {
    const waves = BattlefieldConfig.WAVES;
    if (idx >= waves.length) {
      battlefieldCleared = true;
      exitUnlocked = true;
      rewardChest = new RewardChest(480, 320);
      waveBannerText = '🏆 CHIẾN THẮNG! MỞ RƯƠNG THƯỞNG & LỐI RA';
      waveBannerTimer = 3.2;
      host?.showToast?.(`🏆 Đã dọn sạch ${waves.length} đợt quái! Hãy mở Rương Thưởng giữa sân hoặc đi về Đảo.`);
      updateBattleHUD();
      return;
    }

    currentWaveIdx = idx;
    const waveDef = waves[idx];
    waveBannerText = waveDef.title || `Đợt ${idx + 1}/${waves.length}`;
    waveBannerTimer = 2.4;
    let spawnedBoss = false;

    waveDef.groups.forEach((grp) => {
      const mCfg = BattlefieldConfig.MONSTERS[grp.type];
      if (!mCfg) return;
      let anchor;
      if (mCfg.isBoss) {
        spawnedBoss = true;
        anchor = isSafeSpawnPoint(480, 220, mCfg.radius || 22)
          ? { x: 480, y: 220 }
          : isSafeSpawnPoint(480, 260, mCfg.radius || 22)
            ? { x: 480, y: 260 }
            : findSafeSpawnPoint(mCfg.radius || 22);
      } else {
        anchor = findSafeSpawnPoint(mCfg.radius || 12);
      }
      for (let i = 0; i < grp.count; i++) {
        const pt = i === 0 ? anchor : findSafeSpawnNear(anchor.x, anchor.y, grp.groupRadius || 40, mCfg.radius || 12);
        const mon = createBattlefieldMonster(grp.type, pt.x, pt.y, mCfg);
        monsters.push(mon);
        vfxLayer?.spawn(
          'spawn/spawn-portal',
          { x: Math.round(pt.x), y: Math.round(pt.y), seed: ((Math.random() * 9999) | 0) + 1 },
          { layer: 'back' }
        );
      }
    });

    if (spawnedBoss) {
      host?.playSound?.('roar');
    }
    host?.showToast?.(`⚔️ ${waveBannerText} xuất hiện!`);
    updateBattleHUD();
  }

  function getCombatCtx() {
    return {
      hero,
      monsters,
      projectiles,
      hazards,
      vfx: vfxLayer,
      particles,
      lighting,
      isBlocked: isBlocked2D,
      damageHero,
      applyPoisonToHero,
      grantMonsterKillRewards,
      collectLoot,
      grantChestRewards,
      spawnFloatingText,
      triggerShake: (dur, amp) => {
        shakeTimer = Math.max(shakeTimer, dur);
        shakeAmp = Math.max(shakeAmp, amp);
      },
      playSound: (fn) => host?.playSound?.(fn),
      showToast: (msg) => host?.showToast?.(msg)
    };
  }

  function getEnch(id) {
    return host?.getState?.()?.enchantments?.[id] || 0;
  }

  function getFarmBuffs() {
    return host?.getState?.()?.farmBuffs || {};
  }

  function gainSouls(amount, showFloat = false) {
    const st = host?.getState?.();
    if (!st || amount <= 0) return;
    const soulLv = getEnch('soul_siphon');
    const boosted = Math.max(1, Math.round(amount * (1 + soulLv * 0.5)));
    const maxSouls = BattlefieldConfig.PLAYER_COMBAT.maxSouls || 100;
    const prev = st.souls || 0;
    st.souls = Math.min(maxSouls, prev + boosted);
    if (showFloat && st.souls > prev) {
      spawnFloatingText(hero.x, hero.y - 34, `+${st.souls - prev} ✨`, '#74b9ff');
    }
    host?.refreshHUD?.();
  }

  function triggerSwirlingPulse(ox, oy, bonusDmg) {
    if (bonusDmg <= 0) return;
    const worldCtx = getCombatCtx();
    vfxLayer?.spawn(
      'melee/spin-slash',
      { x: Math.round(ox), y: Math.round(oy), radius: 52, seed: ((Math.random() * 999) | 0) + 1 },
      { layer: 'both' }
    );
    spawnFloatingText(ox, oy - 30, '🌀 XOÁY!', '#74b9ff', true);
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m.isAlive()) continue;
      const dx = m.x - ox;
      const dy = m.y - oy;
      const d = Math.hypot(dx, dy);
      if (d <= 62 + m.radius) {
        const nx = d > 0.01 ? dx / d : 0;
        const ny = d > 0.01 ? dy / d : 1;
        const res = m.takeDamage(bonusDmg, nx * 130, ny * 130, false, worldCtx);
        if (res.hit) {
          spawnFloatingText(m.x, m.y - 22, `🌀 -${res.dmg}`, '#74b9ff');
        }
      }
    }
  }

  function spawnRicochetArrow(originX, originY, excludeIds, bouncesLeft, baseDmg) {
    if (bouncesLeft <= 0) return;
    let best = null;
    let bestDist = 128;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m.isAlive() || excludeIds.has(m.id)) continue;
      const d = Math.hypot(m.x - originX, (m.y - 8) - originY);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    if (!best) return;

    const dx = best.x - originX;
    const dy = best.y - 8 - originY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const dirX = dx / len;
    const dirY = dy / len;
    const ang = Math.atan2(dirY, dirX);

    projectiles.push(
      new BattleProjectile({
        owner: 'player',
        isArrow: true,
        x: originX,
        y: originY,
        vx: dirX * 330,
        vy: dirY * 330,
        radius: 4,
        damage: baseDmg,
        maxDist: 145,
        core: '#f1c40f',
        onHitMonster: (m, hx, hy, worldCtx) => {
          const res = m.takeDamage(baseDmg, dirX * 75, dirY * 75, false, worldCtx);
          if (res.hit) {
            vfxLayer?.spawn('impacts/hit-spark', {
              x: Math.round(hx),
              y: Math.round(hy),
              angle: ang
            });
            spawnFloatingText(m.x, m.y - 24, `🏹 NẢY -${res.dmg}`, '#ffeaa7');
            host?.playSound?.('hit');
            gainSouls(2);
            const nextExclude = new Set(excludeIds);
            nextExclude.add(m.id);
            spawnRicochetArrow(hx, hy, nextExclude, bouncesLeft - 1, Math.max(1, baseDmg));
          }
        }
      })
    );
  }

  function buildHeroActorForFX() {
    const spr = worldTextures?.modelSprites?.[hero.dirKey];
    const img = spr ? getCachedSpriteImg(hero.dirKey, spr.dataUrl) : null;
    const isRanger = hero.dirKey === 'image';
    return pixelFX?.buildActorFromImage?.(img, isRanger ? 32 : 34, isRanger ? 32 : 41, hero.dirKey) || null;
  }

  function stopHasteEffect() {
    hero.hasteTimer = 0;
    if (hero.hasteFxEntry) {
      hero.hasteFxEntry.fx?.stop?.();
      hero.hasteFxEntry = null;
    }
  }

  function stopShieldEffect() {
    hero.shieldHp = 0;
    hero.shieldTimer = 0;
    if (hero.shieldFxEntry) {
      hero.shieldFxEntry.fx?.stop?.();
      hero.shieldFxEntry = null;
    }
  }

  function performDodgeRoll() {
    const dodgeCfg = BattlefieldConfig.DODGE;
    if (!active || exitTriggered || (host?.isLocked && host.isLocked())) return;
    if (hero.dodgeCooldown > 0 || hero.dodgeTimer > 0) return;

    const keys = host?.getKeysDown ? host.getKeysDown() : {};
    let dx = 0;
    let dy = 0;
    if (keys.KeyW || keys.ArrowUp) dy -= 1;
    if (keys.KeyS || keys.ArrowDown) dy += 1;
    if (keys.KeyA || keys.ArrowLeft) dx -= 1;
    if (keys.KeyD || keys.ArrowRight) dx += 1;

    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      dx /= len;
      dy /= len;
    } else {
      const fLen = Math.hypot(hero.facingX, hero.facingY) || 1;
      dx = hero.facingX / fLen;
      dy = hero.facingY / fLen;
    }

    hero.dodgeDirX = dx;
    hero.dodgeDirY = dy;
    hero.facingX = dx;
    hero.facingY = dy;
    hero.dodgeTimer = dodgeCfg.duration;
    hero.dodgeCooldown = dodgeCfg.cooldown;
    hero.invulnTimer = Math.max(hero.invulnTimer, dodgeCfg.invulnSec);
    hero.postRollBuffTimer = dodgeCfg.postRollBuffSec + getEnch('dynamo') * 0.6;
    dodgeTrailAccum = 0;

    vfxLayer?.spawn('spawn/poof', {
      x: Math.round(hero.x),
      y: Math.round(hero.y),
      seed: ((Math.random() * 9999) | 0) + 1
    });
    host?.playSound?.('dodge');
    updateBattleHUD();
  }

  function useArtifact(slotIdx) {
    const art = BattlefieldConfig.ARTIFACTS?.[slotIdx];
    const st = host?.getState?.();
    if (!art || !st || !active || exitTriggered) return;
    if (host?.isLocked && host.isLocked()) return;

    if (artifactCooldowns[slotIdx] > 0) {
      spawnFloatingText(hero.x, hero.y - 30, `⏳ ${artifactCooldowns[slotIdx].toFixed(1)}s`, '#b2bec3');
      host?.playSound?.('error');
      return;
    }

    const souls = st.souls || 0;
    if (souls < art.cost) {
      spawnFloatingText(hero.x, hero.y - 30, `Cần ${art.cost} ✨`, '#74b9ff');
      host?.playSound?.('error');
      return;
    }

    st.souls = souls - art.cost;
    const soulLv = getEnch('soul_siphon');
    const buffs = getFarmBuffs();
    const kit = getActiveRoleKit();
    const cdReduce = Math.max(
      0.45,
      (1 - (soulLv > 0 ? 0.12 + (soulLv - 1) * 0.1 : 0) - (buffs.frostFocus ? 0.2 : 0)) * (kit.cdrMult || 1)
    );
    artifactCooldowns[slotIdx] = Number((art.cooldown * cdReduce).toFixed(2));

    if (art.id === 'frost_nova') {
      vfxLayer?.spawn(
        'ice/frost-nova',
        { x: Math.round(hero.x), y: Math.round(hero.y), reach: 92, seed: ((Math.random() * 9999) | 0) + 1 },
        { layer: 'both' }
      );
      host?.playSound?.('frost');
      spawnFloatingText(hero.x, hero.y - 32, '❄️ BÙA BĂNG!', '#a6ecff', true);

      const originX = hero.x;
      const originY = hero.y;
      pendingEffects.push({
        timer: art.delaySec || 0.38,
        run: () => {
          const worldCtx = getCombatCtx();
          let frozenCount = 0;
          for (let i = 0; i < monsters.length; i++) {
            const m = monsters[i];
            if (!m.isAlive()) continue;
            const dx = m.x - originX;
            const dy = m.y - originY;
            const dist = Math.hypot(dx, dy);
            if (dist <= art.radius + m.radius) {
              const nx = dist > 0.01 ? dx / dist : 0;
              const ny = dist > 0.01 ? dy / dist : 1;
              const res = m.takeDamage(art.damage, nx * 165, ny * 165, false, worldCtx);
              if (res.hit) {
                frozenCount += 1;
                m.applySlow?.(art.slowSec);
                spawnFloatingText(m.x, m.y - 24, `❄️ -${res.dmg}`, '#74b9ff', true);
              }
            }
          }
          shakeTimer = Math.max(shakeTimer, 0.24);
          shakeAmp = Math.max(shakeAmp, 2.4);
          if (frozenCount > 0) {
            host?.playSound?.('hit');
          }
          updateBattleHUD();
        }
      });
    } else if (art.id === 'death_cap') {
      hero.hasteTimer = art.duration;
      host?.playSound?.('artifact');
      spawnFloatingText(hero.x, hero.y - 32, '🍄 NẤM TỐC!', '#a29bfe', true);
      if (!hero.hasteFxEntry && vfxLayer) {
        const actor = buildHeroActorForFX();
        hero.hasteFxEntry = vfxLayer.spawn(
          'status/haste',
          {
            x: Math.round(hero.x),
            y: Math.round(hero.y),
            flip: hero.facingX < -0.15,
            ...(actor ? { actor } : {})
          },
          { layer: 'both' }
        );
      }
    } else if (art.id === 'divine_shield') {
      const shAmt = Math.round(art.shieldHp * pvpScale());
      hero.shieldHp = Math.max(hero.shieldHp, shAmt);
      hero.shieldTimer = art.duration;
      stopPoisonEffect();
      host?.playSound?.('artifact');
      spawnFloatingText(hero.x, hero.y - 32, `🛡️ KHIÊN +${shAmt}!`, '#ffeaa7', true);
      if (!hero.shieldFxEntry && vfxLayer) {
        const actor = buildHeroActorForFX();
        hero.shieldFxEntry = vfxLayer.spawn(
          'holy/divine-shield',
          {
            x: Math.round(hero.x),
            y: Math.round(hero.y),
            radius: 26,
            ...(actor ? { actor } : {})
          },
          { layer: 'both' }
        );
      }
    }

    host?.refreshHUD?.();
    updateBattleHUD();
  }

  function performHeroAttack(aimX, aimY) {
    const combatCfg = BattlefieldConfig.PLAYER_COMBAT;
    if (hero.attackCooldown > 0 || hero.dodgeTimer > 0 || hero.stunTimer > 0 || !active || exitTriggered) return;

    const len = Math.hypot(aimX, aimY);
    if (len > 0.01) {
      hero.facingX = aimX / len;
      hero.facingY = aimY / len;
    }

    const hasteArt = BattlefieldConfig.ARTIFACTS?.find((a) => a.id === 'death_cap');
    const buffs = getFarmBuffs();
    const kit = getActiveRoleKit();
    const cdMult = (hero.hasteTimer > 0 ? hasteArt?.atkCooldownMult || 0.58 : 1.0) * (buffs.swiftSoup ? 0.78 : 1.0);
    const isRangedRole = kit.style === 'ranged';
    const dynamoLv = getEnch('dynamo');
    const swirlingLv = getEnch('swirling');
    const ricochetLv = getEnch('ricochet');
    const critLv = getEnch('crit_harvest');

    if (isRangedRole) {
      const rCfg = kit.ranged || BattlefieldConfig.PLAYER_COMBAT.ranger;
      hero.attackCooldown = (rCfg.cooldown || 0.3) * cdMult;
      hero.attackAnimTimer = 0.2;
      triggerHeroAnim(heroAnim, 'attack_1', { dirX: hero.facingX, dirY: hero.facingY, color: kit.accent });
      hero.shotCounter += 1;

      const isRollBuff = hero.postRollBuffTimer > 0;
      if (isRollBuff) hero.postRollBuffTimer = 0;

      const baseAng = Math.atan2(hero.facingY, hero.facingX);
      const spreadRad = BattlefieldConfig.PLAYER_COMBAT.ranger?.trickbowSpreadRad || 0.21;
      const angles = isRollBuff
        ? [baseAng - spreadRad, baseAng, baseAng + spreadRad]
        : [baseAng];

      // Pháp Sư luân phiên 3 nguyên tố rõ bản sắc: Lửa (Cháy) -> Điện (Giật lan) -> Băng (Đóng băng chậm)
      let elemTag = null;
      let projCore = rCfg.core || '#fff6d6';
      let projHitFx = rCfg.hitFx || 'impacts/hit-spark';
      if (rCfg.elementCycle) {
        const elems = [
          { id: 'fire',      label: '🔥 LỬA',  core: '#fb923c', fx: 'explosions/small-explosion', cc: 'burn:2.2' },
          { id: 'lightning', label: '⚡ ĐIỆN', core: '#38bdf8', fx: 'impacts/crit-hit',           cc: '' },
          { id: 'ice',       label: '❄️ BĂNG', core: '#bae6fd', fx: 'ice/frost-nova',             cc: 'slow:2.0' },
        ];
        elemTag = elems[hero.mageElemIdx % elems.length];
        hero.mageElemIdx = (hero.mageElemIdx + 1) % elems.length;
        projCore = elemTag.core;
        projHitFx = elemTag.fx;
      }

      // Nội tại Xạ Thủ: Đứng yên >= 1.0s chắc chắn Chí Mạng phát bắn này!
      const rangerSteadyCrit = kit.id === 'Ranger' && hero.standStillSec >= 1.0;
      if (rangerSteadyCrit) {
        hero.standStillSec = 0;
        spawnFloatingText(hero.x, hero.y - 34, '🎯 NGẮM CHUẨN CRIT!', '#fde047', true);
      }

      host?.playSound?.(rCfg.sound || 'arrow');
      host?.onBroadcastAction?.({
        actionType: 'attack',
        x: hero.x,
        y: hero.y - 8,
        dirX: hero.facingX,
        dirY: hero.facingY,
        role: kit.id,
        fxId: projHitFx,
        damage: 0,
      });
      if (isRollBuff) {
        spawnFloatingText(hero.x, hero.y - 30, `⚡ ${kit.meta?.nameVi?.toUpperCase() || 'TRICKSHOT'} ×3!`, kit.accent, true);
      }

      // Mục Sư: mỗi 3 đòn tự giải sạch Độc/Cháy/Chậm & hồi HP (x25 trong PvP)
      if (rCfg.healEvery3Shots && hero.shotCounter % 3 === 0) {
        const healed = healHeroAmount(rCfg.healEvery3Shots);
        cleanseHeroDebuffs();
        vfxLayer?.spawn('holy/heal', { x: Math.round(hero.x), y: Math.round(hero.y - 8) });
        spawnFloatingText(hero.x, hero.y - 34, `✨ TỊNH HÓA +${healed} HP!`, '#fef08a', true);
        host?.refreshHUD?.();
      }

      // Gundam: mỗi 3 đòn chém Đao Beam 360° & +1 Khiên Năng Lượng (x25 trong PvP)
      if (rCfg.beamSlashEvery3Shots && hero.shotCounter % 3 === 0) {
        vfxLayer?.spawn('melee/spin-slash', { x: Math.round(hero.x), y: Math.round(hero.y), radius: 58 }, { layer: 'both' });
        const shAdded = addHeroShield(1, 6, 5);
        spawnFloatingText(hero.x, hero.y - 34, `⚔️ ĐAO BEAM +${shAdded}🛡️!`, '#38bdf8', true);
        const wCtx = getCombatCtx();
        for (let i = 0; i < monsters.length; i++) {
          const m = monsters[i];
          if (!m.isAlive()) continue;
          const d = Math.hypot(m.x - hero.x, m.y - hero.y);
          if (d <= 66) {
            const dx = (m.x - hero.x) / Math.max(1, d);
            const dy = (m.y - hero.y) / Math.max(1, d);
            const r = m.takeDamage(5, dx * 150, dy * 150, true, wCtx);
            if (r.hit) spawnFloatingText(m.x, m.y - 24, `BEAM -${r.dmg}!`, '#38bdf8', true);
          }
        }
        if (battleMode === 'pvp') {
          hitRemotePlayersInArea(hero.x, hero.y, 66, 5, 'melee/spin-slash', true);
        }
      }

      if (swirlingLv > 0 && hero.shotCounter % 3 === 0) {
        triggerSwirlingPulse(hero.x, hero.y, swirlingLv * 2);
      }

      const critChanceBonus = (kit.critBonus || 0) + (critLv > 0 ? 0.12 + (critLv - 1) * 0.1 : 0) + (buffs.dragonMight ? 0.15 : 0);
      const critMult = combatCfg.critMultiplier + critLv * 0.25;
      const flatBonus = (kit.damageBonus || 0) + (buffs.dragonMight ? 2 : 0) + (isRollBuff ? 1 + dynamoLv : 0);

      angles.forEach((ang) => {
        const dirX = Math.cos(ang);
        const dirY = Math.sin(ang);
        projectiles.push(
          new BattleProjectile({
            owner: 'player',
            isArrow: kit.id === 'Ranger' || kit.id === 'Trapper',
            pierce: (rCfg.pierce || 0) + (isRollBuff && dynamoLv >= 2 ? 1 : 0),
            x: hero.x + dirX * 10,
            y: hero.y - 10 + dirY * 8,
            vx: dirX * (rCfg.speed || 310),
            vy: dirY * (rCfg.speed || 310),
            radius: rCfg.radius || 5,
            damage: ((rCfg.damage || 3) + flatBonus) * (rangerSteadyCrit ? 1.65 : 1),
            ccOnHit: rCfg.acidSplash ? 'corrode:3.0' : (rCfg.slowSecOnHit ? `slow:${rCfg.slowSecOnHit}` : (elemTag?.cc || null)),
            maxDist: rCfg.range || 220,
            core: projCore,
            onHitMonster: (m, hx, hy, worldCtx) => {
              const isCrit = rangerSteadyCrit || Math.random() < (combatCfg.critChance || 0.2) + critChanceBonus;
              const base = (rCfg.damage || 3) + flatBonus;
              const dmg = Math.max(1, Math.round(base * (isCrit ? critMult : 1)));
              const res = m.takeDamage(dmg, dirX * 95, dirY * 95, isCrit, worldCtx);
              if (res.hit) {
                registerRoleHitPassives(kit, hx, hy);
                vfxLayer?.spawn(isCrit ? 'impacts/crit-hit' : projHitFx, {
                  x: Math.round(hx),
                  y: Math.round(hy),
                  angle: ang
                });
                spawnFloatingText(
                  m.x,
                  m.y - 24,
                  elemTag ? `${elemTag.label} -${res.dmg}` : (isCrit ? `CRIT -${res.dmg}!` : `-${res.dmg}`),
                  isCrit ? '#facc15' : kit.accent,
                  isCrit
                );
                if (rCfg.slowSecOnHit) {
                  m.applySlow(rCfg.slowSecOnHit);
                }
                if (rCfg.acidSplash) {
                  m.applyCorrode(3.0);
                  vfxLayer?.spawn('nature/acid-splash', { x: Math.round(hx), y: Math.round(hy) });
                  for (let j = 0; j < monsters.length; j++) {
                    const o = monsters[j];
                    if (o.id !== m.id && o.isAlive() && Math.hypot(o.x - hx, o.y - hy) <= 44) {
                      o.applyCorrode(3.0);
                      o.takeDamage(2, 0, 0, false, worldCtx);
                    }
                  }
                }
                if (elemTag) {
                  if (elemTag.id === 'fire') m.applyBurn(2.2);
                  else if (elemTag.id === 'ice') m.applySlow(2.2);
                  else if (elemTag.id === 'lightning') {
                    for (let j = 0; j < monsters.length; j++) {
                      const o = monsters[j];
                      if (o.id !== m.id && o.isAlive() && Math.hypot(o.x - hx, o.y - hy) <= 68) {
                        const lr = o.takeDamage(3, 0, 0, false, worldCtx);
                        if (lr.hit) spawnFloatingText(o.x, o.y - 22, `⚡ -${lr.dmg}`, '#38bdf8');
                        break;
                      }
                    }
                  }
                }
                host?.playSound?.('hit');
                gainSouls(combatCfg.soulPerHit || 4);
                if (ricochetLv > 0) {
                  spawnRicochetArrow(hx, hy, new Set([m.id]), ricochetLv, Math.max(2, Math.round(base * 0.75)));
                }
                updateBattleHUD();
              }
            }
          })
        );
      });
      return;
    }

    const comboList = kit.meleeCombo || combatCfg.meleeCombo || [
      { fxId: combatCfg.meleeFxId || 'melee/sword-slash', dmgMult: 1, range: combatCfg.attackRange, arcRad: combatCfg.attackArcRad, cooldown: combatCfg.attackCooldown, pushMult: 1, fullCircle: false }
    ];
    const stepIdx = hero.comboStep % comboList.length;
    const stepCfg = comboList[stepIdx];
    hero.comboStep = (stepIdx + 1) % comboList.length;
    hero.comboResetTimer = combatCfg.comboResetSec || 0.95;

    if (kit.comboShieldOn3rd && stepIdx === comboList.length - 1) {
      const shAdded = addHeroShield(kit.comboShieldOn3rd, 6, 5);
      spawnFloatingText(hero.x, hero.y - 34, `🛡️ +${shAdded} KHIÊN THÁNH!`, '#fde047', true);
    }

    const dynamoActive = hero.postRollBuffTimer > 0;
    if (dynamoActive) {
      hero.postRollBuffTimer = 0;
      spawnFloatingText(hero.x, hero.y - 30, '⚡ ĐỘNG NĂNG!', '#f1c40f', true);
    }

    hero.attackCooldown = (stepCfg.cooldown || combatCfg.attackCooldown) * cdMult;
    hero.attackAnimTimer = 0.24;
    triggerHeroAnim(heroAnim, `attack_${Math.min(3, Math.max(1, hero.comboStep || 1))}`, {
      dirX: hero.facingX,
      dirY: hero.facingY,
      color: kit.accent,
    });
    host?.playSound?.('step');

    const fxId = stepCfg.fxId || 'melee/sword-slash';
    const flip = hero.facingX < -0.15;
    const rawAng = Math.atan2(hero.facingY, hero.facingX);
    const fxAngle = flip ? rawAng - Math.PI : rawAng;

    if (stepCfg.fullCircle) {
      vfxLayer?.spawn(
        fxId,
        {
          x: Math.round(hero.x),
          y: Math.round(hero.y),
          radius: 46 + swirlingLv * 4,
          seed: ((Math.random() * 999) | 0) + 1
        },
        { layer: 'both' }
      );
    } else {
      vfxLayer?.spawn(fxId, {
        x: Math.round(hero.x + hero.facingX * 8),
        y: Math.round(hero.y - 4 + hero.facingY * 6),
        flip,
        angle: fxAngle,
        seed: ((Math.random() * 999) | 0) + 1
      });
    }

    const actHits = pixelFX?.getActHits?.(fxId) || [];
    const hitData = actHits[0] || { t: 0.06, freeze: 0.12, shake: 0.16, amp: 2, push: 2.6 };

    pendingSwings.push({
      timer: Math.max(0.01, hitData.t || 0.06),
      dirX: hero.facingX,
      dirY: hero.facingY,
      hitData,
      stepCfg,
      dynamoMult: dynamoActive ? 1.35 + dynamoLv * 0.3 : 1.0,
      swirlingBonus: stepCfg.fullCircle && swirlingLv > 0 ? swirlingLv * 2 : 0
    });
  }

  function resolvePendingSwing(sw) {
    const combatCfg = BattlefieldConfig.PLAYER_COMBAT;
    const stepCfg = sw.stepCfg || {};
    const buffs = getFarmBuffs();
    const critLv = getEnch('crit_harvest');
    const ricochetLv = getEnch('ricochet');
    const range = (stepCfg.range || combatCfg.attackRange) + (sw.swirlingBonus > 0 ? 12 : 0);
    const minDot = Math.cos((stepCfg.arcRad || combatCfg.attackArcRad || 1.6) * 0.5);
    const worldCtx = getCombatCtx();
    let hitAny = false;
    let totalSouls = 0;
    let firstHitMonster = null;

    const critChance = combatCfg.critChance + (critLv > 0 ? 0.12 + (critLv - 1) * 0.1 : 0) + (buffs.dragonMight ? 0.15 : 0);
    const critMult = combatCfg.critMultiplier + critLv * 0.25;
    const baseDmg = combatCfg.attackDamage + (buffs.dragonMight ? 2 : 0);

    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m.isAlive()) continue;
      const dx = m.x - hero.x;
      const dy = m.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + m.radius) continue;

      const nx = dist > 0.01 ? dx / dist : sw.dirX;
      const ny = dist > 0.01 ? dy / dist : sw.dirY;
      if (!stepCfg.fullCircle) {
        const dot = nx * sw.dirX + ny * sw.dirY;
        if (dist > 18 && dot < minDot) continue;
      }

      const kit = getActiveRoleKit();
      const isBackstab = kit.id === 'Assassin' && (nx * (m.facingX || 0) + ny * (m.facingY || 0)) > 0.2;
      const isCrit = Math.random() < critChance + (kit.critBonus || 0);
      const backMult = isBackstab ? 1.3 : 1.0;
      const dmg = Math.max(
        1,
        Math.round(
          ((baseDmg + (kit.damageBonus || 0)) * (stepCfg.dmgMult || 1) * (sw.dynamoMult || 1) * backMult + (sw.swirlingBonus || 0)) *
            (isCrit ? critMult : 1)
        )
      );
      const pushScale = (sw.hitData.push || 2.5) * (stepCfg.pushMult || 1) * 58;
      const swingCtx = stepCfg.shieldBreak ? { ...worldCtx, armorPierce: true } : worldCtx;
      const res = m.takeDamage(dmg, nx * pushScale, ny * pushScale, isCrit, swingCtx);

      if (res.hit) {
        hitAny = true;
        registerRoleHitPassives(kit, m.x, m.y);
        if (!firstHitMonster) firstHitMonster = m;
        totalSouls += combatCfg.soulPerHit || 4;
        vfxLayer?.spawn(isCrit ? 'impacts/crit-hit' : 'impacts/hit-spark', {
          x: Math.round(m.x),
          y: Math.round(m.y - 10),
          angle: Math.atan2(ny, nx)
        });
        const hitLabel = isBackstab
          ? `🗡️ ĐÂM LÉN -${res.dmg}!`
          : isCrit
            ? `CRIT -${res.dmg}!`
            : stepCfg.label
              ? `${stepCfg.label} -${res.dmg}`
              : `-${res.dmg}`;
        spawnFloatingText(
          m.x,
          m.y - 24,
          hitLabel,
          isBackstab ? '#fb7185' : isCrit ? '#f1c40f' : stepCfg.fullCircle ? '#74b9ff' : '#ffffff',
          isBackstab || isCrit || Boolean(stepCfg.fullCircle)
        );
      }
    }

    if (battleMode === 'pvp') {
      const kit = getActiveRoleKit();
      const baseDmg = Math.max(1, Math.round(((BattlefieldConfig.PLAYER_COMBAT.attackDamage || 3) + (kit.damageBonus || 0)) * (stepCfg.dmgMult || 1)));
      hitRemotePlayersInArea(
        hero.x,
        hero.y,
        (stepCfg.range || 52) + 8,
        baseDmg,
        'impacts/hit-spark',
        Boolean(stepCfg.fullCircle),
        null,
        stepCfg.shieldBreak ? 'sbreak:1' : ''
      );
      host?.onBroadcastAction?.({
        actionType: 'attack',
        x: hero.x + hero.facingX * 12,
        y: hero.y - 4 + hero.facingY * 8,
        dirX: hero.facingX,
        dirY: hero.facingY,
        role: kit.id,
        fxId: stepCfg.fxId || 'melee/sword-slash',
        damage: 0,
      });
    }

    if (hitAny) {
      host?.playSound?.('hit');
      if (totalSouls > 0) gainSouls(totalSouls);
      if (ricochetLv > 0 && firstHitMonster && Math.random() < 0.3 + (ricochetLv - 1) * 0.2) {
        spawnRicochetArrow(firstHitMonster.x, firstHitMonster.y - 8, new Set([firstHitMonster.id]), 1, 2 + ricochetLv);
      }
      hitStopTimer = Math.max(hitStopTimer, Math.min(0.14, sw.hitData.freeze || 0.1));
      shakeTimer = Math.max(shakeTimer, sw.hitData.shake || 0.15);
      shakeAmp = Math.max(shakeAmp, sw.hitData.amp || 2);
      updateBattleHUD();
    }
  }

  function applyHasteBuff(durationSec) {
    hero.hasteTimer = Math.max(hero.hasteTimer, durationSec);
    if (!hero.hasteFxEntry && vfxLayer) {
      const actor = buildHeroActorForFX();
      hero.hasteFxEntry = vfxLayer.spawn(
        'status/haste',
        { x: Math.round(hero.x), y: Math.round(hero.y), flip: hero.facingX < -0.15, ...(actor ? { actor } : {}) },
        { layer: 'both' }
      );
    }
  }

  function buildSkillExecutorApi() {
    return {
      hero,
      cursorWorld,
      monsters,
      remotePlayers,
      projectiles,
      skillZones,
      pendingEffects,
      vfxLayer,
      mobaVfx,
      particles,
      lighting,
      isBlocked2D,
      isEnemyRemote,
      spawnFloatingText,
      playSound: (s) => host?.playSound?.(s),
      refreshHUD: () => host?.refreshHUD?.(),
      addHeroShield,
      healHeroAmount,
      cleanseHeroDebuffs,
      applyHasteBuff,
      getCombatCtx,
      hitAreaDual: ({ x, y, radius, pveDmg, pvpDmg, knock = 150, cc = null, fxId = 'impacts/hit-spark', color = '#facc15', armorPierce = false, quiet = false }) => {
        const wCtx = armorPierce ? { ...getCombatCtx(), armorPierce: true } : getCombatCtx();
        for (let i = 0; i < monsters.length; i++) {
          const m = monsters[i];
          if (!m.isAlive()) continue;
          const dx = m.x - x;
          const dy = m.y - y;
          const d = Math.hypot(dx, dy);
          if (d <= radius + m.radius) {
            const nx = dx / Math.max(1, d);
            const ny = dy / Math.max(1, d);
            const res = m.takeDamage(pveDmg, nx * knock, ny * knock, !quiet, wCtx);
            if (cc) {
              if (cc.stun) m.applyStun(cc.stun);
              if (cc.root) m.applyRoot(cc.root);
              if (cc.slow) m.applySlow(cc.slow);
              if (cc.burn) m.applyBurn(cc.burn);
              if (cc.corrode) m.applyCorrode(cc.corrode);
            }
            if (res.hit) {
              gainSouls(quiet ? 1 : 3);
              spawnFloatingText(m.x, m.y - 24, quiet ? `-${res.dmg}` : `-${res.dmg}!`, color, !quiet);
            }
          }
        }
        if (battleMode === 'pvp') {
          const ccParts = [];
          if (cc?.pvpStun || cc?.stun) ccParts.push(`stun:${cc.pvpStun || Math.min(1.0, cc.stun)}`);
          if (cc?.pvpRoot || cc?.root) ccParts.push(`root:${cc.pvpRoot || Math.min(1.0, cc.root)}`);
          if (cc?.slow) ccParts.push(`slow:${Math.min(2.0, cc.slow)}`);
          if (cc?.burn) ccParts.push(`burn:${Math.min(3.0, cc.burn)}`);
          if (cc?.corrode) ccParts.push(`corrode:${Math.min(3.5, cc.corrode)}`);
          if (cc?.shieldBreak) ccParts.push('sbreak:1');
          hitRemotePlayersInArea(x, y, radius, pveDmg, fxId, true, pvpDmg, ccParts.join('|'));
        }
      },
    };
  }

  function triggerRoleSkill(slotKey, aimOverride = null) {
    const slot = String(slotKey || 'Q').toUpperCase();
    if (!active || exitTriggered || hero.stunTimer > 0) return;
    if (host?.isLocked && host.isLocked()) return;
    const st = host?.getState?.();
    const kit = getActiveRoleKit();
    const sk = kit.skills?.[slot];
    if (!st || !sk) return;

    const cdLeft = hero.skillCooldowns?.[slot] || 0;
    if (cdLeft > 0.05) {
      host?.playSound?.('error');
      spawnFloatingText(hero.x, hero.y - 30, `⏳ [${slot}] ${cdLeft.toFixed(1)}s`, '#cbd5e1');
      return;
    }
    const cost = sk.cost ?? (slot === 'R' ? 50 : 12);
    if ((st.souls || 0) < cost) {
      host?.playSound?.('error');
      spawnFloatingText(hero.x, hero.y - 30, `⚡ CẦN ${cost}!`, '#74b9ff');
      return;
    }

    const tl = getSkillTimeline(sk.vfxKey);
    const vfxSeed = ((Math.random() * 99999) | 0) + 1;
    st.souls = Math.max(0, (st.souls || 0) - cost);
    const finalCd = Number(((sk.cooldown || 6) * (kit.cdrMult || 1)).toFixed(2));
    hero.skillCooldowns[slot] = finalCd;
    if (slot === 'Q') hero.skillCooldownQ = finalCd;
    triggerHeroAnim(heroAnim, tl.anim, { dirX: hero.facingX, dirY: hero.facingY, color: tl.c1, force: slot === 'R' });
    lighting.triggerZoomPunch(tl.zoomPunch);
    if (tl.flash) lighting.triggerFlash(tl.flash, slot === 'R' ? 0.28 : 0.14);

    if (slot === 'R') {
      hero.ultCooldown = finalCd;
      hero.invulnTimer = Math.max(hero.invulnTimer, 0.65);
      shakeTimer = Math.max(shakeTimer, 0.34);
      shakeAmp = Math.max(shakeAmp, 4.2);
      lighting.triggerVignette('#040712', 0.56, 1.5);
      ultiCinematic.trigger(kit.id, {
        isPvp: battleMode === 'pvp',
        casterName: st?.displayName || kit.meta?.nameVi || kit.id,
      });
      host?.playSound?.('roar');
    } else {
      shakeTimer = Math.max(shakeTimer, 0.14);
      shakeAmp = Math.max(shakeAmp, 2.0);
    }

    if (aimOverride && Number.isFinite(aimOverride.dirX) && Number.isFinite(aimOverride.dirY)) {
      const al = Math.hypot(aimOverride.dirX, aimOverride.dirY) || 1;
      hero.facingX = aimOverride.dirX / al;
      hero.facingY = aimOverride.dirY / al;
    } else if (cursorWorld.active) {
      const cdx = cursorWorld.x - hero.x;
      const cdy = cursorWorld.y - (hero.y - 8);
      const cl = Math.hypot(cdx, cdy);
      if (cl > 6) {
        hero.facingX = cdx / cl;
        hero.facingY = cdy / cl;
      }
    }

    spawnFloatingText(hero.x, hero.y - 38, sk.nameVi.toUpperCase(), kit.accent, slot === 'R');
    host?.onBroadcastAction?.({
      actionType: slot === 'R' ? 'ultimate' : `skill_${slot.toLowerCase()}`,
      x: hero.x,
      y: hero.y - 6,
      dirX: hero.facingX,
      dirY: hero.facingY,
      role: kit.id,
      fxId: sk.vfxKey || 'impacts/crit-hit',
      label: sk.nameVi,
      seed: vfxSeed,
      damage: 0,
    });

    executeRoleSkill(kit, slot, buildSkillExecutorApi(), aimOverride);
    host?.refreshHUD?.();
    updateBattleHUD();
  }

  function triggerRoleSkillQ() {
    triggerRoleSkill('Q');
  }

  function triggerRoleUltimate() {
    triggerRoleSkill('R');
  }

  function recordTrainingDmg(dmg) {
    if (battleMode !== 'training' || dmg <= 0) return;
    const now = performance.now();
    if (dpsStats.firstHitAt === 0 || now - dpsStats.lastHitAt > 5000) {
      dpsStats.totalDmg = 0;
      dpsStats.hits = 0;
      dpsStats.firstHitAt = now;
    }
    dpsStats.totalDmg += dmg;
    dpsStats.hits += 1;
    dpsStats.lastHitAt = now;
  }

  function spawnTrainingTarget(typeKey = 'dummy') {
    const px = 480;
    const py = 285;
    if (typeKey === 'dummy') {
      const mCfg = {
        ...BattlefieldConfig.MONSTERS.skeleton_swordsman,
        id: 'training_dummy',
        name: '🎯 Bù Nhìn Tập Đánh',
        maxHp: 9999,
        damage: 0,
        speed: 0,
        chaseSpeed: 0,
        detectRange: 0,
        attackRange: 0,
      };
      const mon = createBattlefieldMonster('skeleton_swordsman', px, py, mCfg);
      mon.chooseAttack = () => null;
      mon.updateChaseMovement = () => {};
      mon.onBeforeDamage = (amt) => {
        recordTrainingDmg(amt);
        return null;
      };
      monsters.push(mon);
      vfxLayer?.spawn('spawn/spawn-portal', { x: px, y: py }, { layer: 'back' });
      updateBattleHUD();
      return;
    }
    const baseCfg = BattlefieldConfig.MONSTERS[typeKey] || BattlefieldConfig.MONSTERS.cave_spider;
    const mon = createBattlefieldMonster(typeKey, px + (Math.random() - 0.5) * 80, py + (Math.random() - 0.5) * 40, baseCfg);
    const origBefore = mon.onBeforeDamage?.bind(mon);
    mon.onBeforeDamage = (amt, kx, ky, ic, c) => {
      recordTrainingDmg(amt);
      return origBefore ? origBefore(amt, kx, ky, ic, c) : null;
    };
    monsters.push(mon);
    vfxLayer?.spawn('spawn/spawn-portal', { x: Math.round(mon.x), y: Math.round(mon.y) }, { layer: 'back' });
    updateBattleHUD();
  }

  function damageHero(amount, kbX = 0, kbY = 0, label = '') {
    const st = host?.getState?.();
    if (!st || !active || exitTriggered) return false;
    if (gmFlags.godMode) return false;
    const isPoison = label === 'ĐỘC' || label === 'CHÁY';
    if (!isPoison && (hero.dodgeTimer > 0 || hero.invulnTimer > 0)) return false;
    if (hero.corrodeTimer > 0 && amount > 0) {
      amount = Math.max(1, Math.round(amount * 1.2));
    }

    const kit = getActiveRoleKit();
    if (!isPoison && kit.dodgeChance > 0 && Math.random() < kit.dodgeChance) {
      hero.invulnTimer = 0.35;
      host?.playSound?.('dodge');
      spawnFloatingText(hero.x, hero.y - 30, '💨 NÉ ĐÒN!', kit.accent, true);
      return false;
    }

    if (!isPoison && hero.shieldHp > 0) {
      const absorbed = Math.min(hero.shieldHp, amount);
      hero.shieldHp -= absorbed;
      amount -= absorbed;
      hero.invulnTimer = 0.35;
      host?.playSound?.('shieldBlock');
      vfxLayer?.spawn('impacts/shield-block', {
        x: Math.round(hero.x),
        y: Math.round(hero.y - 10),
        angle: Math.atan2(hero.facingY, hero.facingX)
      });
      spawnFloatingText(hero.x, hero.y - 30, `🛡️ CHẮN!`, '#ffeaa7', true);

      const shieldArt = BattlefieldConfig.ARTIFACTS?.find((a) => a.id === 'divine_shield');
      const pushR = shieldArt?.pushRadius || 68;
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        if (!m.isAlive()) continue;
        const dx = m.x - hero.x;
        const dy = m.y - hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d <= pushR) {
          m.knockVx += (dx / d) * 180;
          m.knockVy += (dy / d) * 180;
        }
      }

      if (hero.shieldHp <= 0) {
        stopShieldEffect();
      }
      updateBattleHUD();
      if (amount <= 0) return false;
    }

    st.hp = Math.max(0, st.hp - amount);
    if (!isPoison) {
      hero.invulnTimer = BattlefieldConfig.PLAYER_COMBAT.invulnDuration;
      hero.damageFlickerTimer = BattlefieldConfig.PLAYER_COMBAT.invulnDuration;
      hero.knockVx += kbX;
      hero.knockVy += kbY;
      shakeTimer = Math.max(shakeTimer, 0.2);
      shakeAmp = Math.max(shakeAmp, 2.5);
      triggerHeroAnim(heroAnim, 'hurt', { force: true });
      lighting.triggerFlash('#ef4444', 0.18, 4.5);
      host?.playSound?.('error');
    }

    spawnFloatingText(
      hero.x,
      hero.y - 28,
      label ? `-${amount} ${label}` : `-${amount}`,
      isPoison ? '#8eea3f' : '#ff4757',
      !isPoison
    );
    host?.refreshHUD?.();
    updateBattleHUD();

    if (st.hp <= 0) {
      triggerHeroAnim(heroAnim, 'death', { force: true });
      vfxLayer?.spawn('spawn/disintegrate', { x: Math.round(hero.x), y: Math.round(hero.y) });
      stopPoisonEffect();
      stopHasteEffect();
      stopShieldEffect();
      if (battleMode === 'pvp') {
        spectating = true;
        moveTarget = null;
        const aliveRemotes = Array.from(remotePlayers.values()).filter((rp) => (rp.hp || 0) > 0);
        spectateTargetId = aliveRemotes[0]?.userId || null;
        host?.onEnterSpectator?.();
        updateBattleHUD();
      } else {
        exitTriggered = true;
        host?.onHeroDefeated?.();
      }
    }
    return true;
  }

  function applyPoisonToHero() {
    const combatCfg = BattlefieldConfig.PLAYER_COMBAT;
    hero.poisonTimer = combatCfg.poisonDuration;
    if (hero.poisonTickTimer <= 0) {
      hero.poisonTickTimer = combatCfg.poisonTickInterval;
    }

    if (!hero.poisonFxEntry && vfxLayer) {
      const spr = worldTextures?.modelSprites?.[hero.dirKey];
      const img = spr ? getCachedSpriteImg(hero.dirKey, spr.dataUrl) : null;
      const actor = pixelFX?.buildActorFromImage?.(img, 34, 41, hero.dirKey);
      if (actor) {
        hero.poisonFxEntry = vfxLayer.spawn('status/poisoned', {
          x: Math.round(hero.x),
          y: Math.round(hero.y),
          flip: hero.facingX < -0.15,
          actor
        });
      }
    }
    updateBattleHUD();
  }

  function stopPoisonEffect() {
    hero.poisonTimer = 0;
    if (hero.poisonFxEntry) {
      hero.poisonFxEntry.fx?.stop?.();
      hero.poisonFxEntry = null;
    }
  }

  function grantMonsterKillRewards(mon) {
    const st = host?.getState?.();
    if (!st) return;
    const cfg = mon.cfg;
    const drops = cfg.dropRates || {};
    const critLv = getEnch('crit_harvest');
    const leechLv = getEnch('leeching');
    const goldAmt = cfg.goldMin + Math.floor(Math.random() * (cfg.goldMax - cfg.goldMin + 1));

    if (Math.random() <= (drops.gold ?? 1)) {
      lootDrops.push(new LootDrop('gold', mon.x, mon.y, goldAmt));
    }
    if (Math.random() <= (drops.heart ?? 0.25)) {
      lootDrops.push(new LootDrop('heart', mon.x + 6, mon.y, 2));
    }
    if (Math.random() <= (drops.seed ?? 0.15) + critLv * 0.12) {
      lootDrops.push(new LootDrop('seed', mon.x - 6, mon.y, 1));
    }

    if (leechLv > 0 && Math.random() < 0.35 + (leechLv - 1) * 0.25) {
      const healAmt = leechLv >= 2 ? 2 : 1;
      st.hp = Math.min(st.maxHp, st.hp + healAmt);
      spawnFloatingText(hero.x, hero.y - 38, `❤️ HÚT +${healAmt}`, '#ff6b81');
    }

    if (cfg.isBoss) {
      st.seeds.dragon_fruit = (st.seeds.dragon_fruit || 0) + 1;
      st.seeds.frost_berry = (st.seeds.frost_berry || 0) + 1;
      spawnFloatingText(mon.x, mon.y - 36, '🐉 +1 HẠT RỒNG & BĂNG!', '#ff9f43', true);
      host?.showToast?.('🌱 Boss Rồng Đá rớt +1 Hạt Thanh Long Rồng Đá & +1 Hạt Quả Băng!');
    } else if ((mon.type === 'shadow_mage' || mon.type === 'explosive_shroom') && Math.random() < 0.3) {
      st.seeds.frost_berry = (st.seeds.frost_berry || 0) + 1;
      spawnFloatingText(mon.x, mon.y - 32, '🫐 +1 HẠT BĂNG!', '#48dbfb');
    }

    host?.grantBattleReward?.({ exp: cfg.expReward || 20 });
    gainSouls(BattlefieldConfig.PLAYER_COMBAT.soulPerKill || 15, true);
    updateBattleHUD();
  }

  function collectLoot(drop) {
    const st = host?.getState?.();
    if (!st) return;
    if (drop.type === 'gold') {
      st.gold += drop.amount;
      host?.playSound?.('harvest');
      spawnFloatingText(hero.x, hero.y - 24, `+${drop.amount} 🪙`, '#f1c40f');
    } else if (drop.type === 'heart') {
      const healed = Math.min(st.maxHp - st.hp, drop.amount);
      st.hp = Math.min(st.maxHp, st.hp + drop.amount);
      host?.playSound?.('plant');
      spawnFloatingText(hero.x, hero.y - 24, `+${healed || drop.amount} ❤️`, '#ff6b81');
    } else if (drop.type === 'seed') {
      const keys = ['carrot', 'tomato', 'potato'];
      const rk = keys[Math.floor(Math.random() * keys.length)];
      st.seeds[rk] = (st.seeds[rk] || 0) + drop.amount;
      host?.playSound?.('plant');
      spawnFloatingText(hero.x, hero.y - 24, `+${drop.amount} Hạt giống`, '#55efc4');
    }
    host?.refreshHUD?.();
    updateBattleHUD();
  }

  function grantChestRewards() {
    const rc = BattlefieldConfig.REWARD_CHEST;
    const st = host?.getState?.();
    if (!st) return;
    st.gold += rc.goldBonus;
    if (rc.healFull) st.hp = st.maxHp;
    if (rc.seedReward) {
      st.seeds[rc.seedReward.key] = (st.seeds[rc.seedReward.key] || 0) + rc.seedReward.qty;
    }
    if (Array.isArray(rc.rareSeeds)) {
      rc.rareSeeds.forEach((rs) => {
        st.seeds[rs.key] = (st.seeds[rs.key] || 0) + rs.qty;
      });
    }
    host?.grantBattleReward?.({ exp: rc.expBonus });
    host?.playSound?.('harvest');
    host?.refreshHUD?.();
    host?.showToast?.(
      `🎁 Mở Rương Thưởng! +${rc.goldBonus} Vàng, +${rc.expBonus} EXP, hồi đầy HP, +Hạt Bí Ngô & Hạt Giống Hiếm!`
    );
    spawnFloatingText(480, 295, `+${rc.goldBonus} 🪙 RƯƠNG!`, '#f1c40f', true);
    updateBattleHUD();
    if (rc.grantEnchantDraft) {
      host?.onOpenEnchantDraft?.('🎁 Rương Thưởng Hang Động');
    }
  }

  function drawMapFloor(c) {
    const mapImg = getSprite(ANCIENT_CAVE_MAP_IMG);
    if (mapImg) {
      c.drawImage(mapImg, 0, 0, MAP_W, MAP_H);
    } else {
      c.fillStyle = '#25232b';
      c.fillRect(0, 0, MAP_W, MAP_H);
    }

    // Dải ánh sáng chỉ lối ra phía Nam (cầu thang trung tâm bên dưới)
    const exX = 13.5 * TILE;
    const exY = 20 * TILE;
    const exW = 3 * TILE;
    const pulse = 0.55 + Math.sin(animTime * 4) * 0.25;

    if (exitUnlocked) {
      c.fillStyle = `rgba(250, 204, 21, ${pulse * 0.34})`;
      c.fillRect(exX + 4, exY + 2, exW - 8, TILE + 12);
      c.strokeStyle = '#facc15';
      c.lineWidth = 2;
      c.strokeRect(exX + 5, exY + 3, exW - 10, TILE + 10);
      c.fillStyle = 'rgba(20, 14, 9, 0.88)';
      c.fillRect(exX - 6, exY - 18, exW + 12, 14);
      c.fillStyle = '#fde047';
      c.font = 'bold 9px monospace';
      c.textAlign = 'center';
      c.fillText('↓ LỐI RA LÀNG CỔ ↓', exX + exW / 2, exY - 8);
    } else {
      c.fillStyle = `rgba(239, 68, 68, ${pulse * 0.28})`;
      c.fillRect(exX + 2, exY - 4, exW - 4, 6);
      c.fillStyle = '#f87171';
      c.fillRect(exX + 2, exY - 2, exW - 4, 2);
      c.fillStyle = 'rgba(20, 14, 9, 0.88)';
      c.fillRect(exX - 28, exY - 19, exW + 56, 13);
      c.fillStyle = '#fca5a5';
      c.font = 'bold 8px monospace';
      c.textAlign = 'center';
      c.fillText(`🔒 HẠ HẾT ${BattlefieldConfig.WAVES.length} ĐỢT MỞ LỐI RA`, exX + exW / 2, exY - 10);
    }
  }

  function drawTreeProp(c, tr) {
    const px = Math.round(tr.x);
    const py = Math.round(tr.y);
    const pineImg = getSprite(PC_PINE);
    c.fillStyle = 'rgba(0,0,0,0.34)';
    c.beginPath();
    c.ellipse(px, py + 2, 18, 6, 0, 0, Math.PI * 2);
    c.fill();
    if (pineImg) {
      const sy = tr.variant === 0 ? 4 : 84;
      c.drawImage(pineImg, 4, sy, 37, 76, px - 24, py - 84, 48, 92);
    } else {
      c.fillStyle = '#2e7d32';
      c.fillRect(px - 18, py - 46, 36, 30);
    }
  }

  function drawRockProp(c, rk) {
    const px = Math.round(rk.x);
    const py = Math.round(rk.y);
    const rockImg = getSprite(PC_ROCKS);
    c.fillStyle = 'rgba(0,0,0,0.34)';
    c.beginPath();
    c.ellipse(px, py + 2, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    if (rockImg) {
      c.drawImage(rockImg, 98, 19, 28, 43, px - 16, py - 38, 32, 46);
      c.drawImage(rockImg, 146, 279, 57, 25, px - 14, py - 10, 28, 14);
    } else {
      c.fillStyle = '#6c757d';
      c.fillRect(px - 12, py - 14, 24, 16);
    }
  }

  function drawBushProp(c, bs) {
    const px = Math.round(bs.x);
    const py = Math.round(bs.y);
    const vegImg = getSprite(PC_VEG);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath();
    c.ellipse(px, py + 2, 12, 4, 0, 0, Math.PI * 2);
    c.fill();
    if (vegImg) {
      c.drawImage(vegImg, 5, 34, 36, 31, px - 17, py - 24, 34, 28);
    } else {
      c.fillStyle = '#388e3c';
      c.fillRect(px - 10, py - 12, 20, 13);
    }
  }

  function drawCampfireLogs(c) {
    const px = CAMPFIRE.x;
    const py = CAMPFIRE.y;
    const f4 = Math.floor(animTime * 8) % 4;
    const bonImg = getSprite(PC_BONFIRE);
    const fireImg = getSprite(PC_FIRE);
    const smokeImg = getSprite(PC_SMOKE);

    const flicker = 0.28 + Math.sin(animTime * 9) * 0.07;
    const grad = c.createRadialGradient(px, py - 4, 4, px, py - 4, 64);
    grad.addColorStop(0, `rgba(255, 165, 50, ${flicker})`);
    grad.addColorStop(1, 'rgba(255, 100, 10, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(px, py - 4, 64, 0, Math.PI * 2);
    c.fill();

    if (smokeImg) {
      c.save();
      c.globalAlpha = 0.55;
      c.drawImage(smokeImg, f4 * 32, 0, 32, 48, px - 16, py - 54, 32, 48);
      c.restore();
    }
    if (bonImg) c.drawImage(bonImg, f4 * 32, 0, 32, 32, px - 16, py - 16, 32, 32);
    if (fireImg) c.drawImage(fireImg, f4 * 32, 0, 32, 48, px - 14, py - 36, 28, 42);
  }

  function drawTorchPost(c, t) {
    const px = Math.round(t.x);
    const py = Math.round(t.y);
    const brazierImg = getSprite(PC_BRAZIER);
    const f8 = Math.floor(animTime * 10 + px) % 8;

    const flicker = 0.24 + Math.sin(animTime * 8 + px) * 0.06;
    const grad = c.createRadialGradient(px, py - 14, 2, px, py - 14, 44);
    grad.addColorStop(0, `rgba(251, 146, 60, ${flicker})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(px, py - 14, 44, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#3b322c';
    c.fillRect(px - 4, py - 12, 8, 12);
    c.fillStyle = '#6b5e54';
    c.fillRect(px - 5, py - 14, 10, 3);
    if (brazierImg) {
      c.drawImage(brazierImg, f8 * 32, 0, 32, 48, px - 10, py - 34, 20, 26);
    }
  }

  function drawHero(c) {
    const st = host?.getState ? host.getState() : {};
    const roleId = st.activeRole || 'Farmer';
    const kit = getActiveRoleKit();

    for (let i = 0; i < dodgeTrails.length; i++) {
      const tr = dodgeTrails[i];
      const { img: imgTr } = getPart6HeroImg(roleId, tr.dirKey, false, 0);
      const alpha = Math.max(0, Math.min(0.45, (tr.life / tr.maxLife) * 0.45));
      c.save();
      c.globalAlpha = alpha;
      if (imgTr && imgTr.complete && imgTr.naturalWidth > 0) {
        c.drawImage(imgTr, Math.round(tr.x - 19), Math.round(tr.y - 36), 38, 38);
      } else {
        c.fillStyle = kit.accent;
        c.fillRect(Math.round(tr.x - 7), Math.round(tr.y - 22), 14, 20);
      }
      c.restore();
    }

    if (hero.damageFlickerTimer > 0 && Math.floor(hero.damageFlickerTimer * 18) % 2 === 1) {
      return;
    }
    const key = compute8DirKey(hero.facingX, hero.facingY);
    hero.dirKey = key;

    const { img, rotImg, isWalk } = getPart6HeroImg(roleId, key, hero.moving && hero.dodgeTimer <= 0, hero.walkPhase);
    const xf = computeHeroTransform(heroAnim, hero, roleId, animTime);
    const drawX = hero.x + xf.ox;
    const drawY = hero.y + xf.oy;

    // Bóng mờ afterimage từ Animator (Sát Thủ / Lướt né)
    for (let i = 0; i < heroAnim.afterimages.length; i++) {
      const tr = heroAnim.afterimages[i];
      const { img: imgTr } = getPart6HeroImg(roleId, tr.dirKey, false, 0);
      const alpha = Math.max(0, Math.min(0.45, (tr.life / tr.maxLife) * 0.45));
      c.save();
      c.globalAlpha = alpha;
      if (imgTr && imgTr.complete && imgTr.naturalWidth > 0) {
        c.drawImage(imgTr, Math.round(tr.x - 19), Math.round(tr.y - 36), 38, 38);
      }
      c.restore();
    }

    // Vòng phép dưới chân khi niệm chiêu (back layer)
    renderHeroAnimOverlays(c, heroAnim, hero, roleId, animTime, 'back');

    c.fillStyle = hero.dodgeTimer > 0 ? 'rgba(116, 185, 255, 0.45)' : 'rgba(0, 0, 0, 0.42)';
    c.beginPath();
    c.ellipse(Math.round(hero.x), Math.round(hero.y), 11, 4, 0, 0, Math.PI * 2);
    c.fill();

    if (hero.shieldHp > 0) {
      c.save();
      c.strokeStyle = kit.accent;
      c.lineWidth = 1.5;
      c.globalAlpha = 0.65;
      c.beginPath();
      c.ellipse(Math.round(drawX), Math.round(drawY - 14), 16, 18, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    if (hero.poisonFxEntry && hero.poisonTimer > 0) {
      return;
    }

    c.save();
    c.globalAlpha = xf.alpha;
    const pivotX = Math.round(drawX);
    const pivotY = Math.round(drawY - 10);
    c.translate(pivotX, pivotY);
    if (xf.rot !== 0) c.rotate(xf.rot);
    if (xf.sx !== 1 || xf.sy !== 1) c.scale(xf.sx, xf.sy);
    c.translate(-pivotX, -pivotY);

    if (img && img.complete && img.naturalWidth > 0) {
      const baseDrawSz = 40;
      if (isWalk) {
        const baseW = (rotImg && rotImg.naturalWidth > 0) ? rotImg.naturalWidth : 32;
        const baseH = (rotImg && rotImg.naturalHeight > 0) ? rotImg.naturalHeight : 32;
        const dw = Math.round(baseDrawSz * (img.naturalWidth / baseW));
        const dh = Math.round(baseDrawSz * (img.naturalHeight / baseH));
        const centerY = drawY - baseDrawSz / 2 + 4;
        c.drawImage(img, Math.round(drawX - dw / 2), Math.round(centerY - dh / 2), dw, dh);
      } else {
        const dx = Math.round(drawX - baseDrawSz / 2);
        const dy = Math.round(drawY - baseDrawSz + 4);
        c.drawImage(img, dx, dy, baseDrawSz, baseDrawSz);
      }
    } else {
      c.fillStyle = kit.accent;
      c.fillRect(Math.round(drawX - 8), Math.round(drawY - 26), 16, 24);
    }
    c.restore();

    // Vệt cung vũ khí & sao choáng (front layer)
    renderHeroAnimOverlays(c, heroAnim, hero, roleId, animTime, 'front');

    // Biểu tượng trạng thái & Nội tại sẵn sàng trên đầu nhân vật
    const heroTags = [];
    if (hero.stunTimer > 0) heroTags.push('💫');
    if (hero.rootTimer > 0) heroTags.push('🌿');
    if (hero.burnTimer > 0) heroTags.push('🔥');
    if (hero.corrodeTimer > 0) heroTags.push('☣️');
    if (hero.slowTimer > 0) heroTags.push('❄️');
    if (kit.id === 'Ranger' && hero.standStillSec >= 1.0) heroTags.push('🎯');
    if (heroTags.length > 0) {
      c.font = '10px sans-serif';
      c.textAlign = 'center';
      c.fillText(heroTags.join(''), Math.round(drawX), Math.round(drawY - 40));
    }
  }

  function isEnemyRemote(rp) {
    if (!rp || (rp.hp || 0) <= 0 || rp.dodging) return false;
    const myTeam = host?.getState?.()?.myTeam || 'FFA';
    if (myTeam !== 'FFA' && rp.team && rp.team === myTeam) return false;
    return true;
  }

  function triggerPetSkill() {
    if (!active || exitTriggered) return;
    if (host?.isLocked && host.isLocked()) return;
    const st = host?.getState?.();
    const petId = st?.activePet;
    const petDef = petId ? PET_MAP[petId] : null;
    if (!petDef) {
      host?.playSound?.('error');
      spawnFloatingText(hero.x, hero.y - 28, '🐾 Chưa mang Thú Cưng!', '#cbd5e1');
      return;
    }
    if (hero.petCooldown > 0.05) {
      host?.playSound?.('error');
      spawnFloatingText(hero.x, hero.y - 28, `🐾 Chờ ${hero.petCooldown.toFixed(1)}s`, '#cbd5e1');
      return;
    }
    hero.petCooldown = 10;
    st.hp = Math.min(st.maxHp, (st.hp || 0) + 3);
    vfxLayer?.spawn('holy/heal', { x: Math.round(hero.x), y: Math.round(hero.y - 8) });
    vfxLayer?.spawn('pickups/collect-burst', { x: Math.round(petPos.x), y: Math.round(petPos.y - 6) });
    spawnFloatingText(hero.x, hero.y - 36, `🐾 ${petDef.nameVi}: +3 HP & TẤN CÔNG!`, '#fde047', true);
    host?.playSound?.('harvest');

    const wCtx = getCombatCtx();
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m.isAlive()) continue;
      const d = Math.hypot(m.x - hero.x, m.y - hero.y);
      if (d <= 125) {
        const res = m.takeDamage(6, ((m.x - hero.x) / Math.max(1, d)) * 140, ((m.y - hero.y) / Math.max(1, d)) * 140, true, wCtx);
        if (res.hit) spawnFloatingText(m.x, m.y - 22, `🐾 -${res.dmg}`, '#fde047', true);
      }
    }
    hitRemotePlayersInArea(hero.x, hero.y, 125, 6, 'pickups/collect-burst', true);
    host?.refreshHUD?.();
    updateBattleHUD();
  }

  function useSupportItem(slotIdx) {
    if (!active || exitTriggered) return;
    if (host?.isLocked && host.isLocked()) return;
    const res = host?.consumeSupportItem?.(slotIdx);
    if (!res?.ok || !res.item) {
      host?.playSound?.('error');
      spawnFloatingText(hero.x, hero.y - 28, res?.message || 'Hết vật phẩm!', '#fca5a5');
      return;
    }
    const st = host?.getState?.();
    const code = String(res.item.code || '').toLowerCase();
    const nameVi = res.item.nameVi || res.item.name || code;

    if (code.includes('heal') || code.includes('potion') || code.includes('elixir') || code.includes('herb') || code.includes('antidote') || code.includes('angel') || code.includes('apple')) {
      const baseHeal = code.includes('elixir') || code.includes('angel') ? 10 : 6;
      const healAmt = healHeroAmount(baseHeal);
      stopPoisonEffect();
      vfxLayer?.spawn('holy/heal', { x: Math.round(hero.x), y: Math.round(hero.y - 8) });
      spawnFloatingText(hero.x, hero.y - 36, `🧪 ${nameVi}: +${healAmt} HP!`, '#4ade80', true);
      host?.playSound?.('harvest');
    } else if (code.includes('shield') || code.includes('cloak') || code.includes('smoke') || code.includes('mirror')) {
      const shAdded = addHeroShield(4, 10, 8);
      vfxLayer?.spawn('holy/divine-shield', { x: Math.round(hero.x), y: Math.round(hero.y - 6) });
      spawnFloatingText(hero.x, hero.y - 36, `🛡️ ${nameVi}: +${shAdded} KHIÊN!`, '#38bdf8', true);
      host?.playSound?.('artifact');
    } else if (code.includes('bomb') || code.includes('ice') || code.includes('frost') || code.includes('acid') || code.includes('fire') || code.includes('trap') || code.includes('breaker')) {
      const isIce = code.includes('ice') || code.includes('frost');
      const fx = isIce ? 'ice/frost-nova' : 'explosions/big-explosion';
      vfxLayer?.spawn(fx, { x: Math.round(hero.x), y: Math.round(hero.y - 6) });
      spawnFloatingText(hero.x, hero.y - 36, `💥 ${nameVi}!`, '#fb923c', true);
      host?.playSound?.('roar');
      const wCtx = getCombatCtx();
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        if (!m.isAlive()) continue;
        const d = Math.hypot(m.x - hero.x, m.y - hero.y);
        if (d <= 145) {
          const r = m.takeDamage(9, ((m.x - hero.x) / Math.max(1, d)) * 180, ((m.y - hero.y) / Math.max(1, d)) * 180, true, wCtx);
          if (isIce) m.slowTimer = Math.max(m.slowTimer || 0, 3.5);
          if (r.hit) spawnFloatingText(m.x, m.y - 22, `-${r.dmg}!`, '#fb923c', true);
        }
      }
      hitRemotePlayersInArea(hero.x, hero.y, 145, 8, fx, true);
    } else {
      hero.hasteTimer = Math.max(hero.hasteTimer, 6);
      if (st) st.souls = Math.min(st.maxSouls, (st.souls || 0) + 40);
      vfxLayer?.spawn('pickups/collect-burst', { x: Math.round(hero.x), y: Math.round(hero.y - 6) });
      spawnFloatingText(hero.x, hero.y - 36, `✨ ${nameVi}: TĂNG TỐC & +40⚡!`, '#facc15', true);
      host?.playSound?.('artifact');
    }
    host?.refreshHUD?.();
    updateBattleHUD();
  }

  function hitRemotePlayersInArea(cx, cy, range, dmg, fxId = 'impacts/hit-spark', fullCircle = true, explicitPvpDmg = null, ccTag = '') {
    if (battleMode !== 'pvp' || remotePlayers.size === 0) return;
    const kit = getActiveRoleKit();
    const faceAng = Math.atan2(hero.facingY, hero.facingX);
    remotePlayers.forEach((rp) => {
      if (!isEnemyRemote(rp)) return;
      const dx = rp.x - cx;
      const dy = rp.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > range + 14) return;
      if (!fullCircle && dist > 16) {
        let diff = Math.atan2(dy, dx) - faceAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 1.25) return;
      }
      // Nội tại Sát Thủ trong PvP: đánh sau lưng +30% sát thương
      let finalPvpDmg = explicitPvpDmg != null
        ? Math.max(10, Math.round(explicitPvpDmg))
        : Math.max(10, Math.round(dmg * pvpScale()));
      if (kit.id === 'Assassin' && explicitPvpDmg == null) {
        const rpDir = rp.facing || 'south';
        const rpFx = rpDir.includes('east') ? 1 : rpDir.includes('west') ? -1 : 0;
        const rpFy = rpDir.includes('south') ? 1 : rpDir.includes('north') ? -1 : 0;
        if (hero.facingX * rpFx + hero.facingY * rpFy > 0.2) {
          finalPvpDmg = Math.round(finalPvpDmg * 1.3);
        }
      }
      rp.hitFlashTimer = 0.2;
      registerRoleHitPassives(kit, rp.x, rp.y);
      vfxLayer?.spawn(fxId, { x: Math.round(rp.x), y: Math.round(rp.y - 10) });
      spawnFloatingText(rp.x, rp.y - 30, `⚔️ -${finalPvpDmg}`, '#facc15', true);
      host?.playSound?.('hit');
      gainSouls(6);
      host?.onBroadcastAction?.({
        actionType: 'pvp_hit',
        x: rp.x,
        y: rp.y,
        dirX: dx / Math.max(1, dist),
        dirY: dy / Math.max(1, dist),
        role: kit.id,
        fxId,
        ccTag,
        damage: finalPvpDmg,
        targetUserId: rp.userId,
      });
    });
  }

  function drawRemoteHero(c, rp) {
    const { img, rotImg, isWalk } = getPart6HeroImg(rp.role || 'Farmer', rp.facing || 'south', rp.moving && !rp.dodging, rp.walkPhase || 0);
    const bob = rp.moving && !rp.dodging ? Math.round(Math.abs(Math.sin(rp.walkPhase || 0)) * 1.5) : 0;
    const kit = getRoleCombatKit(rp.role || 'Farmer');
    const isPvp = battleMode === 'pvp';

    c.fillStyle = 'rgba(0, 0, 0, 0.4)';
    c.beginPath();
    c.ellipse(Math.round(rp.x), Math.round(rp.y), 11, 4, 0, 0, Math.PI * 2);
    c.fill();

    if (rp.shieldHp > 0) {
      c.save();
      c.strokeStyle = isPvp ? '#f87171' : '#38bdf8';
      c.lineWidth = 1.5;
      c.globalAlpha = 0.7;
      c.beginPath();
      c.ellipse(Math.round(rp.x), Math.round(rp.y - 14), 16, 18, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    c.save();
    if (rp.hitFlashTimer > 0) c.globalAlpha = 0.6;
    if (img && img.complete && img.naturalWidth > 0) {
      const baseDrawSz = 40;
      if (isWalk) {
        const baseW = (rotImg && rotImg.naturalWidth > 0) ? rotImg.naturalWidth : 32;
        const baseH = (rotImg && rotImg.naturalHeight > 0) ? rotImg.naturalHeight : 32;
        const dw = Math.round(baseDrawSz * (img.naturalWidth / baseW));
        const dh = Math.round(baseDrawSz * (img.naturalHeight / baseH));
        const centerY = rp.y - baseDrawSz / 2 + 4 - bob;
        c.drawImage(img, Math.round(rp.x - dw / 2), Math.round(centerY - dh / 2), dw, dh);
      } else {
        c.drawImage(img, Math.round(rp.x - baseDrawSz / 2), Math.round(rp.y - baseDrawSz + 4 - bob), baseDrawSz, baseDrawSz);
      }
    } else {
      c.fillStyle = kit.accent;
      c.fillRect(Math.round(rp.x - 8), Math.round(rp.y - 24), 16, 22);
    }
    c.restore();

    // Tên & Thanh HP trên đầu người chơi khác
    const label = rp.displayName || 'Bạn';
    c.font = 'bold 8px monospace';
    c.textAlign = 'center';
    const tw = Math.max(30, Math.ceil(c.measureText(label).width) + 8);
    c.fillStyle = 'rgba(15, 10, 8, 0.78)';
    c.fillRect(Math.round(rp.x - tw / 2), Math.round(rp.y - 49), tw, 11);
    c.fillStyle = isPvp ? '#fca5a5' : '#86efac';
    c.fillText(label, Math.round(rp.x), Math.round(rp.y - 41));

    const hpFrac = Math.max(0, Math.min(1, (rp.hp || 0) / Math.max(1, rp.maxHp || 12)));
    c.fillStyle = '#1f1010';
    c.fillRect(Math.round(rp.x - 16), Math.round(rp.y - 36), 32, 4);
    c.fillStyle = isPvp ? '#ef4444' : '#22c55e';
    c.fillRect(Math.round(rp.x - 16), Math.round(rp.y - 36), Math.round(32 * hpFrac), 4);
  }

  function update(rawDt) {
    if (!active || exitTriggered) return;

    if (rawDt > 0) {
      const instFps = 1 / rawDt;
      fpsSmooth = fpsSmooth * 0.9 + instFps * 0.1;
      // Tự hạ mức chất lượng VFX nếu FPS < 45 liên tục 3 giây
      if (fpsSmooth < 45 && vfxQuality !== 'low') {
        lowFpsAccum += rawDt;
        if (lowFpsAccum >= 3.0) {
          lowFpsAccum = 0;
          vfxQuality = vfxQuality === 'high' ? 'medium' : 'low';
          particles.setQuality(vfxQuality);
          lighting.setQuality(vfxQuality);
        }
      } else {
        lowFpsAccum = Math.max(0, lowFpsAccum - rawDt * 0.5);
      }
    }

    ultiCinematic.update(rawDt);
    lighting.update(rawDt);

    const dt = rawDt * ultiCinematic.getTimeScale() * timeScaleOverride;
    animTime += dt;

    if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - rawDt);
      return;
    }

    vfxLayer?.update(dt);
    mobaVfx.update(dt);
    particles.update(dt);
    updateHeroAnimator(heroAnim, dt, hero, host?.getState?.()?.activeRole || 'Farmer', particles);

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = dodgeTrails.length - 1; i >= 0; i--) {
      dodgeTrails[i].life -= dt;
      if (dodgeTrails[i].life <= 0) dodgeTrails.splice(i, 1);
    }

    if (host?.isLocked && host.isLocked()) return;

    if (hero.attackCooldown > 0) hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
    if (hero.attackAnimTimer > 0) hero.attackAnimTimer = Math.max(0, hero.attackAnimTimer - dt);
    if (hero.invulnTimer > 0) hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
    if (hero.damageFlickerTimer > 0) hero.damageFlickerTimer = Math.max(0, hero.damageFlickerTimer - dt);
    if (hero.dodgeCooldown > 0) hero.dodgeCooldown = Math.max(0, hero.dodgeCooldown - dt);
    if (hero.postRollBuffTimer > 0) hero.postRollBuffTimer = Math.max(0, hero.postRollBuffTimer - dt);
    if (hero.comboResetTimer > 0) {
      hero.comboResetTimer = Math.max(0, hero.comboResetTimer - dt);
      if (hero.comboResetTimer <= 0) hero.comboStep = 0;
    }
    for (let i = 0; i < artifactCooldowns.length; i++) {
      if (artifactCooldowns[i] > 0) artifactCooldowns[i] = Math.max(0, artifactCooldowns[i] - dt);
    }

    if (hero.hasteTimer > 0) {
      hero.hasteTimer = Math.max(0, hero.hasteTimer - dt);
      if (hero.hasteFxEntry) {
        hero.hasteFxEntry.fx.options.x = Math.round(hero.x);
        hero.hasteFxEntry.fx.options.y = Math.round(hero.y);
        hero.hasteFxEntry.fx.options.flip = hero.facingX < -0.15;
      }
      if (hero.hasteTimer <= 0) {
        stopHasteEffect();
      }
    }

    if (hero.shieldTimer > 0) {
      hero.shieldTimer = Math.max(0, hero.shieldTimer - dt);
      if (hero.shieldFxEntry) {
        hero.shieldFxEntry.fx.options.x = Math.round(hero.x);
        hero.shieldFxEntry.fx.options.y = Math.round(hero.y);
      }
      if (hero.shieldTimer <= 0 || hero.shieldHp <= 0) {
        stopShieldEffect();
      }
    }

    for (let i = pendingEffects.length - 1; i >= 0; i--) {
      pendingEffects[i].timer -= dt;
      if (pendingEffects[i].timer <= 0) {
        const eff = pendingEffects.splice(i, 1)[0];
        eff.run?.();
      }
    }

    // Đồng bộ HUD + Minimap định kỳ (~10Hz) để chấm minimap & hồi chiêu mượt
    hudSyncAccum += dt;
    if (hudSyncAccum >= 0.1) {
      hudSyncAccum = 0;
      updateBattleHUD();
    }

    if (hero.poisonTimer > 0) {
      hero.poisonTimer = Math.max(0, hero.poisonTimer - dt);
      hero.poisonTickTimer -= dt;
      if (hero.poisonTickTimer <= 0) {
        hero.poisonTickTimer = BattlefieldConfig.PLAYER_COMBAT.poisonTickInterval;
        damageHero(BattlefieldConfig.PLAYER_COMBAT.poisonTickDamage, 0, 0, 'ĐỘC');
      }
      if (hero.poisonFxEntry) {
        hero.poisonFxEntry.fx.options.x = Math.round(hero.x);
        hero.poisonFxEntry.fx.options.y = Math.round(hero.y);
        hero.poisonFxEntry.fx.options.flip = hero.facingX < -0.15;
      }
      if (hero.poisonTimer <= 0) {
        stopPoisonEffect();
        updateBattleHUD();
      }
    }

    if (Math.hypot(hero.knockVx, hero.knockVy) > 2) {
      const kx = hero.knockVx * dt;
      const ky = hero.knockVy * dt;
      if (!isBlocked2D(hero.x + kx, hero.y, 9)) hero.x += kx;
      if (!isBlocked2D(hero.x, hero.y + ky, 9)) hero.y += ky;
      const damp = Math.pow(0.002, dt);
      hero.knockVx *= damp;
      hero.knockVy *= damp;
    }

    if (hero.stunTimer > 0) hero.stunTimer = Math.max(0, hero.stunTimer - dt);
    if (hero.rootTimer > 0) hero.rootTimer = Math.max(0, hero.rootTimer - dt);
    if (hero.slowTimer > 0) hero.slowTimer = Math.max(0, hero.slowTimer - dt);
    if (hero.corrodeTimer > 0) hero.corrodeTimer = Math.max(0, hero.corrodeTimer - dt);
    if (hero.ccImmuneTimer > 0) hero.ccImmuneTimer = Math.max(0, hero.ccImmuneTimer - dt);
    if (hero.burnTimer > 0) {
      hero.burnTimer = Math.max(0, hero.burnTimer - dt);
      hero.burnTickTimer -= dt;
      if (hero.burnTickTimer <= 0) {
        hero.burnTickTimer = 0.85;
        damageHero(battleMode === 'pvp' ? 25 : 1, 0, 0, 'CHÁY');
      }
    }

    const keys = host?.getKeysDown ? host.getKeysDown() : {};
    if (spectating) {
      hero.moving = false;
      hero.walkPhase = 0;
    } else if (hero.stunTimer > 0) {
      hero.moving = false;
      hero.walkPhase = 0;
    } else if (hero.dodgeTimer > 0) {
      hero.standStillSec = 0;
      hero.paladinRegenSec = 0;
      hero.dodgeTimer = Math.max(0, hero.dodgeTimer - dt);
      const dodgeSpd = BattlefieldConfig.DODGE.speed || 275;
      const nx = hero.x + hero.dodgeDirX * dodgeSpd * dt;
      const ny = hero.y + hero.dodgeDirY * dodgeSpd * dt;
      if (!isBlocked2D(nx, hero.y, 9)) hero.x = nx;
      if (!isBlocked2D(hero.x, ny, 9)) hero.y = ny;

      dodgeTrailAccum += dt;
      if (dodgeTrailAccum >= 0.042) {
        dodgeTrailAccum = 0;
        dodgeTrails.push({
          x: hero.x,
          y: hero.y,
          dirKey: hero.dirKey,
          life: 0.22,
          maxLife: 0.22
        });
      }
    } else {
      let mx = 0;
      let my = 0;
      if (hero.rootTimer <= 0) {
        // 1. Mobile Joystick 360° ưu tiên cao nhất
        if (Math.hypot(joystickVec.x, joystickVec.y) > 0.08) {
          mx = joystickVec.x;
          my = joystickVec.y;
          moveTarget = null;
        } else {
          // 2. Bàn phím: chế độ WASD dùng WASD+Mũi tên; chế độ LMHT chỉ dùng Mũi tên (W là chiêu 2!)
          if (controlMode === 'wasd') {
            if (keys.KeyW || keys.ArrowUp) my -= 1;
            if (keys.KeyS || keys.ArrowDown) my += 1;
            if (keys.KeyA || keys.ArrowLeft) mx -= 1;
            if (keys.KeyD || keys.ArrowRight) mx += 1;
          } else {
            if (keys.ArrowUp) my -= 1;
            if (keys.ArrowDown) my += 1;
            if (keys.ArrowLeft) mx -= 1;
            if (keys.ArrowRight) mx += 1;
          }
          if (mx !== 0 || my !== 0) {
            moveTarget = null;
          } else if (moveTarget) {
            // 3. Chuột phải click-to-move kiểu Liên Minh Huyền Thoại
            const tdx = moveTarget.x - hero.x;
            const tdy = moveTarget.y - hero.y;
            const tDist = Math.hypot(tdx, tdy);
            if (tDist <= 6) {
              moveTarget = null;
            } else {
              mx = tdx / tDist;
              my = tdy / tDist;
            }
          }
        }
      } else {
        moveTarget = null;
      }

      const sprinting = keys.ShiftLeft || keys.ShiftRight;
      const hasteArt = BattlefieldConfig.ARTIFACTS?.find((a) => a.id === 'death_cap');
      const hasteMult = hero.hasteTimer > 0 ? hasteArt?.speedMult || 1.38 : 1.0;
      const slowMult = hero.slowTimer > 0 ? 0.58 : 1.0;
      const curKit = getActiveRoleKit();
      const roleSpdMult = curKit.speedMult || 1.0;
      const spd = hero.speed * roleSpdMult * (sprinting ? 1.35 : 1.0) * hasteMult * slowMult;

      if (mx !== 0 || my !== 0) {
        hero.standStillSec = 0;
        hero.paladinRegenSec = 0;
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        hero.facingX = mx;
        hero.facingY = my;
        hero.moving = true;

        const nx = hero.x + mx * spd * dt;
        const ny = hero.y + my * spd * dt;
        if (!isBlocked2D(nx, hero.y, 9)) hero.x = nx;
        if (!isBlocked2D(hero.x, ny, 9)) hero.y = ny;

        hero.walkPhase += dt * (sprinting || hero.hasteTimer > 0 ? 16 : 11.5);
      } else {
        hero.moving = false;
        hero.walkPhase = 0;
        hero.standStillSec = (hero.standStillSec || 0) + dt;
        // Nội tại Hộ Vệ: đứng yên 1.5s tự hồi dần Khiên Thánh (tối đa 4 Khiên / 100 Khiên PvP)
        if (curKit.id === 'Paladin') {
          const maxRegenShield = 4 * pvpScale();
          if (hero.shieldHp < maxRegenShield) {
            hero.paladinRegenSec = (hero.paladinRegenSec || 0) + dt;
            if (hero.paladinRegenSec >= 1.5) {
              hero.paladinRegenSec = 0;
              const added = addHeroShield(1, 4, 8);
              spawnFloatingText(hero.x, hero.y - 34, `🛡️ +${added} KHIÊN!`, '#fde047');
              updateBattleHUD();
            }
          }
        }
      }
    }
    if (gmFlags.infiniteSouls || infiniteManaMode) {
      const stInf = host?.getState?.();
      if (stInf) stInf.souls = stInf.maxSouls || 100;
    }
    if (gmFlags.noCooldown) {
      hero.skillCooldownQ = 0;
      hero.skillCooldowns = { Q: 0, W: 0, E: 0, R: 0 };
      hero.ultCooldown = 0;
      hero.skillCooldowns.Q = 0;
      hero.skillCooldowns.W = 0;
      hero.skillCooldowns.E = 0;
      hero.skillCooldowns.R = 0;
      hero.petCooldown = 0;
      artifactCooldowns[0] = 0;
      artifactCooldowns[1] = 0;
      artifactCooldowns[2] = 0;
    }
    hero.skillCooldowns.Q = Math.max(0, (hero.skillCooldowns.Q || 0) - dt);
    hero.skillCooldowns.W = Math.max(0, (hero.skillCooldowns.W || 0) - dt);
    hero.skillCooldowns.E = Math.max(0, (hero.skillCooldowns.E || 0) - dt);
    hero.skillCooldowns.R = Math.max(0, (hero.skillCooldowns.R || 0) - dt);
    hero.skillCooldownQ = hero.skillCooldowns.Q;
    hero.ultCooldown = hero.skillCooldowns.R;
    if (hero.petCooldown > 0) hero.petCooldown = Math.max(0, hero.petCooldown - dt);
    // Thú cưng chạy theo sát sau lưng nhân vật
    const targetPetX = hero.x - hero.facingX * 24;
    const targetPetY = hero.y - hero.facingY * 18 + 4;
    petPos.x += (targetPetX - petPos.x) * Math.min(1, dt * 6);
    petPos.y += (targetPetY - petPos.y) * Math.min(1, dt * 6);

    for (let i = pendingSwings.length - 1; i >= 0; i--) {
      pendingSwings[i].timer -= dt;
      if (pendingSwings[i].timer <= 0) {
        const sw = pendingSwings.splice(i, 1)[0];
        resolvePendingSwing(sw);
      }
    }

    const worldCtx = getCombatCtx();
    for (let i = monsters.length - 1; i >= 0; i--) {
      monsters[i].update(dt, worldCtx);
      if (monsters[i].removed) monsters.splice(i, 1);
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.update(dt, worldCtx);
      // PvP: Kiểm tra đạn/tên/phép của mình bắn trúng người chơi đối thủ (không bắn đồng đội!)
      if (!pr.removed && battleMode === 'pvp' && pr.owner === 'player') {
        remotePlayers.forEach((rp) => {
          if (pr.removed || !isEnemyRemote(rp)) return;
          if (!pr._pvpHitSet) pr._pvpHitSet = new Set();
          if (pr._pvpHitSet.has(rp.userId)) return;
          if (pr._sharedPvpHitSet && pr._sharedPvpHitSet.has(rp.userId)) return;
          if (Math.hypot(rp.x - pr.x, (rp.y - 10) - pr.y) <= (pr.radius || 5) + 12) {
            pr._pvpHitSet.add(rp.userId);
            pr._sharedPvpHitSet?.add(rp.userId);
            const curKit = getActiveRoleKit();
            const dmg = pr.pvpDamage != null
              ? Math.max(10, Math.round(pr.pvpDamage))
              : Math.max(10, Math.round((pr.damage || 3) * pvpScale()));
            rp.hitFlashTimer = 0.2;
            registerRoleHitPassives(curKit, pr.x, pr.y);
            vfxLayer?.spawn('impacts/hit-spark', { x: Math.round(pr.x), y: Math.round(pr.y) });
            spawnFloatingText(rp.x, rp.y - 30, `⚔️ -${dmg}`, '#facc15', true);
            host?.playSound?.('hit');
            gainSouls(5);
            const len = Math.max(1, Math.hypot(pr.vx || 0, pr.vy || 0));
            host?.onBroadcastAction?.({
              actionType: 'pvp_hit',
              x: pr.x,
              y: pr.y,
              dirX: (pr.vx || 0) / len,
              dirY: (pr.vy || 0) / len,
              role: curKit.id,
              fxId: 'impacts/hit-spark',
              ccTag: pr.ccOnHit || '',
              damage: dmg,
              targetUserId: rp.userId,
            });
            if ((pr.pierce || 0) > 0) pr.pierce -= 1;
            else pr.removed = true;
          }
        });
      }
      if (pr.removed) projectiles.splice(i, 1);
    }

    // Nội suy mượt vị trí người chơi khác (Co-op / PvP) & gửi trạng thái của mình lên Server
    remotePlayers.forEach((rp) => {
      rp.x += ((rp.targetX ?? rp.x) - rp.x) * Math.min(1, dt * 14);
      rp.y += ((rp.targetY ?? rp.y) - rp.y) * Math.min(1, dt * 14);
      if (rp.moving) rp.walkPhase = (rp.walkPhase || 0) + dt * 11;
      else rp.walkPhase = 0;
      if (rp.hitFlashTimer > 0) rp.hitFlashTimer = Math.max(0, rp.hitFlashTimer - dt);
    });
    if (battleMode !== 'solo') {
      const stNow = host?.getState?.();
      host?.onLocalHeroSync?.({
        x: hero.x,
        y: hero.y,
        facing: hero.dirKey || 'south',
        moving: Boolean(hero.moving),
        role: stNow?.activeRole || 'Farmer',
        hp: stNow?.hp ?? 12,
        maxHp: stNow?.maxHp ?? 12,
        shieldHp: hero.shieldHp,
        dodging: hero.dodgeTimer > 0,
        anim: heroAnim.state,
        animT: Number(heroAnim.time.toFixed(2)),
      });
    }
    updateSkillZones(skillZones, dt, buildSkillExecutorApi());
    for (let i = hazards.length - 1; i >= 0; i--) {
      hazards[i].update(dt, worldCtx);
      if (hazards[i].removed) hazards.splice(i, 1);
    }
    for (let i = lootDrops.length - 1; i >= 0; i--) {
      lootDrops[i].update(dt, worldCtx);
      if (lootDrops[i].removed) lootDrops.splice(i, 1);
    }
    if (rewardChest) {
      rewardChest.update(dt, worldCtx);
    }

    if (battleMode !== 'pvp' && battleMode !== 'training' && !battlefieldCleared) {
      const livingCount = monsters.filter((m) => m.isAlive()).length;
      if (livingCount === 0) {
        if (nextWaveDelay <= 0) {
          nextWaveDelay = 1.4;
          updateBattleHUD();
        } else {
          nextWaveDelay -= dt;
          if (nextWaveDelay <= 0) {
            startWave(currentWaveIdx + 1);
          }
        }
      }
    }

    const maxCamX = Math.max(0, MAP_W - viewW);
    const maxCamY = Math.max(0, MAP_H - viewH);
    if (spectating) {
      // Chế độ khán giả: Camera tự bám theo người chơi còn sống đang theo dõi
      const aliveRemotes = Array.from(remotePlayers.values()).filter((rp) => (rp.hp || 0) > 0);
      let spTarget = aliveRemotes.find((rp) => String(rp.userId) === String(spectateTargetId));
      if (!spTarget && aliveRemotes.length > 0) {
        spTarget = aliveRemotes[0];
        spectateTargetId = spTarget.userId;
      }
      if (spTarget) {
        const targetCamX = Math.max(0, Math.min(maxCamX, spTarget.x - viewW / 2));
        const targetCamY = Math.max(0, Math.min(maxCamY, spTarget.y - viewH / 2));
        camX += (targetCamX - camX) * Math.min(1, dt * 8);
        camY += (targetCamY - camY) * Math.min(1, dt * 8);
      }
    } else if (camLocked) {
      // Camera khóa theo tướng + nhìn trước nhẹ theo con trỏ giống LMHT
      const lookX = cursorScreen.inside ? (cursorScreen.x - 0.5) * 34 : 0;
      const lookY = cursorScreen.inside ? (cursorScreen.y - 0.5) * 24 : 0;
      const targetCamX = Math.max(0, Math.min(maxCamX, hero.x - viewW / 2 + lookX));
      const targetCamY = Math.max(0, Math.min(maxCamY, hero.y - viewH / 2 + lookY));
      camX += (targetCamX - camX) * Math.min(1, dt * 10);
      camY += (targetCamY - camY) * Math.min(1, dt * 10);
    } else if (cursorScreen.inside) {
      // Camera tự do: lia cạnh màn hình (Edge-Pan) giống LMHT
      const panSpd = 290;
      if (cursorScreen.x < 0.04) camX -= panSpd * dt;
      else if (cursorScreen.x > 0.96) camX += panSpd * dt;
      if (cursorScreen.y < 0.04) camY -= panSpd * dt;
      else if (cursorScreen.y > 0.96) camY += panSpd * dt;
      camX = Math.max(0, Math.min(maxCamX, camX));
      camY = Math.max(0, Math.min(maxCamY, camY));
    }

    if (exitUnlocked && hero.y >= EXIT_ZONE.minY && hero.x >= EXIT_ZONE.minX && hero.x <= EXIT_ZONE.maxX) {
      exitTriggered = true;
      stopPoisonEffect();
      stopHasteEffect();
      stopShieldEffect();
      host?.onRequestExit?.();
    }
  }

  function render() {
    if (!ctx || !active) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#181412';
    ctx.fillRect(0, 0, viewW, viewH);

    let shakeX = 0;
    let shakeY = 0;
    if (shakeTimer > 0) {
      shakeX = Math.round((Math.random() - 0.5) * 2 * shakeAmp);
      shakeY = Math.round((Math.random() - 0.5) * 2 * shakeAmp);
    }

    const rCamX = Math.round(camX) + shakeX;
    const rCamY = Math.round(camY) + shakeY;
    const zoomScale = lighting.getZoomScale();

    ctx.save();
    if (zoomScale > 1.001) {
      ctx.translate(viewW * 0.5, viewH * 0.5);
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-viewW * 0.5, -viewH * 0.5);
    }

    ctx.save();
    ctx.translate(-rCamX, -rCamY);
    drawMapFloor(ctx);
    mobaVfx.renderGroundDecals(ctx);
    renderSkillZones(ctx, skillZones, animTime);
    particles.render(ctx, 'back');
    for (let i = 0; i < hazards.length; i++) {
      hazards[i].render(ctx);
    }
    ctx.restore();

    vfxLayer?.renderLayer(ctx, 'back', rCamX, rCamY);

    ctx.save();
    ctx.translate(-rCamX, -rCamY);

    const drawables = [];
    if (rewardChest) {
      drawables.push({ sortY: rewardChest.y, fn: () => rewardChest.render(ctx) });
    }
    for (let i = 0; i < lootDrops.length; i++) {
      const ld = lootDrops[i];
      drawables.push({ sortY: ld.y, fn: () => ld.render(ctx) });
    }
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      drawables.push({ sortY: m.y, fn: () => m.render(ctx) });
    }
    remotePlayers.forEach((rp) => {
      if ((rp.hp || 0) > 0) {
        drawables.push({ sortY: rp.y, fn: () => drawRemoteHero(ctx, rp) });
      }
    });
    if (!spectating) {
      drawables.push({ sortY: hero.y, fn: () => drawHero(ctx) });
    }
    const activePetId = host?.getState?.()?.activePet;
    if (activePetId && PET_MAP[activePetId]) {
      const petDef = PET_MAP[activePetId];
      drawables.push({
        sortY: petPos.y,
        fn: () => {
          const px = Math.round(petPos.x);
          const py = Math.round(petPos.y);
          const bob = Math.round(Math.sin(animTime * 8) * 1.5);
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath();
          ctx.ellipse(px, py + 2, 8, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          const pImg = petDef.icon && petDef.icon.startsWith('/') ? getSprite(petDef.icon) : null;
          if (pImg) {
            ctx.drawImage(pImg, px - 11, py - 20 + bob, 22, 22);
          } else {
            ctx.font = '14px serif';
            ctx.textAlign = 'center';
            ctx.fillText(petDef.icon || '🐾', px, py - 4 + bob);
          }
        },
      });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < drawables.length; i++) {
      drawables[i].fn();
    }

    for (let i = 0; i < projectiles.length; i++) {
      projectiles[i].render(ctx);
    }
    mobaVfx.render(ctx);
    particles.render(ctx, 'front');
    lighting.renderWorldLights(ctx, hero, getActiveRoleKit().accent, animTime);
    ctx.restore();

    vfxLayer?.renderLayer(ctx, 'front', rCamX, rCamY);

    ctx.save();
    ctx.translate(-rCamX, -rCamY);
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.font = ft.big ? 'bold 10px monospace' : 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.restore(); // Đóng zoomScale transform

    // Lớp hậu kỳ ánh sáng hang cổ + vignette Ulti + flash màn hình
    lighting.renderPostFX(ctx, viewW, viewH);

    if (waveBannerTimer > 0) {
      const bw = 220;
      const bx = Math.round((viewW - bw) / 2);
      const by = Math.round(viewH * 0.24);
      ctx.fillStyle = 'rgba(14, 18, 16, 0.85)';
      ctx.fillRect(bx, by, bw, 22);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, 22);
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(waveBannerText, Math.round(viewW / 2), by + 14);
    }
  }

  function onPointerDown(e) {
    if (!active || spectating) return;
    if (host?.isLocked && host.isLocked()) return;
    const rect = canvas.getBoundingClientRect();
    const clickWorldX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * viewW + camX;
    const clickWorldY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * viewH + camY;
    cursorWorld.x = clickWorldX;
    cursorWorld.y = clickWorldY;
    cursorWorld.active = true;

    if (e.button === 2) {
      e.preventDefault();
      if (controlMode === 'moba') {
        moveTarget = {
          x: Math.max(48, Math.min(MAP_W - 48, clickWorldX)),
          y: Math.max(104, Math.min(MAP_H - 86, clickWorldY)),
        };
        mobaVfx.spawnMoveMarker(moveTarget.x, moveTarget.y);
      } else {
        performDodgeRoll();
      }
      return;
    }
    if (e.button !== 0) return;
    moveTarget = null;
    performHeroAttack(clickWorldX - hero.x, clickWorldY - (hero.y - 8));
  }

  function onPointerMove(e) {
    if (!active || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    cursorScreen.x = Math.max(0, Math.min(1, nx));
    cursorScreen.y = Math.max(0, Math.min(1, ny));
    cursorScreen.inside = true;
    cursorWorld.x = nx * viewW + camX;
    cursorWorld.y = ny * viewH + camY;
    cursorWorld.active = true;
  }

  function onPointerLeave() {
    cursorScreen.inside = false;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('contextmenu', onContextMenu);
  }

  return {
    enter() {
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      preloadHeroSprites();

      if (!vfxLayer && pixelFX?.createBattleVFXLayer) {
        vfxLayer = pixelFX.createBattleVFXLayer(viewW, viewH);
      }
      resizeViewport();
      vfxLayer?.clear?.();
      mobaVfx.clear();
      particles.clear();
      lighting.clear();
      ultiCinematic.clear();
      timeScaleOverride = 1.0;
      moveTarget = null;
      joystickVec.x = 0;
      joystickVec.y = 0;

      monsters.length = 0;
      projectiles.length = 0;
      hazards.length = 0;
      skillZones.length = 0;
      lootDrops.length = 0;
      floatingTexts.length = 0;
      pendingSwings.length = 0;
      pendingEffects.length = 0;
      dodgeTrails.length = 0;
      artifactCooldowns[0] = 0;
      artifactCooldowns[1] = 0;
      artifactCooldowns[2] = 0;
      dodgeTrailAccum = 0;
      hudSyncAccum = 0;

      hero.x = SPAWN_POS.x;
      hero.y = SPAWN_POS.y;
      hero.facingX = 0;
      hero.facingY = -1;
      hero.walkPhase = 0;
      hero.knockVx = 0;
      hero.knockVy = 0;
      hero.attackCooldown = 0;
      hero.attackAnimTimer = 0;
      hero.invulnTimer = 0;
      hero.damageFlickerTimer = 0;
      hero.dodgeTimer = 0;
      hero.dodgeCooldown = 0;
      hero.postRollBuffTimer = 0;
      hero.comboStep = 0;
      hero.comboResetTimer = 0;
      hero.shotCounter = 0;
      hero.hitCounter = 0;
      hero.standStillSec = 0;
      hero.paladinRegenSec = 0;
      hero.skillCooldownQ = 0;
      hero.skillCooldowns = { Q: 0, W: 0, E: 0, R: 0 };
      hero.ultCooldown = 0;
      hero.petCooldown = 0;
      hero.stunTimer = 0;
      hero.rootTimer = 0;
      hero.slowTimer = 0;
      hero.burnTimer = 0;
      hero.corrodeTimer = 0;
      hero.ccImmuneTimer = 0;
      stopPoisonEffect();
      stopHasteEffect();
      stopShieldEffect();

      const st = host?.getState?.();
      const buffs = st?.farmBuffs || {};
      if (buffs.pumpkinGuard) {
        hero.shieldHp = Math.max(hero.shieldHp, 3);
        hero.shieldTimer = Math.max(hero.shieldTimer, 18);
        spawnFloatingText(hero.x, hero.y - 30, '🎃 GIÁP BÍ NGÔ +3!', '#f39c12', true);
      }
      if (buffs.frostFocus && st) {
        st.souls = st.maxSouls || 100;
      }

      exitTriggered = false;
      exitUnlocked = false;
      battlefieldCleared = false;
      rewardChest = null;
      currentWaveIdx = 0;
      nextWaveDelay = 0;
      hitStopTimer = 0;
      shakeTimer = 0;
      remotePlayers.clear();

      const enterOpts = arguments[0] || {};
      battleMode = enterOpts.mode === 'pvp'
        ? 'pvp'
        : (enterOpts.mode === 'coop' ? 'coop' : (enterOpts.mode === 'training' ? 'training' : 'solo'));
      spectating = false;
      spectateTargetId = null;
      infiniteManaMode = Boolean(enterOpts.infiniteMana);
      gmFlags.infiniteSouls = battleMode === 'training';
      gmFlags.noCooldown = false;
      gmFlags.godMode = battleMode === 'training';
      dpsStats.totalDmg = 0;
      dpsStats.hits = 0;
      dpsStats.firstHitAt = 0;
      dpsStats.lastHitAt = 0;
      if (battleMode === 'pvp') {
        const hasExactSpawn = Number.isFinite(Number(enterOpts.spawnX)) && Number.isFinite(Number(enterOpts.spawnY));
        if (hasExactSpawn) {
          hero.x = Number(enterOpts.spawnX);
          hero.y = Number(enterOpts.spawnY);
          const dxC = 480 - hero.x;
          const dyC = 352 - hero.y;
          const lenC = Math.hypot(dxC, dyC) || 1;
          hero.facingX = dxC / lenC;
          hero.facingY = dyC / lenC;
        } else {
          const sp = PVP_SPAWNS[(Number(enterOpts.spawnSlot) || 0) % PVP_SPAWNS.length];
          hero.x = sp.x;
          hero.y = sp.y;
          hero.facingX = sp.fx;
          hero.facingY = sp.fy;
        }
        hero.dirKey = compute8DirKey(hero.facingX, hero.facingY);
        petPos.x = hero.x - 24;
        petPos.y = hero.y + 8;
      }

      camX = Math.max(0, Math.min(Math.max(0, MAP_W - viewW), hero.x - viewW / 2));
      camY = Math.max(0, Math.min(Math.max(0, MAP_H - viewH), hero.y - viewH / 2));

      active = true;
      spawnAmbientEnvironmentVFX();
      if (battleMode === 'training') {
        spawnTrainingTarget('dummy');
      } else if (battleMode !== 'pvp') {
        startWave(0);
      } else {
        updateBattleHUD();
      }
      render();
    },
    updateRemotePlayer(data) {
      if (!data || !data.userId) return;
      const uid = String(data.userId);
      const prev = remotePlayers.get(uid);
      if (prev) {
        prev.displayName = data.displayName || prev.displayName;
        prev.targetX = Number(data.x ?? prev.targetX);
        prev.targetY = Number(data.y ?? prev.targetY);
        prev.facing = data.facing || prev.facing;
        prev.moving = Boolean(data.moving);
        prev.role = data.role || prev.role;
        prev.hp = Number(data.hp ?? prev.hp);
        prev.maxHp = Number(data.maxHp ?? prev.maxHp);
        prev.shieldHp = Number(data.shieldHp ?? 0);
        prev.dodging = Boolean(data.dodging);
      } else {
        const x = Number(data.x ?? 480);
        const y = Number(data.y ?? 260);
        remotePlayers.set(uid, {
          userId: uid,
          displayName: data.displayName || 'Bạn',
          x, y, targetX: x, targetY: y,
          facing: data.facing || 'south',
          moving: Boolean(data.moving),
          role: data.role || 'Farmer',
          hp: Number(data.hp ?? (battleMode === 'pvp' ? 1300 : 30)),
          maxHp: Number(data.maxHp ?? (battleMode === 'pvp' ? 1300 : 30)),
          shieldHp: Number(data.shieldHp ?? 0),
          dodging: Boolean(data.dodging),
          team: data.team || 'FFA',
          walkPhase: 0,
          hitFlashTimer: 0,
        });
      }
    },
    removeRemotePlayer(userId) {
      if (userId) remotePlayers.delete(String(userId));
    },
    playRemoteAction(evt, localUserId) {
      if (!evt) return;
      if (evt.actionType === 'pvp_hit' && String(evt.targetUserId) === String(localUserId)) {
        const dmg = Math.max(1, Number(evt.damage) || 2);
        if (evt.ccTag) applyHeroStatusFromTag(evt.ccTag);
        damageHero(dmg, (evt.dirX || 0) * 140, (evt.dirY || 0) * 140, evt.actorDisplayName || 'PvP');
        vfxLayer?.spawn(evt.fxId || 'impacts/hit-spark', { x: Math.round(hero.x), y: Math.round(hero.y - 10) });
      } else if (evt.actionType === 'skill_q' || evt.actionType === 'skill_w' || evt.actionType === 'skill_e' || evt.actionType === 'ultimate') {
        const fx = evt.fxId || '';
        if (fx && !fx.includes('/')) {
          mobaVfx.spawn(fx, { x: evt.x || 480, y: evt.y || 350, dirX: evt.dirX || 0, dirY: evt.dirY || 1, seed: evt.seed });
        } else {
          vfxLayer?.spawn(fx || (evt.actionType === 'ultimate' ? 'explosions/big-explosion' : 'impacts/crit-hit'), { x: Math.round(evt.x || 480), y: Math.round(evt.y || 350) });
        }
        if (evt.actionType === 'ultimate' && evt.role) {
          ultiCinematic.trigger(evt.role, { isPvp: true, casterName: evt.actorDisplayName || 'Đối thủ' });
        }
        spawnFloatingText(
          evt.x || 480,
          (evt.y || 350) - 34,
          evt.actionType === 'ultimate'
            ? `⚡ ${evt.actorDisplayName || 'Đối thủ'} ULTI!`
            : `${evt.actorDisplayName || 'Đối thủ'}: ${evt.label || 'Kỹ năng'}`,
          evt.actionType === 'ultimate' ? '#facc15' : '#38bdf8',
          evt.actionType === 'ultimate'
        );
      } else if (evt.actionType === 'attack') {
        vfxLayer?.spawn(evt.fxId || 'melee/sword-slash', { x: Math.round(evt.x || 480), y: Math.round(evt.y || 350) });
      }
    },
    exit() {
      active = false;
      exitTriggered = false;
      moveTarget = null;
      stopPoisonEffect();
      stopHasteEffect();
      stopShieldEffect();
      vfxLayer?.clear?.();
      mobaVfx.clear();
      particles.clear();
      lighting.clear();
      ultiCinematic.clear();
    },
    isActive: () => active,
    handleKeyDown(code) {
      if (!active || exitTriggered || spectating) return;
      if (code === 'KeyY') {
        camLocked = !camLocked;
        spawnFloatingText(hero.x, hero.y - 34, camLocked ? '🔒 KHÓA CAMERA' : '🔓 CAMERA TỰ DO', '#fde047');
        updateBattleHUD();
        return;
      }
      if (code === 'Space') {
        if (!camLocked) {
          const maxCamX = Math.max(0, MAP_W - viewW);
          const maxCamY = Math.max(0, MAP_H - viewH);
          camX = Math.max(0, Math.min(maxCamX, hero.x - viewW / 2));
          camY = Math.max(0, Math.min(maxCamY, hero.y - viewH / 2));
        }
        performDodgeRoll();
        return;
      }
      if (code === 'KeyK') {
        performDodgeRoll();
      } else if (code === 'Digit5') {
        useSupportItem(0);
      } else if (code === 'Digit6') {
        useSupportItem(1);
      } else if (code === 'Digit7') {
        useSupportItem(2);
      } else if (code === 'KeyF') {
        if (rewardChest && !rewardChest.opened && Math.hypot(hero.x - rewardChest.x, hero.y - rewardChest.y) <= 48) {
          rewardChest.open(getCombatCtx());
        } else {
          triggerPetSkill();
        }
      } else if (code === 'KeyG') {
        host?.openBattleCharge?.();
      } else if (controlMode === 'wasd') {
        // Chế độ PC mặc định: WASD di chuyển • [1][2][3][4] chiêu thức • [5][6][7] vật phẩm • [J]/Click đánh
        if (code === 'Digit1') triggerRoleSkill('Q');
        else if (code === 'Digit2') triggerRoleSkill('W');
        else if (code === 'Digit3') triggerRoleSkill('E');
        else if (code === 'Digit4') triggerRoleSkill('R');
        else if (code === 'KeyJ') performHeroAttack(hero.facingX, hero.facingY);
        else if (code === 'KeyE' && rewardChest && !rewardChest.opened) {
          if (Math.hypot(hero.x - rewardChest.x, hero.y - rewardChest.y) <= 44) {
            rewardChest.open(getCombatCtx());
          }
        }
      } else {
        // Chế độ LMHT (tùy chọn): Chuột phải di chuyển • Q/W/E/R chiêu thức
        if (code === 'KeyQ') triggerRoleSkill('Q');
        else if (code === 'KeyW') triggerRoleSkill('W');
        else if (code === 'KeyE') triggerRoleSkill('E');
        else if (code === 'KeyR') triggerRoleSkill('R');
        else if (code === 'KeyA' || code === 'KeyJ') {
          const dx = cursorWorld.active ? cursorWorld.x - hero.x : hero.facingX;
          const dy = cursorWorld.active ? cursorWorld.y - (hero.y - 8) : hero.facingY;
          performHeroAttack(dx, dy);
        } else if (code === 'Digit1') useArtifact(0);
        else if (code === 'Digit2') useArtifact(1);
        else if (code === 'Digit3') useArtifact(2);
      }
    },
    triggerSkillSlot(slotKey, aimOverride = null) {
      triggerRoleSkill(slotKey, aimOverride);
    },
    triggerBasicAttack() {
      performHeroAttack(hero.facingX, hero.facingY);
    },
    setControlMode(mode) {
      controlMode = mode === 'wasd' ? 'wasd' : 'moba';
      moveTarget = null;
      updateBattleHUD();
    },
    setCamLocked(locked) {
      camLocked = Boolean(locked);
      if (camLocked) {
        const maxCamX = Math.max(0, MAP_W - viewW);
        const maxCamY = Math.max(0, MAP_H - viewH);
        camX = Math.max(0, Math.min(maxCamX, hero.x - viewW / 2));
        camY = Math.max(0, Math.min(maxCamY, hero.y - viewH / 2));
      }
      updateBattleHUD();
    },
    panCameraTo(worldX, worldY) {
      camLocked = false;
      const maxCamX = Math.max(0, MAP_W - viewW);
      const maxCamY = Math.max(0, MAP_H - viewH);
      camX = Math.max(0, Math.min(maxCamX, worldX - viewW / 2));
      camY = Math.max(0, Math.min(maxCamY, worldY - viewH / 2));
      updateBattleHUD();
    },
    setJoystickVector(dx, dy) {
      joystickVec.x = Number(dx) || 0;
      joystickVec.y = Number(dy) || 0;
    },
    setVfxQuality(q) {
      vfxQuality = q === 'low' || q === 'medium' ? q : 'high';
      particles.setQuality(vfxQuality);
      lighting.setQuality(vfxQuality);
      updateBattleHUD();
    },
    setSlowMo(scaleVal) {
      timeScaleOverride = Math.max(0.15, Math.min(2.0, Number(scaleVal) || 1.0));
    },
    previewSkillVfx(slotKey) {
      hero.skillCooldowns[slotKey] = 0;
      const st = host?.getState?.();
      if (st) st.souls = st.maxSouls || 100;
      triggerRoleSkill(slotKey);
    },
    cycleSpectateTarget(delta = 1) {
      const aliveRemotes = Array.from(remotePlayers.values()).filter((rp) => (rp.hp || 0) > 0);
      if (aliveRemotes.length === 0) {
        spectateTargetId = null;
        updateBattleHUD();
        return;
      }
      const curIdx = aliveRemotes.findIndex((rp) => String(rp.userId) === String(spectateTargetId));
      const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + aliveRemotes.length) % aliveRemotes.length;
      spectateTargetId = aliveRemotes[nextIdx].userId;
      updateBattleHUD();
    },
    triggerSkillQ() {
      triggerRoleSkill('Q');
    },
    triggerUltimate() {
      triggerRoleSkill('R');
    },
    triggerPetSkill() {
      triggerPetSkill();
    },
    useSupportItem(slotIdx) {
      useSupportItem(slotIdx);
    },
    useArtifact(slotIdx) {
      useArtifact(slotIdx);
    },
    triggerDodge() {
      performDodgeRoll();
    },
    setTrainingFlags(next) {
      if (next && typeof next === 'object') {
        if ('infiniteSouls' in next) gmFlags.infiniteSouls = Boolean(next.infiniteSouls);
        if ('noCooldown' in next) gmFlags.noCooldown = Boolean(next.noCooldown);
        if ('godMode' in next) gmFlags.godMode = Boolean(next.godMode);
      }
      updateBattleHUD();
    },
    spawnTrainingTarget(typeKey) {
      spawnTrainingTarget(typeKey);
    },
    clearTrainingMonsters() {
      monsters.length = 0;
      updateBattleHUD();
    },
    resetDps() {
      dpsStats.totalDmg = 0;
      dpsStats.hits = 0;
      dpsStats.firstHitAt = 0;
      dpsStats.lastHitAt = 0;
      updateBattleHUD();
    },
    resize() {
      if (!active) return;
      resizeViewport();
      render();
    },
    tick(dt) {
      if (!active) return;
      update(dt);
      render();
    },
    getHeroScreenNorm() {
      const sx = (hero.x - camX) / Math.max(1, viewW);
      const sy = (hero.y - 16 - camY) / Math.max(1, viewH);
      return {
        x: Math.max(0.1, Math.min(0.9, sx)),
        y: Math.max(0.1, Math.min(0.9, sy))
      };
    },
    dispose() {
      active = false;
      stopPoisonEffect();
      stopHasteEffect();
      stopShieldEffect();
      vfxLayer?.clear?.();
      if (canvas) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('contextmenu', onContextMenu);
      }
    }
  };
}

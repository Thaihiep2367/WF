// ============================================================================
// liveConfig.js — Bộ Máy Cấu Hình Cân Bằng Game Trực Tiếp (Live Admin Config)
// - Lưu bản gốc (Defaults) của 11 Cây, 24 Vật phẩm, 26 Nội thất, 8 Pet, 11 Hero & Tỷ lệ Gacha/Drop
// - Khi Admin bấm "Lưu & Áp dụng Toàn Server", mọi màn hình Shop, NPC Trade, Gacha & Chiến Đấu
//   đều tự động dùng giá & tỷ lệ mới ngay lập tức!
// ============================================================================
import {
  CROPS,
  ROLES,
  PETS,
  COMBAT_ITEMS,
  HOUSE_DECOR_ITEMS,
  COLLECTIBLE_RARITIES,
} from './gameCatalog.js';

const LOCAL_CFG_KEY = 'wf_live_admin_config_v1';

export const ANNOUNCEMENT_CATEGORIES = {
  update:      { id: 'update',      label: 'Cập nhật game',   icon: '🆕', color: '#38bdf8' },
  economy:     { id: 'economy',     label: 'Cân bằng & Giá',  icon: '⚖️', color: '#f59e0b' },
  event:       { id: 'event',       label: 'Sự kiện / Quà',   icon: '🎁', color: '#a855f7' },
  maintenance: { id: 'maintenance', label: 'Hệ thống',        icon: '🔧', color: '#ef4444' },
};

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'patch-v1-5-ulti-tutorial',
    category: 'update',
    version: 'v1.5',
    title: 'Nâng cấp Tuyệt Kỹ (Ulti) 11 Chức Vụ & Hướng Dẫn Tân Thủ Từng Bước',
    body: '- Thiết kế lại toàn bộ 11 hiệu ứng Ulti (Khai Triển Lãnh Địa) phong cách Pixel RPG / Cut-In riêng biệt cho từng Role.\n- Bổ sung hệ thống Hướng Dẫn Tân Thủ Step-by-Step kèm mũi tên chỉ đường và thưởng Vàng từng bước.\n- Thêm biển chỉ dẫn xuống Khu Ma Thuật (Gacha) giữa Cầu #2 và Cầu #3.\n- Dời nút Tuyệt Kỹ xuống góc dưới-trái sân đấu Hang Động nằm gọn cạnh nút Thú Cưng.',
    pinned: true,
    createdAt: '2026-12-15T05:00:00Z',
    author: 'Admin',
  },
  {
    id: 'patch-v1-4-economy',
    category: 'economy',
    version: 'v1.4',
    title: 'Điều chỉnh cân bằng giá Shop, Hero, Thú Cưng & Đồng bộ Live Server',
    body: '- Điều chỉnh lại giá mở khóa Hero, Vật phẩm chiến thuật, Nội thất và Thú Cưng theo cấp độ tiến trình.\n- Giữ nguyên giá hạt giống & nông sản để người mới dễ khởi đầu canh tác.\n- Mọi thay đổi giá từ Admin Dashboard hiện tự động đồng bộ trực tiếp tới tất cả cửa hàng NPC.',
    pinned: false,
    createdAt: '2026-12-15T02:00:00Z',
    author: 'Admin',
  },
];

// Chụp lại bản gốc (Immutable Defaults) ngay khi tải module lần đầu
const DEFAULTS = {
  gacha: {
    costSingle: 500,
    costFive: 2200,
    pityThreshold: 5,
    weights: {
      common: COLLECTIBLE_RARITIES.common.weight,
      rare: COLLECTIBLE_RARITIES.rare.weight,
      epic: COLLECTIBLE_RARITIES.epic.weight,
      legendary: COLLECTIBLE_RARITIES.legendary.weight,
    },
    dupGold: {
      common: COLLECTIBLE_RARITIES.common.dupGold,
      rare: COLLECTIBLE_RARITIES.rare.dupGold,
      epic: COLLECTIBLE_RARITIES.epic.dupGold,
      legendary: COLLECTIBLE_RARITIES.legendary.dupGold,
    },
  },
  rates: {
    caveCollectibleDropChance: 0.65,
    battleGoldMult: 1.0,
    battleExpMult: 1.0,
    growSpeedMult: 1.0,
    npcHotBonusPct: 40,
    npcHeartBuyDiscountPerHeart: 3,
    npcHeartSellBonusPerHeart: 3,
  },
  system: {
    broadcastText: '',
    broadcastActive: false,
    maintenanceMode: false,
    maintenanceMessage: 'Server đang bảo trì định kỳ, vui lòng quay lại sau ít phút!',
    allowRegistration: true,
    announcements: DEFAULT_ANNOUNCEMENTS,
  },
  crops: Object.fromEntries(
    CROPS.map(c => [c.key, { hp: c.hp, growSec: c.growSec, seedPrice: c.seedPrice, sellPrice: c.sellPrice }])
  ),
  items: Object.fromEntries(
    COMBAT_ITEMS.map(i => [i.code, { price: i.price }])
  ),
  decor: Object.fromEntries(
    HOUSE_DECOR_ITEMS.map(d => [d.key, { price: d.price }])
  ),
  pets: Object.fromEntries(
    PETS.map(p => [p.id, { price: p.price, cooldown: p.cooldown }])
  ),
  roles: Object.fromEntries(
    Object.values(ROLES).map(r => [r.id, { price: r.price, favorite: r.favorite }])
  ),
};

// Trạng thái cấu hình Live đang áp dụng trong runtime
export const LIVE_GAME_CONFIG = {
  gacha: JSON.parse(JSON.stringify(DEFAULTS.gacha)),
  rates: JSON.parse(JSON.stringify(DEFAULTS.rates)),
  system: JSON.parse(JSON.stringify(DEFAULTS.system)),
  adminUsernames: ['thaihiep'],
  updatedBy: 'default',
  updatedAtUtc: null,
};

export function isAdminUsername(username) {
  const u = (username || '').trim().toLowerCase();
  if (!u) return false;
  if (u === 'thaihiep') return true;
  return (LIVE_GAME_CONFIG.adminUsernames || []).some(a => String(a || '').trim().toLowerCase() === u);
}

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampFloat(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function getDefaultAdminConfig() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}

export function getCurrentAdminConfig() {
  return {
    adminUsernames: [...(LIVE_GAME_CONFIG.adminUsernames || ['thaihiep'])],
    gacha: JSON.parse(JSON.stringify(LIVE_GAME_CONFIG.gacha)),
    rates: JSON.parse(JSON.stringify(LIVE_GAME_CONFIG.rates)),
    system: JSON.parse(JSON.stringify(LIVE_GAME_CONFIG.system)),
    crops: Object.fromEntries(
      CROPS.map(c => [c.key, { hp: c.hp, growSec: c.growSec, seedPrice: c.seedPrice, sellPrice: c.sellPrice }])
    ),
    items: Object.fromEntries(
      COMBAT_ITEMS.map(i => [i.code, { price: i.price }])
    ),
    decor: Object.fromEntries(
      HOUSE_DECOR_ITEMS.map(d => [d.key, { price: d.price }])
    ),
    pets: Object.fromEntries(
      PETS.map(p => [p.id, { price: p.price, cooldown: p.cooldown }])
    ),
    roles: Object.fromEntries(
      Object.values(ROLES).map(r => [r.id, { price: r.price, favorite: r.favorite }])
    ),
  };
}

/** Áp dụng cấu hình Admin lên toàn bộ bảng Catalog & Tỷ lệ runtime */
export function applyLiveAdminConfig(rawCfg, meta = {}) {
  let cfg = rawCfg;
  if (typeof rawCfg === 'string') {
    try { cfg = JSON.parse(rawCfg || '{}'); } catch { cfg = {}; }
  }
  if (!cfg || typeof cfg !== 'object') cfg = {};

  // 1. Gacha
  const g = cfg.gacha || {};
  LIVE_GAME_CONFIG.gacha = {
    costSingle: clampInt(g.costSingle, 10, 20000, DEFAULTS.gacha.costSingle),
    costFive: clampInt(g.costFive, 50, 100000, DEFAULTS.gacha.costFive),
    pityThreshold: clampInt(g.pityThreshold, 2, 50, DEFAULTS.gacha.pityThreshold),
    weights: {
      common: clampFloat(g.weights?.common, 0, 100, DEFAULTS.gacha.weights.common),
      rare: clampFloat(g.weights?.rare, 0, 100, DEFAULTS.gacha.weights.rare),
      epic: clampFloat(g.weights?.epic, 0, 100, DEFAULTS.gacha.weights.epic),
      legendary: clampFloat(g.weights?.legendary, 0, 100, DEFAULTS.gacha.weights.legendary),
    },
    dupGold: {
      common: clampInt(g.dupGold?.common, 5, 2000, DEFAULTS.gacha.dupGold.common),
      rare: clampInt(g.dupGold?.rare, 5, 3000, DEFAULTS.gacha.dupGold.rare),
      epic: clampInt(g.dupGold?.epic, 5, 5000, DEFAULTS.gacha.dupGold.epic),
      legendary: clampInt(g.dupGold?.legendary, 5, 10000, DEFAULTS.gacha.dupGold.legendary),
    },
  };
  for (const rk of ['common', 'rare', 'epic', 'legendary']) {
    if (COLLECTIBLE_RARITIES[rk]) {
      COLLECTIBLE_RARITIES[rk].weight = LIVE_GAME_CONFIG.gacha.weights[rk];
      COLLECTIBLE_RARITIES[rk].dupGold = LIVE_GAME_CONFIG.gacha.dupGold[rk];
    }
  }

  // 2. Rates (Drop, Gold/EXP, Grow Speed, NPC)
  const r = cfg.rates || {};
  LIVE_GAME_CONFIG.rates = {
    caveCollectibleDropChance: clampFloat(r.caveCollectibleDropChance, 0, 1, DEFAULTS.rates.caveCollectibleDropChance),
    battleGoldMult: clampFloat(r.battleGoldMult, 0.25, 10, DEFAULTS.rates.battleGoldMult),
    battleExpMult: clampFloat(r.battleExpMult, 0.25, 10, DEFAULTS.rates.battleExpMult),
    growSpeedMult: clampFloat(r.growSpeedMult, 0.25, 10, DEFAULTS.rates.growSpeedMult),
    npcHotBonusPct: clampInt(r.npcHotBonusPct, 5, 150, DEFAULTS.rates.npcHotBonusPct),
    npcHeartBuyDiscountPerHeart: clampInt(r.npcHeartBuyDiscountPerHeart, 0, 10, DEFAULTS.rates.npcHeartBuyDiscountPerHeart),
    npcHeartSellBonusPerHeart: clampInt(r.npcHeartSellBonusPerHeart, 0, 15, DEFAULTS.rates.npcHeartSellBonusPerHeart),
  };

  // 2b. System (Broadcast Banner, Maintenance Mode, Registration Lock, System Announcements)
  const sys = cfg.system || {};
  const rawNews = Array.isArray(sys.announcements) ? sys.announcements : DEFAULTS.system.announcements;
  const cleanNews = rawNews
    .filter(item => item && typeof item === 'object' && String(item.title || '').trim())
    .slice(0, 40)
    .map((item, idx) => ({
      id: String(item.id || `news-${idx + 1}`).slice(0, 64),
      category: ANNOUNCEMENT_CATEGORIES[item.category] ? item.category : 'update',
      version: String(item.version || '').trim().slice(0, 20),
      title: String(item.title || '').trim().slice(0, 140),
      body: String(item.body || '').trim().slice(0, 2000),
      pinned: Boolean(item.pinned),
      createdAt: item.createdAt || new Date().toISOString(),
      author: String(item.author || 'Admin').trim().slice(0, 40),
    }));
  LIVE_GAME_CONFIG.system = {
    broadcastText: typeof sys.broadcastText === 'string' ? sys.broadcastText.trim().slice(0, 300) : DEFAULTS.system.broadcastText,
    broadcastActive: Boolean(sys.broadcastActive),
    maintenanceMode: Boolean(sys.maintenanceMode),
    maintenanceMessage: typeof sys.maintenanceMessage === 'string' && sys.maintenanceMessage.trim()
      ? sys.maintenanceMessage.trim().slice(0, 300)
      : DEFAULTS.system.maintenanceMessage,
    allowRegistration: sys.allowRegistration === undefined ? DEFAULTS.system.allowRegistration : Boolean(sys.allowRegistration),
    announcements: cleanNews,
  };

  // 3. Crops
  const cMap = cfg.crops || {};
  for (const c of CROPS) {
    const def = DEFAULTS.crops[c.key];
    const ov = cMap[c.key] || {};
    c.hp = clampInt(ov.hp, 1, 10, def.hp);
    c.growSec = clampInt(ov.growSec, 3, 600, def.growSec);
    c.seedPrice = clampInt(ov.seedPrice, 1, 5000, def.seedPrice);
    c.sellPrice = clampInt(ov.sellPrice, 1, 10000, def.sellPrice);
  }

  // 4. Combat Items
  const iMap = cfg.items || {};
  for (const it of COMBAT_ITEMS) {
    const def = DEFAULTS.items[it.code];
    const ov = iMap[it.code] || {};
    it.price = clampInt(ov.price, 1, 50000, def.price);
  }

  // 5. House Decor
  const dMap = cfg.decor || {};
  for (const d of HOUSE_DECOR_ITEMS) {
    const def = DEFAULTS.decor[d.key];
    const ov = dMap[d.key] || {};
    d.price = clampInt(ov.price, 1, 50000, def.price);
  }

  // 6. Pets
  const pMap = cfg.pets || {};
  for (const p of PETS) {
    const def = DEFAULTS.pets[p.id];
    const ov = pMap[p.id] || {};
    p.price = clampInt(ov.price, 0, 50000, def.price);
    p.cooldown = clampInt(ov.cooldown, 1, 8, def.cooldown);
  }

  // 7. Hero Roles
  const roleMap = cfg.roles || {};
  for (const role of Object.values(ROLES)) {
    const def = DEFAULTS.roles[role.id];
    const ov = roleMap[role.id] || {};
    role.price = role.id === 'Farmer' ? 0 : clampInt(ov.price, 0, 100000, def.price);
    if (ov.favorite && CROPS.some(c => c.key === ov.favorite)) {
      role.favorite = ov.favorite;
    } else {
      role.favorite = def.favorite;
    }
  }

  if (Array.isArray(cfg.adminUsernames)) {
    const set = new Set(['thaihiep']);
    for (const u of cfg.adminUsernames) {
      const clean = String(u || '').trim();
      if (clean) set.add(clean);
    }
    LIVE_GAME_CONFIG.adminUsernames = Array.from(set);
  } else {
    LIVE_GAME_CONFIG.adminUsernames = ['thaihiep'];
  }

  if (meta.updatedBy) LIVE_GAME_CONFIG.updatedBy = meta.updatedBy;
  if (meta.updatedAtUtc) LIVE_GAME_CONFIG.updatedAtUtc = meta.updatedAtUtc;

  try {
    localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(getCurrentAdminConfig()));
  } catch {}

  return getCurrentAdminConfig();
}

export function loadCachedAdminConfig() {
  try {
    const raw = localStorage.getItem(LOCAL_CFG_KEY);
    if (raw) return applyLiveAdminConfig(JSON.parse(raw));
  } catch {}
  return getCurrentAdminConfig();
}

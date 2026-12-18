// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 5] wordFarmApi.js — Cầu nối FrontEnd <-> BackEnd C#
// ĐỊNH LUẬT BẢO TOÀN VẬT PHẨM (TUYỆT ĐỐI KHÔNG SAO CHÉP!):
// Mỗi vật phẩm / trái cây chỉ tồn tại ở ĐÚNG 1 trong 4 kho vật lý:
//   1. Rương Gỗ (chestItems — mỗi stack <= 64)
//   2. Túi Đồ 8 Ô trên người (hotbarSlots[0..7] — [1] Cuốc, [2] Tưới, [3..8] <= 64/ô)
//   3. 3 Ô Máu Vào Hang (loadoutCrops[0..2] — rút thật 1 quả từ Rương/Túi!)
//   4. 6 Ô Vật Phẩm Vào Hang (combatBagSlots[0..5] — rút thật {code, qty} từ Rương/Túi!)
// ============================================================================
import { apiClient } from './apiClient';
export { apiClient };
import vocab100 from '../data/vocab_100.json';
import { CROPS, ROLES, COMBAT_ITEMS, STAGES, MONSTER_DEFS, EFFECT_GUIDE, validateRoleLoadout, HOUSE_DECOR_ITEMS, HOUSE_DECOR_MAP, PETS, PET_MAP, COLLECTIBLES, COLLECTIBLE_MAP, COLLECTIBLE_RARITIES } from '../data/gameCatalog';
import { NPC_TRADE_PROFILES, computeNpcHearts, getNpcBuyCatalog, getNpcBuybackOffers } from '../data/npcTradeCatalog';
import { LIVE_GAME_CONFIG, applyLiveAdminConfig, loadCachedAdminConfig, isAdminUsername } from '../data/liveConfig';
import {
  WEEKLY_QUEST_DEFS,
  WEEKLY_MILESTONES,
  MONTHLY_QUEST_DEFS,
  MONTHLY_MILESTONES,
  ensureQuestStateForDay,
  addQuestMetric,
} from '../game/questEngine';

const LOCAL_DB_KEY = 'wf_pixel2dst_local_accounts_v1';
export const MAX_STACK = 64;
export const MAX_BACKPACK_SLOTS = 16;
export const MAX_WATER_CHARGES = 8;
let isServerOnline = false;
let cloudStateVersion = 1;
let cloudSaveTimer = null;
let suppressCloudSave = false;

export const getConnectionMode = () => (isServerOnline ? 'PostgreSQL API' : 'Local Mirror');

function buildCloudPayload(p) {
  const cloudObj = {
    hotbarSlots: p.hotbarSlots || [],
    chestItems: p.chestItems || [],
    combatBagSlots: p.combatBagSlots || [],
    loadoutCrops: p.loadoutCrops || [null, null, null],
    waterCharges: p.waterCharges ?? MAX_WATER_CHARGES,
    unlockedRoles: p.unlockedRoles || ['Farmer'],
    unlockedPets: p.unlockedPets || ['cat_orange'],
    activePet: p.activePet === null ? null : (p.activePet || 'cat_orange'),
    petBuffed: Boolean(p.petBuffed),
    collectibles: p.collectibles || {},
    gachaPity: p.gachaPity || 0,
    houseDecor: p.houseDecor || [],
    decorInventory: p.decorInventory || {},
    houseCollectibles: p.houseCollectibles || [],
    seenMonsters: p.seenMonsters || [],
    seenEffects: p.seenEffects || [],
    plots: p.plots || [],
    vocabProgress: p.vocabProgress || {},
    scarecrowHp: p.scarecrowHp ?? 2,
    npcRelations: p.npcRelations || {},
    mapZone: p.mapZone || 'house',
    worldEnv: p.worldEnv || null,
    hasChosenDisplayName: Boolean(p.hasChosenDisplayName),
    _starterDecorSeeded: Boolean(p._starterDecorSeeded),
    worldDay: p.worldDay || 1,
    worldMinutes: p.worldMinutes ?? 510,
    questState: p.questState || null,
  };
  return {
    expectedVersion: cloudStateVersion,
    stateJson: JSON.stringify(cloudObj),
    level: p.level ?? 1,
    exp: p.exp ?? 0,
    gold: p.gold ?? 320,
    unlockedStage: p.unlockedStage ?? 1,
    role: p.role || 'Farmer',
    unlockedRoles: p.unlockedRoles || ['Farmer'],
    loadoutCrops: p.loadoutCrops || [null, null, null],
    activeBagItems: (p.combatBagSlots || []).filter(Boolean).map(s => s.code),
    posX: p.posX ?? 12.0,
    posY: p.posY ?? 8.0,
    facing: p.facing || 'south',
  };
}

let cloudSaveInFlight = null;

async function pushCloudStateNow(profile, retryOn409 = true) {
  if (!isServerOnline || !profile || !localStorage.getItem('wf_access_token')) return;
  // Hàng đợi tuần tự hóa: không bao giờ gửi 2 request PUT /api/player/cloud-state song song gây HTTP 409!
  const run = async () => {
    try {
      const { data } = await apiClient.put('/api/player/cloud-state', buildCloudPayload(profile));
      if (data?.stateVersion) cloudStateVersion = data.stateVersion;
    } catch (err) {
      if (err?.response?.status === 409) {
        try {
          const { data } = await apiClient.get('/api/player/snapshot');
          if (data?.stateVersion) cloudStateVersion = data.stateVersion;
          if (retryOn409) {
            const retryRes = await apiClient.put('/api/player/cloud-state', buildCloudPayload(profile));
            if (retryRes?.data?.stateVersion) cloudStateVersion = retryRes.data.stateVersion;
          }
        } catch {}
      }
    }
  };
  cloudSaveInFlight = (cloudSaveInFlight || Promise.resolve()).then(run, run);
  return cloudSaveInFlight;
}

function scheduleCloudSave(db) {
  if (!isServerOnline || suppressCloudSave || !localStorage.getItem('wf_access_token')) return;
  const uname = localStorage.getItem('wf_local_user');
  const profile = uname && db?.[uname]?.profile;
  if (!profile) return;
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(() => {
    cloudSaveTimer = null;
    const latest = currentLocalUser()?.acc?.profile;
    if (latest) pushCloudStateNow(latest);
  }, 850);
}

function mergeServerCloudSnapshot(serverSnap) {
  let merged = { ...serverSnap };
  cloudStateVersion = serverSnap?.stateVersion || 1;
  if (serverSnap?.cloudStateJson && serverSnap.cloudStateJson !== '{}') {
    try {
      const ext = JSON.parse(serverSnap.cloudStateJson);
      if (ext && typeof ext === 'object') {
        merged = {
          ...merged,
          ...ext,
          // Giữ các trường định danh & lõi mới nhất từ bảng quan hệ server
          userId: serverSnap.userId ?? merged.userId,
          username: serverSnap.username ?? merged.username,
          displayName: serverSnap.displayName ?? merged.displayName,
          level: serverSnap.level ?? merged.level,
          exp: serverSnap.exp ?? merged.exp,
          gold: serverSnap.gold ?? merged.gold,
          unlockedStage: serverSnap.unlockedStage ?? merged.unlockedStage,
          role: serverSnap.role ?? merged.role,
          posX: serverSnap.posX ?? merged.posX,
          posY: serverSnap.posY ?? merged.posY,
          facing: serverSnap.facing ?? merged.facing,
        };
      }
    } catch {}
  }
  return merged;
}

function readLocalDb() {
  let db = {};
  try { db = JSON.parse(localStorage.getItem(LOCAL_DB_KEY) || '{}'); } catch { db = {}; }
  let changed = false;
  if (db.testfull) {
    delete db.testfull;
    changed = true;
  }
  if (!db.thaihiep) {
    db.thaihiep = { password: 'hiep123', profile: makeTestFullProfile() };
    changed = true;
  } else if (db.thaihiep.profile && (db.thaihiep.profile.unlockedStage || 1) < STAGES.length) {
    db.thaihiep.profile.unlockedStage = STAGES.length;
    changed = true;
  }
  if (localStorage.getItem('wf_local_user') === 'testfull') {
    localStorage.setItem('wf_local_user', 'thaihiep');
  }
  if (changed) {
    try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); } catch {}
  }
  return db;
}
function writeLocalDb(db) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  scheduleCloudSave(db);
}

/** Đảm bảo 4 kho vật lý hợp lệ, tự migrate an toàn từ bản lưu cũ (không nhân đôi đồ!) */
function ensureStorageLayout(p) {
  if (!Array.isArray(p.plots)) {
    p.plots = Array.from({ length: 16 }, (_, i) => ({ plotIndex: i, cropKey: null, state: 'Empty', isWatered: false, matureAtMs: null, remainingSeconds: 0 }));
  }
  if (!Array.isArray(p.unlockedRoles) || p.unlockedRoles.length === 0) p.unlockedRoles = ['Farmer'];
  p.unlockedRoles = p.unlockedRoles.filter(r => Boolean(ROLES[r]));
  if (!p.unlockedRoles.includes('Farmer')) p.unlockedRoles.unshift('Farmer');
  if (!ROLES[p.role] || !p.unlockedRoles.includes(p.role)) p.role = 'Farmer';
  if (!Array.isArray(p.seenMonsters)) p.seenMonsters = [];
  if (!Array.isArray(p.seenEffects)) p.seenEffects = [];
  if (!p.vocabProgress || typeof p.vocabProgress !== 'object' || Array.isArray(p.vocabProgress)) {
    p.vocabProgress = {};
  }
  if (!Array.isArray(p.plots)) p.plots = [];
  while (p.plots.length < 16) {
    p.plots.push({ plotIndex: p.plots.length, state: 'Empty', cropKey: null, isWatered: false, matureAtMs: null });
  }
  if (!Array.isArray(p.houseDecor)) p.houseDecor = [];
  p.houseDecor = p.houseDecor.filter(d => d && HOUSE_DECOR_MAP[d.decorKey] && Number.isFinite(d.col) && Number.isFinite(d.row));
  // Tự động bố trí sẵn Giường Đôi Đỏ & nội thất cơ bản cho Nhà Chính còn trống (chỉ chạy 1 lần, không hồi lại nếu tự gỡ!)
  if (p.houseDecor.length === 0 && !p._starterDecorSeeded) {
    p.houseDecor = [
      { uid: 'starter_rug_1',      decorKey: 'rug_red',         col: 6,  row: 5, rot: 0 },
      { uid: 'starter_bed_1',      decorKey: 'bed_double_red',  col: 1,  row: 4, rot: 0 },
      { uid: 'starter_lamp_1',     decorKey: 'nightstand_lamp', col: 3,  row: 4, rot: 0 },
      { uid: 'starter_table_1',    decorKey: 'table_oak_red',   col: 7,  row: 5, rot: 0 },
      { uid: 'starter_chair_1',    decorKey: 'chair_oak',       col: 6,  row: 6, rot: 1 },
      { uid: 'starter_chair_2',    decorKey: 'chair_oak',       col: 9,  row: 6, rot: 3 },
      { uid: 'starter_plant_1',    decorKey: 'plant_fern',      col: 14, row: 4, rot: 0 },
      { uid: 'starter_plant_2',    decorKey: 'plant_fern',      col: 14, row: 9, rot: 0 },
      { uid: 'starter_painting_1', decorKey: 'painting_castle', col: 7,  row: 2, rot: 0 },
    ];
    p._starterDecorSeeded = true;
  }
  if (!p.mapZone) {
    p.mapZone = 'house';
    p.posX = 3.5;
    p.posY = 6.2;
    p.facing = 'south';
  }

  // Thú cưng đồng hành: tặng sẵn Mèo Cam Mochi (cat_orange) miễn phí cho mọi tài khoản!
  if (!Array.isArray(p.unlockedPets) || p.unlockedPets.length === 0) {
    p.unlockedPets = (p.username || '').toLowerCase() === 'thaihiep' ? PETS.map(x => x.id) : ['cat_orange'];
  }
  p.unlockedPets = p.unlockedPets.filter(id => Boolean(PET_MAP[id]));
  if (!p.unlockedPets.includes('cat_orange')) p.unlockedPets.unshift('cat_orange');
  if (p.activePet === undefined) p.activePet = 'cat_orange';
  if (p.activePet !== null && (!PET_MAP[p.activePet] || !p.unlockedPets.includes(p.activePet))) {
    p.activePet = 'cat_orange';
  }

  // Kho Cổ Vật Sưu Tập (20 món) + Bảo hiểm Gacha + Cổ vật đang trưng bày trong Nhà Chính
  if (!p.collectibles || typeof p.collectibles !== 'object') p.collectibles = {};
  for (const k of Object.keys(p.collectibles)) {
    if (!COLLECTIBLE_MAP[k] || (p.collectibles[k] || 0) <= 0) delete p.collectibles[k];
  }
  if (typeof p.gachaPity !== 'number' || p.gachaPity < 0) p.gachaPity = 0;
  if (!Array.isArray(p.houseCollectibles)) p.houseCollectibles = [];
  p.houseCollectibles = p.houseCollectibles.filter(d => d && COLLECTIBLE_MAP[d.itemId] && Number.isFinite(d.col) && Number.isFinite(d.row));
  if (!p.npcRelations || typeof p.npcRelations !== 'object') p.npcRelations = {};

  if (typeof p.waterCharges !== 'number') p.waterCharges = MAX_WATER_CHARGES;
  p.waterCharges = Math.max(0, Math.min(MAX_WATER_CHARGES, p.waterCharges));

  if (!Array.isArray(p.hotbarSlots) || p.hotbarSlots.length !== 8 || !Array.isArray(p.chestItems)) {
    p.hotbarSlots = [
      { id: 'tool:hoe', qty: 1 },
      { id: 'tool:water', qty: 1 },
      null, null, null, null,
      { id: 'tool:shovel', qty: 1 },
      null,
    ];
    p.chestItems = [];
    const starterSeeds = [];
    for (const ci of (p.cropInventories || [])) {
      const spec = CROPS.find(c => c.key === ci.cropKey);
      if (!spec) continue;
      if (ci.seedQty > 0) starterSeeds.push({ id: `seed:${ci.cropKey}`, qty: ci.seedQty });
      if (ci.produceQty > 0) p.chestItems.push({ id: `crop:${ci.cropKey}`, qty: ci.produceQty });
    }
    // Đặt sẵn tối đa 4 gói hạt giống ngay trên thanh Hotbar [3..6] để tân thủ trồng được ngay không cần mở Rương!
    let slotCursor = 2;
    for (const sd of starterSeeds) {
      if (slotCursor <= 5) {
        p.hotbarSlots[slotCursor] = sd;
        slotCursor += 1;
      } else {
        p.chestItems.push(sd);
      }
    }
    if (starterSeeds.length === 0) {
      p.hotbarSlots[2] = { id: 'seed:carrot', qty: 15 };
      p.hotbarSlots[3] = { id: 'seed:corn', qty: 10 };
      p.hotbarSlots[4] = { id: 'seed:tomato', qty: 8 };
      p.hotbarSlots[5] = { id: 'seed:potato', qty: 7 };
    }
    for (const bi of (p.backpackItems || [])) {
      if (bi.quantity > 0) p.chestItems.push({ id: `item:${bi.itemCode}`, qty: bi.quantity });
    }
    p._starterSeedsGranted = true;
  }

  // Bảo hiểm hạt giống cho tài khoản tân thủ (Lv.1, 0 EXP, chưa trồng ô nào mà bị trống hạt)
  if ((p.level || 1) <= 1 && (p.exp || 0) === 0 && !p._starterSeedsGranted) {
    const hasAnySeed = p.hotbarSlots.some(s => s && s.id?.startsWith('seed:') && s.qty > 0)
      || p.chestItems.some(c => c && c.id?.startsWith('seed:') && c.qty > 0);
    const hasPlantedPlot = (p.plots || []).some(pl => pl && (pl.state === 'Growing' || pl.state === 'Harvestable' || pl.state === 'Pest'));
    if (!hasAnySeed && !hasPlantedPlot) {
      const defaults = [
        { id: 'seed:carrot', qty: 15 },
        { id: 'seed:corn', qty: 10 },
        { id: 'seed:tomato', qty: 8 },
        { id: 'seed:potato', qty: 7 },
      ];
      for (const sd of defaults) {
        const emptyIdx = p.hotbarSlots.findIndex(s => !s);
        if (emptyIdx >= 0) p.hotbarSlots[emptyIdx] = { ...sd };
        else p.chestItems.push({ ...sd });
      }
    }
    p._starterSeedsGranted = true;
  }

  // Chuẩn hóa 3 ô HP (loadoutCrops[0..2]) & 6 ô Túi Hang vật lý (combatBagSlots[0..5])
  if (!Array.isArray(p.loadoutCrops) || p.loadoutCrops.length !== 3) {
    p.loadoutCrops = [0, 1, 2].map(i => p.loadoutCrops?.[i] || null);
  }
  if (!Array.isArray(p.combatBagSlots) || p.combatBagSlots.length !== 6) {
    // Migration lần đầu sang mô hình bảo toàn: rút đồ thật từ Rương/Hotbar vào combatBagSlots (KHÔNG sao chép!)
    p.combatBagSlots = [null, null, null, null, null, null];
    p._migratedPhysical = true;
    const oldBag = Array.isArray(p.activeBagItems) ? p.activeBagItems.slice(0, 6) : [];
    for (let i = 0; i < oldBag.length; i++) {
      const code = oldBag[i];
      if (!code) continue;
      // Rút toàn bộ stack đầu tiên tìm thấy trong Rương (nếu có) vào ô Hang i
      const cIdx = p.chestItems.findIndex(x => x && x.id === `item:${code}` && x.qty > 0);
      if (cIdx >= 0) {
        p.combatBagSlots[i] = { code, qty: Math.min(MAX_STACK, p.chestItems[cIdx].qty) };
        p.chestItems[cIdx].qty -= p.combatBagSlots[i].qty;
        if (p.chestItems[cIdx].qty <= 0) p.chestItems.splice(cIdx, 1);
      }
    }
    // Với 3 quả loadout cũ: rút thật 1 quả/ô khỏi kho nếu có, không có thì đặt null!
    for (let i = 0; i < 3; i++) {
      const k = p.loadoutCrops[i];
      if (!k) continue;
      const pulled = removeOneFromFreeStorage(p, `crop:${k}`);
      if (!pulled) p.loadoutCrops[i] = null;
    }
  }

  // Cho phép tháo/lắp tự do Cuốc, Bình Tưới, Xẻng, Búa giữa Túi 8 Ô và Rương Gỗ (chuẩn Stardew Valley)!
  const overflowToChest = [];
  const hasItemAnywhere = (id) =>
    p.hotbarSlots.some(s => s && s.id === id && s.qty > 0) ||
    p.chestItems.some(c => c && c.id === id && c.qty > 0);
  for (const toolId of ['tool:hoe', 'tool:water', 'tool:shovel', 'tool:hammer']) {
    if (!hasItemAnywhere(toolId)) {
      const emptyIdx = p.hotbarSlots.findIndex(s => !s);
      if (emptyIdx >= 0) p.hotbarSlots[emptyIdx] = { id: toolId, qty: 1 };
      else p.chestItems.push({ id: toolId, qty: 1 });
    }
  }
  p.hotbarSlots = p.hotbarSlots.map((s) => {
    if (!s || s.qty <= 0) return null;
    if (s.qty > MAX_STACK) {
      overflowToChest.push({ id: s.id, qty: s.qty - MAX_STACK });
      return { id: s.id, qty: MAX_STACK };
    }
    return s;
  });

  // Chuẩn hóa mọi stack trong Rương <= 64
  const normalizedChest = [];
  for (const entry of [...p.chestItems, ...overflowToChest]) {
    if (!entry || entry.qty <= 0) continue;
    let rem = entry.qty;
    while (rem > 0) {
      const take = Math.min(MAX_STACK, rem);
      normalizedChest.push({ id: entry.id, qty: take });
      rem -= take;
    }
  }
  p.chestItems = normalizedChest;

  // Chuẩn hóa 6 ô Túi Hang (xóa ô <= 0 ngay lập tức!)
  p.combatBagSlots = [0, 1, 2, 3, 4, 5].map(i => {
    const s = p.combatBagSlots[i];
    return (s && s.code && s.qty > 0) ? { code: s.code, qty: Math.min(MAX_STACK, s.qty) } : null;
  });

  // Nếu Role hiện tại bị CẤM quả đang nằm trong loadoutCrops -> tự trả quả đó về Rương gỗ!
  const role = ROLES[p.role] || ROLES.Farmer;
  let pumpkins = 0;
  for (let i = 0; i < 3; i++) {
    const k = p.loadoutCrops[i];
    if (!k) continue;
    const isBanned = role.banned?.includes(k);
    const overPumpkin = role.maxPumpkins && k === 'pumpkin' && pumpkins >= role.maxPumpkins;
    if (isBanned || overPumpkin) {
      addToChestRaw(p, `crop:${k}`, 1);
      p.loadoutCrops[i] = null;
    } else if (k === 'pumpkin') {
      pumpkins++;
    }
  }
}

/** Rút đúng 1 vật phẩm từ Kho tự do (ưu tiên Rương rồi tới Túi 8 ô) — dùng cho migration/Loadout */
function removeOneFromFreeStorage(p, itemId) {
  const cIdx = p.chestItems.findIndex(x => x && x.id === itemId && x.qty > 0);
  if (cIdx >= 0) {
    p.chestItems[cIdx].qty -= 1;
    if (p.chestItems[cIdx].qty <= 0) p.chestItems.splice(cIdx, 1);
    return true;
  }
  for (let i = 2; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId && s.qty > 0) {
      s.qty -= 1;
      if (s.qty <= 0) p.hotbarSlots[i] = null;
      return true;
    }
  }
  return false;
}

/** Thêm vào Túi đồ 16 ô (không gọi ensureStorageLayout để tránh đệ quy) */
function addToChestRaw(p, itemId, qty) {
  let rem = qty;
  for (const row of p.chestItems) {
    if (rem <= 0) break;
    if (row.id === itemId && row.qty < MAX_STACK) {
      const add = Math.min(MAX_STACK - row.qty, rem);
      row.qty += add;
      rem -= add;
    }
  }
  while (rem > 0 && p.chestItems.length < MAX_BACKPACK_SLOTS) {
    const add = Math.min(MAX_STACK, rem);
    p.chestItems.push({ id: itemId, qty: add });
    rem -= add;
  }
  return qty - rem;
}

/** Đồng bộ thống kê kho TỰ DO (Rương + Túi 8 Ô) & kho HÀNH TRANG HANG (không trộn / không nhân đôi!) */
function syncTotalsFromStorage(p) {
  ensureStorageLayout(p);
  const freeTotals = {};
  for (let i = 0; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.qty > 0) freeTotals[s.id] = (freeTotals[s.id] || 0) + s.qty;
  }
  for (const c of p.chestItems) {
    if (c && c.qty > 0) freeTotals[c.id] = (freeTotals[c.id] || 0) + c.qty;
  }

  // cropInventories = số lượng TỰ DO trong Rương + Túi 8 Ô (chưa lắp vào ô HP!)
  p.cropInventories = CROPS.map(spec => ({
    cropKey: spec.key,
    seedQty: freeTotals[`seed:${spec.key}`] || 0,
    produceQty: freeTotals[`crop:${spec.key}`] || 0,
  }));

  // backpackItems = vật phẩm chiến đấu TỰ DO trong Rương + Túi 8 Ô (chưa lắp vào Túi Hang)
  p.backpackItems = Object.entries(freeTotals)
    .filter(([id, qty]) => id.startsWith('item:') && qty > 0)
    .map(([id, qty]) => ({ itemCode: id.slice(5), quantity: qty }));

  // decorInventory = map số lượng từng món nội thất đang có trong Rương + Túi 8 Ô
  p.decorInventory = {};
  for (const [id, qty] of Object.entries(freeTotals)) {
    if (id.startsWith('decor:') && qty > 0) p.decorInventory[id.slice(6)] = qty;
  }

  // activeBagItems = danh sách mã vật phẩm thực sự đang nằm trong 6 ô Túi Hang (>0)!
  p.activeBagItems = p.combatBagSlots.filter(Boolean).map(s => s.code);
}

function getHotbarFreeSpaceFor(p, itemId) {
  ensureStorageLayout(p);
  let space = 0;
  for (let i = 0; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (!s) space += MAX_STACK;
    else if (s.id === itemId && s.qty < MAX_STACK) space += (MAX_STACK - s.qty);
  }
  return space;
}

function canAddToHotbar(p, itemId, qty = 1) {
  return getHotbarFreeSpaceFor(p, itemId) >= qty;
}

function getChestFreeSpaceFor(p, itemId) {
  ensureStorageLayout(p);
  let space = 0;
  for (const c of p.chestItems) {
    if (c && c.id === itemId && c.qty < MAX_STACK) space += (MAX_STACK - c.qty);
  }
  const freeSlots = Math.max(0, MAX_BACKPACK_SLOTS - p.chestItems.length);
  return space + freeSlots * MAX_STACK;
}

function canAddToInventory(p, itemId, qty = 1) {
  return (getHotbarFreeSpaceFor(p, itemId) + getChestFreeSpaceFor(p, itemId)) >= qty;
}

function addToHotbar(p, itemId, qty) {
  ensureStorageLayout(p);
  let rem = qty;
  for (let i = 0; i < 8 && rem > 0; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId && s.qty < MAX_STACK) {
      const add = Math.min(MAX_STACK - s.qty, rem);
      s.qty += add;
      rem -= add;
    }
  }
  for (let i = 0; i < 8 && rem > 0; i++) {
    if (!p.hotbarSlots[i]) {
      const add = Math.min(MAX_STACK, rem);
      p.hotbarSlots[i] = { id: itemId, qty: add };
      rem -= add;
    }
  }
  return qty - rem;
}

function addToChest(p, itemId, qty) {
  ensureStorageLayout(p);
  addToChestRaw(p, itemId, qty);
}

function consumeFromFreeStorage(p, itemId, qty, hotbarOnly = false) {
  ensureStorageLayout(p);
  let left = qty;
  for (let i = 0; i < 8 && left > 0; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId) {
      const take = Math.min(s.qty, left);
      s.qty -= take;
      left -= take;
      if (s.qty <= 0) p.hotbarSlots[i] = null;
    }
  }
  if (!hotbarOnly && left > 0) {
    for (const c of p.chestItems) {
      if (c.id === itemId && left > 0) {
        const take = Math.min(c.qty, left);
        c.qty -= take;
        left -= take;
      }
    }
    p.chestItems = p.chestItems.filter(x => x.qty > 0);
  }
  return left === 0;
}

function makeDefaultLocalProfile(username) {
  const profile = {
    userId: `local-${username.toLowerCase()}`,
    username,
    displayName: username,
    role: 'Farmer',
    unlockedRoles: ['Farmer'],
    level: 1, exp: 0, gold: 320, unlockedStage: 1, scarecrowHp: 2,
    // Chuẩn Stardew Valley: Tân thủ thức dậy ngay trong Nhà Chính cạnh Giường Đôi Đỏ!
    mapZone: 'house',
    posX: 3.5, posY: 6.2, facing: 'south',
    // 3 quả máu tân thủ nằm THỰC SỰ trong 3 ô HP (KHÔNG trùng lặp với Rương hay Túi 8 ô!)
    loadoutCrops: ['carrot', 'tomato', 'potato'],
    // Tài khoản mới KHÔNG có sẵn vật phẩm chiến đấu — chỉ dùng trái cây & tự trồng!
    combatBagSlots: [null, null, null, null, null, null],
    activeBagItems: [],
    plots: Array.from({ length: 16 }, (_, i) => ({ plotIndex: i, cropKey: null, state: 'Empty', isWatered: false, matureAtMs: null, remainingSeconds: 0 })),
    // Thanh 8 ô trên người: [1] Cuốc, [2] Tưới, [3..6] 4 gói hạt giống tân thủ có sẵn ngay, [7] Xẻng!
    hotbarSlots: [
      { id: 'tool:hoe', qty: 1 },
      { id: 'tool:water', qty: 1 },
      { id: 'seed:carrot', qty: 15 },
      { id: 'seed:corn', qty: 10 },
      { id: 'seed:tomato', qty: 8 },
      { id: 'seed:potato', qty: 7 },
      { id: 'tool:shovel', qty: 1 },
      null,
    ],
    // Rương gỗ cạnh Nhà Chính: Búa gỡ đồ & trái cây dự phòng
    chestItems: [
      { id: 'tool:hammer', qty: 1 },
      { id: 'crop:carrot', qty: 3 },
      { id: 'crop:tomato', qty: 3 },
      { id: 'crop:potato', qty: 2 },
    ],
    houseDecor: [
      { uid: 'starter_rug_1',      decorKey: 'rug_red',         col: 6,  row: 5, rot: 0 },
      { uid: 'starter_bed_1',      decorKey: 'bed_double_red',  col: 1,  row: 4, rot: 0 },
      { uid: 'starter_lamp_1',     decorKey: 'nightstand_lamp', col: 3,  row: 4, rot: 0 },
      { uid: 'starter_table_1',    decorKey: 'table_oak_red',   col: 7,  row: 5, rot: 0 },
      { uid: 'starter_chair_1',    decorKey: 'chair_oak',       col: 6,  row: 6, rot: 1 },
      { uid: 'starter_chair_2',    decorKey: 'chair_oak',       col: 9,  row: 6, rot: 3 },
      { uid: 'starter_plant_1',    decorKey: 'plant_fern',      col: 14, row: 4, rot: 0 },
      { uid: 'starter_plant_2',    decorKey: 'plant_fern',      col: 14, row: 9, rot: 0 },
      { uid: 'starter_painting_1', decorKey: 'painting_castle', col: 7,  row: 2, rot: 0 },
    ],
    _starterDecorSeeded: true,
    unlockedPets: ['cat_orange'],
    activePet: 'cat_orange',
    collectibles: {},
    gachaPity: 0,
    houseCollectibles: [],
    cropInventories: [],
    backpackItems: [],
    seenMonsters: [],
    seenEffects: [],
    vocabProgress: {},
  };
  syncTotalsFromStorage(profile);
  return profile;
}

function makeTestFullProfile() {
  const now = Date.now();
  const vocabProgress = {};
  vocab100.forEach((v, idx) => {
    if (idx < 80) vocabProgress[v.id] = 'Mastered';
    else if (idx < 90) vocabProgress[v.id] = 'NeedReview';
  });

  const profile = {
    userId: 'local-thaihiep',
    username: 'thaihiep',
    displayName: 'thaihiep',
    role: 'Farmer',
    unlockedRoles: Object.keys(ROLES),
    level: 20, exp: 9999, gold: 99999, unlockedStage: STAGES.length, scarecrowHp: 2,
    posX: 12.6, posY: 5.3, facing: 'south',
    loadoutCrops: ['pumpkin', 'pumpkin', 'pumpkin'],
    combatBagSlots: [
      { code: 'angel_wings_elixir', qty: 10 },
      { code: 'master_quill_ink', qty: 10 },
      { code: 'crimson_fire_bomb', qty: 10 },
      { code: 'blood_rage_flask', qty: 10 },
      { code: 'piercing_arrow', qty: 10 },
      { code: 'frost_freeze_vial', qty: 10 },
    ],
    activeBagItems: [],
    plots: Array.from({ length: 16 }, (_, i) => (
      i < CROPS.length
        ? { plotIndex: i, cropKey: CROPS[i].key, state: 'Harvestable', isWatered: true, matureAtMs: now - 1000, remainingSeconds: 0 }
        : { plotIndex: i, cropKey: null, state: 'Empty', isWatered: false, matureAtMs: null, remainingSeconds: 0 }
    )),
    hotbarSlots: [
      { id: 'tool:hoe', qty: 1 },
      { id: 'tool:water', qty: 1 },
      { id: 'seed:carrot', qty: 64 },
      { id: 'seed:tomato', qty: 64 },
      { id: 'seed:potato', qty: 64 },
      { id: 'seed:watermelon', qty: 64 },
      { id: 'seed:pumpkin', qty: 64 },
      { id: 'crop:pumpkin', qty: 64 },
    ],
    chestItems: [
      { id: 'tool:hammer', qty: 1 },
      ...HOUSE_DECOR_ITEMS.map(d => ({ id: `decor:${d.key}`, qty: 4 })),
      ...CROPS.map(c => ({ id: `seed:${c.key}`, qty: 64 })),
      ...CROPS.map(c => ({ id: `crop:${c.key}`, qty: 64 })),
      ...COMBAT_ITEMS.map(it => ({ id: `item:${it.code}`, qty: 20 })),
    ],
    houseDecor: [],
    unlockedPets: PETS.map(x => x.id),
    activePet: 'cat_orange',
    collectibles: { shard_blue: 1, seashell: 1, key_brass: 1, boba_matcha: 1 },
    gachaPity: 0,
    houseCollectibles: [],
    cropInventories: [],
    backpackItems: [],
    seenMonsters: Object.keys(MONSTER_DEFS),
    seenEffects: EFFECT_GUIDE.map(e => e.key),
    vocabProgress,
  };
  syncTotalsFromStorage(profile);
  return profile;
}

function hydrateLocalSnapshot(p) {
  syncTotalsFromStorage(p);
  const now = Date.now();
  const plots = p.plots.map(pl => {
    let state = pl.state;
    let rem = 0;
    if (state === 'Growing' && pl.isWatered && pl.matureAtMs) {
      rem = Math.max(0, Math.ceil((pl.matureAtMs - now) / 1000));
      if (rem <= 0) state = 'Harvestable';
    }
    return { ...pl, state, remainingSeconds: rem };
  });
  const mastered = Object.values(p.vocabProgress || {}).filter(v => v === 'Mastered').length;
  const needReviewVocabIds = Object.entries(p.vocabProgress || {})
    .filter(([, v]) => v === 'NeedReview')
    .map(([k]) => Number(k));
  const usedHotbarSlots = p.hotbarSlots.filter(Boolean).length;
  return {
    ...p,
    hotbarSlots: p.hotbarSlots.map(s => (s ? { ...s } : null)),
    chestItems: p.chestItems.map(c => ({ ...c })),
    loadoutCrops: [...p.loadoutCrops],
    combatBagSlots: p.combatBagSlots.map(s => (s ? { ...s } : null)),
    seenMonsters: [...(p.seenMonsters || [])],
    seenEffects: [...(p.seenEffects || [])],
    houseDecor: (p.houseDecor || []).map(d => ({ ...d })),
    decorInventory: { ...(p.decorInventory || {}) },
    unlockedPets: [...(p.unlockedPets || ['cat_orange'])],
    activePet: p.activePet === null ? null : (p.activePet || 'cat_orange'),
    petBuffed: Boolean(p.petBuffed),
    collectibles: { ...(p.collectibles || {}) },
    gachaPity: p.gachaPity || 0,
    houseCollectibles: (p.houseCollectibles || []).map(d => ({ ...d })),
    npcRelations: Object.fromEntries(
      Object.entries(p.npcRelations || {}).map(([k, v]) => [k, { talkCount: Number(v?.talkCount || 0), tradeCount: Number(v?.tradeCount || 0) }])
    ),
    mapZone: p.mapZone || 'house',
    worldEnv: p.worldEnv || null,
    hasChosenDisplayName: Boolean(p.hasChosenDisplayName),
    _starterDecorSeeded: Boolean(p._starterDecorSeeded),
    usedHotbarSlots,
    plots,
    vocabProgress: { ...(p.vocabProgress || {}) },
    masteredVocabCount: mastered,
    totalVocabCount: vocab100.length,
    needReviewVocabIds,
  };
}

function currentLocalUser() {
  const uname = localStorage.getItem('wf_local_user');
  const db = readLocalDb();
  return uname && db[uname] ? { db, uname, acc: db[uname] } : null;
}

/** Đồng bộ snapshot từ Backend API vào Local Mirror (không kích hoạt vòng lặp ghi ngược lên Server) */
function syncRemoteUserToLocal(snapshot, password = '') {
  if (!snapshot?.username) return;
  const key = snapshot.username.trim().toLowerCase();
  if (!key) return;
  const db = readLocalDb();
  const prevPass = db[key]?.password || password || 'synced';
  suppressCloudSave = true;
  try {
    db[key] = { password: prevPass, profile: { ...snapshot } };
    writeLocalDb(db);
    localStorage.setItem('wf_local_user', key);
  } finally {
    suppressCloudSave = false;
  }
}

export const wordFarmApi = {
  async sendOtp(email, purpose = 'REGISTER') {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      throw new Error('Địa chỉ Email không hợp lệ (VD: tenban@gmail.com).');
    }
    try {
      const { data } = await apiClient.post('/api/auth/send-otp', { email: cleanEmail, purpose });
      isServerOnline = true;
      return data;
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Không thể gửi mã OTP.');
      // Local fallback khi offline
      const devOtp = String(Math.floor(100000 + Math.random() * 900000));
      try {
        sessionStorage.setItem(`wf_local_otp_${purpose}_${cleanEmail}`, JSON.stringify({ code: devOtp, exp: Date.now() + 300000 }));
      } catch {}
      return { sent: true, email: cleanEmail, purpose, expiresInSeconds: 300, deliveryMode: 'dev_preview', devOtp };
    }
  },

  async register(username, password, confirmPassword, email = '', otpCode = '', displayName = '') {
    const cleanDisplay = (displayName || '').trim().replace(/\s+/g, ' ');
    try {
      const { data } = await apiClient.post('/api/auth/register', {
        username,
        password,
        confirmPassword,
        email,
        otpCode,
        displayName: cleanDisplay || null,
      });
      isServerOnline = true;
      localStorage.setItem('wf_access_token', data.accessToken);
      localStorage.setItem('wf_refresh_token', data.refreshToken);
      const merged = mergeServerCloudSnapshot(data.snapshot);
      if (cleanDisplay.length >= 2) {
        merged.displayName = cleanDisplay;
        merged.hasChosenDisplayName = true;
      }
      const snap = hydrateLocalSnapshot(merged);
      syncRemoteUserToLocal(snap, password);
      await pushCloudStateNow(snap);
      return snap;
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Đăng ký thất bại.');
      isServerOnline = false;
      const clean = (username || '').trim();
      const cleanEmail = (email || '').trim().toLowerCase();
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) throw new Error('Username phải dài 3–20 ký tự (chữ, số, _).');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) throw new Error('Vui lòng nhập Email hợp lệ.');
      const savedOtp = JSON.parse(sessionStorage.getItem(`wf_local_otp_REGISTER_${cleanEmail}`) || 'null');
      if (!savedOtp || savedOtp.exp < Date.now() || savedOtp.code !== String(otpCode || '').trim()) {
        throw new Error('Mã OTP không đúng hoặc đã hết hạn.');
      }
      if (!password || password.length < 8) throw new Error('Mật khẩu bắt buộc tối thiểu 8 ký tự.');
      if (password !== confirmPassword) throw new Error('Xác nhận mật khẩu không khớp.');
      const db = readLocalDb();
      const key = clean.toLowerCase();
      if (db[key]) throw new Error(`Tên tài khoản '${clean}' đã tồn tại!`);
      const prof = makeDefaultLocalProfile(clean);
      prof.email = cleanEmail;
      if (cleanDisplay.length >= 2) {
        prof.displayName = cleanDisplay;
        prof.hasChosenDisplayName = true;
      }
      db[key] = { password, email: cleanEmail, profile: prof };
      writeLocalDb(db);
      localStorage.setItem('wf_local_user', key);
      return hydrateLocalSnapshot(db[key].profile);
    }
  },

  async setDisplayName(displayName) {
    const clean = (displayName || '').trim().replace(/\s+/g, ' ');
    if (clean.length < 2 || clean.length > 24) {
      throw new Error('Tên in-game phải dài từ 2 đến 24 ký tự!');
    }
    if (isServerOnline && localStorage.getItem('wf_access_token')) {
      try {
        await apiClient.put('/api/player/display-name', { displayName: clean });
      } catch (err) {
        if (err.response) throw new Error(err.response.data?.detail || 'Không thể cập nhật tên in-game!');
      }
    }
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    p.displayName = clean;
    p.hasChosenDisplayName = true;
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      await pushCloudStateNow(snap).catch(() => {});
    }
    return snap;
  },

  async adminResetAllPlayersData(confirmText, includeAdmins = true) {
    const { data } = await apiClient.post('/api/admin/players/reset-all-data', {
      confirmText,
      includeAdmins,
    });
    return data;
  },

  /** Nhận Vàng & EXP thu được từ Phó Bản Hang Cổ Phía Bắc (Action-RPG 2D) */
  claimAncientCaveReward({ gold = 0, exp = 0, cleared = false, gameDay = 1 } = {}) {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const addGold = Math.max(0, Math.round(Number(gold) || 0));
    const addExp = Math.max(0, Math.round(Number(exp) || 0));
    if (addGold > 0) p.gold = (p.gold || 0) + addGold;
    if (addExp > 0) {
      p.exp = (p.exp || 0) + addExp;
      while (p.exp >= 100) {
        p.exp -= 100;
        p.level = (p.level || 1) + 1;
      }
    }
    if (cleared) {
      p.worldDay = Math.max(1, Math.floor(Number(gameDay) || p.worldDay || 1));
      p.questState = addQuestMetric(p.questState, p.worldDay, 'battle_wins', 1);
    }
    if (addGold > 0) {
      p.worldDay = Math.max(1, Math.floor(Number(gameDay) || p.worldDay || 1));
      p.questState = addQuestMetric(p.questState, p.worldDay, 'gold_earned', addGold);
    }
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return snap;
  },

  /** Tiêu hao 1 vật phẩm hỗ trợ thật khi sử dụng trong Hang Cổ Phía Bắc */
  consumeAncientCaveSupportItem(itemCode) {
    const loc = currentLocalUser();
    if (!loc || !itemCode) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    let consumed = consumeFromFreeStorage(p, `item:${itemCode}`, 1, true);
    if (!consumed && Array.isArray(p.combatBagSlots)) {
      for (let i = 0; i < p.combatBagSlots.length; i++) {
        const s = p.combatBagSlots[i];
        if (s && s.code === itemCode && (s.qty || 1) > 0) {
          if ((s.qty || 1) <= 1) p.combatBagSlots[i] = null;
          else s.qty -= 1;
          consumed = true;
          break;
        }
      }
    }
    if (!consumed) return null;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return snap;
  },

  async resetPassword(email, otpCode, newPassword, confirmPassword) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) throw new Error('Địa chỉ Email không hợp lệ.');
    if (!newPassword || newPassword.length < 8) throw new Error('Mật khẩu mới bắt buộc tối thiểu 8 ký tự.');
    if (newPassword !== confirmPassword) throw new Error('Xác nhận mật khẩu mới không trùng khớp.');
    try {
      const { data } = await apiClient.post('/api/auth/reset-password', {
        email: cleanEmail,
        otpCode: (otpCode || '').trim(),
        newPassword,
        confirmPassword,
      });
      isServerOnline = true;
      return data;
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Đặt lại mật khẩu thất bại.');
      const savedOtp = JSON.parse(sessionStorage.getItem(`wf_local_otp_RESET_PASSWORD_${cleanEmail}`) || 'null');
      if (!savedOtp || savedOtp.exp < Date.now() || savedOtp.code !== String(otpCode || '').trim()) {
        throw new Error('Mã OTP không đúng hoặc đã hết hạn.');
      }
      const db = readLocalDb();
      const entry = Object.entries(db).find(([, acc]) => (acc.email || acc.profile?.email || '').toLowerCase() === cleanEmail);
      if (!entry) throw new Error(`Không tìm thấy tài khoản nào gắn với Email '${cleanEmail}'.`);
      entry[1].password = newPassword;
      writeLocalDb(db);
      return { reset: true, username: entry[1].profile?.username || entry[0] };
    }
  },

  async login(username, password) {
    try {
      const { data } = await apiClient.post('/api/auth/login', { username, password });
      isServerOnline = true;
      localStorage.setItem('wf_access_token', data.accessToken);
      localStorage.setItem('wf_refresh_token', data.refreshToken);
      const merged = mergeServerCloudSnapshot(data.snapshot);
      const snap = hydrateLocalSnapshot(merged);
      syncRemoteUserToLocal(snap, password);
      return snap;
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Sai tài khoản hoặc mật khẩu.');
      isServerOnline = false;
      const db = readLocalDb();
      const key = (username || '').trim().toLowerCase();
      if (!db[key] || db[key].password !== password) throw new Error('Tài khoản hoặc mật khẩu không chính xác.');
      localStorage.setItem('wf_local_user', key);
      return hydrateLocalSnapshot(db[key].profile);
    }
  },

  async flushCloudSave(finalPos = null) {
    if (cloudSaveTimer) { clearTimeout(cloudSaveTimer); cloudSaveTimer = null; }
    const loc = currentLocalUser();
    const latest = loc?.acc?.profile;
    if (latest && finalPos) {
      if (Number.isFinite(finalPos.x)) latest.posX = finalPos.x;
      if (Number.isFinite(finalPos.y)) latest.posY = finalPos.y;
      if (finalPos.facing) latest.facing = finalPos.facing;
      if (finalPos.mapZone) latest.mapZone = finalPos.mapZone;
      try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(loc.db)); } catch {}
    }
    if (isServerOnline && latest) await pushCloudStateNow(latest);
  },

  async sendHeartbeat() {
    if (!isServerOnline || !localStorage.getItem('wf_access_token')) return true;
    await apiClient.post('/api/auth/heartbeat');
    return true;
  },

  cancelCloudTimers() {
    if (cloudSaveTimer) { clearTimeout(cloudSaveTimer); cloudSaveTimer = null; }
  },

  async logout(skipRemote = false, finalPos = null) {
    if (cloudSaveTimer) { clearTimeout(cloudSaveTimer); cloudSaveTimer = null; }
    const loc = currentLocalUser();
    const latest = loc?.acc?.profile;
    if (latest && finalPos) {
      if (Number.isFinite(finalPos.x)) latest.posX = finalPos.x;
      if (Number.isFinite(finalPos.y)) latest.posY = finalPos.y;
      if (finalPos.facing) latest.facing = finalPos.facing;
      if (finalPos.mapZone) latest.mapZone = finalPos.mapZone;
      try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(loc.db)); } catch {}
    }
    const token = localStorage.getItem('wf_access_token');
    if (!skipRemote && isServerOnline && token) {
      try {
        if (latest) {
          await apiClient.put('/api/player/position', {
            posX: latest.posX ?? 12.0,
            posY: latest.posY ?? 8.0,
            facing: latest.facing || 'south',
          }).catch(() => {});
          await pushCloudStateNow(latest);
        }
        await apiClient.post('/api/auth/logout');
      } catch {}
    }
    localStorage.removeItem('wf_access_token');
    localStorage.removeItem('wf_refresh_token');
    localStorage.removeItem('wf_local_user');
  },

  async restoreSession() {
    const token = localStorage.getItem('wf_access_token');
    if (token) {
      try {
        const { data } = await apiClient.get('/api/player/snapshot');
        isServerOnline = true;
        const merged = mergeServerCloudSnapshot(data);
        const snap = hydrateLocalSnapshot(merged);
        syncRemoteUserToLocal(snap);
        return snap;
      } catch (err) {
        // Nếu bị đá phiên bởi thiết bị khác -> không fallback vào bản local cũ!
        if (err?.response?.status === 401) {
          localStorage.removeItem('wf_access_token');
          localStorage.removeItem('wf_refresh_token');
          localStorage.removeItem('wf_local_user');
          return null;
        }
      }
    }
    const loc = currentLocalUser();
    if (loc) { isServerOnline = false; return hydrateLocalSnapshot(loc.acc.profile); }
    return null;
  },

  async savePosition(posX, posY, facing, mapZone = null) {
    const loc = currentLocalUser();
    if (loc) {
      loc.acc.profile.posX = posX;
      loc.acc.profile.posY = posY;
      loc.acc.profile.facing = facing || 'south';
      if (mapZone) loc.acc.profile.mapZone = mapZone;
      try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(loc.db)); } catch {}
    }
    if (isServerOnline) {
      apiClient.put('/api/player/position', { posX, posY, facing: facing || 'south' }).catch(() => {});
      if (loc) scheduleCloudSave(loc.db);
    }
  },

  async interactPlot(plotIndex, action, cropKey = null, answerWord = null, vocabId = null, heldItemId = null) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    while (p.plots.length <= plotIndex) {
      p.plots.push({ plotIndex: p.plots.length, state: 'Empty', cropKey: null, isWatered: false, matureAtMs: null });
    }
    const pl = p.plots[plotIndex];
    const now = Date.now();
    if (pl.state === 'Growing' && pl.isWatered && pl.matureAtMs && now >= pl.matureAtMs) pl.state = 'Harvestable';

    // Chặn nhẹ các thao tác lặp sai trạng thái và gợi ý bước tiếp theo rõ ràng cho người mới
    if (action === 'till' && pl.state !== 'Empty') {
      const hint = pl.state === 'Tilled'
        ? 'Ô đất đã xới sẵn! Chọn Hạt Giống ở ô [3–6] (hoặc mở Túi Đồ [E]) để gieo hạt nhé.'
        : (pl.state === 'Growing' && !pl.isWatered
          ? 'Ô đất đã gieo hạt! Chọn Bình Tưới [2] để tưới nước cho cây lớn nhé.'
          : '');
      return { snapshot: hydrateLocalSnapshot(p), learnedWord: null, skipped: true, message: hint };
    }
    if (action === 'water' && ((pl.state !== 'Tilled' && pl.state !== 'Growing') || pl.isWatered)) {
      const hint = pl.state === 'Empty'
        ? 'Hãy cuốc đất [1] hoặc cầm Hạt Giống [3–6] trồng trước rồi mới tưới nước nhé!'
        : (pl.isWatered ? 'Ô đất này đã được tưới ẩm rồi!' : '');
      return { snapshot: hydrateLocalSnapshot(p), learnedWord: null, skipped: true, message: hint };
    }
    if (action === 'harvest' && pl.state !== 'Harvestable') {
      return { snapshot: hydrateLocalSnapshot(p), learnedWord: null, skipped: true, message: '' };
    }

    let learningWord = null;
    let pestSolved = null;
    let message = '';

    if (action === 'till') {
      pl.state = 'Tilled';
      message = 'Đã cuốc đất trồng [1]! Giờ hãy chọn bịch hạt giống ở ô [3–8] để gieo vào nhé.';
    } else if (action === 'plant') {
      if (pl.state === 'Empty') {
        // Tự động xới đất nếu người chơi đang có Cuốc -> giúp người mới cầm Hạt giống là trồng được ngay!
        const hasHoe = p.hotbarSlots.some(s => s?.id === 'tool:hoe') || p.chestItems.some(c => c?.id === 'tool:hoe');
        if (!hasHoe) throw new Error('Phải dùng Cuốc [1] tạo đất trồng trước rồi mới gieo hạt được!');
        pl.state = 'Tilled';
      }
      if (pl.state !== 'Tilled') throw new Error('Ô đất này đang có cây!');
      const spec = CROPS.find(c => c.key === cropKey);
      if (!spec) throw new Error('Vật phẩm này không thể đem trồng!');
      // Trừ ĐÚNG vật phẩm đang cầm (ưu tiên thanh Hotbar trước, sau đó mới tới Túi đồ!)
      const candidates = [];
      if (heldItemId && (heldItemId === `seed:${spec.key}` || (!spec.requiresSeed && heldItemId === `crop:${spec.key}`))) {
        candidates.push(heldItemId);
      }
      if (!candidates.includes(`seed:${spec.key}`)) candidates.push(`seed:${spec.key}`);
      if (!spec.requiresSeed && !candidates.includes(`crop:${spec.key}`)) candidates.push(`crop:${spec.key}`);

      let consumed = false;
      for (const cid of candidates) {
        if (consumeFromFreeStorage(p, cid, 1, false)) {
          consumed = true;
          break;
        }
      }
      if (!consumed) throw new Error(`Không có Bịch Hạt ${spec.nameVi} trong Túi Đồ!`);
      const wasWatered = Boolean(pl.isWatered);
      pl.cropKey = cropKey;
      pl.state = 'Growing';
      pl.isWatered = wasWatered;
      const growMult = LIVE_GAME_CONFIG.rates?.growSpeedMult || 1.0;
      const effGrowSec = Math.max(3, Math.round((spec ? spec.growSec : 15) / growMult));
      pl.matureAtMs = wasWatered ? now + effGrowSec * 1000 : null;
      const rw = vocab100[Math.floor(Math.random() * vocab100.length)];
      learningWord = { ...rw, mastery: p.vocabProgress?.[rw.id] || 'Unseen' };
      message = wasWatered
        ? `Đã gieo Hạt ${spec.nameVi} lên đất ẩm! Cây bắt đầu mọc ngay (${effGrowSec}s)!`
        : `Đã gieo Hạt ${spec.nameVi}! Dùng Bình Tưới [2] để bắt đầu chạy thời gian mọc cây!`;
    } else if (action === 'water') {
      if (pl.state !== 'Tilled' && pl.state !== 'Growing') throw new Error('Chỉ tưới được cho ô đất đã xới hoặc đã gieo hạt!');
      if (pl.isWatered) throw new Error('Ô này đã được tưới nước rồi!');
      if ((p.waterCharges ?? MAX_WATER_CHARGES) <= 0) {
        throw new Error('Bình tưới đã hết nước (0/8)! Hãy ra Ao Nước hoặc Sông bấm [F]/Click để múc đầy nhé!');
      }
      p.waterCharges = Math.max(0, (p.waterCharges ?? MAX_WATER_CHARGES) - 1);
      pl.isWatered = true;
      if (pl.state === 'Tilled') {
        message = `Đã tưới ẩm ô đất (còn ${p.waterCharges}/${MAX_WATER_CHARGES} lượt)! Giờ gieo hạt vào cây sẽ mọc ngay!`;
      } else {
        const spec = CROPS.find(c => c.key === pl.cropKey);
        const growMult = LIVE_GAME_CONFIG.rates?.growSpeedMult || 1.0;
        const effGrowSec = Math.max(3, Math.round((spec ? spec.growSec : 15) / growMult));
        pl.matureAtMs = now + effGrowSec * 1000;
        message = `Đã tưới nước (còn ${p.waterCharges}/${MAX_WATER_CHARGES} lượt)! ${spec?.nameVi || 'Cây'} bắt đầu mọc (${effGrowSec}s)!`;
      }
    } else if (action === 'clear') {
      if (pl.state === 'Empty') throw new Error('Ô đất này đang trống rồi!');
      pl.cropKey = null;
      pl.state = 'Empty';
      pl.isWatered = false;
      pl.matureAtMs = null;
      pl.pestPausedAtMs = null;
      message = 'Đã dùng Xẻng nhổ bỏ cây và dọn sạch ô đất!';
    } else if (action === 'cure_pest') {
      const target = vocab100.find(w => w.id === vocabId);
      const ok = target && target.word.toUpperCase() === (answerWord || '').trim().toUpperCase();
      pestSolved = Boolean(ok);
      if (ok) {
        if (pl.pestPausedAtMs && pl.matureAtMs) pl.matureAtMs += Math.max(0, now - pl.pestPausedAtMs);
        pl.pestPausedAtMs = null;
        pl.state = 'Growing';
        p.vocabProgress[target.id] = 'Mastered';
        learningWord = { ...target, mastery: 'Mastered' };
        message = `Chính xác! ${target.word} (${target.meaningVi}) — Đã bắt sạch sâu!`;
      } else {
        if (target) p.vocabProgress[target.id] = 'NeedReview';
        message = 'Chưa chính xác! Hãy thử lại nhé.';
      }
    } else if (action === 'harvest') {
      if (pl.state !== 'Harvestable') throw new Error('Cây chưa chín, hãy chờ thêm nhé!');
      const spec = CROPS.find(c => c.key === pl.cropKey);
      const cropItemId = `crop:${pl.cropKey}`;
      const addedHotbar = addToHotbar(p, cropItemId, 2);
      if (addedHotbar < 2) addToChest(p, cropItemId, 2 - addedHotbar);
      p.exp += 10;
      if (p.exp >= 100) { p.exp -= 100; p.level += 1; }
      pl.cropKey = null; pl.state = 'Empty'; pl.isWatered = false; pl.matureAtMs = null;
      const rw = vocab100[Math.floor(Math.random() * vocab100.length)];
      learningWord = { ...rw, mastery: p.vocabProgress?.[rw.id] || 'Unseen' };
      message = addedHotbar === 2
        ? `Thu hoạch +2 ${spec?.nameVi} vào thanh đồ 8 ô!`
        : `Túi 8 ô đã đầy — Đã cất phần dư ${spec?.nameVi} vào Rương gỗ cạnh Nhà Chính!`;
    }

    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return { plot: snap.plots[plotIndex], snapshot: snap, learningWord, pestSolved, message };
  },

  /** Áp dụng hiệu ứng mã Cheat đã được Server xác thực (HESOYAM, FARMGROW, FULLBAG) */
  applyVerifiedCheatEffect(effectType, rewardGold = 0) {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (rewardGold > 0) {
      p.gold = (p.gold || 0) + Number(rewardGold);
    }
    if (effectType === 'farm_grow') {
      const now = Date.now();
      for (const pl of p.plots) {
        if (pl.state === 'Growing' && pl.isWatered && pl.matureAtMs && pl.matureAtMs > now) {
          const rem = pl.matureAtMs - now;
          pl.matureAtMs = now + Math.max(1000, Math.floor(rem * 0.5));
        }
      }
    } else if (effectType === 'starter_bag') {
      const addSeed = (id, qty) => {
        const added = addToHotbar(p, id, qty);
        if (added < qty) addToChest(p, id, qty - added);
      };
      addSeed('seed:carrot', 10);
      addSeed('seed:tomato', 10);
    }
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) pushCloudStateNow(snap).catch(() => {});
    return snap;
  },

  /** Múc đầy nước vào Bình Tưới (8/8 lượt) tại Đài Nước hoặc Ao Nước */
  async refillWater() {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    p.waterCharges = MAX_WATER_CHARGES;
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Trời mưa/giông bão tự động tưới ướt toàn bộ ô đất đã xới hoặc đang trồng */
  waterAllPlotsByRain() {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    const now = Date.now();
    let changed = false;
    for (const pl of (p.plots || [])) {
      if ((pl.state === 'Tilled' || pl.state === 'Growing') && !pl.isWatered) {
        pl.isWatered = true;
        if (pl.state === 'Growing' && !pl.matureAtMs) {
          const spec = CROPS.find(c => c.key === pl.cropKey);
          pl.matureAtMs = now + (spec ? spec.growSec : 15) * 1000;
        }
        changed = true;
      }
    }
    if (!changed) return null;
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  // SHOP: Mua xong vào thẳng Thanh 8 Ô, đầy 8 ô (64/ô) thì chặn mua!
  async buySeed(itemKey, quantity = 1) {
    const loc = currentLocalUser();
    const spec = CROPS.find(c => c.key === itemKey);
    const targetItemId = `seed:${spec.key}`;
    if (isServerOnline) {
      if (loc) {
        ensureStorageLayout(loc.acc.profile);
        if (!canAddToHotbar(loc.acc.profile, targetItemId, quantity)) {
          throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
        }
      }
      const serverSnap = (await apiClient.post('/api/shop/buy-seed', { itemKey, quantity })).data;
      if (loc) {
        loc.acc.profile.gold = serverSnap.gold;
        addToHotbar(loc.acc.profile, targetItemId, quantity);
        syncTotalsFromStorage(loc.acc.profile);
        writeLocalDb(loc.db);
        return hydrateLocalSnapshot(loc.acc.profile);
      }
      return hydrateLocalSnapshot(serverSnap);
    }
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (!canAddToHotbar(p, targetItemId, quantity)) {
      throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
    }
    const cost = spec.seedPrice * quantity;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G.`);
    p.gold -= cost;
    addToHotbar(p, targetItemId, quantity);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async buyCombatItem(itemKey, quantity = 1) {
    const loc = currentLocalUser();
    const spec = COMBAT_ITEMS.find(i => i.code === itemKey);
    const targetItemId = `item:${spec.code}`;
    if (isServerOnline) {
      if (loc) {
        ensureStorageLayout(loc.acc.profile);
        if (!canAddToHotbar(loc.acc.profile, targetItemId, quantity)) {
          throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
        }
      }
      const serverSnap = (await apiClient.post('/api/shop/buy-item', { itemKey, quantity })).data;
      if (loc) {
        loc.acc.profile.gold = serverSnap.gold;
        addToHotbar(loc.acc.profile, targetItemId, quantity);
        syncTotalsFromStorage(loc.acc.profile);
        writeLocalDb(loc.db);
        return hydrateLocalSnapshot(loc.acc.profile);
      }
      return hydrateLocalSnapshot(serverSnap);
    }
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (!canAddToHotbar(p, targetItemId, quantity)) {
      throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
    }
    const cost = spec.price * quantity;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G.`);
    p.gold -= cost;
    addToHotbar(p, targetItemId, quantity);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async buyDecor(decorKey, quantity = 1) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const spec = HOUSE_DECOR_MAP[decorKey];
    if (!spec) throw new Error('Món nội thất không tồn tại!');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const cost = spec.price * quantity;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G.`);
    const itemId = `decor:${spec.key}`;
    if (!canAddToInventory(p, itemId, quantity)) {
      throw new Error('Túi đồ đã đầy (8 ô trên tay + 16 ô trong túi)! Hãy bán bớt hoặc đặt bớt nội thất trước.');
    }
    p.gold -= cost;
    const addedHotbar = addToHotbar(p, itemId, quantity);
    if (addedHotbar < quantity) addToChest(p, itemId, quantity - addedHotbar);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), toChest: addedHotbar < quantity };
  },

  /** Đặt 1 món nội thất vào bên trong Nhà Chính (trừ thật từ Hotbar và lưu bền vững kèm hướng xoay rot) */
  placeHouseDecor(decorKey, col, row, preferredSlotIdx = null, rot = 0) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const spec = HOUSE_DECOR_MAP[decorKey];
    if (!spec) throw new Error('Món nội thất không hợp lệ!');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const itemId = `decor:${decorKey}`;

    let idx = -1;
    if (preferredSlotIdx !== null && p.hotbarSlots[preferredSlotIdx]?.id === itemId && p.hotbarSlots[preferredSlotIdx].qty > 0) {
      idx = preferredSlotIdx;
    } else {
      idx = p.hotbarSlots.findIndex(s => s && s.id === itemId && s.qty > 0);
    }
    if (idx < 0) throw new Error(`Bạn không cầm ${spec.nameVi} trên thanh đồ 8 ô!`);

    p.hotbarSlots[idx].qty -= 1;
    if (p.hotbarSlots[idx].qty <= 0) p.hotbarSlots[idx] = null;

    const uid = `dec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    p.houseDecor.push({ uid, decorKey, col, row, rot: Number(rot) || 0 });
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), uid, spec };
  },

  /** Dùng Búa gỡ 1 món nội thất đã đặt trong Nhà Chính -> trả lại vào Túi 8 Ô (hoặc Rương nếu túi đầy) */
  removeHouseDecor(uid) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const dIdx = p.houseDecor.findIndex(d => d.uid === uid);
    if (dIdx < 0) throw new Error('Không tìm thấy món nội thất này!');
    const [removed] = p.houseDecor.splice(dIdx, 1);
    const spec = HOUSE_DECOR_MAP[removed.decorKey];
    const itemId = `decor:${removed.decorKey}`;
    const addedHotbar = addToHotbar(p, itemId, 1);
    if (addedHotbar < 1) addToChest(p, itemId, 1);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), spec, toChest: addedHotbar < 1 };
  },

  /** Nhận nuôi 1 thú cưng mới từ Cửa Hàng & tự động dẫn đi theo */
  async buyPet(petId) {
    const spec = PET_MAP[petId];
    if (!spec) throw new Error('Không tìm thấy thú cưng này!');
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (p.unlockedPets.includes(petId)) {
      p.activePet = petId;
      writeLocalDb(loc.db);
      return hydrateLocalSnapshot(p);
    }
    if ((p.gold || 0) < spec.price) throw new Error(`Cần ${spec.price}G để nhận nuôi ${spec.nameVi}!`);
    p.gold -= spec.price;
    p.unlockedPets.push(petId);
    p.activePet = petId;
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Chọn thú cưng đi theo chủ (hoặc null để cho thú cưng nghỉ ngơi) */
  async equipPet(petId) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (petId === null) {
      p.activePet = null;
    } else {
      if (!PET_MAP[petId]) throw new Error('Thú cưng không hợp lệ!');
      if (!p.unlockedPets.includes(petId)) throw new Error('Bạn chưa nhận nuôi thú cưng này!');
      p.activePet = petId;
    }
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** #6b Cho Thú Cưng ăn 1 quả nông sản tự do trong kho -> bật trạng thái HƯNG PHẤN (-1L hồi chiêu cả trận tới!) */
  async feedActivePet(cropKey = null) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (!p.activePet || !PET_MAP[p.activePet]) throw new Error('Hãy chọn 1 Thú Cưng đồng hành trước khi cho ăn!');
    if (p.petBuffed) throw new Error(`${PET_MAP[p.activePet].nameVi} đã no căng & đang HƯNG PHẤN cho trận tới rồi!`);
    syncTotalsFromStorage(p);
    let chosen = cropKey;
    if (!chosen) {
      // Tự ưu tiên quả rẻ nhất đang còn trong kho tự do (Rương / Túi 8 Ô)
      const avail = CROPS
        .map(spec => ({ spec, qty: p.cropInventories.find(c => c.cropKey === spec.key)?.produceQty || 0 }))
        .filter(x => x.qty > 0)
        .sort((a, b) => a.spec.sellPrice - b.spec.sellPrice);
      if (avail.length === 0) throw new Error('Trong kho tự do (Rương/Túi) không còn quả nông sản nào để cho thú cưng ăn!');
      chosen = avail[0].spec.key;
    }
    const ok = consumeFromFreeStorage(p, `crop:${chosen}`, 1, false);
    if (!ok) throw new Error('Không đủ quả nông sản trong kho tự do để cho thú cưng ăn!');
    p.petBuffed = true;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return {
      snapshot: hydrateLocalSnapshot(p),
      cropSpec: CROPS.find(c => c.key === chosen),
      petSpec: PET_MAP[p.activePet],
    };
  },

  /** Quay Gacha Cổ Vật tại Đền Cổ Ma Thuật (times = 1 giá 60G | times = 5 giá 270G, bảo hiểm Epic/Legendary mỗi 5 lượt!) */
  async pullMagicGacha(times = 1) {
    const count = times === 5 ? 5 : 1;
    const gCfg = LIVE_GAME_CONFIG.gacha;
    const cost = count === 5 ? (gCfg.costFive || 450) : (gCfg.costSingle || 200);
    const pityMax = gCfg.pityThreshold || 5;
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if ((p.gold || 0) < cost) throw new Error(`Cần ${cost}G để quay Gacha x${count}!`);
    p.gold -= cost;

    const pickByRarity = (minRarity = null) => {
      const rarities = minRarity === 'epic'
        ? ['epic', 'legendary']
        : (minRarity === 'rare' ? ['rare', 'epic', 'legendary'] : ['common', 'rare', 'epic', 'legendary']);
      const totalW = rarities.reduce((s, r) => s + COLLECTIBLE_RARITIES[r].weight, 0);
      let roll = Math.random() * totalW;
      let chosenR = rarities[0];
      for (const r of rarities) {
        roll -= COLLECTIBLE_RARITIES[r].weight;
        if (roll <= 0) { chosenR = r; break; }
      }
      const pool = COLLECTIBLES.filter(c => c.rarity === chosenR);
      // Ưu tiên nhẹ 65% ra món chưa sở hữu để trải nghiệm sưu tập hào hứng!
      const unowned = pool.filter(c => !(p.collectibles[c.id] > 0));
      const list = (unowned.length > 0 && Math.random() < 0.65) ? unowned : pool;
      return list[Math.floor(Math.random() * list.length)];
    };

    const results = [];
    let totalRefund = 0;
    for (let i = 0; i < count; i++) {
      p.gachaPity = (p.gachaPity || 0) + 1;
      const forceHigh = p.gachaPity >= pityMax;
      const forceRareLast = (count === 5 && i === 4 && !results.some(r => r.item.rarity !== 'common'));
      const item = pickByRarity(forceHigh ? 'epic' : (forceRareLast ? 'rare' : null));
      if (item.rarity === 'epic' || item.rarity === 'legendary') {
        p.gachaPity = 0;
      }
      const isNew = !(p.collectibles[item.id] > 0);
      p.collectibles[item.id] = (p.collectibles[item.id] || 0) + 1;
      // KHÔNG tự bán/hoàn Vàng — chuyển thẳng cổ vật vào Túi Đồ 8 Ô (nếu đầy thì cất vào Rương Gỗ)!
      const itemId = `col:${item.id}`;
      const addedHotbar = addToHotbar(p, itemId, 1);
      if (addedHotbar < 1) addToChest(p, itemId, 1);
      results.push({ item, isNew, refund: 0, toChest: addedHotbar < 1 });
    }

    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), results, cost, totalRefund: 0 };
  },

  /** Trao thưởng 1 cổ vật (từ thắng Hang Động hoặc Câu Cá Làng Cổ): KHÔNG tự bán, chuyển vào Túi Đồ (hoặc Rương)! */
  awardCollectible(preferredIds = null) {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const pool = (Array.isArray(preferredIds) && preferredIds.length > 0)
      ? COLLECTIBLES.filter(c => preferredIds.includes(c.id))
      : COLLECTIBLES;
    if (pool.length === 0) return null;
    const unowned = pool.filter(c => !(p.collectibles[c.id] > 0));
    const list = (unowned.length > 0 && Math.random() < 0.72) ? unowned : pool;
    const item = list[Math.floor(Math.random() * list.length)];
    const isNew = !(p.collectibles[item.id] > 0);
    p.collectibles[item.id] = (p.collectibles[item.id] || 0) + 1;
    const itemId = `col:${item.id}`;
    const addedHotbar = addToHotbar(p, itemId, 1);
    if (addedHotbar < 1) addToChest(p, itemId, 1);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), item, isNew, refund: 0, toChest: addedHotbar < 1 };
  },

  /** Đặt 1 cổ vật đã sưu tập lên Bệ Trưng Bày bên trong Nhà Chính */
  placeHouseCollectible(itemId, col, row) {
    const spec = COLLECTIBLE_MAP[itemId];
    if (!spec) throw new Error('Cổ vật không hợp lệ!');
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (!(p.collectibles[itemId] > 0)) throw new Error(`Bạn chưa sở hữu ${spec.nameVi}!`);
    // Mỗi loại cổ vật trưng bày tối đa bằng số lượng đang sở hữu (hoặc di chuyển nếu đã đặt hết)
    const alreadyPlaced = p.houseCollectibles.filter(x => x.itemId === itemId);
    if (alreadyPlaced.length >= p.collectibles[itemId]) {
      // Di chuyển bản đặt đầu tiên sang vị trí mới cực tiện!
      alreadyPlaced[0].col = col;
      alreadyPlaced[0].row = row;
    } else {
      const uid = `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      p.houseCollectibles.push({ uid, itemId, col, row });
    }
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), spec };
  },

  /** Gỡ 1 cổ vật đang trưng bày trong Nhà Chính (bằng Búa Gỡ Đồ hoặc nút gỡ nhanh) */
  removeHouseCollectible(uid) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const idx = p.houseCollectibles.findIndex(x => x.uid === uid);
    if (idx < 0) throw new Error('Không tìm thấy cổ vật trưng bày!');
    const [removed] = p.houseCollectibles.splice(idx, 1);
    const spec = COLLECTIBLE_MAP[removed.itemId];
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), spec };
  },

  /** Dev Tool: mở khóa đủ cả 20 cổ vật */
  devGiveAllCollectibles() {
    return this.devMutateProfile(p => {
      for (const c of COLLECTIBLES) {
        p.collectibles[c.id] = Math.max(1, p.collectibles[c.id] || 0);
      }
    });
  },

  /** Thu hồi toàn bộ nội thất trong nhà về Rương (dùng cho Dev Tool / dọn nhanh phòng) */
  clearAllHouseDecor() {
    return this.devMutateProfile(p => {
      for (const d of (p.houseDecor || [])) {
        addToChestRaw(p, `decor:${d.decorKey}`, 1);
      }
      p.houseDecor = [];
    });
  },

  /** Bơm đủ Búa + 5 cái mỗi món nội thất vào Rương (và gắn sẵn Búa vào Hotbar nếu chưa cầm) */
  devGiveAllDecor() {
    return this.devMutateProfile(p => {
      for (const d of HOUSE_DECOR_ITEMS) {
        addToChestRaw(p, `decor:${d.key}`, 5);
      }
      const hasHammerHotbar = p.hotbarSlots.some(s => s && s.id === 'tool:hammer');
      if (!hasHammerHotbar) {
        const cIdx = p.chestItems.findIndex(c => c && c.id === 'tool:hammer');
        if (cIdx >= 0) {
          p.chestItems.splice(cIdx, 1);
          const emptyIdx = p.hotbarSlots.findIndex(s => !s);
          if (emptyIdx >= 0) p.hotbarSlots[emptyIdx] = { id: 'tool:hammer', qty: 1 };
          else {
            addToChestRaw(p, p.hotbarSlots[7].id, p.hotbarSlots[7].qty);
            p.hotbarSlots[7] = { id: 'tool:hammer', qty: 1 };
          }
        }
      }
    });
  },

  async sellProduce(itemKey, quantity = 1) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const spec = CROPS.find(c => c.key === itemKey);
    if (!spec) throw new Error('Loại nông sản không hợp lệ!');
    const qty = Math.max(1, Number(quantity) || 1);
    const ok = consumeFromFreeStorage(p, `crop:${itemKey}`, qty, false);
    if (!ok) throw new Error('Không đủ nông sản trong Rương/Túi để bán!');
    p.gold = (p.gold || 0) + spec.sellPrice * qty;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return snap;
  },

  /** Bán Cổ Vật quay được từ Gacha tại Xe Thu Mua Trong Rừng (trừ cả trong Túi Đồ/Rương & Kho Cổ Vật) */
  async sellCollectible(colId, quantity = 1, unitPrice = 60) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const have = p.collectibles?.[colId] || 0;
    const qty = Math.max(1, Number(quantity) || 1);
    if (have < qty) throw new Error('Bạn không đủ cổ vật này để bán!');
    // Trừ luôn khỏi Túi 8 Ô / Rương Gỗ nếu đang giữ bản vật lý trong túi
    consumeFromFreeStorage(p, `col:${colId}`, qty, false);
    p.collectibles[colId] = have - qty;
    if (p.collectibles[colId] <= 0) delete p.collectibles[colId];
    p.gold = (p.gold || 0) + Math.max(1, Number(unitPrice) || 60) * qty;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return snap;
  },

  // =========================================================================
  // HỆ THỐNG GIAO DỊCH & ĐỘ THÂN THIẾT 8 NPC LÀNG CỔ (LƯU SERVER CLOUD SAVE!)
  // =========================================================================

  /** Ghi nhận 1 lần trò chuyện với NPC Làng Cổ -> tăng Tim ♥ & tự đồng bộ Server */
  recordNpcTalk(npcId) {
    const loc = currentLocalUser();
    if (!loc || !npcId) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const cur = p.npcRelations[npcId] || { talkCount: 0, tradeCount: 0 };
    cur.talkCount = (cur.talkCount || 0) + 1;
    p.npcRelations[npcId] = cur;
    writeLocalDb(loc.db);
    return { snapshot: hydrateLocalSnapshot(p), hearts: computeNpcHearts(cur), relation: cur };
  },

  /** Mua vật phẩm chuyên biệt từ 1 NPC Làng Cổ (áp dụng giảm giá theo Tim ♥, tuân thủ 4 kho) */
  async buyFromNpc(npcId, offerUid, quantity = 1) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    if (!NPC_TRADE_PROFILES[npcId]) throw new Error('Thương nhân không tồn tại!');
    const p = loc.acc.profile;
    ensureStorageLayout(p);

    const rel = p.npcRelations[npcId] || { talkCount: 0, tradeCount: 0 };
    const hearts = computeNpcHearts(rel);
    const catalog = getNpcBuyCatalog(npcId, hearts);
    const offer = catalog.find(o => o.uid === offerUid);
    if (!offer) throw new Error('NPC này không bán vật phẩm này!');

    const qty = (offer.kind === 'pet' || offer.kind === 'role')
      ? 1
      : Math.max(1, Math.min(64, Math.floor(Number(quantity) || 1)));
    const totalCost = offer.price * qty;

    if (offer.kind === 'pet') {
      if (p.unlockedPets.includes(offer.targetKey)) {
        p.activePet = offer.targetKey;
        writeLocalDb(loc.db);
        return { snapshot: hydrateLocalSnapshot(p), spentGold: 0, hearts, offer, alreadyOwned: true };
      }
      if ((p.gold || 0) < totalCost) throw new Error(`Không đủ Vàng! Cần ${totalCost}G.`);
      p.gold -= totalCost;
      p.unlockedPets.push(offer.targetKey);
      p.activePet = offer.targetKey;
    } else if (offer.kind === 'role') {
      if (p.unlockedRoles.includes(offer.targetKey)) {
        throw new Error(`${offer.name} đã được mở khóa rồi!`);
      }
      if ((p.gold || 0) < totalCost) throw new Error(`Không đủ Vàng! Cần ${totalCost}G.`);
      p.gold -= totalCost;
      p.unlockedRoles.push(offer.targetKey);
    } else if (offer.kind === 'decor') {
      if ((p.gold || 0) < totalCost) throw new Error(`Không đủ Vàng! Cần ${totalCost}G.`);
      const itemId = `decor:${offer.targetKey}`;
      if (!canAddToInventory(p, itemId, qty)) {
        throw new Error('Túi đồ đã đầy (8 ô trên tay + 16 ô trong túi)! Hãy bán bớt hoặc đặt bớt nội thất trước.');
      }
      p.gold -= totalCost;
      const addedHotbar = addToHotbar(p, itemId, qty);
      const toChest = addedHotbar < qty;
      if (toChest) addToChest(p, itemId, qty - addedHotbar);
      rel.tradeCount = (rel.tradeCount || 0) + 1;
      p.npcRelations[npcId] = rel;
      syncTotalsFromStorage(p);
      writeLocalDb(loc.db);
      return {
        snapshot: hydrateLocalSnapshot(p),
        spentGold: totalCost,
        hearts: computeNpcHearts(rel),
        offer,
        toChest,
      };
    } else {
      // 'seed' | 'crop' | 'item' -> kiểm tra sức chứa Hotbar 8 ô
      const itemId = offer.kind === 'seed'
        ? `seed:${offer.targetKey}`
        : (offer.kind === 'crop' ? `crop:${offer.targetKey}` : `item:${offer.targetKey}`);
      if ((p.gold || 0) < totalCost) throw new Error(`Không đủ Vàng! Cần ${totalCost}G.`);
      if (!canAddToHotbar(p, itemId, qty)) {
        throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy cất bớt đồ vào Rương gỗ trước khi mua thêm.');
      }
      p.gold -= totalCost;
      addToHotbar(p, itemId, qty);
    }

    rel.tradeCount = (rel.tradeCount || 0) + 1;
    p.npcRelations[npcId] = rel;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return {
      snapshot: hydrateLocalSnapshot(p),
      spentGold: totalCost,
      hearts: computeNpcHearts(rel),
      offer,
      toChest: false,
    };
  },

  /** Bán / Thu mua đồ cho 1 NPC Làng Cổ (hưởng thưởng chuyên môn + Nhu Cầu Nóng + Tim ♥!) */
  async sellToNpc(npcId, sellUid, quantity = 1, day = 1) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    if (!NPC_TRADE_PROFILES[npcId]) throw new Error('Thương nhân không tồn tại!');
    const p = loc.acc.profile;
    ensureStorageLayout(p);

    const rel = p.npcRelations[npcId] || { talkCount: 0, tradeCount: 0 };
    const hearts = computeNpcHearts(rel);
    const offers = getNpcBuybackOffers(npcId, p, hearts, day);
    const offer = offers.find(o => o.uid === sellUid);
    if (!offer || offer.qty <= 0) {
      throw new Error('Không tìm thấy vật phẩm phù hợp trong Túi/Rương để bán cho NPC này!');
    }

    const qty = Math.max(1, Math.min(offer.qty, Math.floor(Number(quantity) || 1)));

    if (offer.kind === 'collectible') {
      const owned = p.collectibles?.[offer.targetKey] || 0;
      if (owned - qty < 1) {
        throw new Error('Luôn giữ lại ít nhất 1 bản trong Bộ Sưu Tập để không mất Buff!');
      }
      consumeFromFreeStorage(p, `col:${offer.targetKey}`, qty, false);
      p.collectibles[offer.targetKey] = owned - qty;
    } else {
      const ok = consumeFromFreeStorage(p, offer.itemId, qty, false);
      if (!ok) throw new Error('Không đủ số lượng vật phẩm trong Túi 8 Ô / Rương gỗ!');
    }

    const earnedGold = offer.unitPrice * qty;
    p.gold = (p.gold || 0) + earnedGold;
    rel.tradeCount = (rel.tradeCount || 0) + 1;
    p.npcRelations[npcId] = rel;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    if (isServerOnline) {
      pushCloudStateNow(snap).catch(() => {});
    }
    return {
      snapshot: snap,
      earnedGold,
      soldQty: qty,
      hearts: computeNpcHearts(rel),
      offer,
    };
  },

  // =========================================================================
  // CHUYỂN ĐỒ VẬT LÝ GIỮA 4 KHO: RƯƠNG ↔ TÚI 8 Ô ↔ 3 Ô HP ↔ 6 Ô TÚI HANG!
  // (TRỪ THẬT Ở BÊN NGUỒN, KHÔNG BAO GIỜ SAO CHÉP!)
  // =========================================================================

  async moveHotbarToChest(slotIdx, qty = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (slotIdx < 0 || slotIdx > 7) throw new Error('Ô túi đồ không hợp lệ!');
    const slot = p.hotbarSlots[slotIdx];
    if (!slot || slot.qty <= 0) return hydrateLocalSnapshot(p);
    const amt = qty === null ? slot.qty : Math.max(1, Math.min(slot.qty, Math.floor(qty)));
    const MAX_BACKPACK_SLOTS = 16;
    let rem = amt;
    for (const row of p.chestItems) {
      if (row.id === slot.id && row.qty < MAX_STACK) {
        rem -= Math.min(rem, MAX_STACK - row.qty);
        if (rem <= 0) break;
      }
    }
    const neededSlots = rem > 0 ? Math.ceil(rem / MAX_STACK) : 0;
    if (p.chestItems.length + neededSlots > MAX_BACKPACK_SLOTS) {
      throw new Error(`Túi đồ đã đầy (${Math.min(p.chestItems.length, MAX_BACKPACK_SLOTS)}/${MAX_BACKPACK_SLOTS} ô)! Hãy bán bớt hoặc dùng bớt vật phẩm trước.`);
    }
    addToChest(p, slot.id, amt);
    slot.qty -= amt;
    if (slot.qty <= 0) p.hotbarSlots[slotIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async moveChestToHotbar(chestIdx, qty = null, targetSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const row = p.chestItems[chestIdx];
    if (!row || row.qty <= 0) return hydrateLocalSnapshot(p);
    const itemId = row.id;
    const reqAmt = qty === null ? row.qty : Math.max(1, Math.min(row.qty, Math.floor(qty)));
    let moved = 0;

    if (targetSlotIdx !== null && targetSlotIdx >= 0 && targetSlotIdx <= 7) {
      const target = p.hotbarSlots[targetSlotIdx];
      if (!target) {
        moved = Math.min(MAX_STACK, reqAmt);
        p.hotbarSlots[targetSlotIdx] = { id: itemId, qty: moved };
      } else if (target.id === itemId) {
        const room = MAX_STACK - target.qty;
        if (room <= 0) {
          moved = addToHotbar(p, itemId, reqAmt);
          if (moved <= 0) throw new Error('Ô này đã đầy 64 và các ô còn lại trên Thanh 8 Ô cũng đầy!');
        } else {
          const direct = Math.min(room, reqAmt);
          target.qty += direct;
          moved = direct;
          if (reqAmt > direct) moved += addToHotbar(p, itemId, reqAmt - direct);
        }
      } else {
        addToChest(p, target.id, target.qty);
        moved = Math.min(MAX_STACK, reqAmt);
        p.hotbarSlots[targetSlotIdx] = { id: itemId, qty: moved };
      }
    } else {
      moved = addToHotbar(p, itemId, reqAmt);
      if (moved <= 0) throw new Error('Thanh đồ 8 ô đã ĐẦY (64/ô)! Hãy cất bớt đồ vào rương trước.');
    }

    row.qty -= moved;
    p.chestItems = p.chestItems.filter(x => x.qty > 0);
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async quickTransferAllStacks(fromSource, itemId) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);

    if (fromSource === 'chest') {
      const totalInChest = p.chestItems.filter(x => x.id === itemId).reduce((s, x) => s + x.qty, 0);
      if (totalInChest <= 0) return { snapshot: hydrateLocalSnapshot(p), moved: 0 };
      const moved = addToHotbar(p, itemId, totalInChest);
      if (moved <= 0) throw new Error('Thanh đồ 8 ô đã ĐẦY (64/ô), không thể chuyển thêm!');
      let toRemove = moved;
      for (const row of p.chestItems) {
        if (row.id === itemId && toRemove > 0) {
          const take = Math.min(row.qty, toRemove);
          row.qty -= take; toRemove -= take;
        }
      }
      p.chestItems = p.chestItems.filter(x => x.qty > 0);
      syncTotalsFromStorage(p); writeLocalDb(loc.db);
      return { snapshot: hydrateLocalSnapshot(p), moved };
    } else {
      let moved = 0;
      for (let i = 0; i < 8; i++) {
        const s = p.hotbarSlots[i];
        if (s && s.id === itemId) {
          addToChest(p, itemId, s.qty);
          moved += s.qty;
          p.hotbarSlots[i] = null;
        }
      }
      syncTotalsFromStorage(p); writeLocalDb(loc.db);
      return { snapshot: hydrateLocalSnapshot(p), moved };
    }
  },

  async reorderChestItems(fromIdx, toIdx) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    if (fromIdx < 0 || fromIdx >= p.chestItems.length || fromIdx === toIdx) return hydrateLocalSnapshot(p);
    if (toIdx >= 0 && toIdx < p.chestItems.length) {
      const a = p.chestItems[fromIdx];
      const b = p.chestItems[toIdx];
      // Nếu cùng loại và chưa đầy 64 -> gộp stack tự động!
      if (a && b && a.id === b.id && !a.id.startsWith('tool:') && b.qty < MAX_STACK) {
        const take = Math.min(a.qty, MAX_STACK - b.qty);
        b.qty += take;
        a.qty -= take;
        if (a.qty <= 0) p.chestItems.splice(fromIdx, 1);
      } else {
        p.chestItems[fromIdx] = b;
        p.chestItems[toIdx] = a;
      }
    } else {
      const [moved] = p.chestItems.splice(fromIdx, 1);
      p.chestItems.push(moved);
    }
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async swapHotbarSlots(fromIdx, toIdx, qty = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (fromIdx < 0 || fromIdx > 7 || toIdx < 0 || toIdx > 7 || fromIdx === toIdx) return hydrateLocalSnapshot(p);
    const a = p.hotbarSlots[fromIdx];
    const b = p.hotbarSlots[toIdx];
    if (!a) return hydrateLocalSnapshot(p);
    const moveQty = qty === null ? a.qty : Math.max(1, Math.min(a.qty, Math.floor(qty)));

    if (!b) {
      p.hotbarSlots[toIdx] = { id: a.id, qty: moveQty };
      a.qty -= moveQty;
      if (a.qty <= 0) p.hotbarSlots[fromIdx] = null;
    } else if (a.id === b.id) {
      const add = Math.min(MAX_STACK - b.qty, moveQty);
      b.qty += add;
      a.qty -= add;
      if (a.qty <= 0) p.hotbarSlots[fromIdx] = null;
    } else {
      p.hotbarSlots[fromIdx] = b;
      p.hotbarSlots[toIdx] = a;
    }
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** RÚT THẬT 1 QUẢ từ Rương / Túi 8 Ô (hoặc kho tự do) -> ĐẶT VÀO Ô HP#hpIdx (TRỪ THẬT Ở NGUỒN!) */
  async moveFruitToHpSlot(source, sourceIdx, cropKey, hpIdx) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (hpIdx < 0 || hpIdx > 2) throw new Error('Ô HP không hợp lệ.');

    const role = ROLES[p.role] || ROLES.Farmer;
    if (role.banned?.includes(cropKey)) {
      throw new Error(`${role.nameVi} bị CẤM mang ${CROPS.find(c => c.key === cropKey)?.nameVi || cropKey} vào Hang!`);
    }
    // Kiểm tra giới hạn Bí Ngô (Sát Thủ tối đa 2)
    const testSlots = [...p.loadoutCrops];
    testSlots[hpIdx] = cropKey;
    if (role.maxPumpkins && testSlots.filter(x => x === 'pumpkin').length > role.maxPumpkins) {
      throw new Error(`${role.nameVi} chỉ được mang tối đa ${role.maxPumpkins} Bí Ngô!`);
    }

    // Trừ THẬT 1 quả từ đúng nơi người chơi chọn!
    const itemId = `crop:${cropKey}`;
    if (source === 'chest') {
      const row = p.chestItems[sourceIdx];
      if (!row || row.id !== itemId || row.qty < 1) throw new Error('Không còn quả này trong ô Rương!');
      row.qty -= 1;
      if (row.qty <= 0) p.chestItems.splice(sourceIdx, 1);
    } else if (source === 'hotbar') {
      const slot = p.hotbarSlots[sourceIdx];
      if (!slot || slot.id !== itemId || slot.qty < 1) throw new Error('Không còn quả này trên ô Túi 8 Ô!');
      slot.qty -= 1;
      if (slot.qty <= 0) p.hotbarSlots[sourceIdx] = null;
    } else {
      if (!removeOneFromFreeStorage(p, itemId)) throw new Error('Hết quả này trong kho!');
    }

    // Nếu ô HP#hpIdx đang có quả cũ -> TRẢ THẬT quả cũ về lại Rương gỗ!
    const oldKey = p.loadoutCrops[hpIdx];
    if (oldKey) addToChest(p, `crop:${oldKey}`, 1);

    p.loadoutCrops[hpIdx] = cropKey;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** GỠ QUẢ khỏi Ô HP#hpIdx -> TRẢ THẬT +1 quả về Rương gỗ hoặc đúng ô Túi 8 Ô! */
  async removeFruitFromHpSlot(hpIdx, dest = 'chest', destSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const oldKey = p.loadoutCrops[hpIdx];
    if (!oldKey) return hydrateLocalSnapshot(p);
    const itemId = `crop:${oldKey}`;

    if (dest === 'hotbar') {
      if (destSlotIdx !== null && destSlotIdx >= 2 && destSlotIdx <= 7) {
        const t = p.hotbarSlots[destSlotIdx];
        if (!t) p.hotbarSlots[destSlotIdx] = { id: itemId, qty: 1 };
        else if (t.id === itemId && t.qty < MAX_STACK) t.qty += 1;
        else {
          if (addToHotbar(p, itemId, 1) <= 0) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
        }
      } else if (addToHotbar(p, itemId, 1) <= 0) {
        throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
      }
    } else {
      addToChest(p, itemId, 1);
    }

    p.loadoutCrops[hpIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** RÚT THẬT qty VẬT PHẨM CHIẾN ĐẤU từ Rương / Túi 8 Ô -> ĐẶT VÀO Ô bagIdx (0..5) TÚI HANG! */
  async moveCombatItemToBagSlot(source, sourceIdx, itemCode, qty, bagIdx) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (bagIdx < 0 || bagIdx > 5) throw new Error('Ô túi chiến đấu không hợp lệ.');

    const itemId = `item:${itemCode}`;
    let available = 0;
    if (source === 'chest') available = p.chestItems[sourceIdx]?.qty || 0;
    else if (source === 'hotbar') available = p.hotbarSlots[sourceIdx]?.qty || 0;
    else available = p.backpackItems.find(b => b.itemCode === itemCode)?.quantity || 0;

    if (available <= 0) throw new Error('Vật phẩm này đã hết (x0)!');
    const reqAmt = qty === null ? available : Math.max(1, Math.min(available, Math.floor(qty)));

    // Kiểm tra xem itemCode đã nằm ở ô khác trong 6 ô Hang chưa (gộp chung 1 ô cho gọn!)
    const existingOtherIdx = p.combatBagSlots.findIndex((s, i) => i !== bagIdx && s?.code === itemCode);
    const target = p.combatBagSlots[bagIdx];

    let moved = reqAmt;
    if (target && target.code === itemCode) {
      moved = Math.min(MAX_STACK - target.qty, reqAmt);
      if (moved <= 0) throw new Error('Ô chiến đấu này đã đầy 64!');
      target.qty += moved;
    } else {
      // Nếu ô bagIdx đang có vật phẩm khác -> TRẢ THẬT vật phẩm cũ về Rương gỗ!
      if (target) addToChest(p, `item:${target.code}`, target.qty);
      // Nếu itemCode đang nằm ở ô khác trong túi Hang -> gộp nó sang ô bagIdx mới!
      let carryQty = 0;
      if (existingOtherIdx >= 0) {
        carryQty = p.combatBagSlots[existingOtherIdx].qty;
        p.combatBagSlots[existingOtherIdx] = null;
      }
      moved = Math.min(MAX_STACK - carryQty, reqAmt);
      p.combatBagSlots[bagIdx] = { code: itemCode, qty: carryQty + moved };
    }

    // Trừ THẬT số lượng đã chuyển khỏi đúng ô nguồn!
    if (source === 'chest') {
      p.chestItems[sourceIdx].qty -= moved;
      if (p.chestItems[sourceIdx].qty <= 0) p.chestItems.splice(sourceIdx, 1);
    } else if (source === 'hotbar') {
      p.hotbarSlots[sourceIdx].qty -= moved;
      if (p.hotbarSlots[sourceIdx].qty <= 0) p.hotbarSlots[sourceIdx] = null;
    } else {
      consumeFromFreeStorage(p, itemId, moved, false);
    }

    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** GỠ VẬT PHẨM khỏi Ô bagIdx (0..5) TÚI HANG -> TRẢ THẬT về Rương gỗ hoặc đúng ô Túi 8 Ô! */
  async removeCombatItemFromBagSlot(bagIdx, qty = null, dest = 'chest', destSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const slot = p.combatBagSlots[bagIdx];
    if (!slot || slot.qty <= 0) return hydrateLocalSnapshot(p);

    const itemId = `item:${slot.code}`;
    const amt = qty === null ? slot.qty : Math.max(1, Math.min(slot.qty, Math.floor(qty)));

    if (dest === 'hotbar') {
      if (destSlotIdx !== null && destSlotIdx >= 2 && destSlotIdx <= 7) {
        const t = p.hotbarSlots[destSlotIdx];
        if (!t) p.hotbarSlots[destSlotIdx] = { id: itemId, qty: amt };
        else if (t.id === itemId && t.qty + amt <= MAX_STACK) t.qty += amt;
        else {
          const added = addToHotbar(p, itemId, amt);
          if (added < amt) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
        }
      } else {
        const added = addToHotbar(p, itemId, amt);
        if (added < amt) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
      }
    } else {
      addToChest(p, itemId, amt);
    }

    slot.qty -= amt;
    if (slot.qty <= 0) p.combatBagSlots[bagIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  // MUA MỞ KHÓA NHÂN VẬT TẠI SHOP (ĐỒNG BỘ POSTGRESQL API!)
  async unlockRole(roleId) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const spec = ROLES[roleId];
    if (!spec) throw new Error('Nhân vật không hợp lệ.');
    if (isServerOnline) {
      const serverSnap = (await apiClient.post('/api/player/unlock-role', { role: roleId })).data;
      p.gold = serverSnap.gold ?? p.gold;
      p.unlockedRoles = serverSnap.unlockedRoles || [...new Set([...p.unlockedRoles, roleId])];
      writeLocalDb(loc.db);
      return hydrateLocalSnapshot(p);
    }
    if (p.unlockedRoles.includes(roleId)) throw new Error(`${spec.nameVi} đã được mở khóa rồi!`);
    const cost = spec.price || 0;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G để chiêu mộ ${spec.nameVi}.`);
    p.gold -= cost;
    p.unlockedRoles.push(roleId);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async changeRole(role) {
    const loc = currentLocalUser();
    if (loc) {
      ensureStorageLayout(loc.acc.profile);
      if (!loc.acc.profile.unlockedRoles.includes(role)) {
        throw new Error(`Chưa mở khóa ${ROLES[role]?.nameVi || role}! Hãy vào Chợ Quê (Shop) mua trước.`);
      }
    }
    if (isServerOnline) {
      const serverSnap = (await apiClient.put('/api/player/role', { role })).data;
      if (loc) {
        loc.acc.profile.role = serverSnap.role || role;
        if (serverSnap.loadoutCrops) loc.acc.profile.loadoutCrops = serverSnap.loadoutCrops;
        writeLocalDb(loc.db);
      }
      return hydrateLocalSnapshot(serverSnap);
    }
    const p = loc.acc.profile;
    p.role = role;
    if (role === 'Farmer') p.scarecrowHp = 2;
    // ensureStorageLayout sẽ tự trả mọi quả bị CẤM của Role mới về lại Rương gỗ!
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Xác thực đội hình đang lắp thật trong loadoutCrops & combatBagSlots trước khi bước vào Hang */
  async validateReadyForBattle() {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (p.loadoutCrops.some(k => !k)) throw new Error('Cần lắp đủ 3 quả nông sản hợp lệ vào 3 ô HP trước khi vào Hang!');
    const check = validateRoleLoadout(p.role, p.loadoutCrops);
    if (!check.ok) throw new Error(check.msg);
    if (isServerOnline) {
      try { await apiClient.put('/api/player/loadout', { cropKeys: p.loadoutCrops, activeBagItems: p.activeBagItems }); } catch { /* ignore */ }
    }
    return hydrateLocalSnapshot(p);
  },

  async markMonsterSeen(monsterCode) {
    if (isServerOnline) { apiClient.post('/api/battle/seen-monster', { monsterCode }).catch(() => {}); return; }
    const loc = currentLocalUser();
    if (loc && !loc.acc.profile.seenMonsters.includes(monsterCode)) {
      loc.acc.profile.seenMonsters.push(monsterCode);
      writeLocalDb(loc.db);
    }
  },

  async markEffectsSeen(effectKeys) {
    const keys = Array.isArray(effectKeys) ? effectKeys.filter(Boolean) : [effectKeys].filter(Boolean);
    if (!keys.length) return;
    const loc = currentLocalUser();
    if (!loc) return;
    if (!Array.isArray(loc.acc.profile.seenEffects)) loc.acc.profile.seenEffects = [];
    let changed = false;
    for (const k of keys) {
      if (!loc.acc.profile.seenEffects.includes(k)) {
        loc.acc.profile.seenEffects.push(k);
        changed = true;
      }
    }
    if (changed) writeLocalDb(loc.db);
  },

  /** Dùng 1 vật phẩm trong trận -> TRỪ THẬT 1 cái trực tiếp trong combatBagSlots (hết x0 tự biến mất!) */
  async consumeCombatItem(itemCode) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/battle/use-item', { itemCode })).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const idx = p.combatBagSlots.findIndex(s => s && s.code === itemCode && s.qty > 0);
    if (idx < 0) throw new Error('Hết vật phẩm này trong Túi Hang!');
    p.combatBagSlots[idx].qty -= 1;
    if (p.combatBagSlots[idx].qty <= 0) p.combatBagSlots[idx] = null;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Kết thúc trận đấu: Cộng Vàng/EXP/Mở màn tiếp theo, TIÊU HAO quả đã mang vào trận & đồng bộ Cloud Save ngay lập tức! */
  async completeBattle(payload) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const st = STAGES.find(s => s.id === payload.stageNumber) || STAGES[0];
    const goldMult = LIVE_GAME_CONFIG.rates?.battleGoldMult ?? 1.0;
    const expMult = LIVE_GAME_CONFIG.rates?.battleExpMult ?? 1.0;

    if (payload.victory) {
      let gold;
      let exp;
      if (typeof payload.goldEarned === 'number' && payload.goldEarned >= 0) {
        gold = Math.round(payload.goldEarned);
      } else {
        gold = Math.round((st.gold + (payload.monsterBonusGold || 0)) * goldMult);
        if (p.role === 'Farmer') gold = Math.round(gold * 1.25);
        if (p.role === 'Bard') gold = Math.round(gold * 1.2);
        if (payload.usedEmeraldRing) gold *= 2;
        if (payload.hasRustyKeyBonus) gold += 30;
      }
      if (typeof payload.expEarned === 'number' && payload.expEarned >= 0) {
        exp = Math.round(payload.expEarned);
      } else {
        exp = Math.round((st.exp + (payload.monsterBonusExp || 0)) * expMult);
        if (p.role === 'Bard') exp = Math.round(exp * 1.2);
        if (payload.usedEmeraldRing) exp *= 2;
      }

      p.gold = (p.gold || 0) + gold;
      p.exp = (p.exp || 0) + exp;
      while (p.exp >= 100) { p.exp -= 100; p.level = (p.level || 1) + 1; }
      if (payload.stageNumber >= (p.unlockedStage || 1) && (p.unlockedStage || 1) < STAGES.length) {
        p.unlockedStage = Math.min(STAGES.length, payload.stageNumber + 1);
      }
    }

    // Mọi quả đã mang vào chiến đấu sau khi đánh xong đều bị tiêu hao (trừ sạch khỏi loadoutCrops)!
    p.loadoutCrops = [null, null, null];

    if (!p.vocabProgress || typeof p.vocabProgress !== 'object') p.vocabProgress = {};
    for (const pw of payload.practicedWords || []) {
      p.vocabProgress[pw.vocabId] = pw.isCorrect ? 'Mastered' : 'NeedReview';
    }
    p.petBuffed = false;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);

    if (isServerOnline) {
      await pushCloudStateNow(snap).catch(() => {});
      // Ghi nhận thêm BattleSession trên Server (chỉ cho thống kê tổng số trận Admin Dashboard, không ghi đè state!)
      apiClient.post('/api/battle/complete', {
        ...payload,
        stageNumber: Math.min(10, Math.max(1, payload.stageNumber || 1)),
      }).catch(() => {});
    }
    return snap;
  },

  /** Lưu nhanh thời gian ngày/giờ/thời tiết hiện tại để F5 không bị mất tiến trình thời gian! */
  saveWorldEnv(env) {
    if (!env) return;
    const compact = {
      day: Number(env.day) || 1,
      minutes: Number(env.minutes) || (7 * 60 + 30),
      weather: env.weather || 'sunny',
    };
    try { localStorage.setItem('wf_world_env_v1', JSON.stringify(compact)); } catch {}
    const loc = currentLocalUser();
    if (loc?.acc?.profile) {
      loc.acc.profile.worldEnv = compact;
      writeLocalDb(loc.db);
    }
  },

  async getCodexPage(page = 1, filter = 'all') {
    const loc = currentLocalUser();
    const prog = loc?.acc?.profile?.vocabProgress || {};
    let list = vocab100.map(w => ({
      id: w.id,
      word: w.word,
      meaningVi: w.meaningVi || w.meaning || '',
      category: w.category || 'Nông sản',
      clueVi: w.clueVi || w.clue || '',
      mastery: prog[w.id] || 'Unseen',
    }));
    if (filter && filter !== 'all') {
      const target = String(filter).toLowerCase();
      list = list.filter(w => String(w.mastery).toLowerCase() === target);
    }
    const totalPages = Math.max(1, Math.ceil(list.length / 10));
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    return {
      page: safePage,
      pageSize: 10,
      totalItems: list.length,
      totalPages,
      items: list.slice((safePage - 1) * 10, safePage * 10),
    };
  },

  // =========================================================================
  // [DEV ADMIN TOOL] Điều khiển tài khoản, nông trại, kho đồ & Reset nhanh!
  // =========================================================================
  devMutateProfile(mutator) {
    const loc = currentLocalUser();
    if (!loc || !isAdminUsername(loc.acc.profile.username || loc.uname)) return null;
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    mutator(p);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  devAddGold(amount) {
    return this.devMutateProfile(p => {
      p.gold = Math.max(0, (p.gold || 0) + amount);
    });
  },

  devSetGold(gold) {
    return this.devMutateProfile(p => {
      p.gold = Math.max(0, gold);
    });
  },

  devUnlockAll() {
    return this.devMutateProfile(p => {
      p.unlockedStage = STAGES.length;
      p.unlockedRoles = Object.keys(ROLES);
      p.unlockedPets = PETS.map(x => x.id);
      p.seenMonsters = Object.keys(MONSTER_DEFS);
      p.seenEffects = EFFECT_GUIDE.map(e => e.key);
    });
  },

  devSetRole(roleId) {
    if (!ROLES[roleId]) return null;
    return this.devMutateProfile(p => {
      if (!p.unlockedRoles.includes(roleId)) p.unlockedRoles.push(roleId);
      p.role = roleId;
      p.scarecrowHp = roleId === 'Farmer' ? 2 : 0;
    });
  },

  devRefillFullInventory() {
    return this.devMutateProfile(p => {
      const role = ROLES[p.role] || ROLES.Farmer;
      const safeCrop = role.banned?.includes('pumpkin') ? (role.banned?.includes('watermelon') ? 'potato' : 'watermelon') : 'pumpkin';
      const maxPump = role.maxPumpkins || 3;
      p.loadoutCrops = [0, 1, 2].map(i => (safeCrop === 'pumpkin' && i >= maxPump ? 'tomato' : safeCrop));
      p.combatBagSlots = [
        { code: 'angel_wings_elixir', qty: 10 },
        { code: 'master_quill_ink', qty: 10 },
        { code: 'crimson_fire_bomb', qty: 10 },
        { code: 'blood_rage_flask', qty: 10 },
        { code: 'piercing_arrow', qty: 10 },
        { code: 'frost_freeze_vial', qty: 10 },
      ];
      p.hotbarSlots = [
        { id: 'tool:hoe', qty: 1 },
        { id: 'tool:water', qty: 1 },
        { id: 'seed:carrot', qty: 64 },
        { id: 'seed:tomato', qty: 64 },
        { id: 'seed:potato', qty: 64 },
        { id: 'seed:watermelon', qty: 64 },
        { id: 'seed:pumpkin', qty: 64 },
        { id: 'crop:pumpkin', qty: 64 },
      ];
      p.chestItems = [
        ...CROPS.map(c => ({ id: `seed:${c.key}`, qty: 64 })),
        ...CROPS.map(c => ({ id: `crop:${c.key}`, qty: 64 })),
        ...COMBAT_ITEMS.map(it => ({ id: `item:${it.code}`, qty: 20 })),
      ];
    });
  },

  devInstantGrowAll() {
    const now = Date.now();
    return this.devMutateProfile(p => {
      p.plots = p.plots.map((pl, i) => {
        if (pl.state === 'Growing' || pl.state === 'Tilled' || pl.state === 'Pest') {
          return {
            ...pl,
            cropKey: pl.cropKey || CROPS[i % CROPS.length].key,
            state: 'Harvestable',
            isWatered: true,
            matureAtMs: now - 1000,
            remainingSeconds: 0,
          };
        }
        return pl;
      });
      // Nếu cả 16 ô đều Empty thì trồng chín sẵn 5 loại cây đầu
      if (p.plots.every(pl => pl.state === 'Empty')) {
        for (let i = 0; i < CROPS.length; i++) {
          p.plots[i] = { plotIndex: i, cropKey: CROPS[i].key, state: 'Harvestable', isWatered: true, matureAtMs: now - 1000, remainingSeconds: 0 };
        }
      }
    });
  },

  devSpawnPest() {
    return this.devMutateProfile(p => {
      const idx = p.plots.findIndex(pl => pl.state !== 'Pest');
      const target = idx >= 0 ? idx : 0;
      p.plots[target] = {
        ...p.plots[target],
        cropKey: p.plots[target].cropKey || 'carrot',
        state: 'Pest',
        isWatered: true,
      };
    });
  },

  devResetFarmPlots() {
    return this.devMutateProfile(p => {
      p.plots = Array.from({ length: 16 }, (_, i) => ({
        plotIndex: i, cropKey: null, state: 'Empty', isWatered: false, matureAtMs: null, remainingSeconds: 0,
      }));
    });
  },

  devEnsureBattleLoadout() {
    return this.devMutateProfile(p => {
      const role = ROLES[p.role] || ROLES.Farmer;
      const valid = !p.loadoutCrops.some(k => !k) && validateRoleLoadout(p.role, p.loadoutCrops).ok;
      if (!valid) {
        const pick = role.banned?.includes('pumpkin')
          ? (role.banned?.includes('watermelon') ? 'potato' : 'watermelon')
          : 'pumpkin';
        const maxPump = role.maxPumpkins || 3;
        p.loadoutCrops = [0, 1, 2].map(i => (pick === 'pumpkin' && i >= maxPump ? 'tomato' : pick));
      }
    });
  },

  devResetAccount(mode = 'thaihiep') {
    const loc = currentLocalUser();
    if (!loc || (loc.acc.profile.username || loc.uname || '').toLowerCase() !== 'thaihiep') return null;
    const uname = loc.acc.profile.username || loc.uname;
    const nextProfile = (mode === 'thaihiep' || mode === 'testfull')
      ? { ...makeTestFullProfile(), userId: loc.acc.profile.userId, username: uname, displayName: uname }
      : makeDefaultLocalProfile(uname);
    loc.acc.profile = nextProfile;
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(nextProfile);
  },

  // =========================================================================
  // ADMIN DASHBOARD API (QUẢN LÝ TOÀN QUYỀN TỶ LỆ, GIÁ BÁN, NHÂN VẬT, NGƯỜI CHƠI)
  // =========================================================================
  async fetchLiveConfig() {
    try {
      const { data } = await apiClient.get(`/api/config/live?_t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });
      if (data && typeof data.configJson === 'string') {
        return applyLiveAdminConfig(data.configJson || '{}', {
          updatedBy: data.updatedBy || 'default',
          updatedAtUtc: data.updatedAtUtc || null,
        });
      }
    } catch {}
    return loadCachedAdminConfig();
  },

  async getAdminOverview() {
    if (isServerOnline || localStorage.getItem('wf_access_token')) {
      const { data } = await apiClient.get(`/api/admin/overview?_t=${Date.now()}`);
      isServerOnline = true;
      if (data && typeof data.configJson === 'string') {
        applyLiveAdminConfig(data.configJson || '{}', {
          updatedBy: data.configUpdatedBy || 'default',
          updatedAtUtc: data.configUpdatedAtUtc || null,
        });
      }
      return data;
    }
    const db = readLocalDb();
    const list = Object.values(db).map(x => x.profile).filter(Boolean);
    return {
      totalUsers: list.length,
      onlineCount: 1,
      totalGold: list.reduce((s, p) => s + (p.gold || 0), 0),
      totalBattles: 0,
      activeSessions: [],
      configJson: JSON.stringify(loadCachedAdminConfig()),
      configUpdatedBy: 'local',
      configUpdatedAtUtc: new Date().toISOString(),
    };
  },

  async saveAdminConfig(configObj) {
    const applied = applyLiveAdminConfig(configObj, { updatedBy: 'admin', updatedAtUtc: new Date().toISOString() });
    if (isServerOnline || localStorage.getItem('wf_access_token')) {
      const { data } = await apiClient.put('/api/admin/config', { configJson: JSON.stringify(applied) });
      isServerOnline = true;
      const synced = applyLiveAdminConfig(data?.configJson || applied, {
        updatedBy: data?.updatedBy || 'admin',
        updatedAtUtc: data?.updatedAtUtc || new Date().toISOString(),
      });
      return { applied: synced, server: data };
    }
    throw new Error('Chưa kết nối tới Server PostgreSQL (chế độ Local Mirror) — hãy đăng nhập lại bằng tài khoản Admin trên Server!');
  },

  async resetAdminConfig() {
    if (isServerOnline || localStorage.getItem('wf_access_token')) {
      const { data } = await apiClient.post('/api/admin/config/reset');
      isServerOnline = true;
      return applyLiveAdminConfig(data?.configJson || '{}', {
        updatedBy: 'default',
        updatedAtUtc: new Date().toISOString(),
      });
    }
    return applyLiveAdminConfig({}, { updatedBy: 'default', updatedAtUtc: new Date().toISOString() });
  },

  async getAdminPlayers({ page = 1, pageSize = 20, q = '', filter = 'all' } = {}) {
    if (isServerOnline) {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: q || '', filter: filter || 'all' });
      const { data } = await apiClient.get(`/api/admin/players?${qs.toString()}`);
      return data?.items ? data : { items: Array.isArray(data) ? data : [], totalItems: Array.isArray(data) ? data.length : 0, page: 1, pageSize, totalPages: 1 };
    }
    const db = readLocalDb();
    let list = Object.entries(db).map(([uname, acc]) => {
      const p = acc.profile || {};
      return {
        userId: p.userId || uname,
        username: p.username || uname,
        email: acc.email || p.email || '',
        isBanned: Boolean(p.isBanned),
        banReason: p.banReason || null,
        displayName: p.displayName || uname,
        role: p.role || 'Farmer',
        level: p.level || 1,
        exp: p.exp || 0,
        gold: p.gold || 0,
        unlockedStage: p.unlockedStage || 1,
        unlockedRoles: p.unlockedRoles || ['Farmer'],
        posX: p.posX || 12,
        posY: p.posY || 8,
        isOnline: uname === localStorage.getItem('wf_local_user'),
        isAdmin: isAdminUsername(p.username || uname),
        adminRole: isAdminUsername(p.username || uname) ? 'SuperAdmin' : 'None',
        deviceLabel: 'Local Browser',
        ipAddress: '127.0.0.1',
      };
    });
    if (filter === 'online') list = list.filter(x => x.isOnline);
    else if (filter === 'banned') list = list.filter(x => x.isBanned);
    else if (filter === 'admin') list = list.filter(x => x.isAdmin);
    if (q?.trim()) {
      const s = q.trim().toLowerCase();
      list = list.filter(x => `${x.username} ${x.displayName} ${x.email} ${x.role}`.toLowerCase().includes(s));
    }
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    return { items: list.slice((safePage - 1) * pageSize, safePage * pageSize), totalItems: list.length, page: safePage, pageSize, totalPages };
  },

  async adminBanPlayer(userId, isBanned, reason = '') {
    if (isServerOnline) {
      const { data } = await apiClient.post(`/api/admin/players/${userId}/ban`, { isBanned, reason });
      return data;
    }
    const db = readLocalDb();
    const entry = Object.values(db).find(a => a.profile && (a.profile.userId === userId || a.profile.username === userId));
    if (entry) {
      entry.profile.isBanned = Boolean(isBanned);
      entry.profile.banReason = isBanned ? (reason || 'Vi phạm quy định') : null;
      writeLocalDb(db);
    }
    return { userId, isBanned };
  },

  async adminUpdatePlayer(userId, payload) {
    if (isServerOnline) {
      const { data } = await apiClient.put(`/api/admin/players/${userId}`, payload);
      return data;
    }
    const db = readLocalDb();
    const entry = Object.values(db).find(a => a.profile && (a.profile.userId === userId || a.profile.username === userId));
    if (!entry) throw new Error('Không tìm thấy tài khoản local.');
    const p = entry.profile;
    if (payload.gold !== undefined) p.gold = Math.max(0, Number(payload.gold));
    if (payload.level !== undefined) p.level = Math.max(1, Number(payload.level));
    if (payload.exp !== undefined) p.exp = Math.max(0, Number(payload.exp));
    if (payload.unlockedStage !== undefined) p.unlockedStage = Math.max(1, Math.min(25, Number(payload.unlockedStage)));
    if (payload.unlockAllRoles) p.unlockedRoles = Object.keys(ROLES);
    if (payload.role && ROLES[payload.role]) {
      p.role = payload.role;
      if (!p.unlockedRoles.includes(payload.role)) p.unlockedRoles.push(payload.role);
    }
    if (typeof payload.isAdmin === 'boolean') {
      const cur = loadCachedAdminConfig();
      const set = new Set((cur.adminUsernames || ['thaihiep']).map(x => String(x).trim()).filter(Boolean));
      const uname = p.username || userId;
      if (payload.isAdmin) set.add(uname);
      else if (String(uname).toLowerCase() !== 'thaihiep') {
        for (const a of Array.from(set)) {
          if (a.toLowerCase() === String(uname).toLowerCase()) set.delete(a);
        }
      }
      cur.adminUsernames = Array.from(set);
      applyLiveAdminConfig(cur);
    }
    writeLocalDb(db);
    return { updated: true, userId };
  },

  async adminDeductGold(userId, { amount = 0, setZero = false, reason = '' } = {}) {
    if (isServerOnline) {
      const { data } = await apiClient.post(`/api/admin/players/${userId}/deduct-gold`, {
        amount: Math.max(0, Number(amount) || 0),
        setZero: Boolean(setZero),
        reason: reason || null,
      });
      return data;
    }
    const db = readLocalDb();
    const entry = Object.values(db).find(a => a.profile && (a.profile.userId === userId || a.profile.username === userId));
    if (!entry) throw new Error('Không tìm thấy tài khoản local.');
    const oldGold = Number(entry.profile.gold || 0);
    entry.profile.gold = setZero ? 0 : Math.max(0, oldGold - Math.max(0, Number(amount) || 0));
    writeLocalDb(db);
    return { ok: true, userId, oldGold, newGold: entry.profile.gold, message: 'Đã thu hồi tiền (Local).' };
  },

  async adminRevokeRoles(userId, { rolesToRevoke = [], revokeAll = false, reason = '' } = {}) {
    if (isServerOnline) {
      const { data } = await apiClient.post(`/api/admin/players/${userId}/revoke-roles`, {
        rolesToRevoke,
        revokeAll: Boolean(revokeAll),
        reason: reason || null,
      });
      return data;
    }
    const db = readLocalDb();
    const entry = Object.values(db).find(a => a.profile && (a.profile.userId === userId || a.profile.username === userId));
    if (!entry) throw new Error('Không tìm thấy tài khoản local.');
    const cur = Array.isArray(entry.profile.unlockedRoles) ? entry.profile.unlockedRoles : ['Farmer'];
    const next = revokeAll ? ['Farmer'] : cur.filter(r => r === 'Farmer' || !rolesToRevoke.includes(r));
    if (!next.includes('Farmer')) next.unshift('Farmer');
    entry.profile.unlockedRoles = next;
    if (!next.includes(entry.profile.role)) entry.profile.role = 'Farmer';
    writeLocalDb(db);
    return { ok: true, userId, role: entry.profile.role, unlockedRoles: next, message: 'Đã thu hồi nhân vật (Local).' };
  },

  async adminResetPlayerData(userId, reason = '') {
    if (isServerOnline) {
      const { data } = await apiClient.post(`/api/admin/players/${userId}/reset-data`, { reason: reason || null });
      return data;
    }
    const db = readLocalDb();
    const entry = Object.values(db).find(a => a.profile && (a.profile.userId === userId || a.profile.username === userId));
    if (!entry) throw new Error('Không tìm thấy tài khoản local.');
    entry.profile.gold = 100;
    entry.profile.level = 1;
    entry.profile.exp = 0;
    entry.profile.unlockedStage = 1;
    entry.profile.role = 'Farmer';
    entry.profile.unlockedRoles = ['Farmer'];
    writeLocalDb(db);
    return { ok: true, userId, message: 'Đã reset data nhân vật về Tân Thủ (Local).' };
  },

  async adminCreateAdminAccount(payload) {
    if (isServerOnline) {
      const { data } = await apiClient.post('/api/admin/admins', payload);
      return data;
    }
    const db = readLocalDb();
    const uname = (payload?.username || '').trim();
    const key = uname.toLowerCase();
    if (!uname || uname.length < 3) throw new Error('Tên tài khoản tối thiểu 3 ký tự.');
    if (db[key]) throw new Error(`Tài khoản '${uname}' đã tồn tại!`);
    const profile = payload?.fullStats !== false ? makeTestFullProfile() : makeDefaultLocalProfile(uname);
    profile.username = uname;
    profile.displayName = payload?.displayName?.trim() || `${uname} (Admin)`;
    db[key] = { password: payload.password, profile };
    writeLocalDb(db);
    const cur = loadCachedAdminConfig();
    cur.adminUsernames = [...new Set([...(cur.adminUsernames || ['thaihiep']), uname])];
    applyLiveAdminConfig(cur);
    return { created: true, username: uname, isAdmin: true };
  },

  async adminKickPlayer(userId) {
    if (isServerOnline) {
      const { data } = await apiClient.post(`/api/admin/players/${userId}/kick`);
      return data;
    }
    return { kicked: true, userId };
  },

  async adminDeletePlayer(userId) {
    if (isServerOnline) {
      const { data } = await apiClient.delete(`/api/admin/players/${userId}`);
      return data;
    }
    const db = readLocalDb();
    const key = Object.keys(db).find(k => db[k].profile?.userId === userId || k === userId);
    if (key && key.toLowerCase() !== 'thaihiep') {
      delete db[key];
      writeLocalDb(db);
    }
    return { deleted: true, userId };
  },

  async getAdminAuditLogs({ page = 1, pageSize = 25, q = '' } = {}) {
    if (isServerOnline) {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: q || '' });
      const { data } = await apiClient.get(`/api/admin/logs/admin?${qs.toString()}`);
      return data?.items ? data : { items: Array.isArray(data) ? data : [], totalItems: Array.isArray(data) ? data.length : 0, page: 1, pageSize, totalPages: 1 };
    }
    return { items: [], totalItems: 0, page: 1, pageSize, totalPages: 1 };
  },

  async getServerLogs(level = 'ALL', limit = 200) {
    if (isServerOnline) {
      const { data } = await apiClient.get(`/api/admin/logs/server?level=${encodeURIComponent(level)}&limit=${limit}`);
      return Array.isArray(data) ? data : [];
    }
    return [];
  },

  // =========================================================================
  // KHO TỪ VỰNG (VOCAB CRUD), THỐNG KÊ HỌC TẬP & HỆ THỐNG GIFTCODE
  // =========================================================================
  async syncLiveVocabs() {
    try {
      const { data } = await apiClient.get('/api/vocab/all');
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map(v => ({
          id: v.id,
          word: v.word,
          meaningVi: v.meaningVi || v.meaning || '',
          meaning: v.meaningVi || v.meaning || '',
          category: v.category || 'Nông sản',
          clueVi: v.clueVi || v.clue || '',
          clue: v.clueVi || v.clue || '',
        }));
        vocab100.splice(0, vocab100.length, ...mapped);
        return mapped;
      }
    } catch {}
    return vocab100;
  },

  async getAdminVocabs({ page = 1, pageSize = 25, q = '', category = 'ALL' } = {}) {
    if (isServerOnline) {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: q || '', category: category || 'ALL' });
      const { data } = await apiClient.get(`/api/admin/vocabs?${qs.toString()}`);
      return data?.items ? data : { items: Array.isArray(data) ? data : [], totalItems: Array.isArray(data) ? data.length : 0, page: 1, pageSize, totalPages: 1, categories: [] };
    }
    let list = vocab100.map(v => ({
      id: v.id,
      word: v.word,
      meaningVi: v.meaningVi || v.meaning,
      category: v.category,
      clueVi: v.clueVi || v.clue,
      masteredCount: 0,
      needReviewCount: 0,
    }));
    const categories = Array.from(new Set(list.map(v => v.category).filter(Boolean)));
    if (category && category !== 'ALL') list = list.filter(v => v.category === category);
    if (q?.trim()) {
      const s = q.trim().toLowerCase();
      list = list.filter(v => `${v.word} ${v.meaningVi} ${v.clueVi}`.toLowerCase().includes(s));
    }
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    return { items: list.slice((safePage - 1) * pageSize, safePage * pageSize), totalItems: list.length, page: safePage, pageSize, totalPages, categories };
  },

  // =========================================================================
  // BÁO LỖI / TỐ CÁO / GÓP Ý NGƯỜI CHƠI (REPORTS)
  // =========================================================================
  async submitPlayerReport({ category = 'BUG', title, description }) {
    if (!isServerOnline) throw new Error('Cần đăng nhập online trên Server để gửi báo cáo.');
    const { data } = await apiClient.post('/api/reports', { category, title, description });
    return data;
  },

  async getAdminReports({ status = 'ALL', page = 1, pageSize = 15, q = '' } = {}) {
    if (isServerOnline) {
      const qs = new URLSearchParams({ status: status || 'ALL', page: String(page), pageSize: String(pageSize), q: q || '' });
      const { data } = await apiClient.get(`/api/admin/reports?${qs.toString()}`);
      return data?.items ? data : { items: [], totalItems: 0, page: 1, pageSize, totalPages: 1 };
    }
    return { items: [], totalItems: 0, page: 1, pageSize, totalPages: 1 };
  },

  async adminUpdateReport(id, { status, adminNote }) {
    if (!isServerOnline) throw new Error('Cần kết nối Server PostgreSQL.');
    const { data } = await apiClient.put(`/api/admin/reports/${id}`, { status, adminNote });
    return data;
  },

  async adminCreateVocab(dto) {
    if (isServerOnline) {
      const { data } = await apiClient.post('/api/admin/vocabs', dto);
      await this.syncLiveVocabs();
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL để thêm từ vựng.');
  },

  async adminUpdateVocab(id, dto) {
    if (isServerOnline) {
      const { data } = await apiClient.put(`/api/admin/vocabs/${id}`, dto);
      await this.syncLiveVocabs();
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL để sửa từ vựng.');
  },

  async adminDeleteVocab(id) {
    if (isServerOnline) {
      const { data } = await apiClient.delete(`/api/admin/vocabs/${id}`);
      await this.syncLiveVocabs();
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL để xóa từ vựng.');
  },

  async getAdminVocabAnalytics() {
    if (isServerOnline) {
      const { data } = await apiClient.get('/api/admin/analytics/vocab');
      return data;
    }
    return {
      totalWords: vocab100.length,
      totalAttempts: 0,
      masteredTotal: 0,
      needReviewTotal: 0,
      masteryRatePct: 0,
      topHardWords: [],
      playerProgress: [],
    };
  },

  async getAdminGiftcodes() {
    if (isServerOnline) {
      const { data } = await apiClient.get('/api/admin/giftcodes');
      return Array.isArray(data) ? data : [];
    }
    return [];
  },

  async adminCreateGiftcode(dto) {
    if (isServerOnline) {
      const { data } = await apiClient.post('/api/admin/giftcodes', dto);
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL để tạo Giftcode.');
  },

  async adminToggleGiftcode(code) {
    if (isServerOnline) {
      const { data } = await apiClient.put(`/api/admin/giftcodes/${encodeURIComponent(code)}/toggle`);
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL.');
  },

  async adminDeleteGiftcode(code) {
    if (isServerOnline) {
      const { data } = await apiClient.delete(`/api/admin/giftcodes/${encodeURIComponent(code)}`);
      return data;
    }
    throw new Error('Cần kết nối Server PostgreSQL.');
  },

  async redeemGiftcode(code) {
    const clean = (code || '').trim().toUpperCase();
    if (!clean) throw new Error('Vui lòng nhập mã Giftcode!');
    if (!isServerOnline && !localStorage.getItem('wf_access_token')) {
      throw new Error('Tính năng Giftcode chỉ hoạt động khi đã đăng nhập online trên Server.');
    }
    const { data } = await apiClient.post('/api/giftcode/redeem', { code: clean });
    isServerOnline = true;
    const loc = currentLocalUser();
    if (loc) {
      const p = loc.acc.profile;
      ensureStorageLayout(p);
      if (typeof data.newGold === 'number') {
        p.gold = data.newGold;
      } else if (data.goldReward > 0) {
        p.gold = (p.gold || 0) + data.goldReward;
      }
      if (data.itemCode && data.itemQty > 0) {
        addToChest(p, `item:${data.itemCode}`, data.itemQty);
      }
      syncTotalsFromStorage(p);
      writeLocalDb(loc.db);
      const snap = hydrateLocalSnapshot(p);
      pushCloudStateNow(snap).catch(() => {});
      return { ...data, snapshot: snap };
    }
    return data;
  },

  // ==================== BẢNG XẾP HẠNG & NHIỆM VỤ TUẦN / THÁNG ====================
  async getLeaderboard(category = 'level', limit = 50, includeAdmins = false) {
    const { data } = await apiClient.get('/api/leaderboard', {
      params: { category, limit, includeAdmins },
    });
    return data;
  },

  saveWorldClock(day, minutes) {
    const loc = currentLocalUser();
    if (!loc) return;
    const p = loc.acc.profile;
    p.worldDay = Math.max(1, Math.floor(Number(day) || 1));
    p.worldMinutes = Math.max(0, Math.min(1439, Math.floor(Number(minutes) || 510)));
    writeLocalDb(loc.db);
  },

  recordQuestProgress(gameDay, metric, delta = 1) {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    p.worldDay = Math.max(1, Math.floor(Number(gameDay) || p.worldDay || 1));
    p.questState = addQuestMetric(p.questState, p.worldDay, metric, delta);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    pushCloudStateNow(snap).catch(() => {});
    return snap;
  },

  claimQuestReward(gameDay, scope, id, isMilestone = false) {
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const day = Math.max(1, Math.floor(Number(gameDay) || p.worldDay || 1));
    const { state } = ensureQuestStateForDay(p.questState, day);
    const isWeekly = scope === 'weekly';
    const bucket = isWeekly ? state.weekly : state.monthly;
    const defs = isWeekly ? WEEKLY_QUEST_DEFS : MONTHLY_QUEST_DEFS;
    const miles = isWeekly ? WEEKLY_MILESTONES : MONTHLY_MILESTONES;

    if (bucket.claimed[id]) throw new Error('Bạn đã nhận phần thưởng này rồi!');

    let rewardGold = 0;
    let rewardExp = 0;
    let pool = null;

    if (isMilestone) {
      const m = miles.find(x => x.id === id);
      if (!m) throw new Error('Không tìm thấy mốc thưởng!');
      const doneCount = defs.filter(q => (bucket.metrics[q.metric] || 0) >= q.target).length;
      if (doneCount < m.needDone) throw new Error(`Cần hoàn thành ${m.needDone} nhiệm vụ để mở rương này!`);
      rewardGold = m.gold;
      rewardExp = m.exp;
      pool = m.collectiblePool;
    } else {
      const q = defs.find(x => x.id === id);
      if (!q) throw new Error('Không tìm thấy nhiệm vụ!');
      if ((bucket.metrics[q.metric] || 0) < q.target) throw new Error('Nhiệm vụ chưa hoàn thành!');
      rewardGold = q.gold;
      rewardExp = q.exp;
    }

    bucket.claimed[id] = true;
    p.questState = state;
    p.gold = (p.gold || 0) + rewardGold;
    p.exp = (p.exp || 0) + rewardExp;
    while (p.exp >= 100) {
      p.exp -= 100;
      p.level = (p.level || 1) + 1;
    }
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);

    let drop = null;
    if (pool && pool.length > 0) {
      drop = this.awardCollectible(pool);
    }

    const snap = drop?.snapshot || hydrateLocalSnapshot(p);
    pushCloudStateNow(snap).catch(() => {});
    return { snapshot: snap, gold: rewardGold, exp: rewardExp, collectible: drop?.item || null };
  },

  claimAllQuests(gameDay, scope) {
    const loc = currentLocalUser();
    if (!loc) return null;
    const p = loc.acc.profile;
    const day = Math.max(1, Math.floor(Number(gameDay) || p.worldDay || 1));
    const { state } = ensureQuestStateForDay(p.questState, day);
    const isWeekly = scope === 'weekly';
    const bucket = isWeekly ? state.weekly : state.monthly;
    const defs = isWeekly ? WEEKLY_QUEST_DEFS : MONTHLY_QUEST_DEFS;
    const miles = isWeekly ? WEEKLY_MILESTONES : MONTHLY_MILESTONES;

    let totalGold = 0;
    let totalExp = 0;
    let count = 0;
    let lastCol = null;
    let lastSnap = null;

    for (const q of defs) {
      if ((bucket.metrics[q.metric] || 0) >= q.target && !bucket.claimed[q.id]) {
        const res = this.claimQuestReward(day, scope, q.id, false);
        totalGold += res.gold;
        totalExp += res.exp;
        count += 1;
        lastSnap = res.snapshot;
      }
    }
    const doneCount = defs.filter(q => (bucket.metrics[q.metric] || 0) >= q.target).length;
    for (const m of miles) {
      if (doneCount >= m.needDone && !bucket.claimed[m.id]) {
        const res = this.claimQuestReward(day, scope, m.id, true);
        totalGold += res.gold;
        totalExp += res.exp;
        count += 1;
        if (res.collectible) lastCol = res.collectible;
        lastSnap = res.snapshot;
      }
    }
    return count > 0 ? { snapshot: lastSnap, count, gold: totalGold, exp: totalExp, collectible: lastCol } : null;
  },
};

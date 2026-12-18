// ============================================================================
// npcTradeCatalog.js — Hệ Thống 5 Gian Hàng Chuyên Biệt Độc Quyền + Pet & Cổ Vật
//   1. Lê Bảo Khanh (khanh)        — Nhà nhân giống siuuuu cấp  (11 Nông sản + 11 Hạt giống)
//   2. Dược Sư Ngọc Như (healer)   — Nhà nổ học                 (10 loại Thuốc / Bình / Lọ)
//   3. Phạm Nguyễn Tuấn Anh        — Nhà ve chai chiến thuật    (14 Vật phẩm chiến đấu KHÔNG phải thuốc)
//   4. Trần Nguyễn Phú Trình       — Trùm môi giới ngôi sao     (10 Hero / Chức Vụ)
//   5. Thái Hồng Hiệp (hiep)       — Chuyên gia đồng nát        (26 Đồ Nội Thất Nhà Chính)
//   + Quản Gia Khiêm (maid)        — Chủ Trại Thú Cưng          (8 Thú Cưng Đồng Hành)
//   + Thủ Thư Ngọc Chung           — Nhà Giám Định Cổ Vật       (Thu mua 20 Cổ Vật trùng giá cao nhất)
// ============================================================================
import {
  CROPS,
  ROLES,
  PETS,
  PET_MAP,
  COMBAT_ITEMS,
  HOUSE_DECOR_ITEMS,
  HOUSE_DECOR_MAP,
  COLLECTIBLES,
  COLLECTIBLE_MAP,
  COLLECTIBLE_RARITIES,
  heroSpritePath,
} from './gameCatalog.js';
import { LIVE_GAME_CONFIG } from './liveConfig.js';

const CROP_MAP = Object.fromEntries(CROPS.map(c => [c.key, c]));
const COMBAT_MAP = Object.fromEntries(COMBAT_ITEMS.map(i => [i.code, i]));

// Phân tách rạch ròi 24 Vật phẩm Chiến đấu thành 2 nhóm KHÔNG TRÙNG NHAU:
//   - POTION_CODES (10 món): Thuốc, Bình, Lọ, Tiên dược -> Nhà nổ học (healer)
//   - TACTICAL_GEAR_CODES (14 món): Vật phẩm chiến đấu KHÔNG phải thuốc -> Nhà ve chai chiến thuật (tuananh)
export const POTION_CODES = [
  'empty_water_vial',
  'small_health_potion',
  'green_antidote',
  'sparkling_tonic',
  'orange_haste_vial',
  'health_jar',
  'frost_freeze_vial',
  'toxic_acid_flask',
  'blood_rage_flask',
  'angel_wings_elixir',
];

export const TACTICAL_GEAR_CODES = [
  'rusty_bronze_key',
  'iron_bear_trap',
  'piercing_arrow',
  'turtle_shell_shield',
  'iron_thorn_ring',
  'emerald_gold_ring',
  'crimson_fire_bomb',
  'true_sight_eye',
  'ancient_hint_scroll',
  'void_hourglass',
  'master_quill_ink',
  'espresso_shot',
  'spotted_mushroom',
  'mystery_pink_berry',
];

const POTION_SET = new Set(POTION_CODES);
const TACTICAL_SET = new Set(TACTICAL_GEAR_CODES);
const ALL_UNLOCKABLE_ROLES = Object.keys(ROLES).filter(r => r !== 'Farmer');

/** Giá mua thẳng Quả Nông Sản chín = 2x giá bán lẻ (đảm bảo trồng hạt lời hơn & 0% arbitrage!) */
export function getRipeCropBuyPrice(cropSpec) {
  return Math.max(2, Math.ceil((cropSpec?.sellPrice || 10) * 2.0));
}

/** Công thức tính cấp Tim thân thiết (1..5♥) từ tổng lần trò chuyện & giao dịch */
export function computeNpcHearts(rel) {
  const talk = Math.max(0, Number(rel?.talkCount || 0));
  const trade = Math.max(0, Number(rel?.tradeCount || 0));
  const score = talk + trade * 2;
  if (score >= 18) return 5;
  if (score >= 12) return 4;
  if (score >= 7) return 3;
  if (score >= 3) return 2;
  return 1;
}

export function getHeartModifiers(hearts = 1) {
  const h = Math.max(1, Math.min(5, Math.floor(hearts || 1)));
  const perBuy = LIVE_GAME_CONFIG?.rates?.npcHeartBuyDiscountPerHeart ?? 3;
  const perSell = LIVE_GAME_CONFIG?.rates?.npcHeartSellBonusPerHeart ?? 3;
  const buyDiscountPct = (h - 1) * perBuy;
  const sellBonusPct = (h - 1) * perSell;
  return { hearts: h, buyDiscountPct, sellBonusPct };
}

/** Hash tất định theo (day, npcId) để chọn Nhu Cầu Nóng Trong Ngày ổn định khi F5 */
function seededIndex(day, npcId, length) {
  if (!length) return 0;
  let hash = (Number(day) || 1) * 2654435761;
  for (let i = 0; i < npcId.length; i++) {
    hash = ((hash ^ npcId.charCodeAt(i)) * 16777619) >>> 0;
  }
  return hash % length;
}

// ============================================================================
// HỒ SƠ GIAO DỊCH 5 GIAN HÀNG CHÍNH + THÚ CƯNG + GIÁM ĐỊNH CỔ VẬT
// ============================================================================
export const NPC_TRADE_PROFILES = {
  // 1. BÁN NÔNG SẢN + HẠT GIỐNG (Nhà nhân giống siuuuu cấp)
  khanh: {
    npcId: 'khanh',
    shopName: 'Nhà Nhân Giống Siuuuu Cấp — Bảo Khanh',
    tagline: 'Độc Quyền 11 Hạt Giống & 11 Nông Sản Chín • Thu Mua Mọi Nông Sản Giá Cao Nhất',
    sellSells: {
      seeds: CROPS.map(c => c.key),
      crops: CROPS.map(c => c.key),
    },
    buyback: {
      allCropsBaseBonus: 0.15,
      specialtyCrops: { corn: 0.25, carrot: 0.25, tomato: 0.25, broccoli: 0.25, eggplant: 0.25, pumpkin: 0.22 },
      seedRate: 0.55,
      collectibleSets: { gourmet: 0.30 },
      hotCandidates: ['crop:corn', 'crop:carrot', 'crop:tomato', 'crop:broccoli', 'crop:eggplant', 'crop:pumpkin'],
    },
    quotes: {
      welcome: 'SIUUUU! Muốn mua hạt giống tự trồng hay quất luôn quả chín mang vào Hang? Ở đây có đủ 11 loại!',
      buyOk: 'Giống chuẩn siêu cấp VIP pro! Gieo xuống đất là mọc ầm ầm luôn!',
      sellOk: 'Nông sản tươi rói đạt chuẩn nhân giống! Cầm ngay đống Vàng nóng hổi nè!',
    },
  },

  // 2. BÁN THUỐC (Nhà nổ học)
  healer: {
    npcId: 'healer',
    shopName: 'Phòng Lab Nhà Nổ Học — Ngọc Như',
    tagline: 'Độc Quyền 10 Loại Thuốc, Bình Máu, Axit, Đóng Băng & Tiên Dược Hồi Sinh',
    sellSells: {
      items: POTION_CODES,
    },
    buyback: {
      combatCodeFilter: 'potions',
      combatFlatRate: 0.65,
      specialtyCrops: { berry: 0.25, broccoli: 0.22, beetroot: 0.25, watermelon: 0.22 },
      collectibleSets: { crystals: 0.25 },
      hotCandidates: ['crop:berry', 'crop:beetroot', 'crop:broccoli'],
    },
    quotes: {
      welcome: 'BÙM! Chào mừng tới phòng pha chế Nhà Nổ Học! Đủ 10 loại thuốc từ hồi máu, giải độc tới axit nổ banh xác!',
      buyOk: 'Cầm cẩn thận kẻo lắc mạnh quá nó nổ trong túi đồ nha! Chúc đánh Boss mượt mà!',
      sellOk: 'Nguyên liệu pha thuốc xịn quá! Mẻ sau đảm bảo nổ... à nhầm, hiệu nghiệm gấp đôi!',
    },
  },

  // 3. BÁN VẬT PHẨM CHIẾN ĐẤU KHÔNG PHẢI THUỐC (Nhà ve chai chiến thuật)
  tuananh: {
    npcId: 'tuananh',
    shopName: 'Kho Nhà Ve Chai Chiến Thuật — Tuấn Anh',
    tagline: 'Độc Quyền 14 Đồ Chiến Thuật Không Phải Thuốc: Bẫy, Tên, Khiên, Nhẫn, Bom, Cuộn Gợi Ý',
    sellSells: {
      items: TACTICAL_GEAR_CODES,
    },
    buyback: {
      combatCodeFilter: 'tactical',
      combatFlatRate: 0.68,
      collectibleIds: { music_box: 0.35 },
      collectibleSets: { relics: 0.30 },
      hotCandidates: ['collectible:map_scroll', 'collectible:music_box', 'collectible:key_brass'],
    },
    quotes: {
      welcome: 'Ai ve chai chiến thuật hôn! Bẫy gấu, khiên mai rùa, bom lửa, đồng hồ cát, bút mực thần — KHÔNG bán thuốc, chỉ bán đồ chơi xịn!',
      buyOk: 'Nhìn giống ve chai chứ vô Hang là gánh team cực khét luôn đó!',
      sellOk: 'Món đồ chiến thuật này còn ngon lành cành đào! Thu mua giá cao 68% liền tay!',
    },
  },

  // 4. BÁN HERO (Trùm môi giới ngôi sao)
  trinh: {
    npcId: 'trinh',
    shopName: 'Sàn Trùm Môi Giới Ngôi Sao — Phú Trình',
    tagline: 'Độc Quyền Chiêu Mộ Trọn Bộ 10 Hero Chiến Đấu (Xạ Thủ → Pháp Sư → Cơ Giáp Gundam)',
    sellSells: {
      roles: ALL_UNLOCKABLE_ROLES,
    },
    buyback: {
      specialtyCrops: { grape: 0.25, watermelon: 0.25, berry: 0.25, pumpkin: 0.20 },
      collectibleIds: { boba_matcha: 0.35, boba_taro: 0.35 },
      collectibleSets: { keepsakes: 0.25 },
      hotCandidates: ['crop:grape', 'crop:watermelon', 'crop:berry'],
    },
    quotes: {
      welcome: 'Chào sếp! Muốn ký hợp đồng với Sát Thủ, Pháp Sư hay siêu sao Cơ Giáp Gundam? Trùm môi giới lo từ A tới Z!',
      buyOk: 'Chốt kèo thành công! Ngôi sao mới đã sẵn sàng ra sân tỏa sáng trong Hang Động!',
      sellOk: 'Trái cây hảo hạng để đãi tiệc dàn sao Hero! Chuyển khoản Vàng ngay cho sếp!',
    },
  },

  // 5. BÁN NỘI THẤT (Chuyên gia đồng nát)
  hiep: {
    npcId: 'hiep',
    shopName: 'Xưởng Chuyên Gia Đồng Nát — Hồng Hiệp',
    tagline: 'Độc Quyền Trọn Bộ 26 Đồ Nội Thất Nhà Chính • Thu Mua Nội Thất Cũ Giá Cao 70%',
    sellSells: {
      decor: HOUSE_DECOR_ITEMS.map(d => d.key),
    },
    buyback: {
      decorRate: 0.70,
      specialtyCrops: { pumpkin: 0.22, beetroot: 0.22, potato: 0.22 },
      collectibleSets: { keepsakes: 0.25 },
      hotCandidates: ['crop:pumpkin', 'crop:potato', 'crop:beetroot'],
    },
    quotes: {
      welcome: 'Đồng nát nhưng toàn hàng tuyển! Đủ 26 món Giường, Sofa, Lò Sưởi, Đàn Piano, Thảm Hoàng Gia — tháo cũ bán lại tôi thu 70%!',
      buyOk: 'Hàng đẹp chuẩn chỉnh! Mang về Nhà Chính bấm [R] xoay góc rồi bài trí nhé!',
      sellOk: 'Chuyên gia đồng nát nhìn là mê! Thu mua lại tận 70% giá gốc cao nhất Làng Cổ luôn!',
    },
  },

  // PHỤ TRỢ 6: CHỦ TRẠI THÚ CƯNG (Độc quyền 8 Mèo & Chó)
  maid: {
    npcId: 'maid',
    shopName: 'Trại Thú Cưng Đồng Hành — Khiêm',
    tagline: 'Độc Quyền Trọn Bộ 8 Thú Cưng (4 Mèo + 4 Chó) Hỗ Trợ Vào Hang • Thu Mua Quả Tươi',
    sellSells: {
      pets: PETS.map(p => p.id),
    },
    buyback: {
      specialtyCrops: { carrot: 0.22, corn: 0.22, berry: 0.22, potato: 0.22 },
      collectibleIds: { teddy_bear: 0.30, seashell: 0.30, snow_globe: 0.30, music_box: 0.30 },
      hotCandidates: ['crop:carrot', 'crop:corn', 'crop:potato'],
    },
    quotes: {
      welcome: 'Cả 8 bé Mèo & Cún đều tụ họp ở đây nè! Nhận nuôi ngay để dắt bé vào Hang tung chiêu hỗ trợ nhé!',
      buyOk: 'Bé mừng rơn luôn kìa! Nhớ cho bé ăn nông sản trước khi vào Hang để bật ✨ HƯNG PHẤN nha!',
      sellOk: 'Quả tươi ngon quá, làm bữa phụ cho mấy bé thú cưng thì tuyệt vời!',
    },
  },

  // PHỤ TRỢ 7: NHÀ GIÁM ĐỊNH CỔ VẬT (Chuyên thu mua toàn bộ 20 Cổ Vật trùng lặp giá cao nhất)
  librarian: {
    npcId: 'librarian',
    shopName: 'Viện Giám Định Cổ Vật — Ngọc Chung',
    tagline: 'Thu Mua Toàn Bộ 20 Cổ Vật Trùng Lặp Giá Cao Nhất (+35%) • Luôn Giữ Lại 1 Bản Gốc',
    sellSells: {},
    buyback: {
      allCollectiblesBonus: 0.25,
      collectibleSets: { crystals: 0.35, relics: 0.35 },
      hotCandidates: ['collectible:shard_blue', 'collectible:cluster_green', 'collectible:key_brass', 'collectible:boba_matcha'],
    },
    quotes: {
      welcome: 'Bạn có Cổ Vật trùng lặp từ Hang Động hay Đền Ma Thuật? Mang sang đây tôi giám định thu mua giá cao nhất làng!',
      buyOk: 'Cảm ơn nhà sưu tầm!',
      sellOk: 'Cổ vật tuyệt phẩm! Viện giám định trả giá cao nhất Làng Cổ và luôn giữ lại 1 bản gốc cho bạn!',
    },
  },
};

/** Lấy món "🔥 Đang Cần (+40%)" hôm nay của 1 NPC theo số ngày trong game */
export function getNpcDailyHotDemand(npcId, day = 1) {
  const profile = NPC_TRADE_PROFILES[npcId];
  if (!profile?.buyback?.hotCandidates?.length) return null;
  const list = profile.buyback.hotCandidates;
  const key = list[seededIndex(day, npcId, list.length)];
  const hotPct = LIVE_GAME_CONFIG?.rates?.npcHotBonusPct ?? 40;
  if (key.startsWith('crop:')) {
    const c = CROP_MAP[key.slice(5)];
    if (!c) return null;
    return { itemKey: key, kind: 'crop', label: c.nameVi, icon: c.icon, bonusPct: hotPct };
  }
  if (key.startsWith('collectible:')) {
    const col = COLLECTIBLE_MAP[key.slice(12)];
    if (!col) return null;
    return { itemKey: key, kind: 'collectible', label: col.nameVi, icon: col.icon, bonusPct: hotPct };
  }
  return null;
}

/** Xây dựng danh sách hàng BÁN của 1 NPC (đã áp dụng giảm giá theo Tim ♥) */
export function getNpcBuyCatalog(npcId, hearts = 1) {
  const profile = NPC_TRADE_PROFILES[npcId];
  if (!profile) return [];
  const { buyDiscountPct } = getHeartModifiers(hearts);
  const mult = 1 - buyDiscountPct / 100;
  const applyPrice = (base) => (base <= 0 ? 0 : Math.max(1, Math.round(base * mult)));

  const offers = [];
  const s = profile.sellSells || {};

  // 1. Hạt giống
  for (const cropKey of s.seeds || []) {
    const c = CROP_MAP[cropKey];
    if (!c) continue;
    offers.push({
      uid: `seed:${c.key}`,
      kind: 'seed',
      targetKey: c.key,
      group: 'Hạt Giống',
      name: `Hạt ${c.nameVi}`,
      subtitle: `${c.hp} HP • Chín ${c.growSec}s • Thu hoạch bán ${c.sellPrice}G`,
      icon: c.seedIcon,
      basePrice: c.seedPrice,
      price: applyPrice(c.seedPrice),
      tag: 'HẠT',
    });
  }

  // 2. Nông sản chín mua trực tiếp (dùng mang vào Hang làm HP ngay!)
  for (const cropKey of s.crops || []) {
    const c = CROP_MAP[cropKey];
    if (!c) continue;
    const baseBuy = getRipeCropBuyPrice(c);
    offers.push({
      uid: `crop:${c.key}`,
      kind: 'crop',
      targetKey: c.key,
      group: 'Nông Sản Chín',
      name: `${c.nameVi} (Chín)`,
      subtitle: `Dùng ngay vào Hang: ${c.hp} HP • Tự trồng hạt rẻ hơn (${c.seedPrice}G)`,
      icon: c.icon,
      basePrice: baseBuy,
      price: applyPrice(baseBuy),
      tag: `${c.hp} HP`,
    });
  }

  // 3. Vật phẩm Hang Động (Thuốc hoặc Đồ chiến thuật)
  for (const code of s.items || []) {
    const it = COMBAT_MAP[code];
    if (!it) continue;
    offers.push({
      uid: `item:${it.code}`,
      kind: 'item',
      targetKey: it.code,
      group: POTION_SET.has(it.code) ? 'Thuốc & Dược' : 'Đồ Chiến Thuật',
      name: it.nameEn,
      subtitle: it.descVi || it.descEn,
      icon: it.icon,
      basePrice: it.price,
      price: applyPrice(it.price),
      tag: it.tier === 'SPlus' ? 'S+' : it.tier,
      tier: it.tier,
    });
  }

  // 4. Nội thất Nhà Chính (26 món, lọc theo danh mục phòng!)
  for (const decorKey of s.decor || []) {
    const d = HOUSE_DECOR_MAP[decorKey];
    if (!d) continue;
    const layerLabel = d.layer === 'wall' ? 'Treo tường' : (d.layer === 'rug' ? 'Thảm sàn' : 'Đặt sàn');
    offers.push({
      uid: `decor:${d.key}`,
      kind: 'decor',
      targetKey: d.key,
      group: d.category,
      name: d.nameVi,
      subtitle: `${d.category} • ${d.w}×${d.h} ô • ${layerLabel}${d.glow ? ' ✨' : ''}`,
      icon: d.icon,
      basePrice: d.price,
      price: applyPrice(d.price),
      tag: d.layer === 'wall' ? 'TƯỜNG' : (d.layer === 'rug' ? 'THẢM' : 'SÀN'),
    });
  }

  // 5. Thú Cưng Đồng Hành
  for (const petId of s.pets || []) {
    const p = PET_MAP[petId];
    if (!p) continue;
    offers.push({
      uid: `pet:${p.id}`,
      kind: 'pet',
      targetKey: p.id,
      group: p.species === 'cat' ? 'Mèo' : 'Cún',
      name: p.nameVi,
      subtitle: `${p.skillName}: ${p.activeShort}`,
      icon: p.icon,
      basePrice: p.price,
      price: applyPrice(p.price),
      tag: p.species === 'cat' ? 'MÈO' : 'CÚN',
    });
  }

  // 6. Hero / Chức Vụ Nhân Vật
  for (const roleId of s.roles || []) {
    const r = ROLES[roleId];
    if (!r) continue;
    offers.push({
      uid: `role:${r.id}`,
      kind: 'role',
      targetKey: r.id,
      group: r.attackStyle === 'ranged' ? 'Tầm Xa' : 'Cận Chiến',
      name: r.nameVi,
      subtitle: r.skillShort,
      icon: heroSpritePath(r.id, 'south'),
      basePrice: r.price,
      price: applyPrice(r.price),
      tag: r.attackStyle === 'ranged' ? 'TẦM XA' : 'CẬN CHIẾN',
    });
  }

  return offers;
}

/** Đếm số lượng khả dụng trong 2 kho tự do (Hotbar + Rương Gỗ) cho 1 itemId */
function countFreeStorageById(snapshot) {
  const counts = {};
  for (const slot of snapshot?.hotbarSlots || []) {
    if (!slot || !slot.id || slot.qty <= 0) continue;
    if (slot.id.startsWith('tool:')) continue;
    counts[slot.id] = (counts[slot.id] || 0) + slot.qty;
  }
  for (const row of snapshot?.chestItems || []) {
    if (!row || !row.id || row.qty <= 0) continue;
    if (row.id.startsWith('tool:')) continue;
    counts[row.id] = (counts[row.id] || 0) + row.qty;
  }
  return counts;
}

/**
 * Xây dựng danh sách vật phẩm người chơi ĐANG CÓ mà NPC này nhận THU MUA
 * (Sắp xếp ưu tiên: 🔥 Đang Cần -> ⭐ Chuyên Môn -> 📦 Thanh Lý)
 */
export function getNpcBuybackOffers(npcId, snapshot, hearts = 1, day = 1) {
  const profile = NPC_TRADE_PROFILES[npcId];
  if (!profile || !snapshot) return [];
  const bb = profile.buyback || {};
  const { sellBonusPct } = getHeartModifiers(hearts);
  const heartMult = 1 + sellBonusPct / 100;
  const hot = getNpcDailyHotDemand(npcId, day);
  const freeCounts = countFreeStorageById(snapshot);

  const list = [];

  // 1. Nông sản chín (`crop:*`)
  for (const c of CROPS) {
    const itemId = `crop:${c.key}`;
    const qty = freeCounts[itemId] || 0;
    if (qty <= 0) continue;
    const isHot = hot?.itemKey === itemId;
    const specBonus = bb.specialtyCrops?.[c.key] || 0;
    const baseBonus = bb.allCropsBaseBonus || 0;
    if (!isHot && specBonus <= 0 && baseBonus <= 0) continue;

    const hotBonus = (LIVE_GAME_CONFIG?.rates?.npcHotBonusPct ?? 40) / 100;
    const effBonus = isHot ? hotBonus : Math.max(specBonus, baseBonus);
    const unitPrice = Math.max(1, Math.round(c.sellPrice * (1 + effBonus) * heartMult));
    const totalPct = Math.round(((unitPrice / c.sellPrice) - 1) * 100);
    list.push({
      uid: itemId,
      kind: 'crop',
      itemId,
      targetKey: c.key,
      name: c.nameVi,
      icon: c.icon,
      qty,
      basePrice: c.sellPrice,
      unitPrice,
      badgeType: isHot ? 'hot' : (specBonus > 0 ? 'specialty' : 'normal'),
      badgeLabel: isHot ? `🔥 ĐANG CẦN (+${totalPct}%)` : `⭐ CHUYÊN MÔN (+${totalPct}%)`,
      priority: isHot ? 3 : (specBonus > 0 ? 2 : 1),
      note: `Giá Chợ Quê: ${c.sellPrice}G`,
    });
  }

  // 2. Cổ vật trùng lặp (`collectibles[id] > 1` -> luôn chừa lại 1 bản giữ Buff Bộ Sưu Tập!)
  const ownedCols = snapshot.collectibles || {};
  for (const col of COLLECTIBLES) {
    const totalOwned = ownedCols[col.id] || 0;
    const sellableQty = totalOwned - 1;
    if (sellableQty <= 0) continue;
    const key = `collectible:${col.id}`;
    const isHot = hot?.itemKey === key;
    const idBonus = bb.collectibleIds?.[col.id] || 0;
    const setBonus = bb.collectibleSets?.[col.setId] || 0;
    const allBonus = bb.allCollectiblesBonus || 0;
    if (!isHot && idBonus <= 0 && setBonus <= 0 && allBonus <= 0) continue;

    const rarityMeta = COLLECTIBLE_RARITIES[col.rarity] || COLLECTIBLE_RARITIES.common;
    const baseDup = rarityMeta.dupGold || 25;
    const hotBonus = (LIVE_GAME_CONFIG?.rates?.npcHotBonusPct ?? 40) / 100;
    const effBonus = isHot ? hotBonus : Math.max(idBonus, setBonus, allBonus);
    const unitPrice = Math.max(1, Math.round(baseDup * (1 + effBonus) * heartMult));
    const totalPct = Math.round(((unitPrice / baseDup) - 1) * 100);
    list.push({
      uid: key,
      kind: 'collectible',
      itemId: key,
      targetKey: col.id,
      name: `${col.nameVi} (Dư)`,
      icon: col.icon,
      qty: sellableQty,
      basePrice: baseDup,
      unitPrice,
      badgeType: isHot ? 'hot' : 'specialty',
      badgeLabel: isHot ? `🔥 ĐANG CẦN (+${totalPct}%)` : `💎 GIÁM ĐỊNH (+${totalPct}%)`,
      priority: isHot ? 3 : 2,
      note: `Giữ lại 1 bản trong Sách (${totalOwned} → còn 1)`,
    });
  }

  // 3. Nội thất dư (`decor:*`) — Anti-Arbitrage <= 75% giá mua gốc
  if (bb.decorRate > 0) {
    for (const d of HOUSE_DECOR_ITEMS) {
      const itemId = `decor:${d.key}`;
      const qty = freeCounts[itemId] || 0;
      if (qty <= 0) continue;
      const raw = Math.round(d.price * bb.decorRate * heartMult);
      const unitPrice = Math.max(1, Math.min(raw, Math.floor(d.price * 0.75)));
      const pct = Math.round((unitPrice / d.price) * 100);
      list.push({
        uid: itemId,
        kind: 'decor',
        itemId,
        targetKey: d.key,
        name: d.nameVi,
        icon: d.icon,
        qty,
        basePrice: d.price,
        unitPrice,
        badgeType: 'salvage',
        badgeLabel: `🪑 ĐỒNG NÁT (${pct}%)`,
        priority: 1,
        note: `Giá gốc: ${d.price}G`,
      });
    }
  }

  // 4. Vật phẩm Hang dư (`item:*`) — lọc đúng Thuốc (Nhà nổ học) hoặc Đồ Chiến Thuật (Nhà ve chai)
  if (bb.combatFlatRate > 0 || bb.combatTiers) {
    for (const it of COMBAT_ITEMS) {
      if (bb.combatCodeFilter === 'potions' && !POTION_SET.has(it.code)) continue;
      if (bb.combatCodeFilter === 'tactical' && !TACTICAL_SET.has(it.code)) continue;
      const rate = bb.combatFlatRate || bb.combatTiers?.[it.tier] || 0;
      if (!rate) continue;
      const itemId = `item:${it.code}`;
      const qty = freeCounts[itemId] || 0;
      if (qty <= 0) continue;
      const raw = Math.round(it.price * rate * heartMult);
      const unitPrice = Math.max(1, Math.min(raw, Math.floor(it.price * 0.75)));
      const pct = Math.round((unitPrice / it.price) * 100);
      list.push({
        uid: itemId,
        kind: 'item',
        itemId,
        targetKey: it.code,
        name: it.nameEn,
        icon: it.icon,
        qty,
        basePrice: it.price,
        unitPrice,
        badgeType: 'salvage',
        badgeLabel: bb.combatCodeFilter === 'potions' ? `🧪 THU THUỐC (${pct}%)` : `⚙️ VE CHAI (${pct}%)`,
        priority: 1,
        note: `Tier ${it.tier === 'SPlus' ? 'S+' : it.tier} • Gốc ${it.price}G`,
      });
    }
  }

  // 5. Hạt giống dư (`seed:*`) — Anti-Arbitrage <= 75% giá mua gốc
  if (bb.seedRate > 0) {
    for (const c of CROPS) {
      const itemId = `seed:${c.key}`;
      const qty = freeCounts[itemId] || 0;
      if (qty <= 0) continue;
      const raw = Math.round(c.seedPrice * bb.seedRate * heartMult);
      const unitPrice = Math.max(1, Math.min(raw, Math.floor(c.seedPrice * 0.75)));
      const pct = Math.round((unitPrice / c.seedPrice) * 100);
      list.push({
        uid: itemId,
        kind: 'seed',
        itemId,
        targetKey: c.key,
        name: `Hạt ${c.nameVi}`,
        icon: c.seedIcon,
        qty,
        basePrice: c.seedPrice,
        unitPrice,
        badgeType: 'salvage',
        badgeLabel: `🌱 THANH LÝ (${pct}%)`,
        priority: 0,
        note: `Giá mua: ${c.seedPrice}G`,
      });
    }
  }

  list.sort((a, b) => (b.priority - a.priority) || (b.unitPrice - a.unitPrice));
  return list;
}

// ============================================================================
// [MÔN 1: FRONT-END IN4529] Danh Mục Chuẩn Game Pixel2DST (Đồng bộ 100% với OOP C#)
// Gồm: 5 Nông sản Máu, 5 Role cân bằng, 24 Vật phẩm Tier D->SS (Tiếng Anh),
// 12 Chủng tộc Quái + Biến thể màu + Boss Rồng Đá, 10 Màn Multi-Wave & Từ điển Hiệu Ứng!
// ============================================================================

// 5 Nông sản chuẩn: ĐỒNG BỘ 100% CẢ 5 LOẠI đều có Gói Hạt Giống (seed_*.png) riêng để trồng,
// thu hoạch ra Quả/Củ (icon) riêng để mang vào Hang làm máu HP hoặc bán!
export const CROPS = [
  {
    key: 'carrot', nameEn: 'Carrot', nameVi: 'Cà Rốt', hp: 1, growSec: 15, seedPrice: 25, sellPrice: 30,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_carrot.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_carrot.png',
    growth: '/assets/TemplateObject/crops/carrot/growth_basic/carrot_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'tomato', nameEn: 'Tomato', nameVi: 'Cà Chua', hp: 2, growSec: 30, seedPrice: 60, sellPrice: 72,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_tomato.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_tomato.png',
    growth: '/assets/TemplateObject/crops/tomato/growth_basic/tomato_16x32_23frames.png',
    growthFrames: [0, 1, 3, 6, 9, 19], frameW: 16, frameH: 32,
  },
  {
    key: 'potato', nameEn: 'Potato', nameVi: 'Khoai Tây', hp: 3, growSec: 45, seedPrice: 120, sellPrice: 145,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_potato.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_potato.png',
    growth: '/assets/TemplateObject/crops/potato/growth_basic/potato_16x32_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 32,
  },
  {
    key: 'watermelon', nameEn: 'Watermelon', nameVi: 'Dưa Hấu', hp: 4, growSec: 60, seedPrice: 220, sellPrice: 265,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/fruit_watermelon.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_watermelon.png',
    growth: '/assets/TemplateObject/crops/watermelon/growth_basic/watermelon_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'pumpkin', nameEn: 'Pumpkin', nameVi: 'Bí Ngô', hp: 5, growSec: 90, seedPrice: 380, sellPrice: 450,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_pumpkin.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_pumpkin.png',
    growth: '/assets/TemplateObject/crops/pumpkin/growth_basic/pumpkin_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'corn', nameEn: 'Corn', nameVi: 'Ngô Vàng', hp: 1, growSec: 18, seedPrice: 30, sellPrice: 36,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_corn.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_corn.png',
    growth: '/assets/TemplateObject/crops/corn/growth_basic/corn_16x32_8frames.png',
    growthFrames: [0, 1, 2, 4, 5, 6, 7], frameW: 16, frameH: 32,
  },
  {
    key: 'broccoli', nameEn: 'Broccoli', nameVi: 'Bông Cải Xanh', hp: 2, growSec: 32, seedPrice: 70, sellPrice: 84,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_broccoli.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_broccoli.png',
    growth: '/assets/TemplateObject/crops/broccoli/growth_basic/broccoli_16x32_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5, 6], frameW: 16, frameH: 32,
  },
  {
    key: 'eggplant', nameEn: 'Eggplant', nameVi: 'Cà Tím', hp: 3, growSec: 50, seedPrice: 140, sellPrice: 170,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_eggplant.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_eggplant.png',
    growth: '/assets/TemplateObject/crops/eggplant/growth_basic/eggplant_16x32_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 32,
  },
  {
    key: 'berry', nameEn: 'Healing Berry', nameVi: 'Quả Mọng', hp: 4, growSec: 55, seedPrice: 200, sellPrice: 240,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_berry.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_berry.png',
    growth: '/assets/TemplateObject/crops/berry/growth_basic/berry_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'beetroot', nameEn: 'Iron Beet', nameVi: 'Củ Dền', hp: 5, growSec: 80, seedPrice: 320, sellPrice: 385,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_beetroot.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_beetroot.png',
    growth: '/assets/TemplateObject/crops/beetroot/growth_basic/beetroot_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'grape', nameEn: 'Mystic Grape', nameVi: 'Nho Tím', hp: 4, growSec: 65, seedPrice: 250, sellPrice: 300,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Icons/crop_grape.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_grape.png',
    growth: '/assets/TemplateObject/crops/grape/growth_basic/grape_18x32_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 18, frameH: 32,
  },
];

export const TOOL_ITEMS = {
  'tool:hoe':    { id: 'tool:hoe',    kind: 'tool', label: 'Cuốc Đất',   shortTag: 'CUỐC', icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_82.png' },
  'tool:water':  { id: 'tool:water',  kind: 'tool', label: 'Bình Tưới',  shortTag: 'TƯỚI', icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_83.png' },
  'tool:shovel': { id: 'tool:shovel', kind: 'tool', label: 'Xẻng Nhổ',   shortTag: 'XẺNG', icon: '/assets/TemplateObject/Icons/tool_shovel.png' },
  'tool:hammer': { id: 'tool:hammer', kind: 'tool', label: 'Búa Gỡ Đồ',  shortTag: 'BÚA',  icon: '/assets/TemplateObject/Icons/tool_hammer.png' },
};

// 26 Đồ Nội Thất & Trang Trí Bên Trong Nhà Chính (từ PackMoi/CozyInteriors, chuẩn tỷ lệ 16px*3 = 48px/ô!)
export const HOUSE_DECOR_ITEMS = [
  // Phòng Ngủ
  { key: 'bed_double_red',    nameVi: 'Giường Đôi Đỏ',       category: 'Phòng Ngủ',   price: 2400, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/bed_double_red.png',    icon: '/assets/HouseDecor/bed_double_red.png' },
  { key: 'bed_double_blue',   nameVi: 'Giường Đôi Xanh',     category: 'Phòng Ngủ',   price: 2400, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/bed_double_blue.png',   icon: '/assets/HouseDecor/bed_double_blue.png' },
  { key: 'bed_canopy_purple', nameVi: 'Giường Màn Tím',      category: 'Phòng Ngủ',   price: 4800, w: 2, h: 2, drawW: 2, drawH: 3, layer: 'floor', sprite: '/assets/HouseDecor/bed_canopy_purple.png', icon: '/assets/HouseDecor/bed_canopy_purple.png' },
  { key: 'nightstand_lamp',   nameVi: 'Tủ Đầu Giường Đèn',   category: 'Phòng Ngủ',   price: 1300, w: 1, h: 1, drawW: 1, drawH: 1, layer: 'floor', sprite: '/assets/HouseDecor/nightstand_lamp.png',   icon: '/assets/HouseDecor/nightstand_lamp.png', glow: { color: 'rgba(255, 214, 120, 0.34)', radius: 85 } },
  { key: 'wardrobe_oak',      nameVi: 'Tủ Quần Áo Gỗ Sồi',   category: 'Phòng Ngủ',   price: 2900, w: 2, h: 1, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/wardrobe_oak.png',      icon: '/assets/HouseDecor/wardrobe_oak.png' },
  // Phòng Khách
  { key: 'sofa_red',          nameVi: 'Ghế Sofa Đỏ',         category: 'Phòng Khách', price: 2300, w: 2, h: 1, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/sofa_red.png',          icon: '/assets/HouseDecor/sofa_red.png',
    rotSprites: ['/assets/HouseDecor/sofa_red.png', '/assets/HouseDecor/sofa_red_up.png'], rotLabels: ['Quay Xuống', 'Quay Lên'] },
  { key: 'sofa_blue',         nameVi: 'Ghế Sofa Xanh',       category: 'Phòng Khách', price: 2300, w: 2, h: 1, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/sofa_blue.png',         icon: '/assets/HouseDecor/sofa_blue.png',
    rotSprites: ['/assets/HouseDecor/sofa_blue.png', '/assets/HouseDecor/sofa_blue_up.png'], rotLabels: ['Quay Xuống', 'Quay Lên'] },
  { key: 'armchair_green',    nameVi: 'Ghế Bành Xanh',       category: 'Phòng Khách', price: 1150, w: 1, h: 1, drawW: 1, drawH: 1, layer: 'floor', sprite: '/assets/HouseDecor/armchair_green.png',    icon: '/assets/HouseDecor/armchair_green.png',
    rotSprites: ['/assets/HouseDecor/armchair_green.png', '/assets/HouseDecor/armchair_green_right.png', '/assets/HouseDecor/armchair_green_up.png', '/assets/HouseDecor/armchair_green_left.png'], rotLabels: ['Xuống', 'Phải', 'Lên', 'Trái'] },
  { key: 'table_oak_red',     nameVi: 'Bàn Ăn Khăn Đỏ',      category: 'Phòng Khách', price: 1950, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/table_oak_red.png',     icon: '/assets/HouseDecor/table_oak_red.png' },
  { key: 'table_round',       nameVi: 'Bàn Tròn Gỗ Sồi',     category: 'Phòng Khách', price: 1850, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/table_round.png',       icon: '/assets/HouseDecor/table_round.png' },
  { key: 'chair_oak',         nameVi: 'Ghế Gỗ Đệm Đỏ',       category: 'Phòng Khách', price: 800,  w: 1, h: 1, drawW: 1, drawH: 1, layer: 'floor', sprite: '/assets/HouseDecor/chair_oak.png',         icon: '/assets/HouseDecor/chair_oak.png',
    rotSprites: ['/assets/HouseDecor/chair_oak.png', '/assets/HouseDecor/chair_oak_right.png', '/assets/HouseDecor/chair_oak_up.png', '/assets/HouseDecor/chair_oak_left.png'], rotLabels: ['Xuống', 'Phải', 'Lên', 'Trái'] },
  // Thư Viện & Âm Nhạc
  { key: 'bookshelf_tall',    nameVi: 'Kệ Sách Cao',         category: 'Thư Viện',    price: 3100, w: 2, h: 1, drawW: 2, drawH: 3, layer: 'floor', sprite: '/assets/HouseDecor/bookshelf_tall.png',    icon: '/assets/HouseDecor/bookshelf_tall.png' },
  { key: 'desk_oak',          nameVi: 'Bàn Học Gỗ Sồi',      category: 'Thư Viện',    price: 2600, w: 2, h: 1, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/desk_oak.png',          icon: '/assets/HouseDecor/desk_oak.png' },
  { key: 'piano',             nameVi: 'Đàn Piano Cổ Điển',   category: 'Thư Viện',    price: 6000, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/piano.png',             icon: '/assets/HouseDecor/piano.png' },
  // Ánh Sáng & Lò Sưởi (Có Animation + Phát Sáng Ấm Ban Đêm!)
  { key: 'fireplace_brick',   nameVi: 'Lò Sưởi Gạch Ấm',     category: 'Ánh Sáng',    price: 7000, w: 3, h: 1, drawW: 3, drawH: 3, layer: 'floor', sprite: '/assets/HouseDecor/fireplace_brick.png',   icon: '/assets/HouseDecor/fireplace_brick_icon.png',   frames: 6, frameW: 48, frameH: 48, fps: 8,  glow: { color: 'rgba(255, 168, 72, 0.42)',  radius: 175 } },
  { key: 'floor_lamp',        nameVi: 'Đèn Đứng Phòng Khách', category: 'Ánh Sáng',   price: 1700, w: 1, h: 1, drawW: 1, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/floor_lamp.png',        icon: '/assets/HouseDecor/floor_lamp.png',             glow: { color: 'rgba(255, 224, 130, 0.36)', radius: 130 } },
  { key: 'candelabra_gold',   nameVi: 'Chân Nến Vàng',       category: 'Ánh Sáng',    price: 2750, w: 1, h: 1, drawW: 1, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/candelabra_gold.png',   icon: '/assets/HouseDecor/candelabra_gold_icon.png',   frames: 6, frameW: 16, frameH: 32, fps: 9,  glow: { color: 'rgba(255, 198, 96, 0.38)',  radius: 120 } },
  // Cây Cảnh & Phép Thuật
  { key: 'grandfather_clock', nameVi: 'Đồng Hồ Quả Lắc',     category: 'Trang Trí',   price: 3850, w: 1, h: 1, drawW: 1, drawH: 3, layer: 'floor', sprite: '/assets/HouseDecor/grandfather_clock.png', icon: '/assets/HouseDecor/grandfather_clock_icon.png', frames: 4, frameW: 16, frameH: 48, fps: 4 },
  { key: 'plant_fern',        nameVi: 'Chậu Cây Dương Xỉ',   category: 'Cây Cảnh',    price: 900,  w: 1, h: 1, drawW: 1, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/plant_fern.png',        icon: '/assets/HouseDecor/plant_fern.png' },
  { key: 'plant_flowers',     nameVi: 'Chậu Hoa Nhỏ',        category: 'Cây Cảnh',    price: 700,  w: 1, h: 1, drawW: 1, drawH: 1, layer: 'floor', sprite: '/assets/HouseDecor/plant_flowers.png',     icon: '/assets/HouseDecor/plant_flowers.png' },
  { key: 'cauldron_magic',    nameVi: 'Vạc Ma Thuật Sôi',    category: 'Phép Thuật',  price: 4600, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'floor', sprite: '/assets/HouseDecor/cauldron_magic.png',    icon: '/assets/HouseDecor/cauldron_magic_icon.png',    frames: 6, frameW: 32, frameH: 32, fps: 8,  glow: { color: 'rgba(134, 239, 172, 0.34)', radius: 130 } },
  // Thảm Sàn (Đi lên được + Đặt bàn ghế lên trên được! Thảm chữ nhật xoay ngang/dọc 90°)
  { key: 'rug_red',           nameVi: 'Thảm Đỏ Hoàng Gia',   category: 'Thảm Sàn',    price: 2350, w: 4, h: 3, drawW: 4, drawH: 3, layer: 'rug',   rotate90: true, sprite: '/assets/HouseDecor/rug_red.png', icon: '/assets/HouseDecor/rug_red.png' },
  { key: 'rug_blue_round',    nameVi: 'Thảm Tròn Xanh',      category: 'Thảm Sàn',    price: 1550, w: 2, h: 2, drawW: 2, drawH: 2, layer: 'rug',   sprite: '/assets/HouseDecor/rug_blue_round.png',    icon: '/assets/HouseDecor/rug_blue_round.png' },
  // Treo Tường (Treo lên tường gỗ phía Bắc!)
  { key: 'painting_castle',   nameVi: 'Tranh Lâu Đài',       category: 'Treo Tường',  price: 2050, w: 2, h: 1, drawW: 2, drawH: 1.5, layer: 'wall', sprite: '/assets/HouseDecor/painting_castle.png', icon: '/assets/HouseDecor/painting_castle.png' },
  { key: 'painting_night',    nameVi: 'Tranh Đêm Sao',       category: 'Treo Tường',  price: 2050, w: 2, h: 1, drawW: 2, drawH: 1.5, layer: 'wall', sprite: '/assets/HouseDecor/painting_night.png',  icon: '/assets/HouseDecor/painting_night.png' },
  { key: 'crossed_swords',    nameVi: 'Khiên & Kiếm Treo',   category: 'Treo Tường',  price: 2950, w: 2, h: 1, drawW: 2, drawH: 2,   layer: 'wall', sprite: '/assets/HouseDecor/crossed_swords.png',  icon: '/assets/HouseDecor/crossed_swords.png' },
];

export const HOUSE_DECOR_MAP = Object.fromEntries(HOUSE_DECOR_ITEMS.map(d => [d.key, d]));

/** Tra cứu thông tin hiển thị chuẩn cho mọi vật phẩm trong Hotbar 8 ô & Rương gỗ */
export function getInventoryItemMeta(itemId) {
  if (!itemId) return null;
  if (TOOL_ITEMS[itemId]) return TOOL_ITEMS[itemId];
  if (itemId.startsWith('crop:')) {
    const key = itemId.slice(5);
    const c = CROPS.find(x => x.key === key);
    if (!c) return null;
    return {
      id: itemId, kind: 'crop', cropKey: c.key,
      plantable: !c.requiresSeed, // Cà rốt, Cà chua, Khoai tây vừa trồng vừa đem đánh!
      battleFruit: true,
      label: c.nameVi, nameEn: c.nameEn,
      shortTag: c.requiresSeed ? 'QUẢ' : 'TRỒNG/HP',
      icon: c.icon, hp: c.hp,
    };
  }
  if (itemId.startsWith('seed:')) {
    const key = itemId.slice(5);
    const c = CROPS.find(x => x.key === key);
    if (!c) return null;
    return {
      id: itemId, kind: 'seed', cropKey: c.key,
      plantable: true, battleFruit: false,
      label: `Hạt ${c.nameVi}`, nameEn: `${c.nameEn} Seed`,
      shortTag: 'HẠT',
      icon: c.seedIcon, hp: c.hp,
    };
  }
  if (itemId.startsWith('item:')) {
    const code = itemId.slice(5);
    const it = COMBAT_ITEMS.find(x => x.code === code);
    if (!it) return null;
    return {
      id: itemId, kind: 'combat', itemCode: it.code,
      plantable: false, battleFruit: false,
      label: it.nameVi || it.nameEn, nameEn: it.nameEn, nameVi: it.nameVi || it.nameEn,
      shortTag: it.tier === 'SPlus' ? 'S+' : it.tier,
      tier: it.tier, icon: it.icon, descEn: it.descEn, descVi: it.descVi,
    };
  }
  if (itemId.startsWith('decor:')) {
    const key = itemId.slice(6);
    const d = HOUSE_DECOR_MAP[key];
    if (!d) return null;
    return {
      id: itemId, kind: 'decor', decorKey: d.key,
      plantable: false, battleFruit: false,
      label: d.nameVi, nameEn: d.nameVi,
      shortTag: d.layer === 'wall' ? 'TƯỜNG' : (d.layer === 'rug' ? 'THẢM' : 'NỘI THẤT'),
      icon: d.icon, decor: d,
    };
  }
  if (itemId.startsWith('col:')) {
    const key = itemId.slice(4);
    const c = COLLECTIBLE_MAP[key];
    if (!c) return null;
    return {
      id: itemId, kind: 'collectible', collectibleId: c.id,
      plantable: false, battleFruit: false,
      label: c.nameVi, nameEn: c.vocabWord,
      shortTag: 'CỔ VẬT',
      icon: c.icon, collectible: c, rarity: c.rarity,
    };
  }
  return null;
}

// ----------------------------------------------------------------------------
// 8 THÚ CƯNG ĐỒNG HÀNH (4 MÈO + 4 CHÓ) — ĐI THEO CHỦ & VÀO HANG HỖ TRỢ CHIẾN ĐẤU!
// Sprite sheet 64x96 (4 cột x 6 hàng @ 16x16):
//   row 0=walk_down, 1=walk_up, 2=walk_right, 3=walk_left, 4=idle, 5=sleep
// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// HỆ THỐNG SƯU TẬP CỔ VẬT (20 MÓN • 4 BỘ SƯU TẬP • GACHA + RỚT HANG + TRƯNG BÀY)
// ----------------------------------------------------------------------------
export const COLLECTIBLE_RARITIES = {
  common:    { id: 'common',    label: 'Thường',     color: '#94a3b8', bg: '#f1f5f9', border: '#64748b', glow: 'rgba(148, 163, 184, 0.35)', weight: 75,    dupGold: 25 },
  rare:      { id: 'rare',      label: 'Hiếm',       color: '#38bdf8', bg: '#e0f2fe', border: '#0284c7', glow: 'rgba(56, 189, 248, 0.45)',  weight: 23,    dupGold: 45 },
  epic:      { id: 'epic',      label: 'Sử Thi',     color: '#c084fc', bg: '#f3e8ff', border: '#9333ea', glow: 'rgba(192, 132, 252, 0.55)', weight: 1.995, dupGold: 75 },
  legendary: { id: 'legendary', label: 'Huyền Thoại', color: '#f59e0b', bg: '#fef3c7', border: '#d97706', glow: 'rgba(250, 204, 21, 0.65)',  weight: 0.005, dupGold: 130 },
};

export const COLLECTIBLE_SETS = [
  {
    id: 'crystals',
    nameVi: '🔮 Tinh Thể Ma Thuật',
    color: '#a855f7',
    buffShort: '+6 giây mỗi lượt ghép từ trong Hang Động',
    buffKey: 'extraSec',
    buffValue: 6,
  },
  {
    id: 'keepsakes',
    nameVi: '🏆 Kỷ Vật Làng Cổ',
    color: '#f59e0b',
    buffShort: '+20% Vàng thưởng khi chiến thắng Hang Động',
    buffKey: 'goldPct',
    buffValue: 0.2,
  },
  {
    id: 'relics',
    nameVi: '🗝️ Cổ Thư & Chìa Khóa',
    color: '#38bdf8',
    buffShort: '+1 Khiên Thánh khởi đầu mỗi trận Hang Động',
    buffKey: 'startShield',
    buffValue: 1,
  },
  {
    id: 'gourmet',
    nameVi: '🧁 Ẩm Thực Đặc Sản Làng',
    color: '#f472b6',
    buffShort: '+1 HP tối đa cho Quả Nông Sản #1 khi vào Hang',
    buffKey: 'firstCropHp',
    buffValue: 1,
  },
];

export const COLLECTIBLES = [
  // Bộ 1: Tinh Thể Ma Thuật
  { id: 'shard_blue',         setId: 'crystals',  rarity: 'common',    nameVi: 'Mảnh Pha Lê Lam',     icon: '/assets/Collectibles/shard_blue.png',         vocabWord: 'Crystal',   vocabMeaning: 'Pha lê, tinh thể',     lore: 'Mảnh tinh thể phát sáng dịu nhẹ nhặt được ở tầng nông Hang Động.' },
  { id: 'shard_red',          setId: 'crystals',  rarity: 'common',    nameVi: 'Mảnh Pha Lê Đỏ',      icon: '/assets/Collectibles/shard_red.png',          vocabWord: 'Crimson',   vocabMeaning: 'Màu đỏ thẫm',          lore: 'Ấm nóng như tàn lửa cổ đại trong Đền Ma Thuật.' },
  { id: 'cluster_green',      setId: 'crystals',  rarity: 'rare',      nameVi: 'Cụm Ngọc Lục Bảo',    icon: '/assets/Collectibles/cluster_green.png',      vocabWord: 'Emerald',   vocabMeaning: 'Ngọc lục bảo',         lore: 'Kết tinh năng lượng thiên nhiên của khu rừng nguyên sinh.' },
  { id: 'crystal_orb',        setId: 'crystals',  rarity: 'epic',      nameVi: 'Quả Cầu Tiên Tri',    icon: '/assets/Collectibles/crystal_orb.png',        vocabWord: 'Prophecy',  vocabMeaning: 'Lời tiên tri',         lore: 'Đặt trên bệ vàng, giúp soi tỏ từ vựng ẩn giấu trong sương mù.' },
  { id: 'floating_spellbook', setId: 'crystals',  rarity: 'legendary', nameVi: 'Sách Phép Lơ Lửng',   icon: '/assets/Collectibles/floating_spellbook.png', vocabWord: 'Grimoire',  vocabMeaning: 'Sách ma pháp cổ',      lore: 'Bảo vật tối thượng của Đền Cổ Ma Thuật, trang sách tự lật theo gió.' },
  // Bộ 2: Kỷ Vật Làng Cổ
  { id: 'seashell',           setId: 'keepsakes', rarity: 'common',    nameVi: 'Vỏ Sò Sông Cổ',       icon: '/assets/Collectibles/seashell.png',           vocabWord: 'Seashell',  vocabMeaning: 'Vỏ sò',                lore: 'Đưa lên tai sẽ nghe tiếng thác nước Làng Cổ rì rào.' },
  { id: 'teddy_bear',         setId: 'keepsakes', rarity: 'common',    nameVi: 'Gấu Bông Cổ Điển',    icon: '/assets/Collectibles/teddy_bear.png',         vocabWord: 'Souvenir',  vocabMeaning: 'Quà lưu niệm',         lore: 'Chú gấu bông khâu tay ấm áp từ tiệm lưu niệm đầu làng.' },
  { id: 'music_box',          setId: 'keepsakes', rarity: 'rare',      nameVi: 'Hộp Nhạc Làng Cổ',    icon: '/assets/Collectibles/music_box.png',          vocabWord: 'Lullaby',   vocabMeaning: 'Khúc hát ru',          lore: 'Do nhạc công Tuấn Anh lên dây cót, vang lên giai điệu êm đềm.' },
  { id: 'snow_globe',         setId: 'keepsakes', rarity: 'epic',      nameVi: 'Quả Cầu Tuyết',       icon: '/assets/Collectibles/snow_globe.png',         vocabWord: 'Blizzard',  vocabMeaning: 'Bão tuyết',            lore: 'Lắc nhẹ sẽ thấy bông tuyết rơi phủ kín ngôi làng tí hon bên trong.' },
  { id: 'golden_trophy',      setId: 'keepsakes', rarity: 'legendary', nameVi: 'Cúp Vàng Vinh Quang', icon: '/assets/Collectibles/golden_trophy.png',      vocabWord: 'Champion',  vocabMeaning: 'Nhà vô địch',          lore: 'Phần thưởng cao quý nhất dành cho bậc thầy từ vựng của thung lũng.' },
  // Bộ 3: Cổ Thư & Chìa Khóa Hang
  { id: 'key_brass',          setId: 'relics',    rarity: 'common',    nameVi: 'Chìa Khóa Đồng Cổ',   icon: '/assets/Collectibles/key_brass.png',          vocabWord: 'Padlock',   vocabMeaning: 'Ổ khóa',               lore: 'Chiếc chìa đồng nhuốm màu thời gian từng mở rương kho báu cũ.' },
  { id: 'key_gem_blue',       setId: 'relics',    rarity: 'common',    nameVi: 'Chìa Ngọc Lam',       icon: '/assets/Collectibles/key_gem_blue.png',       vocabWord: 'Sapphire',  vocabMeaning: 'Đá ngọc bích xanh',    lore: 'Nạm viên ngọc lam mát lạnh ở chuôi chìa.' },
  { id: 'map_scroll',         setId: 'relics',    rarity: 'rare',      nameVi: 'Bản Đồ Kho Báu',      icon: '/assets/Collectibles/map_scroll.png',         vocabWord: 'Compass',   vocabMeaning: 'La bàn',               lore: 'Ghi chép lối đi bí mật giữa Nông Trại, Làng Cổ và Hang Sâu.' },
  { id: 'diary_locked',       setId: 'relics',    rarity: 'epic',      nameVi: 'Nhật Ký Cổ Khóa',     icon: '/assets/Collectibles/diary_locked.png',       vocabWord: 'Chronicle', vocabMeaning: 'Biên niên sử',         lore: 'Cuốn nhật ký của trưởng làng đời đầu ghi lại truyền thuyết Rồng Đá.' },
  { id: 'rune_tablet',        setId: 'relics',    rarity: 'legendary', nameVi: 'Bia Cổ Ngữ Bay',      icon: '/assets/Collectibles/rune_tablet.png',        vocabWord: 'Artifact',  vocabMeaning: 'Cổ vật khảo cổ',       lore: 'Phiến đá khắc cổ ngữ phát ánh kim, bảo hộ chủ nhân khỏi sát thương.' },
  // Bộ 4: Ẩm Thực Đặc Sản Làng
  { id: 'boba_matcha',        setId: 'gourmet',   rarity: 'common',    nameVi: 'Trà Sữa Matcha',      icon: '/assets/Collectibles/boba_matcha.png',        vocabWord: 'Beverage',  vocabMeaning: 'Đồ uống, thức uống',   lore: 'Món bán chạy nhất Quán Cà Phê của Phú Trình mỗi buổi trưa.' },
  { id: 'boba_taro',          setId: 'gourmet',   rarity: 'common',    nameVi: 'Trà Sữa Khoai Môn',   icon: '/assets/Collectibles/boba_taro.png',          vocabWord: 'Velvet',    vocabMeaning: 'Mịn màng như nhung',   lore: 'Vị béo thơm màu tím mộng mơ được cả Làng Cổ yêu thích.' },
  { id: 'cake_strawberry',    setId: 'gourmet',   rarity: 'rare',      nameVi: 'Bánh Kem Dâu Tây',    icon: '/assets/Collectibles/cake_strawberry.png',    vocabWord: 'Dessert',   vocabMeaning: 'Món tráng miệng',      lore: 'Nướng bởi tiệm bánh Bảo Khanh bằng dâu tươi hái sáng sớm.' },
  { id: 'cake_redvelvet',     setId: 'gourmet',   rarity: 'epic',      nameVi: 'Bánh Red Velvet',     icon: '/assets/Collectibles/cake_redvelvet.png',     vocabWord: 'Delicacy',  vocabMeaning: 'Mỹ vị, đặc sản',       lore: 'Chiếc bánh thượng hạng chỉ ra lò vào những dịp lễ hội Làng Cổ.' },
  { id: 'cheese_blue',        setId: 'gourmet',   rarity: 'legendary', nameVi: 'Phô Mai Hoàng Gia',   icon: '/assets/Collectibles/cheese_blue.png',        vocabWord: 'Banquet',   vocabMeaning: 'Đại tiệc',             lore: 'Phô mai ủ lâu năm quý hiếm giúp tăng cường sinh lực dồi dào.' },
];

export const COLLECTIBLE_MAP = Object.fromEntries(COLLECTIBLES.map(c => [c.id, c]));

/** Tính tổng các Buff vĩnh viễn đang kích hoạt từ những Bộ Sưu Tập đã hoàn thành đủ 5/5 món */
export function getCollectionBonuses(collectiblesObj = {}) {
  const owned = collectiblesObj || {};
  const completedSetIds = [];
  const bonuses = { extraSec: 0, goldPct: 0, startShield: 0, firstCropHp: 0, completedSetIds, ownedUnique: 0, total: COLLECTIBLES.length };
  for (const c of COLLECTIBLES) {
    if ((owned[c.id] || 0) > 0) bonuses.ownedUnique += 1;
  }
  for (const set of COLLECTIBLE_SETS) {
    const items = COLLECTIBLES.filter(c => c.setId === set.id);
    if (items.length > 0 && items.every(c => (owned[c.id] || 0) > 0)) {
      completedSetIds.push(set.id);
      bonuses[set.buffKey] = (bonuses[set.buffKey] || 0) + set.buffValue;
    }
  }
  return bonuses;
}

export const PETS = [
  {
    id: 'cat_orange',
    species: 'cat',
    nameVi: 'Mèo Cam Mochi',
    title: 'Mèo Cào Nhanh Nhẹn',
    price: 0,
    accent: '#f97316',
    sheet: '/assets/Pets/cat_orange_sheet.png',
    icon: '/assets/Pets/cat_orange_icon.png',
    cry: 'Meow~ ♥',
    cooldown: 3,
    skillName: 'Cào Liên Hoàn',
    passiveShort: 'Mỗi Combo chẵn (x2, x4...) lao lên cào mục tiêu gây thêm +1 DMG xuyên né.',
    activeShort: 'Lao tới cào 2 nhát gây -2 DMG vào mục tiêu (Hồi 3 lượt).',
    vfxKey: 'double_slash',
  },
  {
    id: 'dog_tan',
    species: 'dog',
    nameVi: 'Cún Vàng Milo',
    title: 'Cún Y Tá Tận Tâm',
    price: 3500,
    accent: '#eab308',
    sheet: '/assets/Pets/dog_tan_sheet.png',
    icon: '/assets/Pets/dog_tan_icon.png',
    cry: 'Gâu gâu! ♥',
    cooldown: 3,
    skillName: 'Sủa Hồi Phục',
    passiveShort: 'Mỗi 2 từ đúng liên tiếp tự hồi +1 HP cho quả nông sản bị thương.',
    activeShort: 'Hồi ngay +2 HP & giải sạch Độc/Thiêu Đốt cho chủ (Hồi 3 lượt).',
    vfxKey: 'heal_aoe',
  },
  {
    id: 'cat_white',
    species: 'cat',
    nameVi: 'Mèo Trắng Bông',
    title: 'Mèo Đồng Hồ Thông Thái',
    price: 5000,
    accent: '#e2e8f0',
    sheet: '/assets/Pets/cat_white_sheet.png',
    icon: '/assets/Pets/cat_white_icon.png',
    cry: 'Mew~ ♪',
    cooldown: 3,
    skillName: 'Ngưng Đọng Thời Gian',
    passiveShort: 'Tự động cộng thêm +8 giây suy nghĩ cho mỗi lượt ghép từ trong Hang.',
    activeShort: 'Đóng băng đồng hồ lượt hiện tại & mở gợi ý nghĩa Tiếng Việt (Hồi 3 lượt).',
    vfxKey: 'snowflake_burst',
  },
  {
    id: 'dog_brown',
    species: 'dog',
    nameVi: 'Cún Nâu Rex',
    title: 'Cún Hộ Vệ Trung Thành',
    price: 6000,
    accent: '#b45309',
    sheet: '/assets/Pets/dog_brown_sheet.png',
    icon: '/assets/Pets/dog_brown_icon.png',
    cry: 'Gâu! 🛡️',
    cooldown: 3,
    skillName: 'Khiên Trung Thành',
    passiveShort: 'Khởi đầu mỗi đợt quái tặng chủ +1 Khiên Thánh đỡ 100% sát thương.',
    activeShort: 'Dựng ngay +1 Khiên Thánh & làm chậm mục tiêu +1 lượt (Hồi 3 lượt).',
    vfxKey: 'shield_block',
  },
  {
    id: 'cat_grey',
    species: 'cat',
    nameVi: 'Mèo Xám Luna',
    title: 'Mèo Chiêu Tài May Mắn',
    price: 7500,
    accent: '#94a3b8',
    sheet: '/assets/Pets/cat_grey_sheet.png',
    icon: '/assets/Pets/cat_grey_icon.png',
    cry: 'Nyaa~ 💰',
    cooldown: 3,
    skillName: 'Bắt Chuột Vàng',
    passiveShort: 'Tăng +35% Vàng thưởng khi thắng màn trong Hang Động.',
    activeShort: 'Lao tới cào -1 DMG vào mục tiêu & nhặt ngay +35G (Hồi 3 lượt).',
    vfxKey: 'coin_spin',
  },
  {
    id: 'dog_white',
    species: 'dog',
    nameVi: 'Cún Tuyết Shiro',
    title: 'Cún Băng Giá Bắc Cực',
    price: 8500,
    accent: '#38bdf8',
    sheet: '/assets/Pets/dog_white_sheet.png',
    icon: '/assets/Pets/dog_white_icon.png',
    cry: 'Gâu~ ❄️',
    cooldown: 3,
    skillName: 'Hơi Thở Băng Giá',
    passiveShort: 'Mỗi Combo chẵn phóng băng làm chậm mục tiêu thêm +1 lượt.',
    activeShort: 'Gây -1 DMG & Đóng Băng (+1 lượt chậm) TOÀN BỘ quái (Hồi 3 lượt).',
    vfxKey: 'ice_shatter',
  },
  {
    id: 'cat_black',
    species: 'cat',
    nameVi: 'Mèo Đen Kuro',
    title: 'Mèo Sát Thủ Bóng Đêm',
    price: 11000,
    accent: '#a855f7',
    sheet: '/assets/Pets/cat_black_sheet.png',
    icon: '/assets/Pets/cat_black_icon.png',
    cry: 'Purr... ⚡',
    cooldown: 3,
    skillName: 'Vuốt Xuyên Giáp',
    passiveShort: 'Tăng +25% tỷ lệ Chí Mạng (x2 DMG) cho mọi đòn đánh của chủ nhân.',
    activeShort: 'Phá sạch Giáp mục tiêu & gây -2 DMG xuyên kết giới (Hồi 3 lượt).',
    vfxKey: 'lightning_violet',
  },
  {
    id: 'dog_black',
    species: 'dog',
    nameVi: 'Hắc Khuyển Shadow',
    title: 'Chiến Khuyển Hắc Ám',
    price: 14000,
    accent: '#ef4444',
    sheet: '/assets/Pets/dog_black_sheet.png',
    icon: '/assets/Pets/dog_black_icon.png',
    cry: 'Grừừ! 🔥',
    cooldown: 4,
    skillName: 'Xé Toạc Bóng Đêm',
    passiveShort: 'Mỗi Combo chia hết cho 3 gây thêm -1 DMG lan lên TOÀN BỘ quái.',
    activeShort: 'Lao quét bóng tối gây -2 DMG lên TẤT CẢ quái trên sân (Hồi 4 lượt).',
    vfxKey: 'plasma_explosion',
  },
];

export const PET_MAP = Object.fromEntries(PETS.map(p => [p.id, p]));

export const ROLES = {
  Farmer: {
    id: 'Farmer', nameVi: 'Nông Dân', folder: 'Farmer 2/Farmer', price: 0,
    attackStyle: 'melee', walkFrames: 8,
    banned: [], favorite: 'corn',
    skillShort: 'Chọt giáo cận chiến. Bù Nhìn 2 HP, độc quyền +25% Vàng thưởng.',
    vfxKey: 'spear_thrust',
  },
  Ranger: {
    id: 'Ranger', nameVi: 'Xạ Thủ', folder: 'Archer 3/Archer', price: 4500,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['pumpkin'], favorite: 'carrot',
    skillShort: 'Bắn tên tầm xa bỏ qua Khiêu Khích & Quái Bay. +15% Crit/Cà Rốt, mở chữ đầu.',
    vfxKey: 'arrow_original',
  },
  Assassin: {
    id: 'Assassin', nameVi: 'Sát Thủ', folder: 'Assasin/Assasin', price: 6500,
    attackStyle: 'melee', walkFrames: 8,
    banned: ['watermelon'], maxPumpkins: 2, favorite: 'tomato',
    skillShort: 'Áp sát chém 2 nhát liên hoàn. Đòn đầu x2, né 30%, 10s Thần Tốc (+1 lượt).',
    vfxKey: 'double_slash',
  },
  Paladin: {
    id: 'Paladin', nameVi: 'Hộ Vệ', folder: 'Tanker/Tanker', price: 8500,
    attackStyle: 'melee', walkFrames: 8,
    banned: ['tomato'], favorite: 'pumpkin',
    skillShort: 'Lao tới chém kiếm vàng. Bí Ngô 6 HP, độc quyền Combo x2 dựng Khiên Thánh đỡ 100% & phản 1 DMG.',
    vfxKey: 'sword_gold',
  },
  Mage: {
    id: 'Mage', nameVi: 'Pháp Sư', folder: 'Mage/Mage', price: 11000,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['potato'], favorite: 'watermelon',
    skillShort: 'Phép tầm xa bỏ qua Khiêu Khích. 5 hệ (20%/hệ): Lửa, Điện, Thảo, Băng, Phép thuần.',
    vfxKey: 'arcane_missiles',
  },
  Trapper: {
    id: 'Trapper', nameVi: 'Thợ Săn Bẫy', folder: 'Trapper/Trapper', price: 5200,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['grape'], favorite: 'broccoli',
    skillShort: 'Nỏ bẫy tầm xa. Bẫy phá Taunt/kéo Quái Bay xuống đất, Combo chẵn choáng +1 lượt.',
    vfxKey: 'arrow_green',
  },
  Alchemist: {
    id: 'Alchemist', nameVi: 'Giả Kim Sư', folder: 'Alchemist/Alchemist', price: 7200,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['beetroot'], favorite: 'eggplant',
    skillShort: 'Ném lọ độc tầm xa. Gắn Axit (-1 HP/lượt); Combo ≥ 3 nổ lan Axit 1 DMG quái kế bên.',
    vfxKey: 'arcane_missiles_green',
  },
  Cleric: {
    id: 'Cleric', nameVi: 'Mục Sư', folder: 'Cleric/Cleric', price: 9000,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['carrot'], favorite: 'berry',
    skillShort: 'Tia sáng tầm xa. Độc quyền tự giải Độc/Cháy/Băng/Mù; Combo chẵn hồi +1 HP & +1T Miễn Nhiễm.',
    vfxKey: 'arcane_beam_gold',
  },
  Blacksmith: {
    id: 'Blacksmith', nameVi: 'Thợ Rèn', folder: 'Blacksmith/Blacksmith', price: 9500,
    attackStyle: 'melee', walkFrames: 8,
    banned: ['eggplant'], favorite: 'beetroot',
    skillShort: 'Nện búa cận chiến phá sạch Giáp (+2 DMG vào quái có Giáp). Combo chẵn rèn +1 DMG đòn kế tiếp.',
    vfxKey: 'ground_slam',
  },
  Bard: {
    id: 'Bard', nameVi: 'Nhạc Công', folder: 'Bard/bard', price: 12000,
    attackStyle: 'ranged', walkFrames: 8,
    banned: ['broccoli'], favorite: 'grape',
    skillShort: 'Sóng âm tầm xa. Độc quyền +10s mỗi lượt, mở nghĩa VN từ Combo x1 & +25% EXP.',
    vfxKey: 'arcane_missiles_pink',
  },
  Gundam: {
    id: 'Gundam', nameVi: 'Cơ Giáp Gundam', folder: 'Gundam/Gundam', price: 18000,
    attackStyle: 'ranged',
    banned: [], favorite: 'potato',
    skillShort: 'Súng Beam tầm xa xuyên Taunt/Bay. Combo chẵn: chém Đao Beam +1 DMG xuyên Giáp & +1 Khiên Năng Lượng!',
    vfxKey: 'arcane_beam_blue',
  },
};

export const ROLE_ULTIMATES = {
  Farmer: {
    domainTitle: 'HOÀNG KIM ĐỒNG LÚA',
    skillName: 'Mùa Màng Bội Thu',
    sealChar: '豐',
    style: 'golden',
    bgTop: '#2c1e07', bgBot: '#573b0c', accent: '#facc15', inkColor: '#fef08a',
    desc: 'Hồi +2 HP, vá Bù Nhìn (+2) & quét -2 DMG toàn sân!',
    banter: 'Ruộng vườn ta tự tay cày cuốc — đừng hòng phá hoại!',
  },
  Ranger: {
    domainTitle: 'RỪNG TIỄN NGÀN SAO',
    skillName: 'Mưa Tên Xuyên Thấu',
    sealChar: '箭',
    style: 'starlight',
    bgTop: '#071f1a', bgBot: '#103b31', accent: '#4ade80', inkColor: '#bbf7d0',
    desc: 'Bắn -3 DMG xuyên Taunt/Bay vào mục tiêu & -1 DMG toàn bộ quái khác!',
    banter: 'Mũi tên ta đã khóa mục tiêu — không gì thoát nổi!',
  },
  Assassin: {
    domainTitle: 'HƯ KHÔNG ẢNH SÁT',
    skillName: 'Ảnh Bộ Liên Trảm',
    sealChar: '斬',
    style: 'void_crimson',
    bgTop: '#09070d', bgBot: '#210a1a', accent: '#f43f5e', inkColor: '#fda4af',
    desc: 'Liên trảm -4 DMG xuyên Kết Giới vào mục tiêu & tặng +1 Khiên né đòn!',
    banter: 'Chỉ cần một chớp mắt là đủ kết liễu ngươi rồi!',
  },
  Paladin: {
    domainTitle: 'THÁNH ĐIỆN QUANG MINH',
    skillName: 'Pháo Đài Ánh Sáng',
    sealChar: '盾',
    style: 'holy_gold',
    bgTop: '#1e1909', bgBot: '#3d3010', accent: '#fde047', inkColor: '#fef9c3',
    desc: 'Dựng +2 Khiên Thánh, bật Phản Gai 2 lượt & quét -2 DMG toàn sân!',
    banter: 'Ánh sáng công lý sẽ che chở đồng đội ta!',
  },
  Mage: {
    domainTitle: 'HỌA QUYỂN NGŨ HÀNH',
    skillName: 'Ngũ Hành Phong Ấn',
    sealChar: '封',
    style: 'ink_scroll',
    bgTop: '#0f0a21', bgBot: '#1e1138', accent: '#c084fc', inkColor: '#f3e8ff',
    desc: 'Khai triển Họa Quyển Ngũ Hành: -3 DMG toàn sân + Thiêu Đốt & Đóng Băng +1L!',
    banter: 'Mở họa quyển — hãy chiêm ngưỡng ngũ hành đạo pháp!',
  },
  Trapper: {
    domainTitle: 'THIÊN LA ĐỊA VÕNG',
    skillName: 'Bẫy Sập Toàn Diện',
    sealChar: '縛',
    style: 'emerald_net',
    bgTop: '#0b1e12', bgBot: '#163822', accent: '#22c55e', inkColor: '#86efac',
    desc: 'Phá Taunt/Bay, Choáng +2L (+1L Boss) toàn bộ quái & -2 DMG toàn sân!',
    banter: 'Bước vào bẫy của ta rồi thì đừng mong chạy thoát!',
  },
  Alchemist: {
    domainTitle: 'VẠC ĐỘC HUYỀN VỰC',
    skillName: 'Đại Hồng Thủy Axit',
    sealChar: '蝕',
    style: 'toxic_mist',
    bgTop: '#081c10', bgBot: '#153b20', accent: '#84cc16', inkColor: '#d9f99d',
    desc: 'Gắn Axit vĩnh viễn toàn sân & nổ -2 DMG (-3 DMG nếu quái đã dính Axit)!',
    banter: 'Mẻ thuốc mới vừa sôi — để ta thử lên các ngươi!',
  },
  Cleric: {
    domainTitle: 'THIÊN ĐƯỜNG THÁNH QUANG',
    skillName: 'Thánh Quang Cứu Rỗi',
    sealChar: '光',
    style: 'celestial',
    bgTop: '#1c1a2e', bgBot: '#362e54', accent: '#fef08a', inkColor: '#ffffff',
    desc: 'Giải sạch bùa xấu, hồi +3 HP, +2L Miễn Nhiễm & quét -2 DMG toàn sân!',
    banter: 'Thánh quang soi rọi — bóng tối sẽ tan biến ngay thôi!',
  },
  Blacksmith: {
    domainTitle: 'LÒ RÈN HỎA NGỤC',
    skillName: 'Thiên Lôi Rèn Búa',
    sealChar: '破',
    style: 'forge_ember',
    bgTop: '#1f0c07', bgBot: '#45160c', accent: '#fb923c', inkColor: '#fed7aa',
    desc: 'Đập vỡ sạch 100% Giáp toàn sân & gây -3 DMG xuyên Kết Giới toàn sân!',
    banter: 'Giáp cứng mấy gặp búa rèn của ta cũng vỡ vụn!',
  },
  Bard: {
    domainTitle: 'NGÂN HÀ GIAI ĐIỆU',
    skillName: 'Khúc Khải Hoàn',
    sealChar: '樂',
    style: 'nebula_song',
    bgTop: '#1c0d29', bgBot: '#3b1554', accent: '#f472b6', inkColor: '#fbcfe8',
    desc: 'Đóng băng đồng hồ, mở nghĩa VN, hồi +1 HP, -2L hồi chiêu Pet & -2 DMG toàn sân!',
    banter: 'Lắng nghe khúc nhạc kết liễu của ta đi nào!',
  },
  Gundam: {
    domainTitle: 'KHÔNG GIAN NEWTYPE',
    skillName: 'Newtype Overdrive • Beam Cannon',
    sealChar: '機',
    style: 'newtype_cyan',
    bgTop: '#04122b', bgBot: '#0c2d5e', accent: '#38bdf8', inkColor: '#e0f2fe',
    desc: 'Kích hoạt Newtype: Dựng +1 Khiên Năng Lượng, phá sạch Giáp toàn sân & xả Pháo Beam -3 DMG toàn bộ quái!',
    banter: 'Hệ thống cơ giáp kích hoạt 100% — Đao Beam & Súng Beam sẵn sàng!',
  },
};

export const heroSpritePath = (roleId, dir = 'south-east') => {
  const r = ROLES[roleId] || ROLES.Farmer;
  return `/assets/Hero2D/${r.folder}/rotations/${dir}.png`;
};

export const heroWalkFramePath = (roleId, dir = 'south', frameIdx = 0) => {
  const r = ROLES[roleId] || ROLES.Farmer;
  if (!r.walkFrames) return null;
  const f = String(frameIdx % r.walkFrames).padStart(3, '0');
  return `/assets/Hero2D/${r.folder}/animations/Walking/${dir}/frame_${f}.png`;
};

// 24 Vật phẩm chiến đấu Tier D -> SS (có đủ mô tả tiếng Anh & tiếng Việt!)
export const COMBAT_ITEMS = [
  { code: 'empty_water_vial',    nameVi: 'Lọ Nước Rỗng',        nameEn: 'Empty Water Vial',    tier: 'D',     price: 180,  icon: '/assets/TemplateObject/Icons/vial_empty_water.png',            vfx: 'smoke_bomb',      descEn: '0 DMG, confuses enemy (+2s timer).', descVi: '0 DMG, làm quái ngơ ngác (+2 giây lượt hiện tại).' },
  { code: 'rusty_bronze_key',    nameVi: 'Chìa Đồng Gỉ',        nameEn: 'Rusty Bronze Key',    tier: 'D',     price: 320,  icon: '/assets/TemplateObject/Icons/key_rusty_bronze.png',            vfx: 'coin_spin',       descEn: 'Passive: Keep to earn +30G on Victory.', descVi: 'Nội tại: Giữ trong Túi Hang để nhận thêm +30G khi thắng màn.' },
  { code: 'small_health_potion', nameVi: 'Bình Máu Nhỏ',        nameEn: 'Small Health Potion', tier: 'C',     price: 420,  icon: '/assets/TemplateObject/Icons/potion_health_small.png',         vfx: 'heal_aoe',        descEn: 'Restores +1 HP to an injured crop.', descVi: 'Hồi +1 HP cho một quả nông sản đang bị thương.' },
  { code: 'espresso_shot',       nameVi: 'Cà Phê Espresso',     nameEn: 'Espresso Shot',       tier: 'C',     price: 600,  icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/coffee_espresso.png', vfx: 'charge_up', descEn: 'Adds +20s to current 60s word timer.', descVi: 'Tăng thêm +20 giây vào đồng hồ ghép từ lượt hiện tại.' },
  { code: 'spotted_mushroom',    nameVi: 'Nấm Đỏ Đốm',          nameEn: 'Spotted Mushroom',    tier: 'C',     price: 480,  icon: '/assets/TemplateObject/Icons/mushroom_red_spotted.png',        vfx: 'smoke_bomb',      descEn: '50% Heal +3 HP & x2 DMG; 50% Poison -1 HP.', descVi: '50% may mắn: Hồi +3 HP & x2 DMG đòn tới; 50% xui: tự trúng độc -1 HP.' },
  { code: 'mystery_pink_berry',  nameVi: 'Quả Hồng Bí Ẩn',      nameEn: 'Mystery Pink Berry',  tier: 'C',     price: 520,  icon: '/assets/TemplateObject/Icons/mystery_pink_fruit.png',          vfx: 'smoke_bomb',      descEn: 'Random effect: Heal, Bomb, Freeze, or Swap.', descVi: 'Hiệu ứng ngẫu nhiên: Hồi +2 HP, Nổ 1 DMG toàn sân, Đóng băng hoặc Đổi từ.' },
  { code: 'green_antidote',      nameVi: 'Thuốc Giải Độc Xanh', nameEn: 'Green Antidote',      tier: 'B',     price: 850,  icon: '/assets/TemplateObject/Icons/potion_antidote_green.png',       vfx: 'rain_blue',       descEn: 'Cures Poison/Burn & 2-turn debuff immunity.', descVi: 'Giải sạch Độc/Cháy/Băng/Mù & miễn nhiễm bùa xấu trong 2 lượt.' },
  { code: 'iron_bear_trap',      nameVi: 'Bẫy Gấu Sắt',         nameEn: 'Iron Bear Trap',      tier: 'B',     price: 980,  icon: '/assets/TemplateObject/Icons/bear_trap_iron.png',              vfx: 'ground_slam',     descEn: 'Disables Taunt & grounds Flying enemies.', descVi: 'Trói mục tiêu: tắt Khiêu Khích (Taunt) & kéo Quái Bay xuống đất.' },
  { code: 'true_sight_eye',      nameVi: 'Con Mắt Chân Thị',    nameEn: 'True Sight Eye',      tier: 'B',     price: 1050, icon: '/assets/TemplateObject/Icons/eyeball_true_sight.png',          vfx: 'arcane_beam_gold',descEn: 'Reveals Stealth Ghosts & clears Hidden Letters.', descVi: 'Ép toàn bộ Bóng Ma Tàng Hình hiện nguyên hình & xóa Ẩn chữ.' },
  { code: 'ancient_hint_scroll', nameVi: 'Cuộn Gợi Ý Cổ',       nameEn: 'Ancient Hint Scroll', tier: 'B',     price: 900,  icon: '/assets/TemplateObject/Icons/scroll_ancient_hint.png',         vfx: 'arcane_missiles', descEn: 'Auto-fills 1 next letter & shows VN meaning.', descVi: 'Tự động điền thêm 1 chữ cái đúng tiếp theo & mở nghĩa tiếng Việt.' },
  { code: 'sparkling_tonic',     nameVi: 'Nước Tăng Lực',       nameEn: 'Sparkling Tonic',     tier: 'B',     price: 1150, icon: '/assets/TemplateObject/Icons/bottle_sparkling_water.png',      vfx: 'heal_aoe',        descEn: 'Restores +1 HP & grants +1 Combo immediately.', descVi: 'Hồi +1 HP nông sản & cộng ngay +1 Combo.' },
  { code: 'orange_haste_vial',   nameVi: 'Lọ Tốc Hành Cam',     nameEn: 'Orange Haste Vial',   tier: 'B',     price: 1100, icon: '/assets/TemplateObject/Icons/potion_orange_haste.png',         vfx: 'charge_up',       descEn: 'Resets Assassin 10s Blitz & +10s turn time.', descVi: 'Làm mới nội tại 10s Thần Tốc của Sát Thủ & tăng +10 giây suy nghĩ.' },
  { code: 'health_jar',          nameVi: 'Hũ Máu Lớn',          nameEn: 'Health Jar',          tier: 'A',     price: 1600, icon: '/assets/TemplateObject/Icons/potion_health_jar.png',           vfx: 'heal_aoe',        descEn: 'Restores +3 HP to injured crops or Scarecrow.', descVi: 'Hồi +3 HP cho nông sản bị thương (vá đầy Bù Nhìn nếu là Nông Dân).' },
  { code: 'frost_freeze_vial',   nameVi: 'Lọ Đóng Băng',        nameEn: 'Frost Freeze Vial',   tier: 'A',     price: 1800, icon: '/assets/TemplateObject/Icons/potion_frost_freeze.png',         vfx: 'blizzard_vortex', descEn: 'Freezes all enemies: +2 turns (+1 for Boss).', descVi: 'Đóng băng toàn bộ quái trên sân: hoãn +2 lượt (+1 lượt với Boss).' },
  { code: 'piercing_arrow',      nameVi: 'Mũi Tên Phá Giáp',    nameEn: 'Piercing Arrow',      tier: 'A',     price: 1950, icon: '/assets/TemplateObject/Icons/arrow_piercing.png',              vfx: 'arrow_green',     descEn: 'Bypasses Taunt & shatters ALL Boss Armor!', descVi: 'Bỏ qua Khiêu Khích, phá sạch 100% Giáp mục tiêu & gây 2 DMG!' },
  { code: 'iron_thorn_ring',     nameVi: 'Nhẫn Gai Sắt',        nameEn: 'Iron Thorn Ring',     tier: 'A',     price: 1750, icon: '/assets/TemplateObject/Icons/ring_iron_thorn.png',             vfx: 'shield_block',    descEn: 'Reflects 2 DMG to attackers for 2 turns.', descVi: 'Dựng vòng gai phản lại 2 DMG vào quái tấn công trong 2 lượt.' },
  { code: 'toxic_acid_flask',    nameVi: 'Bình Axit Độc',       nameEn: 'Toxic Acid Flask',    tier: 'A',     price: 2000, icon: '/assets/TemplateObject/Icons/potion_toxic_acid.png',           vfx: 'toxic_puddle',    descEn: 'Permanent Acid: enemy loses 1 HP every turn.', descVi: 'Gắn Axit ăn mòn vĩnh viễn: mục tiêu mất 1 HP mỗi lượt tới khi chết.' },
  { code: 'turtle_shell_shield', nameVi: 'Khiên Mai Rùa',       nameEn: 'Turtle Shell Shield', tier: 'A',     price: 2200, icon: '/assets/TemplateObject/Icons/turtle_shell_shield.png',         vfx: 'shield_block',    descEn: 'Grants 2 Shield stacks blocking next 2 hits.', descVi: 'Tạo 2 tầng Khiên chặn 100% sát thương 2 đòn đánh tiếp theo.' },
  { code: 'crimson_fire_bomb',   nameVi: 'Bom Lửa Đỏ',          nameEn: 'Crimson Fire Bomb',   tier: 'S',     price: 3600, icon: '/assets/TemplateObject/Icons/bomb_crimson_orb.png',            vfx: 'nuke',            descEn: 'AoE Explosion dealing 2 DMG to ALL enemies!', descVi: 'Bom lửa AoE phát nổ gây 2 DMG lên TOÀN BỘ quái trên sân!' },
  { code: 'void_hourglass',      nameVi: 'Đồng Hồ Cát Hư Vô',   nameEn: 'Void Hourglass',      tier: 'S',     price: 3400, icon: '/assets/TemplateObject/Icons/potion_void_hourglass.png',       vfx: 'charge_up',       descEn: 'Freezes the 60s word timer for this turn!', descVi: 'Đóng băng tuyệt đối đồng hồ đếm ngược suốt lượt hiện tại!' },
  { code: 'emerald_gold_ring',   nameVi: 'Nhẫn Vàng Lục Bảo',   nameEn: 'Emerald Gold Ring',   tier: 'S',     price: 3200, icon: '/assets/TemplateObject/Icons/ring_emerald_gold.png',           vfx: 'coin_spin',       descEn: 'Doubles (x2) Gold & EXP rewards on Victory!', descVi: 'Nhân đôi (x2) toàn bộ Vàng và EXP thưởng khi chiến thắng màn!' },
  { code: 'blood_rage_flask',    nameVi: 'Bình Huyết Cuồng',    nameEn: 'Blood Rage Flask',    tier: 'SPlus', price: 4600, icon: '/assets/TemplateObject/Icons/flask_blood_rage.png',            vfx: 'lightning_pink',  descEn: 'Sacrifice 1 HP -> next attack deals x3 DMG!', descVi: 'Hy sinh 1 HP để đòn đánh kế tiếp bùng nổ sát thương x3 DMG!' },
  { code: 'master_quill_ink',    nameVi: 'Bút Lông Đại Sư',     nameEn: 'Master Quill & Ink',  tier: 'SPlus', price: 5200, icon: '/assets/TemplateObject/Icons/quill_ink_reveal.png',            vfx: 'arcane_missiles', descEn: 'Instantly solves 100% of word & Crits!', descVi: 'Tự giải đúng 100% từ vựng ngay lập tức & tung đòn Chí Mạng!' },
  { code: 'angel_wings_elixir',  nameVi: 'Tiên Dược Cánh Thần', nameEn: 'Angel Wings Elixir',  tier: 'SS',    price: 7500, icon: '/assets/TemplateObject/Icons/potion_angel_wings.png',          vfx: 'angel_revive',    descEn: 'Revives & heals ALL 3 crops 100% + cleanse!', descVi: 'Hồi sinh & hồi đầy 100% HP cả 3 quả nông sản + giải sạch mọi bùa xấu!' },
];

// Từ điển 24 Hiệu Ứng Buff / Debuff / Trạng Thái (100% đường dẫn PNG thật đã kiểm chứng — 0 ảnh lỗi!)
// Mỗi hiệu ứng gắn đầy đủ danh sách `sources` ({ kind: 'role' | 'item' | 'monster', id, note? }) để tra cứu trong Sách Bách Khoa!
export const EFFECT_GUIDE = [
  // --- TRANG 1: 12 BUFFS & ĐẶC TÍNH CHIẾN ĐẤU ---
  {
    key: 'shield', type: 'Buff', name: 'Holy / Shell Shield',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/defense_boost.png',
    desc: 'Chặn 100% sát thương đòn đánh tiếp theo (Khiên Thánh Hộ Vệ phản thêm 1 DMG).',
    sources: [
      { kind: 'role', id: 'Paladin', note: 'Combo x3' },
      { kind: 'role', id: 'Blacksmith', note: 'Combo chẵn (+1 Khiên)' },
      { kind: 'item', id: 'turtle_shell_shield', note: '+2 Khiên' },
      { kind: 'monster', id: 'slime-golden-hour', note: '1 Giáp' },
      { kind: 'monster', id: 'slime-arcane-violet', note: '1 Giáp Ma Pháp' },
      { kind: 'monster', id: 'cave_mimic', note: '1 Giáp (+40G)' },
      { kind: 'monster', id: 'crystal_golem', note: '2 Giáp Pha Lê' },
      { kind: 'monster', id: 'durian_king', note: '2 Giáp Gai (+55G)' },
      { kind: 'monster', id: 'stone_dragon_boss', note: 'Giáp 70%/35% HP' },
    ],
  },
  {
    key: 'atk_boost', type: 'Buff', name: 'Power Surge (x2/x3)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png',
    desc: 'Nhân sát thương đòn đánh kế tiếp (Blood Rage x3 / Mushroom x2 / Đòn đầu Sát Thủ).',
    sources: [
      { kind: 'role', id: 'Assassin', note: 'Đòn đầu Wave x2' },
      { kind: 'item', id: 'blood_rage_flask', note: 'x3 DMG' },
      { kind: 'item', id: 'spotted_mushroom', note: '50% x2 DMG' },
    ],
  },
  {
    key: 'crit_up', type: 'Buff', name: 'Eagle Crit (+15%)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/critical_boost.png',
    desc: 'Tăng +15% tỉ lệ nổ Chí Mạng Double Shot của Xạ Thủ theo mỗi quả Cà Rốt.',
    sources: [
      { kind: 'role', id: 'Ranger', note: '+15%/Cà Rốt' },
      { kind: 'item', id: 'master_quill_ink', note: 'Giải & Crit ngay' },
    ],
  },
  {
    key: 'swiftness', type: 'Buff', name: 'Blitz Speed (10s)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/swiftness.png',
    desc: 'Ám Sát Thần Tốc: giải đúng từ trong 10s được thưởng thêm +1 lượt đánh.',
    sources: [
      { kind: 'role', id: 'Assassin', note: 'Giải <=10s' },
      { kind: 'item', id: 'orange_haste_vial', note: 'Reset 10s Blitz' },
    ],
  },
  {
    key: 'regen', type: 'Buff', name: 'Nature Regen',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/regeneration.png',
    desc: 'Hồi máu nông sản (Nông Dân Combo x2, Pháp Sư hệ Thảo, vật phẩm hồi máu, hoặc Đom Đóm Wisp).',
    sources: [
      { kind: 'role', id: 'Farmer', note: 'Combo x2 (+1 HP)' },
      { kind: 'role', id: 'Mage', note: 'Hệ Thảo (+1 HP)' },
      { kind: 'role', id: 'Cleric', note: 'Combo chẵn (+1 HP)' },
      { kind: 'item', id: 'small_health_potion', note: '+1 HP' },
      { kind: 'item', id: 'sparkling_tonic', note: '+1 HP & Combo' },
      { kind: 'item', id: 'health_jar', note: '+3 HP' },
      { kind: 'item', id: 'spotted_mushroom', note: '50% +3 HP' },
      { kind: 'item', id: 'mystery_pink_berry', note: 'Ngẫu nhiên' },
      { kind: 'monster', id: 'wisp', note: 'Hồi đồng minh' },
      { kind: 'monster', id: 'slime-neon-pink', note: 'Hút máu' },
      { kind: 'monster', id: 'ghost-neon-pink', note: 'Hút hồn' },
    ],
  },
  {
    key: 'immunity', type: 'Buff', name: 'Antidote Resistance',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/negative_status_resistance.png',
    desc: 'Miễn nhiễm hoàn toàn Độc, Thiêu Đốt, Băng & Mù gợi ý trong 2 lượt.',
    sources: [
      { kind: 'role', id: 'Cleric', note: 'Combo chẵn (+1T)' },
      { kind: 'item', id: 'green_antidote', note: 'Miễn nhiễm 2 lượt' },
    ],
  },
  {
    key: 'element_boost', type: 'Buff', name: 'Five Elements Surge',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/element_boost.png',
    desc: 'Pháp Sư kích hoạt ngẫu nhiên 5 hệ (20%/hệ): Lửa, Điện, Thảo, Băng, Phép thuần.',
    sources: [
      { kind: 'role', id: 'Mage', note: 'Nội tại 5 hệ' },
    ],
  },
  {
    key: 'lucky_boost', type: 'Buff', name: 'Fortune Bonus (Gold)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/lucky_boost.png',
    desc: 'Tăng Vàng/EXP thưởng (Nông Dân +25%, Nhẫn Vàng Lục Bảo x2, Chìa Đồng +30G).',
    sources: [
      { kind: 'role', id: 'Farmer', note: '+25% Vàng' },
      { kind: 'role', id: 'Bard', note: '+20% Vàng & EXP' },
      { kind: 'item', id: 'emerald_gold_ring', note: 'x2 Vàng & EXP' },
      { kind: 'item', id: 'rusty_bronze_key', note: '+30G khi thắng' },
      { kind: 'monster', id: 'slime-golden-hour', note: 'Thưởng thêm Vàng' },
      { kind: 'monster', id: 'cave_mimic', note: 'Hạ thưởng +40G' },
      { kind: 'monster', id: 'goblin_thief', note: 'Hạ thưởng +25G' },
    ],
  },
  {
    key: 'thorns_buff', type: 'Buff', name: 'Thorn / Shock Guard',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/thorn_vine_spell.png',
    desc: 'Phản sát thương lại kẻ tấn công cận chiến (Iron Thorn Ring -2 DMG / Sứa Điện -1 DMG).',
    sources: [
      { kind: 'role', id: 'Blacksmith', note: 'Combo chẵn (1T)' },
      { kind: 'item', id: 'iron_thorn_ring', note: 'Phản 2 DMG (2T)' },
      { kind: 'monster', id: 'jellyfish', note: 'Phản 1 DMG' },
      { kind: 'monster', id: 'jellyfish-glacial-blue', note: 'Phản 1 DMG' },
      { kind: 'monster', id: 'aloe_vera_creature', note: 'Gai Nha Đam' },
      { kind: 'monster', id: 'durian_king', note: 'Vỏ Gai Phản 1 DMG' },
    ],
  },
  {
    key: 'divine_guard', type: 'Buff', name: 'Scarecrow / Angel',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/divine_protection_spell.png',
    desc: 'Bù Nhìn Rơm đỡ hộ 2 HP cho Nông Dân hoặc Thiên Thần hồi sinh 100% 3 quả.',
    sources: [
      { kind: 'role', id: 'Farmer', note: 'Bù Nhìn 2 HP' },
      { kind: 'item', id: 'angel_wings_elixir', note: 'Hồi sinh 100%' },
      { kind: 'item', id: 'health_jar', note: 'Vá Bù Nhìn' },
    ],
  },
  {
    key: 'taunt', type: 'Enemy', name: 'Taunt (Khiêu Khích)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/knockback_resistance.png',
    desc: 'Xương Kiếm Sĩ buộc đòn cận chiến đánh nó trước (Xạ Thủ/Pháp Sư xuyên qua).',
    sources: [
      { kind: 'monster', id: 'skeleton_swordsman', note: 'Khiêu Khích' },
    ],
  },
  {
    key: 'stealth', type: 'Enemy', name: 'Stealth (Tàng Hình)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/ghost_form_(physical_damage_immunity).png',
    desc: 'Bóng Ma tàng hình không thể chọn khi ⏱️ > 1. Dùng True Sight Eye hoặc Sét lan!',
    sources: [
      { kind: 'monster', id: 'ghost', note: 'Tàng Hình' },
      { kind: 'monster', id: 'ghost-glacial-blue', note: 'Tàng Hình' },
      { kind: 'monster', id: 'ghost-neon-pink', note: 'Tàng Hình' },
    ],
  },

  // --- TRANG 2: 12 DEBUFFS & NGUYÊN TỐ LỬA / BĂNG / ĐIỆN / ĐỘC ---
  {
    key: 'burning', type: 'Debuff', name: 'Burning (Thiêu Đốt)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/on_fire_(burning).png',
    desc: 'Lửa thiêu đốt gây -1 HP đầu lượt (Pháp Sư Cầu Lửa, Nấm Nổ, Boss Rồng Đá)!',
    sources: [
      { kind: 'role', id: 'Mage', note: 'Hệ Lửa (20%)' },
      { kind: 'monster', id: 'explosive_shroom', note: 'Nổ lửa AoE' },
      { kind: 'monster', id: 'flame_raven', note: 'Phóng cầu lửa' },
      { kind: 'monster', id: 'fire_worm_miniboss', note: 'Phun lửa & cắt 10s' },
      { kind: 'monster', id: 'stone_dragon_boss', note: 'Thổi Lửa' },
    ],
  },
  {
    key: 'frozen', type: 'Debuff', name: 'Frozen (Đóng Băng)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/frozen.png',
    desc: 'Đóng băng cứng toàn thân: hoãn +1/+2 lượt đánh của quái (Pháp Sư Băng / Frost Vial)!',
    sources: [
      { kind: 'role', id: 'Mage', note: 'Hệ Băng (+1T)' },
      { kind: 'item', id: 'frost_freeze_vial', note: 'Đóng băng toàn sân' },
      { kind: 'item', id: 'mystery_pink_berry', note: 'Ngẫu nhiên' },
    ],
  },
  {
    key: 'slowed', type: 'Debuff', name: 'Frost Chill (-5/10s)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/slowed.png',
    desc: 'Hơi lạnh băng giá từ Slime/Ếch/Ma Băng cắt -5s đến -10s lượt ghép từ kế tiếp!',
    sources: [
      { kind: 'monster', id: 'slime-glacial-blue', note: '-5s' },
      { kind: 'monster', id: 'frog-glacial-blue', note: '-10s' },
      { kind: 'monster', id: 'ghost-glacial-blue', note: '-10s' },
      { kind: 'monster', id: 'jellyfish-glacial-blue', note: '-10s' },
      { kind: 'monster', id: 'flying-skull-glacial-blue', note: '-10s' },
      { kind: 'monster', id: 'taro_spiral_monster', note: 'Xoáy -10s' },
    ],
  },
  {
    key: 'poison', type: 'Debuff', name: 'Poisoned (Trúng Độc)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/poisoned.png',
    desc: 'Trúng độc từ Nhện Hang / Slime Độc: mất -1 HP cuối lượt. Giải bằng Antidote!',
    sources: [
      { kind: 'monster', id: 'slime-toxic-green', note: 'Độc -1 HP' },
      { kind: 'monster', id: 'cave_spider', note: 'Cắn độc' },
      { kind: 'monster', id: 'cave_snake', note: 'Đánh 1T & cắn độc' },
      { kind: 'monster', id: 'flying-skull-toxic-green', note: 'Phun độc' },
      { kind: 'item', id: 'spotted_mushroom', note: '50% tự trúng độc' },
    ],
  },
  {
    key: 'acid', type: 'Debuff', name: 'Acid Bleed (-1/turn)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/poison_dagger.png',
    desc: 'Bình Axit ăn mòn vĩnh viễn -1 HP mỗi lượt lên quái cho tới khi bị tiêu diệt!',
    sources: [
      { kind: 'role', id: 'Alchemist', note: 'Mỗi đòn đánh' },
      { kind: 'item', id: 'toxic_acid_flask', note: '-1 HP mỗi lượt' },
    ],
  },
  {
    key: 'paralyzed', type: 'Debuff', name: 'Shocked (Sốc Điện)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/paralyzed.png',
    desc: 'Sét đánh lan giật tê liệt quái kế bên (-1 HP & ép Bóng Ma lộ hình ngay)!',
    sources: [
      { kind: 'role', id: 'Mage', note: 'Hệ Điện (20%)' },
    ],
  },
  {
    key: 'blind', type: 'Debuff', name: 'Blinded Clue',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/blinded.png',
    desc: 'Mắt Quỷ làm mờ gợi ý tiếng Việt 1 lượt. Bấm Gợi ý VN hoặc uống Antidote.',
    sources: [
      { kind: 'monster', id: 'eyeball', note: 'Bắn laser làm mờ' },
      { kind: 'monster', id: 'illusion_moth', note: 'Rắc phấn làm mờ' },
      { kind: 'monster', id: 'mango_butterfly', note: 'Phấn xoài mờ gợi ý' },
      { kind: 'monster', id: 'crystal_golem', note: 'Phản chiếu làm mờ' },
    ],
  },
  {
    key: 'hidden_char', type: 'Debuff', name: 'Shadow Confused',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/confused.png',
    desc: 'Pháp Sư Bóng Tối che ẩn 1 ký tự trên ô đáp án (vẫn giữ khung để tự đoán).',
    sources: [
      { kind: 'monster', id: 'shadow_mage', note: 'Ẩn 1 chữ cái' },
      { kind: 'monster', id: 'illusion_moth', note: 'Phấn ảo giác ẩn chữ' },
      { kind: 'monster', id: 'spore_mushroom', note: 'Bào tử ẩn chữ' },
      { kind: 'monster', id: 'flying-skull-arcane-violet', note: 'Ẩn 1 chữ cái' },
      { kind: 'monster', id: 'slime-arcane-violet', note: 'Slime Tím ẩn chữ' },
      { kind: 'monster', id: 'taro_spiral_monster', note: 'Thôi miên ẩn chữ' },
    ],
  },
  {
    key: 'stunned', type: 'Debuff', name: 'Bear Trap Stun',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/stunned.png',
    desc: 'Bị Bẫy Gấu Sắt trói chặt: vô hiệu hóa Khiêu Khích & kéo Quái Bay xuống đất!',
    sources: [
      { kind: 'role', id: 'Trapper', note: 'Phá Taunt/hạ Bay & Choáng' },
      { kind: 'item', id: 'iron_bear_trap', note: 'Phá Taunt & hạ Bay' },
    ],
  },
  {
    key: 'armor_break', type: 'Debuff', name: 'Armor Shattered',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/defense_down.png',
    desc: 'Phá vỡ Giáp Vàng / Giáp Nham Thạch Boss bằng Piercing Arrow hoặc Phép Thuần!',
    sources: [
      { kind: 'role', id: 'Blacksmith', note: 'Phá sạch Giáp (+1 DMG)' },
      { kind: 'item', id: 'piercing_arrow', note: 'Phá sạch Giáp' },
      { kind: 'role', id: 'Mage', note: 'Phép Thuần xuyên giáp' },
    ],
  },
  {
    key: 'cursed', type: 'Enemy', name: 'Boss Rage Curse',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/cursed_(disarmed+silenced).png',
    desc: 'Rồng Đá Cổ Đại dưới 40% HP nổi Cuồng Nộ: đánh mỗi lượt (1T) & cắt còn 30s!',
    sources: [
      { kind: 'monster', id: 'stone_dragon_boss', note: 'Cuồng Nộ <40% HP' },
    ],
  },
  {
    key: 'time_freeze', type: 'Buff', name: 'Void Time Freeze',
    icon: '/assets/Effect/BuffsAndDebuffs/Custom/void_hourglass.png',
    desc: 'Đồng Hồ Hư Không đóng băng tuyệt đối đồng hồ đếm ngược 60s suốt lượt hiện tại!',
    sources: [
      { kind: 'item', id: 'void_hourglass', note: 'Đóng băng 60s' },
    ],
  },

  // --- TRANG 3: 12 HIỆU ỨNG BỔ SUNG KHỚP TOÀN BỘ 10 ROLES, 24 ITEMS & 32 QUÁI ---
  {
    key: 'flying', type: 'Enemy', name: 'Airborne (Bay Lượn)',
    icon: '/assets/Effect/BuffsAndDebuffs/Custom/airborne_wings.png',
    desc: 'Quái bay trên không né 50% đòn cận chiến. Tầm xa (Xạ Thủ/Pháp Sư/Thợ Săn Bẫy) bắn trúng 100%!',
    sources: [
      { kind: 'monster', id: 'echo_bat', note: 'Bay & xáo chữ' },
      { kind: 'monster', id: 'flying-skull', note: 'Bay né 50%' },
      { kind: 'monster', id: 'flying-skull-glacial-blue', note: 'Bay băng -10s' },
      { kind: 'monster', id: 'flying-skull-toxic-green', note: 'Bay phun độc' },
      { kind: 'monster', id: 'flying-skull-arcane-violet', note: 'Bay ẩn chữ' },
      { kind: 'monster', id: 'illusion_moth', note: 'Bay ảo giác' },
      { kind: 'monster', id: 'flame_raven', note: 'Bay phun lửa' },
    ],
  },
  {
    key: 'rapid_strike', type: 'Enemy', name: 'Rapid Strike (Đánh 1T)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_speed_boost.png',
    desc: 'Quái tốc độ cực cao đánh mỗi lượt (⏱️ 1) liên tục gây áp lực HP!',
    sources: [
      { kind: 'monster', id: 'frog', note: 'Nhịp 1 lượt' },
      { kind: 'monster', id: 'goblin_thief', note: '1 lượt (+25G)' },
      { kind: 'monster', id: 'frog-glacial-blue', note: '1 lượt & -10s' },
      { kind: 'monster', id: 'cave_snake', note: '1 lượt & Độc' },
    ],
  },
  {
    key: 'lifesteal', type: 'Enemy', name: 'Soul Drain (Hút Máu)',
    icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/bleeding.png',
    desc: 'Quái hút sinh lực tự hồi +1 HP cho bản thân mỗi khi tấn công trúng Anh Hùng!',
    sources: [
      { kind: 'monster', id: 'slime-neon-pink', note: 'Hút +1 HP' },
      { kind: 'monster', id: 'ghost-neon-pink', note: 'Tàng hình & hút HP' },
    ],
  },
  {
    key: 'self_destruct', type: 'Enemy', name: 'Volatile Bomb (Tự Nổ AoE)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/fire_spell_2.png',
    desc: 'Hết đồng hồ sẽ lao tới tự nổ AoE gây 2 DMG lên cả 3 quả nông sản + Thiêu Đốt!',
    sources: [
      { kind: 'monster', id: 'explosive_shroom', note: 'Nổ 2 DMG AoE (3T)' },
    ],
  },
  {
    key: 'crystal_barrier', type: 'Enemy', name: 'Crystal Barrier (Kết Giới)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/fortify_spell.png',
    desc: 'Kết Giới Pha Lê giới hạn đòn đánh thường tối đa 1 DMG mỗi nhát (trừ xuyên giáp).',
    sources: [
      { kind: 'monster', id: 'crystal_golem', note: 'Tối đa 1 DMG/đòn' },
    ],
  },
  {
    key: 'pierce_scarecrow', type: 'Enemy', name: 'Pierce Guard (Xuyên Bù Nhìn)',
    icon: '/assets/Effect/BuffsAndDebuffs/Custom/pierce_scarecrow.png',
    desc: 'Đòn đánh xuyên thẳng qua Bù Nhìn Rơm của Nông Dân, trừ thẳng máu 3 quả!',
    sources: [
      { kind: 'monster', id: 'cave_snake', note: 'Cắn xuyên Bù Nhìn' },
      { kind: 'monster', id: 'eyeball', note: 'Laser xuyên Bù Nhìn' },
    ],
  },
  {
    key: 'shuffle_tiles', type: 'Debuff', name: 'Sonic Scramble (Xáo Khay Chữ)',
    icon: '/assets/Effect/BuffsAndDebuffs/Custom/sonic_scramble.png',
    desc: 'Sóng âm từ Dơi làm xáo trộn lại toàn bộ khay chữ cái tiếng Anh giữa lượt!',
    sources: [
      { kind: 'monster', id: 'echo_bat', note: 'Hú xáo khay chữ' },
      { kind: 'monster', id: 'mango_butterfly', note: 'Bay xáo khay chữ' },
    ],
  },
  {
    key: 'cleanse', type: 'Buff', name: 'Purifying Light (Thanh Tẩy)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/blinding_light_spell.png',
    desc: 'Giải sạch tức thì Độc, Thiêu Đốt, Lạnh, Mù gợi ý & Ẩn chữ trên Anh Hùng.',
    sources: [
      { kind: 'role', id: 'Cleric', note: 'Thanh tẩy mỗi đòn' },
      { kind: 'item', id: 'green_antidote', note: 'Giải bùa & miễn nhiễm' },
      { kind: 'item', id: 'angel_wings_elixir', note: 'Hồi sinh & giải bùa' },
    ],
  },
  {
    key: 'ballad_tempo', type: 'Buff', name: 'Tempo & EXP Surge (+Thời Gian)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/exp_boost.png',
    desc: 'Cộng thêm thời gian suy nghĩ mỗi lượt (+2s → +20s) và tăng EXP nhận được!',
    sources: [
      { kind: 'role', id: 'Bard', note: '+10s & +20% EXP' },
      { kind: 'item', id: 'espresso_shot', note: '+20 giây' },
      { kind: 'item', id: 'orange_haste_vial', note: '+10 giây' },
      { kind: 'item', id: 'empty_water_vial', note: '+2 giây' },
      { kind: 'item', id: 'emerald_gold_ring', note: 'x2 EXP khi thắng' },
    ],
  },
  {
    key: 'aoe_burst', type: 'Buff', name: 'AoE Shockwave (Nổ Lan Toàn Sân)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/lightning_spell.png',
    desc: 'Tung sát thương lan sang quái kế bên hoặc nổ sát thương toàn bộ sân đấu!',
    sources: [
      { kind: 'role', id: 'Bard', note: 'Combo x3 AoE 1 DMG' },
      { kind: 'role', id: 'Alchemist', note: 'Combo ≥ 3 nổ lan Axit' },
      { kind: 'role', id: 'Mage', note: 'Hệ Điện giật lan' },
      { kind: 'item', id: 'crimson_fire_bomb', note: '2 DMG toàn sân' },
      { kind: 'item', id: 'mystery_pink_berry', note: '25% nổ 1 DMG toàn sân' },
    ],
  },
  {
    key: 'true_sight', type: 'Buff', name: 'True Sight & Reveal (Thiên Nhãn)',
    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/glow.png',
    desc: 'Lộ diện Bóng Ma Tàng Hình, xóa Ẩn Chữ và tự động điền gợi ý ký tự tiếng Anh!',
    sources: [
      { kind: 'role', id: 'Ranger', note: 'Mở chữ cái đầu' },
      { kind: 'item', id: 'true_sight_eye', note: 'Lộ Bóng Ma & xóa Ẩn' },
      { kind: 'item', id: 'ancient_hint_scroll', note: 'Điền 1 chữ & nghĩa VN' },
      { kind: 'item', id: 'master_quill_ink', note: 'Giải 100% từ ngay' },
    ],
  },
  {
    key: 'evasion', type: 'Buff', name: 'Shadow Evasion (Né Đòn 30%)',
    icon: '/assets/Effect/BuffsAndDebuffs/Spells/counterspell.png',
    desc: 'Sát Thủ có 30% tỉ lệ né tránh hoàn toàn sát thương từ đòn đánh của quái vật!',
    sources: [
      { kind: 'role', id: 'Assassin', note: 'Nội tại 30% né đòn' },
    ],
  },
];

// ============================================================================
// HỆ THỐNG 5 CẤP QUÁI VẬT (SẮP XẾP TỪ THƯỜNG -> TRÙM SỬ THI) & RỚT VÀNG / EXP
// ============================================================================
export const MONSTER_TIERS = {
  1: { rank: 1, key: 'common',    label: 'Cấp 1 • Thường',      shortLabel: 'THƯỜNG',   stars: '★',     color: '#3f7a26', bg: '#e6f5d8', dropGold: 10,  dropExp: 6 },
  2: { rank: 2, key: 'elite',     label: 'Cấp 2 • Tinh Anh',    shortLabel: 'TINH ANH', stars: '★★',    color: '#0369a1', bg: '#dff2fe', dropGold: 22,  dropExp: 14 },
  3: { rank: 3, key: 'danger',    label: 'Cấp 3 • Hiểm Họa',    shortLabel: 'HIỂM HỌA', stars: '★★★',   color: '#7e22ce', bg: '#f3e8ff', dropGold: 40,  dropExp: 26 },
  4: { rank: 4, key: 'nightmare', label: 'Cấp 4 • Ác Mộng',     shortLabel: 'ÁC MỘNG',  stars: '★★★★',  color: '#c2410c', bg: '#ffedd5', dropGold: 65,  dropExp: 42 },
  5: { rank: 5, key: 'epic_boss', label: 'Cấp 5 • Trùm Sử Thi', shortLabel: 'SỬ THI',   stars: '★★★★★', color: '#b91c1c', bg: '#fee2e2', dropGold: 150, dropExp: 100 },
};

export function getMonsterTier(mobOrCode) {
  const def = typeof mobOrCode === 'string' ? MONSTER_DEFS[mobOrCode] : (MONSTER_DEFS[mobOrCode?.code] || mobOrCode);
  return MONSTER_TIERS[def?.rank || 1] || MONSTER_TIERS[1];
}

export function getMonsterRewards(mobOrCode) {
  const def = typeof mobOrCode === 'string' ? MONSTER_DEFS[mobOrCode] : (MONSTER_DEFS[mobOrCode?.code] || mobOrCode);
  const tier = getMonsterTier(def);
  const baseGold = def?.dropGold ?? tier.dropGold;
  const bonusGold = def?.goldBonus || 0;
  const exp = def?.dropExp ?? tier.dropExp;
  return { gold: baseGold + bonusGold, baseGold, bonusGold, exp, tier };
}

// Danh mục 38 Chủng tộc Quái & Biến thể Màu — ĐÃ SẮP XẾP THEO 5 CẤP QUÁI (Cấp 1 -> Cấp 5)!
// attackStyle: 'melee' (lao áp sát Hero tung đòn rồi bật về) | 'ranged' (đứng xa tụ lực & phóng đạn/tia/phép!)
export const MONSTER_DEFS = {
  // === CẤP 1: THƯỜNG (+10G • +6 EXP) ===
  slime:                { code: 'slime',                rank: 1, name: 'Slime Hang',        hp: 2, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 36, img: '/assets/Monster2D/Slime/slime.png',                 json: '/assets/Monster2D/Slime/slime.json',                 vfx: 'ground_slam',        skill: 'Quái cận chiến nhảy húc 1 DMG.', counter: 'Đánh thường bằng mọi chức vụ.' },
  frog:                 { code: 'frog',                 rank: 1, name: 'Ếch Đầm Lầy',       hp: 2, timer: 1, dmg: 1, attackStyle: 'melee',  hopArc: 52, img: '/assets/Monster2D/Frog/frog.png',                   json: '/assets/Monster2D/Frog/frog.json',                   vfx: 'sword_slash_green',  skill: 'Bật nhảy cận chiến cực nhanh — đánh mỗi lượt (⏱️ 1).', counter: 'Ưu tiên hạ trước hoặc dùng Frost Freeze.' },
  cave_spider:          { code: 'cave_spider',          rank: 1, name: 'Nhện Hang Độc',     hp: 2, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 22, poison: true, img: '/assets/Monster2D/cave_spider/cave_spider.png', vfx: 'sword_slash_green',  impactVfx: 'toxic_puddle', skill: 'Lao sát đất cắn gây Trúng Độc (-1 HP lượt sau).', counter: 'Dùng Green Antidote hoặc hạ nhanh.' },
  explosive_shroom:     { code: 'explosive_shroom',     rank: 1, name: 'Nấm Cảm Tử',        hp: 2, timer: 3, dmg: 2, attackStyle: 'melee',  hopArc: 28, bomb: true, burn: true, img: '/assets/Monster2D/explosive_shroom/explosive_shroom.png', vfx: 'small_explosion',    impactVfx: 'brazier', skill: 'Hết 3 lượt lao tới tự nổ lửa AoE gây 2 DMG + Thiêu Đốt!', counter: 'Dồn sát thương gỡ bom trước khi ⏱️ về 0.' },
  wisp:                 { code: 'wisp',                 rank: 1, name: 'Đom Đóm Hồi Sinh',  hp: 2, timer: 2, dmg: 0, attackStyle: 'ranged', healer: true, img: '/assets/Monster2D/Wisp/wisp.png',            json: '/assets/Monster2D/Wisp/wisp.json',                   vfx: 'arcane_missiles_gold', impactVfx: 'heal_aoe', skill: 'Bắn cầu ánh sáng hồi +1 HP cho đồng minh bị thương nặng nhất.', counter: 'Bắn tỉa hạ Đom Đóm đầu tiên!' },
  'slime-glacial-blue': { code: 'slime-glacial-blue',   rank: 1, name: 'Slime Băng',        hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 36, img: '/assets/Monster2D/Slime/slime-glacial-blue.png',    json: '/assets/Monster2D/Slime/slime-glacial-blue.json',    vfx: 'frost_nova_blue',    impactVfx: 'snowflake_burst', cutSec: 5, skill: 'Nhảy húc băng gây 1 DMG & cắt 5s lượt kế.', counter: 'Dùng Espresso Shot hoặc kết liễu nhanh.' },
  goblin_thief:         { code: 'goblin_thief',         rank: 1, name: 'Goblin Trộm Vàng',  hp: 3, timer: 1, dmg: 1, attackStyle: 'melee',  hopArc: 32, goldBonus: 25, img: '/assets/Monster2D/Goblin/goblin_thief.png', json: '/assets/Monster2D/Goblin/goblin_thief.json', vfx: 'sword_slash_green', impactVfx: 'coin_spin', skill: 'Lao tới đánh cực nhanh mỗi lượt (⏱️ 1) — hạ gục rơi thưởng thêm +25G!', counter: 'Hạ sớm trong 1–2 lượt hoặc bật Gai Phản / Khiên Thánh.' },
  chestnut_squirrel:    { code: 'chestnut_squirrel',    rank: 1, name: 'Sóc Hạt Dẻ',        hp: 2, timer: 1, dmg: 1, attackStyle: 'melee',  hopArc: 44, goldBonus: 18, img: '/assets/Monster2D/chestnut_squirrel_monster_32x32.png', vfx: 'sword_slash_green', impactVfx: 'coin_spin', skill: 'Bật nhảy thoăn thoắt đánh mỗi lượt (⏱️ 1) — hạ gục rơi thưởng thêm +18G!', counter: 'Hạ nhanh trong 1–2 lượt để gom Vàng thưởng.' },

  // === CẤP 2: TINH ANH (+22G • +14 EXP) ===
  ghost:                { code: 'ghost',                rank: 2, name: 'Bóng Ma Hang',      hp: 2, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 8,  trailColor: 'rgba(148,163,184,0.45)', stealth: true, img: '/assets/Monster2D/Ghost/ghost.png',          json: '/assets/Monster2D/Ghost/ghost.json',                 vfx: 'smoke_bomb',         impactVfx: 'double_slash', skill: 'Lướt tàng hình áp sát (không chọn được khi ⏱️ > 1).', counter: 'Chờ lộ diện (⏱️ 1), True Sight Eye, hoặc Sét lan.' },
  'slime-toxic-green':  { code: 'slime-toxic-green',    rank: 2, name: 'Slime Độc',         hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 36, poison: true, img: '/assets/Monster2D/Slime/slime-toxic-green.png', json: '/assets/Monster2D/Slime/slime-toxic-green.json', vfx: 'toxic_puddle',       skill: 'Nhảy phun độc gây 1 DMG + Trúng Độc (-1 HP lượt sau).', counter: 'Uống Green Antidote giải độc.' },
  'slime-neon-pink':    { code: 'slime-neon-pink',      rank: 2, name: 'Slime Hút Máu',     hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 36, lifesteal: true, img: '/assets/Monster2D/Slime/slime-neon-pink.png', json: '/assets/Monster2D/Slime/slime-neon-pink.json', vfx: 'sword_pink',         impactVfx: 'arcane_missiles_pink', skill: 'Nhảy cắn hút máu hồi +1 HP.', counter: 'Dồn Combo hạ dứt điểm trong 1–2 lượt.' },
  'slime-golden-hour':  { code: 'slime-golden-hour',    rank: 2, name: 'Slime Giáp Vàng',   hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 38, armor: 1, goldBonus: 20, img: '/assets/Monster2D/Slime/slime-golden-hour.png', json: '/assets/Monster2D/Slime/slime-golden-hour.json', vfx: 'ground_slam',        impactVfx: 'coin_spin', skill: 'Có 1 tầng Giáp Vàng; hạ xong rơi thưởng thêm +20G!', counter: 'Phá giáp bằng 1 đòn rồi dồn sát thương.' },
  'frog-glacial-blue':  { code: 'frog-glacial-blue',    rank: 2, name: 'Ếch Băng Tốc',      hp: 3, timer: 1, dmg: 1, attackStyle: 'melee',  hopArc: 52, cutSec: 10, img: '/assets/Monster2D/Frog/frog-glacial-blue.png', json: '/assets/Monster2D/Frog/frog-glacial-blue.json', vfx: 'sword_slash_blue',   impactVfx: 'ice_spikes', skill: 'Bật nhảy đánh mỗi lượt (⏱️ 1) & cắt 10s lượt kế.', counter: 'Dùng Iron Thorn Ring phản 2 DMG hoặc hạ sớm.' },
  skeleton_swordsman:   { code: 'skeleton_swordsman',   rank: 2, name: 'Xương Kiếm Sĩ',     hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 12, taunt: true, img: '/assets/Monster2D/skeleton_swordsman/idle.png', vfx: 'sword_slash_blue',   skill: 'Khiêu Khích (Taunt) lao tới chém cận chiến.', counter: 'Dùng Xạ Thủ/Pháp Sư bắn xuyên hoặc Iron Bear Trap.' },
  echo_bat:             { code: 'echo_bat',             rank: 2, name: 'Dơi Sóng Âm',       hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, shuffleTiles: true, img: '/assets/Monster2D/Bat/bat.png', json: '/assets/Monster2D/Bat/bat.json', vfx: 'arcane_beam_pink', impactVfx: 'thunderclap', skill: 'Bay né 50% cận chiến & hú sóng âm xáo trộn lại khay chữ cái!', counter: 'Thợ Săn Bẫy kéo xuống đất, Xạ Thủ/Pháp Sư bắn xuyên bay.' },
  cave_snake:           { code: 'cave_snake',           rank: 2, name: 'Rắn Hang Độc',      hp: 3, timer: 1, dmg: 1, attackStyle: 'melee',  hopArc: 12, poison: true, pierceScarecrow: true, img: '/assets/Monster2D/Snake/snake.png', json: '/assets/Monster2D/Snake/snake.json', vfx: 'sword_slash_green', impactVfx: 'toxic_puddle', skill: 'Trườn cực nhanh đánh mỗi lượt (⏱️ 1), cắn xuyên Bù Nhìn & gây Độc!', counter: 'Mục Sư thanh tẩy, Green Antidote hoặc hạ sớm.' },
  spore_mushroom:       { code: 'spore_mushroom',       rank: 2, name: 'Nấm Bào Tử Ngủ',    hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', hideChar: true, poison: true, img: '/assets/Monster2D/Mushroom/spore_mushroom.png', json: '/assets/Monster2D/Mushroom/spore_mushroom.json', vfx: 'arcane_missiles_green', impactVfx: 'smoke_bomb', skill: 'Phun bào tử tầm xa vừa gây Trúng Độc vừa che ẩn 1 chữ cái trên ô đáp án!', counter: 'Mục Sư thanh tẩy, Green Antidote hoặc True Sight Eye.' },
  aloe_vera_creature:   { code: 'aloe_vera_creature',   rank: 2, name: 'Quái Nha Đam',      hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 22, thorns: true, lifesteal: true, img: '/assets/Monster2D/aloe_vera_creature_32x32.png', vfx: 'sword_slash_green', impactVfx: 'heal_aoe', skill: 'Gai nha đam Phản Sát Thương (-1 HP cận chiến) & hút sinh lực tự hồi +1 HP!', counter: 'Dùng Role tầm xa (Xạ Thủ/Pháp Sư) hoặc Khiên Thánh Hộ Vệ.' },
  mango_butterfly:      { code: 'mango_butterfly',      rank: 2, name: 'Bướm Xoài Ảo Ảnh',  hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, blind: true, shuffleTiles: true, img: '/assets/Monster2D/mango_butterfly_32x32.png', vfx: 'arcane_missiles_gold', impactVfx: 'smoke_bomb', skill: 'Bay né 50% cận chiến, rắc phấn xoài làm mờ gợi ý & xáo trộn khay chữ cái!', counter: 'Thợ Săn Bẫy kéo xuống đất, Xạ Thủ bắn tầm xa hoặc Mục Sư thanh tẩy.' },

  // === CẤP 3: HIỂM HỌA (+40G • +26 EXP) ===
  jellyfish:            { code: 'jellyfish',            rank: 3, name: 'Sứa Điện',          hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', thorns: true, img: '/assets/Monster2D/Jellyfish/jellyfish.png',  json: '/assets/Monster2D/Jellyfish/jellyfish.json',         vfx: 'arcane_beam_blue',   impactVfx: 'zap_hit', skill: 'Phóng tia điện tầm xa & Phản Sốc Điện (-1 HP cận chiến).', counter: 'Xạ Thủ/Pháp Sư đánh xa hoặc Khiên Thánh Hộ Vệ.' },
  eyeball:              { code: 'eyeball',              rank: 3, name: 'Mắt Quỷ',           hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', blind: true, pierceScarecrow: true, img: '/assets/Monster2D/Eye/eyeball.png', json: '/assets/Monster2D/Eye/eyeball.json', vfx: 'arcane_beam',        impactVfx: 'implosion', skill: 'Bắn tia laser tầm xa xuyên Bù Nhìn & làm mờ gợi ý 1 lượt.', counter: 'Uống Antidote hoặc bấm nút Gợi ý VN [H].' },
  'flying-skull':       { code: 'flying-skull',         rank: 3, name: 'Đầu Lâu Bay',       hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, img: '/assets/Monster2D/Skull/flying-skull.png',   json: '/assets/Monster2D/Skull/flying-skull.json',          vfx: 'meteor',             impactVfx: 'small_explosion', skill: 'Trên không phóng thiên thạch (né 50% cận chiến).', counter: 'Xạ Thủ/Pháp Sư bắn trúng 100%, hoặc Iron Bear Trap.' },
  'flying-skull-glacial-blue': { code: 'flying-skull-glacial-blue', rank: 3, name: 'Đầu Lâu Băng', hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, cutSec: 10, img: '/assets/Monster2D/Skull/flying-skull-glacial-blue.png', json: '/assets/Monster2D/Skull/flying-skull-glacial-blue.json', vfx: 'meteor_blue',        impactVfx: 'icicle_fall', skill: 'Bay phóng thiên thạch băng & cắt 10s.', counter: 'Dùng Xạ Thủ, Pháp Sư hoặc Bear Trap.' },
  'ghost-glacial-blue': { code: 'ghost-glacial-blue',   rank: 3, name: 'Bóng Ma Băng',      hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 8,  trailColor: 'rgba(56,189,248,0.45)',  stealth: true, cutSec: 10, img: '/assets/Monster2D/Ghost/ghost-glacial-blue.png', json: '/assets/Monster2D/Ghost/ghost-glacial-blue.json', vfx: 'frost_breath',       impactVfx: 'ice_shatter', skill: 'Lướt tàng hình áp sát & cắt 10s khi tấn công.', counter: 'Dùng True Sight Eye ép hiện hình.' },
  'ghost-neon-pink':    { code: 'ghost-neon-pink',      rank: 3, name: 'Bóng Ma Hút Hồn',   hp: 3, timer: 2, dmg: 1, attackStyle: 'melee',  hopArc: 8,  trailColor: 'rgba(244,114,182,0.45)', stealth: true, lifesteal: true, img: '/assets/Monster2D/Ghost/ghost-neon-pink.png', json: '/assets/Monster2D/Ghost/ghost-neon-pink.json', vfx: 'sword_pink',         impactVfx: 'arcane_missiles_pink', skill: 'Lướt tàng hình áp sát & hút máu hồi +1 HP.', counter: 'Dùng True Sight Eye rồi dồn sát thương.' },
  illusion_moth:        { code: 'illusion_moth',        rank: 3, name: 'Bướm Ảo Giác',      hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, blind: true, hideChar: true, img: '/assets/Monster2D/Moth/butterfly.png', json: '/assets/Monster2D/Moth/butterfly.json', vfx: 'arcane_missiles_pink', impactVfx: 'smoke_bomb', skill: 'Bay rắc phấn ảo giác vừa làm mờ gợi ý VN vừa ẩn 1 chữ cái!', counter: 'Mục Sư giải sạch bùa, True Sight Eye hoặc Thợ Săn Bẫy.' },
  flame_raven:          { code: 'flame_raven',          rank: 3, name: 'Quạ Lửa Hang',      hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, burn: true, img: '/assets/Monster2D/Raven/bird.png', json: '/assets/Monster2D/Raven/bird.json', vfx: 'fireball', impactVfx: 'brazier', skill: 'Bay né 50% cận chiến & phóng cầu lửa gây Thiêu Đốt (-1 HP lượt sau).', counter: 'Thợ Săn Bẫy, Xạ Thủ hoặc Mục Sư dập lửa.' },
  'slime-arcane-violet':{ code: 'slime-arcane-violet',  rank: 3, name: 'Slime Ma Pháp Tím', hp: 3, timer: 2, dmg: 1, attackStyle: 'ranged', armor: 1, hideChar: true, img: '/assets/Monster2D/Slime/slime-arcane-violet.png', json: '/assets/Monster2D/Slime/slime-arcane-violet.json', vfx: 'arcane_missiles', impactVfx: 'implosion', skill: 'Bọc 1 tầng Giáp Ma Pháp & bắn tia tím ẩn 1 chữ cái trên ô đáp án!', counter: 'Thợ Rèn phá giáp, Mèo Đen Kuro hoặc True Sight Eye.' },
  taro_spiral_monster:  { code: 'taro_spiral_monster',  rank: 3, name: 'Xoáy Khoai Môn',    hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', cutSec: 10, hideChar: true, img: '/assets/Monster2D/taro_spiral_monster_32x32.png', vfx: 'arcane_beam_pink', impactVfx: 'implosion', skill: 'Phóng vòng xoáy thôi miên tầm xa cắt -10s lượt kế & che ẩn 1 chữ cái!', counter: 'Nhạc Công (+giờ), Mèo Trắng Bông (+8s) hoặc True Sight Eye.' },

  // === CẤP 4: ÁC MỘNG (+65G • +42 EXP) ===
  'jellyfish-glacial-blue': { code: 'jellyfish-glacial-blue', rank: 4, name: 'Sứa Điện Băng', hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', thorns: true, cutSec: 10, img: '/assets/Monster2D/Jellyfish/jellyfish-glacial-blue.png', json: '/assets/Monster2D/Jellyfish/jellyfish-glacial-blue.json', vfx: 'ice_lance',          impactVfx: 'thunderclap', skill: 'Phóng thương điện băng tầm xa, phản điện & cắt 10s.', counter: 'Đánh tầm xa hoặc bật Khiên Mai Rùa.' },
  'flying-skull-toxic-green':  { code: 'flying-skull-toxic-green',  rank: 4, name: 'Đầu Lâu Độc',  hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, poison: true, img: '/assets/Monster2D/Skull/flying-skull-toxic-green.png', json: '/assets/Monster2D/Skull/flying-skull-toxic-green.json', vfx: 'meteor_green',       impactVfx: 'toxic_puddle', skill: 'Bay phóng cầu độc (-1 HP) & né 50% cận chiến.', counter: 'Bắn xa & mang Green Antidote.' },
  'flying-skull-arcane-violet':{ code: 'flying-skull-arcane-violet',rank: 4, name: 'Đầu Lâu Tím',  hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', flying: true, hideChar: true, img: '/assets/Monster2D/Skull/flying-skull-arcane-violet.png', json: '/assets/Monster2D/Skull/flying-skull-arcane-violet.json', vfx: 'meteor_purple',      impactVfx: 'implosion', skill: 'Bay phóng cầu tím & ẩn 1 ký tự ô chữ.', counter: 'True Sight Eye hoặc bắn xa hạ nhanh.' },
  shadow_mage:          { code: 'shadow_mage',          rank: 4, name: 'Pháp Sư Bóng Tối',  hp: 4, timer: 2, dmg: 1, attackStyle: 'ranged', hideChar: true, img: '/assets/Monster2D/shadow_mage/shadow_mage.png', vfx: 'arcane_missiles',    impactVfx: 'implosion', skill: 'Bắn đạn bóng tối tầm xa & che ẩn 1 ký tự trên ô chữ.', counter: 'Đoán theo ngữ cảnh hoặc dùng True Sight Eye.' },
  cave_mimic:           { code: 'cave_mimic',           rank: 4, name: 'Rương Giả Tham Lam',hp: 4, timer: 3, dmg: 2, attackStyle: 'melee',  hopArc: 26, armor: 1, goldBonus: 40, img: '/assets/Monster2D/Mimic/cave_mimic.png', json: '/assets/Monster2D/Mimic/cave_mimic.json', vfx: 'ground_slam', impactVfx: 'coin_spin', skill: 'Có 1 tầng Giáp, đớp cực đau 2 DMG mỗi 3 lượt — hạ xong thưởng thêm +40G!', counter: 'Thợ Rèn phá giáp (+1 DMG), Giả Kim Sư (Axit) hoặc Piercing Arrow.' },
  crystal_golem:        { code: 'crystal_golem',        rank: 4, name: 'Golem Pha Lê',      hp: 5, timer: 3, dmg: 1, attackStyle: 'ranged', armor: 2, blind: true, maxDmgPerHit: 1, img: '/assets/Monster2D/Golem/crystal_golem.png', json: '/assets/Monster2D/Golem/crystal_golem.json', vfx: 'arcane_beam_blue', impactVfx: 'ground_slam', skill: 'Có 2 Giáp Pha Lê & Kết Giới (nhận tối đa 1 DMG đòn thường) + gây Mù gợi ý!', counter: 'Thợ Rèn phá sạch giáp, Giả Kim Sư (Axit) hoặc Pháp Sư Phép Thuần.' },
  durian_king:          { code: 'durian_king',          rank: 4, name: 'Vua Sầu Riêng Gai', hp: 6, timer: 3, dmg: 2, attackStyle: 'melee',  hopArc: 30, armor: 2, thorns: true, goldBonus: 55, img: '/assets/Monster2D/durian_creature_48x48.png', vfx: 'ground_slam', impactVfx: 'coin_spin', skill: 'Bọc 2 Giáp Gai, Phản Gai (-1 HP cận chiến) & lăn húc 2 DMG — hạ gục thưởng +55G!', counter: 'Xạ Thủ/Pháp Sư đánh tầm xa, Piercing Arrow hoặc Mèo Đen Kuro phá giáp!' },

  // === CẤP 5: TRÙM SỬ THI (+150G~300G • +100~220 EXP) ===
  fire_worm_miniboss:   { code: 'fire_worm_miniboss',   rank: 5, dropGold: 150, dropExp: 100, name: 'Giun Lửa Hang Sâu', hp: 12, timer: 2, dmg: 2, attackStyle: 'ranged', boss: true, burn: true, cutSec: 10, img: '/assets/Monster2D/FireWorm/fire_worm.png', json: '/assets/Monster2D/FireWorm/fire_worm.json', vfx: 'fireball', impactVfx: 'brazier', skill: 'Tiểu Boss! Phun cầu lửa gây 2 DMG + Thiêu Đốt & nung nóng cắt 10s lượt kế!', counter: 'Mang Bí Ngô/Dưa Hấu, Mục Sư dập lửa, Nhạc Công +10s hoặc Giả Kim Sư bào máu.' },
  stone_dragon_boss:    { code: 'stone_dragon_boss',    rank: 5, dropGold: 300, dropExp: 220, name: 'Rồng Đá Cổ Đại',    hp: 25, timer: 2, dmg: 2, attackStyle: 'ranged', boss: true, burn: true, img: '/assets/Monster2D/stone_dragon_boss/stone_dragon_boss.png', vfx: 'fireball',           impactVfx: 'fire_breath', skill: 'Trùm Sử Thi! Thổi Lửa, Thiên Thạch & Bão Lửa (2 DMG). 70%/35% HP bật Giáp Đá. <40% HP Cuồng Nộ!', counter: 'Mang Bí Ngô/Dưa Hấu, Piercing Arrow phá giáp & Blood Rage dồn!' },
};

// 5 Cấp Độ Hang Động (Mỗi cấp độ 5 màn = Tổng 25 Màn!)
export const STAGE_TIERS = [
  { id: 'easy',   label: 'Dễ',         range: [1, 5],   color: '#2e7d32', bg: '#e6f5d8', icon: '🌿' },
  { id: 'medium', label: 'Trung bình', range: [6, 10],  color: '#0369a1', bg: '#dff2fe', icon: '⚔️' },
  { id: 'hard',   label: 'Khó',        range: [11, 15], color: '#b45309', bg: '#fef3c7', icon: '🔥' },
  { id: 'vhard',  label: 'Siêu khó',  range: [16, 20], color: '#b91c1c', bg: '#fee2e2', icon: '💀' },
  { id: 'epic',   label: 'Sử thi',     range: [21, 25], color: '#7e22ce', bg: '#f3e8ff', icon: '🐉' },
];

// 25 Màn Đấu Multi-Wave chia đều 5 bậc (Mỗi bậc 5 màn: Dễ -> Trung bình -> Khó -> Siêu khó -> Sử thi!)
export const STAGES = [
  // --- BẬC 1: DỄ (Màn 1 -> 5) — Quái Cấp 1 & 2, 2–3 đợt ---
  { id: 1,  tierId: 'easy',   tier: 'Dễ',         bg: '/assets/CaveRef/stages/stage_01.png?v=2', gold: 35,   exp: 25,   waves: [['slime'], ['slime-glacial-blue', 'frog']] },
  { id: 2,  tierId: 'easy',   tier: 'Dễ',         bg: '/assets/CaveRef/stages/stage_02.png', gold: 45,   exp: 35,   waves: [['cave_spider', 'chestnut_squirrel'], ['goblin_thief', 'explosive_shroom']] },
  { id: 3,  tierId: 'easy',   tier: 'Dễ',         bg: '/assets/CaveRef/stages/stage_03.png', gold: 55,   exp: 45,   waves: [['slime-toxic-green', 'wisp'], ['frog', 'cave_spider', 'chestnut_squirrel']] },
  { id: 4,  tierId: 'easy',   tier: 'Dễ',         bg: '/assets/CaveRef/stages/stage_04.png', gold: 65,   exp: 55,   waves: [['skeleton_swordsman', 'aloe_vera_creature'], ['echo_bat', 'goblin_thief'], ['slime-golden-hour', 'explosive_shroom']] },
  { id: 5,  tierId: 'easy',   tier: 'Dễ',         bg: '/assets/CaveRef/stages/stage_05.png', gold: 80,   exp: 65,   waves: [['cave_spider', 'cave_snake'], ['slime-neon-pink', 'wisp'], ['skeleton_swordsman', 'frog-glacial-blue']] },

  // --- BẬC 2: TRUNG BÌNH (Màn 6 -> 10) — Quái Cấp 2 & 3, 3 đợt ---
  { id: 6,  tierId: 'medium', tier: 'Trung bình', bg: '/assets/CaveRef/stages/stage_06.png', gold: 95,   exp: 80,   waves: [['ghost', 'mango_butterfly'], ['spore_mushroom', 'goblin_thief'], ['skeleton_swordsman', 'slime-golden-hour']] },
  { id: 7,  tierId: 'medium', tier: 'Trung bình', bg: '/assets/CaveRef/stages/stage_07.png', gold: 115,  exp: 95,   waves: [['jellyfish', 'cave_snake'], ['eyeball', 'wisp'], ['slime-arcane-violet', 'spore_mushroom', 'frog-glacial-blue']] },
  { id: 8,  tierId: 'medium', tier: 'Trung bình', bg: '/assets/CaveRef/cave_bg_04.png', gold: 135,  exp: 110,  waves: [['flying-skull', 'echo_bat'], ['aloe_vera_creature', 'illusion_moth'], ['skeleton_swordsman', 'jellyfish', 'wisp']] },
  { id: 9,  tierId: 'medium', tier: 'Trung bình', bg: '/assets/CaveRef/stages/stage_09.png', gold: 155,  exp: 125,  waves: [['ghost-glacial-blue', 'taro_spiral_monster'], ['flame_raven', 'explosive_shroom'], ['eyeball', 'flying-skull-glacial-blue', 'goblin_thief']] },
  { id: 10, tierId: 'medium', tier: 'Trung bình', bg: '/assets/CaveRef/cave_bg_06.png', gold: 180,  exp: 145,  waves: [['skeleton_swordsman', 'wisp', 'mango_butterfly'], ['ghost-neon-pink', 'flame_raven'], ['cave_mimic', 'jellyfish', 'eyeball']] },

  // --- BẬC 3: KHÓ (Màn 11 -> 15) — Quái Cấp 3 & 4 + Tiểu Boss Giun Lửa Màn 15, 3–4 đợt ---
  { id: 11, tierId: 'hard',   tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_07.png', gold: 200,  exp: 165,  waves: [['shadow_mage', 'chestnut_squirrel'], ['flying-skull-toxic-green', 'wisp'], ['crystal_golem', 'illusion_moth', 'spore_mushroom']] },
  { id: 12, tierId: 'hard',   tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_08.png', gold: 225,  exp: 185,  waves: [['slime-arcane-violet', 'ghost-glacial-blue'], ['flame_raven', 'cave_mimic'], ['crystal_golem', 'shadow_mage', 'goblin_thief']] },
  { id: 13, tierId: 'hard',   tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_07.png', gold: 250,  exp: 205,  waves: [['skeleton_swordsman', 'flying-skull-arcane-violet'], ['aloe_vera_creature', 'jellyfish-glacial-blue'], ['shadow_mage', 'wisp', 'explosive_shroom'], ['durian_king', 'flame_raven', 'cave_snake']] },
  { id: 14, tierId: 'hard',   tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_08.png', gold: 275,  exp: 230,  waves: [['flying-skull-toxic-green', 'taro_spiral_monster', 'wisp'], ['ghost-glacial-blue', 'mango_butterfly', 'eyeball'], ['cave_mimic', 'jellyfish-glacial-blue', 'cave_snake'], ['crystal_golem', 'shadow_mage', 'flying-skull-arcane-violet']] },
  { id: 15, tierId: 'hard',   tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_09.png', gold: 320,  exp: 270,  isBossStage: true, waves: [['skeleton_swordsman', 'flame_raven', 'goblin_thief'], ['durian_king', 'wisp', 'cave_mimic'], ['shadow_mage', 'flying-skull-toxic-green', 'explosive_shroom'], ['fire_worm_miniboss', 'flame_raven']] },

  // --- BẬC 4: SIUUU KHÓ (Màn 16 -> 20) — Quái Cấp 3 & 4 đông, 4 đợt + Tiểu Boss Màn 20 ---
  { id: 16, tierId: 'vhard',  tier: 'Siêu khó',  bg: '/assets/CaveRef/cave_bg_09.png', gold: 350,  exp: 300,  waves: [['crystal_golem', 'slime-arcane-violet', 'explosive_shroom'], ['ghost-neon-pink', 'jellyfish-glacial-blue', 'wisp'], ['shadow_mage', 'illusion_moth', 'spore_mushroom'], ['crystal_golem', 'flying-skull-arcane-violet', 'flame_raven']] },
  { id: 17, tierId: 'vhard',  tier: 'Siêu khó',  bg: '/assets/CaveRef/cave_bg_08.png', gold: 380,  exp: 330,  waves: [['skeleton_swordsman', 'aloe_vera_creature', 'eyeball'], ['flying-skull-toxic-green', 'flame_raven', 'wisp'], ['cave_mimic', 'ghost-glacial-blue', 'jellyfish-glacial-blue'], ['durian_king', 'shadow_mage', 'cave_snake', 'goblin_thief']] },
  { id: 18, tierId: 'vhard',  tier: 'Siêu khó',  bg: '/assets/CaveRef/cave_bg_09.png', gold: 420,  exp: 360,  waves: [['ghost-neon-pink', 'taro_spiral_monster', 'spore_mushroom', 'wisp'], ['durian_king', 'flying-skull-arcane-violet', 'explosive_shroom'], ['skeleton_swordsman', 'jellyfish-glacial-blue', 'flame_raven', 'cave_snake'], ['crystal_golem', 'shadow_mage', 'cave_mimic', 'flying-skull-toxic-green']] },
  { id: 19, tierId: 'vhard',  tier: 'Siêu khó',  bg: '/assets/CaveRef/cave_bg_10.png', gold: 460,  exp: 400,  waves: [['skeleton_swordsman', 'crystal_golem', 'wisp'], ['ghost-glacial-blue', 'mango_butterfly', 'shadow_mage', 'eyeball'], ['flying-skull-toxic-green', 'flying-skull-arcane-violet', 'flame_raven', 'illusion_moth'], ['durian_king', 'jellyfish-glacial-blue', 'cave_mimic', 'shadow_mage']] },
  { id: 20, tierId: 'vhard',  tier: 'Siêu khó',  bg: '/assets/CaveRef/cave_bg_10.png', gold: 540,  exp: 460,  isBossStage: true, waves: [['durian_king', 'flame_raven', 'explosive_shroom'], ['shadow_mage', 'jellyfish-glacial-blue', 'wisp', 'spore_mushroom'], ['skeleton_swordsman', 'ghost-neon-pink', 'flying-skull-arcane-violet', 'cave_mimic'], ['fire_worm_miniboss', 'crystal_golem', 'wisp']] },

  // --- BẬC 5: SỬ THI (Màn 21 -> 25) — Đội hình Ác Mộng + Boss Liên Hoàn + FINAL BOSS Rồng Đá Màn 25 ---
  { id: 21, tierId: 'epic',   tier: 'Sử thi',     bg: '/assets/CaveRef/cave_bg_10.png', gold: 590,  exp: 520,  waves: [['crystal_golem', 'slime-arcane-violet', 'jellyfish-glacial-blue', 'wisp'], ['ghost-neon-pink', 'flying-skull-toxic-green', 'flame_raven', 'cave_snake'], ['skeleton_swordsman', 'durian_king', 'illusion_moth', 'cave_mimic'], ['shadow_mage', 'flying-skull-arcane-violet', 'crystal_golem', 'explosive_shroom']] },
  { id: 22, tierId: 'epic',   tier: 'Sử thi',     bg: '/assets/CaveRef/cave_bg_09.png', gold: 650,  exp: 580,  isBossStage: true, waves: [['crystal_golem', 'taro_spiral_monster', 'wisp', 'goblin_thief'], ['ghost-glacial-blue', 'shadow_mage', 'flying-skull-arcane-violet', 'eyeball'], ['jellyfish-glacial-blue', 'flame_raven', 'spore_mushroom', 'cave_snake'], ['fire_worm_miniboss', 'shadow_mage', 'jellyfish-glacial-blue']] },
  { id: 23, tierId: 'epic',   tier: 'Sử thi',     bg: '/assets/CaveRef/cave_bg_10.png', gold: 720,  exp: 650,  isBossStage: true, waves: [['skeleton_swordsman', 'durian_king', 'wisp'], ['ghost-neon-pink', 'illusion_moth', 'flying-skull-toxic-green', 'flame_raven'], ['cave_mimic', 'shadow_mage', 'jellyfish-glacial-blue', 'explosive_shroom'], ['crystal_golem', 'flying-skull-arcane-violet', 'spore_mushroom', 'wisp'], ['fire_worm_miniboss', 'crystal_golem', 'flame_raven']] },
  { id: 24, tierId: 'epic',   tier: 'Sử thi',     bg: '/assets/CaveRef/cave_bg_10.png', gold: 820,  exp: 750,  isBossStage: true, waves: [['crystal_golem', 'shadow_mage', 'ghost-neon-pink', 'wisp'], ['skeleton_swordsman', 'jellyfish-glacial-blue', 'flying-skull-arcane-violet', 'cave_snake'], ['durian_king', 'flame_raven', 'illusion_moth', 'explosive_shroom'], ['crystal_golem', 'shadow_mage', 'flying-skull-toxic-green', 'wisp'], ['stone_dragon_boss', 'wisp']] },
  { id: 25, tierId: 'epic',   tier: 'Sử thi',     bg: '/assets/CaveRef/cave_bg_10.png', gold: 1000, exp: 1000, isBossStage: true, isFinalBoss: true, waves: [['skeleton_swordsman', 'crystal_golem', 'goblin_thief', 'cave_snake'], ['ghost-neon-pink', 'jellyfish-glacial-blue', 'flame_raven', 'spore_mushroom'], ['durian_king', 'shadow_mage', 'cave_mimic', 'taro_spiral_monster'], ['fire_worm_miniboss', 'wisp', 'flying-skull-toxic-green'], ['stone_dragon_boss', 'wisp', 'flying-skull-arcane-violet']] },
];

export function getEffectiveCropHp(roleId, cropKey) {
  const c = CROPS.find(x => x.key === cropKey);
  if (!c) return 1;
  const fav = ROLES[roleId]?.favorite === cropKey;
  return c.hp + (fav ? 1 : 0);
}

export function validateRoleLoadout(roleId, cropKeys) {
  if (!cropKeys || cropKeys.length !== 3) return { ok: false, msg: 'Cần chọn đủ 3 ô nông sản làm máu!' };
  const role = ROLES[roleId] || ROLES.Farmer;
  let pumpkins = 0;
  for (const k of cropKeys) {
    if (k === 'pumpkin') pumpkins++;
    if (role.banned?.includes(k)) {
      const cName = CROPS.find(x => x.key === k)?.nameVi || k;
      return { ok: false, msg: `${role.nameVi} bị CẤM mang ${cName}!` };
    }
  }
  if (role.maxPumpkins && pumpkins > role.maxPumpkins)
    return { ok: false, msg: `${role.nameVi} chỉ được mang tối đa ${role.maxPumpkins} Bí Ngô!` };
  return { ok: true, msg: '' };
}

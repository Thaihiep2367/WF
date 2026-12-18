// ============================================================================
// worldTilemapData.js — Bản Đồ 3 Khu Vực Phong Cách Pixel Crawler Thủ Công
// Đường mòn, sông suối và vách núi uốn lượn xéo tự nhiên (không thẳng đơ ô vuông!)
//   Khu 1: Làng Nông Trại (Ao Làng + Sông Làng uốn lượn + Cầu #1)
//   Khu 2: Khu Rừng Nguyên Sinh (Suối Bắc + Hồ Rừng + Trảng Lửa Trại + Cầu #2)
//   Khu 3: Vách Núi & Hang Động (Vách đá bậc thang + Thác Nước + Hồ + Sông + Cầu #3)
// ============================================================================

export const MAP_COLS = 48;
export const MAP_ROWS = 24;
export const TILE_SIZE = 48; // 16px * 3 = 48px (chuẩn Pixel Art 3x siêu sắc nét!)
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

// Tọa độ 16 ô đất trồng trọt (lưới 4x4 nằm gọn trong sân vườn có hàng rào gỗ trắng)
export const PLOT_ORIGIN_X = 7;  // Cột 7..10
export const PLOT_ORIGIN_Y = 12; // Hàng 12..15

// Điểm xuất phát ngay sân trước Nhà Chính
export const DEFAULT_SPAWN = { x: 11.5, y: 9.2 };

// 4 Điểm tương tác chính của game WordFarm (đồng bộ bảng màu Poisson 23)
// Nông Trại: Nhà Kho (Rương Đồ) + Nhà Chính (Sổ Từ) | Khu Rừng: Xe Bán Vật Phẩm (Shop + NPC) | Vách Núi: Cổng Hang
export const INTERACT_ZONES = [
  { id: 'chest', label: '[F] NHÀ KHO (RƯƠNG ĐỒ)',      x: 4.5,  y: 7.75, r: 0.85, color: '#f59e0b' },
  { id: 'house', label: '[F] VÀO NHÀ CHÍNH',            x: 10.3, y: 8.15, r: 0.95, color: '#38bdf8' },
  { id: 'shop',  label: '[F] XE BÁN VẬT PHẨM (SHOP)',  x: 25.0, y: 9.85, r: 0.90, color: '#ef4444' },
  { id: 'cave',  label: '[F] CỔNG HANG (25 MÀN)',      x: 41.5, y: 8.95, r: 0.90, color: '#a78bfa' },
];

// 3 Khu vực chính của thế giới
export const ZONES = [
  { id: 'farm',     name: 'LÀNG NÔNG TRẠI',      sub: 'Sân vườn & Ao Làng',       minCol: 0,  maxCol: 17, color: '#84cc16' },
  { id: 'forest',   name: 'KHU RỪNG NGUYÊN SINH', sub: 'Rừng Sồi & Hồ Suối Rừng',  minCol: 18, maxCol: 32, color: '#22c55e' },
  { id: 'mountain', name: 'VÁCH NÚI HANG ĐỘNG',  sub: 'Thác Nước & Cổng 25 Màn',  minCol: 33, maxCol: 47, color: '#94a3b8' },
];

export function getZoneAt(wx) {
  const col = Math.floor(wx);
  return ZONES.find(z => col >= z.minCol && col <= z.maxCol) || ZONES[0];
}

// Mã loại ô nền (Ground Layer)
export const TILE = {
  GRASS:       0,
  DIRT:        1,
  COBBLE:      2,
  STONE:       3,
  WATER:       4,
  WATERFALL:   5,
  BRIDGE_H:    6,
  BRIDGE_V:    7,
  CLIFF_TOP:   8,
  CLIFF_FACE:  9,
  CLIFF_BASE: 10,
  DARK_FLOOR: 11,
  STEPS:      12,
};

// Lưới địa hình đọc trực tiếp từ ảnh nền world_ground.png (48x24, mỗi ký tự = 1 ô 48px)
// '.' = cỏ/đất/đá cuội đi được | '~' = nước | '#' = vách đá | 'K' = miệng hang | '=' = cầu gỗ
export const GROUND_IMAGE = '/assets/PixelCrawler/world_ground.png?v=pack4';
export const GROUND_MASK = [
  '.................~~........~...~~...~~..........',
  '.................~~.......~~...~~...~~..........',
  '.................~~......~~....~~...~~..........',
  '.................~~......~~....~~.##~~#.........',
  '..................~~....~~~...~~..##~~##########',
  '..................~~....~~~...~~..##~~##########',
  '..................~~..........~~..##~~##########',
  '..................~~..........~~..##~~###KK##...',
  '..................~~...........~~..~~~~######...',
  '.................~~............~~..~~~~......#..',
  '.................~~............~~....~~......#..',
  '................==.............==....==......#..',
  '................==.............==....==......#..',
  '................==.............==....==......#..',
  '................~~..............~~..~~..........',
  '................~~..............~~..~~......#...',
  '................~~..............~~..~~......#...',
  '..~~~...........~~.....~~~~~....~~..~~......#...',
  '.~~~~==.........~~....~~~~~~~...~~..~~~.....#...',
  '.~~~~~..........~~...~~~~~~~~~~~~~..~~~~........',
  '..~~~...........~~....~~~~~~.~~.~~..~~~~........',
  '................~~.....~~~~.....~~...~~....#....',
  '................~~..............~~...~~....#....',
  '.................~~............~~....~~....#....',
];

export function hash2D(c, r) {
  let n = (c * 374761393 + r * 668265263) ^ 0x5bf03635;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0);
}

function buildWorldData() {
  const ground = Array.from({ length: MAP_ROWS }, () => new Uint8Array(MAP_COLS));
  const solid  = Array.from({ length: MAP_ROWS }, () => new Uint8Array(MAP_COLS));

  const setTile = (c, r, tile) => {
    if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) ground[r][c] = tile;
  };
  const fillRect = (c0, r0, c1, r1, tile) => {
    for (let r = Math.max(0, r0); r <= Math.min(MAP_ROWS - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(MAP_COLS - 1, c1); c++)
        ground[r][c] = tile;
  };
  const paintBlob = (cx, cy, rx, ry, tile) => {
    for (let r = Math.floor(cy - ry - 1); r <= Math.ceil(cy + ry + 1); r++) {
      for (let c = Math.floor(cx - rx - 1); c <= Math.ceil(cx + rx + 1); c++) {
        if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) continue;
        const d = ((c - cx) / rx) ** 2 + ((r - cy) / ry) ** 2;
        const jitter = ((hash2D(c, r) % 100) / 100 - 0.5) * 0.28;
        if (d + jitter <= 1.0) ground[r][c] = tile;
      }
    }
  };
  const paintPath = (points, radius, tile) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        for (let r = Math.floor(py - radius); r <= Math.ceil(py + radius); r++) {
          for (let c = Math.floor(px - radius); c <= Math.ceil(px + radius); c++) {
            if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) continue;
            if (Math.hypot(c - px, r - py) <= radius) ground[r][c] = tile;
          }
        }
      }
    }
  };
  const setSolidRect = (c0, r0, c1, r1, val = 1) => {
    for (let r = Math.max(0, r0); r <= Math.min(MAP_ROWS - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(MAP_COLS - 1, c1); c++)
        solid[r][c] = val;
  };

  // =========================================================================
  // 1. KHU 1: NÔNG TRẠI & LÀNG (Cột 0..17) — ĐƯỜNG ĐÁ CUỘI UỐN LƯỢN XÉO!
  // =========================================================================
  // Đường đá cuội uốn xéo từ Tây-Nam lên Chợ Quê -> Nhà Chính -> Rương Đồ -> rẽ xéo sang Cầu #1
  paintPath([[2, 13], [4.5, 9], [11.5, 8.5], [14, 9]], 1.25, TILE.COBBLE);
  paintPath([[11.5, 9], [12.5, 11.5], [15.5, 12.5]], 1.15, TILE.COBBLE);
  // Sân đất vườn 4x4 (hơi mở tự nhiên quanh luống rau)
  fillRect(7, 12, 10, 15, TILE.DIRT);
  paintPath([[6.5, 11.5], [9, 11], [12, 12]], 0.9, TILE.DIRT);

  // NƯỚC KHU 1A: Ao Làng hình bầu dục tự nhiên (Tây-Nam)
  paintBlob(3.2, 18.4, 2.4, 2.3, TILE.WATER);
  setTile(5, 18, TILE.BRIDGE_H);
  setTile(6, 18, TILE.DIRT);

  // NƯỚC KHU 1B: Sông Làng uốn lượn xéo (uốn theo hình sin tự nhiên, không thẳng đuột!)
  for (let r = 0; r < MAP_ROWS; r++) {
    const cx = Math.round(16.6 + Math.sin(r * 0.27) * 1.1);
    setTile(cx, r, TILE.WATER);
    setTile(cx + 1, r, TILE.WATER);
  }
  // CẦU GỖ #1 (Làng -> Rừng): Hàng 11..13
  fillRect(15, 11, 18, 13, TILE.BRIDGE_H);
  // Chừa 2 đầu cầu là đá/đất tự nhiên
  for (let r = 11; r <= 13; r++) {
    if (ground[r][15] === TILE.BRIDGE_H) ground[r][15] = TILE.COBBLE;
    if (ground[r][18] === TILE.BRIDGE_H) ground[r][18] = TILE.DIRT;
  }

  // =========================================================================
  // 2. KHU 2: KHU RỪNG NGUYÊN SINH (Cột 18..32) — ĐƯỜNG MÒN ĐẤT XÉO & TRẢNG RỪNG!
  // =========================================================================
  // Đường mòn đất uốn xéo ↗ lên Trảng Lửa Trại rồi lượn ↘ xuống Cầu #2 (giống ảnh mẫu!)
  paintPath([[18, 12], [21, 11.5], [24.5, 9.8], [28, 11.5], [31, 12.5]], 1.2, TILE.DIRT);
  paintBlob(24.8, 10.4, 2.8, 2.1, TILE.DIRT); // Trảng đất hữu cơ giữa rừng

  // NƯỚC KHU 2A: Suối Rừng Bắc uốn xéo từ đỉnh chảy xuống
  paintPath([[27, 0], [26, 2], [24.8, 4.2]], 0.9, TILE.WATER);
  paintBlob(24.8, 4.4, 1.8, 1.3, TILE.WATER);

  // NƯỚC KHU 2B: Hồ Rừng hình bầu dục hữu cơ phía Nam + nhánh suối đổ ra sông
  paintBlob(24.5, 18.8, 3.6, 2.4, TILE.WATER);
  paintPath([[27.5, 19], [29.5, 19.5], [31, 19]], 0.85, TILE.WATER);

  // NƯỚC KHU 2C: Suối Rừng-Núi uốn lượn xéo
  for (let r = 0; r < MAP_ROWS; r++) {
    const cx = Math.round(31.4 - Math.sin(r * 0.28) * 1.0);
    setTile(cx, r, TILE.WATER);
    setTile(cx + 1, r, TILE.WATER);
  }
  // CẦU GỖ #2 (Rừng -> Vách Núi): Hàng 11..13
  fillRect(30, 11, 33, 13, TILE.BRIDGE_H);
  for (let r = 11; r <= 13; r++) {
    ground[r][30] = TILE.DIRT;
    ground[r][33] = TILE.DIRT;
  }

  // =========================================================================
  // 3. KHU 3: KHU VÁCH NÚI & CỔNG HANG ĐỘNG (Cột 33..47) — VÁCH ĐÁ BẬC THANG XÉO!
  // =========================================================================
  // Đường mòn đá cuội leo xéo ↗ từ Cầu #2 -> Cầu #3 -> Cổng Hang Động
  paintPath([[33, 12.5], [36, 12.5], [39.5, 12], [41.5, 10]], 1.35, TILE.COBBLE);
  paintBlob(41.5, 10.6, 2.4, 1.6, TILE.COBBLE);

  // Vách núi đá bậc thang xéo tự nhiên (giống ảnh mẫu 1 & 2 — cao dần từ Tây sang Đông!)
  for (let c = 34; c <= 47; c++) {
    const topEnd = c < 37 ? 2 : (c < 40 ? 3 : 3);
    const faceEnd = c < 36 ? 5 : (c < 39 ? 6 : 6);
    fillRect(c, 0, c, topEnd, TILE.CLIFF_TOP);
    fillRect(c, topEnd + 1, c, faceEnd, TILE.CLIFF_FACE);
    setTile(c, faceEnd + 1, TILE.CLIFF_BASE);
  }
  // Rìa vách núi bậc thang phía Đông (lượn dần vào ở góc dưới phải)
  for (let r = 8; r < MAP_ROWS; r++) {
    const edgeC = r < 14 ? 45 : (r < 19 ? 44 : 43);
    setTile(edgeC, r, TILE.CLIFF_FACE);
    fillRect(edgeC + 1, r, 47, r, TILE.CLIFF_TOP);
  }

  // Cửa Hang Động & Bậc Thang Đá (Cột 40..42, Hàng 7..9)
  fillRect(40, 7, 42, 8, TILE.DARK_FLOOR);
  setTile(41, 9, TILE.STEPS);

  // NƯỚC KHU 3: Suối đỉnh núi -> Thác Nước -> Hồ Đáy Thác -> Sông Núi uốn xéo về Nam
  fillRect(36, 0, 37, 2, TILE.WATER);
  fillRect(36, 3, 37, 6, TILE.WATERFALL);
  paintBlob(36.6, 8.6, 1.8, 1.5, TILE.WATER);
  for (let r = 10; r < MAP_ROWS; r++) {
    const cx = Math.round(37.2 - Math.sin((r - 10) * 0.24) * 1.1);
    setTile(cx, r, TILE.WATER);
    setTile(cx + 1, r, TILE.WATER);
  }
  paintBlob(37.2, 19.2, 2.2, 1.8, TILE.WATER); // Đầm nước chân núi
  // CẦU GỖ #3 (Bắc qua Sông Núi lên thẳng Cổng Hang Động): Hàng 11..13
  fillRect(36, 11, 39, 13, TILE.BRIDGE_H);
  for (let r = 11; r <= 13; r++) {
    ground[r][36] = TILE.COBBLE;
    ground[r][39] = TILE.COBBLE;
  }

  // =========================================================================
  // 4. LƯỚI VA CHẠM (COLLISION) TỪ ĐỊA HÌNH
  // =========================================================================
  // Ảnh nền vẽ tay là nguồn chính: ghi đè lưới địa hình theo GROUND_MASK để va chạm khớp từng ô với ảnh
  const MASK_TO_TILE = { '.': TILE.GRASS, '~': TILE.WATER, '#': TILE.CLIFF_FACE, 'K': TILE.DARK_FLOOR, '=': TILE.BRIDGE_H };
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const ch = GROUND_MASK[r][c];
      // Giữ lại đường đất/đá cuội cũ cho minimap nếu ô đó đi được
      if (ch === '.' && (ground[r][c] === TILE.DIRT || ground[r][c] === TILE.COBBLE)) continue;
      ground[r][c] = MASK_TO_TILE[ch] ?? TILE.GRASS;
    }
  }

  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const t = ground[r][c];
      if (
        t === TILE.WATER ||
        t === TILE.WATERFALL ||
        t === TILE.CLIFF_TOP ||
        t === TILE.CLIFF_FACE ||
        t === TILE.CLIFF_BASE ||
        t === TILE.DARK_FLOOR
      ) {
        solid[r][c] = 1;
      }
    }
  }
  setSolidRect(0, 0, 47, 1, 1);

  // =========================================================================
  // 5. CÔNG TRÌNH KIẾN TRÚC (Nông Trại: Nhà Kho + Nhà Chính | Rừng: Xe Bán Vật Phẩm + NPC | Núi: Hang)
  // =========================================================================
  const buildings = [
    {
      id: 'warehouse_house',
      kind: 'warehouse',
      col: 2, row: 3, wCols: 5, hRows: 4.5,
      footY: 7.5,
      label: 'NHÀ KHO',
      labelX: 4.5, labelY: 2.85,
    },
    {
      id: 'main_house',
      kind: 'house',
      col: 9, row: 2.5, wCols: 5, hRows: 5,
      footY: 7.5,
      label: 'NHÀ CHÍNH',
      labelX: 11.5, labelY: 3.65,
    },
    {
      id: 'forest_merchant_cart',
      kind: 'merchant_cart',
      col: 23.0, row: 7.1, wCols: 4.2, hRows: 2.6,
      footY: 9.65,
      label: 'XE BÁN VẬT PHẨM',
      labelX: 25.1, labelY: 6.7,
    },
    {
      id: 'cave_portal',
      kind: 'cave',
      col: 40, row: 5.5, wCols: 3, hRows: 3.5,
      footY: 8.6,
      label: 'HANG ĐỘNG 25 MÀN',
      labelX: 41.5, labelY: 4.9,
    },
  ];
  setSolidRect(2, 3, 6, 7, 1);     // Nhà Kho (chặn kín toàn bộ thân & chân móng, không cho đi xuyên qua!)
  setSolidRect(9, 3, 13, 7, 1);    // Nhà Chính (chặn kín toàn bộ thân & chân móng, không cho đi xuyên qua!)
  setSolidRect(23, 8, 26, 9, 1);   // Thân Xe Bán Vật Phẩm trong rừng

  // =========================================================================
  // 6. VẬT THỂ TĨNH, HÀNG RÀO TRẮNG & CÂY RỪNG DÀY DẶN (GIỐNG ẢNH MẪU!)
  // =========================================================================
  const props = [];
  const propColliders = [];
  const addProp = (type, col, row, opts = {}) => {
    // Bỏ qua vật thể rơi vào nước / vách đá / cầu trên ảnh nền (trừ lau sậy mọc mép nước)
    const fr = Math.floor(opts.footY ?? (row + 0.85));
    const fc = Math.floor(col);
    const ch = GROUND_MASK[Math.max(0, Math.min(MAP_ROWS - 1, fr))]?.[Math.max(0, Math.min(MAP_COLS - 1, fc))];
    if (ch && ch !== '.' && type !== 'cattail') return;
    if (ch === '=' ) return;
    const fy = opts.footY ?? (row + 0.85);
    props.push({ type, col, row, footY: fy, ...opts });
    const isAutoSolid = (
      type.startsWith('oak_') || type.startsWith('pine_') ||
      type === 'picket_h' || type === 'fence_h' ||
      type === 'bush_lg' || type === 'bush_md' || type === 'bush_sm' ||
      type === 'rock_gray_lg' || type === 'rock_gray_md' || type === 'rock_gray_sm' ||
      type === 'bench' || type === 'crate_closed' || type === 'crate_open' ||
      type === 'stump' || type === 'scarecrow' || type === 'workbench' || type === 'crystals'
    );
    if (opts.solid || isAutoSolid) {
      // Hitbox khớp chính xác tâm vẽ (cx = col * TILE_SIZE, footY = fy * TILE_SIZE) — không bị lệch +0.5 nữa!
      if (type === 'picket_h' || type === 'fence_h') {
        propColliders.push({ x: col, y: fy - 0.10, rx: 0.72, ry: 0.18 });
      } else if (type.startsWith('oak_') || type.startsWith('pine_')) {
        propColliders.push({ x: col, y: fy - 0.12, rx: 0.34, ry: 0.22 });
      } else if (type === 'rock_gray_lg' || type === 'rock_gray_md' || type === 'crystals') {
        propColliders.push({ x: col, y: fy - 0.12, rx: 0.42, ry: 0.26 });
      } else if (type === 'workbench') {
        propColliders.push({ x: col, y: fy - 0.32, rx: 0.60, ry: 0.44 });
      } else if (type === 'bush_sm' || type === 'rock_gray_sm') {
        propColliders.push({ x: col, y: fy - 0.10, rx: 0.26, ry: 0.18 });
      } else {
        propColliders.push({ x: col, y: fy - 0.12, rx: 0.36, ry: 0.22 });
      }
    }
  };

  // --- KHU 1: Nông Trại & Làng (Nhà Kho + Nhà Chính, hàng rào trắng, thùng gỗ, bù nhìn rơm) ---
  // Cây & bụi xanh ôm sát 2 bên hông + sau lưng Nhà Chính (che mềm cạnh thẳng, giúp nhà hòa vào cảnh quan!)
  addProp('pine_emerald', 14.8, 5.2, { solid: true, footY: 6.4 });
  addProp('bush_lg',      14.2, 6.4, { solid: true, footY: 7.2 });
  addProp('bush_md',      14.3, 7.2, { solid: true, footY: 7.8 });
  addProp('flower_purple', 14.7, 7.6, { footY: 8.0 });
  addProp('bush_md',       8.6, 6.3, { solid: true, footY: 7.0 });
  addProp('bush_lg',       9.6, 3.3, { solid: true, footY: 4.1 });
  addProp('bush_lg',      13.1, 3.3, { solid: true, footY: 4.1 });
  addProp('flower_orange', 8.9, 7.5, { footY: 7.9 });

  addProp('crate_closed', 6.4, 7.1, { solid: true, footY: 7.8 });
  addProp('crate_open', 2.4, 7.2, { solid: false, footY: 7.85 });
  addProp('sack', 6.9, 7.4, { solid: false, footY: 7.9 });
  addProp('bench', 8.0, 7.1, { solid: false, footY: 7.8 });
  addProp('scarecrow', 11.9, 14.4, { solid: true, footY: 15.3 });
  addProp('crate_open', 6.2, 12.2, { solid: false, footY: 12.9 });
  addProp('sack', 6.2, 13.0, { solid: false, footY: 13.5 });
  addProp('workbench', 14.0, 15.2, { solid: true, footY: 16.2 });

  // Hàng rào gỗ trắng (White Picket Fence — giống ảnh mẫu 3!) bao phía Bắc & Nam vườn 4x4
  addProp('picket_h', 7.4, 11.1, { footY: 11.6 });
  addProp('picket_h', 9.6, 11.1, { footY: 11.6 });
  addProp('picket_h', 7.4, 16.0, { footY: 16.5 });
  addProp('picket_h', 9.6, 16.0, { footY: 16.5 });

  // Rừng cây viền Làng dày dặn, nhiều màu (xanh, vàng thu, cam thu — chừa lối Tây hàng 11..14 sang Làng Cổ!)
  [
    ['oak_green', 0.8, 2.2], ['oak_yellow', 0.9, 6.0], ['oak_green', 0.8, 9.5],
    ['oak_autumn', 0.9, 14.8], ['oak_green', 7.6, 1.8], ['oak_autumn', 14.8, 2.4],
    ['pine_emerald', 14.6, 17.8], ['oak_green', 8.2, 19.8], ['oak_yellow', 11.6, 20.2],
    ['oak_autumn', 6.5, 21.8], ['oak_green', 1.2, 22.2], ['bush_md', 1.6, 9.2],
    ['bush_md', 13.2, 19.2],
  ].forEach(([t, c, r]) => addProp(t, c, r, { solid: t.startsWith('oak_') || t.startsWith('pine_'), footY: r + 0.9 }));

  [[1.4, 16.0], [4.6, 16.1], [5.4, 20.6], [15.4, 5.5], [15.2, 15.4], [15.6, 21.0]].forEach(([c, r]) => {
    addProp('cattail', c, r, { footY: r + 0.7 });
  });
  [[2.4, 10.4], [5.4, 14.8], [12.5, 17.4], [13.5, 10.2], [7.5, 18.2], [10.4, 18.5]].forEach(([c, r], i) => {
    addProp(i % 2 === 0 ? 'flower_orange' : 'flower_blue', c, r, { footY: r + 0.4 });
  });

  // --- KHU 2: Rừng Nguyên Sinh (giống ảnh mẫu 2 — thông/sồi rậm rạp, hoa tím, nấm, đá rêu) ---
  [
    ['pine_forest', 19.2, 2.0], ['oak_green', 21.5, 2.4], ['pine_teal', 23.0, 1.8],
    ['oak_yellow', 19.8, 5.4], ['pine_emerald', 22.0, 6.0], ['oak_autumn', 28.6, 2.0],
    ['pine_forest', 29.8, 4.6], ['oak_green', 28.0, 6.8], ['pine_bright', 19.2, 8.0],
    ['pine_forest', 20.5, 15.0], ['oak_green', 19.0, 18.5], ['oak_autumn', 20.2, 21.6],
    ['pine_emerald', 29.2, 14.8], ['oak_yellow', 29.6, 17.2], ['pine_teal', 24.4, 22.0],
    ['oak_green', 27.6, 22.2], ['pine_bright', 21.5, 21.8],
  ].forEach(([t, c, r]) => addProp(t, c, r, { solid: true, footY: r + 0.9 }));

  addProp('bench', 21.5, 9.1, { solid: false, footY: 9.7 });
  addProp('crate_closed', 22.7, 9.3, { solid: false, footY: 9.8 });
  addProp('sack', 27.3, 9.4, { solid: false, footY: 9.9 });
  addProp('stump', 28.4, 9.8, { solid: true, footY: 10.3 });
  addProp('stump', 21.4, 13.8, { solid: true, footY: 14.4 });
  [
    ['bush_lg', 19.6, 9.6], ['bush_md', 23.0, 7.0], ['bush_lg', 28.8, 9.0],
    ['bush_md', 20.8, 16.0], ['bush_sm', 28.4, 14.4], ['bush_lg', 22.4, 15.0],
    ['rock_gray_md', 21.6, 7.6], ['rock_gray_sm', 27.4, 13.2],
  ].forEach(([t, c, r]) => addProp(t, c, r, { solid: t === 'rock_gray_md', footY: r + 0.78 }));

  // Cụm hoa tím cao, nấm đỏ & lau sậy quanh Hồ Rừng & Suối (đậm chất ảnh mẫu 2!)
  [[23.4, 5.2], [27.0, 4.8], [21.4, 17.2], [27.8, 17.4], [24.0, 21.2], [30.2, 7.4], [30.2, 15.6]].forEach(([c, r]) => {
    addProp('cattail', c, r, { footY: r + 0.7 });
  });
  [
    ['flower_purple', 20.6, 9.8], ['flower_purple', 21.1, 10.1], ['flower_purple', 26.4, 7.8],
    ['flower_purple', 27.0, 8.0], ['flower_purple', 25.8, 13.8], ['flower_purple', 26.3, 14.1],
    ['mushroom_red', 22.4, 8.2], ['mushroom_red', 23.0, 14.2], ['mushroom_red', 28.6, 13.6],
  ].forEach(([t, c, r]) => addProp(t, c, r, { footY: r + 0.55 }));

  // --- KHU 3: Vách Núi & Cổng Hang (giống ảnh mẫu 1 — thông trên vách đá, pha lê xanh, tảng đá xám) ---
  [
    ['rock_gray_lg', 34.2, 8.4, true],
    ['rock_gray_md', 39.2, 8.5, true],
    ['rock_gray_lg', 43.4, 8.8, true],
    ['rock_gray_md', 43.4, 13.8, true],
    ['rock_gray_lg', 34.4, 15.4, true],
    ['rock_gray_md', 41.0, 16.8, true],
    ['rock_gray_sm', 35.4, 14.0, false],
    ['rock_gray_sm', 42.6, 11.4, false],
    ['rock_gray_sm', 39.6, 14.8, false],
    ['crystals', 45.2, 11.4, false],
    ['crystals', 40.4, 15.2, false],
  ].forEach(([t, c, r, isSolid]) => addProp(t, c, r, { solid: isSolid, footY: r + 0.8 }));

  // Thông núi mọc cả trên đỉnh vách đá & dưới thung lũng (giống ảnh mẫu 1!)
  [
    ['pine_teal', 34.6, 1.8], ['pine_forest', 39.2, 2.2], ['pine_emerald', 43.8, 2.0],
    ['pine_teal', 46.2, 9.5], ['pine_forest', 45.8, 15.5], ['pine_emerald', 45.2, 20.5],
    ['pine_teal', 34.0, 18.2], ['pine_forest', 34.8, 21.0],
    ['pine_teal', 42.2, 18.0], ['pine_forest', 41.0, 21.0],
  ].forEach(([t, c, r]) => addProp(t, c, r, { solid: true, footY: r + 0.9 }));

  [[34.6, 9.8], [38.6, 10.2], [35.6, 16.8], [39.6, 18.8]].forEach(([c, r]) => {
    addProp('cattail', c, r, { footY: r + 0.7 });
  });

  // =========================================================================
  // 7. VẬT THỂ ĐỘNG (LỬA TRẠI, KHÓI, LÒ RÈN)
  // =========================================================================
  const animatedObjects = [
    { id: 'village_furnace', kind: 'furnace', col: 1.5, row: 7.1, footY: 8.1 },
    { id: 'forest_bonfire',  kind: 'bonfire', col: 28.2, row: 8.6, footY: 9.1 },
    { id: 'cave_fire_l',     kind: 'bonfire', col: 39.6, row: 9.5, footY: 9.9 },
    { id: 'cave_fire_r',     kind: 'bonfire', col: 43.6, row: 9.5, footY: 9.9 },
  ];
  animatedObjects.forEach(obj => {
    const sc = Math.floor(obj.col);
    const sr = Math.floor(obj.row);
    if (sr >= 0 && sr < MAP_ROWS && sc >= 0 && sc < MAP_COLS) solid[sr][sc] = 1;
  });

  // Bảo đảm chắc chắn mọi khu vực đi lại, cầu, vườn 4x4 và vùng tương tác không bị chặn
  const clearWalkable = (c0, r0, c1, r1) => setSolidRect(c0, r0, c1, r1, 0);
  clearWalkable(PLOT_ORIGIN_X, PLOT_ORIGIN_Y, PLOT_ORIGIN_X + 3, PLOT_ORIGIN_Y + 3);
  clearWalkable(0, 11, 5, 14); // Lối đi phía Tây từ Nông Trại sang Làng Cổ Bên Sông!
  clearWalkable(10, 8, 13, 11);
  clearWalkable(3, 8, 6, 10);
  clearWalkable(14, 8, 15, 9);
  clearWalkable(15, 11, 19, 13);
  clearWalkable(22, 10, 28, 12); // Sân trước Xe Bán Vật Phẩm trong rừng
  clearWalkable(30, 11, 34, 13);
  clearWalkable(36, 11, 40, 13);
  clearWalkable(40, 9, 42, 11);

  // Chặn 2 thành lan can + 4 trụ gỗ trên & dưới của 3 cây cầu gỗ (không cho đứng đè lên trụ cầu!)
  for (const bx of [17.0, 32.0, 38.0]) {
    propColliders.push({ x: bx, y: 11.38, rx: 1.38, ry: 0.28 }); // Thành cầu & trụ gỗ phía Bắc
    propColliders.push({ x: bx, y: 13.72, rx: 1.38, ry: 0.26 }); // Thành cầu & trụ gỗ phía Nam
  }

  return { ground, solid, buildings, props, propColliders, animatedObjects };
}

export const WORLD_DATA = buildWorldData();

export function isTileBlocked(wx, wy) {
  if (wx < 0.6 || wx > MAP_COLS - 0.6 || wy < 1.8 || wy > MAP_ROWS - 0.5) return true;
  const r = 0.24;
  const pts = [
    [wx - r, wy - r * 0.5],
    [wx + r, wy - r * 0.5],
    [wx - r, wy + r * 0.6],
    [wx + r, wy + r * 0.6],
  ];
  for (const [px, py] of pts) {
    const col = Math.floor(px);
    const row = Math.floor(py);
    if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
    if (WORLD_DATA.solid[row][col]) return true;
  }
  // Kiểm tra hitbox gọn sát gốc cây, đá, hàng rào (vướng vừa khít, không vướng xa!)
  for (const c of WORLD_DATA.propColliders) {
    if (Math.abs(wx - c.x) < c.rx + 0.16 && Math.abs(wy - c.y) < c.ry + 0.12) return true;
  }
  return false;
}

// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] BookCodexModal.jsx — Sổ Bách Khoa Kiểu Pixel Grimoire
// - Phong cách sách mở cổ điển (Collection Book): bìa da nâu, trang giấy da kem,
//   dải tab icon gắn liền rìa phải (mục đang chọn sáng liền trang sách!).
// - Bố cục 2 trang TRÁI (Lưới chọn ô vuông có khung góc pixel) ↔ PHẢI (Bảng chi tiết nhân vật / quái / item / hiệu ứng)!
// - Từ điển 100 từ giữ đúng 10 từ/trang (5 trái + 5 phải), TUYỆT ĐỐI KHÔNG SCROLLBAR!
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import {
  CROPS, ROLES, COMBAT_ITEMS, MONSTER_DEFS, MONSTER_TIERS, getMonsterTier, getMonsterRewards,
  EFFECT_GUIDE, heroSpritePath, COLLECTIBLES, COLLECTIBLE_SETS, COLLECTIBLE_RARITIES, getCollectionBonuses
} from '../data/gameCatalog';
import { wordFarmApi, getConnectionMode } from '../services/wordFarmApi';
import { soundFx } from '../game/soundFx';
import { renderCodexWorldMap } from '../game/worldTilemapRenderer';
import PixelFxSprite from './PixelFxSprite';

const BOOKMARKS = [
  { id: 'roles',      label: `${Object.keys(ROLES).length} ROLES`, icon: '/assets/Hero2D/Tanker/Tanker/rotations/south-east.png' },
  { id: 'monsters',   label: 'QUÁI VẬT', icon: '/assets/TemplateObject/Icons/eyeball_true_sight.png' },
  { id: 'items',      label: '24 ITEMS', icon: '/assets/TemplateObject/Icons/potion_health_jar.png' },
  { id: 'effects',    label: `${EFFECT_GUIDE.length} HIỆU ỨNG`, icon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png' },
  { id: 'collection', label: 'SƯU TẬP',  icon: '/assets/Collectibles/golden_trophy.png' },
  { id: 'map',        label: 'BẢN ĐỒ',   icon: '/assets/Collectibles/map_scroll.png' },
  { id: 'vocab',      label: 'TỪ VỰNG',  icon: '/assets/TemplateObject/Icons/scroll_ancient_hint.png' },
  { id: 'settings',   label: 'CÀI ĐẶT',  icon: '/assets/TemplateObject/Icons/key_rusty_bronze.png' },
];

const ROLE_DETAILS = {
  Farmer: {
    titleEn: 'Village Farmer',
    weaponType: 'Cận chiến • Chọt giáo',
    skillName: 'Spear Thrust & Scarecrow',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png',
    passive: 'Bù Nhìn Rơm đỡ hộ 2 HP đầu trận. Combo x2 hồi +1 HP. Thắng màn nhận +25% Vàng.',
    strategy: 'Không bị cấm bất kỳ quả nào — cực kỳ linh hoạt cho cả tân thủ lẫn cày vàng!',
  },
  Ranger: {
    titleEn: 'Forest Archer',
    weaponType: 'Tầm xa • Bắn tên xuyên rào',
    skillName: 'Double Shot & Eagle Eye',
    skillIcon: '/assets/TemplateObject/Icons/arrow_piercing.png',
    passive: 'Bỏ qua Khiêu Khích & bắn trúng 100% Quái Bay. +15% Chí Mạng/Cà Rốt (tối đa 45%). Tự mở chữ cái đầu!',
    strategy: 'Quả Tủ: Cà Rốt (+1 HP). Bị CẤM mang Bí Ngô — hãy kết hợp Cà Rốt + Dưa Hấu!',
  },
  Assassin: {
    titleEn: 'Shadow Assassin',
    weaponType: 'Cận chiến • Chém 2 nhát',
    skillName: 'Double Slash & 10s Blitz',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/swiftness.png',
    passive: 'Đòn đầu mỗi đợt x2 DMG, né đòn 30%. Giải đúng trong 10s Thần Tốc được thưởng thêm +1 lượt đánh!',
    strategy: 'Quả Tủ: Cà Chua (3 HP). Cấm Dưa Hấu, tối đa 2 Bí Ngô (-3s Thần Tốc mỗi quả).',
  },
  Paladin: {
    titleEn: 'Holy Guardian',
    weaponType: 'Cận chiến • Kiếm đơn vàng',
    skillName: 'Holy Aegis & Counter',
    skillIcon: '/assets/TemplateObject/Icons/turtle_shell_shield.png',
    passive: 'Combo x3 dựng Khiên Thánh chặn 100% sát thương đòn đánh tiếp theo và phản lại 1 DMG vào quái!',
    strategy: 'Quả Tủ: Bí Ngô (6 HP — trâu nhất game!). Bị CẤM mang Cà Chua.',
  },
  Mage: {
    titleEn: 'Elemental Mage',
    weaponType: 'Tầm xa • 5 Nguyên Tố',
    skillName: 'Five Elements Surge',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/element_boost.png',
    passive: 'Bỏ qua Khiêu Khích. Mỗi đòn tung 1 trong 5 hệ (20%/hệ): Lửa đốt, Điện lan, Thảo hồi máu, Băng làm chậm, Phép xuyên giáp (-2 HP). Combo ≥ 2 tự mở nghĩa VN!',
    strategy: 'Quả Tủ: Dưa Hấu (5 HP). Bị CẤM mang Khoai Tây.',
  },
  Trapper: {
    titleEn: 'Wilderness Trapper',
    weaponType: 'Tầm xa • Nỏ & Bẫy Sắt',
    skillName: 'Iron Snare & Grounding',
    skillIcon: '/assets/TemplateObject/Icons/bear_trap_iron.png',
    passive: 'Bỏ qua Khiêu Khích & bắn trúng 100% Quái Bay. Tự động tắt Khiêu Khích, kéo Quái Bay xuống đất & gây Choáng; Combo chẵn (x2, x4...) hoãn +1 lượt quái!',
    strategy: 'Quả Tủ: Khoai Tây (4 HP). Bị CẤM mang Dưa Hấu — khắc tinh số 1 của Xương Kiếm Sĩ & Đầu Lâu Bay!',
  },
  Alchemist: {
    titleEn: 'Master Alchemist',
    weaponType: 'Tầm xa • Lọ Axit Ăn Mòn',
    skillName: 'Corrosive Flask & Splash',
    skillIcon: '/assets/TemplateObject/Icons/potion_toxic_acid.png',
    passive: 'Ném lọ độc tầm xa bỏ qua Khiêu Khích, gắn Axit vĩnh viễn (-1 HP mỗi lượt) lên mục tiêu. Đạt Combo ≥ 3 nổ lan gây 1 DMG & nhiễm Axit sang 1 quái kế bên!',
    strategy: 'Quả Tủ: Cà Chua (3 HP). Bị CẤM mang Bí Ngô — cực mạnh khi bào máu Boss & màn đông quái!',
  },
  Cleric: {
    titleEn: 'Light Cleric',
    weaponType: 'Tầm xa • Tia Sáng Thanh Tẩy',
    skillName: 'Purifying Beam & Blessing',
    skillIcon: '/assets/TemplateObject/Icons/potion_health_jar.png',
    passive: 'Phóng tia sáng tầm xa bỏ qua Khiêu Khích. Mỗi đòn tự động giải sạch Độc, Thiêu Đốt, Lạnh, Mù gợi ý & Ẩn chữ; Combo chẵn hồi +1 HP & +1 lượt Miễn Nhiễm!',
    strategy: 'Quả Tủ: Dưa Hấu (5 HP). Bị CẤM mang Cà Rốt — chuyên trị Nhện Độc, Mắt Quỷ & Pháp Sư Bóng Tối!',
  },
  Blacksmith: {
    titleEn: 'Iron Blacksmith',
    weaponType: 'Cận chiến • Búa Rèn Phá Giáp',
    skillName: 'Armor Breaker & Forge Guard',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Debuffs/defense_down.png',
    passive: 'Lao tới nện búa rèn xuyên giáp & phá sạch 100% Giáp mục tiêu (gây thêm +1 DMG lên quái có Giáp). Combo chẵn tự rèn +1 tầng Khiên & bật Gai Phản (2 DMG)!',
    strategy: 'Quả Tủ: Bí Ngô (6 HP). Bị CẤM mang Cà Rốt — khắc tinh hủy diệt Slime Giáp Vàng & Rồng Đá Cổ Đại!',
  },
  Bard: {
    titleEn: 'Arcane Bard',
    weaponType: 'Tầm xa • Sóng Âm Ma Thuật',
    skillName: 'Inspiring Ballad & Encore',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/lucky_boost.png',
    passive: 'Sóng âm tầm xa bỏ qua Khiêu Khích. Tăng +10 giây suy nghĩ mỗi lượt & tự mở nghĩa tiếng Việt từ Combo x1! Combo x3 gây 1 DMG toàn sân và thưởng +20% Vàng & EXP!',
    strategy: 'Quả Tủ: Cà Rốt (2 HP). Bị CẤM mang Khoai Tây — hoàn hảo cho người muốn luyện từ vựng thong thả & cày EXP!',
  },
  Gundam: {
    titleEn: 'RX-78 Mecha Gundam',
    weaponType: 'Tầm xa / Cận chiến • Súng Beam & Đao Beam',
    skillName: 'Beam Rifle & Newtype Saber',
    skillIcon: '/assets/Hero2D/Gundam/Gundam/actions/portrait.png',
    passive: 'Bắn Súng Beam tầm xa xuyên Khiêu Khích & Quái Bay 100%. Khi đạt Combo chẵn (x2, x4...), kích hoạt Đao Beam Hồng chém xuyên Giáp (+1 DMG) & dựng +1 Khiên Năng Lượng (tối đa 2 tầng)!',
    strategy: 'Quả Tủ: Khoai Tây (4 HP). Không bị cấm quả nào — cơ giáp đa năng vừa bắn tỉa vừa phá giáp & phòng thủ cực bền!',
  },
};

/** Biểu tượng Cuốn Sách Bách Khoa 16-bit Pixel Art sắc nét */
export function PixelBookIcon({ size = '1.85rem' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      style={{ display: 'block', imageRendering: 'pixelated', shapeRendering: 'crispEdges', flexShrink: 0 }}
      aria-hidden="true"
    >
      {/* Viền đen pixel */}
      <rect x="2" y="1" width="12" height="14" fill="#24140b" />
      <rect x="1" y="2" width="14" height="12" fill="#24140b" />
      {/* Gáy sách màu nâu đậm */}
      <rect x="2" y="2" width="3" height="12" fill="#6b341c" />
      <rect x="3" y="2" width="1" height="12" fill="#8c4727" />
      {/* Bìa sách đỏ rượu / da cổ */}
      <rect x="5" y="2" width="8" height="10" fill="#9c3328" />
      <rect x="6" y="3" width="6" height="8" fill="#b84233" />
      {/* Họa tiết chữ thập / phù hiệu vàng giữa bìa */}
      <rect x="8" y="4" width="2" height="6" fill="#facc15" />
      <rect x="7" y="6" width="4" height="2" fill="#facc15" />
      {/* Nút khóa vàng rìa bìa */}
      <rect x="12" y="6" width="2" height="2" fill="#fde047" />
      {/* Mép trang giấy kem dưới đáy sách */}
      <rect x="5" y="12" width="8" height="2" fill="#f5e6c4" />
      <rect x="5" y="13" width="8" height="1" fill="#d9c091" />
      {/* Dải ruy-băng đánh dấu trang xanh ngọc */}
      <rect x="10" y="13" width="2" height="3" fill="#22c55e" />
      <rect x="10" y="15" width="1" height="1" fill="#15803d" />
    </svg>
  );
}

export default function BookCodexModal({
  snapshot,
  onClose,
  onRoleChange,
  onLogout,
  initialTab = 'roles',
  initialMonsterCode = null,
  inBattle = false,
  currentScene = 'farm',
  playerPos = null,
}) {
  const [tab, setTab] = useState(initialTab);
  const mapCanvasRef = useRef(null);
  const [vocabPage, setVocabPage] = useState(1);
  const [vocabFilter, setVocabFilter] = useState('all');
  const [vocabData, setVocabData] = useState({ page: 1, totalPages: 10, items: [] });

  // State chọn mục bên Trang Trái -> Hiển thị chi tiết bên Trang Phải!
  const roleList = Object.values(ROLES);
  const initRoleIdx = roleList.findIndex(r => r.id === (snapshot.role || 'Farmer'));
  const [rolePage, setRolePage] = useState(initRoleIdx >= 0 ? Math.floor(initRoleIdx / 6) + 1 : 1);
  const [selectedRoleId, setSelectedRoleId] = useState(snapshot.role || 'Farmer');
  const allMonstersSorted = Object.values(MONSTER_DEFS).sort((a, b) => (a.rank || 1) - (b.rank || 1) || a.hp - b.hp);
  const [monsterRankFilter, setMonsterRankFilter] = useState(0); // 0 = Tất cả, 1..5 = lọc theo cấp quái
  const monsterList = monsterRankFilter > 0
    ? allMonstersSorted.filter(m => (m.rank || 1) === monsterRankFilter)
    : allMonstersSorted;
  const initMobIdx = initialMonsterCode ? allMonstersSorted.findIndex(m => m.code === initialMonsterCode) : -1;
  const [monsterPage, setMonsterPage] = useState(initMobIdx >= 0 ? Math.floor(initMobIdx / 9) + 1 : 1);
  const [selectedMonsterCode, setSelectedMonsterCode] = useState(
    initMobIdx >= 0 ? allMonstersSorted[initMobIdx].code : (allMonstersSorted[0]?.code || 'slime')
  );

  const [itemPage, setItemPage] = useState(1);
  const [selectedItemCode, setSelectedItemCode] = useState(COMBAT_ITEMS[0]?.code || 'empty_water_vial');
  const [effectPage, setEffectPage] = useState(1);
  const [effectFilter, setEffectFilter] = useState('all'); // 'all' | 'unseen'
  const [selectedEffectKey, setSelectedEffectKey] = useState(EFFECT_GUIDE[0]?.key || 'shield');
  const [colSetId, setColSetId] = useState(COLLECTIBLE_SETS[0].id);
  const [selectedColId, setSelectedColId] = useState(COLLECTIBLES[0].id);

  const [soundOn, setSoundOn] = useState(soundFx.enabled);
  const unlockedRoles = snapshot.unlockedRoles || ['Farmer'];

  useEffect(() => {
    if (tab === 'vocab') {
      wordFarmApi.getCodexPage(vocabPage, vocabFilter).then(setVocabData);
    }
  }, [tab, vocabPage, vocabFilter]);

  const switchTab = (id) => {
    soundFx.pageFlip();
    setTab(id);
  };

  // Phân trang lưới 3x2 cho Nhân Vật (6 chức vụ/trang -> 2 trang)
  const rolesPerPage = 6;
  const roleTotalPages = Math.max(1, Math.ceil(roleList.length / rolesPerPage));
  const safeRolePage = Math.min(rolePage, roleTotalPages);
  const pagedRoles = roleList.slice((safeRolePage - 1) * rolesPerPage, safeRolePage * rolesPerPage);

  // Phân trang lưới 3x3 cho Quái Vật (sắp xếp theo Cấp 1 -> Cấp 5!)
  const monstersPerPage = 9;
  const monsterTotalPages = Math.max(1, Math.ceil(monsterList.length / monstersPerPage));
  const safeMonsterPage = Math.min(monsterPage, monsterTotalPages);
  const pagedMonsters = monsterList.slice((safeMonsterPage - 1) * monstersPerPage, safeMonsterPage * monstersPerPage);
  const activeMonster = MONSTER_DEFS[selectedMonsterCode] || monsterList[0] || allMonstersSorted[0];
  const activeMonsterTier = getMonsterTier(activeMonster);
  const activeMonsterReward = getMonsterRewards(activeMonster);

  // Phân trang lưới 4x3 cho 24 Vật Phẩm (12 món/trang -> 2 trang)
  const itemsPerPage = 12;
  const itemTotalPages = Math.ceil(COMBAT_ITEMS.length / itemsPerPage);
  const pagedItems = COMBAT_ITEMS.slice((itemPage - 1) * itemsPerPage, itemPage * itemsPerPage);
  const activeItem = COMBAT_ITEMS.find(i => i.code === selectedItemCode) || COMBAT_ITEMS[0];

  // Phân trang lưới 4x3 cho 24 Hiệu Ứng Buff / Debuff (hỗ trợ lọc riêng các hiệu ứng CHƯA GẶP / CHƯA DÙNG!)
  const seenEffectsSet = new Set(snapshot.seenEffects || []);
  const unseenEffectCount = EFFECT_GUIDE.filter(e => !seenEffectsSet.has(e.key)).length;
  const filteredEffects = effectFilter === 'unseen'
    ? EFFECT_GUIDE.filter(e => !seenEffectsSet.has(e.key))
    : EFFECT_GUIDE;
  const effectsPerPage = 12;
  const effectTotalPages = Math.max(1, Math.ceil(filteredEffects.length / effectsPerPage));
  const safeEffectPage = Math.min(effectPage, effectTotalPages);
  const pagedEffects = filteredEffects.slice((safeEffectPage - 1) * effectsPerPage, safeEffectPage * effectsPerPage);

  const activeRole = ROLES[selectedRoleId] || ROLES.Farmer;
  const activeRoleUnlocked = unlockedRoles.includes(activeRole.id);
  const activeRoleDetail = ROLE_DETAILS[activeRole.id] || ROLE_DETAILS.Farmer;
  const activeEffect = EFFECT_GUIDE.find(e => e.key === selectedEffectKey) || EFFECT_GUIDE[0];
  const activeEffectSeen = seenEffectsSet.has(activeEffect.key);

  const resolveEffectSource = (src) => {
    if (src.kind === 'role') {
      const r = ROLES[src.id];
      if (!r) return null;
      return {
        key: `role:${r.id}`,
        kind: 'role',
        kindLabel: 'CHỨC VỤ',
        name: r.nameVi,
        icon: heroSpritePath(r.id, 'south-east'),
        note: src.note,
        onJump: () => {
          soundFx.keyClick();
          const idx = roleList.findIndex(x => x.id === r.id);
          if (idx >= 0) setRolePage(Math.floor(idx / 6) + 1);
          setSelectedRoleId(r.id);
          setTab('roles');
        },
      };
    }
    if (src.kind === 'item') {
      const it = COMBAT_ITEMS.find(i => i.code === src.id);
      if (!it) return null;
      return {
        key: `item:${it.code}`,
        kind: 'item',
        kindLabel: 'VẬT PHẨM',
        name: it.nameEn,
        icon: it.icon,
        note: src.note,
        onJump: () => {
          soundFx.keyClick();
          const idx = COMBAT_ITEMS.findIndex(x => x.code === it.code);
          if (idx >= 0) setItemPage(Math.floor(idx / 12) + 1);
          setSelectedItemCode(it.code);
          setTab('items');
        },
      };
    }
    if (src.kind === 'monster') {
      const m = MONSTER_DEFS[src.id];
      if (!m) return null;
      return {
        key: `monster:${m.code}`,
        kind: 'monster',
        kindLabel: m.boss ? 'BOSS' : 'QUÁI VẬT',
        name: m.name,
        icon: m.img,
        json: m.json || null,
        note: src.note,
        onJump: () => {
          soundFx.keyClick();
          setMonsterRankFilter(0);
          const idx = allMonstersSorted.findIndex(x => x.code === m.code);
          if (idx >= 0) setMonsterPage(Math.floor(idx / 9) + 1);
          setSelectedMonsterCode(m.code);
          setTab('monsters');
        },
      };
    }
    return null;
  };

  const seenSet = new Set(snapshot.seenMonsters || []);
  const cropName = (key) => CROPS.find(c => c.key === key)?.nameVi || key;
  const cropIcon = (key) => CROPS.find(c => c.key === key)?.icon;
  const bagQtyOf = (code) => snapshot.backpackItems?.find(b => b.itemCode === code)?.quantity || 0;

  const tabHeading = {
    roles: `BÁCH KHOA • ${roleList.length} NHÂN VẬT`,
    monsters: 'BÁCH KHOA • QUÁI VẬT & BOSS',
    items: 'BÁCH KHOA • 24 VẬT PHẨM',
    effects: 'BÁCH KHOA • HIỆU ỨNG',
    collection: 'BÁCH KHOA • SƯU TẬP CỔ VẬT',
    map: 'BÁCH KHOA • BẢN ĐỒ THẾ GIỚI',
    vocab: 'BÁCH KHOA • 100 TỪ NÔNG SẢN',
    settings: 'BÁCH KHOA • HỒ SƠ & CÀI ĐẶT',
  }[tab];

  useEffect(() => {
    if (tab === 'map' && mapCanvasRef.current) {
      renderCodexWorldMap(mapCanvasRef.current, playerPos, currentScene);
    }
  }, [tab, playerPos, currentScene]);

  const renderVocabRow = (w) => (
    <div key={w.id} className="grimoire-vocab-row">
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.84rem', color: '#2f1c10' }}>
            {w.id}. {w.word}
          </strong>
          <span style={{ fontSize: '1.04rem', fontWeight: 700, color: '#6b4423' }}>({w.meaningVi})</span>
        </div>
        <div style={{ fontSize: '0.94rem', color: '#4f3822', lineHeight: 1.2 }}>{w.clueVi}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', flexShrink: 0 }}>
        <button className="px-btn px-btn--blue px-btn--sm" onClick={() => soundFx.speakEnglish(w.word)} title="Nghe phát âm">🔊</button>
        <span style={{
          fontFamily: 'var(--font-pixel-title)', fontSize: '0.6rem', padding: '0.2rem 0.36rem',
          background: w.mastery === 'Mastered' ? '#2e8b44' : (w.mastery === 'NeedReview' ? '#c93838' : '#8d7a5b'),
          color: '#fff', border: '0.12rem solid #3a2618', minWidth: '3.9rem', textAlign: 'center'
        }}>
          {w.mastery === 'Mastered' ? 'THUỘC' : (w.mastery === 'NeedReview' ? 'ÔN LẠI' : 'MỚI')}
        </span>
      </div>
    </div>
  );

  return (
    <div className="modal-backdrop grimoire-backdrop" onClick={() => { soundFx.bookClose(); onClose(); }}>
      <div className="grimoire-shell" onClick={e => e.stopPropagation()}>
        {/* THANH TIÊU ĐỀ TRÊN CÙNG GIỐNG ẢNH MẪU: NÚT QUAY LẠI (TRÁI) + CHỮ COLLECTION (GIỮA) */}
        <div className="grimoire-topbar">
          <button className="grimoire-back-btn" onClick={() => { soundFx.bookClose(); onClose(); }} title="Đóng Sổ (ESC)">
            ◀ ESC
          </button>
          <h2 className="grimoire-main-title">{tabHeading}</h2>
          <div style={{ width: '5.5rem' }} />
        </div>

        {/* THÂN CUỐN SÁCH MỞ + DẢI TAB ICON RÌA PHẢI */}
        <div className="grimoire-book-row">
          <div className="grimoire-leather-cover">
            <div className="grimoire-pages">

              {/* ================================================================= */}
              {/* TAB 1: 5 NHÂN VẬT — TRÁI: LƯỚI CHỌN NHÂN VẬT | PHẢI: THÔNG TIN    */}
              {/* ================================================================= */}
              {tab === 'roles' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">DANH SÁCH CHỨC VỤ ({roleList.length})</span>
                      <span style={{ fontSize: '0.94rem', color: '#6b4b2a' }}>Đã mở: {unlockedRoles.length}/{roleList.length}</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--3x2">
                      {[...pagedRoles, ...Array(Math.max(0, rolesPerPage - pagedRoles.length)).fill(null)].map((r, idx) => {
                        if (!r) return <div key={`empty_r_${idx}`} className="grimoire-cell grimoire-cell--locked" />;
                        const isSelected = selectedRoleId === r.id;
                        const isEquipped = snapshot.role === r.id;
                        const isUnlocked = unlockedRoles.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedRoleId(r.id); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            {isEquipped && <span className="grimoire-cell-tag">ĐANG DÙNG</span>}
                            {!isUnlocked && <span className="grimoire-cell-tag grimoire-cell-tag--boss">KHÓA</span>}
                            <img
                              src={heroSpritePath(r.id, 'south-east')}
                              alt={r.nameVi}
                              style={{
                                width: '4.6rem', height: '4.6rem',
                                filter: isUnlocked ? 'none' : 'brightness(0) opacity(0.68)'
                              }}
                            />
                            <span className="grimoire-cell-name">{isUnlocked ? r.nameVi : `${r.nameVi} (${r.price}G)`}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={safeRolePage <= 1} onClick={() => { soundFx.keyClick(); setRolePage(p => Math.max(1, p - 1)); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', color: '#4a321b' }}>
                        {safeRolePage} / {roleTotalPages} • {ROLES[snapshot.role]?.nameVi.toUpperCase()}
                      </span>
                      <button className="grimoire-arrow-btn" disabled={safeRolePage >= roleTotalPages} onClick={() => { soundFx.keyClick(); setRolePage(p => Math.min(roleTotalPages, p + 1)); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: THÔNG TIN CHI TIẾT NHÂN VẬT ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">
                        {activeRole.nameVi} ({activeRole.id})
                      </div>
                      <div className="grimoire-skill-badge-box">
                        <img src={activeRoleDetail.skillIcon} alt="Skill" style={{ width: '2.4rem', height: '2.4rem' }} />
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img
                          src={heroSpritePath(activeRole.id, 'south-east')}
                          alt={activeRole.id}
                          style={{ width: '5.4rem', height: '5.4rem', filter: activeRoleUnlocked ? 'none' : 'brightness(0) opacity(0.72)' }}
                        />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">★★★ {activeRoleDetail.titleEn}</div>
                        <div className="grimoire-type-line">{activeRoleDetail.weaponType}</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-item">
                            <span style={{ color: '#207a36', fontWeight: 700 }}>Quả Tủ (+1 HP):</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                              {activeRole.favorite ? (
                                <>
                                  <img src={cropIcon(activeRole.favorite)} alt="" style={{ width: '1.25rem', height: '1.25rem' }} />
                                  <strong>{cropName(activeRole.favorite)}</strong>
                                </>
                              ) : <strong>Tự do</strong>}
                            </div>
                          </div>
                          <div className="grimoire-stat-item">
                            <span style={{ color: '#b92b2b', fontWeight: 700 }}>Quả Bị Cấm:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                              {activeRole.banned?.length ? (
                                <>
                                  <img src={cropIcon(activeRole.banned[0])} alt="" style={{ width: '1.25rem', height: '1.25rem' }} />
                                  <strong>{activeRole.banned.map(cropName).join(', ')}</strong>
                                </>
                              ) : <strong>Không cấm</strong>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src={activeRoleDetail.skillIcon} alt="Skill" style={{ width: '2.2rem', height: '2.2rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            {activeRoleDetail.skillName}
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Kỹ năng độc quyền chức vụ</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc">{activeRoleDetail.passive}</p>
                      <p className="grimoire-skill-tip"><strong>Chiến thuật:</strong> {activeRoleDetail.strategy}</p>
                    </div>

                    <div className="grimoire-detail-footer">
                      {inBattle ? (
                        <button className="px-btn px-btn--wood" disabled style={{ width: '100%', padding: '0.55rem' }}>
                          {snapshot.role === activeRole.id ? '★ CHỨC VỤ ĐANG CHIẾN ĐẤU' : 'VỀ NÔNG TRẠI ĐỂ ĐỔI CHỨC VỤ'}
                        </button>
                      ) : activeRoleUnlocked ? (
                        <button
                          className={`px-btn ${snapshot.role === activeRole.id ? 'px-btn--gold' : ''}`}
                          style={{ width: '100%', padding: '0.55rem' }}
                          onClick={() => { soundFx.harvest(); onRoleChange?.(activeRole.id); }}
                        >
                          {snapshot.role === activeRole.id ? '★ ĐANG SỬ DỤNG CHỨC VỤ NÀY' : `CHỌN CHỨC VỤ ${activeRole.nameVi.toUpperCase()}`}
                        </button>
                      ) : (
                        <button className="px-btn px-btn--wood" disabled style={{ width: '100%', padding: '0.55rem' }}>
                          CHƯA MỞ KHÓA — MUA TẠI CHỢ QUÊ ({activeRole.price}G)
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 2: QUÁI VẬT & BOSS — TRÁI: LƯỚI 3x3 | PHẢI: CHI TIẾT QUÁI     */}
              {/* ================================================================= */}
              {tab === 'monsters' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar" style={{ marginBottom: '0.28rem' }}>
                      <span className="grimoire-subbar-title">BÁCH KHOA QUÁI ({allMonstersSorted.length})</span>
                      <span style={{ fontSize: '0.9rem', color: '#6b4b2a' }}>Đã gặp: {seenSet.size}/{allMonstersSorted.length}</span>
                    </div>

                    {/* Dải lọc nhanh theo 5 Cấp Quái */}
                    <div style={{ display: 'flex', gap: '0.2rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => { soundFx.keyClick(); setMonsterRankFilter(0); setMonsterPage(1); }}
                        style={{
                          padding: '0.12rem 0.36rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.52rem',
                          background: monsterRankFilter === 0 ? '#4b2d18' : '#ead4ae',
                          color: monsterRankFilter === 0 ? '#fff5d6' : '#4b2d18',
                          border: '0.1rem solid #4b2d18',
                        }}
                      >
                        TẤT CẢ
                      </button>
                      {[1, 2, 3, 4, 5].map(rk => {
                        const t = MONSTER_TIERS[rk];
                        const isOn = monsterRankFilter === rk;
                        return (
                          <button
                            key={rk}
                            type="button"
                            onClick={() => {
                              soundFx.keyClick();
                              setMonsterRankFilter(rk);
                              setMonsterPage(1);
                              const first = allMonstersSorted.find(m => (m.rank || 1) === rk);
                              if (first) setSelectedMonsterCode(first.code);
                            }}
                            title={`${t.label} (+${t.dropGold}G • +${t.dropExp} EXP)`}
                            style={{
                              padding: '0.12rem 0.32rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.5rem',
                              background: isOn ? t.color : t.bg,
                              color: isOn ? '#fff' : t.color,
                              border: `0.1rem solid ${t.color}`,
                            }}
                          >
                            C{rk} {t.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-grid grimoire-grid--3x3">
                      {[...pagedMonsters, ...Array(Math.max(0, monstersPerPage - pagedMonsters.length)).fill(null)].map((m, idx) => {
                        if (!m) return <div key={`empty_m_${idx}`} className="grimoire-cell grimoire-cell--locked" />;
                        const isSelected = activeMonster.code === m.code;
                        const isSeen = seenSet.has(m.code);
                        const mTier = getMonsterTier(m);
                        return (
                          <button
                            key={m.code}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedMonsterCode(m.code); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            <span
                              className="grimoire-cell-tag"
                              style={{ background: mTier.color, color: '#fff', fontSize: '0.46rem', padding: '0.06rem 0.24rem' }}
                            >
                              C{mTier.rank}•{mTier.shortLabel}
                            </span>
                            {m.json ? (
                              <PixelFxSprite
                                imgSrc={m.img}
                                jsonSrc={m.json}
                                width="3.3rem"
                                height="3.3rem"
                                fps={16}
                                loop={true}
                                style={{ filter: isSeen || m.boss ? 'none' : 'brightness(0.82) contrast(1.05)' }}
                              />
                            ) : (
                              <img
                                src={m.img}
                                alt={m.name}
                                style={{
                                  width: m.boss ? '3.9rem' : '3.3rem',
                                  height: m.boss ? '3.9rem' : '3.3rem',
                                  objectFit: 'contain',
                                  filter: isSeen || m.boss ? 'none' : 'brightness(0.82) contrast(1.05)'
                                }}
                              />
                            )}
                            <span className="grimoire-cell-name">{m.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={safeMonsterPage <= 1} onClick={() => { soundFx.keyClick(); setMonsterPage(p => Math.max(1, p - 1)); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{safeMonsterPage} / {monsterTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={safeMonsterPage >= monsterTotalPages} onClick={() => { soundFx.keyClick(); setMonsterPage(p => Math.min(monsterTotalPages, p + 1)); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT QUÁI ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeMonster.name}</div>
                      <div className="grimoire-skill-badge-box">
                        <span
                          className="tier-badge"
                          style={{ fontSize: '0.62rem', background: activeMonsterTier.color, color: '#fff', borderColor: '#2c1507' }}
                        >
                          {activeMonsterTier.shortLabel}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box grimoire-portrait-box--dark">
                        {activeMonster.json ? (
                          <PixelFxSprite
                            imgSrc={activeMonster.img}
                            jsonSrc={activeMonster.json}
                            width="5.2rem"
                            height="5.2rem"
                            fps={22}
                            loop={true}
                          />
                        ) : (
                          <img src={activeMonster.img} alt={activeMonster.name} style={{ width: '5.2rem', height: '5.2rem', objectFit: 'contain' }} />
                        )}
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line" style={{ color: activeMonsterTier.color }}>
                          {activeMonsterTier.stars} {activeMonsterTier.label}
                        </div>
                        <div className="grimoire-type-line">
                          {seenSet.has(activeMonster.code) ? 'Trạng thái: Đã chạm trán' : 'Trạng thái: Chưa gặp trong hang'}
                        </div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/potion_health_small.png" alt="HP" style={{ width: '1.15rem', height: '1.15rem' }} />
                            <span>HP: <strong>{activeMonster.hp}</strong> • DMG: <strong>{activeMonster.dmg}</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/potion_void_hourglass.png" alt="Timer" style={{ width: '1.15rem', height: '1.15rem' }} />
                            <span>Nhịp: <strong>{activeMonster.timer}T</strong> • <strong>{activeMonster.taunt ? 'Khiêu Khích' : activeMonster.stealth ? 'Tàng Hình' : activeMonster.flying ? 'Bay' : activeMonster.thorns ? 'Phản Điện' : activeMonster.armor ? `Giáp ${activeMonster.armor}` : 'Thường'}</strong></span>
                          </div>
                          <div className="grimoire-stat-pill" style={{ background: '#fff7d6', borderColor: '#c98a12' }}>
                            <img src="/assets/TemplateObject/Icons/coin_gold_giant.png" alt="Gold" style={{ width: '1.15rem', height: '1.15rem' }} />
                            <span>
                              Rớt Vàng: <strong style={{ color: '#9a5b08' }}>+{activeMonsterReward.gold}G</strong>
                              {activeMonsterReward.bonusGold > 0 ? ` (+${activeMonsterReward.bonusGold}G thưởng)` : ''}
                            </span>
                          </div>
                          <div className="grimoire-stat-pill" style={{ background: '#e7f5ff', borderColor: '#0284c7' }}>
                            <img src="/assets/Effect/BuffsAndDebuffs/Buffs/lucky_boost.png" alt="EXP" style={{ width: '1.15rem', height: '1.15rem' }} />
                            <span>Rớt EXP: <strong style={{ color: '#0369a1' }}>+{activeMonsterReward.exp} EXP</strong></span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src="/assets/TemplateObject/Icons/eyeball_true_sight.png" alt="Skill" style={{ width: '2.1rem', height: '2.1rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            KỸ NĂNG & ĐẶC TÍNH
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Mã hệ thống: {activeMonster.code}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc">{activeMonster.skill}</p>
                      <p className="grimoire-skill-tip" style={{ color: '#1b6e32' }}>
                        <strong>Cách khắc chế:</strong> {activeMonster.counter}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 3: 24 VẬT PHẨM — TRÁI: LƯỚI 4x3 (2 TRANG) | PHẢI: CHI TIẾT    */}
              {/* ================================================================= */}
              {tab === 'items' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">24 VẬT PHẨM CHIẾN ĐẤU (D → SS)</span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Bấm vật phẩm để xem công dụng</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--4x3">
                      {pagedItems.map(it => {
                        const isSelected = activeItem.code === it.code;
                        const qty = bagQtyOf(it.code);
                        return (
                          <button
                            key={it.code}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedItemCode(it.code); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            <span className={`tier-badge tier-${it.tier} grimoire-cell-tier`}>
                              {it.tier === 'SPlus' ? 'S+' : it.tier}
                            </span>
                            <img src={it.icon} alt={it.nameEn} style={{ width: '2.7rem', height: '2.7rem' }} />
                            <span className="grimoire-cell-name">x{qty}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={itemPage <= 1} onClick={() => { soundFx.keyClick(); setItemPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{itemPage} / {itemTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={itemPage >= itemTotalPages} onClick={() => { soundFx.keyClick(); setItemPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT VẬT PHẨM ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeItem.nameVi || activeItem.nameEn}</div>
                      <div className="grimoire-skill-badge-box">
                        <span className={`tier-badge tier-${activeItem.tier}`} style={{ fontSize: '0.78rem', padding: '0.2rem 0.45rem' }}>
                          {activeItem.tier === 'SPlus' ? 'S+' : activeItem.tier}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img src={activeItem.icon} alt={activeItem.nameVi || activeItem.nameEn} style={{ width: '4.8rem', height: '4.8rem' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Vật Phẩm Chiến Đấu • Hạng {activeItem.tier === 'SPlus' ? 'S+' : activeItem.tier}</div>
                        <div className="grimoire-type-line">Mua tại Dược Sư Ngọc Như &amp; Quầy Chiến Thuật Làng Cổ</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/coin_gold_giant.png" alt="Gold" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>Giá mua: <strong>{activeItem.price}G</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/UI/chest.png" alt="Bag" style={{ width: '1.3rem', height: '1rem' }} />
                            <span>Đang có: <strong>x{bagQtyOf(activeItem.code)}</strong></span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src={activeItem.icon} alt="" style={{ width: '2.1rem', height: '2.1rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            CÔNG DỤNG CHỦ ĐỘNG / NỘI TẠI
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Tên tiếng Anh: {activeItem.nameEn}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc" style={{ fontSize: '1.14rem' }}>{activeItem.descVi || activeItem.descEn}</p>
                      <p className="grimoire-skill-tip">
                        <strong>Mẹo chiến đấu:</strong> Mang tối đa 6 món vào Túi Đồ Hang (hoặc 3 món vào Hang Cổ Phía Bắc). Vật phẩm gây sát thương (Bom Lửa Đỏ, Mũi Tên Phá Giáp) hạ sạch quái sẽ kích hoạt Chiến Thắng ngay lập tức!
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 4: 24 HIỆU ỨNG BUFF/DEBUFF — TRÁI: LƯỚI 4x3 (2 TRANG) | PHẢI: GIẢI THÍCH & NGUỒN */}
              {/* ================================================================= */}
              {tab === 'effects' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">
                        ĐÃ GẶP/DÙNG: {EFFECT_GUIDE.length - unseenEffectCount}/{EFFECT_GUIDE.length}
                      </span>
                      <div style={{ display: 'flex', gap: '0.24rem' }}>
                        <button
                          type="button"
                          className={`px-btn px-btn--sm ${effectFilter === 'all' ? 'px-btn--gold' : 'px-btn--wood'}`}
                          onClick={() => { soundFx.keyClick(); setEffectFilter('all'); setEffectPage(1); }}
                        >
                          Tất cả
                        </button>
                        <button
                          type="button"
                          className={`px-btn px-btn--sm ${effectFilter === 'unseen' ? 'px-btn--red' : 'px-btn--wood'}`}
                          onClick={() => { soundFx.keyClick(); setEffectFilter('unseen'); setEffectPage(1); }}
                        >
                          Chưa gặp ({unseenEffectCount})
                        </button>
                      </div>
                    </div>

                    {filteredEffects.length === 0 ? (
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#2e7d32', fontWeight: 700, fontSize: '1.05rem', padding: '1rem' }}>
                        🎉 Bạn đã gặp và sử dụng đầy đủ toàn bộ {EFFECT_GUIDE.length}/{EFFECT_GUIDE.length} hiệu ứng trong trận đấu!
                      </div>
                    ) : (
                      <div className="grimoire-grid grimoire-grid--4x3">
                        {[...pagedEffects, ...Array(Math.max(0, effectsPerPage - pagedEffects.length)).fill(null)].map((ef, idx) => {
                          if (!ef) return <div key={`empty_e_${idx}`} className="grimoire-cell grimoire-cell--locked" />;
                          const isSelected = activeEffect.key === ef.key;
                          const isEfSeen = seenEffectsSet.has(ef.key);
                          return (
                            <button
                              key={ef.key}
                              type="button"
                              onClick={() => { soundFx.keyClick(); setSelectedEffectKey(ef.key); }}
                              className={`grimoire-cell ${isSelected ? 'selected' : ''} ${!isEfSeen ? 'grimoire-cell--unseen' : ''}`}
                              title={`${ef.name} — ${isEfSeen ? 'Đã gặp/dùng trong trận' : 'Chưa từng gặp hoặc chưa sử dụng'}`}
                            >
                              <span className={`grimoire-cell-tag ${isEfSeen ? '' : 'grimoire-cell-tag--unseen'}`}>
                                {isEfSeen ? '✓' : 'CHƯA'}
                              </span>
                              <div style={{
                                width: '2.55rem', height: '2.55rem', background: '#271911',
                                border: '0.14rem solid #4b2d18', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                opacity: isEfSeen ? 1 : 0.65,
                                filter: isEfSeen ? 'none' : 'grayscale(0.45)',
                              }}>
                                <img src={ef.icon} alt={ef.name} style={{ width: '2.05rem', height: '2.05rem' }} />
                              </div>
                              <span className="grimoire-cell-name">{ef.type}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={safeEffectPage <= 1} onClick={() => { soundFx.keyClick(); setEffectPage(p => Math.max(1, p - 1)); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{safeEffectPage} / {effectTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={safeEffectPage >= effectTotalPages} onClick={() => { soundFx.keyClick(); setEffectPage(p => Math.min(effectTotalPages, p + 1)); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT HIỆU ỨNG + TRẠNG THÁI ĐÃ GẶP + NGUỒN GÂY RA */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeEffect.name}</div>
                      <div className="grimoire-skill-badge-box">
                        <span style={{
                          fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', padding: '0.22rem 0.4rem',
                          background: activeEffect.type === 'Buff' ? '#2e9143' : (activeEffect.type === 'Debuff' ? '#c93b3b' : '#c98018'),
                          color: '#fff', border: '0.12rem solid #2c1507'
                        }}>
                          {activeEffect.type.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box grimoire-portrait-box--dark">
                        <img
                          src={activeEffect.icon}
                          alt={activeEffect.name}
                          style={{ width: '4.1rem', height: '4.1rem', opacity: activeEffectSeen ? 1 : 0.72, filter: activeEffectSeen ? 'none' : 'grayscale(0.35)' }}
                        />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Phân loại: {activeEffect.type}</div>
                        <div className="grimoire-type-line">
                          {activeEffect.type === 'Buff' ? 'Hiệu ứng có lợi cho Anh Hùng' : (activeEffect.type === 'Debuff' ? 'Bùa bất lợi cần hóa giải' : 'Đặc tính phòng thủ của Quái')}
                        </div>
                        <div className={`grimoire-seen-pill ${activeEffectSeen ? 'grimoire-seen-pill--seen' : 'grimoire-seen-pill--unseen'}`}>
                          {activeEffectSeen
                            ? '✓ ĐÃ GẶP / ĐÃ SỬ DỤNG TRONG TRẬN'
                            : '⚠ CHƯA TỪNG SỬ DỤNG / CHƯA GẶP TRONG TRẬN'}
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel" style={{ gap: '0.45rem' }}>
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box" style={{ background: '#271911' }}>
                          <img src={activeEffect.icon} alt="" style={{ width: '1.9rem', height: '1.9rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.78rem', color: '#2b180b' }}>
                            CƠ CHẾ HOẠT ĐỘNG
                          </div>
                          <div style={{ fontSize: '0.88rem', color: '#8f4718' }}>Status ID: {activeEffect.key}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc" style={{ fontSize: '1.02rem', margin: 0 }}>{activeEffect.desc}</p>

                      {/* NGUỒN GÂY RA HIỆU ỨNG: VẬT PHẨM / CHỨC VỤ / QUÁI VẬT */}
                      <div className="grimoire-sources-block">
                        <div className="grimoire-sources-title">
                          NGUỒN GÂY RA HIỆU ỨNG ({(activeEffect.sources || []).length}) — Bấm để xem chi tiết:
                        </div>
                        <div className="grimoire-sources-list">
                          {(activeEffect.sources || []).map(resolveEffectSource).filter(Boolean).map(src => (
                            <button
                              key={src.key}
                              type="button"
                              className={`grimoire-source-chip grimoire-source-chip--${src.kind}`}
                              onClick={src.onJump}
                              title={`Bấm để mở trang chi tiết ${src.name}`}
                            >
                              {src.json ? (
                                <PixelFxSprite imgSrc={src.icon} jsonSrc={src.json} width="1.55rem" height="1.55rem" fps={10} loop={true} />
                              ) : (
                                <img src={src.icon} alt={src.name} className="grimoire-source-icon" />
                              )}
                              <span className={`grimoire-source-kind grimoire-source-kind--${src.kind}`}>{src.kindLabel}</span>
                              <span className="grimoire-source-name">{src.name}</span>
                              {src.note && <span className="grimoire-source-note">({src.note})</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 5: TỪ ĐIỂN 100 TỪ (GIỮ ĐÚNG 10 TỪ/TRANG: 5 TRÁI + 5 PHẢI!)    */}
              {/* ================================================================= */}
              {tab === 'vocab' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">SỔ 100 TỪ ({snapshot.masteredVocabCount}/{snapshot.totalVocabCount})</span>
                      <div style={{ display: 'flex', gap: '0.24rem' }}>
                        {[['all', 'Tất cả'], ['Mastered', 'Thuộc'], ['NeedReview', 'Ôn lại']].map(([fk, fl]) => (
                          <button key={fk} className={`px-btn px-btn--sm ${vocabFilter === fk ? 'px-btn--gold' : 'px-btn--wood'}`}
                            onClick={() => { soundFx.keyClick(); setVocabFilter(fk); setVocabPage(1); }}>{fl}</button>
                        ))}
                      </div>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(5, 1fr)' }}>
                      {vocabData.items.slice(0, 5).map(renderVocabRow)}
                    </div>
                    <div className="grimoire-pager" style={{ justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.95rem', color: '#5c4328' }}>Cần ôn (Bắt sâu): <strong style={{ color: '#c92a2a' }}>{(snapshot.needReviewVocabIds || []).length} từ</strong></span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Bấm 🔊 nghe phát âm</span>
                    </div>
                  </div>

                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">
                        MỤC {(vocabData.page - 1) * 10 + 1} – {Math.min(vocabData.totalItems || 100, vocabData.page * 10)}
                      </span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>10 từ/trang • Không cuộn</span>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(5, 1fr)' }}>
                      {vocabData.items.slice(5, 10).map(renderVocabRow)}
                    </div>
                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={vocabPage <= 1} onClick={() => { soundFx.keyClick(); setVocabPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>TRANG {vocabData.page} / {vocabData.totalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={vocabPage >= vocabData.totalPages} onClick={() => { soundFx.keyClick(); setVocabPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 4B: BỘ SƯU TẬP 20 CỔ VẬT & 4 BUFF VĨNH VIỄN TRONG HANG ĐỘNG  */}
              {/* ================================================================= */}
              {tab === 'collection' && (() => {
                const ownedMap = snapshot.collectibles || {};
                const colBonuses = getCollectionBonuses(ownedMap);
                const curSet = COLLECTIBLE_SETS.find(s => s.id === colSetId) || COLLECTIBLE_SETS[0];
                const setItems = COLLECTIBLES.filter(c => c.setId === curSet.id);
                const setOwnedCount = setItems.filter(c => (ownedMap[c.id] || 0) > 0).length;
                const setDone = setOwnedCount === setItems.length;
                const activeCol = COLLECTIBLES.find(c => c.id === selectedColId) || setItems[0];
                const activeQty = ownedMap[activeCol.id] || 0;
                const activeRar = COLLECTIBLE_RARITIES[activeCol.rarity] || COLLECTIBLE_RARITIES.common;
                return (
                  <>
                    {/* TRANG TRÁI: 4 BỘ SƯU TẬP + LƯỚI 5 MÓN + TRẠNG THÁI BUFF BỘ */}
                    <div className="grimoire-page">
                      <div className="grimoire-subbar">
                        <span className="grimoire-subbar-title">🏆 BỘ SƯU TẬP ({colBonuses.ownedUnique}/{colBonuses.total})</span>
                        <span style={{ fontSize: '0.86rem', color: '#6b4b2a' }}>
                          Đủ bộ: <strong>{colBonuses.completedSetIds.length}/4</strong>
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.32rem', marginBottom: '0.45rem' }}>
                        {COLLECTIBLE_SETS.map(s => {
                          const sItems = COLLECTIBLES.filter(c => c.setId === s.id);
                          const cnt = sItems.filter(c => (ownedMap[c.id] || 0) > 0).length;
                          const isSel = s.id === curSet.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                soundFx.keyClick();
                                setColSetId(s.id);
                                if (sItems[0]) setSelectedColId(sItems[0].id);
                              }}
                              style={{
                                padding: '0.34rem 0.42rem',
                                background: isSel ? '#fff3c4' : '#ead4aa',
                                border: `0.15rem solid ${isSel ? s.color : '#6e4726'}`,
                                textAlign: 'left',
                                fontFamily: 'var(--font-pixel-body)',
                                fontSize: '0.86rem',
                                fontWeight: 700,
                                color: '#2b1508',
                                cursor: 'pointer',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <span>{s.nameVi}</span>
                              <span style={{ color: cnt === 5 ? '#15803d' : '#7c4a21' }}>{cnt}/5</span>
                            </button>
                          );
                        })}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.42rem', flex: 1, alignContent: 'start' }}>
                        {setItems.map(c => {
                          const qty = ownedMap[c.id] || 0;
                          const own = qty > 0;
                          const rar = COLLECTIBLE_RARITIES[c.rarity] || COLLECTIBLE_RARITIES.common;
                          const isSel = c.id === activeCol.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => { soundFx.keyClick(); setSelectedColId(c.id); }}
                              style={{
                                aspectRatio: '1 / 1.18',
                                padding: '0.3rem 0.2rem',
                                background: isSel ? '#fff6d6' : (own ? '#f8e6bd' : '#d6c19b'),
                                border: `0.16rem solid ${isSel ? '#d93829' : (own ? rar.border : '#7c5a37')}`,
                                boxShadow: own ? `0 0 0.45rem ${rar.glow}` : 'none',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                cursor: 'pointer',
                                position: 'relative',
                              }}
                            >
                              <span style={{ fontSize: '0.46rem', fontFamily: 'var(--font-pixel-title)', color: own ? rar.border : '#6b533b' }}>
                                {rar.label.toUpperCase()}
                              </span>
                              <img
                                src={c.icon}
                                alt={c.nameVi}
                                style={{
                                  width: '2.45rem', height: '2.45rem', imageRendering: 'pixelated', objectFit: 'contain',
                                  filter: own ? 'none' : 'brightness(0) opacity(0.45)',
                                }}
                              />
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: own ? '#2b1508' : '#6b533b', lineHeight: 1.1 }}>
                                {own ? `x${qty}` : '???'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div style={{
                        marginTop: 'auto', padding: '0.48rem 0.6rem',
                        background: setDone ? '#dcfce7' : '#f6e4bc',
                        border: `0.16rem solid ${setDone ? '#16a34a' : '#8b552b'}`,
                        fontSize: '0.88rem', color: setDone ? '#14532d' : '#4a2b13',
                      }}>
                        <strong>{setDone ? '✅ BUFF ĐANG KÍCH HOẠT:' : `🔒 Hoàn thành ${setOwnedCount}/5 để mở Buff:`}</strong>{' '}
                        {curSet.buffShort}
                      </div>
                    </div>

                    {/* TRANG PHẢI: CHI TIẾT CỔ VẬT + TỔNG HỢP 4 BUFF VĨNH VIỄN */}
                    <div className="grimoire-page grimoire-detail-page">
                      <div className="grimoire-name-header">
                        <div className="grimoire-name-banner">
                          {activeQty > 0 ? activeCol.nameVi : '??? (Chưa khám phá)'}
                        </div>
                      </div>

                      <div className="grimoire-profile-top">
                        <div
                          className="grimoire-portrait-box"
                          style={{
                            borderColor: activeQty > 0 ? activeRar.border : '#6e4726',
                            boxShadow: activeQty > 0 ? `inset 0 0 0.9rem ${activeRar.glow}` : 'none',
                          }}
                        >
                          <img
                            src={activeCol.icon}
                            alt={activeCol.nameVi}
                            style={{
                              width: '4.6rem', height: '4.6rem', imageRendering: 'pixelated', objectFit: 'contain',
                              filter: activeQty > 0 ? 'none' : 'brightness(0) opacity(0.45)',
                            }}
                          />
                        </div>
                        <div className="grimoire-stats-col">
                          <div className="grimoire-rank-line" style={{ color: activeRar.border }}>
                            Độ hiếm: {activeRar.label} • {activeQty > 0 ? `Đang có x${activeQty}` : 'Chưa sở hữu'}
                          </div>
                          <div className="grimoire-type-line">
                            📖 Từ vựng: <strong>{activeCol.vocabWord}</strong> — {activeCol.vocabMeaning}
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.2rem' }}>
                            <button
                              type="button"
                              className="px-btn px-btn--blue px-btn--sm"
                              onClick={() => soundFx.speakEnglish(activeCol.vocabWord)}
                            >
                              🔊 Phát âm
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grimoire-skill-box" style={{ marginTop: '0.45rem' }}>
                        <p className="grimoire-skill-desc" style={{ margin: 0 }}>
                          {activeQty > 0
                            ? activeCol.lore
                            : 'Có thể tìm thấy qua: Đài Quay Gacha ở Đền Cổ Ma Thuật, thắng Hang Động, hoặc Câu Cá ở Làng Cổ!'}
                        </p>
                      </div>

                      <div style={{ marginTop: 'auto', background: '#f5e1b5', border: '0.14rem solid #7c4a21', padding: '0.48rem 0.58rem' }}>
                        <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.6rem', color: '#4a250b', marginBottom: '0.28rem' }}>
                          ✨ TỔNG BUFF SƯU TẬP ĐANG KÍCH HOẠT
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.24rem', fontSize: '0.82rem' }}>
                          <span style={{ color: colBonuses.extraSec ? '#15803d' : '#785a3b' }}>
                            {colBonuses.extraSec ? '✅' : '⬜'} +{colBonuses.extraSec || 6}s lượt Hang
                          </span>
                          <span style={{ color: colBonuses.goldPct ? '#15803d' : '#785a3b' }}>
                            {colBonuses.goldPct ? '✅' : '⬜'} +20% Vàng Hang
                          </span>
                          <span style={{ color: colBonuses.startShield ? '#15803d' : '#785a3b' }}>
                            {colBonuses.startShield ? '✅' : '⬜'} +1 Khiên đầu trận
                          </span>
                          <span style={{ color: colBonuses.firstCropHp ? '#15803d' : '#785a3b' }}>
                            {colBonuses.firstCropHp ? '✅' : '⬜'} +1 HP Quả #1
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* ================================================================= */}
              {/* TAB BẢN ĐỒ THẾ GIỚI (ĐÃ CHUYỂN TỪ BÊN NGOÀI VÀO CUỐN SÁCH)        */}
              {/* ================================================================= */}
              {tab === 'map' && (() => {
                const sceneNames = {
                  farm: '🌾 Nông Trại & Vách Núi',
                  house: '🏠 Bên trong Nhà Chính',
                  village: '🏘️ Làng Cổ Bến Sông',
                  magic: '🔮 Đền Cổ Ma Thuật (Gacha)',
                };
                return (
                  <>
                    <div className="grimoire-page">
                      <div className="grimoire-subbar">
                        <span className="grimoire-subbar-title">BẢN ĐỒ: LÀNG • RỪNG • VÁCH NÚI</span>
                        <span style={{ fontSize: '0.86rem', color: '#6b4b2a', fontWeight: 700 }}>
                          {sceneNames[currentScene] || sceneNames.farm}
                        </span>
                      </div>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.6rem' }}>
                        <div style={{ width: '100%', padding: 6, background: '#241811', border: '3px solid #8a5a2b', borderRadius: 10 }}>
                          <canvas
                            ref={mapCanvasRef}
                            style={{ width: '100%', height: 'auto', display: 'block', imageRendering: 'pixelated', borderRadius: 6 }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.82rem', color: '#4a321b', fontWeight: 700 }}>
                          <span>🔴 Vị trí của bạn</span>
                          <span>🟨 Nhà & Rương</span>
                          <span>🟦 Lối đi Khu vực</span>
                          <span>🟪 Cổng Hang</span>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-page">
                      <div className="grimoire-subbar">
                        <span className="grimoire-subbar-title">CHỈ DẪN CÁC KHU VỰC</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.88rem', color: '#3b2412' }}>
                        <div className="grimoire-vocab-row"><strong>🏠 Nhà Chính (Tây Nông Trại)</strong><span>Trang trí nội thất, trưng bày Cổ Vật & nghỉ ngơi.</span></div>
                        <div className="grimoire-vocab-row"><strong>🌱 Vườn Trồng (Giữa Nông Trại)</strong><span>Xới đất, gieo hạt, tưới nước & học từ vựng.</span></div>
                        <div className="grimoire-vocab-row"><strong>🏘️ Làng Cổ (Đi sang Trái)</strong><span>7 NPC bán Hạt giống, Thuốc, Hero, Thú cưng, Nội thất.</span></div>
                        <div className="grimoire-vocab-row"><strong>🕳️ Hang Cổ Phía Bắc (Bắc Làng Cổ)</strong><span>Đấu PvE & PvP MOBA 44 chiêu thức theo đội / hỗn chiến.</span></div>
                        <div className="grimoire-vocab-row"><strong>🔮 Đền Ma Thuật (Nam Nông Trại)</strong><span>Quay Gacha Cổ Vật & mở khóa Buff bộ sưu tập.</span></div>
                        <div className="grimoire-vocab-row"><strong>🐉 Hang Quái Vật (Đông Vách Núi)</strong><span>Chinh phục 25 Màn đánh theo lượt & Boss Rồng Đá.</span></div>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* ================================================================= */}
              {/* TAB 6: CÀI ĐẶT & HỒ SƠ — TRÁI: HỒ SƠ NHÂN VẬT | PHẢI: PHÍM TẮT   */}
              {/* ================================================================= */}
              {tab === 'settings' && (
                <>
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{snapshot.displayName} • Lv.{snapshot.level}</div>
                    </div>
                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img src={heroSpritePath(snapshot.role, 'south-east')} alt="Hero" style={{ width: '5.2rem', height: '5.2rem' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Chức vụ: {ROLES[snapshot.role]?.nameVi}</div>
                        <div className="grimoire-type-line">Cấp {snapshot.level} • {snapshot.exp}/100 EXP • Màn {snapshot.unlockedStage}/25</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill"><span>Vàng: <strong>{snapshot.gold}G</strong></span></div>
                          <div className="grimoire-stat-pill"><span>Màn mở: <strong>{snapshot.unlockedStage}/25</strong></span></div>
                        </div>
                      </div>
                    </div>
                    <div className="grimoire-detail-footer" style={{ display: 'flex', gap: '0.6rem', marginTop: 'auto' }}>
                      <button className="px-btn px-btn--blue" style={{ flex: 1 }} onClick={() => { soundFx.enabled = !soundFx.enabled; setSoundOn(soundFx.enabled); }}>
                        ÂM THANH: {soundOn ? 'BẬT' : 'TẮT'}
                      </button>
                      {!inBattle && onLogout && (
                        <button className="px-btn px-btn--red" style={{ flex: 1 }} onClick={onLogout}>ĐĂNG XUẤT</button>
                      )}
                    </div>
                  </div>

                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">HƯỚNG DẪN ĐIỀU KHIỂN</span>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(4, 1fr)' }}>
                      <div className="grimoire-vocab-row"><strong>W A S D / Mũi tên</strong><span>Di chuyển 8 hướng quanh Nông Trại</span></div>
                      <div className="grimoire-vocab-row"><strong>Phím 1–8 / Click</strong><span>Chọn Cuốc, Tưới, Xẻng, Hạt giống & thao tác ô đất</span></div>
                      <div className="grimoire-vocab-row"><strong>Space / E / B</strong><span>Mở Shop, Nhà Chính, Hang, Sổ Bách Khoa</span></div>
                      <div className="grimoire-vocab-row"><strong>Chiến đấu</strong><span>Bấm/gõ chữ xáo trộn • Enter đánh • Tab đổi quái</span></div>
                    </div>
                    <div className="grimoire-pager">
                      <span style={{ fontSize: '0.94rem', color: '#5c4328' }}>Word Farm Pixel 2D — 3 Môn KTHP (IN4529 • IN4211 • IN4533)</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* DẢI TAB ICON GIẤY DA GẮN LIỀN RÌA PHẢI CUỐN SÁCH (GIỐNG ẢNH MẪU COLLECTION!) */}
          <div className="grimoire-right-tabs">
            {BOOKMARKS.map(b => {
              const active = tab === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => switchTab(b.id)}
                  title={b.label}
                  className={`grimoire-tab ${active ? 'active' : ''}`}
                >
                  <img src={b.icon} alt={b.label} className="grimoire-tab-icon" />
                  <span className="grimoire-tab-label">{b.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// StardewInventoryModal.jsx — Túi Đồ Phong Cách Stardew Valley (Mở/Đóng bằng phím [E])
// - Khung gỗ & giấy da cổ điển Stardew Valley
// - Hàng trên cùng: 8 ô Thanh Công Cụ (Hotbar [1–8])
// - 3 hàng bên dưới: 24 ô Ba Lô (Túi đồ / Kho mang theo)
// - Kéo thả / Click chọn / Nhấn đúp để di chuyển thật 100% giữa Hotbar ↔ Ba Lô ↔ Hành Trang Hang
// - Khung Nhân Vật bên dưới: Portrait Hero, Thú Cưng, Tên In-Game, Vàng, Level & Mô tả vật phẩm
// ============================================================================
import React, { useState } from 'react';
import {
  ROLES,
  PET_MAP,
  COLLECTIBLES,
  COLLECTIBLE_RARITIES,
  getInventoryItemMeta,
  getEffectiveCropHp,
  heroSpritePath,
} from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';

const BACKPACK_SLOTS = 16;

export default function StardewInventoryModal({
  snapshot,
  activeHotbarIdx = 0,
  onSelectHotbarIdx,
  onMoveToChest,
  onMoveToHotbar,
  onQuickTransferAll,
  onSwapHotbar,
  onReorderChest,
  onMoveFruitToHp,
  onRemoveFruitFromHp,
  onMoveItemToBag,
  onRemoveItemFromBag,
  onClose,
}) {
  const [tab, setTab] = useState('bag'); // 'bag' | 'combat' | 'collectibles'
  const [selected, setSelected] = useState(null); // { source: 'hotbar'|'chest'|'hp'|'bag', slotIdx?, chestIdx?, hpIdx?, bagIdx?, itemId, maxQty, pickedAt }
  const [hoveredMeta, setHoveredMeta] = useState(null);
  const [dragItem, setDragItem] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'tool' | 'seed' | 'crop' | 'combat' | 'decor'
  const [statusMsg, setStatusMsg] = useState('Nhấn [E] hoặc [ESC] để đóng • Click hoặc kéo thả để sắp xếp giữa Thanh 8 Ô & Ba Lô • Nhấn đúp để chuyển nhanh!');

  const hotbarSlots = (snapshot?.hotbarSlots || Array(8).fill(null)).slice(0, 8);
  const chestItems = snapshot?.chestItems || [];
  const loadoutSlots = snapshot?.loadoutCrops || [null, null, null];
  const combatBagSlots = snapshot?.combatBagSlots || [null, null, null, null, null, null];
  const role = ROLES[snapshot?.role] || ROLES.Farmer;
  const activePetDef = snapshot?.activePet ? PET_MAP[snapshot.activePet] : null;
  const totalDungeonHp = loadoutSlots.reduce((s, k) => s + (k ? getEffectiveCropHp(snapshot.role, k) : 0), 0);

  const indexedBackpack = chestItems.map((entry, globalIdx) => ({
    entry,
    globalIdx,
    meta: getInventoryItemMeta(entry.id),
  }));
  const filteredBackpack = filter === 'all'
    ? indexedBackpack
    : indexedBackpack.filter((x) => {
        if (filter === 'combat') return x.meta?.kind === 'combat' || x.meta?.kind === 'item';
        return x.meta?.kind === filter;
      });
  // Luôn hiển thị ĐÚNG 16 ô túi đồ (2 hàng × 8 ô) + 8 ô trên tay
  const visibleBackpack = filteredBackpack.slice(0, BACKPACK_SLOTS);
  const paddedBackpack = [
    ...visibleBackpack,
    ...Array(Math.max(0, BACKPACK_SLOTS - visibleBackpack.length)).fill(null),
  ];

  const inspectMeta = hoveredMeta || (selected ? getInventoryItemMeta(selected.itemId) : null);

  const handleHotbarClick = async (slotIdx) => {
    const cur = hotbarSlots[slotIdx];
    if (selected) {
      if (selected.source === 'hotbar' && selected.slotIdx === slotIdx) {
        if (Date.now() - selected.pickedAt < 380 && cur) {
          try {
            await onMoveToChest(slotIdx, cur.qty);
            soundFx.bagRustle();
            setStatusMsg(`Đã cất ${cur.qty} ${getInventoryItemMeta(cur.id)?.label} xuống cuối Ba Lô (cuộn Ba Lô xuống để lấy lại)!`);
            setSelected(null);
            return;
          } catch (e) {
            soundFx.uiDenied();
            setStatusMsg(e.message);
            return;
          }
        }
        setSelected(null);
        return;
      }
      try {
        if (selected.source === 'hotbar') {
          await onSwapHotbar(selected.slotIdx, slotIdx);
          soundFx.equip();
          setStatusMsg(`Đã đổi chỗ ô [${selected.slotIdx + 1}] ↔ [${slotIdx + 1}]!`);
        } else if (selected.source === 'chest') {
          await onMoveToHotbar(selected.chestIdx, selected.maxQty, slotIdx);
          soundFx.equip();
          setStatusMsg(`Đã đưa ${getInventoryItemMeta(selected.itemId)?.label} lên ô Hotbar [${slotIdx + 1}]!`);
        } else if (selected.source === 'hp') {
          await onRemoveFruitFromHp(selected.hpIdx, 'hotbar', slotIdx);
          soundFx.equip();
          setStatusMsg(`Đã tháo quả về ô Hotbar [${slotIdx + 1}]!`);
        } else if (selected.source === 'bag') {
          await onRemoveItemFromBag(selected.bagIdx, selected.maxQty, 'hotbar', slotIdx);
          soundFx.equip();
          setStatusMsg(`Đã tháo vật phẩm về ô Hotbar [${slotIdx + 1}]!`);
        }
        setSelected(null);
      } catch (e) {
        soundFx.uiDenied();
        setStatusMsg(e.message);
      }
      return;
    }

    onSelectHotbarIdx?.(slotIdx);
    if (cur) {
      soundFx.keyClick();
      setSelected({ source: 'hotbar', slotIdx, itemId: cur.id, maxQty: cur.qty, pickedAt: Date.now() });
    }
  };

  const handleBackpackClick = async (rowObj, visualIdx) => {
    const entry = rowObj?.entry || null;
    const globalIdx = rowObj ? rowObj.globalIdx : chestItems.length;

    if (selected && selected.source !== 'chest') {
      try {
        if (selected.source === 'hotbar') {
          await onMoveToChest(selected.slotIdx, selected.maxQty);
        } else if (selected.source === 'hp') {
          await onRemoveFruitFromHp(selected.hpIdx, 'chest', null);
        } else if (selected.source === 'bag') {
          await onRemoveItemFromBag(selected.bagIdx, selected.maxQty, 'chest', null);
        }
        soundFx.bagRustle();
        setStatusMsg(`Đã cất ${getInventoryItemMeta(selected.itemId)?.label} vào Ba Lô!`);
        setSelected(null);
      } catch (e) {
        soundFx.uiDenied();
        setStatusMsg(e.message);
      }
      return;
    }

    if (selected?.source === 'chest' && entry && selected.chestIdx === globalIdx) {
      if (Date.now() - selected.pickedAt < 380) {
        try {
          const moved = await onQuickTransferAll('chest', entry.id);
          soundFx.equip();
          setStatusMsg(`Đã chuyển nhanh ${moved} ${getInventoryItemMeta(entry.id)?.label} lên Thanh 8 Ô!`);
          setSelected(null);
        } catch (e) {
          soundFx.uiDenied();
          setStatusMsg(e.message);
        }
      } else {
        setSelected(null);
      }
      return;
    }

    if (selected?.source === 'chest' && filter === 'all' && onReorderChest) {
      try {
        await onReorderChest(selected.chestIdx, Math.min(visualIdx, Math.max(0, chestItems.length - 1)));
        soundFx.keyClick();
        setSelected(null);
        return;
      } catch {}
    }

    if (entry) {
      soundFx.keyClick();
      setSelected({ source: 'chest', chestIdx: globalIdx, itemId: entry.id, maxQty: entry.qty, pickedAt: Date.now() });
    } else {
      setSelected(null);
    }
  };

  const handleDropOnHotbar = async (targetSlotIdx, e) => {
    e.preventDefault();
    setDragOverKey(null);
    const src = dragItem;
    setDragItem(null);
    if (!src) return;
    try {
      if (src.source === 'hotbar') {
        if (src.slotIdx !== targetSlotIdx) await onSwapHotbar(src.slotIdx, targetSlotIdx);
      } else if (src.source === 'chest') {
        const qty = e.shiftKey ? 1 : src.maxQty;
        await onMoveToHotbar(src.chestIdx, qty, targetSlotIdx);
      }
      soundFx.equip();
    } catch (err) {
      soundFx.uiDenied();
      setStatusMsg(err.message);
    }
  };

  const handleDropOnBackpack = async (targetVisualIdx, e) => {
    e.preventDefault();
    setDragOverKey(null);
    const src = dragItem;
    setDragItem(null);
    if (!src) return;
    try {
      if (src.source === 'hotbar') {
        const qty = e.shiftKey ? 1 : src.maxQty;
        await onMoveToChest(src.slotIdx, qty);
        soundFx.bagRustle();
      } else if (src.source === 'chest' && filter === 'all' && onReorderChest) {
        await onReorderChest(src.chestIdx, Math.min(targetVisualIdx, Math.max(0, chestItems.length - 1)));
        soundFx.keyClick();
      }
    } catch (err) {
      soundFx.uiDenied();
      setStatusMsg(err.message);
    }
  };

  const renderSlotBox = ({
    slotKey,
    itemId,
    qty,
    meta,
    numberBadge,
    isHotbarActive = false,
    isSelected = false,
    isDragOver = false,
    onClick,
    onDragStart,
    onDrop,
  }) => (
    <button
      key={slotKey}
      type="button"
      draggable={Boolean(itemId)}
      onClick={onClick}
      onMouseEnter={() => setHoveredMeta(meta || null)}
      onMouseLeave={() => setHoveredMeta(null)}
      onDragStart={onDragStart}
      onDragOver={(e) => { e.preventDefault(); setDragOverKey(slotKey); }}
      onDragLeave={() => setDragOverKey(null)}
      onDrop={onDrop}
      style={{
        position: 'relative',
        aspectRatio: '1 / 1',
        minHeight: 54,
        borderRadius: 6,
        border: isDragOver
          ? '3px solid #22c55e'
          : (isSelected
            ? '3px solid #dc2626'
            : (isHotbarActive ? '3px solid #eab308' : '2.5px solid #9a6536')),
        background: isSelected
          ? 'linear-gradient(180deg, #fef08a 0%, #fde047 100%)'
          : (isHotbarActive
            ? 'linear-gradient(180deg, #fff7d6 0%, #f5d896 100%)'
            : 'linear-gradient(180deg, #f3d7a3 0%, #e1b87a 100%)'),
        boxShadow: 'inset 2px 2px 0 rgba(255,255,255,0.45), inset -2px -2px 0 rgba(120,66,22,0.35)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
      }}
    >
      {numberBadge !== undefined && (
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: 4,
            fontSize: '0.62rem',
            fontWeight: 800,
            color: '#6b3e19',
            fontFamily: 'var(--font-pixel-title)',
          }}
        >
          {numberBadge}
        </span>
      )}
      {meta?.icon && (
        <img
          src={meta.icon}
          alt={meta.label}
          style={{ width: 32, height: 32, imageRendering: 'pixelated', pointerEvents: 'none' }}
        />
      )}
      {itemId === 'tool:water' && (
        <span
          style={{
            position: 'absolute',
            bottom: 2,
            right: 3,
            fontSize: '0.62rem',
            fontWeight: 800,
            color: '#0369a1',
            background: 'rgba(224,242,254,0.88)',
            padding: '0 3px',
            borderRadius: 3,
          }}
        >
          {snapshot?.waterCharges ?? 8}/8
        </span>
      )}
      {itemId && !itemId.startsWith('tool:') && qty > 0 && (
        <span
          style={{
            position: 'absolute',
            bottom: 1,
            right: 4,
            fontSize: '0.72rem',
            fontWeight: 900,
            color: '#231206',
            textShadow: '1px 1px 0 #fff7e0, -1px -1px 0 #fff7e0',
          }}
        >
          {qty}
        </span>
      )}
    </button>
  );

  const ownedCollectibleCount = Object.values(snapshot?.collectibles || {}).filter((n) => n > 0).length;

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 9600, background: 'rgba(14, 10, 6, 0.72)' }}
      onClick={onClose}
    >
      <div
        style={{ width: 'min(48rem, 96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP STARDEW TABS (GẮN LIỀN TRÊN VIỀN GỖ) */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', paddingLeft: 14, paddingRight: 6 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { id: 'bag', label: '🎒 Túi Đồ [E]' },
              { id: 'combat', label: `⚔️ Hành Trang (${totalDungeonHp} HP)` },
              { id: 'collectibles', label: `🏆 Cổ Vật (${ownedCollectibleCount}/20)` },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { soundFx.keyClick(); setTab(t.id); setSelected(null); }}
                  style={{
                    padding: active ? '0.48rem 0.9rem' : '0.38rem 0.8rem',
                    marginBottom: active ? -3 : 0,
                    zIndex: active ? 3 : 1,
                    borderRadius: '10px 10px 0 0',
                    border: '3px solid #6b3b16',
                    borderBottom: active ? '3px solid #f6dfa8' : '3px solid #6b3b16',
                    background: active ? '#f6dfa8' : '#d6a96c',
                    color: '#3b1e0a',
                    fontFamily: 'var(--font-pixel-title)',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              marginBottom: 4,
              padding: '0.32rem 0.65rem',
              borderRadius: 8,
              border: '3px solid #7f1d1d',
              background: '#dc2626',
              color: '#fff',
              fontFamily: 'var(--font-pixel-title)',
              fontSize: '0.68rem',
              cursor: 'pointer',
            }}
          >
            ✕ ĐÓNG [E]
          </button>
        </div>

        {/* KHUNG GỖ CHÍNH STARDEW VALLEY */}
        <div
          style={{
            background: 'linear-gradient(180deg, #f6dfa8 0%, #e7c281 100%)',
            border: '4px solid #6b3b16',
            borderRadius: 12,
            boxShadow: '0 14px 36px rgba(0,0,0,0.6), inset 0 0 0 3px #c28a49',
            padding: '0.9rem 1rem',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          {tab === 'bag' && (
            <>
              {/* HÀNG 1: THANH HOTBAR 8 Ô */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', color: '#5c2e0e' }}>
                    ⚡ 8 Ô TRÊN TAY (PHÍM 1 – 8)
                  </span>
                  <span style={{ fontSize: '0.76rem', color: '#6b4222', fontWeight: 700 }}>
                    Phím [F]: Tương tác • Phím [E]: Túi Đồ
                  </span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                    gap: 6,
                  }}
                >
                  {hotbarSlots.map((slot, i) => {
                    const meta = slot ? getInventoryItemMeta(slot.id) : null;
                    return renderSlotBox({
                      slotKey: `hb-${i}`,
                      itemId: slot?.id,
                      qty: slot?.qty || 0,
                      meta,
                      numberBadge: i + 1,
                      isHotbarActive: activeHotbarIdx === i,
                      isSelected: selected?.source === 'hotbar' && selected.slotIdx === i,
                      isDragOver: dragOverKey === `hb-${i}`,
                      onClick: () => handleHotbarClick(i),
                      onDragStart: () => slot && setDragItem({ source: 'hotbar', slotIdx: i, itemId: slot.id, maxQty: slot.qty }),
                      onDrop: (e) => handleDropOnHotbar(i, e),
                    });
                  })}
                </div>
              </div>

              {/* ĐƯỜNG PHÂN CÁCH GỖ */}
              <div style={{ height: 3, background: 'linear-gradient(90deg, transparent, #9a6536, transparent)' }} />

              {/* HÀNG 2-3: TÚI ĐỒ 16 Ô (2×8) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', color: chestItems.length >= BACKPACK_SLOTS ? '#b91c1c' : '#5c2e0e' }}>
                    🎒 16 Ô TRONG TÚI ĐỒ ({Math.min(chestItems.length, BACKPACK_SLOTS)}/{BACKPACK_SLOTS} ô)
                  </span>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'seed', label: '🌱 Hạt' },
                      { id: 'crop', label: '🥕 Quả' },
                      { id: 'combat', label: '🧪 Chiến đấu' },
                      { id: 'decor', label: '🪑 Nội thất' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => { soundFx.keyClick(); setFilter(f.id); }}
                        style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          border: filter === f.id ? '2px solid #9a3412' : '1.5px solid #a67847',
                          background: filter === f.id ? '#fde68a' : '#f9ebd0',
                          color: '#3b1e0a',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                    gap: 6,
                  }}
                >
                  {paddedBackpack.map((rowObj, idx) =>
                    renderSlotBox({
                      slotKey: `bp-${idx}`,
                      itemId: rowObj?.entry?.id,
                      qty: rowObj?.entry?.qty || 0,
                      meta: rowObj?.meta,
                      isSelected: Boolean(rowObj && selected?.source === 'chest' && selected.chestIdx === rowObj.globalIdx),
                      isDragOver: dragOverKey === `bp-${idx}`,
                      onClick: () => handleBackpackClick(rowObj, idx),
                      onDragStart: () => rowObj && setDragItem({ source: 'chest', chestIdx: rowObj.globalIdx, itemId: rowObj.entry.id, maxQty: rowObj.entry.qty }),
                      onDrop: (e) => handleDropOnBackpack(idx, e),
                    })
                  )}
                </div>
              </div>

              {/* KHUNG THÔNG TIN NHÂN VẬT + MÔ TẢ VẬT PHẨM (ĐẶC TRƯNG STARDEW VALLEY) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr 1.15fr',
                  gap: '0.75rem',
                  alignItems: 'center',
                  background: '#edd199',
                  border: '2.5px solid #9a6536',
                  borderRadius: 10,
                  padding: '0.65rem 0.8rem',
                }}
              >
                {/* Avatar nhân vật + Pet */}
                <div
                  style={{
                    width: 82,
                    height: 82,
                    borderRadius: 8,
                    border: '2.5px solid #7c4a1e',
                    background: 'radial-gradient(circle, #fff3cf 0%, #d8ae6e 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <img
                    src={heroSpritePath(snapshot?.role || 'Farmer', 'south-east')}
                    alt={role.nameVi}
                    style={{ width: 62, height: 62, imageRendering: 'pixelated' }}
                  />
                  {activePetDef && (
                    <span
                      title={activePetDef.nameVi}
                      style={{ position: 'absolute', bottom: 2, right: 3, lineHeight: 1 }}
                    >
                      {typeof activePetDef.icon === 'string' && activePetDef.icon.startsWith('/') ? (
                        <img
                          src={activePetDef.icon}
                          alt={activePetDef.nameVi}
                          style={{ width: 26, height: 26, objectFit: 'contain', imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <span style={{ fontSize: '1.1rem' }}>{activePetDef.icon || '🐾'}</span>
                      )}
                    </span>
                  )}
                </div>

                {/* Chỉ số nông dân */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, color: '#3b1e0a', fontSize: '0.82rem' }}>
                  <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#5c2e0e' }}>
                    {snapshot?.displayName || snapshot?.username}
                  </div>
                  <div>Chức vụ: <strong>{role.nameVi}</strong> • Lv.<strong>{snapshot?.level ?? 1}</strong></div>
                  <div>Quỹ Vàng: <strong style={{ color: '#b45309' }}>🪙 {(snapshot?.gold ?? 0).toLocaleString('vi-VN')}G</strong></div>
                  <div>Tiến độ: <strong>Màn {snapshot?.unlockedStage ?? 1}/25</strong> • 📖 <strong>{snapshot?.masteredVocabCount ?? 0}/100 từ</strong></div>
                </div>

                {/* Khung xem chi tiết vật phẩm đang hover / chọn */}
                <div
                  style={{
                    background: '#fff7e0',
                    border: '2px solid #b58246',
                    borderRadius: 8,
                    padding: '0.5rem 0.65rem',
                    minHeight: 74,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }}
                >
                  {inspectMeta ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        {inspectMeta.icon && <img src={inspectMeta.icon} alt={inspectMeta.label} style={{ width: 22, height: 22, imageRendering: 'pixelated' }} />}
                        <strong style={{ color: '#3b1e0a', fontSize: '0.84rem' }}>{inspectMeta.label}</strong>
                        <span style={{ fontSize: '0.66rem', fontWeight: 700, background: '#fde68a', color: '#92400e', padding: '1px 6px', borderRadius: 99 }}>
                          {inspectMeta.shortTag || inspectMeta.kind}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#5c3c20', lineHeight: 1.35 }}>
                        {inspectMeta.kind === 'seed' && 'Cầm lên thanh [1–8] rồi bấm [F] hoặc Click ô đất vườn để gieo hạt (tự động xới đất nếu có Cuốc!).'}
                        {inspectMeta.kind === 'crop' && `Nông sản hồi +${inspectMeta.hp || 1} HP khi mang vào Hang Động, hoặc đem bán ở Chợ Làng Cổ.`}
                        {inspectMeta.kind === 'tool' && 'Dụng cụ canh tác & trang trí cơ bản. Giữ trên thanh [1–8] để dùng nhanh.'}
                        {(inspectMeta.kind === 'combat' || inspectMeta.kind === 'item') && (
                          inspectMeta.descVi || inspectMeta.descEn || 'Vật phẩm hỗ trợ chiến đấu trong Hang Động & Hang Cổ.'
                        )}
                        {inspectMeta.kind === 'decor' && 'Nội thất trang trí Nhà Chính — vào trong nhà cầm trên tay rồi bấm [F]/Click để đặt, [R] để xoay.'}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: '0.76rem', color: '#785a3a', lineHeight: 1.4 }}>{statusMsg}</div>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'combat' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ background: '#edd199', border: '2px solid #9a6536', borderRadius: 10, padding: '0.75rem' }}>
                <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem', color: '#5c2e0e', marginBottom: 8 }}>
                  ❤️ 3 Ô NÔNG SẢN LÀM MÁU VÀO HANG (TỔNG: {totalDungeonHp} HP)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {loadoutSlots.map((cropKey, idx) => {
                    const meta = cropKey ? getInventoryItemMeta(`crop:${cropKey}`) : null;
                    return (
                      <div
                        key={idx}
                        style={{
                          background: '#fff7e0',
                          border: '2px solid #b58246',
                          borderRadius: 8,
                          padding: '0.5rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {meta?.icon && <img src={meta.icon} alt={meta.label} style={{ width: 26, height: 26, imageRendering: 'pixelated' }} />}
                          <div>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#3b1e0a' }}>{meta ? meta.label : `Ô HP #${idx + 1} (Trống)`}</div>
                            {cropKey && <div style={{ fontSize: '0.68rem', color: '#b91c1c', fontWeight: 700 }}>+{getEffectiveCropHp(snapshot.role, cropKey)} HP</div>}
                          </div>
                        </div>
                        {cropKey && (
                          <button
                            type="button"
                            className="px-btn px-btn--wood px-btn--sm"
                            onClick={async () => {
                              await onRemoveFruitFromHp?.(idx, 'chest', null);
                              soundFx.bagRustle();
                            }}
                          >
                            Tháo
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ background: '#edd199', border: '2px solid #9a6536', borderRadius: 10, padding: '0.75rem' }}>
                <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem', color: '#5c2e0e', marginBottom: 8 }}>
                  🎒 6 Ô VẬT PHẨM CHIẾN ĐẤU MANG VÀO HANG
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {combatBagSlots.map((slot, idx) => {
                    const meta = slot ? getInventoryItemMeta(`item:${slot.code}`) : null;
                    return (
                      <div
                        key={idx}
                        style={{
                          background: '#fff7e0',
                          border: '2px solid #b58246',
                          borderRadius: 8,
                          padding: '0.45rem 0.55rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          {meta?.icon && <img src={meta.icon} alt={meta.label} style={{ width: 24, height: 24, imageRendering: 'pixelated' }} />}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#3b1e0a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {meta ? meta.label : `Ô #${idx + 1} (Trống)`}
                            </div>
                            {slot && <div style={{ fontSize: '0.66rem', color: '#5c3c20' }}>x{slot.qty}</div>}
                          </div>
                        </div>
                        {slot && (
                          <button
                            type="button"
                            className="px-btn px-btn--wood px-btn--sm"
                            onClick={async () => {
                              await onRemoveItemFromBag?.(idx, slot.qty, 'chest', null);
                              soundFx.bagRustle();
                            }}
                          >
                            Tháo
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'collectibles' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
              {COLLECTIBLES.map((c) => {
                const qty = snapshot?.collectibles?.[c.id] || 0;
                const rar = COLLECTIBLE_RARITIES[c.rarity] || COLLECTIBLE_RARITIES.common;
                return (
                  <div
                    key={c.id}
                    style={{
                      background: qty > 0 ? '#fff7e0' : 'rgba(120,80,40,0.18)',
                      border: `2px solid ${qty > 0 ? rar.color : '#a67847'}`,
                      borderRadius: 8,
                      padding: '0.45rem',
                      textAlign: 'center',
                      opacity: qty > 0 ? 1 : 0.55,
                    }}
                  >
                    <img
                      src={c.icon}
                      alt={c.nameVi}
                      style={{ width: 32, height: 32, imageRendering: 'pixelated', filter: qty > 0 ? 'none' : 'grayscale(1)' }}
                    />
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#3b1e0a' }}>{qty > 0 ? c.nameVi : '???'}</div>
                    <div style={{ fontSize: '0.64rem', color: '#6b4222' }}>{qty > 0 ? `Đang có: x${qty}` : 'Chưa sở hữu'}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

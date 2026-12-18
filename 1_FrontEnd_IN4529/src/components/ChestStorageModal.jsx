// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] ChestStorageModal.jsx — Rương Gỗ Cạnh Nhà Chính
// ĐỊNH LUẬT BẢO TOÀN VẬT PHẨM (CHUYỂN THẬT 100%, TUYỆT ĐỐI KHÔNG SAO CHÉP!):
// - Đặt trái cây vào HP#1..3 -> TRỪ THẬT 1 quả khỏi Rương / Túi 8 Ô!
// - Đặt vật phẩm vào Túi Hang 1..6 -> TRỪ THẬT số lượng đã chọn khỏi Rương / Túi 8 Ô!
// - Gỡ ra từ HP / Túi Hang -> TRẢ THẬT về Rương hoặc đúng ô Túi 8 Ô bạn chọn!
// ============================================================================
import React, { useState } from 'react';
import {
  CROPS, ROLES, COMBAT_ITEMS, getInventoryItemMeta, getEffectiveCropHp
} from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';
import PixelFxSprite from './PixelFxSprite';

export default function ChestStorageModal({
  snapshot,
  onMoveToChest, onMoveToHotbar, onQuickTransferAll, onSwapHotbar, onReorderChest,
  onMoveFruitToHp, onRemoveFruitFromHp, onMoveItemToBag, onRemoveItemFromBag,
  onClose
}) {
  // Vật đang chọn: null | { source: 'chest' | 'hotbar' | 'hp' | 'bag', itemId, chestIdx?, slotIdx?, hpIdx?, bagIdx?, maxQty, pickedAt }
  const [selected, setSelected] = useState(null);
  const [dragItem, setDragItem] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);
  const [transferQty, setTransferQty] = useState(1);
  const [chestPage, setChestPage] = useState(1);
  const [chestFilter, setChestFilter] = useState('all'); // 'all' | 'tool' | 'decor' | 'seed' | 'crop' | 'combat'
  const [msg, setMsg] = useState('Kéo thả trực tiếp giữa Rương ↔ Túi 8 Ô ↔ Hành Trang Hang (giữ Shift để kéo 1 cái) hoặc click chọn SL!');

  const role = ROLES[snapshot.role] || ROLES.Farmer;
  const chestItems = snapshot.chestItems || [];
  const hotbarSlots = snapshot.hotbarSlots || [];
  const loadoutSlots = snapshot.loadoutCrops || [null, null, null];
  const combatBagSlots = snapshot.combatBagSlots || [null, null, null, null, null, null];
  const activeItem = dragItem || selected;
  const selectedMeta = selected ? getInventoryItemMeta(selected.itemId) : null;
  const activeMeta = activeItem ? getInventoryItemMeta(activeItem.itemId) : null;

  const indexedChest = chestItems.map((entry, globalIdx) => ({ entry, globalIdx, meta: getInventoryItemMeta(entry.id) }));
  const filteredChest = chestFilter === 'all' ? indexedChest : indexedChest.filter(x => x.meta?.kind === chestFilter);
  const perPage = 16;
  const totalPages = Math.max(1, Math.ceil(Math.max(1, filteredChest.length) / perPage));
  const safePage = Math.min(chestPage, totalPages);
  const pageOffset = (safePage - 1) * perPage;
  const pageChest = filteredChest.slice(pageOffset, pageOffset + perPage);
  const paddedChest = [...pageChest, ...Array(Math.max(0, perPage - pageChest.length)).fill(null)];

  const totalDungeonHp = loadoutSlots.reduce((s, k) => s + (k ? getEffectiveCropHp(snapshot.role, k) : 0), 0);
  const filledBagCount = combatBagSlots.filter(Boolean).length;
  const clampQty = (val, max) => Math.max(1, Math.min(max || 1, Math.floor(Number(val) || 1)));

  // 1. CLICK VÀO Ô TRONG RƯƠNG GỖ
  const handleChestSlotClick = async (entry, globalChestIdx) => {
    // Nếu đang cầm đồ từ Túi 8 Ô / Ô HP / Túi Hang -> CẤT THẬT vào Rương Gỗ!
    if (selected && selected.source !== 'chest') {
      try {
        const qty = clampQty(transferQty, selected.maxQty);
        if (selected.source === 'hotbar') await onMoveToChest(selected.slotIdx, qty);
        else if (selected.source === 'hp') await onRemoveFruitFromHp(selected.hpIdx, 'chest', null);
        else if (selected.source === 'bag') await onRemoveItemFromBag(selected.bagIdx, qty, 'chest', null);
        soundFx.bagRustle();
        setMsg(`Đã cất ${selected.source === 'hp' ? 1 : qty} ${selectedMeta?.label} vào Rương gỗ!`);
        setSelected(null);
      } catch (e) {
        soundFx.uiDenied();
        setMsg(e.message);
      }
      return;
    }

    // Nhấn đúp 2 lần (< 380ms) -> Chuyển nhanh tất cả stack sang Túi 8 Ô; bấm chậm -> Bỏ chọn
    if (selected?.source === 'chest' && selected.chestIdx === globalChestIdx && entry) {
      if (Date.now() - selected.pickedAt < 380) {
        try {
          const moved = await onQuickTransferAll('chest', entry.id);
          soundFx.equip();
          const meta = getInventoryItemMeta(entry.id);
          setMsg(`Nhấn đúp: Đã chuyển toàn bộ ${moved} ${meta?.label} sang Túi 8 Ô!`);
          setSelected(null);
        } catch (e) {
          soundFx.uiDenied();
          setMsg(e.message);
          setSelected(null);
        }
      } else {
        soundFx.keyClick();
        setSelected(null);
        setMsg('Đã bỏ chọn.');
      }
      return;
    }

    if (entry) {
      const meta = getInventoryItemMeta(entry.id);
      soundFx.keyClick();
      setSelected({ source: 'chest', itemId: entry.id, chestIdx: globalChestIdx, maxQty: entry.qty, pickedAt: Date.now() });
      setTransferQty(entry.qty);
      setMsg(`Đang chọn [${meta?.label} x${entry.qty}] — Chọn số lượng rồi bấm Túi 8 ô, Thanh HP, hoặc Túi Hang!`);
    }
  };

  // 2. CLICK VÀO Ô TRONG TÚI ĐỒ 8 Ô TRÊN NGƯỜI (Ô 1..8 — tháo lắp tự do cả dụng cụ!)
  const handleHotbarSlotClick = async (slotIdx, slot) => {

    // Nếu đang cầm đồ từ Rương / Ô HP / Túi Hang -> CHUYỂN THẬT vào ô slotIdx này!
    if (selected && selected.source !== 'hotbar') {
      try {
        const qty = clampQty(transferQty, selected.maxQty);
        if (selected.source === 'chest') await onMoveToHotbar(selected.chestIdx, qty, slotIdx);
        else if (selected.source === 'hp') await onRemoveFruitFromHp(selected.hpIdx, 'hotbar', slotIdx);
        else if (selected.source === 'bag') await onRemoveItemFromBag(selected.bagIdx, qty, 'hotbar', slotIdx);
        soundFx.bagRustle();
        setMsg(`Đã chuyển ${selected.source === 'hp' ? 1 : qty} ${selectedMeta?.label} vào Ô số [${slotIdx + 1}]!`);
        setSelected(null);
      } catch (e) {
        soundFx.uiDenied();
        setMsg(e.message);
      }
      return;
    }

    if (selected?.source === 'hotbar') {
      if (selected.slotIdx === slotIdx && slot) {
        if (Date.now() - selected.pickedAt < 380) {
          try {
            const moved = await onQuickTransferAll('hotbar', slot.id);
            soundFx.harvest();
            const meta = getInventoryItemMeta(slot.id);
            setMsg(`Nhấn đúp: Đã cất toàn bộ ${moved} ${meta?.label} vào Rương gỗ!`);
            setSelected(null);
          } catch (e) {
            soundFx.hurt();
            setMsg(e.message);
            setSelected(null);
          }
        } else {
          soundFx.keyClick();
          setSelected(null);
          setMsg('Đã bỏ chọn.');
        }
        return;
      }
      try {
        const qty = clampQty(transferQty, selected.maxQty);
        await onSwapHotbar(selected.slotIdx, slotIdx, qty);
        soundFx.keyClick();
        setMsg(`Đã chuyển ${qty} ${selectedMeta?.label} sang Ô số [${slotIdx + 1}]!`);
        setSelected(null);
      } catch (e) {
        soundFx.hurt();
        setMsg(e.message);
      }
      return;
    }

    if (slot) {
      const meta = getInventoryItemMeta(slot.id);
      soundFx.keyClick();
      setSelected({ source: 'hotbar', itemId: slot.id, slotIdx, maxQty: slot.qty, pickedAt: Date.now() });
      setTransferQty(slot.qty);
      setMsg(`Đang chọn [${meta?.label} x${slot.qty}] — Bấm Rương, Thanh HP, hoặc Túi Hang để chuyển!`);
    }
  };

  // 3. CLICK VÀO Ô HP#1 / HP#2 / HP#3 (RÚT THẬT 1 QUẢ TỪ NGUỒN, KHÔNG SAO CHÉP!)
  const handleHpSlotClick = async (hpIdx) => {
    // Đang chọn 1 Quả từ Rương hoặc Túi 8 Ô -> RÚT THẬT 1 quả lắp vào ô HP#hpIdx!
    if (selected && (selected.source === 'chest' || selected.source === 'hotbar')) {
      if (!selectedMeta?.battleFruit) {
        soundFx.hurt();
        setMsg(`${selectedMeta?.label} không phải Quả/Củ làm máu! Hãy chọn Quả đã thu hoạch.`);
        return;
      }
      try {
        const srcIdx = selected.source === 'chest' ? selected.chestIdx : selected.slotIdx;
        await onMoveFruitToHp(selected.source, srcIdx, selectedMeta.cropKey, hpIdx);
        soundFx.harvest();
        setMsg(`Đã chuyển 1 ${selectedMeta.label} vào ô HP#${hpIdx + 1} (đã trừ khỏi kho)!`);
        setSelected(null);
      } catch (e) {
        soundFx.hurt();
        setMsg(e.message);
      }
      return;
    }

    // Nhấn đúp vào ô HP đang chọn -> trả ngay về Rương; bấm 1 lần -> chọn để bạn quyết định trả về Rương hay Túi 8 Ô!
    const currentKey = loadoutSlots[hpIdx];
    if (selected?.source === 'hp' && selected.hpIdx === hpIdx) {
      if (Date.now() - selected.pickedAt < 380) {
        await onRemoveFruitFromHp(hpIdx, 'chest', null);
        soundFx.keyClick();
        setMsg(`Đã trả 1 ${selectedMeta?.label} từ ô HP#${hpIdx + 1} về Rương gỗ!`);
      } else {
        soundFx.keyClick();
        setMsg('Đã bỏ chọn.');
      }
      setSelected(null);
      return;
    }

    if (currentKey) {
      const meta = getInventoryItemMeta(`crop:${currentKey}`);
      soundFx.keyClick();
      setSelected({ source: 'hp', hpIdx, itemId: `crop:${currentKey}`, maxQty: 1, pickedAt: Date.now() });
      setTransferQty(1);
      setMsg(`Đang cầm [${meta?.label}] từ HP#${hpIdx + 1} — Bấm vào Rương hoặc Túi 8 Ô để trả về (hoặc nhấn đúp trả về Rương)!`);
    }
  };

  // 4. CLICK VÀO Ô 1..6 TÚI VẬT PHẨM HANG (RÚT THẬT SỐ LƯỢNG TỪ NGUỒN, KHÔNG SAO CHÉP!)
  const handleDungeonBagSlotClick = async (bagIdx) => {
    if (selected && (selected.source === 'chest' || selected.source === 'hotbar')) {
      if (selectedMeta?.kind !== 'combat') {
        soundFx.hurt();
        setMsg(`${selectedMeta?.label} không phải Vật phẩm chiến đấu!`);
        return;
      }
      try {
        const srcIdx = selected.source === 'chest' ? selected.chestIdx : selected.slotIdx;
        const qty = clampQty(transferQty, selected.maxQty);
        await onMoveItemToBag(selected.source, srcIdx, selectedMeta.itemCode, qty, bagIdx);
        soundFx.harvest();
        setMsg(`Đã chuyển ${qty} ${selectedMeta.label} vào ô Chiến Đấu #${bagIdx + 1} (đã trừ khỏi kho)!`);
        setSelected(null);
      } catch (e) {
        soundFx.hurt();
        setMsg(e.message);
      }
      return;
    }

    const slot = combatBagSlots[bagIdx];
    if (selected?.source === 'bag' && selected.bagIdx === bagIdx && slot) {
      if (Date.now() - selected.pickedAt < 380) {
        await onRemoveItemFromBag(bagIdx, slot.qty, 'chest', null);
        soundFx.keyClick();
        setMsg(`Đã trả ${slot.qty} ${selectedMeta?.label} về Rương gỗ!`);
      } else {
        soundFx.keyClick();
        setMsg('Đã bỏ chọn.');
      }
      setSelected(null);
      return;
    }

    if (slot) {
      const meta = getInventoryItemMeta(`item:${slot.code}`);
      soundFx.keyClick();
      setSelected({ source: 'bag', bagIdx, itemId: `item:${slot.code}`, maxQty: slot.qty, pickedAt: Date.now() });
      setTransferQty(slot.qty);
      setMsg(`Đang cầm [${meta?.label} x${slot.qty}] từ Túi Hang — Chọn SL rồi bấm Rương / Túi 8 Ô để trả về!`);
    }
  };

  // ============================================================================
  // HỆ THỐNG KÉO THẢ TRỰC TIẾP (DRAG & DROP) GIỮA RƯƠNG ↔ TÚI 8 Ô ↔ HP ↔ TÚI HANG
  // - Mặc định kéo cả stack (hoặc đúng SL đã chọn ở thanh trên); giữ Shift khi kéo = 1 cái!
  // ============================================================================
  const resolveDragQty = (drag, shiftKey) => {
    if (shiftKey) return 1;
    if (
      selected
      && selected.source === drag.source
      && selected.chestIdx === drag.chestIdx
      && selected.slotIdx === drag.slotIdx
      && selected.hpIdx === drag.hpIdx
      && selected.bagIdx === drag.bagIdx
    ) {
      return clampQty(transferQty, drag.maxQty);
    }
    return drag.maxQty || 1;
  };

  const handleDragStart = (e, payload) => {
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', payload.itemId || 'slot'); } catch {}
    setDragItem(payload);
    setDragOverKey(null);
  };

  const handleDragEnd = () => {
    setDragItem(null);
    setDragOverKey(null);
  };

  const handleDropOnChest = async (e, targetGlobalIdx = null) => {
    e.preventDefault();
    e.stopPropagation();
    const drag = dragItem;
    setDragItem(null);
    setDragOverKey(null);
    if (!drag) return;
    const meta = getInventoryItemMeta(drag.itemId);
    const qty = resolveDragQty(drag, e.shiftKey);
    try {
      if (drag.source === 'chest') {
        if (targetGlobalIdx !== null && targetGlobalIdx !== drag.chestIdx && onReorderChest) {
          await onReorderChest(drag.chestIdx, targetGlobalIdx);
          soundFx.bagRustle();
          setMsg(`Đã sắp xếp lại [${meta?.label}] trong Rương gỗ!`);
        }
      } else if (drag.source === 'hotbar') {
        await onMoveToChest(drag.slotIdx, qty);
        soundFx.bagRustle();
        setMsg(`Đã kéo cất ${qty} ${meta?.label} vào Rương gỗ!`);
      } else if (drag.source === 'hp') {
        await onRemoveFruitFromHp(drag.hpIdx, 'chest', null);
        soundFx.bagRustle();
        setMsg(`Đã kéo trả 1 ${meta?.label} về Rương gỗ!`);
      } else if (drag.source === 'bag') {
        await onRemoveItemFromBag(drag.bagIdx, qty, 'chest', null);
        soundFx.bagRustle();
        setMsg(`Đã kéo cất ${qty} ${meta?.label} về Rương gỗ!`);
      }
      setSelected(null);
    } catch (err) {
      soundFx.uiDenied();
      setMsg(err.message);
    }
  };

  const handleDropOnHotbar = async (e, targetSlotIdx) => {
    e.preventDefault();
    e.stopPropagation();
    const drag = dragItem;
    setDragItem(null);
    setDragOverKey(null);
    if (!drag) return;
    const meta = getInventoryItemMeta(drag.itemId);
    const qty = resolveDragQty(drag, e.shiftKey);
    try {
      if (drag.source === 'hotbar') {
        if (drag.slotIdx === targetSlotIdx) return;
        await onSwapHotbar(drag.slotIdx, targetSlotIdx, qty);
        soundFx.bagRustle();
        setMsg(`Đã kéo ${qty} ${meta?.label} sang Ô số [${targetSlotIdx + 1}]!`);
      } else if (drag.source === 'chest') {
        await onMoveToHotbar(drag.chestIdx, qty, targetSlotIdx);
        soundFx.equip();
        setMsg(`Đã kéo ${qty} ${meta?.label} từ Rương vào Ô số [${targetSlotIdx + 1}]!`);
      } else if (drag.source === 'hp') {
        await onRemoveFruitFromHp(drag.hpIdx, 'hotbar', targetSlotIdx);
        soundFx.bagRustle();
        setMsg(`Đã kéo 1 ${meta?.label} từ HP#${drag.hpIdx + 1} vào Ô số [${targetSlotIdx + 1}]!`);
      } else if (drag.source === 'bag') {
        await onRemoveItemFromBag(drag.bagIdx, qty, 'hotbar', targetSlotIdx);
        soundFx.bagRustle();
        setMsg(`Đã kéo ${qty} ${meta?.label} từ Túi Hang vào Ô số [${targetSlotIdx + 1}]!`);
      }
      setSelected(null);
    } catch (err) {
      soundFx.uiDenied();
      setMsg(err.message);
    }
  };

  const handleDropOnHp = async (e, hpIdx) => {
    e.preventDefault();
    e.stopPropagation();
    const drag = dragItem;
    setDragItem(null);
    setDragOverKey(null);
    if (!drag) return;
    const meta = getInventoryItemMeta(drag.itemId);
    if (drag.source === 'hp') return;
    if (!meta?.battleFruit) {
      soundFx.hurt();
      setMsg(`${meta?.label} không phải Quả/Củ làm máu! Hãy kéo Quả đã thu hoạch.`);
      return;
    }
    try {
      const srcIdx = drag.source === 'chest' ? drag.chestIdx : drag.slotIdx;
      await onMoveFruitToHp(drag.source, srcIdx, meta.cropKey, hpIdx);
      soundFx.harvest();
      setMsg(`Đã kéo 1 ${meta.label} vào ô HP#${hpIdx + 1}!`);
      setSelected(null);
    } catch (err) {
      soundFx.hurt();
      setMsg(err.message);
    }
  };

  const handleDropOnBag = async (e, bagIdx) => {
    e.preventDefault();
    e.stopPropagation();
    const drag = dragItem;
    setDragItem(null);
    setDragOverKey(null);
    if (!drag || drag.source === 'bag') return;
    const meta = getInventoryItemMeta(drag.itemId);
    if (meta?.kind !== 'combat') {
      soundFx.hurt();
      setMsg(`${meta?.label} không phải Vật phẩm chiến đấu!`);
      return;
    }
    try {
      const srcIdx = drag.source === 'chest' ? drag.chestIdx : drag.slotIdx;
      const qty = resolveDragQty(drag, e.shiftKey);
      await onMoveItemToBag(drag.source, srcIdx, meta.itemCode, qty, bagIdx);
      soundFx.harvest();
      setMsg(`Đã kéo ${qty} ${meta.label} vào ô Chiến Đấu #${bagIdx + 1}!`);
      setSelected(null);
    } catch (err) {
      soundFx.hurt();
      setMsg(err.message);
    }
  };

  const canDropToChest = Boolean(activeItem && activeItem.source !== 'chest');
  const canDropToHotbar = Boolean(activeItem);
  const canDropToHp = Boolean(activeItem && (activeItem.source === 'chest' || activeItem.source === 'hotbar') && activeMeta?.battleFruit);
  const canDropToCombat = Boolean(activeItem && (activeItem.source === 'chest' || activeItem.source === 'hotbar') && activeMeta?.kind === 'combat');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(64rem, 96vw)', padding: '0.85rem 1.1rem' }} onClick={e => e.stopPropagation()}>
        {/* HEADER BANNER PIXEL RPG + RƯƠNG PIXELFX */}
        <div className="rpg-modal-banner" style={{ marginBottom: '0.6rem' }}>
          <div className="rpg-modal-banner-left">
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Victory/chest-open.png"
              jsonSrc="/assets/Effect/Combat/Victory/chest-open.json"
              width="3.2rem"
              height="2.05rem"
              fps={20}
              loop={true}
            />
            <div>
              <h2 className="rpg-modal-title">RƯƠNG GỖ • STACK TỐI ĐA 64</h2>
              <div className="rpg-modal-sub">Chuyển đồ vật lý 100% giữa Rương ↔ Túi 8 Ô ↔ Hành Trang Hang</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center' }}>
            {selected && selectedMeta ? (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '0.35rem',
                background: '#fff0ad', border: '0.18rem solid #d93829', padding: '0.2rem 0.55rem', color: '#2b180b'
              }}>
                <img src={selectedMeta.icon} alt="" style={{ width: '1.45rem', height: '1.45rem' }} />
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', color: '#5c260a', whiteSpace: 'nowrap' }}>
                  {selectedMeta.label}:
                </span>
                <button type="button" className="px-btn px-btn--wood px-btn--sm" style={{ padding: '0.14rem 0.42rem' }}
                  onClick={() => { soundFx.keyClick(); setTransferQty(q => clampQty(q - 1, selected.maxQty)); }}>-</button>
                <span style={{
                  minWidth: '2.6rem', textAlign: 'center', fontFamily: 'var(--font-pixel-title)',
                  fontSize: '0.72rem', background: '#fff9e6', border: '0.12rem solid #6e4522', padding: '0.14rem 0.25rem', color: '#2b180b'
                }}>
                  {transferQty}/{selected.maxQty}
                </span>
                <button type="button" className="px-btn px-btn--wood px-btn--sm" style={{ padding: '0.14rem 0.42rem' }}
                  onClick={() => { soundFx.keyClick(); setTransferQty(q => clampQty(q + 1, selected.maxQty)); }}>+</button>
                <button type="button" className="px-btn px-btn--gold px-btn--sm" style={{ padding: '0.16rem 0.4rem', fontSize: '0.6rem' }}
                  onClick={() => { soundFx.keyClick(); setTransferQty(1); }}>1</button>
                <button type="button" className="px-btn px-btn--gold px-btn--sm" style={{ padding: '0.16rem 0.4rem', fontSize: '0.6rem' }}
                  onClick={() => { soundFx.keyClick(); setTransferQty(selected.maxQty); }}>MAX</button>
              </div>
            ) : (
              <span className="tier-badge tier-B" style={{ fontSize: '0.64rem', padding: '0.26rem 0.5rem' }}>
                Kéo thả tự do • Đúp chuyển nhanh
              </span>
            )}
            <button className="px-btn px-btn--red px-btn--sm" onClick={onClose}>ĐÓNG [ESC]</button>
          </div>
        </div>

        {/* THÂN 2 CỘT */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: '0.9rem' }}>
          {/* CỘT TRÁI: RƯƠNG GỖ */}
          <div
            onDragOver={(e) => { if (dragItem) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } }}
            onDrop={(e) => handleDropOnChest(e, null)}
            style={{
              background: '#e8cb99',
              border: canDropToChest ? '0.22rem dashed #20803a' : '0.18rem solid #4b2d18',
              padding: '0.6rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.45rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>ĐỒ TRONG RƯƠNG ({filteredChest.length}/{chestItems.length} ô)</strong>
              <span style={{ fontSize: '0.86rem', color: canDropToChest ? '#1b7333' : '#5c3818', fontWeight: canDropToChest ? 700 : 400 }}>
                {canDropToChest ? `▼ Thả hoặc bấm để CẤT vào Rương` : 'Kéo thả • Đúp chuyển hết'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.28rem', flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'tool', label: 'Dụng cụ' },
                { id: 'decor', label: 'Nội thất' },
                { id: 'seed', label: 'Hạt giống' },
                { id: 'crop', label: 'Nông sản' },
                { id: 'combat', label: 'Vật phẩm' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={`px-btn px-btn--sm ${chestFilter === tab.id ? 'px-btn--gold' : 'px-btn--wood'}`}
                  style={{ padding: '0.16rem 0.45rem', fontSize: '0.62rem' }}
                  onClick={() => { soundFx.keyClick(); setChestFilter(tab.id); setChestPage(1); }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="chest-grid-16">
              {paddedChest.map((item, idx) => {
                const entry = item?.entry || null;
                const globalIdx = item ? item.globalIdx : (chestItems.length + idx);
                const meta = item?.meta || null;
                const isPicked = selected?.source === 'chest' && entry && selected.chestIdx === globalIdx;
                const isDragging = dragItem?.source === 'chest' && entry && dragItem.chestIdx === globalIdx;
                const slotKey = `chest:${idx}`;
                const isOver = dragOverKey === slotKey;
                return (
                  <button
                    key={idx}
                    type="button"
                    draggable={Boolean(entry)}
                    disabled={!entry && !canDropToChest && !dragItem}
                    onClick={() => handleChestSlotClick(entry, globalIdx)}
                    onDragStart={(e) => entry && handleDragStart(e, { source: 'chest', itemId: entry.id, chestIdx: globalIdx, maxQty: entry.qty })}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => { if (dragItem) { e.preventDefault(); setDragOverKey(slotKey); } }}
                    onDragLeave={() => { if (dragOverKey === slotKey) setDragOverKey(null); }}
                    onDrop={(e) => handleDropOnChest(e, entry ? globalIdx : chestItems.length)}
                    className={`chest-slot-btn ${entry ? 'has-item' : ''} ${isPicked ? 'picked' : ''} ${isDragging ? 'is-dragging' : ''} ${isOver ? 'is-drag-over' : ''} ${canDropToChest && !entry ? 'drop-target' : ''}`}
                  >
                    {meta && (
                      <>
                        <span className={`slot-mini-tag slot-mini-tag--${meta.kind}`}>{meta.shortTag}</span>
                        <img src={meta.icon} alt={meta.label} draggable={false} style={{ width: '2.1rem', height: '2.1rem', pointerEvents: 'none' }} />
                        <span className="hotbar-qty">x{entry.qty}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safePage <= 1} onClick={() => setChestPage(p => p - 1)}>◀ TRƯỚC</button>
              <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>TRANG {safePage}/{totalPages}</span>
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safePage >= totalPages} onClick={() => setChestPage(p => p + 1)}>SAU ▶</button>
            </div>
          </div>

          {/* CỘT PHẢI: TÚI 8 Ô + HÀNH TRANG VÀO HANG */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ background: '#f2d9ac', border: canDropToHotbar ? '0.2rem dashed #d97706' : '0.18rem solid #4b2d18', padding: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>
                  TÚI ĐỒ TRÊN NGƯỜI ({snapshot.usedHotbarSlots || 3}/8 Ô)
                </strong>
                <span style={{ fontSize: '0.86rem', color: canDropToHotbar ? '#b45309' : '#5c3818', fontWeight: canDropToHotbar ? 700 : 400 }}>
                  {selected ? `▼ Bấm ô [1–8] để ĐẶT ${selected.source === 'hp' ? 1 : transferQty} cái` : 'Click chọn • Đúp cất hết'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.38rem' }}>
                {hotbarSlots.map((slot, idx) => {
                  const meta = slot ? getInventoryItemMeta(slot.id) : null;
                  const locked = false;
                  const isPicked = selected?.source === 'hotbar' && selected.slotIdx === idx;
                  const isDragging = dragItem?.source === 'hotbar' && dragItem.slotIdx === idx;
                  const slotKey = `hotbar:${idx}`;
                  const isOver = dragOverKey === slotKey;
                  return (
                    <button
                      key={idx}
                      type="button"
                      draggable={Boolean(slot)}
                      disabled={locked || (!slot && !activeItem)}
                      onClick={() => handleHotbarSlotClick(idx, slot)}
                      onDragStart={(e) => slot && handleDragStart(e, { source: 'hotbar', itemId: slot.id, slotIdx: idx, maxQty: slot.qty })}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => { if (dragItem) { e.preventDefault(); setDragOverKey(slotKey); } }}
                      onDragLeave={() => { if (dragOverKey === slotKey) setDragOverKey(null); }}
                      onDrop={(e) => handleDropOnHotbar(e, idx)}
                      className={`chest-slot-btn ${slot ? 'has-item' : ''} ${locked ? 'locked-tool' : ''} ${isPicked ? 'picked' : ''} ${isDragging ? 'is-dragging' : ''} ${isOver ? 'is-drag-over' : ''} ${!locked && activeItem && !isPicked && !isDragging ? 'drop-target' : ''}`}
                      style={{ height: '3.6rem' }}
                    >
                      <span className="hotbar-key">{idx + 1}</span>
                      {meta && (
                        <>
                          <span className={`slot-mini-tag slot-mini-tag--${meta.kind}`}>{meta.shortTag}</span>
                          <img src={meta.icon} alt={meta.label} draggable={false} style={{ width: '1.95rem', height: '1.95rem', pointerEvents: 'none' }} />
                          {!locked && <span className="hotbar-qty">x{slot.qty}</span>}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{
              background: '#fff3d6',
              border: (canDropToHp || canDropToCombat) ? '0.22rem dashed #20803a' : '0.18rem solid #4b2d18',
              padding: '0.6rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>
                  HÀNH TRANG VÀO HANG ({role.nameVi})
                </strong>
                <span className="tier-badge tier-S">MÁU: {totalDungeonHp} HP • TÚI: {filledBagCount}/6</span>
              </div>

              {/* 3 Ô Trái Cây Máu */}
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {loadoutSlots.map((k, i) => {
                  const c = k ? CROPS.find(x => x.key === k) : null;
                  const isPicked = selected?.source === 'hp' && selected.hpIdx === i;
                  const isDragging = dragItem?.source === 'hp' && dragItem.hpIdx === i;
                  const slotKey = `hp:${i}`;
                  const isOver = dragOverKey === slotKey;
                  return (
                    <button
                      key={i}
                      type="button"
                      draggable={Boolean(k)}
                      onClick={() => handleHpSlotClick(i)}
                      onDragStart={(e) => k && handleDragStart(e, { source: 'hp', hpIdx: i, itemId: `crop:${k}`, maxQty: 1 })}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => { if (dragItem) { e.preventDefault(); setDragOverKey(slotKey); } }}
                      onDragLeave={() => { if (dragOverKey === slotKey) setDragOverKey(null); }}
                      onDrop={(e) => handleDropOnHp(e, i)}
                      className={`${canDropToHp ? 'drop-target' : ''} ${isPicked ? 'picked' : ''} ${isDragging ? 'is-dragging' : ''} ${isOver ? 'is-drag-over' : ''}`}
                      style={{
                        flex: 1, height: '2.8rem', background: c ? '#ffeeb8' : '#e2c79a',
                        border: isPicked ? '0.22rem solid #d93829' : (canDropToHp ? '0.2rem solid #20803a' : '0.16rem solid #4b2d18'),
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', position: 'relative'
                      }}
                    >
                      <span style={{ position: 'absolute', top: '0.06rem', left: '0.2rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.52rem', color: '#7a441e' }}>HP#{i + 1}</span>
                      {c ? (
                        <>
                          <img src={c.icon} alt={c.nameEn} draggable={false} style={{ width: '1.65rem', height: '1.65rem', pointerEvents: 'none' }} />
                          <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.66rem', color: '#c43232' }}>{getEffectiveCropHp(snapshot.role, k)}HP</span>
                        </>
                      ) : <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.56rem', color: canDropToHp ? '#1b7333' : '#7a441e' }}>{canDropToHp ? '+ THẢ ĐÂY' : 'TRỐNG'}</span>}
                    </button>
                  );
                })}
              </div>

              {/* 6 Ô Vật Phẩm Chiến Đấu Vật Lý */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.32rem' }}>
                {combatBagSlots.map((slot, i) => {
                  const spec = slot ? COMBAT_ITEMS.find(x => x.code === slot.code) : null;
                  const isPicked = selected?.source === 'bag' && selected.bagIdx === i;
                  const isDragging = dragItem?.source === 'bag' && dragItem.bagIdx === i;
                  const slotKey = `bag:${i}`;
                  const isOver = dragOverKey === slotKey;
                  return (
                    <button
                      key={i}
                      type="button"
                      draggable={Boolean(spec && slot?.qty > 0)}
                      disabled={!spec && !canDropToCombat && !dragItem}
                      onClick={() => handleDungeonBagSlotClick(i)}
                      onDragStart={(e) => spec && slot?.qty > 0 && handleDragStart(e, { source: 'bag', bagIdx: i, itemId: `item:${slot.code}`, maxQty: slot.qty })}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => { if (dragItem) { e.preventDefault(); setDragOverKey(slotKey); } }}
                      onDragLeave={() => { if (dragOverKey === slotKey) setDragOverKey(null); }}
                      onDrop={(e) => handleDropOnBag(e, i)}
                      className={`chest-slot-btn ${spec ? 'has-item' : ''} ${isPicked ? 'picked' : ''} ${isDragging ? 'is-dragging' : ''} ${isOver ? 'is-drag-over' : ''} ${canDropToCombat ? 'drop-target' : ''}`}
                      style={{ height: '3.3rem' }}
                    >
                      <span className="hotbar-key">{i + 1}</span>
                      {spec && slot.qty > 0 ? (
                        <>
                          <img src={spec.icon} alt={spec.nameEn} draggable={false} style={{ width: '1.75rem', height: '1.75rem', pointerEvents: 'none' }} />
                          <span className="hotbar-qty">x{slot.qty}</span>
                        </>
                      ) : <span style={{ fontSize: '0.62rem', color: canDropToCombat ? '#1b7333' : '#8a6840', fontWeight: 700 }}>{canDropToCombat ? '+' : '—'}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '0.55rem', padding: '0.32rem 0.65rem', background: '#fff4d4', border: '0.14rem solid #8b552b', fontSize: '0.96rem', textAlign: 'center' }}>
          {msg}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] LoadoutStageModal.jsx — Cổng Hang 10 Màn
// ĐỒNG BỘ 100% KHO VẬT LÝ VỚI RƯƠNG GỖ (KHÔNG SAO CHÉP!):
// - Bấm quả ở Kho -> RÚT THẬT 1 quả vào ô HP#1..3; bấm ô HP#1..3 -> TRẢ THẬT về Rương!
// - Bấm vật phẩm ở Kho -> RÚT THẬT sang 6 ô Túi Hang; bấm ô Túi Hang -> TRẢ THẬT về Rương!
// ============================================================================
import React, { useState } from 'react';
import { CROPS, ROLES, PETS, PET_MAP, STAGES, STAGE_TIERS, COMBAT_ITEMS, heroSpritePath, getEffectiveCropHp, getCollectionBonuses } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';
import PixelFxSprite from './PixelFxSprite';

export default function LoadoutStageModal({
  snapshot, onRoleChange, onEquipPet, onFeedPet, onMoveFruitToHp, onRemoveFruitFromHp,
  onMoveItemToBag, onRemoveItemFromBag, onValidateStart, onEnterStage, onClose,
  coopCanInvite = false, coopMemberCount = 1, onInviteCoopBattle
}) {
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [bagModalOpen, setBagModalOpen] = useState(false);
  const [itemHover, setItemHover] = useState('Rê chuột vào vật phẩm để xem công dụng chi tiết!');
  const initStageId = Math.min(STAGES.length, snapshot.unlockedStage || 1);
  const [selectedStage, setSelectedStage] = useState(initStageId);
  const initTierId = STAGES.find(s => s.id === initStageId)?.tierId || 'easy';
  const [selectedTierId, setSelectedTierId] = useState(initTierId);
  const [error, setError] = useState('');

  const role = ROLES[snapshot.role] || ROLES.Farmer;
  const slots = snapshot.loadoutCrops || [null, null, null];
  const combatBagSlots = snapshot.combatBagSlots || [null, null, null, null, null, null];
  const freeStockOf = (k) => snapshot.cropInventories.find(c => c.cropKey === k)?.produceQty || 0;
  const colBonuses = getCollectionBonuses(snapshot.collectibles);
  const firstCropBonus = slots[0] ? (colBonuses.firstCropHp || 0) : 0;
  const totalHp = slots.reduce((s, k) => s + (k ? getEffectiveCropHp(snapshot.role, k) : 0), 0) + firstCropBonus;

  // Bấm ô HP#1..3: nếu có quả -> trả thật 1 quả về Rương gỗ; nếu trống -> chọn ô đó
  const handleSlotClick = async (idx) => {
    setError('');
    setActiveSlotIdx(idx);
    if (slots[idx]) {
      try {
        await onRemoveFruitFromHp(idx, 'chest', null);
        soundFx.keyClick();
      } catch (e) { soundFx.hurt(); setError(e.message); }
    } else {
      soundFx.keyClick();
    }
  };

  // Bấm 1 loại quả trong kho tự do -> rút thật 1 quả lắp vào ô HP trống (hoặc ô đang chọn)
  const equipCropToSlot = async (cropKey) => {
    setError('');
    let targetIdx = slots[activeSlotIdx] === null ? activeSlotIdx : slots.findIndex(x => x === null);
    if (targetIdx < 0) targetIdx = activeSlotIdx;
    try {
      await onMoveFruitToHp('any', 0, cropKey, targetIdx);
      soundFx.keyClick();
      setActiveSlotIdx((targetIdx + 1) % 3);
    } catch (e) {
      soundFx.hurt();
      setError(e.message);
    }
  };

  // Bấm vật phẩm trong kho tự do -> chuyển thật vào ô trống đầu tiên trong 6 ô Túi Hang
  const equipFreeItem = async (itemCode, qty) => {
    setError('');
    let bagIdx = combatBagSlots.findIndex(s => s?.code === itemCode);
    if (bagIdx < 0) bagIdx = combatBagSlots.findIndex(s => !s);
    if (bagIdx < 0) { soundFx.hurt(); setError('6 ô Túi Hang đã đầy! Bấm vào 1 món đang lắp để trả về Rương.'); return; }
    try {
      await onMoveItemToBag('any', 0, itemCode, qty, bagIdx);
      soundFx.keyClick();
    } catch (e) { soundFx.hurt(); setError(e.message); }
  };

  // Bấm vật phẩm đang nằm trong 6 ô Túi Hang -> trả thật về Rương gỗ
  const unequipBagSlot = async (bagIdx) => {
    setError('');
    try {
      await onRemoveItemFromBag(bagIdx, null, 'chest', null);
      soundFx.keyClick();
    } catch (e) { soundFx.hurt(); setError(e.message); }
  };

  const isReadyToEnter = slots.every(Boolean) && totalHp > 0;

  // Lắp nhanh 3 quả HP mạnh nhất hiện có trong kho (tự né quả bị CẤM & giới hạn Bí Ngô!)
  const handleQuickFillCrops = async () => {
    setError('');
    const candidates = [...CROPS]
      .filter(c => !role.banned?.includes(c.key))
      .sort((a, b) => getEffectiveCropHp(snapshot.role, b.key) - getEffectiveCropHp(snapshot.role, a.key));
    const stockMap = Object.fromEntries(CROPS.map(c => [c.key, freeStockOf(c.key)]));
    let pumpkinCount = slots.filter(k => k === 'pumpkin').length;
    let filledAny = false;

    for (let i = 0; i < 3; i++) {
      if (slots[i]) continue;
      const pick = candidates.find(c => {
        if ((stockMap[c.key] || 0) <= 0) return false;
        if (c.key === 'pumpkin' && role.maxPumpkins && pumpkinCount >= role.maxPumpkins) return false;
        return true;
      });
      if (!pick) break;
      try {
        await onMoveFruitToHp('any', 0, pick.key, i);
        stockMap[pick.key] -= 1;
        if (pick.key === 'pumpkin') pumpkinCount += 1;
        filledAny = true;
      } catch (e) {
        setError(e.message);
        break;
      }
    }
    if (filledAny) soundFx.equip();
    else { soundFx.uiDenied(); setError('Không còn đủ quả hợp lệ trong kho để lắp nhanh!'); }
  };

  const handleStart = async () => {
    setError('');
    try {
      const snap = await onValidateStart();
      soundFx.waveTransition();
      const bagCodes = (snap.combatBagSlots || []).filter(Boolean).map(s => s.code);
      onEnterStage(selectedStage, snap.loadoutCrops, bagCodes);
    } catch (e) {
      soundFx.uiDenied();
      setError(e.message || 'Chưa đủ 3 quả máu hợp lệ để vào Hang!');
    }
  };

  const freeCombatItems = (snapshot.backpackItems || []).filter(b => b.quantity > 0).slice(0, 6);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(62rem, 96vw)', padding: '0.85rem 1.1rem' }} onClick={e => e.stopPropagation()}>
        <div className="rpg-modal-banner" style={{ marginBottom: '0.6rem' }}>
          <div className="rpg-modal-banner-left">
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Spawn/spawn-portal.png"
              jsonSrc="/assets/Effect/Combat/Spawn/spawn-portal.json"
              width="2.9rem"
              height="2.15rem"
              fps={24}
              loop={true}
            />
            <div>
              <h2 className="rpg-modal-title">CỔNG HANG CHIẾN ĐẤU — {STAGES.length} MÀN</h2>
              <div className="rpg-modal-sub">5 Cấp Độ (Dễ → Sử Thi) • Lắp 3 Quả Máu & 6 Vật Phẩm • Chinh Phục Rồng Đá</div>
            </div>
          </div>
          <button className="px-btn px-btn--red px-btn--sm" onClick={onClose}>ĐÓNG [ESC]</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.85rem' }}>
          {/* CỘT TRÁI */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
            <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>BƯỚC 1: CHỌN CHỨC VỤ (MỞ KHÓA TẠI SHOP)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.26rem' }}>
              {Object.values(ROLES).map(r => {
                const unlocked = (snapshot.unlockedRoles || ['Farmer']).includes(r.id);
                return (
                  <button
                    key={r.id}
                    disabled={!unlocked}
                    onClick={() => { soundFx.keyClick(); setError(''); onRoleChange(r.id); }}
                    style={{
                      padding: '0.18rem 0.14rem',
                      background: !unlocked ? '#c2b39d' : (snapshot.role === r.id ? '#fff1b3' : '#e4c390'),
                      border: snapshot.role === r.id ? '0.18rem solid #d93829' : '0.14rem solid #4b2d18',
                      opacity: unlocked ? 1 : 0.65,
                      display: 'flex', flexDirection: 'column', alignItems: 'center'
                    }}
                  >
                    <img src={heroSpritePath(r.id, 'south-east')} alt={r.id}
                      style={{ width: '1.7rem', height: '1.7rem', filter: unlocked ? 'none' : 'brightness(0) opacity(0.7)' }} />
                    <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.5rem', lineHeight: 1.15, textAlign: 'center' }}>
                      {unlocked ? r.nameVi : `${r.price}G`}
                    </span>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.92rem', background: '#fff3d6', padding: '0.3rem 0.5rem', border: '0.12rem solid #8b552b' }}>
              <strong>{role.nameVi}:</strong> {role.skillShort}
            </div>

            {/* CHỌN THÚ CƯNG VÀO HANG HỖ TRỢ CHỦ NHÂN */}
            {(() => {
              const unlockedPets = snapshot.unlockedPets || ['cat_orange'];
              const curPet = snapshot.activePet ? PET_MAP[snapshot.activePet] : null;
              return (
                <div style={{ background: '#fff7df', border: '0.14rem solid #8b552b', padding: '0.34rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', color: '#5c2d0c' }}>
                      🐾 THÚ CƯNG VÀO HANG HỖ TRỢ ({unlockedPets.length}/{PETS.length})
                    </span>
                    <span style={{ fontSize: '0.82rem', color: '#9a3412', fontWeight: 700 }}>
                      {curPet ? `${curPet.nameVi} • ${curPet.skillName}` : 'Đang nghỉ ngơi'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {PETS.map(pet => {
                      const own = unlockedPets.includes(pet.id);
                      const active = snapshot.activePet === pet.id;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          disabled={!own || !onEquipPet}
                          onClick={() => { soundFx.keyClick(); onEquipPet(active ? null : pet.id); }}
                          title={own ? `${pet.nameVi}\n• Nội tại: ${pet.passiveShort}\n• Chủ động: ${pet.activeShort}` : `Nhận nuôi tại Cửa Hàng (${pet.price}G)`}
                          style={{
                            width: '2.35rem',
                            height: '2.35rem',
                            padding: '0.14rem',
                            background: !own ? '#c7b8a1' : (active ? '#fde68a' : '#ecd09b'),
                            border: active ? `0.16rem solid ${pet.accent || '#d93829'}` : '0.12rem solid #4b2d18',
                            opacity: own ? 1 : 0.45,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: own ? 'pointer' : 'not-allowed',
                          }}
                        >
                          <img src={pet.icon} alt={pet.nameVi} style={{ width: '1.8rem', height: '1.8rem', imageRendering: 'pixelated', filter: own ? 'none' : 'brightness(0)' }} />
                        </button>
                      );
                    })}
                  </div>
                  {curPet && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <div style={{ fontSize: '0.82rem', color: '#3b2110', lineHeight: 1.24 }}>
                        <strong>Nội tại:</strong> {curPet.passiveShort} • <strong>Chiêu:</strong> {curPet.activeShort}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {snapshot.petBuffed ? (
                          <span className="pet-buff-pill">✨ {curPet.nameVi} ĐANG HƯNG PHẤN (-1 lượt hồi chiêu cả trận!)</span>
                        ) : (
                          <button
                            type="button"
                            className="px-btn px-btn--gold px-btn--sm"
                            disabled={!onFeedPet}
                            onClick={async () => {
                              setError('');
                              try {
                                await onFeedPet();
                                soundFx.petVoice(curPet.species || 'cat');
                              } catch (e) {
                                soundFx.uiDenied();
                                setError(e.message || 'Không thể cho thú cưng ăn!');
                              }
                            }}
                            title="Tiêu thụ 1 quả nông sản rẻ nhất trong kho tự do để giảm -1 lượt hồi chiêu Thú Cưng suốt trận!"
                          >
                            🍖 CHO ĂN 1 QUẢ (HƯNG PHẤN: -1L HỒI CHIÊU)
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* BƯỚC 2: TÓM TẮT GỌN HÀNH TRANG + NÚT MỞ TÚI (CHUẨN FARM2 — KHÔNG TRÀN KHUNG!) */}
            <div style={{
              background: '#fff3d6',
              border: '0.16rem solid #4b2d18',
              padding: '0.6rem 0.72rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              marginTop: '0.15rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>BƯỚC 2: HÀNH TRANG VÀO HANG</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  {!isReadyToEnter && (
                    <button
                      type="button"
                      className="px-btn px-btn--gold px-btn--sm"
                      style={{ padding: '0.16rem 0.4rem', fontSize: '0.58rem' }}
                      onClick={handleQuickFillCrops}
                      title="Tự động lắp các quả mạnh nhất còn trong kho vào ô HP trống"
                    >
                      ⚡ LẮP NHANH
                    </button>
                  )}
                  <span className={`tier-badge ${totalHp > 0 ? 'tier-S' : 'tier-SPlus'}`}>MÁU: {totalHp} HP ({slots.filter(Boolean).length}/3)</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  {slots.map((k, i) => {
                    const c = k ? CROPS.find(x => x.key === k) : null;
                    return (
                      <div key={i} title={c ? `${c.nameVi} (${getEffectiveCropHp(snapshot.role, k)} HP)` : 'Ô máu trống'} style={{
                        width: '2.5rem', height: '2.5rem',
                        background: c ? '#ffeeb8' : '#dfc293',
                        border: c ? '0.14rem solid #4b2d18' : '0.14rem dashed #991b1b',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {c ? <img src={c.icon} alt={c.nameEn} style={{ width: '1.7rem', height: '1.7rem' }} />
                          : <span style={{ fontSize: '0.68rem', color: '#991b1b', fontWeight: 700 }}>—</span>}
                      </div>
                    );
                  })}
                </div>
                <span style={{ fontSize: '0.88rem', color: '#5c3818' }}>
                  Túi chiến đấu: <strong>{combatBagSlots.filter(Boolean).length}/6 món</strong>
                </span>
              </div>

              {/* 6 Ô VẬT PHẨM CHIẾN ĐẤU ĐANG MANG */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.3rem' }}>
                {combatBagSlots.map((slot, i) => {
                  const spec = slot ? COMBAT_ITEMS.find(x => x.code === slot.code) : null;
                  return (
                    <div
                      key={i}
                      title={spec ? `${spec.nameEn} x${slot.qty}` : 'Ô vật phẩm trống'}
                      style={{
                        height: '2.65rem',
                        background: spec ? '#d2f5d0' : '#e0c79c',
                        border: spec ? '0.15rem solid #2fa34b' : '0.12rem dashed #8b552b',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {spec ? (
                        <>
                          <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.45rem', height: '1.45rem' }} />
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, lineHeight: 1 }}>x{slot.qty}</span>
                        </>
                      ) : (
                        <span style={{ fontSize: '0.68rem', color: '#7a5a34' }}>—</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="px-btn px-btn--gold"
                style={{ width: '100%', padding: '0.52rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}
                onClick={() => { soundFx.keyClick(); setBagModalOpen(true); }}
              >
                <img src="/assets/UI/chest.png" alt="" style={{ width: '1.5rem', height: '1.2rem' }} />
                <span>MỞ TÚI (CHỌN 3 QUẢ MÁU &amp; 6 VẬT PHẨM)</span>
              </button>
            </div>
          </div>

          {/* CỘT PHẢI: CHỌN 25 MÀN ĐẤU CHIA 5 CẤP ĐỘ (MỖI CẤP 5 MÀN) */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>BƯỚC 3: CHỌN CẤP ĐỘ & MÀN (1 → {STAGES.length})</span>
                <span style={{ fontSize: '0.78rem', color: '#6b4423', fontWeight: 700 }}>
                  Đã mở: {Math.min(STAGES.length, snapshot.unlockedStage || 1)}/{STAGES.length}
                </span>
              </div>

              {/* 5 Tab Cấp Độ: Dễ -> Trung bình -> Khó -> Siuuu khó -> Sử thi */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.24rem', marginBottom: '0.45rem' }}>
                {STAGE_TIERS.map(t => {
                  const isTierActive = selectedTierId === t.id;
                  const tierLocked = (snapshot.unlockedStage || 1) < t.range[0];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        soundFx.keyClick();
                        setSelectedTierId(t.id);
                        const tierStages = STAGES.filter(s => s.tierId === t.id);
                        const firstUnlocked = tierStages.find(s => s.id <= (snapshot.unlockedStage || 1));
                        if (firstUnlocked) setSelectedStage(firstUnlocked.id);
                      }}
                      style={{
                        padding: '0.28rem 0.16rem',
                        background: isTierActive ? t.bg : (tierLocked ? '#cbbba5' : '#ead4ae'),
                        border: isTierActive ? `0.18rem solid ${t.color}` : '0.12rem solid #5a381d',
                        color: isTierActive ? t.color : '#3b210e',
                        opacity: tierLocked ? 0.65 : 1,
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.06rem',
                      }}
                    >
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.52rem', lineHeight: 1.15, textAlign: 'center' }}>
                        {t.icon} {t.label}
                      </span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, opacity: 0.85 }}>
                        {t.range[0]}–{t.range[1]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 5 Màn trong Cấp Độ đang chọn */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.34rem' }}>
                {STAGES.filter(st => st.tierId === selectedTierId).map(st => {
                  const locked = st.id > (snapshot.unlockedStage || 1);
                  const active = selectedStage === st.id;
                  const tierMeta = STAGE_TIERS.find(t => t.id === st.tierId) || STAGE_TIERS[0];
                  const mobCount = st.waves.reduce((sum, w) => sum + w.length, 0);
                  const stageIcon = locked ? '🔒' : (st.isFinalBoss ? '🐉' : (st.isBossStage ? '🔥' : '⚔️'));
                  return (
                    <button key={st.id} disabled={locked} onClick={() => { soundFx.keyClick(); setSelectedStage(st.id); }}
                      style={{
                        padding: '0.46rem 0.6rem', textAlign: 'left',
                        background: locked ? '#b8a58e' : (active ? '#ffe899' : '#fff3d6'),
                        border: active ? `0.2rem solid ${tierMeta.color}` : '0.14rem solid #4b2d18',
                        opacity: locked ? 0.55 : 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem'
                      }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', color: st.isBossStage ? '#b91c1c' : '#2c1507' }}>
                          {stageIcon} MÀN {st.id}
                        </span>
                        <span style={{
                          fontSize: '0.72rem', fontWeight: 700, padding: '0.06rem 0.34rem',
                          background: tierMeta.bg, color: tierMeta.color, border: `0.1rem solid ${tierMeta.color}`
                        }}>
                          {st.isFinalBoss ? 'FINAL BOSS' : (st.isBossStage ? 'BOSS' : st.tier)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: '#5e391b' }}>
                        <span>{st.waves.length} đợt • {mobCount} quái</span>
                        <strong style={{ color: '#9a5b08' }}>+{st.gold}G</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <div style={{ background: '#ffd6d6', border: '0.14rem solid #d64242', color: '#8f1b1b', padding: '0.35rem 0.5rem', fontSize: '0.94rem' }}>{error}</div>}

            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                className="px-btn"
                disabled={!isReadyToEnter}
                style={{ flex: 1, padding: '0.7rem', fontSize: '0.84rem', opacity: isReadyToEnter ? 1 : 0.55 }}
                onClick={handleStart}
                title={isReadyToEnter ? 'Bắt đầu vào Hang chiến đấu một mình' : 'Hãy lắp đủ 3 quả nông sản vào 3 ô HP trước'}
              >
                {isReadyToEnter ? `⚔️ VÀO MÀN ${selectedStage} (SOLO)` : 'CẦN LẮP ĐỦ 3 QUẢ MÁU (HP > 0)'}
              </button>
              {coopCanInvite && onInviteCoopBattle && (
                <button
                  type="button"
                  className="px-btn px-btn--gold"
                  disabled={!isReadyToEnter}
                  style={{ flex: 1, padding: '0.7rem', fontSize: '0.84rem', opacity: isReadyToEnter ? 1 : 0.55 }}
                  onClick={async () => {
                    if (!isReadyToEnter) return;
                    setError('');
                    try {
                      await onValidateStart();
                      soundFx.uiConfirm();
                      onInviteCoopBattle(selectedStage);
                    } catch (e) {
                      soundFx.uiDenied();
                      setError(e.message || 'Cần lắp đủ 3 quả hợp lệ trước khi mời Co-op!');
                    }
                  }}
                  title={`Mời ${coopMemberCount - 1} bạn bè đang trong map cùng đánh Màn ${selectedStage} (HP quái tăng theo số người)`}
                >
                  🤝 MỜI ĐỘI CO-OP ({coopMemberCount} NGƯỜI)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* POPUP TÚI HÀNH TRANG HANG (CHUẨN FARM2 — CHỌN 3 QUẢ MÁU & 6 VẬT PHẨM GỌN ĐẸP) */}
      {bagModalOpen && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setBagModalOpen(false)}>
          <div
            className="pixel-panel"
            style={{ width: 'min(50rem, 95vw)', padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.9rem' }}>
                TÚI HÀNH TRANG HANG — {role.nameVi.toUpperCase()}
              </h3>
              <button className="px-btn px-btn--gold px-btn--sm" onClick={() => { soundFx.keyClick(); setBagModalOpen(false); }}>
                XONG ✓
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>3 QUẢ MÁU (Bấm để tháo trả về kho)</span>
              <span className="tier-badge tier-S">TỔNG MÁU: {totalHp} HP</span>
            </div>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              {slots.map((k, i) => {
                const c = k ? CROPS.find(x => x.key === k) : null;
                return (
                  <button key={i} type="button" onClick={() => handleSlotClick(i)}
                    title={c ? 'Bấm để tháo & trả quả về Rương gỗ' : 'Bấm rồi chọn quả bên dưới'}
                    style={{
                      flex: 1, height: '2.65rem', background: !c ? '#dfc293' : '#fff3d6',
                      border: activeSlotIdx === i ? '0.2rem solid #d93829' : '0.16rem solid #4b2d18',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.32rem', position: 'relative'
                    }}>
                    <span style={{ position: 'absolute', top: '0.06rem', left: '0.2rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.52rem', color: '#7a441e' }}>#{i + 1}</span>
                    {c ? (
                      <>
                        <img src={c.icon} alt={c.nameEn} style={{ width: '1.65rem', height: '1.65rem' }} />
                        <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', color: '#c43232' }}>{getEffectiveCropHp(snapshot.role, k)} HP</span>
                        <span style={{ fontSize: '0.72rem', color: '#991b1b', fontWeight: 700 }}>✕</span>
                      </>
                    ) : <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.6rem', color: '#7a441e' }}>TRỐNG</span>}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.28rem' }}>
              {CROPS.map(c => {
                const banned = role.banned?.includes(c.key);
                const isFav = role.favorite === c.key;
                const avail = freeStockOf(c.key);
                const effHp = getEffectiveCropHp(snapshot.role, c.key);
                return (
                  <button key={c.key} disabled={banned || avail <= 0} onClick={() => equipCropToSlot(c.key)}
                    style={{
                      padding: '0.24rem 0.16rem', background: banned ? '#f5b8b8' : (isFav ? '#fff0a8' : '#f7e5c2'),
                      border: isFav ? '0.16rem solid #c97a10' : '0.14rem solid #4b2d18',
                      opacity: (banned || avail <= 0) ? 0.5 : 1,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.04rem'
                    }}>
                    <img src={c.icon} alt={c.nameEn} style={{ width: '1.55rem', height: '1.55rem' }} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: banned ? '#991b1b' : '#2c1507' }}>
                      {banned ? 'CẤM' : `Kho: ${avail}`}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: isFav ? '#a15207' : '#5e391b' }}>
                      {isFav ? `★ ${effHp} HP` : `${effHp} HP`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem', marginTop: '0.1rem' }}>
              TÚI VẬT PHẨM CHIẾN ĐẤU ({combatBagSlots.filter(Boolean).length}/6 — Bấm để trả về kho)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.28rem' }}>
              {combatBagSlots.map((slot, i) => {
                const spec = slot ? COMBAT_ITEMS.find(x => x.code === slot.code) : null;
                return (
                  <button key={i} disabled={!spec} onClick={() => unequipBagSlot(i)}
                    onMouseEnter={() => spec && setItemHover(`[${spec.tier === 'SPlus' ? 'S+' : spec.tier}] ${spec.nameEn}: ${spec.descVi || spec.descEn}`)}
                    style={{
                      height: '2.8rem', background: spec ? '#d2f5d0' : '#e0c79c',
                      border: spec ? '0.16rem solid #2fa34b' : '0.12rem solid #6e4522',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                    }}>
                    {spec ? (
                      <>
                        <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.5rem', height: '1.5rem' }} />
                        <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>x{slot.qty}</span>
                      </>
                    ) : <span style={{ fontSize: '0.68rem', color: '#7a5a34' }}>—</span>}
                  </button>
                );
              })}
            </div>

            {freeCombatItems.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.26rem', maxHeight: '6.8rem', overflowY: 'auto', padding: '0.25rem', background: '#eed3a6', border: '0.12rem solid #8b552b' }}>
                {freeCombatItems.map(b => {
                  const spec = COMBAT_ITEMS.find(i => i.code === b.itemCode);
                  if (!spec) return null;
                  return (
                    <button key={b.itemCode} onClick={() => equipFreeItem(b.itemCode, b.quantity)}
                      onMouseEnter={() => setItemHover(`[${spec.tier === 'SPlus' ? 'S+' : spec.tier}] ${spec.nameEn}: ${spec.descVi || spec.descEn}`)}
                      style={{ padding: '0.2rem 0.22rem', background: '#fff4d4', border: '0.12rem solid #6e4522', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.2rem' }}>
                      <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.3rem', height: '1.3rem' }} />
                      <span style={{ fontSize: '0.74rem', fontWeight: 700 }}>x{b.quantity}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ padding: '0.28rem 0.5rem', background: '#fff3d6', border: '0.12rem solid #8b552b', fontSize: '0.88rem' }}>
              {itemHover}
            </div>
            {error && <div style={{ background: '#ffd6d6', border: '0.14rem solid #d64242', color: '#8f1b1b', padding: '0.3rem 0.5rem', fontSize: '0.9rem' }}>{error}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

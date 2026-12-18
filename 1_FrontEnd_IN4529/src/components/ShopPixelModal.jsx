// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] ShopPixelModal.jsx — Chợ Quê (KHÔNG SCROLLBAR)
// - Kích thước khung CỐ ĐỊNH đồng đều 100% giữa cả 3 Tab, tách rõ các phần (không dính chữ!).
// - Cả 5 loại cây đều có bịch HẠT GIỐNG Pixel đồng bộ (seed_carrot..seed_pumpkin.png).
// - Đầy 8/8 ô túi đồ trên người sẽ chặn mua và nhắc cất bớt vào Rương gỗ!
// ============================================================================
import React, { useState } from 'react';
import { CROPS, ROLES, PETS, COMBAT_ITEMS, HOUSE_DECOR_ITEMS, heroSpritePath } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';
import { toUserFriendlyError } from '../services/errorMessages';
import PixelFxSprite from './PixelFxSprite';

export default function ShopPixelModal({ snapshot, initialTab = 'seeds', onBuySeed, onBuyItem, onBuyDecor, onBuyPet, onEquipPet, onUnlockRole, onSellProduce, onClose }) {
  const [tab, setTab] = useState(initialTab); // 'seeds' | 'items' | 'decor' | 'pets' | 'roles' | 'sell'
  const [page, setPage] = useState(1);
  const [cropPage, setCropPage] = useState(1);
  const [decorPage, setDecorPage] = useState(1);
  const [petPage, setPetPage] = useState(1);
  const [rolePage, setRolePage] = useState(1);
  const [hoverInfo, setHoverInfo] = useState('Rê chuột vào vật phẩm để xem kỹ năng chi tiết!');
  const [msg, setMsg] = useState('');

  const itemsPerPage = 8;
  const totalPages = Math.ceil(COMBAT_ITEMS.length / itemsPerPage);
  const pageItems = COMBAT_ITEMS.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const decorPerPage = 8;
  const decorTotalPages = Math.max(1, Math.ceil(HOUSE_DECOR_ITEMS.length / decorPerPage));
  const safeDecorPage = Math.min(decorPage, decorTotalPages);
  const pagedDecor = HOUSE_DECOR_ITEMS.slice((safeDecorPage - 1) * decorPerPage, safeDecorPage * decorPerPage);

  const unlockedPets = snapshot.unlockedPets || ['cat_orange'];
  const petsPerPage = 4;
  const petTotalPages = Math.max(1, Math.ceil(PETS.length / petsPerPage));
  const safePetPage = Math.min(petPage, petTotalPages);
  const pagedPets = PETS.slice((safePetPage - 1) * petsPerPage, safePetPage * petsPerPage);

  const cropsPerPage = 5;
  const cropTotalPages = Math.max(1, Math.ceil(CROPS.length / cropsPerPage));
  const safeCropPage = Math.min(cropPage, cropTotalPages);
  const pagedCrops = CROPS.slice((safeCropPage - 1) * cropsPerPage, safeCropPage * cropsPerPage);

  const rolesPerPage = 4;

  const runAction = async (fn, okText) => {
    try {
      await fn();
      soundFx.coinBuy();
      setMsg(okText);
    } catch (e) {
      soundFx.uiDenied();
      setMsg(toUserFriendlyError(e, 'Giao dịch thất bại. Vui lòng thử lại!'));
    }
  };

  const getInv = (k) => snapshot.cropInventories.find(c => c.cropKey === k) || { seedQty: 0, produceQty: 0 };
  const getBagQty = (code) => snapshot.backpackItems.find(b => b.itemCode === code)?.quantity || 0;
  const usedSlots = snapshot.usedHotbarSlots || 2;
  const unlockedRoles = snapshot.unlockedRoles || ['Farmer'];
  const totalRolesCount = Object.keys(ROLES).length;
  const shopRoles = Object.values(ROLES).filter(r => r.id !== 'Farmer');
  const roleTotalPages = Math.max(1, Math.ceil(shopRoles.length / rolesPerPage));
  const safeRolePage = Math.min(rolePage, roleTotalPages);
  const pagedShopRoles = shopRoles.slice((safeRolePage - 1) * rolesPerPage, safeRolePage * rolesPerPage);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel rpg-modal-shell"
        style={{
          width: 'min(58rem, 95vw)',
          height: 'min(34rem, 91vh)',
          padding: '0.85rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.68rem',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* HÀNG 1 HEADER BANNER PIXEL RPG + ĐỒNG XU PIXELFX XOAY */}
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Coin/coin-spin.png"
              jsonSrc="/assets/Effect/Combat/Coin/coin-spin.json"
              width="2.1rem"
              height="2.1rem"
              fps={24}
              loop={true}
            />
            <div>
              <h2 className="rpg-modal-title">CHỢ QUÊ NÔNG TRẠI</h2>
              <div className="rpg-modal-sub">Hạt Giống • 24 Vật Phẩm • {totalRolesCount} Chức Vụ • Thu Mua Nông Sản</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
            <span className="tier-badge tier-S" style={{ fontSize: '0.74rem', padding: '0.28rem 0.6rem', whiteSpace: 'nowrap' }}>
              VÀNG: {snapshot.gold}G
            </span>
            <span
              className={`tier-badge ${usedSlots >= 8 ? 'tier-SPlus' : 'tier-C'}`}
              style={{ fontSize: '0.72rem', padding: '0.28rem 0.6rem', whiteSpace: 'nowrap' }}
            >
              TÚI ĐỒ: {usedSlots}/8 Ô
            </span>
            <button className="px-btn px-btn--red px-btn--sm" style={{ padding: '0.32rem 0.65rem' }} onClick={onClose}>
              ĐÓNG [ESC]
            </button>
          </div>
        </div>

        {/* HÀNG 2 HEADER: 6 NÚT TAB BẰNG NHAU (Hạt Giống | Vật Phẩm | Nội Thất | Thú Cưng | Nhân Vật | Bán Quả) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.42rem', flexShrink: 0 }}>
          <button
            className={`px-btn ${tab === 'seeds' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('seeds'); setCropPage(1); setMsg(''); }}
          >
            {CROPS.length} HẠT GIỐNG
          </button>
          <button
            className={`px-btn ${tab === 'items' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('items'); setPage(1); setMsg(''); }}
          >
            24 ITEMS
          </button>
          <button
            className={`px-btn ${tab === 'decor' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('decor'); setDecorPage(1); setMsg(''); }}
          >
            🪑 NỘI THẤT
          </button>
          <button
            className={`px-btn ${tab === 'pets' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('pets'); setPetPage(1); setMsg(''); }}
          >
            🐾 THÚ CƯNG ({unlockedPets.length}/{PETS.length})
          </button>
          <button
            className={`px-btn ${tab === 'roles' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('roles'); setRolePage(1); setMsg(''); }}
          >
            NHÂN VẬT ({unlockedRoles.length}/{totalRolesCount})
          </button>
          <button
            className={`px-btn ${tab === 'sell' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.44rem 0.2rem', fontSize: '0.64rem' }}
            onClick={() => { soundFx.pageFlip(); setTab('sell'); setCropPage(1); setMsg(''); }}
          >
            BÁN QUẢ
          </button>
        </div>

        {/* PHẦN THÂN CHÍNH (CHIỀU CAO ĐỒNG ĐỀU 100% GIỮA CẢ 3 TAB!) */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {/* TAB 1: MUA BỊCH HẠT GIỐNG (5 LOẠI/TRANG — KHÔNG TRÀN KHUNG!) */}
          {tab === 'seeds' && (
            <>
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.7rem' }}>
                {pagedCrops.map(c => {
                const inv = getInv(c.key);
                return (
                  <div
                    key={c.key}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.85rem 0.65rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                    }}
                  >
                    <span className="slot-mini-tag slot-mini-tag--seed" style={{ position: 'static', fontSize: '0.52rem', padding: '0.14rem 0.36rem' }}>
                      HẠT GIỐNG
                    </span>
                    <img src={c.seedIcon} alt={`Hạt ${c.nameVi}`} style={{ width: '3.6rem', height: '3.6rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem', lineHeight: 1.25 }}>
                      Hạt {c.nameVi}
                    </strong>
                    <div style={{ fontSize: '0.96rem', color: '#4b2d18' }}>
                      {c.hp} HP • {c.growSec}s
                    </div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--ink-soft)' }}>
                      Hạt: <strong>{inv.seedQty}</strong> | Quả: <strong>{inv.produceQty}</strong>
                    </div>
                    <button
                      className="px-btn px-btn--sm"
                      style={{ width: '100%', padding: '0.45rem 0.4rem' }}
                      disabled={snapshot.gold < c.seedPrice}
                      onClick={() => runAction(() => onBuySeed(c.key, 1), `Đã mua +1 Bịch Hạt ${c.nameVi} vào Túi 8 Ô!`)}
                    >
                      MUA {c.seedPrice}G
                    </button>
                  </div>
                );
              })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeCropPage <= 1} onClick={() => { soundFx.keyClick(); setCropPage(p => p - 1); }}>◀ TRANG TRƯỚC</button>
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>TRANG {safeCropPage} / {cropTotalPages}</span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeCropPage >= cropTotalPages} onClick={() => { soundFx.keyClick(); setCropPage(p => p + 1); }}>TRANG SAU ▶</button>
              </div>
            </>
          )}

          {/* TAB 2: MUA 24 VẬT PHẨM TIER D->SS (LƯỚI 4x2 ĐỒNG ĐỀU, 3 TRANG) */}
          {tab === 'items' && (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                {pageItems.map(it => (
                  <div
                    key={it.code}
                    onMouseEnter={() => setHoverInfo(`[${it.tier === 'SPlus' ? 'S+' : it.tier}] ${it.nameEn}: ${it.descVi || it.descEn}`)}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.5rem 0.6rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'center',
                      gap: '0.22rem',
                    }}
                  >
                    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`tier-badge tier-${it.tier}`}>{it.tier === 'SPlus' ? 'S+' : it.tier}</span>
                      <span style={{ fontSize: '0.86rem', color: '#5c3818' }}>Có: <strong>{getBagQty(it.code)}</strong></span>
                    </div>
                    <img src={it.icon} alt={it.nameEn} style={{ width: '2.45rem', height: '2.45rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', lineHeight: 1.2 }}>
                      {it.nameEn}
                    </strong>
                    <button
                      className="px-btn px-btn--sm"
                      style={{ width: '100%', padding: '0.32rem' }}
                      disabled={snapshot.gold < it.price}
                      onClick={() => runAction(() => onBuyItem(it.code, 1), `Đã mua +1 ${it.nameEn} vào Túi 8 Ô!`)}
                    >
                      MUA {it.price}G
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>◀ TRƯỚC</button>
                <span style={{ fontSize: '0.98rem', fontWeight: 700, textAlign: 'center', flex: 1 }}>{hoverInfo}</span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>TRANG {page}/{totalPages} ▶</button>
              </div>
            </>
          )}

          {/* TAB 2B: MUA 26 ĐỒ NỘI THẤT TRANG TRÍ BÊN TRONG NHÀ CHÍNH */}
          {tab === 'decor' && (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                {pagedDecor.map(d => {
                  const owned = snapshot.decorInventory?.[d.key] || 0;
                  const layerLabel = d.layer === 'wall' ? 'Treo tường' : (d.layer === 'rug' ? 'Thảm sàn' : 'Đặt sàn');
                  return (
                    <div
                      key={d.key}
                      style={{
                        background: '#fff3d6',
                        border: '0.16rem solid #4b2d18',
                        padding: '0.48rem 0.58rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        textAlign: 'center',
                        gap: '0.2rem',
                      }}
                    >
                      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="slot-mini-tag slot-mini-tag--decor" style={{ position: 'static', fontSize: '0.5rem', padding: '0.12rem 0.3rem' }}>
                          {d.category}
                        </span>
                        <span style={{ fontSize: '0.84rem', color: '#5c3818' }}>Có: <strong>{owned}</strong></span>
                      </div>
                      <img src={d.icon} alt={d.nameVi} style={{ width: '2.55rem', height: '2.55rem', objectFit: 'contain' }} />
                      <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', lineHeight: 1.2 }}>
                        {d.nameVi}
                      </strong>
                      <div style={{ fontSize: '0.82rem', color: '#5c3818' }}>
                        {d.w}×{d.h} ô • {layerLabel}{d.glow ? ' ✨' : ''}
                      </div>
                      <button
                        className="px-btn px-btn--sm"
                        style={{ width: '100%', padding: '0.3rem' }}
                        disabled={snapshot.gold < d.price || !onBuyDecor}
                        onClick={() => runAction(
                          () => onBuyDecor(d.key, 1),
                          `Đã mua +1 ${d.nameVi}! Cầm lên tay vào Nhà Chính để đặt (dùng Búa để gỡ).`
                        )}
                      >
                        MUA {d.price}G
                      </button>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeDecorPage <= 1} onClick={() => { soundFx.keyClick(); setDecorPage(p => Math.max(1, p - 1)); }}>◀ TRƯỚC</button>
                <span style={{ fontSize: '0.94rem', fontWeight: 700, textAlign: 'center', flex: 1 }}>
                  Nội thất đặt trong Nhà Chính • Cầm Búa Gỡ Đồ để tháo lại về túi • Trang {safeDecorPage}/{decorTotalPages}
                </span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeDecorPage >= decorTotalPages} onClick={() => { soundFx.keyClick(); setDecorPage(p => Math.min(decorTotalPages, p + 1)); }}>TIẾP ▶</button>
              </div>
            </>
          )}

          {/* TAB 2C: NHẬN NUÔI & CHỌN 8 THÚ CƯNG ĐỒNG HÀNH VÀO HANG HỖ TRỢ */}
          {tab === 'pets' && (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.7rem' }}>
                {pagedPets.map(pet => {
                  const owned = unlockedPets.includes(pet.id);
                  const equipped = snapshot.activePet === pet.id;
                  return (
                    <div
                      key={pet.id}
                      style={{
                        background: equipped ? '#fef3c7' : (owned ? '#e8f5e0' : '#fff3d6'),
                        border: `0.18rem solid ${equipped ? (pet.accent || '#f59e0b') : (owned ? '#2e8b44' : '#4b2d18')}`,
                        padding: '0.6rem 0.55rem',
                        textAlign: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.28rem',
                      }}
                    >
                      <span className={`tier-badge ${equipped ? 'tier-SS' : (owned ? 'tier-C' : 'tier-S')}`} style={{ fontSize: '0.56rem' }}>
                        {equipped ? '🐾 ĐANG ĐI CÙNG' : (owned ? 'ĐÃ NHẬN NUÔI' : (pet.species === 'cat' ? '🐱 MÈO' : '🐶 CHÓ'))}
                      </span>
                      <img
                        src={pet.icon}
                        alt={pet.nameVi}
                        style={{ width: '3.6rem', height: '3.6rem', imageRendering: 'pixelated', objectFit: 'contain' }}
                      />
                      <div>
                        <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', display: 'block' }}>
                          {pet.nameVi}
                        </strong>
                        <span style={{ fontSize: '0.8rem', color: '#7c4a21' }}>{pet.title}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', lineHeight: 1.24, color: '#3b2110', textAlign: 'left', background: 'rgba(255,255,255,0.55)', padding: '0.32rem 0.4rem', border: '1px solid rgba(92,58,33,0.28)', width: '100%' }}>
                        <div><strong>• Nội tại:</strong> {pet.passiveShort}</div>
                        <div style={{ marginTop: '0.18rem' }}><strong>• Chủ động:</strong> {pet.activeShort}</div>
                      </div>
                      {owned ? (
                        <button
                          className={`px-btn px-btn--sm ${equipped ? 'px-btn--wood' : 'px-btn--gold'}`}
                          style={{ width: '100%', padding: '0.36rem' }}
                          onClick={() => runAction(
                            () => onEquipPet(equipped ? null : pet.id),
                            equipped ? `Đã cho ${pet.nameVi} nghỉ ngơi.` : `🐾 ${pet.nameVi} đã sẵn sàng đi theo & vào Hang hỗ trợ bạn!`,
                          )}
                        >
                          {equipped ? 'CHO NGHỈ NGƠI' : 'DẪN ĐI CÙNG'}
                        </button>
                      ) : (
                        <button
                          className="px-btn px-btn--sm"
                          style={{ width: '100%', padding: '0.36rem' }}
                          disabled={snapshot.gold < pet.price || !onBuyPet}
                          onClick={() => runAction(
                            () => onBuyPet(pet.id),
                            `🐾 Chúc mừng! Đã nhận nuôi ${pet.nameVi} — bé sẽ đi theo bạn và vào Hang chiến đấu ngay!`,
                          )}
                        >
                          NHẬN NUÔI {pet.price}G
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safePetPage <= 1} onClick={() => { soundFx.keyClick(); setPetPage(p => Math.max(1, p - 1)); }}>◀ TRƯỚC</button>
                <span style={{ fontSize: '0.94rem', fontWeight: 700, textAlign: 'center', flex: 1 }}>
                  Thú cưng chạy theo khắp thế giới & tự động vào Hang hỗ trợ chiến đấu • Trang {safePetPage}/{petTotalPages}
                </span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safePetPage >= petTotalPages} onClick={() => { soundFx.keyClick(); setPetPage(p => Math.min(petTotalPages, p + 1)); }}>TIẾP ▶</button>
              </div>
            </>
          )}

          {/* TAB 3: MUA MỞ KHÓA CÁC NHÂN VẬT (PHÂN TRANG 4 NHÂN VẬT/TRANG — KHÔNG SCROLLBAR!) */}
          {tab === 'roles' && (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.7rem' }}>
                {pagedShopRoles.map(r => {
                  const owned = unlockedRoles.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      style={{
                        background: owned ? '#e8f5e0' : '#fff3d6',
                        border: `0.16rem solid ${owned ? '#2e8b44' : '#4b2d18'}`,
                        padding: '0.65rem 0.6rem',
                        textAlign: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.3rem',
                      }}
                    >
                      <span className={`tier-badge ${owned ? 'tier-C' : 'tier-S'}`} style={{ fontSize: '0.58rem' }}>
                        {owned ? 'ĐÃ MỞ KHÓA' : 'CHƯA MỞ KHÓA'}
                      </span>
                      <img src={heroSpritePath(r.id, 'south-east')} alt={r.nameVi} style={{ width: '3.7rem', height: '3.7rem' }} />
                      <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>
                        {r.nameVi} ({r.id})
                      </strong>
                      <div style={{ fontSize: '0.86rem', lineHeight: 1.22, color: '#4b2d18' }}>
                        {r.skillShort}
                      </div>
                      {owned ? (
                        <button className="px-btn px-btn--gold px-btn--sm" disabled style={{ width: '100%', padding: '0.38rem' }}>
                          ĐÃ SỞ HỮU
                        </button>
                      ) : (
                        <button
                          className="px-btn px-btn--sm"
                          style={{ width: '100%', padding: '0.38rem' }}
                          disabled={snapshot.gold < r.price}
                          onClick={() => runAction(() => onUnlockRole(r.id), `Chúc mừng! Đã mở khóa nhân vật ${r.nameVi} — vào Sổ [B] hoặc Cổng Hang để sử dụng!`)}
                        >
                          MUA {r.price}G
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeRolePage <= 1} onClick={() => { soundFx.keyClick(); setRolePage(p => Math.max(1, p - 1)); }}>◀ TRƯỚC</button>
                <span style={{ fontSize: '0.94rem', fontWeight: 700, textAlign: 'center', flex: 1 }}>
                  Đã mở khóa {unlockedRoles.length}/{totalRolesCount} chức vụ • Trang {safeRolePage}/{roleTotalPages}
                </span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeRolePage >= roleTotalPages} onClick={() => { soundFx.keyClick(); setRolePage(p => Math.min(roleTotalPages, p + 1)); }}>TIẾP ▶</button>
              </div>
            </>
          )}

          {/* TAB 4: BÁN 5 NÔNG SẢN THU HOẠCH (ĐỒNG ĐỀU Y HỆT TAB 1!) */}
          {tab === 'sell' && (
            <>
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.7rem' }}>
                {pagedCrops.map(c => {
                const inv = getInv(c.key);
                return (
                  <div
                    key={c.key}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.85rem 0.65rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                    }}
                  >
                    <span className="slot-mini-tag slot-mini-tag--crop" style={{ position: 'static', fontSize: '0.52rem', padding: '0.14rem 0.36rem' }}>
                      QUẢ / CỦ
                    </span>
                    <img src={c.icon} alt={c.nameEn} style={{ width: '3.6rem', height: '3.6rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem', lineHeight: 1.25 }}>
                      {c.nameVi} ({c.nameEn})
                    </strong>
                    <div style={{ fontSize: '0.96rem', color: '#4b2d18' }}>
                      Máu Hang: <strong>{c.hp} HP</strong>
                    </div>
                    <div style={{ fontSize: '0.94rem', color: 'var(--ink-soft)' }}>
                      Trong kho: <strong>{inv.produceQty}</strong>
                    </div>
                    <button
                      className="px-btn px-btn--gold px-btn--sm"
                      style={{ width: '100%', padding: '0.45rem 0.4rem' }}
                      disabled={inv.produceQty < 1}
                      onClick={() => runAction(() => onSellProduce(c.key, 1), `Đã bán 1 ${c.nameVi} (+${c.sellPrice}G)!`)}
                    >
                      BÁN +{c.sellPrice}G
                    </button>
                  </div>
                );
              })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeCropPage <= 1} onClick={() => { soundFx.keyClick(); setCropPage(p => p - 1); }}>◀ TRANG TRƯỚC</button>
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>TRANG {safeCropPage} / {cropTotalPages}</span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={safeCropPage >= cropTotalPages} onClick={() => { soundFx.keyClick(); setCropPage(p => p + 1); }}>TRANG SAU ▶</button>
              </div>
            </>
          )}
        </div>

        {/* THANH THÔNG BÁO CỐ ĐỊNH CHIỀU CAO DƯỚI CÙNG (KHÔNG LÀM NHẢY KHUNG KHI BẤM MUA/BÁN!) */}
        <div
          style={{
            minHeight: '2.15rem',
            padding: '0.32rem 0.7rem',
            background: msg ? '#e8f5e9' : '#f1dab1',
            border: `0.14rem solid ${msg ? '#2fa34b' : '#9c6e3f'}`,
            fontSize: '0.96rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {msg || 'Mẹo: Bịch Hạt Giống dùng để trồng ngoài vườn — Quả/Củ thu hoạch dùng làm máu vào Hang hoặc bán kiếm Vàng!'}
        </div>
      </div>
    </div>
  );
}

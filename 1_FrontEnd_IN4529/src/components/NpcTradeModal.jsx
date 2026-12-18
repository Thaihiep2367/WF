// ============================================================================
// NpcTradeModal.jsx — Cửa Sổ Giao Dịch (MUA HÀNG & THU MUA) Chuyên Biệt Theo NPC
// - Khung RPG cố định đồng đều, không scrollbar, phân trang mượt mà
// - Tab 1: MUA HÀNG chuyên biệt của NPC đó (áp dụng giảm giá theo Tim 1..5♥)
// - Tab 2: THU MUA (BÁN ĐỒ) tự quét Kho Tự Do (Túi + Rương) & Cổ vật dư (giữ >= 1)
//   ưu tiên 🔥 Đang Cần (+40%) -> ⭐ Chuyên Môn (+20%..+35%) -> 📦 Thanh Lý
// ============================================================================
import React, { useMemo, useState, useEffect } from 'react';
import {
  NPC_TRADE_PROFILES,
  computeNpcHearts,
  getHeartModifiers,
  getNpcDailyHotDemand,
  getNpcBuyCatalog,
  getNpcBuybackOffers,
} from '../data/npcTradeCatalog';
import { soundFx } from '../game/soundFx';

export default function NpcTradeModal({
  npc,
  snapshot,
  day = 1,
  initialTab = 'buy',
  configVersion = 0,
  onBuyFromNpc,
  onSellToNpc,
  onEquipPet,
  onClose,
}) {
  const def = npc?.def;
  const npcId = def?.id;
  const profile = NPC_TRADE_PROFILES[npcId];

  const [tab, setTab] = useState(initialTab); // 'buy' | 'sell'
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [buyPage, setBuyPage] = useState(1);
  const [sellPage, setSellPage] = useState(1);
  const [hoverInfo, setHoverInfo] = useState(profile?.quotes?.welcome || 'Chọn vật phẩm để giao dịch!');
  const [statusMsg, setStatusMsg] = useState('');

  // ESC để đóng cửa sổ giao dịch
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundFx.keyClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rel = snapshot?.npcRelations?.[npcId] || { talkCount: npc?.talkCount || 0, tradeCount: 0 };
  const hearts = computeNpcHearts(rel);
  const { buyDiscountPct, sellBonusPct } = getHeartModifiers(hearts);
  const hotDemand = useMemo(() => getNpcDailyHotDemand(npcId, day), [npcId, day, configVersion]);

  const allBuyOffers = useMemo(() => getNpcBuyCatalog(npcId, hearts), [npcId, hearts, configVersion]);
  const effectiveTab = allBuyOffers.length === 0 ? 'sell' : tab;
  const buyGroups = useMemo(() => {
    const set = new Set(allBuyOffers.map(o => o.group));
    return ['ALL', ...Array.from(set)];
  }, [allBuyOffers]);

  const filteredBuyOffers = useMemo(
    () => (groupFilter === 'ALL' ? allBuyOffers : allBuyOffers.filter(o => o.group === groupFilter)),
    [allBuyOffers, groupFilter]
  );

  const buybackOffers = useMemo(
    () => getNpcBuybackOffers(npcId, snapshot, hearts, day),
    [npcId, snapshot, hearts, day, configVersion]
  );

  if (!def || !profile || !snapshot) return null;

  const BUY_PER_PAGE = 8;
  const buyTotalPages = Math.max(1, Math.ceil(filteredBuyOffers.length / BUY_PER_PAGE));
  const safeBuyPage = Math.min(buyPage, buyTotalPages);
  const pagedBuyOffers = filteredBuyOffers.slice((safeBuyPage - 1) * BUY_PER_PAGE, safeBuyPage * BUY_PER_PAGE);

  const SELL_PER_PAGE = 6;
  const sellTotalPages = Math.max(1, Math.ceil(buybackOffers.length / SELL_PER_PAGE));
  const safeSellPage = Math.min(sellPage, sellTotalPages);
  const pagedSellOffers = buybackOffers.slice((safeSellPage - 1) * SELL_PER_PAGE, safeSellPage * SELL_PER_PAGE);

  const unlockedRoles = snapshot.unlockedRoles || ['Farmer'];
  const unlockedPets = snapshot.unlockedPets || ['cat_orange'];
  const usedSlots = snapshot.usedHotbarSlots || 2;

  const getOwnedBuyQty = (offer) => {
    if (offer.kind === 'seed') {
      return snapshot.cropInventories?.find(c => c.cropKey === offer.targetKey)?.seedQty || 0;
    }
    if (offer.kind === 'crop') {
      return snapshot.cropInventories?.find(c => c.cropKey === offer.targetKey)?.produceQty || 0;
    }
    if (offer.kind === 'item') {
      return snapshot.backpackItems?.find(b => b.itemCode === offer.targetKey)?.quantity || 0;
    }
    if (offer.kind === 'decor') {
      return snapshot.decorInventory?.[offer.targetKey] || 0;
    }
    return 0;
  };

  const handleBuy = async (offer, qty = 1) => {
    try {
      const res = await onBuyFromNpc(npcId, offer.uid, qty);
      soundFx.coinBuy();
      if (offer.kind === 'pet' && res?.alreadyOwned) {
        setStatusMsg(`🐾 Đã gọi ${offer.name} đi theo đồng hành!`);
      } else if (offer.kind === 'decor' && res?.toChest) {
        setStatusMsg(`📦 Túi 8 ô đầy — đã cất +${qty} ${offer.name} thẳng vào Rương Gỗ! (-${res.spentGold}G)`);
      } else {
        setStatusMsg(`✅ Đã mua ${qty > 1 ? `x${qty} ` : ''}${offer.name} (-${res.spentGold}G). ${profile.quotes.buyOk}`);
      }
    } catch (e) {
      soundFx.uiDenied();
      setStatusMsg(`⚠️ ${e.message || 'Mua hàng thất bại!'}`);
    }
  };

  const handleSell = async (offer, qty) => {
    try {
      const res = await onSellToNpc(npcId, offer.uid, qty, day);
      soundFx.coinBuy();
      setStatusMsg(`💰 Đã bán x${res.soldQty} ${offer.name} (+${res.earnedGold}G)! ${profile.quotes.sellOk}`);
    } catch (e) {
      soundFx.uiDenied();
      setStatusMsg(`⚠️ ${e.message || 'Thu mua thất bại!'}`);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel rpg-modal-shell npc-trade-shell"
        style={{ '--npc-accent': def.accentColor || '#f59e0b' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER: CHÂN DUNG NPC + TÊN TIỆM + TIM THÂN THIẾT + VÀNG & TÚI */}
        <div className="rpg-modal-banner npc-trade-banner">
          <div className="rpg-modal-banner-left" style={{ gap: '0.7rem' }}>
            <div className="npc-trade-portrait-box">
              <img src={def.portrait} alt={def.name} draggable={false} />
            </div>
            <div>
              <h2 className="rpg-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span>{def.badgeIcon}</span>
                <span>{profile.shopName}</span>
              </h2>
              <div className="rpg-modal-sub" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                <span><strong>{def.name}</strong></span>
                <span className="npc-trade-hearts" title="Nói chuyện & giao dịch để tăng Tim thân thiết!">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className={i < hearts ? 'is-filled' : 'is-empty'}>♥</span>
                  ))}
                </span>
                {buyDiscountPct > 0 ? (
                  <span className="npc-perk-pill">Ưu đãi {hearts}♥: Mua -{buyDiscountPct}% • Bán +{sellBonusPct}%</span>
                ) : (
                  <span className="npc-perk-pill is-muted">Tăng Tim ♥ để giảm giá mua & bán lời hơn!</span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            <span className="tier-badge tier-S" style={{ fontSize: '0.74rem', padding: '0.28rem 0.58rem', whiteSpace: 'nowrap' }}>
              VÀNG: {snapshot.gold}G
            </span>
            <span
              className={`tier-badge ${usedSlots >= 8 ? 'tier-SPlus' : 'tier-C'}`}
              style={{ fontSize: '0.7rem', padding: '0.28rem 0.54rem', whiteSpace: 'nowrap' }}
            >
              TÚI: {usedSlots}/8
            </span>
            <button className="px-btn px-btn--red px-btn--sm" style={{ padding: '0.32rem 0.6rem' }} onClick={() => { soundFx.keyClick(); onClose(); }}>
              ĐÓNG [ESC]
            </button>
          </div>
        </div>

        {/* THANH 2 TAB CHÍNH + BANNER NHU CẦU NÓNG HÔM NAY */}
        <div className="npc-trade-topbar">
          <div className="npc-trade-tabs">
            {allBuyOffers.length > 0 && (
              <button
                className={`px-btn ${effectiveTab === 'buy' ? 'px-btn--gold' : 'px-btn--wood'}`}
                style={{ padding: '0.42rem 0.8rem', fontSize: '0.68rem' }}
                onClick={() => { soundFx.pageFlip(); setTab('buy'); setStatusMsg(''); }}
              >
                🛍️ MUA HÀNG ({allBuyOffers.length})
              </button>
            )}
            <button
              className={`px-btn ${effectiveTab === 'sell' ? 'px-btn--gold' : 'px-btn--wood'}`}
              style={{ padding: '0.42rem 0.8rem', fontSize: '0.68rem' }}
              onClick={() => { soundFx.pageFlip(); setTab('sell'); setSellPage(1); setStatusMsg(''); }}
            >
              💰 THU MUA ({buybackOffers.length} món có sẵn)
            </button>
          </div>

          {hotDemand && (
            <div className="npc-hot-banner" title="Mỗi ngày NPC sẽ chọn 1 món cần gấp với giá thu mua +40%!">
              <img src={hotDemand.icon} alt={hotDemand.label} />
              <span>
                <strong>🔥 ĐANG CẦN HÔM NAY (Ngày {day}):</strong> {hotDemand.label} <strong>(+40%)</strong>
              </span>
            </div>
          )}
        </div>

        {/* THÂN TAB 1: MUA HÀNG CHUYÊN BIỆT CỦA NPC */}
        {effectiveTab === 'buy' && (
          <div className="npc-trade-body">
            {buyGroups.length > 2 && (
              <div className="npc-filter-row">
                {buyGroups.map(g => (
                  <button
                    key={g}
                    type="button"
                    className={`npc-filter-chip ${groupFilter === g ? 'is-active' : ''}`}
                    onClick={() => { soundFx.keyClick(); setGroupFilter(g); setBuyPage(1); }}
                  >
                    {g === 'ALL' ? `Tất cả (${allBuyOffers.length})` : g}
                  </button>
                ))}
              </div>
            )}

            <div className="npc-buy-grid">
              {pagedBuyOffers.map(offer => {
                const isRoleOwned = offer.kind === 'role' && unlockedRoles.includes(offer.targetKey);
                const isPetOwned = offer.kind === 'pet' && unlockedPets.includes(offer.targetKey);
                const isActivePet = offer.kind === 'pet' && snapshot.activePet === offer.targetKey;
                const ownedQty = getOwnedBuyQty(offer);
                const canAfford = snapshot.gold >= offer.price;
                const hasDiscount = offer.price < offer.basePrice;

                return (
                  <div
                    key={offer.uid}
                    className="npc-offer-card"
                    onMouseEnter={() => setHoverInfo(`${offer.name}: ${offer.subtitle}`)}
                  >
                    <div className="npc-offer-top">
                      <span className={`tier-badge ${offer.tier ? `tier-${offer.tier}` : 'tier-C'}`} style={{ fontSize: '0.52rem', padding: '0.1rem 0.34rem' }}>
                        {offer.tag}
                      </span>
                      {(offer.kind === 'seed' || offer.kind === 'crop' || offer.kind === 'item' || offer.kind === 'decor') && (
                        <span style={{ fontSize: '0.8rem', color: '#5c3818' }}>Có: <strong>{ownedQty}</strong></span>
                      )}
                      {isRoleOwned && <span className="npc-owned-pill">ĐÃ MỞ</span>}
                      {isPetOwned && <span className="npc-owned-pill">{isActivePet ? 'ĐANG ĐI' : 'ĐÃ NUÔI'}</span>}
                    </div>

                    <img src={offer.icon} alt={offer.name} className="npc-offer-icon" />

                    <strong className="npc-offer-name">{offer.name}</strong>

                    {isRoleOwned ? (
                      <button className="px-btn px-btn--wood px-btn--sm" style={{ width: '100%', padding: '0.3rem' }} disabled>
                        ✓ ĐÃ SỞ HỮU
                      </button>
                    ) : isPetOwned ? (
                      <button
                        className={`px-btn px-btn--sm ${isActivePet ? 'px-btn--wood' : 'px-btn--gold'}`}
                        style={{ width: '100%', padding: '0.3rem' }}
                        disabled={isActivePet}
                        onClick={async () => {
                          if (onEquipPet) {
                            await onEquipPet(offer.targetKey);
                            soundFx.uiConfirm();
                            setStatusMsg(`🐾 ${offer.name} đã ra đi đồng hành cùng bạn!`);
                          }
                        }}
                      >
                        {isActivePet ? '🐾 ĐANG ĐI THEO' : 'DẪN ĐI THEO'}
                      </button>
                    ) : (
                      <div style={{ width: '100%', display: 'flex', gap: '0.25rem' }}>
                        <button
                          className="px-btn px-btn--sm"
                          style={{ flex: 1, padding: '0.3rem 0.25rem' }}
                          disabled={!canAfford}
                          onClick={() => handleBuy(offer, 1)}
                        >
                          {hasDiscount ? (
                            <>MUA <s style={{ opacity: 0.65, fontSize: '0.78em' }}>{offer.basePrice}</s> {offer.price}G</>
                          ) : (
                            <>MUA {offer.price}G</>
                          )}
                        </button>
                        {(offer.kind === 'seed' || offer.kind === 'crop' || offer.kind === 'item') && snapshot.gold >= offer.price * 5 && (
                          <button
                            className="px-btn px-btn--gold px-btn--sm"
                            style={{ padding: '0.3rem 0.36rem', fontSize: '0.62rem' }}
                            title={`Mua nhanh 5 cái (${offer.price * 5}G)`}
                            onClick={() => handleBuy(offer, 5)}
                          >
                            ×5
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="npc-pager-row">
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safeBuyPage <= 1} onClick={() => { soundFx.keyClick(); setBuyPage(p => p - 1); }}>
                ◀ TRƯỚC
              </button>
              <span className="npc-hover-line">{hoverInfo}</span>
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safeBuyPage >= buyTotalPages} onClick={() => { soundFx.keyClick(); setBuyPage(p => p + 1); }}>
                TRANG {safeBuyPage}/{buyTotalPages} ▶
              </button>
            </div>
          </div>
        )}

        {/* THÂN TAB 2: THU MUA (BÁN ĐỒ CHO NPC) */}
        {effectiveTab === 'sell' && (
          <div className="npc-trade-body">
            {pagedSellOffers.length === 0 ? (
              <div className="npc-sell-empty">
                <div style={{ fontSize: '2rem' }}>🧺</div>
                <strong>Bạn hiện chưa có món nào mà {def.shortName} nhận thu mua trong Túi / Rương!</strong>
                <div style={{ fontSize: '0.92rem', color: '#5c3818', maxWidth: '34rem' }}>
                  Mẹo: Hãy thu hoạch nông sản, tháo nội thất dư, hoặc mang Cổ Vật trùng lặp (&gt; 1 bản) từ Hang Động / Đền Ma Thuật sang đây để bán giá ưu đãi!
                  {hotDemand && (
                    <> Hôm nay {def.shortName} đang cần gấp <strong>🔥 {hotDemand.label} (+40%)</strong>.</>
                  )}
                </div>
              </div>
            ) : (
              <div className="npc-sell-list">
                {pagedSellOffers.map(offer => (
                  <div
                    key={offer.uid}
                    className={`npc-sell-row is-${offer.badgeType}`}
                    onMouseEnter={() => setHoverInfo(`${offer.name} — ${offer.note} • Giá thu mua tại đây: ${offer.unitPrice}G/món`)}
                  >
                    <img src={offer.icon} alt={offer.name} className="npc-sell-icon" />
                    <div className="npc-sell-info">
                      <div className="npc-sell-title-line">
                        <strong>{offer.name}</strong>
                        <span className={`npc-sell-badge is-${offer.badgeType}`}>{offer.badgeLabel}</span>
                      </div>
                      <div className="npc-sell-sub">
                        Đang có: <strong>×{offer.qty}</strong> • {offer.note}
                      </div>
                    </div>
                    <div className="npc-sell-price">
                      <strong>+{offer.unitPrice}G</strong>
                      <span>/món</span>
                    </div>
                    <div className="npc-sell-actions">
                      <button
                        className="px-btn px-btn--sm"
                        style={{ padding: '0.3rem 0.5rem' }}
                        onClick={() => handleSell(offer, 1)}
                      >
                        Bán 1
                      </button>
                      {offer.qty >= 5 && (
                        <button
                          className="px-btn px-btn--gold px-btn--sm"
                          style={{ padding: '0.3rem 0.5rem' }}
                          onClick={() => handleSell(offer, 5)}
                        >
                          Bán 5
                        </button>
                      )}
                      {offer.qty > 1 && (
                        <button
                          className="px-btn px-btn--wood px-btn--sm"
                          style={{ padding: '0.3rem 0.52rem' }}
                          title={`Bán toàn bộ ×${offer.qty} (+${offer.unitPrice * offer.qty}G)`}
                          onClick={() => handleSell(offer, offer.qty)}
                        >
                          Hết (+{offer.unitPrice * offer.qty}G)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="npc-pager-row">
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safeSellPage <= 1} onClick={() => { soundFx.keyClick(); setSellPage(p => p - 1); }}>
                ◀ TRƯỚC
              </button>
              <span className="npc-hover-line">
                {pagedSellOffers.length > 0
                  ? 'Bán đồ được trừ trực tiếp từ Túi 8 Ô & Rương Gỗ • Cổ vật luôn giữ lại ít nhất 1 bản!'
                  : profile.tagline}
              </span>
              <button className="px-btn px-btn--wood px-btn--sm" disabled={safeSellPage >= sellTotalPages} onClick={() => { soundFx.keyClick(); setSellPage(p => p + 1); }}>
                TRANG {safeSellPage}/{sellTotalPages} ▶
              </button>
            </div>
          </div>
        )}

        {/* FOOTER THÔNG BÁO GIAO DỊCH / CÂU THOẠI PHẢN HỒI */}
        <div className="npc-trade-footer">
          <span>{statusMsg || `💬 ${def.shortName}: "${profile.quotes.welcome}"`}</span>
        </div>
      </div>
    </div>
  );
}

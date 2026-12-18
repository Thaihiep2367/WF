// ============================================================================
// ForestRelicCartModal.jsx — Xe Thu Mua Cổ Vật Gacha Trong Rừng
// Người chơi quay được Cổ Vật tại Đền Ma Thuật (Gacha) có thể mang ra đây bán
// lấy Vàng theo độ hiếm, hoặc giữ lại để sưu tầm đủ bộ & trưng bày trong nhà!
// ============================================================================
import React, { useState } from 'react';
import { COLLECTIBLES, COLLECTIBLE_RARITIES } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';
import PixelFxSprite from './PixelFxSprite';

export const RELIC_SELL_PRICES = {
  common: 60,
  rare: 140,
  epic: 320,
  legendary: 750,
};

export default function ForestRelicCartModal({ snapshot, onSellCollectible, onClose }) {
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(1);

  const ownedMap = snapshot.collectibles || {};
  const ownedList = COLLECTIBLES
    .filter(c => (ownedMap[c.id] || 0) > 0)
    .map(c => ({
      ...c,
      qty: ownedMap[c.id] || 0,
      rarityMeta: COLLECTIBLE_RARITIES[c.rarity] || COLLECTIBLE_RARITIES.common,
      sellPrice: RELIC_SELL_PRICES[c.rarity] || 60,
    }));

  const perPage = 8;
  const totalPages = Math.max(1, Math.ceil(ownedList.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = ownedList.slice((safePage - 1) * perPage, safePage * perPage);

  const handleSell = async (item) => {
    try {
      await onSellCollectible(item.id, 1, item.sellPrice);
      soundFx.coinBuy();
      setMsg(`✅ Đã bán 1 ${item.nameVi} (+${item.sellPrice}G)!`);
    } catch (e) {
      soundFx.uiDenied();
      setMsg(e?.message || 'Không thể bán cổ vật này!');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel rpg-modal-shell"
        style={{
          width: 'min(54rem, 94vw)',
          height: 'min(33rem, 90vh)',
          padding: '0.85rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.68rem',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* HEADER */}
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
              <h2 className="rpg-modal-title">XE THU MUA CỔ VẬT GACHA</h2>
              <div className="rpg-modal-sub">
                Chỉ thu mua Cổ Vật quay từ Đền Ma Thuật — Bán lấy Vàng hoặc giữ lại sưu tầm!
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
            <span className="tier-badge tier-S" style={{ fontSize: '0.74rem', padding: '0.28rem 0.6rem', whiteSpace: 'nowrap' }}>
              VÀNG: {Number(snapshot.gold || 0).toLocaleString('vi-VN')}G
            </span>
            <button className="px-btn px-btn--red px-btn--sm" style={{ padding: '0.32rem 0.65rem' }} onClick={onClose}>
              ĐÓNG [ESC]
            </button>
          </div>
        </div>

        {/* NỘI DUNG */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {ownedList.length === 0 ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                background: '#fff3d6',
                border: '0.16rem solid #4b2d18',
                padding: '1.5rem',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '2.4rem' }}>🔮</div>
              <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.8rem', color: '#4b2d18' }}>
                CHƯA CÓ CỔ VẬT GACHA NÀO TRONG KHO
              </strong>
              <p style={{ margin: 0, maxWidth: '34rem', fontSize: '1rem', color: '#5c3a21', lineHeight: 1.45 }}>
                Xe hàng trong rừng chỉ thu mua <strong>Cổ Vật</strong> quay được tại <strong>Đền Cổ Ma Thuật</strong> (phía Đông Bắc Nông Trại) hoặc nhặt trong Hang Động.
                Bạn có thể mang ra đây bán lại kiếm Vàng, hoặc giữ lại để sưu tầm & trưng bày trong Nhà Chính!
              </p>
              <div style={{ fontSize: '0.9rem', color: '#78350f' }}>
                Mẹo: Muốn mua Hạt Giống, Thuốc, Vật Phẩm, Hero hay Nội Thất? Hãy đi qua cầu sang <strong>Làng Cổ Bên Sông</strong> gặp các Thương Nhân nhé!
              </div>
            </div>
          ) : (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: '0.6rem' }}>
                {paged.map(item => (
                  <div
                    key={item.id}
                    style={{
                      background: '#fff3d6',
                      border: `0.16rem solid ${item.rarityMeta.border}`,
                      padding: '0.5rem 0.6rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'center',
                      gap: '0.2rem',
                    }}
                  >
                    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: item.rarityMeta.border }}>
                        ● {item.rarityMeta.label}
                      </span>
                      <span style={{ fontSize: '0.84rem', color: '#5c3818' }}>
                        Đang có: <strong>×{item.qty}</strong>
                      </span>
                    </div>
                    <img src={item.icon} alt={item.nameVi} style={{ width: '2.55rem', height: '2.55rem', imageRendering: 'pixelated', objectFit: 'contain' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', lineHeight: 1.2 }}>
                      {item.nameVi}
                    </strong>
                    <button
                      className="px-btn px-btn--gold px-btn--sm"
                      style={{ width: '100%', padding: '0.32rem' }}
                      onClick={() => handleSell(item)}
                    >
                      BÁN +{item.sellPrice}G
                    </button>
                  </div>
                ))}
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                  <button className="px-btn px-btn--wood px-btn--sm" disabled={safePage <= 1} onClick={() => { soundFx.keyClick(); setPage(p => p - 1); }}>
                    ◀ TRANG TRƯỚC
                  </button>
                  <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem' }}>
                    TRANG {safePage} / {totalPages}
                  </span>
                  <button className="px-btn px-btn--wood px-btn--sm" disabled={safePage >= totalPages} onClick={() => { soundFx.keyClick(); setPage(p => p + 1); }}>
                    TRANG SAU ▶
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* THANH THÔNG BÁO */}
        <div
          style={{
            minHeight: '2.1rem',
            padding: '0.3rem 0.7rem',
            background: msg ? '#e8f5e9' : '#f1dab1',
            border: `0.14rem solid ${msg ? '#2fa34b' : '#9c6e3f'}`,
            fontSize: '0.94rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {msg || 'Giá thu mua Cổ Vật: Thường 60G • Hiếm 140G • Sử Thi 320G • Huyền Thoại 750G (hoặc giữ lại để sưu tầm đủ bộ 5/5!).'}
        </div>
      </div>
    </div>
  );
}

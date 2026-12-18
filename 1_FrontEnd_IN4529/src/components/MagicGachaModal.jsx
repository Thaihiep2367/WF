// ============================================================================
// MagicGachaModal.jsx — Đền Quay Gacha Cổ Vật tại Đền Cổ Ma Thuật ([E])
// Quay x1 (60G) / Quay x5 (270G) ra 20 Cổ Vật (4 cấp hiếm: Thường -> Huyền Thoại)
// Có bảo hiểm Sử Thi/Huyền Thoại sau mỗi 5 lượt & hoàn Vàng khi quay trúng đồ trùng!
// ============================================================================
import React, { useEffect, useState } from 'react';
import { COLLECTIBLES, COLLECTIBLE_RARITIES, COLLECTIBLE_SETS, getCollectionBonuses } from '../data/gameCatalog';
import { LIVE_GAME_CONFIG } from '../data/liveConfig';
import { soundFx } from '../game/soundFx';
import PixelFxSprite from './PixelFxSprite';

export default function MagicGachaModal({ snapshot, onPullGacha, onOpenCollection, onClose }) {
  const [spinning, setSpinning] = useState(false);
  const [reelIdx, setReelIdx] = useState(0);
  const [lastPull, setLastPull] = useState(null); // { results, totalRefund }
  const [error, setError] = useState('');

  const colStats = getCollectionBonuses(snapshot?.collectibles);
  const pity = snapshot?.gachaPity || 0;
  const gold = snapshot?.gold || 0;
  const gCfg = LIVE_GAME_CONFIG.gacha;
  const costSingle = gCfg?.costSingle || 200;
  const costFive = gCfg?.costFive || 450;
  const pityMax = gCfg?.pityThreshold || 5;
  const totalW = Math.max(0.0001, ['common', 'rare', 'epic', 'legendary'].reduce((s, r) => s + (COLLECTIBLE_RARITIES[r]?.weight || 0), 0));
  const pctOf = (r) => {
    const val = ((COLLECTIBLE_RARITIES[r]?.weight || 0) / totalW) * 100;
    return Number(val.toFixed(3));
  };

  // Hiệu ứng cuộn vòng quay mượt trong lúc đang triệu hồi cổ vật
  useEffect(() => {
    if (!spinning) return undefined;
    const id = setInterval(() => {
      setReelIdx(prev => (prev + 1) % COLLECTIBLES.length);
    }, 65);
    return () => clearInterval(id);
  }, [spinning]);

  const handlePull = async (times) => {
    const cost = times === 5 ? costFive : costSingle;
    if (spinning) return;
    if (gold < cost) {
      soundFx.uiDenied();
      setError(`Bạn cần ${cost}G để quay x${times}! (Hiện có ${gold}G)`);
      return;
    }
    setError('');
    setSpinning(true);
    setLastPull(null);
    soundFx.gachaSpin();

    // Chờ hiệu ứng vòng quay ma thuật 680ms rồi chốt kết quả
    setTimeout(async () => {
      try {
        const res = await onPullGacha(times);
        setSpinning(false);
        setLastPull({ results: res.results, totalRefund: res.totalRefund });
        const hasHigh = res.results.some(r => r.item.rarity === 'epic' || r.item.rarity === 'legendary');
        soundFx.gachaReveal(hasHigh);
      } catch (err) {
        setSpinning(false);
        soundFx.uiDenied();
        setError(err.message || 'Quay Gacha thất bại!');
      }
    }, 680);
  };

  const previewItem = COLLECTIBLES[reelIdx] || COLLECTIBLES[0];

  return (
    <div className="modal-backdrop" onClick={() => !spinning && onClose()}>
      <div className="gacha-altar-shell" onClick={e => e.stopPropagation()}>
        {/* HEADER */}
        <div className="gacha-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
              jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
              width="2.6rem"
              height="2.6rem"
              fps={16}
              loop={true}
            />
            <div>
              <h2 className="gacha-title">✨ ĐÀI TRIỆU HỒI CỔ VẬT (GACHA)</h2>
              <div className="gacha-sub">
                20 Cổ Vật • 4 Bộ Sưu Tập Buff Vĩnh Viễn • Cổ vật chuyển thẳng về Túi Đồ (mang ra Xe Rừng để bán)!
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="gacha-gold-pill">💰 {gold.toLocaleString()}G</span>
            <button
              type="button"
              className="px-btn px-btn--gold px-btn--sm"
              onClick={() => { soundFx.keyClick(); onOpenCollection?.(); }}
            >
              🏆 SỔ ({colStats.ownedUnique}/{colStats.total})
            </button>
            <button
              type="button"
              className="px-btn px-btn--red px-btn--sm"
              disabled={spinning}
              onClick={() => { soundFx.keyClick(); onClose(); }}
            >
              ĐÓNG [ESC]
            </button>
          </div>
        </div>

        {/* THANH BẢO HIỂM PITY + TỶ LỆ RỚT */}
        <div className="gacha-info-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ color: '#fde047', fontWeight: 700 }}>
              🌟 Bảo hiểm Sử Thi / Huyền Thoại: {pity}/{pityMax} lượt
            </span>
            <div className="gacha-pity-track">
              <div className="gacha-pity-fill" style={{ width: `${Math.min(100, (pity / pityMax) * 100)}%` }} />
            </div>
          </div>
          <div className="gacha-rates">
            <span style={{ color: '#cbd5e1' }}>Thường {pctOf('common')}%</span> •
            <span style={{ color: '#38bdf8' }}> Hiếm {pctOf('rare')}%</span> •
            <span style={{ color: '#c084fc' }}> Sử Thi {pctOf('epic')}%</span> •
            <span style={{ color: '#fbbf24' }}> Huyền Thoại {pctOf('legendary')}%</span>
          </div>
        </div>

        {/* SÂN KHẤU QUAY & HIỂN THỊ KẾT QUẢ */}
        <div className="gacha-stage">
          {spinning ? (
            <div className="gacha-spin-box">
              <PixelFxSprite
                imgSrc="/assets/Effect/Combat/Spawn/spawn-portal.png"
                jsonSrc="/assets/Effect/Combat/Spawn/spawn-portal.json"
                width="7.2rem"
                height="5.4rem"
                fps={26}
                loop={true}
              />
              <img src={previewItem.icon} alt="Spinning" className="gacha-spin-icon" />
              <div className="gacha-spin-label">✨ ĐANG TRIỆU HỒI CỔ VẬT MA THUẬT... ✨</div>
            </div>
          ) : lastPull ? (
            <div className="gacha-results-wrap">
              <div className={`gacha-results-grid ${lastPull.results.length === 1 ? 'is-single' : ''}`}>
                {lastPull.results.map((r, idx) => {
                  const rar = COLLECTIBLE_RARITIES[r.item.rarity] || COLLECTIBLE_RARITIES.common;
                  const setDef = COLLECTIBLE_SETS.find(s => s.id === r.item.setId);
                  return (
                    <div
                      key={`${r.item.id}-${idx}`}
                      className={`gacha-card is-${r.item.rarity}`}
                      style={{ '--rar-color': rar.color, '--rar-glow': rar.glow }}
                    >
                      <div className="gacha-card-badges">
                        <span className="gacha-rar-tag" style={{ background: rar.color }}>
                          {rar.label}
                        </span>
                        <span className={`gacha-new-tag ${r.isNew ? 'is-new' : 'is-dup'}`}>
                          {r.isNew ? '✨ MỚI!' : (r.toChest ? '📦 RƯƠNG' : '🎒 TÚI ĐỒ')}
                        </span>
                      </div>
                      <img src={r.item.icon} alt={r.item.nameVi} className="gacha-card-img" />
                      <div className="gacha-card-name">{r.item.nameVi}</div>
                      <div className="gacha-card-vocab">
                        📖 <strong>{r.item.vocabWord}</strong> — {r.item.vocabMeaning}
                      </div>
                      <div className="gacha-card-set">{setDef?.nameVi}</div>
                    </div>
                  );
                })}
              </div>
              <div className="gacha-refund-note">
                🎒 Toàn bộ Cổ Vật đã được chuyển vào <strong>Túi Đồ</strong> (hoặc Rương Gỗ nếu túi đầy). Mang ra <strong>Xe Thu Mua trong rừng</strong> để bán lấy Vàng hoặc giữ lại sưu tầm!
              </div>
            </div>
          ) : (
            <div className="gacha-idle-showcase">
              <div className="gacha-idle-title">🔥 4 BẢO VẬT HUYỀN THOẠI ĐANG CHỜ TRIỆU HỒI 🔥</div>
              <div className="gacha-legend-row">
                {COLLECTIBLES.filter(c => c.rarity === 'legendary').map(c => {
                  const owned = (snapshot?.collectibles?.[c.id] || 0) > 0;
                  return (
                    <div key={c.id} className={`gacha-legend-pill ${owned ? 'is-owned' : ''}`}>
                      <img src={c.icon} alt={c.nameVi} className="gacha-legend-img" />
                      <div>
                        <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', color: '#fde047' }}>{c.nameVi}</div>
                        <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                          {owned ? '✅ Đã sở hữu' : `📖 ${c.vocabWord} (${c.vocabMeaning})`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: '0.88rem', color: '#d8b4fe', textAlign: 'center' }}>
                Hoàn thành đủ 5/5 món mỗi Bộ Sưu Tập để mở khóa <strong>Buff Vĩnh Viễn trong Hang Động</strong> & đặt trưng bày trong Nhà Chính!
              </div>
            </div>
          )}
        </div>

        {error && <div className="gacha-error">{error}</div>}

        {/* NÚT QUAY x1 & x5 */}
        <div className="gacha-actions">
          <button
            type="button"
            className="px-btn px-btn--blue gacha-pull-btn"
            disabled={spinning || gold < costSingle}
            onClick={() => handlePull(1)}
          >
            <span>🎲 QUAY x1 LẦN</span>
            <small>{costSingle} Vàng</small>
          </button>
          <button
            type="button"
            className="px-btn px-btn--gold gacha-pull-btn"
            disabled={spinning || gold < costFive}
            onClick={() => handlePull(5)}
          >
            <span>✨ QUAY x5 LẦN (CHẮC CHẮN ≥ HIẾM!)</span>
            <small>{costFive} Vàng{costSingle * 5 > costFive ? ` (Tiết kiệm ${costSingle * 5 - costFive}G)` : ''}</small>
          </button>
        </div>
      </div>
    </div>
  );
}

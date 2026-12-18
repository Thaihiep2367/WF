// ============================================================================
// LeaderboardModal.jsx — Bảng Xếp Hạng Top 10 Server (5 Hạng Mục • Chuyển Tab 0ms Mượt)
// - Prefetch song song cả 5 tab + cache trong bộ nhớ -> chuyển tab tức thì không nháy!
// - Bục vinh quang Top 1-2-3 ở trên; bảng bên dưới chỉ hiển thị từ #4 -> #10 (không lặp).
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { ROLES, heroSpritePath } from '../data/gameCatalog';
import { wordFarmApi } from '../services/wordFarmApi';
import { toUserFriendlyError } from '../services/errorMessages';
import { soundFx } from '../game/soundFx';

const LB_CATEGORIES = [
  { id: 'level',        icon: '🏆', label: 'Cấp Độ',       unit: (r) => `Lv.${r.level} (${r.exp} EXP)` },
  { id: 'vocab',        icon: '📖', label: 'Từ Vựng',      unit: (r) => `${r.masteredVocab} từ thuộc` },
  { id: 'stage',        icon: '⚔️', label: 'Hang Động',    unit: (r) => `Màn ${r.unlockedStage}/25` },
  { id: 'gold',         icon: '💰', label: 'Phú Hộ',       unit: (r) => `${Number(r.gold || 0).toLocaleString('vi-VN')}G` },
  { id: 'collectibles', icon: '🏺', label: 'Sưu Tập',      unit: (r) => `${r.collectiblesCount}/20 Cổ Vật` },
];

export default function LeaderboardModal({ myUsername, onClose }) {
  const [cat, setCat] = useState('level');
  const [cache, setCache] = useState({}); // { [catId]: { items, me, totalPlayers } }
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const mountedRef = useRef(true);

  const activeMeta = LB_CATEGORIES.find(c => c.id === cat) || LB_CATEGORIES[0];
  const data = cache[cat] || { items: [], me: null, totalPlayers: 0 };

  const fetchAllCategories = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    setError('');
    try {
      const results = await Promise.all(
        LB_CATEGORIES.map(c =>
          wordFarmApi.getLeaderboard(c.id, 10, false)
            .then(res => [c.id, res || { items: [], me: null, totalPlayers: 0 }])
            .catch(() => [c.id, null])
        )
      );
      if (!mountedRef.current) return;
      const next = {};
      let okCount = 0;
      for (const [id, res] of results) {
        if (res) {
          next[id] = res;
          okCount += 1;
        }
      }
      if (okCount === 0) {
        setError('Không thể tải Bảng Xếp Hạng từ Server lúc này!');
      } else {
        setCache(prev => ({ ...prev, ...next }));
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(toUserFriendlyError(err, 'Không thể tải Bảng Xếp Hạng từ Server lúc này!'));
      }
    } finally {
      if (mountedRef.current) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    fetchAllCategories(false);
    return () => { mountedRef.current = false; };
  }, []);

  const top3 = data.items.slice(0, 3);
  const restItems = data.items.slice(3); // Chỉ hiển thị từ #4 -> #10 (không lặp Top 1-2-3!)
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean); // Bạc (trái) - Vàng (giữa) - Đồng (phải)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel rpg-modal-shell leaderboard-modal" onClick={e => e.stopPropagation()}>
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <span style={{ fontSize: '1.65rem', lineHeight: 1 }}>🏆</span>
            <div>
              <h2 className="rpg-modal-title">BẢNG XẾP HẠNG TOP 10 SERVER</h2>
              <div className="rpg-modal-sub">
                Vinh danh Top 10 nông dân &amp; chiến binh xuất sắc nhất Word Farm!
              </div>
            </div>
          </div>
          <button
            type="button"
            className="px-btn px-btn--red px-btn--sm"
            onClick={() => { soundFx.uiCancel(); onClose(); }}
          >
            ✕ ĐÓNG
          </button>
        </div>

        {/* 5 Tab Hạng Mục (Chuyển mượt 0ms nhờ prefetch & cache!) */}
        <div className="system-news-filters">
          {LB_CATEGORIES.map(c => (
            <button
              key={c.id}
              type="button"
              className={`system-news-filter-btn ${cat === c.id ? 'active' : ''}`}
              onClick={() => {
                if (cat !== c.id) {
                  soundFx.keyClick();
                  setCat(c.id);
                }
              }}
            >
              <span>{c.icon}</span>
              <span>{c.label}</span>
            </button>
          ))}
          <button
            type="button"
            className="system-news-filter-btn"
            style={{ marginLeft: 'auto', opacity: refreshing ? 0.65 : 1 }}
            disabled={refreshing}
            onClick={() => { soundFx.keyClick(); fetchAllCategories(true); }}
          >
            {refreshing ? '⏳ Đang tải...' : '🔄 Làm mới'}
          </button>
        </div>

        <div className="system-news-list">
          {initialLoading && !cache[cat] ? (
            <div className="system-news-empty">⏳ Đang tải Bảng Xếp Hạng...</div>
          ) : error && !cache[cat] ? (
            <div className="system-news-empty" style={{ color: '#991b1b' }}>⚠️ {error}</div>
          ) : data.items.length === 0 ? (
            <div className="system-news-empty">📭 Chưa có dữ liệu xếp hạng. Hãy chơi ngay để lên Top #1!</div>
          ) : (
            <div key={cat} className={`lb-tab-pane ${refreshing ? 'is-refreshing' : ''}`}>
              {/* BỤC VINH QUANG TOP 1 - 2 - 3 */}
              {podiumOrder.length > 0 && (
                <div className="lb-podium">
                  {podiumOrder.map(item => {
                    const medal = item.rank === 1 ? '🥇' : (item.rank === 2 ? '🥈' : '🥉');
                    const roleKey = ROLES[item.role] ? item.role : 'Farmer';
                    const isMe = String(item.username || '').toLowerCase() === String(myUsername || '').toLowerCase();
                    return (
                      <div key={item.userId} className={`lb-podium-card rank-${item.rank} ${isMe ? 'is-me' : ''}`}>
                        <div className="lb-podium-medal">{medal} #{item.rank}</div>
                        <img
                          src={heroSpritePath(roleKey, 'south')}
                          alt={item.displayName}
                          className="lb-podium-sprite"
                        />
                        <div className="lb-podium-name">
                          {item.displayName} {isMe && <span className="lb-me-tag">BẠN</span>}
                        </div>
                        <div className="lb-podium-role">{ROLES[roleKey]?.nameVi || roleKey}</div>
                        <div className="lb-podium-score">{activeMeta.unit(item)}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DANH SÁCH TỪ #4 -> #10 (KHÔNG LẶP LẠI TOP 1-2-3!) */}
              {restItems.length > 0 && (
                <div className="lb-table">
                  {restItems.map(item => {
                    const isMe = String(item.username || '').toLowerCase() === String(myUsername || '').toLowerCase();
                    const roleKey = ROLES[item.role] ? item.role : 'Farmer';
                    return (
                      <div key={item.userId} className={`lb-row ${isMe ? 'is-me' : ''}`}>
                        <span className="lb-rank">#{item.rank}</span>
                        <img src={heroSpritePath(roleKey, 'south')} alt="" className="lb-row-avatar" />
                        <div className="lb-row-info">
                          <div className="lb-row-name">
                            {item.displayName} {isMe && <span className="lb-me-tag">BẠN</span>}
                          </div>
                          <div className="lb-row-sub">
                            @{item.username} • {ROLES[roleKey]?.nameVi || roleKey} • Lv.{item.level}
                          </div>
                        </div>
                        <div className="lb-row-score">{activeMeta.unit(item)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* THANH GHIM HẠNG CỦA CHÍNH BẠN (CHỈ HIỆN VỚI NGƯỜI CHƠI THƯỜNG) */}
        {data.me && data.me.rank > 0 && (
          <div className="lb-my-footer">
            <span>
              🎯 Hạng của bạn: <strong>#{data.me.rank} / {data.totalPlayers}</strong>
            </span>
            <strong>{activeMeta.icon} {activeMeta.unit(data.me)}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

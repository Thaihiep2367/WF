// ============================================================================
// SystemNewsModal.jsx — Bảng Thông Báo Hệ Thống (Cập nhật game, Giá bán, Sự kiện)
// Đồng bộ trực tiếp từ LIVE_GAME_CONFIG.system.announcements (Admin Dashboard)
// ============================================================================
import React, { useMemo, useState } from 'react';
import { ANNOUNCEMENT_CATEGORIES } from '../data/liveConfig';
import { soundFx } from '../game/soundFx';

function formatNewsDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function SystemNewsModal({ announcements = [], onClose }) {
  const [filterCat, setFilterCat] = useState('all');

  const sortedList = useMemo(() => {
    const arr = Array.isArray(announcements) ? [...announcements] : [];
    arr.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
    if (filterCat === 'all') return arr;
    return arr.filter(item => item.category === filterCat);
  }, [announcements, filterCat]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel rpg-modal-shell system-news-modal"
        onClick={e => e.stopPropagation()}
      >
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <span style={{ fontSize: '1.65rem', lineHeight: 1 }}>📰</span>
            <div>
              <h2 className="rpg-modal-title">BẢNG TIN &amp; CẬP NHẬT HỆ THỐNG</h2>
              <div className="rpg-modal-sub">
                Theo dõi bản cập nhật mới, điều chỉnh giá bán, sự kiện &amp; bảo trì server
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

        {/* Thanh lọc theo loại thông báo */}
        <div className="system-news-filters">
          <button
            type="button"
            className={`system-news-filter-btn ${filterCat === 'all' ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setFilterCat('all'); }}
          >
            📋 Tất cả ({announcements.length})
          </button>
          {Object.values(ANNOUNCEMENT_CATEGORIES).map(cat => {
            const count = announcements.filter(a => a.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                className={`system-news-filter-btn ${filterCat === cat.id ? 'active' : ''}`}
                style={{ '--cat-color': cat.color }}
                onClick={() => { soundFx.keyClick(); setFilterCat(cat.id); }}
              >
                <span>{cat.icon}</span>
                <span>{cat.label} ({count})</span>
              </button>
            );
          })}
        </div>

        {/* Danh sách bài thông báo */}
        <div className="system-news-list">
          {sortedList.length === 0 ? (
            <div className="system-news-empty">
              📭 Chưa có thông báo nào trong mục này.
            </div>
          ) : (
            sortedList.map(item => {
              const cat = ANNOUNCEMENT_CATEGORIES[item.category] || ANNOUNCEMENT_CATEGORIES.update;
              const lines = String(item.body || '').split('\n').map(s => s.trim()).filter(Boolean);
              return (
                <article
                  key={item.id}
                  className={`system-news-card ${item.pinned ? 'is-pinned' : ''}`}
                  style={{ '--cat-color': cat.color }}
                >
                  <div className="system-news-card-head">
                    <div className="system-news-tags">
                      {item.pinned && <span className="system-news-pin">📌 GHIM</span>}
                      <span className="system-news-cat" style={{ borderColor: cat.color, color: cat.color }}>
                        {cat.icon} {cat.label}
                      </span>
                      {item.version && (
                        <span className="system-news-ver">{item.version}</span>
                      )}
                    </div>
                    <div className="system-news-meta">
                      {formatNewsDate(item.createdAt)} • {item.author || 'Admin'}
                    </div>
                  </div>

                  <h3 className="system-news-title">{item.title}</h3>

                  {lines.length > 0 && (
                    <div className="system-news-body">
                      {lines.map((line, idx) => {
                        const isBullet = /^[-•*]\s+/.test(line);
                        return isBullet ? (
                          <div key={idx} className="system-news-bullet">
                            <span className="system-news-dot">▸</span>
                            <span>{line.replace(/^[-•*]\s+/, '')}</span>
                          </div>
                        ) : (
                          <p key={idx} className="system-news-para">{line}</p>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        <div className="system-news-foot">
          <span>💡 Tin mới sẽ tự động cập nhật trực tiếp từ máy chủ khi Admin đăng bài.</span>
          <button
            type="button"
            className="px-btn px-btn--gold px-btn--sm"
            onClick={() => { soundFx.uiConfirm(); onClose(); }}
          >
            ĐÃ HIỂU
          </button>
        </div>
      </div>
    </div>
  );
}

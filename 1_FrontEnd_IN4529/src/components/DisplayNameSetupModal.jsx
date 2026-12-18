// ============================================================================
// DisplayNameSetupModal.jsx — Cửa sổ Đặt / Đổi Tên Nhân Vật In-Game
// Tự động hiện lần đầu cho mọi tài khoản cũ (và sau khi reset server) hoặc mở từ MENU
// ============================================================================
import React, { useState } from 'react';
import { wordFarmApi } from '../services/wordFarmApi';
import { soundFx } from '../game/soundFx';

export default function DisplayNameSetupModal({
  username,
  currentDisplayName = '',
  mandatory = false,
  onSuccess,
  onClose,
}) {
  const [name, setName] = useState(
    currentDisplayName && currentDisplayName.toLowerCase() !== (username || '').toLowerCase()
      ? currentDisplayName
      : ''
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 2 || clean.length > 24) {
      soundFx.hurt();
      setError('Tên nhân vật in-game phải dài từ 2 đến 24 ký tự!');
      return;
    }
    setBusy(true);
    soundFx.keyClick();
    try {
      const updatedSnap = await wordFarmApi.setDisplayName(clean);
      soundFx.harvest();
      onSuccess?.(updatedSnap);
    } catch (err) {
      soundFx.hurt();
      setError(err?.message || 'Không thể lưu tên in-game, vui lòng thử lại!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 12000, background: 'rgba(8, 12, 24, 0.78)' }}
      onClick={() => { if (!mandatory && !busy) onClose?.(); }}
    >
      <div
        className="pixel-panel rpg-modal-shell"
        style={{ width: 'min(29rem, 94vw)', padding: '1rem 1.25rem 1.2rem', textAlign: 'center' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="rpg-modal-banner" style={{ justifyContent: 'center', marginBottom: '0.8rem', padding: '0.5rem 0.75rem' }}>
          <img
            src="/assets/Hero2D/Farmer 2/Farmer/rotations/south-east.png"
            alt="Hero"
            style={{ width: '2.5rem', height: '2.5rem', imageRendering: 'pixelated' }}
          />
          <div style={{ textAlign: 'left' }}>
            <h2 className="rpg-modal-title" style={{ fontSize: '0.94rem', margin: 0 }}>
              {mandatory ? '✨ ĐẶT TÊN NHÂN VẬT IN-GAME' : '✏️ ĐỔI TÊN NHÂN VẬT IN-GAME'}
            </h2>
            <div className="rpg-modal-sub">Tài khoản đăng nhập: @{username}</div>
          </div>
        </div>

        <p style={{ fontSize: '0.95rem', color: '#4a331d', lineHeight: 1.45, margin: '0 0 0.85rem', textAlign: 'left' }}>
          {mandatory
            ? 'Chào mừng bạn trở lại Nông Trại! Hãy chọn một Tên In-Game thật ưng ý để hiển thị trên đầu nhân vật, Bảng Xếp Hạng và khi chơi Co-op cùng bạn bè nhé.'
            : 'Tên In-Game sẽ hiển thị trên đầu nhân vật, Bảng Xếp Hạng và trong phòng Co-op. Tên đăng nhập (@username) của bạn vẫn giữ nguyên.'}
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', textAlign: 'left' }}>
          <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
            TÊN HIỂN THỊ TRONG GAME (2–24 ký tự)
            <input
              className="px-input"
              maxLength={24}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="VD: Hiệp Nông Dân, Mèo Cam Pro..."
              autoFocus
              disabled={busy}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#785a3a' }}>
            <span>Hỗ trợ tiếng Việt có dấu, chữ cái, số & khoảng trắng</span>
            <strong>{name.trim().length}/24</strong>
          </div>

          {error && (
            <div style={{ background: '#ffd6d6', border: '0.15rem solid #d64242', color: '#8f1b1b', padding: '0.45rem 0.65rem', fontSize: '0.92rem' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
            {!mandatory && (
              <button
                type="button"
                className="px-btn px-btn--wood"
                style={{ flex: 1, padding: '0.55rem' }}
                disabled={busy}
                onClick={() => onClose?.()}
              >
                HỦY
              </button>
            )}
            <button
              type="submit"
              className="px-btn px-btn--gold"
              style={{ flex: 2, padding: '0.55rem' }}
              disabled={busy}
            >
              {busy ? 'ĐANG LƯU...' : '✅ XÁC NHẬN TÊN IN-GAME'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

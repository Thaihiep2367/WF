import React, { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { soundFx } from '../game/soundFx';
import { CROPS, COMBAT_ITEMS } from '../data/gameCatalog';

export default function MailboxModal({ onClose, onClaimed }) {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/mailbox');
      setItems(res.data?.items || []);
    } catch (e) {
      setMsg(e.message || 'Không tải được hòm thư (yêu cầu đăng nhập tài khoản Online).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleClaim = async (mail) => {
    setBusyId(mail.id);
    setMsg('');
    try {
      const res = await apiClient.post(`/api/mailbox/${mail.id}/claim`);
      soundFx.coinBuy();
      setMsg(`🎁 Đã nhận quà từ thư "${mail.title}"!`);
      onClaimed?.(res.data);
      load();
    } catch (e) {
      soundFx.hurt();
      setMsg(e.message || 'Không thể nhận quà.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel rpg-modal-shell"
        style={{ width: 'min(38rem, 95vw)', maxHeight: '85vh', display: 'flex', flexDirection: 'column', padding: '0.9rem 1.1rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rpg-modal-banner" style={{ justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <div>
            <h3 className="rpg-modal-title" style={{ margin: 0, fontSize: '0.88rem' }}>📬 HÒM THƯ QUÀ TẶNG & HỆ THỐNG</h3>
            <div className="rpg-modal-sub">Nhận quà sự kiện, đền bù bảo trì và phần thưởng từ Quản trị viên</div>
          </div>
          <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={onClose}>✕ ĐÓNG</button>
        </div>

        {msg && (
          <div style={{ background: '#fef3c7', border: '2px solid #d97706', borderRadius: 6, padding: '0.4rem 0.65rem', marginBottom: '0.55rem', fontSize: '0.86rem', color: '#78350f', fontWeight: 700 }}>
            {msg}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '1.5rem', color: '#6b4423' }}>Đang tải hòm thư...</div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.8rem', color: '#6b4423', background: '#f7ebd2', borderRadius: 8, border: '2px dashed #b6894d' }}>
              📭 Hòm thư của bạn đang trống. Khi có quà sự kiện hoặc đền bù, thư sẽ hiện tại đây!
            </div>
          ) : (
            items.map((m) => {
              const itemDef = m.itemCode ? COMBAT_ITEMS.find((x) => x.code === m.itemCode) : null;
              const seedDef = m.seedKey ? CROPS.find((x) => x.key === m.seedKey) : null;
              return (
                <div
                  key={m.id}
                  style={{
                    background: m.isClaimed ? '#efe4cc' : '#fff8e7',
                    border: `2px solid ${m.isClaimed ? '#b69c74' : '#d97706'}`,
                    borderRadius: 8,
                    padding: '0.6rem 0.75rem',
                    opacity: m.isClaimed ? 0.78 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: '#2b180a', fontSize: '0.94rem' }}>{m.isClaimed ? '✅ ' : '🎁 '}{m.title}</strong>
                    <span style={{ fontSize: '0.74rem', color: '#785a3a' }}>{m.senderName}</span>
                  </div>
                  {m.body && <p style={{ margin: '0.3rem 0', fontSize: '0.84rem', color: '#4a331d' }}>{m.body}</p>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.45rem', flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: '0.8rem', fontWeight: 700, color: '#92400e' }}>
                      {m.goldReward > 0 && <span>🪙 +{m.goldReward.toLocaleString()}G</span>}
                      {m.expReward > 0 && <span>⭐ +{m.expReward} EXP</span>}
                      {m.itemCode && m.itemQty > 0 && <span>🧪 {itemDef?.nameVi || m.itemCode} ×{m.itemQty}</span>}
                      {m.seedKey && m.seedQty > 0 && <span>🌱 Hạt {seedDef?.nameVi || m.seedKey} ×{m.seedQty}</span>}
                    </div>
                    {m.isClaimed ? (
                      <span style={{ fontSize: '0.76rem', color: '#15803d', fontWeight: 700 }}>Đã nhận</span>
                    ) : (
                      <button
                        type="button"
                        className="px-btn px-btn--gold px-btn--sm"
                        disabled={busyId === m.id}
                        onClick={() => handleClaim(m)}
                      >
                        {busyId === m.id ? 'Đang nhận...' : '🎁 NHẬN QUÀ'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

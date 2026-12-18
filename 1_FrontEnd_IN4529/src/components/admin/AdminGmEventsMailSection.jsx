import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { CROPS, COMBAT_ITEMS } from '../../data/gameCatalog';
import { IconRefresh } from './AdminIcons';

export default function AdminGmEventsMailSection({ currentAdminRole, onToast }) {
  const isSuperOrHigher = currentAdminRole === 'SP.Admin' || currentAdminRole === 'SuperAdmin';

  // Form gửi thư quà tặng / đền bù
  const [mailMode, setMailMode] = useState('single');
  const [targetUsername, setTargetUsername] = useState('');
  const [mailTitle, setMailTitle] = useState('Quà đền bù từ Quản Trị Viên');
  const [mailBody, setMailBody] = useState('Cảm ơn bạn đã đồng hành cùng Word Farm!');
  const [goldReward, setGoldReward] = useState(500);
  const [expReward, setExpReward] = useState(50);
  const [itemCode, setItemCode] = useState('');
  const [itemQty, setItemQty] = useState(0);
  const [seedKey, setSeedKey] = useState('');
  const [seedQty, setSeedQty] = useState(0);
  const [confirmAll, setConfirmAll] = useState('');
  const [sendingMail, setSendingMail] = useState(false);

  // Sự kiện theo khung giờ
  const [events, setEvents] = useState([]);
  const [evTitle, setEvTitle] = useState('Cuối tuần Vàng x2');
  const [evType, setEvType] = useState('DOUBLE_GOLD');
  const [evMult, setEvMult] = useState(2);
  const [evHours, setEvHours] = useState(24);
  const [evDesc, setEvDesc] = useState('Nhân đôi lượng Vàng nhận được trong thời gian sự kiện!');

  // Bảo trì hẹn giờ
  const [maintReason, setMaintReason] = useState('Cập nhật tính năng mới & tối ưu máy chủ');
  const [schedMaint, setSchedMaint] = useState(null);

  const loadEvents = async () => {
    try {
      const [evRes, actRes] = await Promise.all([
        apiClient.get('/api/admin/gm/events'),
        apiClient.get('/api/events/active'),
      ]);
      setEvents(evRes.data?.items || []);
      setSchedMaint(actRes.data?.scheduledMaintenance || null);
    } catch (e) {
      onToast?.(e.message, true);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleSendMail = async (e) => {
    e.preventDefault();
    setSendingMail(true);
    try {
      const res = await apiClient.post('/api/admin/gm/mail/send', {
        targetMode: mailMode,
        targetUsername: mailMode === 'single' ? targetUsername.trim() : null,
        title: mailTitle.trim(),
        body: mailBody.trim(),
        goldReward: Number(goldReward) || 0,
        expReward: Number(expReward) || 0,
        itemCode: itemCode || null,
        itemQty: Number(itemQty) || 0,
        seedKey: seedKey || null,
        seedQty: Number(seedQty) || 0,
        confirmText: mailMode === 'all' ? confirmAll.trim() : null,
      });
      onToast?.(`✉️ Đã gửi thư quà tặng thành công tới ${res.data?.count || 1} người chơi!`);
      setConfirmAll('');
    } catch (err) {
      onToast?.(err.message, true);
    } finally {
      setSendingMail(false);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    try {
      const starts = new Date();
      const ends = new Date(starts.getTime() + Math.max(1, Number(evHours) || 24) * 3600 * 1000);
      await apiClient.post('/api/admin/gm/events', {
        title: evTitle.trim(),
        eventType: evType,
        multiplier: Number(evMult) || 2,
        description: evDesc.trim(),
        startsAtUtc: starts.toISOString(),
        endsAtUtc: ends.toISOString(),
      });
      onToast?.(`🎉 Đã tạo & phát thông báo sự kiện "${evTitle}"!`);
      loadEvents();
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  const handleToggleEvent = async (id) => {
    try {
      await apiClient.put(`/api/admin/gm/events/${id}/toggle`);
      loadEvents();
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  const handleDeleteEvent = async (id) => {
    if (!window.confirm('Xóa sự kiện này?')) return;
    try {
      await apiClient.delete(`/api/admin/gm/events/${id}`);
      loadEvents();
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  const handleScheduleMaint = async (mins) => {
    try {
      const res = await apiClient.post('/api/admin/gm/maintenance/schedule', {
        delayMinutes: mins,
        reason: maintReason.trim(),
      });
      setSchedMaint(res.data);
      onToast?.(`⏰ Đã hẹn bảo trì sau ${mins} phút và phát đồng hồ đếm ngược toàn Server!`);
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  const handleCancelMaint = async () => {
    try {
      await apiClient.delete('/api/admin/gm/maintenance/schedule');
      setSchedMaint(null);
      onToast?.('✅ Đã hủy lịch bảo trì hẹn giờ.');
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h2 className="adm-page-title">Hòm thư Quà tặng, Sự kiện & Bảo trì hẹn giờ</h2>
          <p className="adm-page-desc">
            Gửi quà đền bù vào Hòm thư người chơi, tạo sự kiện x2 Vàng/EXP theo khung giờ và lên lịch bảo trì có đếm ngược.
          </p>
        </div>
        <button className="adm-btn adm-btn--secondary" onClick={loadEvents}>
          <IconRefresh size={14} /> Làm mới
        </button>
      </div>

      {/* 1. GỬI THƯ QUÀ TẶNG / ĐỀN BÙ */}
      <form className="adm-card" onSubmit={handleSendMail}>
        <div className="adm-card-head">
          <h3 className="adm-card-title">✉️ Gửi Quà / Đền bù vào Hòm Thư Người Chơi</h3>
          {currentAdminRole === 'Editor' && (
            <span className="adm-badge adm-badge--info">Hạn mức Editor: tối đa 5.000G / 1.000 EXP, chỉ gửi từng người</span>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          <label className="adm-field">
            <span>Đối tượng nhận</span>
            <select className="adm-select" value={mailMode} onChange={(e) => setMailMode(e.target.value)}>
              <option value="single">1 Người chơi cụ thể</option>
              {isSuperOrHigher && <option value="all">🌐 Toàn bộ Server (chưa bị khóa)</option>}
            </select>
          </label>
          {mailMode === 'single' && (
            <label className="adm-field">
              <span>Username hoặc Tên ingame</span>
              <input className="adm-input" value={targetUsername} onChange={(e) => setTargetUsername(e.target.value)} placeholder="VD: thaihiep" required />
            </label>
          )}
          <label className="adm-field">
            <span>Tiêu đề thư</span>
            <input className="adm-input" value={mailTitle} onChange={(e) => setMailTitle(e.target.value)} required />
          </label>
          <label className="adm-field">
            <span>🪙 Vàng thưởng</span>
            <input type="number" min={0} max={500000} className="adm-input" value={goldReward} onChange={(e) => setGoldReward(e.target.value)} />
          </label>
          <label className="adm-field">
            <span>⭐ EXP thưởng</span>
            <input type="number" min={0} max={100000} className="adm-input" value={expReward} onChange={(e) => setExpReward(e.target.value)} />
          </label>
          <label className="adm-field">
            <span>🧪 Vật phẩm chiến đấu (tuỳ chọn)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <select className="adm-select" style={{ flex: 1 }} value={itemCode} onChange={(e) => setItemCode(e.target.value)}>
                <option value="">-- Không kèm --</option>
                {COMBAT_ITEMS.map((i) => <option key={i.code} value={i.code}>{i.nameVi || i.name}</option>)}
              </select>
              <input type="number" min={0} max={99} className="adm-input" style={{ width: 68 }} value={itemQty} onChange={(e) => setItemQty(e.target.value)} />
            </div>
          </label>
          <label className="adm-field">
            <span>🌱 Hạt giống (tuỳ chọn)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <select className="adm-select" style={{ flex: 1 }} value={seedKey} onChange={(e) => setSeedKey(e.target.value)}>
                <option value="">-- Không kèm --</option>
                {CROPS.map((c) => <option key={c.key} value={c.key}>{c.nameVi}</option>)}
              </select>
              <input type="number" min={0} max={99} className="adm-input" style={{ width: 68 }} value={seedQty} onChange={(e) => setSeedQty(e.target.value)} />
            </div>
          </label>
        </div>
        <label className="adm-field" style={{ marginTop: 10 }}>
          <span>Lời nhắn kèm theo</span>
          <textarea className="adm-input" rows={2} value={mailBody} onChange={(e) => setMailBody(e.target.value)} />
        </label>
        {mailMode === 'all' && (
          <label className="adm-field" style={{ marginTop: 10 }}>
            <span style={{ color: '#f87171', fontWeight: 700 }}>⚠️ Xác nhận gửi toàn Server — Gõ chính xác: SEND_ALL</span>
            <input className="adm-input" value={confirmAll} onChange={(e) => setConfirmAll(e.target.value)} placeholder="SEND_ALL" required />
          </label>
        )}
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={sendingMail}>
            {sendingMail ? 'Đang gửi...' : '✉️ Gửi thư quà tặng'}
          </button>
        </div>
      </form>

      {/* 2. BẢO TRÌ HẸN GIỜ (SP.Admin / SuperAdmin) */}
      {isSuperOrHigher && (
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">⏰ Bảo trì hẹn giờ (Đếm ngược toàn Server)</h3>
            {schedMaint && (
              <span className="adm-badge adm-badge--danger">
                Đang hẹn lúc: {new Date(schedMaint.scheduledAtUtc).toLocaleTimeString('vi-VN')}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="adm-input"
              style={{ flex: 1, minWidth: 220 }}
              value={maintReason}
              onChange={(e) => setMaintReason(e.target.value)}
              placeholder="Lý do bảo trì..."
            />
            <button type="button" className="adm-btn adm-btn--secondary" onClick={() => handleScheduleMaint(5)}>⏳ Hẹn 5 phút</button>
            <button type="button" className="adm-btn adm-btn--secondary" onClick={() => handleScheduleMaint(10)}>⏳ Hẹn 10 phút</button>
            <button type="button" className="adm-btn adm-btn--secondary" onClick={() => handleScheduleMaint(30)}>⏳ Hẹn 30 phút</button>
            {schedMaint && (
              <button type="button" className="adm-btn adm-btn--danger" onClick={handleCancelMaint}>✕ Hủy lịch</button>
            )}
          </div>
        </div>
      )}

      {/* 3. SỰ KIỆN THEO KHUNG GIỜ */}
      <form className="adm-card" onSubmit={handleCreateEvent}>
        <div className="adm-card-head">
          <h3 className="adm-card-title">🎉 Tạo Sự kiện Toàn Server theo khung giờ</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <label className="adm-field">
            <span>Tên sự kiện</span>
            <input className="adm-input" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} required />
          </label>
          <label className="adm-field">
            <span>Loại sự kiện</span>
            <select className="adm-select" value={evType} onChange={(e) => setEvType(e.target.value)}>
              <option value="DOUBLE_GOLD">🪙 Nhân Vàng</option>
              <option value="DOUBLE_EXP">⭐ Nhân EXP</option>
              <option value="SHOP_DISCOUNT">🛒 Giảm giá Shop</option>
              <option value="GACHA_BOOST">✨ Tăng tỷ lệ Gacha</option>
            </select>
          </label>
          <label className="adm-field">
            <span>Hệ số (VD: 2 = x2)</span>
            <input type="number" step="0.1" min="0.5" max="10" className="adm-input" value={evMult} onChange={(e) => setEvMult(e.target.value)} />
          </label>
          <label className="adm-field">
            <span>Thời lượng (giờ)</span>
            <input type="number" min="1" max="720" className="adm-input" value={evHours} onChange={(e) => setEvHours(e.target.value)} />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input className="adm-input" style={{ flex: 1 }} value={evDesc} onChange={(e) => setEvDesc(e.target.value)} placeholder="Mô tả sự kiện..." />
          <button type="submit" className="adm-btn adm-btn--primary">🎉 Mở sự kiện</button>
        </div>

        <div className="adm-table-wrap" style={{ marginTop: 14 }}>
          <table className="adm-table">
            <thead>
              <tr>
                <th>Sự kiện</th>
                <th>Loại / Hệ số</th>
                <th>Hết hạn</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td>
                    <div className="adm-cell-title">{ev.title}</div>
                    <div className="adm-cell-sub">{ev.description}</div>
                  </td>
                  <td><span className="adm-badge adm-badge--amber">{ev.eventType} ×{ev.multiplier}</span></td>
                  <td className="adm-cell-sub">{new Date(ev.endsAtUtc).toLocaleString('vi-VN')}</td>
                  <td>
                    <span className={`adm-badge ${ev.isActive ? 'adm-badge--online' : 'adm-badge--offline'}`}>
                      {ev.isActive ? 'Đang bật' : 'Đã tắt'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => handleToggleEvent(ev.id)} style={{ marginRight: 6 }}>
                      {ev.isActive ? 'Tắt' : 'Bật'}
                    </button>
                    <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => handleDeleteEvent(ev.id)}>Xóa</button>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr><td colSpan={5}><div className="adm-empty">Chưa có sự kiện nào được tạo.</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
}

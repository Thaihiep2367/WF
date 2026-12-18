import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { IconRefresh } from './AdminIcons';

const MAP_LABELS = {
  farm: '🌾 Nông Trại',
  house: '🏡 Nhà Chính',
  village: '🏘️ Làng Cổ',
  magic: '✨ Đền Gacha',
  ancient_cave: '🕳️ Hang Cổ',
};

export default function AdminGmLiveSection({ currentAdminRole, onToast }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ onlineCount: 0, signalrCount: 0, players: [], pvpRooms: [], scheduledMaintenance: null });
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastType, setBroadcastType] = useState('info');

  const canBroadcast = ['SP.Admin', 'SuperAdmin', 'Editor'].includes(currentAdminRole);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/gm/online');
      setData(res.data || { onlineCount: 0, signalrCount: 0, players: [], pvpRooms: [] });
    } catch (e) {
      onToast?.(e.message || 'Không tải được danh sách online.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const filtered = (data.players || []).filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.username || '').toLowerCase().includes(q) ||
      (p.displayName || '').toLowerCase().includes(q) ||
      (p.gameId || '').toLowerCase().includes(q)
    );
  });

  const handleWarn = async (p) => {
    const msg = window.prompt(`Nhập nội dung CẢNH CÁO gửi tới ${p.displayName} (@${p.username}):`, 'Vui lòng tuân thủ quy định cộng đồng!');
    if (!msg || !msg.trim()) return;
    setBusyId(p.userId);
    try {
      await apiClient.post(`/api/admin/gm/warn/${p.userId}`, { message: msg.trim() });
      onToast?.(`⚠️ Đã gửi cảnh cáo tới ${p.username}!`);
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleMute = async (p) => {
    if (p.isMuted) {
      setBusyId(p.userId);
      try {
        await apiClient.post(`/api/admin/gm/mute/${p.userId}`, { muted: false });
        onToast?.(`🔊 Đã gỡ Mute cho ${p.username}!`);
        load();
      } catch (e) {
        onToast?.(e.message, true);
      } finally {
        setBusyId('');
      }
      return;
    }
    const minsStr = window.prompt(`Mute chat cho ${p.username} trong bao nhiêu phút? (15 / 60 / 1440):`, '60');
    if (!minsStr) return;
    const mins = Math.max(1, parseInt(minsStr, 10) || 60);
    const reason = window.prompt('Lý do Mute:', 'Spam hoặc ngôn từ không phù hợp') || 'Vi phạm quy định chat';
    setBusyId(p.userId);
    try {
      await apiClient.post(`/api/admin/gm/mute/${p.userId}`, { muted: true, durationMinutes: mins, reason });
      onToast?.(`🔇 Đã Mute ${p.username} trong ${mins} phút!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleTeleport = async (p) => {
    setBusyId(p.userId);
    try {
      await apiClient.post(`/api/admin/gm/teleport/${p.userId}`, {
        scene: 'house',
        x: 3.5,
        y: 6.2,
        reason: 'Quản trị viên hỗ trợ dịch chuyển cứu kẹt về Nhà Chính',
      });
      onToast?.(`🧭 Đã dịch chuyển ${p.username} về Nhà Chính!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleKick = async (p) => {
    if (!window.confirm(`Kick phiên đăng nhập của ${p.username}?`)) return;
    setBusyId(p.userId);
    try {
      await apiClient.post(`/api/admin/players/${p.userId}/kick`);
      onToast?.(`🚪 Đã Kick ${p.username}!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleTimedBan = async (p) => {
    const minsStr = window.prompt(`Khóa (Ban) tài khoản ${p.username} bao nhiêu phút? (Nhập 0 để khóa vĩnh viễn):`, '60');
    if (minsStr === null) return;
    const mins = parseInt(minsStr, 10);
    const reason = window.prompt('Lý do khóa tài khoản:', 'Gian lận hoặc vi phạm nghiêm trọng');
    if (reason === null) return;
    setBusyId(p.userId);
    try {
      await apiClient.post(`/api/admin/players/${p.userId}/ban`, {
        isBanned: true,
        reason,
        durationMinutes: Number.isFinite(mins) && mins > 0 ? mins : null,
      });
      onToast?.(`🔒 Đã khóa ${p.username} (${mins > 0 ? `${mins} phút` : 'vĩnh viễn'})!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleClosePvp = async (roomId) => {
    if (!window.confirm(`Ép đóng phòng PvP [${roomId}]?`)) return;
    setBusyId(roomId);
    try {
      await apiClient.post(`/api/admin/gm/pvp-rooms/${encodeURIComponent(roomId)}/close`);
      onToast?.(`🛑 Đã đóng phòng PvP ${roomId}!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastMsg.trim()) return;
    try {
      await apiClient.post('/api/admin/gm/broadcast', { message: broadcastMsg.trim(), type: broadcastType });
      setBroadcastMsg('');
      onToast?.('📢 Đã phát thông báo tới toàn bộ người chơi đang online!');
    } catch (err) {
      onToast?.(err.message, true);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h2 className="adm-page-title">Giám sát Live & Quản trị Realtime</h2>
          <p className="adm-page-desc">
            Theo dõi người chơi đang online ({data.onlineCount} phiên • {data.signalrCount} SignalR), cảnh cáo, mute, cứu kẹt, ban có thời hạn và quản lý phòng PvP.
          </p>
        </div>
        <button className="adm-btn adm-btn--secondary" onClick={load} disabled={loading}>
          <IconRefresh size={14} /> Làm mới
        </button>
      </div>

      {canBroadcast && (
        <form className="adm-card" onSubmit={handleSendBroadcast}>
          <div className="adm-card-head">
            <h3 className="adm-card-title">📢 Phát thông báo toàn Server tức thời (Popup Realtime)</h3>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select className="adm-select" value={broadcastType} onChange={(e) => setBroadcastType(e.target.value)} style={{ width: 150 }}>
              <option value="info">ℹ️ Thông báo</option>
              <option value="event">🎉 Sự kiện</option>
              <option value="warning">⚠️ Cảnh báo</option>
            </select>
            <input
              className="adm-input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="Nhập nội dung thông báo gửi ngay tới màn hình tất cả người chơi..."
              value={broadcastMsg}
              onChange={(e) => setBroadcastMsg(e.target.value)}
            />
            <button type="submit" className="adm-btn adm-btn--primary" disabled={!broadcastMsg.trim()}>
              📢 Phát ngay
            </button>
          </div>
        </form>
      )}

      {/* DANH SÁCH NGƯỜI CHƠI ONLINE */}
      <div className="adm-card">
        <div className="adm-card-head">
          <h3 className="adm-card-title">🟢 Người chơi đang Online ({filtered.length})</h3>
          <input
            className="adm-input"
            style={{ width: 240 }}
            placeholder="Tìm tên, username hoặc #GameID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Người chơi</th>
                <th>Khu vực</th>
                <th>Chỉ số</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác GM</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.userId}>
                  <td>
                    <div className="adm-cell-title">
                      {p.displayName} <span style={{ color: '#94a3b8', fontWeight: 400 }}>@{p.username}</span>
                      {p.adminRole && p.adminRole !== 'None' && (
                        <span className="adm-badge adm-badge--amber" style={{ marginLeft: 6, fontSize: 10 }}>{p.adminRole}</span>
                      )}
                    </div>
                    <div className="adm-cell-sub">#{p.gameId} • {p.role} {p.ipAddress ? `• ${p.ipAddress}` : ''}</div>
                  </td>
                  <td>
                    <div>{MAP_LABELS[p.mapZone] || p.mapZone}</div>
                    <div className="adm-cell-sub">({Number(p.x || 0).toFixed(1)}, {Number(p.y || 0).toFixed(1)})</div>
                  </td>
                  <td>
                    <div>Lv.{p.level}</div>
                    <div className="adm-cell-sub">🪙 {Number(p.gold || 0).toLocaleString()}G</div>
                  </td>
                  <td>
                    <span className={`adm-badge ${p.signalrConnected ? 'adm-badge--online' : 'adm-badge--info'}`}>
                      {p.inBattle ? '⚔️ Đang chiến đấu' : (p.signalrConnected ? 'Realtime' : 'HTTP')}
                    </span>
                    {p.isMuted && <span className="adm-badge adm-badge--danger" style={{ marginLeft: 4 }}>🔇 Muted</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={busyId === p.userId} onClick={() => handleWarn(p)} title="Gửi cảnh cáo popup">⚠️</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={busyId === p.userId} onClick={() => handleMute(p)} title={p.isMuted ? 'Gỡ Mute' : 'Mute chat'}>{p.isMuted ? '🔊' : '🔇'}</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={busyId === p.userId} onClick={() => handleTeleport(p)} title="Cứu kẹt về Nhà Chính">🧭</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={busyId === p.userId} onClick={() => handleKick(p)} title="Kick phiên online">🚪</button>
                      <button className="adm-btn adm-btn--danger adm-btn--sm" disabled={busyId === p.userId} onClick={() => handleTimedBan(p)} title="Khóa tài khoản (có thời hạn / vĩnh viễn)">🔒</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={5}><div className="adm-empty">Hiện không có người chơi nào đang online khớp bộ lọc.</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DANH SÁCH PHÒNG PVP ĐANG MỞ */}
      <div className="adm-card">
        <div className="adm-card-head">
          <h3 className="adm-card-title">🥊 Phòng PvP Hang Cổ đang mở ({(data.pvpRooms || []).length})</h3>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Mã phòng / Tên</th>
                <th>Chế độ</th>
                <th>Người chơi</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Điều khiển</th>
              </tr>
            </thead>
            <tbody>
              {(data.pvpRooms || []).map((r) => (
                <tr key={r.roomId}>
                  <td>
                    <div className="adm-cell-title">{r.roomName || r.roomId}</div>
                    <div className="adm-cell-sub">ID: {r.roomId} • Chủ: {r.hostName}</div>
                  </td>
                  <td><span className="adm-badge adm-badge--amber">{r.mode}</span></td>
                  <td>{r.playerCount} / {r.maxPlayers}</td>
                  <td><span className={`adm-badge ${r.status === 'InMatch' ? 'adm-badge--online' : 'adm-badge--info'}`}>{r.status}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className="adm-btn adm-btn--danger adm-btn--sm"
                      disabled={busyId === r.roomId}
                      onClick={() => handleClosePvp(r.roomId)}
                    >
                      🛑 Đóng phòng
                    </button>
                  </td>
                </tr>
              ))}
              {(data.pvpRooms || []).length === 0 && (
                <tr><td colSpan={5}><div className="adm-empty">Chưa có phòng PvP nào đang hoạt động.</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

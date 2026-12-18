import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/wordFarmApi';

export default function AdminChatCheatsSection({ mode = 'chat', onToast }) {
  const [chatLogs, setChatLogs] = useState([]);
  const [chatChannel, setChatChannel] = useState('all');
  const [chatSearch, setChatSearch] = useState('');
  const [worldEnabled, setWorldEnabled] = useState(true);
  const [bannedWordsText, setBannedWordsText] = useState('');

  const [cheatLogs, setCheatLogs] = useState([]);
  const [flaggedUsers, setFlaggedUsers] = useState([]);
  const [cheatSearch, setCheatSearch] = useState('');
  const [builtinCheats, setBuiltinCheats] = useState([]);
  const [customCheats, setCustomCheats] = useState([]);
  const [disabledCodes, setDisabledCodes] = useState([]);
  const [newCode, setNewCode] = useState({ code: '', title: '', description: '', effectType: 'party_fx', scope: 'village', rewardGold: 0, dailyLimit: 1, cooldownSec: 60 });

  const loadChat = async () => {
    try {
      const [logsRes, cfgRes] = await Promise.all([
        apiClient.get('/api/admin/chat/logs', { params: { channel: chatChannel, search: chatSearch, limit: 100 } }),
        apiClient.get('/api/admin/chat/settings'),
      ]);
      setChatLogs(logsRes.data?.items || []);
      setWorldEnabled(cfgRes.data?.worldEnabled !== false);
      setBannedWordsText((cfgRes.data?.bannedWords || []).join(', '));
    } catch {
      onToast?.('Không tải được nhật ký Chat.');
    }
  };

  const loadCheats = async () => {
    try {
      const [logsRes, cfgRes] = await Promise.all([
        apiClient.get('/api/admin/cheats/logs', { params: { search: cheatSearch, limit: 100 } }),
        apiClient.get('/api/admin/cheats/config'),
      ]);
      setCheatLogs(logsRes.data?.items || []);
      setFlaggedUsers(logsRes.data?.flaggedUsers || []);
      setBuiltinCheats(cfgRes.data?.builtin || []);
      setCustomCheats(cfgRes.data?.customCodes || []);
      setDisabledCodes(cfgRes.data?.disabledCodes || []);
    } catch {
      onToast?.('Không tải được dữ liệu Cheat Codes.');
    }
  };

  useEffect(() => {
    if (mode === 'chat') loadChat();
    else loadCheats();
  }, [mode, chatChannel]);

  const handleSaveChatSettings = async () => {
    try {
      const words = bannedWordsText.split(',').map(w => w.trim()).filter(Boolean);
      await apiClient.put('/api/admin/chat/settings', { worldEnabled, bannedWords: words });
      onToast?.('Đã lưu cấu hình Chat & từ cấm!');
    } catch {
      onToast?.('Lỗi khi lưu cấu hình Chat.');
    }
  };

  const handleDeleteChat = async (id) => {
    try {
      await apiClient.delete(`/api/admin/chat/messages/${id}`);
      setChatLogs(prev => prev.map(m => m.id === id ? { ...m, isDeleted: true } : m));
      onToast?.('Đã xóa tin nhắn khỏi lịch sử Chat.');
    } catch {
      onToast?.('Không xóa được tin nhắn.');
    }
  };

  const handleToggleCheat = async (code) => {
    const nextDisabled = disabledCodes.includes(code)
      ? disabledCodes.filter(c => c !== code)
      : [...disabledCodes, code];
    try {
      await apiClient.put('/api/admin/cheats/config', { disabledCodes: nextDisabled, customCodes: customCheats });
      setDisabledCodes(nextDisabled);
      setBuiltinCheats(prev => prev.map(c => c.code === code ? { ...c, enabled: !nextDisabled.includes(code) } : c));
      onToast?.(`Đã ${nextDisabled.includes(code) ? 'TẮT' : 'BẬT'} mã ${code}.`);
    } catch {
      onToast?.('Không lưu được trạng thái mã cheat.');
    }
  };

  const handleAddCustomCheat = async (e) => {
    e.preventDefault();
    const clean = newCode.code.trim().toUpperCase();
    if (clean.length < 3) return onToast?.('Mã cheat cần ít nhất 3 ký tự.');
    const nextCustom = [...customCheats.filter(c => c.code !== clean), { ...newCode, code: clean, adminOnly: false, affectsLeaderboard: newCode.rewardGold > 0, enabled: true }];
    try {
      await apiClient.put('/api/admin/cheats/config', { disabledCodes, customCodes: nextCustom });
      setCustomCheats(nextCustom);
      setNewCode({ code: '', title: '', description: '', effectType: 'party_fx', scope: 'village', rewardGold: 0, dailyLimit: 1, cooldownSec: 60 });
      onToast?.(`Đã thêm mã sự kiện ${clean} (có hiệu lực ngay)!`);
    } catch {
      onToast?.('Lỗi khi thêm mã cheat mới.');
    }
  };

  const handleClearCheatFlag = async (userId, username) => {
    try {
      await apiClient.post(`/api/admin/cheats/clear-flag/${userId}`);
      setFlaggedUsers(prev => prev.filter(u => u.userId !== userId));
      onToast?.(`Đã gỡ cờ UsedCheat cho @${username}.`);
    } catch {
      onToast?.('Không gỡ được cờ UsedCheat.');
    }
  };

  if (mode === 'chat') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Cấu hình Kênh Chat & Bộ Lọc Từ Cấm</h3>
            <button className="adm-btn adm-btn--primary adm-btn--sm" onClick={handleSaveChatSettings}>Lưu cấu hình</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 0' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <input type="checkbox" checked={worldEnabled} onChange={e => setWorldEnabled(e.target.checked)} />
              Bật kênh Chat Thế Giới (toàn server)
            </label>
            <div>
              <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 4 }}>Từ cấm bổ sung (ngăn cách bằng dấu phẩy):</div>
              <input
                className="adm-input"
                value={bannedWordsText}
                onChange={e => setBannedWordsText(e.target.value)}
                placeholder="VD: spamword1, quangcao, ..."
                style={{ width: '100%' }}
              />
            </div>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 className="adm-card-title">Nhật Ký Chat ({chatLogs.length})</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="adm-input" value={chatChannel} onChange={e => setChatChannel(e.target.value)}>
                <option value="all">Tất cả kênh</option>
                <option value="world">Thế Giới</option>
                <option value="local">Map</option>
                <option value="party">Nhóm / Trận</option>
                <option value="whisper">Thì Thầm</option>
              </select>
              <input className="adm-input" value={chatSearch} onChange={e => setChatSearch(e.target.value)} placeholder="Tìm người gửi / nội dung..." />
              <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadChat}>Tìm / Tải lại</button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Kênh</th>
                  <th>Người gửi</th>
                  <th>Nội dung</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {chatLogs.map(m => (
                  <tr key={m.id} style={{ opacity: m.isDeleted ? 0.45 : 1 }}>
                    <td>{new Date(m.sentAtUtc).toLocaleString('vi-VN')}</td>
                    <td><strong>{m.channel.toUpperCase()}</strong></td>
                    <td>{m.senderDisplayName} (@{m.senderUsername}){m.targetUsername ? ` ➔ @${m.targetUsername}` : ''}</td>
                    <td>{m.emote ? `${m.emote} ` : ''}{m.text} {m.isDeleted ? '(Đã xóa)' : ''}</td>
                    <td>
                      {!m.isDeleted && (
                        <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => handleDeleteChat(m.id)}>Xóa</button>
                      )}
                    </td>
                  </tr>
                ))}
                {chatLogs.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', opacity: 0.6 }}>Chưa có tin nhắn nào.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="adm-card">
        <div className="adm-card-head">
          <h3 className="adm-card-title">Quản Lý Code Cheat</h3>
          <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadCheats}>Tải lại</button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="adm-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Mô tả</th>
                <th>Phạm vi</th>
                <th>Xếp hạng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {builtinCheats.map(c => (
                <tr key={c.code}>
                  <td><code>{c.code.length > 14 ? 'KONAMI_CODE' : c.code}</code></td>
                  <td>{c.title}</td>
                  <td>{c.scope}{c.adminOnly ? ' (Admin)' : ''}</td>
                  <td>{c.affectsLeaderboard ? '⚠️ Loại BXH' : '✅ An toàn'}</td>
                  <td>
                    <button
                      className={`adm-btn adm-btn--sm ${c.enabled ? 'adm-btn--primary' : 'adm-btn--secondary'}`}
                      onClick={() => handleToggleCheat(c.code)}
                    >
                      {c.enabled ? 'Đang BẬT' : 'Đang TẮT'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="adm-card">
        <h3 className="adm-card-title" style={{ marginBottom: 10 }}>Thêm Mã Cheat Sự Kiện Mới (Không cần deploy)</h3>
        <form onSubmit={handleAddCustomCheat} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
          <input className="adm-input" placeholder="Mã (VD: TET2026)" value={newCode.code} onChange={e => setNewCode(s => ({ ...s, code: e.target.value }))} />
          <input className="adm-input" placeholder="Tiêu đề" value={newCode.title} onChange={e => setNewCode(s => ({ ...s, title: e.target.value }))} />
          <select className="adm-input" value={newCode.effectType} onChange={e => setNewCode(s => ({ ...s, effectType: e.target.value }))}>
            <option value="party_fx">Pháo hoa Co-op</option>
            <option value="gold_rain">Mưa Xu Vàng</option>
            <option value="cat_rain">Mưa Mèo/Cún</option>
            <option value="gold_heal">Thưởng Vàng</option>
          </select>
          <input className="adm-input" type="number" min={0} max={5000} placeholder="Vàng thưởng" value={newCode.rewardGold} onChange={e => setNewCode(s => ({ ...s, rewardGold: Number(e.target.value) || 0 }))} />
          <button type="submit" className="adm-btn adm-btn--primary adm-btn--sm">Thêm Mã</button>
        </form>
      </div>

      {flaggedUsers.length > 0 && (
        <div className="adm-card">
          <h3 className="adm-card-title" style={{ marginBottom: 8 }}>Tài khoản đã gắn cờ UsedCheat ({flaggedUsers.length})</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {flaggedUsers.map(u => (
              <div key={u.userId} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.4)' }}>
                <span>@{u.username}</span>
                <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => handleClearCheatFlag(u.userId, u.username)}>Gỡ cờ</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="adm-card">
        <div className="adm-card-head">
          <h3 className="adm-card-title">Lịch sử dùng Cheat ({cheatLogs.length})</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="adm-input" value={cheatSearch} onChange={e => setCheatSearch(e.target.value)} placeholder="Tìm user / mã..." />
            <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadCheats}>Tìm</button>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="adm-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Tài khoản</th>
                <th>Mã</th>
                <th>Phạm vi</th>
                <th>Mô tả</th>
              </tr>
            </thead>
            <tbody>
              {cheatLogs.map(l => (
                <tr key={l.id}>
                  <td>{new Date(l.activatedAtUtc).toLocaleString('vi-VN')}</td>
                  <td>@{l.username}</td>
                  <td><code>{l.code.length > 14 ? 'KONAMI_CODE' : l.code}</code></td>
                  <td>{l.scope}</td>
                  <td>{l.summary}</td>
                </tr>
              ))}
              {cheatLogs.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', opacity: 0.6 }}>Chưa có lịch sử kích hoạt mã cheat.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

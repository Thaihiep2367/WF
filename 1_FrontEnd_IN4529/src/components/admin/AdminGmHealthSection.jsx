import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { IconRefresh } from './AdminIcons';

export default function AdminGmHealthSection({ onToast }) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [undoingId, setUndoingId] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/gm/health');
      setHealth(res.data || null);
    } catch (e) {
      onToast?.(e.message || 'Không tải được dữ liệu sức khỏe hệ thống.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUndo = async (u) => {
    if (!window.confirm(`Hoàn tác sửa đổi cho @${u.targetUsername} về Gold=${u.oldGold}, Lv.${u.oldLevel}, Màn ${u.oldUnlockedStage}?`)) return;
    setUndoingId(u.undoId);
    try {
      await apiClient.post(`/api/admin/gm/undo/${encodeURIComponent(u.undoId)}`);
      onToast?.(`↩️ Đã hoàn tác dữ liệu cho @${u.targetUsername}!`);
      load();
    } catch (e) {
      onToast?.(e.message, true);
    } finally {
      setUndoingId('');
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h2 className="adm-page-title">Sức khỏe Hệ thống, Cảnh báo & Hoàn tác (Undo)</h2>
          <p className="adm-page-desc">
            Giám sát tài nguyên Backend, phát hiện tài khoản tăng Vàng bất thường và hoàn tác thao tác sửa chỉ số trong vòng 10 phút.
          </p>
        </div>
        <button className="adm-btn adm-btn--secondary" onClick={load} disabled={loading}>
          <IconRefresh size={14} /> Làm mới
        </button>
      </div>

      {health && (
        <>
          <div className="adm-grid-3">
            <div className="adm-card">
              <div className="adm-cell-sub">⏱️ Uptime Server</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#38bdf8' }}>{health.uptimeMinutes} phút</div>
              <div className="adm-cell-sub">RAM: {health.memoryMb} MB</div>
            </div>
            <div className="adm-card">
              <div className="adm-cell-sub">🌐 Kết nối Realtime</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>{health.signalrOnline} SignalR</div>
              <div className="adm-cell-sub">{health.activePvpRooms} phòng PvP • {health.activeCoopBattles} trận Co-op</div>
            </div>
            <div className="adm-card">
              <div className="adm-cell-sub">🚨 Lỗi Server gần đây</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: health.recentErrorCount > 0 ? '#ef4444' : '#10b981' }}>
                {health.recentErrorCount} lỗi
              </div>
              <div className="adm-cell-sub">Trong 100 dòng log gần nhất</div>
            </div>
          </div>

          {/* CẢNH BÁO TĂNG VÀNG BẤT THƯỜNG */}
          <div className="adm-card">
            <div className="adm-card-head">
              <h3 className="adm-card-title">🚨 Cảnh báo Vàng bất thường (Chống hack / bug kinh tế)</h3>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Level</th>
                    <th>Vàng hiện tại</th>
                    <th>Cảnh báo</th>
                  </tr>
                </thead>
                <tbody>
                  {(health.anomalies || []).map((a) => (
                    <tr key={a.userId}>
                      <td>
                        <div className="adm-cell-title">{a.displayName} (@{a.username})</div>
                      </td>
                      <td>Lv.{a.level}</td>
                      <td style={{ color: '#f59e0b', fontWeight: 700 }}>{Number(a.gold || 0).toLocaleString()}G</td>
                      <td><span className="adm-badge adm-badge--danger">{a.reason}</span></td>
                    </tr>
                  ))}
                  {(health.anomalies || []).length === 0 && (
                    <tr><td colSpan={4}><div className="adm-empty">✅ Không phát hiện tài khoản nào có chỉ số vàng bất thường.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* HOÀN TÁC TRONG 10 PHÚT */}
          <div className="adm-card">
            <div className="adm-card-head">
              <h3 className="adm-card-title">↩️ Hoàn tác thao tác sửa chỉ số (Hiệu lực 10 phút)</h3>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Đối tượng</th>
                    <th>Thay đổi đã thực hiện</th>
                    <th>Giá trị cũ</th>
                    <th style={{ textAlign: 'right' }}>Hoàn tác</th>
                  </tr>
                </thead>
                <tbody>
                  {(health.activeUndos || []).map((u) => (
                    <tr key={u.undoId}>
                      <td>
                        <div className="adm-cell-title">@{u.targetUsername}</div>
                        <div className="adm-cell-sub">Bởi {u.adminUsername} • #{u.undoId}</div>
                      </td>
                      <td className="adm-cell-sub">{u.summary}</td>
                      <td className="adm-cell-sub">Gold: {u.oldGold} • Lv.{u.oldLevel} • Màn {u.oldUnlockedStage}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="adm-btn adm-btn--primary adm-btn--sm"
                          disabled={undoingId === u.undoId}
                          onClick={() => handleUndo(u)}
                        >
                          ↩️ Hoàn tác
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(health.activeUndos || []).length === 0 && (
                    <tr><td colSpan={4}><div className="adm-empty">Chưa có thao tác sửa chỉ số nào trong 10 phút gần đây.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

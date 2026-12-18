import React, { useMemo } from 'react';
import { ROLES, heroSpritePath } from '../../data/gameCatalog';
import {
  IconUsers,
  IconActivity,
  IconCoins,
  IconSwords,
  IconBan,
  IconUserPlus,
  IconAlert,
  IconZap,
  IconShield,
  IconRefresh,
} from './AdminIcons';
import {
  DthuPageHeader,
  DthuStatTile,
  DthuCard,
  DthuCardHeader,
  DthuCardTitle,
  DthuCardDescription,
  DthuBadge,
  DthuButton,
  DthuEmptyState,
} from './dthuUi';

export default function AdminOverviewSection({
  overview,
  players,
  adminLogs,
  serverLogs,
  cfg,
  onNavigate,
  onKickPlayer,
  onRefresh,
  canManagePlayers,
  isSuperAdmin,
}) {
  const totalHeroesCount = Object.keys(ROLES).length;
  const activeSessions = overview?.activeSessions || [];
  const totalGold = Number(overview?.totalGold || 0);
  const totalUsers = Number(overview?.totalUsers || players.length || 0);
  const avgGold = totalUsers > 0 ? Math.round(totalGold / totalUsers) : 0;

  // Biểu đồ phân bổ Vàng từ dữ liệu thực tế của API người chơi
  const topGoldPlayers = useMemo(() => {
    const sorted = [...(players || [])]
      .sort((a, b) => (Number(b.gold) || 0) - (Number(a.gold) || 0))
      .slice(0, 6);
    const maxGold = Math.max(1, ...sorted.map(p => Number(p.gold) || 0));
    return sorted.map(p => ({
      ...p,
      pct: Math.max(4, Math.round(((Number(p.gold) || 0) / maxGold) * 100)),
      sharePct: totalGold > 0 ? (((Number(p.gold) || 0) / totalGold) * 100).toFixed(1) : '0.0',
    }));
  }, [players, totalGold]);

  // Biểu đồ phiên Online theo nhóm thiết bị từ activeSessions thực tế
  const sessionBuckets = useMemo(() => {
    const counts = { Desktop: 0, Mobile: 0, Other: 0 };
    for (const s of activeSessions) {
      const label = (s.deviceLabel || '').toLowerCase();
      if (label.includes('android') || label.includes('iphone') || label.includes('mobile') || label.includes('ipad')) {
        counts.Mobile += 1;
      } else if (label.includes('windows') || label.includes('mac') || label.includes('linux') || label.includes('chrome') || label.includes('edge')) {
        counts.Desktop += 1;
      } else {
        counts.Other += 1;
      }
    }
    const maxVal = Math.max(1, counts.Desktop, counts.Mobile, counts.Other);
    return [
      { key: 'Desktop', label: 'Máy tính (Desktop/Laptop)', count: counts.Desktop, pct: Math.round((counts.Desktop / maxVal) * 100) },
      { key: 'Mobile', label: 'Điện thoại / Tablet', count: counts.Mobile, pct: Math.round((counts.Mobile / maxVal) * 100) },
      { key: 'Other', label: 'Thiết bị / Trình duyệt khác', count: counts.Other, pct: Math.round((counts.Other / maxVal) * 100) },
    ];
  }, [activeSessions]);

  // Người chơi mới / gần đây nhất (từ danh sách API thực tế)
  const recentPlayers = useMemo(() => {
    return [...(players || [])].slice(0, 6);
  }, [players]);

  const recentAdminLogs = useMemo(() => (adminLogs || []).slice(0, 6), [adminLogs]);
  const errorServerLogsCount = useMemo(
    () => (serverLogs || []).filter(l => l.level === 'ERROR').length,
    [serverLogs]
  );

  // Cảnh báo hệ thống thực tế
  const systemAlerts = useMemo(() => {
    const list = [];
    if (cfg?.system?.maintenanceMode) {
      list.push({
        id: 'maint',
        level: 'danger',
        title: 'Chế độ Bảo Trì đang BẬT',
        desc: 'Người chơi thường hiện bị chặn đăng nhập vào hệ thống.',
        actionLabel: 'Cài đặt',
        target: 'settings',
      });
    }
    if ((overview?.openReports || 0) > 0) {
      list.push({
        id: 'reports',
        level: 'warn',
        title: `${overview.openReports} báo cáo người chơi chờ xử lý`,
        desc: 'Kiểm tra và phản hồi lỗi / tố cáo từ người chơi.',
        actionLabel: 'Xem báo cáo',
        target: 'reports',
      });
    }
    if (errorServerLogsCount > 0) {
      list.push({
        id: 'srv_err',
        level: 'danger',
        title: `${errorServerLogsCount} lỗi (ERROR) trong Log Server gần đây`,
        desc: 'Mở Nhật ký hoạt động để kiểm tra chi tiết lỗi backend.',
        actionLabel: 'Xem Log',
        target: 'logs',
      });
    }
    if (cfg?.system?.broadcastActive && cfg?.system?.broadcastText) {
      list.push({
        id: 'broadcast',
        level: 'warn',
        title: 'Banner thông báo toàn Server đang hiển thị',
        desc: cfg.system.broadcastText,
        actionLabel: 'Chỉnh sửa',
        target: 'settings',
      });
    }
    if (list.length === 0) {
      list.push({
        id: 'healthy',
        level: 'ok',
        title: 'Hệ thống đang hoạt động ổn định',
        desc: `Không có báo cáo tồn đọng hay lỗi nghiêm trọng. Tổng ${overview?.totalBattles ?? 0} trận hang động đã ghi nhận.`,
        actionLabel: null,
        target: null,
      });
    }
    return list;
  }, [cfg, overview, errorServerLogsCount]);

  return (
    <div className="adm-page">
      <DthuPageHeader
        title="Tổng quan hệ thống"
        description="Theo dõi trạng thái máy chủ, người chơi trực tuyến, dòng vàng và cảnh báo vận hành theo thời gian thực."
        actions={(
          <DthuButton variant="outline" onClick={onRefresh}>
            <IconRefresh size={15} /> Làm mới dữ liệu
          </DthuButton>
        )}
      />

      {/* 6 THẺ KPI CHÍNH (DThU StatTile) */}
      <div className="adm-kpi-grid">
        <DthuStatTile
          label="Tổng người chơi"
          value={totalUsers.toLocaleString('vi-VN')}
          sub="Tổng tài khoản trong PostgreSQL"
          icon={<IconUsers size={17} />}
          tone="blue"
        />
        <DthuStatTile
          label="Người chơi Online"
          value={overview?.onlineCount ?? 0}
          sub="Heartbeat trong 2 phút gần nhất"
          icon={<IconActivity size={17} />}
          tone="green"
        />
        <DthuStatTile
          label="Tổng lượng vàng"
          value={`${totalGold.toLocaleString('vi-VN')}G`}
          sub={`Trung bình ${avgGold.toLocaleString('vi-VN')}G / người`}
          icon={<IconCoins size={17} />}
          tone="amber"
        />
        <DthuStatTile
          label="Tổng nhân vật"
          value={totalHeroesCount}
          sub={`${overview?.totalBattles ?? 0} trận hang động đã đấu`}
          icon={<IconSwords size={17} />}
          tone="purple"
        />
        <DthuStatTile
          label="Tài khoản bị khóa"
          value={overview?.bannedUsers ?? 0}
          sub="Đang áp dụng lệnh Ban"
          icon={<IconBan size={17} />}
          tone="red"
        />
        <DthuStatTile
          label="Người chơi mới hôm nay"
          value={`+${overview?.newUsersToday ?? 0}`}
          sub={`Đăng ký mới: ${cfg?.system?.allowRegistration !== false ? 'Đang mở' : 'Đang tạm khóa'}`}
          icon={<IconUserPlus size={17} />}
          tone="green"
        />
      </div>

      {/* HÀNG 2: BIỂU ĐỒ ONLINE & BIỂU ĐỒ PHÂN BỔ VÀNG */}
      <div className="adm-grid-2">
        <DthuCard>
          <DthuCardHeader>
            <div>
              <DthuCardTitle>Người chơi Online & Phiên hoạt động</DthuCardTitle>
              <DthuCardDescription>Phân loại thiết bị đang giữ Single Session trên server</DthuCardDescription>
            </div>
            <DthuBadge variant="online" dot>{activeSessions.length} Online</DthuBadge>
          </DthuCardHeader>

          <div className="adm-bar-list">
            {sessionBuckets.map(b => (
              <div className="adm-bar-row" key={b.key}>
                <div className="adm-bar-meta">
                  <span>{b.label}</span>
                  <strong>{b.count} phiên</strong>
                </div>
                <div className="adm-bar-track">
                  <div className="adm-bar-fill is-green" style={{ width: `${b.count > 0 ? Math.max(8, b.pct) : 0}%` }} />
                </div>
              </div>
            ))}
          </div>

          {activeSessions.length === 0 ? (
            <DthuEmptyState compact message="Chưa có phiên nào gửi heartbeat trong 2 phút gần nhất." />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>IP</th>
                    <th>Heartbeat</th>
                    {canManagePlayers && <th style={{ textAlign: 'right' }}>Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {activeSessions.slice(0, 5).map(s => (
                    <tr key={s.userId}>
                      <td><strong>{s.username}</strong></td>
                      <td><code style={{ color: '#94a3b8' }}>{s.ipAddress || 'N/A'}</code></td>
                      <td>{new Date(s.lastHeartbeatUtc).toLocaleTimeString('vi-VN')}</td>
                      {canManagePlayers && (
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="adm-btn adm-btn--danger adm-btn--sm"
                            onClick={() => onKickPlayer(s.userId, s.username)}
                            title="Ngắt phiên đăng nhập ngay lập tức"
                          >
                            <IconZap size={13} /> Kick
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DthuCard>

        <div className="adm-card">
          <div className="adm-card-head">
            <div>
              <h3 className="adm-card-title">Phân bổ lượng Vàng lưu hành</h3>
              <div className="adm-card-sub">Top tài khoản nắm giữ nhiều vàng nhất (dữ liệu thực tế)</div>
            </div>
            <span className="adm-badge adm-badge--amber">{totalGold.toLocaleString('vi-VN')}G</span>
          </div>

          {topGoldPlayers.length === 0 ? (
            <div className="adm-empty">Chưa có dữ liệu tài khoản để thống kê vàng.</div>
          ) : (
            <div className="adm-bar-list">
              {topGoldPlayers.map(p => (
                <div className="adm-bar-row" key={p.userId}>
                  <div className="adm-bar-meta">
                    <span>
                      <strong>{p.username}</strong>{' '}
                      <span className="adm-cell-sub">({ROLES[p.role]?.nameVi || p.role} • Lv.{p.level})</span>
                    </span>
                    <span className="adm-gold">
                      {Number(p.gold || 0).toLocaleString('vi-VN')}G{' '}
                      <span className="adm-cell-sub">({p.sharePct}%)</span>
                    </span>
                  </div>
                  <div className="adm-bar-track">
                    <div className="adm-bar-fill" style={{ width: `${p.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* HÀNG 3: NGƯỜI CHƠI MỚI | HOẠT ĐỘNG ADMIN GẦN ĐÂY | CẢNH BÁO HỆ THỐNG */}
      <div className="adm-grid-3">
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Người chơi gần đây</h3>
            {canManagePlayers && (
              <button className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate('players')}>
                Xem tất cả
              </button>
            )}
          </div>
          {recentPlayers.length === 0 ? (
            <div className="adm-empty">Chưa có tài khoản nào.</div>
          ) : (
            <div className="adm-alert-list">
              {recentPlayers.map(pl => (
                <div className="adm-alert-row" key={pl.userId}>
                  <div className="adm-item-cell">
                    <img src={heroSpritePath(pl.role || 'Farmer', 'south')} alt={pl.role} />
                    <div>
                      <div className="adm-cell-title">{pl.username}</div>
                      <div className="adm-cell-sub">Lv.{pl.level} • Màn {pl.unlockedStage}/25</div>
                    </div>
                  </div>
                  <span className={`adm-badge ${pl.isBanned ? 'adm-badge--banned' : (pl.isOnline ? 'adm-badge--online' : 'adm-badge--offline')}`}>
                    <span className="adm-dot" />
                    {pl.isBanned ? 'Bị khóa' : (pl.isOnline ? 'Online' : 'Offline')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Hoạt động Admin gần đây</h3>
            {canManagePlayers && (
              <button className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate('logs')}>
                Nhật ký
              </button>
            )}
          </div>
          {recentAdminLogs.length === 0 ? (
            <div className="adm-empty">Chưa có thao tác quản trị nào được ghi nhận.</div>
          ) : (
            <div className="adm-alert-list">
              {recentAdminLogs.map(l => (
                <div className="adm-alert-row" key={l.id} style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 12.5 }}>{l.adminUsername}</strong>
                      <span className="adm-badge adm-badge--amber" style={{ fontSize: 10.5, padding: '1px 7px' }}>{l.action}</span>
                    </div>
                    <div className="adm-cell-sub" style={{ marginTop: 3, wordBreak: 'break-word' }}>
                      {l.summary}
                    </div>
                  </div>
                  <span className="adm-cell-sub" style={{ whiteSpace: 'nowrap', fontSize: 11 }}>
                    {new Date(l.createdAtUtc).toLocaleTimeString('vi-VN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">
              <IconAlert size={16} /> Cảnh báo hệ thống
            </h3>
            {isSuperAdmin && (
              <button className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate('settings')}>
                <IconShield size={14} /> Hệ thống
              </button>
            )}
          </div>
          <div className="adm-alert-list">
            {systemAlerts.map(al => (
              <div className={`adm-alert-row is-${al.level}`} key={al.id}>
                <div style={{ minWidth: 0 }}>
                  <div className="adm-cell-title" style={{ fontSize: 13 }}>{al.title}</div>
                  <div className="adm-cell-sub" style={{ marginTop: 2 }}>{al.desc}</div>
                </div>
                {al.target && (
                  <button
                    className="adm-btn adm-btn--secondary adm-btn--sm"
                    onClick={() => onNavigate(al.target)}
                  >
                    {al.actionLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

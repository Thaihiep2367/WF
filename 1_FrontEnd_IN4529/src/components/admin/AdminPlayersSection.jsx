import React, { useEffect, useMemo, useState } from 'react';
import { ROLES, heroSpritePath } from '../../data/gameCatalog';
import {
  IconUsers,
  IconActivity,
  IconShield,
  IconBan,
  IconPlus,
  IconDownload,
  IconMore,
  IconZap,
} from './AdminIcons';

export default function AdminPlayersSection({
  overview,
  players,
  playersPage,
  playersMeta,
  playerQuery,
  playerFilter,
  setPlayersPage,
  setPlayerQuery,
  setPlayerFilter,
  isSuperAdmin,
  saving,
  onOpenCreateAdmin,
  onViewPlayer,
  onEditPlayer,
  onDeductGold,
  onRevokeRoles,
  onResetPlayerData,
  onToggleAdmin,
  onBanPlayer,
  onUnbanPlayer,
  onKickPlayer,
  onDeletePlayer,
}) {
  const [levelFilter, setLevelFilter] = useState('all'); // 'all' | '1-4' | '5-9' | '10+'
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'SuperAdmin' | 'Moderator' | 'Editor' | 'User'
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'username' | 'level' | 'stage' | 'gold'
  const [sortDir, setSortDir] = useState('desc'); // 'asc' | 'desc'
  const [openMenuId, setOpenMenuId] = useState(null);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir(field === 'username' ? 'asc' : 'desc');
    }
  };

  const displayedPlayers = useMemo(() => {
    let list = [...(players || [])];

    if (playerFilter === 'offline') {
      list = list.filter(p => !p.isOnline && !p.isBanned);
    }
    if (levelFilter === '1-4') list = list.filter(p => (Number(p.level) || 1) <= 4);
    else if (levelFilter === '5-9') list = list.filter(p => (Number(p.level) || 1) >= 5 && (Number(p.level) || 1) <= 9);
    else if (levelFilter === '10+') list = list.filter(p => (Number(p.level) || 1) >= 10);

    if (roleFilter === 'User') list = list.filter(p => !p.isAdmin);
    else if (roleFilter !== 'all') {
      list = list.filter(p => p.isAdmin && (p.adminRole || 'SuperAdmin') === roleFilter);
    }

    if (sortBy !== 'default') {
      const mul = sortDir === 'asc' ? 1 : -1;
      list.sort((a, b) => {
        if (sortBy === 'username') return (a.username || '').localeCompare(b.username || '') * mul;
        if (sortBy === 'level') return ((Number(a.level) || 0) - (Number(b.level) || 0)) * mul;
        if (sortBy === 'stage') return ((Number(a.unlockedStage) || 0) - (Number(b.unlockedStage) || 0)) * mul;
        if (sortBy === 'gold') return ((Number(a.gold) || 0) - (Number(b.gold) || 0)) * mul;
        return 0;
      });
    }
    return list;
  }, [players, playerFilter, levelFilter, roleFilter, sortBy, sortDir]);

  const adminCountOnPage = useMemo(() => (players || []).filter(p => p.isAdmin).length, [players]);

  const handleExportCsv = () => {
    const headers = ['UserId', 'Username', 'DisplayName', 'Email', 'Status', 'RBACRole', 'Hero', 'Level', 'UnlockedStage', 'Gold', 'UnlockedHeroesCount'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = displayedPlayers.map(p => [
      p.userId,
      p.username,
      p.displayName,
      p.email || '',
      p.isBanned ? 'Banned' : (p.isOnline ? 'Online' : 'Offline'),
      p.isAdmin ? (p.adminRole || 'SuperAdmin') : 'User',
      ROLES[p.role]?.nameVi || p.role,
      p.level,
      p.unlockedStage,
      p.gold,
      (p.unlockedRoles || []).length,
    ].map(esc).join(','));
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordfarm-players-page-${playersPage}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sortArrow = (field) => (sortBy === field ? (sortDir === 'asc' ? '↑' : '↓') : '↕');

  return (
    <div className="adm-page">
      {/* PHẦN ĐẦU */}
      <div className="adm-page-head">
        <div>
          <h2 className="adm-page-title">Quản lý người chơi</h2>
          <p className="adm-page-desc">
            Tra cứu hồ sơ, kiểm soát phiên đăng nhập, phân quyền RBAC và xử lý vi phạm theo thời gian thực.
          </p>
        </div>
        <div className="adm-toolbar-group">
          <button className="adm-btn adm-btn--secondary" onClick={handleExportCsv} title="Xuất danh sách hiện tại ra file CSV mở bằng Excel">
            <IconDownload size={15} /> Xuất CSV
          </button>
          {isSuperAdmin && (
            <button className="adm-btn adm-btn--primary" onClick={onOpenCreateAdmin}>
              <IconPlus size={15} /> Tạo tài khoản Admin mới
            </button>
          )}
        </div>
      </div>

      {/* 4 THẺ THỐNG KÊ NGƯỜI CHƠI */}
      <div className="adm-kpi-grid adm-kpi-grid--4">
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng tài khoản</span>
            <span className="adm-kpi-icon is-blue"><IconUsers size={16} /></span>
          </div>
          <div className="adm-kpi-value">{overview?.totalUsers ?? playersMeta.totalItems}</div>
          <div className="adm-kpi-sub">Mới hôm nay: +{overview?.newUsersToday ?? 0}</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đang trực tuyến</span>
            <span className="adm-kpi-icon is-green"><IconActivity size={16} /></span>
          </div>
          <div className="adm-kpi-value">{overview?.onlineCount ?? 0}</div>
          <div className="adm-kpi-sub">Phiên Single Session hoạt động</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Quản trị viên (trang này)</span>
            <span className="adm-kpi-icon is-amber"><IconShield size={16} /></span>
          </div>
          <div className="adm-kpi-value">{adminCountOnPage}</div>
          <div className="adm-kpi-sub">SuperAdmin / Moderator / Editor</div>
        </div>
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tài khoản bị khóa</span>
            <span className="adm-kpi-icon is-red"><IconBan size={16} /></span>
          </div>
          <div className="adm-kpi-value">{overview?.bannedUsers ?? 0}</div>
          <div className="adm-kpi-sub">Bị chặn đăng nhập từ Backend</div>
        </div>
      </div>

      {/* THANH CÔNG CỤ & BẢNG DỮ LIỆU */}
      <div className="adm-card">
        <div className="adm-toolbar">
          <div className="adm-toolbar-group" style={{ flex: 1 }}>
            <input
              type="text"
              className="adm-input adm-input--search"
              placeholder="Tìm Username, Email, tên hiển thị, Hero..."
              value={playerQuery}
              onChange={e => { setPlayerQuery(e.target.value); setPlayersPage(1); }}
            />
            <select
              className="adm-select"
              value={playerFilter}
              onChange={e => { setPlayerFilter(e.target.value); setPlayersPage(1); }}
              title="Lọc theo trạng thái Online / Offline / Bị khóa"
            >
              <option value="all">Trạng thái: Tất cả</option>
              <option value="online">Đang Online</option>
              <option value="offline">Đang Offline</option>
              <option value="banned">Tài khoản bị khóa (Ban)</option>
              <option value="admin">Chỉ tài khoản Admin</option>
            </select>
            <select
              className="adm-select"
              value={levelFilter}
              onChange={e => setLevelFilter(e.target.value)}
              title="Lọc theo cấp độ nhân vật"
            >
              <option value="all">Level: Tất cả</option>
              <option value="1-4">Level 1 – 4</option>
              <option value="5-9">Level 5 – 9</option>
              <option value="10+">Level 10+</option>
            </select>
            <select
              className="adm-select"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              title="Lọc theo quyền RBAC"
            >
              <option value="all">Quyền: Tất cả</option>
              <option value="SuperAdmin">SuperAdmin</option>
              <option value="Moderator">Moderator</option>
              <option value="Editor">Editor</option>
              <option value="User">Người chơi thường</option>
            </select>
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>
                  <button className="adm-th-sort" onClick={() => toggleSort('username')}>
                    Người chơi <span>{sortArrow('username')}</span>
                  </button>
                </th>
                <th>Trạng thái</th>
                <th>Nhân vật hiện tại</th>
                <th>
                  <button className="adm-th-sort" onClick={() => toggleSort('level')}>
                    Level <span>{sortArrow('level')}</span>
                  </button>
                </th>
                <th>
                  <button className="adm-th-sort" onClick={() => toggleSort('stage')}>
                    Màn chơi <span>{sortArrow('stage')}</span>
                  </button>
                </th>
                <th>
                  <button className="adm-th-sort" onClick={() => toggleSort('gold')}>
                    Vàng <span>{sortArrow('gold')}</span>
                  </button>
                </th>
                <th>Hero đã mở</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedPlayers.map(pl => {
                const isRootSuper = (pl.username || '').toLowerCase() === 'thaihiep';
                const roleLabel = pl.adminRole === 'Moderator'
                  ? 'Moderator'
                  : (pl.adminRole === 'Editor' ? 'Editor' : 'SuperAdmin');
                const menuOpen = openMenuId === pl.userId;

                return (
                  <tr key={pl.userId} className={pl.isBanned ? 'is-banned' : ''}>
                    <td>
                      <div className="adm-item-cell">
                        <span className="adm-avatar">
                          {(pl.username || '?').slice(0, 2).toUpperCase()}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className="adm-cell-title">{pl.username}</span>
                            {pl.isAdmin && (
                              <span className="adm-badge adm-badge--amber" style={{ padding: '1px 7px', fontSize: 10.5 }}>
                                {roleLabel}
                              </span>
                            )}
                          </div>
                          <div className="adm-cell-sub">
                            {pl.displayName}{pl.email ? ` • ${pl.email}` : ''}
                          </div>
                          {pl.isBanned && pl.banReason && (
                            <div style={{ fontSize: 11.5, color: '#fca5a5', marginTop: 2 }}>
                              Lý do khóa: {pl.banReason}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td>
                      {pl.isBanned ? (
                        <span className="adm-badge adm-badge--banned" title={pl.banReason || 'Tài khoản bị khóa'}>
                          <span className="adm-dot" /> Bị khóa
                        </span>
                      ) : pl.isOnline ? (
                        <span className="adm-badge adm-badge--online">
                          <span className="adm-dot" /> Online
                        </span>
                      ) : (
                        <span className="adm-badge adm-badge--offline">
                          <span className="adm-dot" /> Offline
                        </span>
                      )}
                    </td>

                    <td>
                      <div className="adm-item-cell">
                        <img src={heroSpritePath(pl.role || 'Farmer', 'south')} alt={pl.role} />
                        <span>{ROLES[pl.role]?.nameVi || pl.role}</span>
                      </div>
                    </td>

                    <td className="adm-num-cell">Lv.{pl.level}</td>
                    <td className="adm-num-cell">{pl.unlockedStage} / 25</td>
                    <td className="adm-gold">{Number(pl.gold || 0).toLocaleString('vi-VN')}G</td>
                    <td className="adm-num-cell">{(pl.unlockedRoles || []).length} / {Object.keys(ROLES).length}</td>

                    <td style={{ textAlign: 'right' }}>
                      <div className="adm-row-actions" onClick={e => e.stopPropagation()}>
                        {pl.isOnline && (
                          <button
                            className="adm-btn adm-btn--danger adm-btn--sm"
                            onClick={() => onKickPlayer(pl.userId, pl.username)}
                            title="Ngắt phiên đăng nhập đang online"
                          >
                            <IconZap size={13} /> Kick
                          </button>
                        )}
                        <button
                          className="adm-btn adm-btn--secondary adm-btn--sm"
                          style={{ padding: '0 8px' }}
                          onClick={() => setOpenMenuId(menuOpen ? null : pl.userId)}
                          title="Mở menu thao tác"
                        >
                          <IconMore size={15} />
                        </button>

                        {menuOpen && (
                          <div className="adm-menu-popover">
                            <button
                              className="adm-menu-item"
                              onClick={() => { setOpenMenuId(null); onViewPlayer(pl); }}
                            >
                              👁️ Xem chi tiết
                            </button>

                            {isSuperAdmin && (
                              <>
                                <button
                                  className="adm-menu-item"
                                  onClick={() => { setOpenMenuId(null); onEditPlayer({ ...pl, unlockAllRoles: false }); }}
                                >
                                  ✏️ Chỉnh sửa & Dữ liệu game
                                </button>
                                <button
                                  className="adm-menu-item"
                                  onClick={() => { setOpenMenuId(null); onDeductGold?.(pl); }}
                                >
                                  💰 Thu hồi tiền (Vàng)
                                </button>
                                <button
                                  className="adm-menu-item"
                                  onClick={() => { setOpenMenuId(null); onRevokeRoles?.(pl); }}
                                >
                                  🦸 Thu hồi nhân vật (Role)
                                </button>
                                <button
                                  className="adm-menu-item is-danger"
                                  onClick={() => { setOpenMenuId(null); onResetPlayerData?.(pl); }}
                                >
                                  ♻️ Reset data nhân vật
                                </button>
                                {!isRootSuper && (
                                  <button
                                    className="adm-menu-item"
                                    disabled={saving}
                                    onClick={() => { setOpenMenuId(null); onToggleAdmin(pl); }}
                                  >
                                    {pl.isAdmin ? '🔓 Thu hồi quyền Admin' : '🛡️ Cấp quyền Admin'}
                                  </button>
                                )}
                              </>
                            )}

                            {!isRootSuper && (
                              <>
                                <div className="adm-menu-sep" />
                                {pl.isBanned ? (
                                  <button
                                    className="adm-menu-item"
                                    onClick={() => { setOpenMenuId(null); onUnbanPlayer(pl); }}
                                  >
                                    🔓 Mở khóa tài khoản
                                  </button>
                                ) : (
                                  <button
                                    className="adm-menu-item is-danger"
                                    onClick={() => { setOpenMenuId(null); onBanPlayer({ userId: pl.userId, username: pl.username, reason: '' }); }}
                                  >
                                    🚫 Khóa tài khoản (Ban)
                                  </button>
                                )}
                              </>
                            )}

                            {isSuperAdmin && !isRootSuper && (
                              <button
                                className="adm-menu-item is-danger"
                                onClick={() => { setOpenMenuId(null); onDeletePlayer(pl.userId, pl.username); }}
                              >
                                🗑️ Xóa tài khoản
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {displayedPlayers.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="adm-empty">
                      <strong>Không tìm thấy người chơi phù hợp</strong>
                      <span>Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc phía trên.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-pagination">
          <span>
            Hiển thị <strong>{displayedPlayers.length}</strong> / Tổng <strong>{playersMeta.totalItems}</strong> tài khoản (Phân trang Backend)
          </span>
          <div className="adm-toolbar-group">
            <button
              className="adm-btn adm-btn--secondary adm-btn--sm"
              disabled={playersPage <= 1}
              onClick={() => setPlayersPage(p => Math.max(1, p - 1))}
            >
              ◀ Trang trước
            </button>
            <span>Trang <strong>{playersPage}</strong> / {playersMeta.totalPages}</span>
            <button
              className="adm-btn adm-btn--secondary adm-btn--sm"
              disabled={playersPage >= playersMeta.totalPages}
              onClick={() => setPlayersPage(p => Math.min(playersMeta.totalPages, p + 1))}
            >
              Trang sau ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

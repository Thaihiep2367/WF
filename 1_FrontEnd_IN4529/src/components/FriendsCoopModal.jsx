// ============================================================================
// FriendsCoopModal.jsx — Trung Tâm Kết Bạn & Co-op Thế Giới (Chuẩn Genshin Impact)
// - Chỉ bạn bè đã kết bạn mới được bấm "Xin vào thế giới" của nhau!
// - Quản lý lời mời kết bạn, tìm bạn theo username, cài đặt mở cửa thế giới & đuổi khách.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { ROLES } from '../data/gameCatalog';
import { friendsApi, coopClient } from '../services/coopClient';
import { toUserFriendlyError } from '../services/errorMessages';
import { soundFx } from '../game/soundFx';

export default function FriendsCoopModal({
  myUserId,
  coopConnected,
  worldHostUserId,
  worldHostName,
  worldMembers = [],
  allowJoin = true,
  onToggleAllowJoin,
  onLeaveWorld,
  onKickGuest,
  onClose,
  onToast,
}) {
  const [subTab, setSubTab] = useState('friends'); // 'friends' | 'requests' | 'search'
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);

  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState('');

  const isGuest = Boolean(worldHostUserId && myUserId && String(worldHostUserId).toLowerCase() !== String(myUserId).toLowerCase());
  const myGameId = myUserId ? String(myUserId).replace(/-/g, '').slice(0, 8).toUpperCase() : '--------';

  const handleCopyMyId = () => {
    try {
      navigator.clipboard?.writeText(myGameId);
      soundFx.uiConfirm();
      onToast?.(`📋 Đã copy ID Game của bạn: #${myGameId}`);
    } catch {
      onToast?.(`🆔 ID Game của bạn là: #${myGameId}`);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await friendsApi.getFriends();
      setFriends(res.friends || []);
      setIncoming(res.incomingRequests || []);
      setOutgoing(res.outgoingRequests || []);
    } catch (err) {
      onToast?.(toUserFriendlyError(err, 'Cần kết nối Server trực tuyến để dùng tính năng Bạn bè & Co-op!'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (searchQ.trim().length < 2) {
      onToast?.('Nhập ít nhất 2 ký tự ID Game hoặc Tên In-Game để tìm kiếm!');
      return;
    }
    setSearching(true);
    try {
      const items = await friendsApi.searchPlayers(searchQ.trim());
      setSearchResults(items);
    } catch (err) {
      onToast?.(toUserFriendlyError(err, 'Không thể tìm kiếm người chơi lúc này!'));
    } finally {
      setSearching(false);
    }
  };

  const handleSendFriendReq = async (target) => {
    setBusyId(target.userId);
    try {
      const res = await friendsApi.sendRequest({ targetUserId: target.userId });
      soundFx.uiConfirm();
      onToast?.(res.message || 'Đã gửi lời mời kết bạn!');
      await loadData();
      setSearchResults(prev => prev.map(x => (
        x.userId === target.userId ? { ...x, relationStatus: res.status || 'PendingOut' } : x
      )));
    } catch (err) {
      soundFx.uiDenied();
      onToast?.(toUserFriendlyError(err, 'Không thể gửi lời mời kết bạn!'));
    } finally {
      setBusyId('');
    }
  };

  const handleRespondFriend = async (friendshipId, accept) => {
    setBusyId(friendshipId);
    try {
      const res = await friendsApi.respondRequest(friendshipId, accept);
      soundFx.uiConfirm();
      onToast?.(res.message || (accept ? 'Đã kết bạn!' : 'Đã từ chối lời mời.'));
      await loadData();
    } catch (err) {
      soundFx.uiDenied();
      onToast?.(toUserFriendlyError(err, 'Không thể xử lý lời mời!'));
    } finally {
      setBusyId('');
    }
  };

  const handleRemoveFriend = async (targetUserId, name) => {
    setBusyId(targetUserId);
    try {
      await friendsApi.removeFriend(targetUserId);
      soundFx.uiCancel();
      onToast?.(`Đã xóa ${name} khỏi danh sách bạn bè.`);
      await loadData();
    } catch (err) {
      onToast?.(toUserFriendlyError(err, 'Không thể hủy kết bạn!'));
    } finally {
      setBusyId('');
    }
  };

  const handleInviteFriend = async (friend) => {
    if (!coopConnected) {
      soundFx.uiDenied();
      onToast?.('Chưa kết nối máy chủ Co-op! Vui lòng đợi vài giây rồi thử lại.');
      return;
    }
    setBusyId(`inv_${friend.userId}`);
    try {
      const res = await coopClient.inviteFriendToWorld(friend.userId);
      if (res?.ok) {
        soundFx.uiConfirm();
        onToast?.(res.message || `📨 Đã gửi lời mời vào Map tới ${friend.displayName}!`);
      } else {
        soundFx.uiDenied();
        onToast?.(res?.message || 'Không thể gửi lời mời vào Map!');
      }
    } finally {
      setBusyId('');
    }
  };

  const handleRequestJoin = async (friend) => {
    if (!coopConnected) {
      soundFx.uiDenied();
      onToast?.('Chưa kết nối máy chủ Co-op! Vui lòng đợi vài giây rồi thử lại.');
      return;
    }
    setBusyId(friend.userId);
    try {
      const res = await coopClient.requestJoinWorld(friend.userId);
      if (res?.ok) {
        soundFx.uiConfirm();
        onToast?.(res.message);
      } else {
        soundFx.uiDenied();
        onToast?.(res?.message || 'Không thể gửi yêu cầu xin vào thế giới!');
      }
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel rpg-modal-shell coop-modal" onClick={e => e.stopPropagation()}>
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <span style={{ fontSize: '1.65rem', lineHeight: 1 }}>🤝</span>
            <div>
              <h2 className="rpg-modal-title">BẠN BÈ &amp; THẾ GIỚI CO-OP</h2>
              <div className="rpg-modal-sub">
                🆔 ID Game của bạn: <strong style={{ color: '#fde047' }}>#{myGameId}</strong>{' '}
                <button
                  type="button"
                  onClick={handleCopyMyId}
                  style={{
                    background: 'rgba(255,255,255,0.14)',
                    border: '1px solid rgba(253,224,71,0.55)',
                    color: '#fef08a',
                    borderRadius: 4,
                    padding: '1px 6px',
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    marginLeft: 4,
                  }}
                >
                  📋 Copy ID
                </button>
              </div>
            </div>
          </div>
          <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={() => { soundFx.uiCancel(); onClose(); }}>
            ✕ ĐÓNG
          </button>
        </div>

        {/* Thanh trạng thái Thế Giới Co-op hiện tại */}
        <div className="coop-world-status-bar">
          <div className="coop-world-status-info">
            <span className={`coop-conn-dot ${coopConnected ? 'is-on' : ''}`} />
            <span>
              {isGuest
                ? <>Đang thăm thế giới của <strong>{worldHostName}</strong> ({worldMembers.length}/4)</>
                : <>Thế giới của bạn ({Math.max(1, worldMembers.length)}/4 người)</>}
            </span>
          </div>
          <div className="coop-world-status-actions">
            {!isGuest ? (
              <label className="coop-allow-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(allowJoin)}
                  onChange={e => onToggleAllowJoin?.(e.target.checked)}
                />
                <span>Cho phép bạn bè xin vào</span>
              </label>
            ) : (
              <button
                type="button"
                className="px-btn px-btn--red px-btn--sm"
                onClick={() => { onLeaveWorld?.(); onClose(); }}
              >
                🏠 VỀ THẾ GIỚI CỦA MÌNH
              </button>
            )}
          </div>
        </div>

        {/* Danh sách thành viên đang cùng ở trong Thế Giới hiện tại (nếu >= 2 người) */}
        {worldMembers.length > 1 && (
          <div className="coop-members-strip">
            {worldMembers.map(m => (
              <div key={m.userId} className="coop-member-chip">
                <span>{m.isHost ? '👑' : '🧑'} {m.displayName} (Lv.{m.level})</span>
                {!isGuest && !m.isHost && (
                  <button
                    type="button"
                    className="coop-kick-mini"
                    onClick={() => onKickGuest?.(m.userId)}
                    title="Mời người chơi này rời khỏi thế giới"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 3 Tab chức năng */}
        <div className="system-news-filters">
          <button
            type="button"
            className={`system-news-filter-btn ${subTab === 'friends' ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setSubTab('friends'); }}
          >
            👥 Bạn bè ({friends.length})
          </button>
          <button
            type="button"
            className={`system-news-filter-btn ${subTab === 'requests' ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setSubTab('requests'); }}
          >
            📨 Lời mời ({incoming.length})
          </button>
          <button
            type="button"
            className={`system-news-filter-btn ${subTab === 'search' ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setSubTab('search'); }}
          >
            🔍 Tìm &amp; Kết bạn
          </button>
          <button
            type="button"
            className="system-news-filter-btn"
            style={{ marginLeft: 'auto' }}
            onClick={loadData}
          >
            🔄 Làm mới
          </button>
        </div>

        {/* Nội dung từng Tab */}
        <div className="system-news-list">
          {subTab === 'friends' && (
            loading ? (
              <div className="system-news-empty">⏳ Đang tải danh sách bạn bè...</div>
            ) : friends.length === 0 ? (
              <div className="system-news-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
                <div>
                  👥 Bạn chưa có bạn bè nào. Hãy kết bạn theo <strong>ID Game (#{myGameId})</strong> hoặc <strong>Tên In-Game</strong> để mời nhau vào Map chơi Co-op &amp; PvP!
                </div>
                <button
                  type="button"
                  className="px-btn px-btn--gold px-btn--sm"
                  onClick={() => { soundFx.keyClick(); setSubTab('search'); }}
                >
                  🔍 TÌM &amp; MỜI BẠN BẰNG ID GAME / TÊN IN-GAME
                </button>
              </div>
            ) : (
              friends.map(f => {
                const canJoin = f.isOnline && f.allowJoin && f.isHostingOwnWorld && !f.inBattle && f.worldMembersCount < 4;
                const alreadyInMyWorld = worldMembers.some(m => String(m.userId).toLowerCase() === String(f.userId).toLowerCase());
                const canInvite = !isGuest && f.isOnline && !f.inBattle && !alreadyInMyWorld && worldMembers.length < 4;
                const fGameId = f.gameId || String(f.userId || '').replace(/-/g, '').slice(0, 8).toUpperCase();
                return (
                  <div key={f.userId} className="coop-friend-row">
                    <div className="coop-friend-main">
                      <span className={`coop-conn-dot ${f.isOnline ? 'is-on' : ''}`} />
                      <div>
                        <div className="coop-friend-name">
                          {f.displayName} <span className="coop-friend-user">#{fGameId}</span>
                        </div>
                        <div className="coop-friend-meta">
                          {ROLES[f.role]?.nameVi || f.role} • Lv.{f.level} •{' '}
                          {f.isOnline
                            ? (alreadyInMyWorld ? '🤝 Đang cùng Map với bạn' : (f.inBattle ? '⚔️ Đang trong Hang' : (f.isHostingOwnWorld ? `🟢 Online (${f.worldMembersCount}/4)` : '🌍 Đang thăm map khác')))
                            : '⚫ Ngoại tuyến'}
                        </div>
                      </div>
                    </div>
                    <div className="coop-friend-actions">
                      {!isGuest && (
                        <button
                          type="button"
                          className="px-btn px-btn--blue px-btn--sm"
                          disabled={!canInvite || busyId === `inv_${f.userId}`}
                          onClick={() => handleInviteFriend(f)}
                          title={canInvite ? 'Mời người bạn này vào Thế Giới (Map) của bạn' : 'Bạn bè cần Online, không ở trong trận và chưa ở trong Map của bạn'}
                        >
                          {busyId === `inv_${f.userId}` ? '⏳...' : '📨 MỜI VÀO MAP'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="px-btn px-btn--gold px-btn--sm"
                        disabled={!canJoin || busyId === f.userId}
                        onClick={() => handleRequestJoin(f)}
                        title={canJoin ? 'Gửi yêu cầu xin vào thế giới của bạn bè' : 'Bạn bè cần Online, ở thế giới riêng và đang bật cho phép vào'}
                      >
                        {busyId === f.userId ? '⏳...' : '🌍 XIN VÀO MAP'}
                      </button>
                      <button
                        type="button"
                        className="px-btn px-btn--wood px-btn--sm"
                        disabled={busyId === f.userId}
                        onClick={() => handleRemoveFriend(f.userId, f.displayName)}
                        title="Hủy kết bạn"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })
            )
          )}

          {subTab === 'requests' && (
            <>
              <div className="coop-section-label">Lời mời kết bạn gửi tới bạn ({incoming.length})</div>
              {incoming.length === 0 ? (
                <div className="system-news-empty">📭 Không có lời mời kết bạn nào đang chờ.</div>
              ) : (
                incoming.map(r => (
                  <div key={r.friendshipId} className="coop-friend-row">
                    <div className="coop-friend-main">
                      <div>
                        <div className="coop-friend-name">{r.displayName} <span className="coop-friend-user">@{r.username}</span></div>
                        <div className="coop-friend-meta">{ROLES[r.role]?.nameVi || r.role} • Lv.{r.level}</div>
                      </div>
                    </div>
                    <div className="coop-friend-actions">
                      <button
                        type="button"
                        className="px-btn px-btn--green px-btn--sm"
                        disabled={busyId === r.friendshipId}
                        onClick={() => handleRespondFriend(r.friendshipId, true)}
                      >
                        ✅ ĐỒNG Ý
                      </button>
                      <button
                        type="button"
                        className="px-btn px-btn--red px-btn--sm"
                        disabled={busyId === r.friendshipId}
                        onClick={() => handleRespondFriend(r.friendshipId, false)}
                      >
                        ✕ TỪ CHỐI
                      </button>
                    </div>
                  </div>
                ))
              )}

              {outgoing.length > 0 && (
                <>
                  <div className="coop-section-label" style={{ marginTop: '0.5rem' }}>Lời mời bạn đã gửi ({outgoing.length})</div>
                  {outgoing.map(r => (
                    <div key={r.friendshipId} className="coop-friend-row">
                      <div className="coop-friend-main">
                        <div>
                          <div className="coop-friend-name">{r.displayName} <span className="coop-friend-user">@{r.username}</span></div>
                          <div className="coop-friend-meta">⏳ Đang chờ chấp nhận...</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="px-btn px-btn--wood px-btn--sm"
                        onClick={() => handleRemoveFriend(r.userId, r.displayName)}
                      >
                        Thu hồi
                      </button>
                    </div>
                  ))}
                </>
              )}
            </>
          )}

          {subTab === 'search' && (
            <>
              <form onSubmit={handleSearch} className="coop-search-form">
                <input
                  type="text"
                  className="giftcode-input"
                  style={{ flex: 1, textTransform: 'none' }}
                  placeholder="Nhập ID Game (VD: A1B2C3D4) hoặc Tên In-Game để tìm bạn..."
                  value={searchQ}
                  onChange={e => setSearchQ(e.target.value)}
                />
                <button type="submit" className="px-btn px-btn--gold px-btn--sm" disabled={searching}>
                  {searching ? '⏳...' : '🔍 TÌM'}
                </button>
              </form>
              {searchResults.length === 0 ? (
                <div className="system-news-empty">
                  Nhập <strong>ID Game</strong> (8 ký tự, VD: <code>#{myGameId}</code>) hoặc <strong>Tên In-Game</strong> bạn bè rồi bấm Tìm!
                </div>
              ) : (
                searchResults.map(u => {
                  const uGameId = u.gameId || String(u.userId || '').replace(/-/g, '').slice(0, 8).toUpperCase();
                  return (
                  <div key={u.userId} className="coop-friend-row">
                    <div className="coop-friend-main">
                      <span className={`coop-conn-dot ${u.isOnline ? 'is-on' : ''}`} />
                      <div>
                        <div className="coop-friend-name">{u.displayName} <span className="coop-friend-user">#{uGameId}</span></div>
                        <div className="coop-friend-meta">{ROLES[u.role]?.nameVi || u.role} • Lv.{u.level}</div>
                      </div>
                    </div>
                    <div className="coop-friend-actions">
                      {u.relationStatus === 'Accepted' ? (
                        <span className="coop-badge-ok">✅ Bạn bè</span>
                      ) : u.relationStatus === 'PendingOut' ? (
                        <span className="coop-badge-wait">⏳ Đã gửi</span>
                      ) : u.relationStatus === 'PendingIn' ? (
                        <button
                          type="button"
                          className="px-btn px-btn--green px-btn--sm"
                          onClick={() => handleRespondFriend(u.friendshipId, true)}
                        >
                          ✅ Chấp nhận
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="px-btn px-btn--blue px-btn--sm"
                          disabled={busyId === u.userId}
                          onClick={() => handleSendFriendReq(u)}
                        >
                          ➕ KẾT BẠN
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

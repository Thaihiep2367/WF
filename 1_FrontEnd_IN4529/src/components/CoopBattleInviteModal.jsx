// ============================================================================
// CoopBattleInviteModal.jsx — Phòng Chờ Mời & Sẵn Sàng Hang Động Co-op
// - Chủ map thấy danh sách bạn bè trong map, trạng thái Sẵn sàng / Đang chờ / Từ chối
//   + hệ số HP Quái/Boss chuẩn Genshin (1->x1.0, 2->x1.5, 3->x2.0, 4->x2.5).
// - Khách được mời bấm SẴN SÀNG mới được vào chung trận với Chủ map!
// ============================================================================
import React from 'react';
import { ROLES, STAGES } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';

export default function CoopBattleInviteModal({
  room,
  myUserId,
  onRespondReady,
  onStartBattle,
  onCancelInvite,
}) {
  if (!room) return null;
  const myId = String(myUserId || '').toLowerCase();
  const isHost = String(room.hostUserId || '').toLowerCase() === myId;
  const participants = room.participants || [];
  const me = participants.find(p => String(p.userId || '').toLowerCase() === myId);
  const readyCount = participants.filter(p => p.ready).length;
  const hpMult = (1 + 0.5 * Math.max(0, readyCount - 1)).toFixed(1);
  const bonusPct = readyCount >= 4 ? 35 : (readyCount === 3 ? 25 : (readyCount === 2 ? 15 : 0));
  const stage = STAGES.find(s => s.id === room.stageNumber);

  return (
    <div className="modal-backdrop" style={{ zIndex: 1050 }}>
      <div className="pixel-panel rpg-modal-shell coop-battle-invite-modal" onClick={e => e.stopPropagation()}>
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>⚔️</span>
            <div>
              <h2 className="rpg-modal-title">
                {isHost ? `PHÒNG CHỜ CO-OP — MÀN ${room.stageNumber}` : `LỜI MỜI HANG ĐỘNG CO-OP — MÀN ${room.stageNumber}`}
              </h2>
              <div className="rpg-modal-sub">
                {stage ? `${stage.tier} • ${stage.waves.length} Đợt Quái` : `Màn ${room.stageNumber}`} • Đánh theo lượt lần lượt từng người!
              </div>
            </div>
          </div>
          {isHost && (
            <button
              type="button"
              className="px-btn px-btn--red px-btn--sm"
              onClick={() => { soundFx.uiCancel(); onCancelInvite?.(room.battleId); }}
            >
              ✕ HỦY
            </button>
          )}
        </div>

        {/* Tóm tắt hệ số HP Quái & Thưởng Co-op theo số người Sẵn sàng (chuẩn Genshin) */}
        <div className="coop-world-status-bar">
          <div>
            👥 Sẵn sàng vào trận: <strong>{readyCount}/{participants.length} người</strong>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span style={{ color: '#fca5a5', fontWeight: 700 }}>❤️ HP Quái: x{hpMult}</span>
            <span style={{ color: '#4ade80', fontWeight: 700 }}>💰 Thưởng Co-op: +{bonusPct}%</span>
          </div>
        </div>

        {/* Danh sách thành viên trong map & trạng thái Sẵn Sàng */}
        <div className="system-news-list" style={{ maxHeight: '14rem' }}>
          {participants.map((p, idx) => (
            <div key={p.userId} className="coop-friend-row">
              <div className="coop-friend-main">
                <span style={{ fontWeight: 800, color: '#9a5b08', minWidth: '1.4rem' }}>#{idx + 1}</span>
                <div>
                  <div className="coop-friend-name">
                    {p.isHost ? '👑 ' : '🧑 '}{p.displayName} <span className="coop-friend-user">@{p.username}</span>
                  </div>
                  <div className="coop-friend-meta">
                    {ROLES[p.role]?.nameVi || p.role} • Lv.{p.level} • {p.isHost ? 'Chủ map (Đánh lượt 1)' : 'Bạn được mời'}
                  </div>
                </div>
              </div>
              <div>
                {p.ready ? (
                  <span className="coop-badge-ok">✅ ĐÃ SẴN SÀNG</span>
                ) : p.declined ? (
                  <span className="coop-badge-wait" style={{ background: '#fee2e2', color: '#991b1b', borderColor: '#ef4444' }}>
                    ✕ Từ chối
                  </span>
                ) : (
                  <span className="coop-badge-wait">⏳ Đang chờ...</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="coop-invite-note">
          💡 Chỉ những người bấm <strong>Sẵn sàng</strong> mới vào chung trận với Chủ map. Vào trận sẽ đánh <strong>theo lượt</strong> — xong lượt người này mới tới lượt người kế tiếp!
        </div>

        {/* Nút thao tác cho Chủ map hoặc Khách được mời */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isHost ? (
            <>
              <button
                type="button"
                className="px-btn px-btn--wood px-btn--sm"
                onClick={() => { soundFx.uiCancel(); onCancelInvite?.(room.battleId); }}
              >
                Hủy lời mời
              </button>
              <button
                type="button"
                className="px-btn px-btn--gold"
                onClick={() => { soundFx.uiConfirm(); onStartBattle?.(room.battleId); }}
              >
                🚀 BẮT ĐẦU TRẬN ({readyCount} NGƯỜI • HP x{hpMult})
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="px-btn px-btn--red"
                onClick={() => { soundFx.uiCancel(); onRespondReady?.(room.battleId, false); }}
              >
                ✕ TỪ CHỐI
              </button>
              <button
                type="button"
                className={`px-btn ${me?.ready ? 'px-btn--green' : 'px-btn--gold'}`}
                disabled={Boolean(me?.ready)}
                onClick={() => { soundFx.uiConfirm(); onRespondReady?.(room.battleId, true); }}
              >
                {me?.ready ? '✅ ĐÃ SẴN SÀNG (CHỜ CHỦ BẮT ĐẦU...)' : '✅ SẴN SÀNG VÀO TRẬN!'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

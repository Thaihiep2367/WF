// ============================================================================
// QuestModal.jsx — Bảng Nhiệm Vụ Tuần (7 ngày game) & Nhiệm Vụ Tháng (28 ngày game)
// - Tự đồng bộ theo Lịch trong game (Xuân/Hạ/Thu/Đông • Tuần • Ngày)
// - Thanh tiến độ trực quan, Rương Mốc Tuần / Đại Rương Mùa, nút Nhận & Nhận Tất Cả!
// ============================================================================
import React, { useMemo, useState } from 'react';
import {
  WEEKLY_QUEST_DEFS,
  WEEKLY_MILESTONES,
  MONTHLY_QUEST_DEFS,
  MONTHLY_MILESTONES,
  ensureQuestStateForDay,
} from '../game/questEngine';
import { soundFx } from '../game/soundFx';

export default function QuestModal({
  snapshot,
  gameDay = 1,
  onClaimReward,
  onClaimAllScope,
  onClose,
}) {
  const [scope, setScope] = useState('weekly'); // 'weekly' | 'monthly'

  const { state, calendar } = useMemo(
    () => ensureQuestStateForDay(snapshot?.questState, gameDay),
    [snapshot?.questState, gameDay]
  );

  const isWeekly = scope === 'weekly';
  const defs = isWeekly ? WEEKLY_QUEST_DEFS : MONTHLY_QUEST_DEFS;
  const milestones = isWeekly ? WEEKLY_MILESTONES : MONTHLY_MILESTONES;
  const bucket = isWeekly ? state.weekly : state.monthly;

  const doneCount = defs.filter(q => (bucket.metrics[q.metric] || 0) >= q.target).length;
  const claimableInScope = defs.filter(q => (bucket.metrics[q.metric] || 0) >= q.target && !bucket.claimed[q.id]).length
    + milestones.filter(m => doneCount >= m.needDone && !bucket.claimed[m.id]).length;

  const wkClaimable = WEEKLY_QUEST_DEFS.filter(q => (state.weekly.metrics[q.metric] || 0) >= q.target && !state.weekly.claimed[q.id]).length
    + WEEKLY_MILESTONES.filter(m => WEEKLY_QUEST_DEFS.filter(q => (state.weekly.metrics[q.metric] || 0) >= q.target).length >= m.needDone && !state.weekly.claimed[m.id]).length;
  const moClaimable = MONTHLY_QUEST_DEFS.filter(q => (state.monthly.metrics[q.metric] || 0) >= q.target && !state.monthly.claimed[q.id]).length
    + MONTHLY_MILESTONES.filter(m => MONTHLY_QUEST_DEFS.filter(q => (state.monthly.metrics[q.metric] || 0) >= q.target).length >= m.needDone && !state.monthly.claimed[m.id]).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel rpg-modal-shell quest-modal" onClick={e => e.stopPropagation()}>
        <div className="rpg-modal-banner">
          <div className="rpg-modal-banner-left">
            <span style={{ fontSize: '1.65rem', lineHeight: 1 }}>📜</span>
            <div>
              <h2 className="rpg-modal-title">NHIỆM VỤ TUẦN &amp; THÁNG (LỊCH GAME)</h2>
              <div className="rpg-modal-sub">
                {calendar.season.icon} Mùa {calendar.season.name} (Tháng {calendar.month}) • Tuần {calendar.weekOfMonth}/4 • Ngày {calendar.dayOfMonth}/28
              </div>
            </div>
          </div>
          <button
            type="button"
            className="px-btn px-btn--red px-btn--sm"
            onClick={() => { soundFx.uiCancel(); onClose(); }}
          >
            ✕ ĐÓNG
          </button>
        </div>

        {/* 2 Tab Tuần / Tháng + Nút Nhận Tất Cả */}
        <div className="system-news-filters" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className={`system-news-filter-btn ${isWeekly ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setScope('weekly'); }}
          >
            <span>📅 Nhiệm Vụ Tuần #{calendar.week}</span>
            {wkClaimable > 0 && <span className="hud-unread-pill">{wkClaimable}</span>}
          </button>
          <button
            type="button"
            className={`system-news-filter-btn ${!isWeekly ? 'active' : ''}`}
            onClick={() => { soundFx.keyClick(); setScope('monthly'); }}
          >
            <span>🗓️ Nhiệm Vụ Tháng #{calendar.month}</span>
            {moClaimable > 0 && <span className="hud-unread-pill">{moClaimable}</span>}
          </button>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="quest-countdown-pill">
              ⏳ Reset sau {isWeekly ? `${calendar.daysLeftInWeek} ngày` : `${calendar.daysLeftInMonth} ngày`} game
            </span>
            {claimableInScope > 0 && (
              <button
                type="button"
                className="px-btn px-btn--gold px-btn--sm"
                onClick={() => onClaimAllScope?.(scope)}
              >
                🎁 NHẬN TẤT CẢ ({claimableInScope})
              </button>
            )}
          </div>
        </div>

        {/* Rương Mốc Thưởng Tuần / Tháng */}
        <div className="quest-milestones-row">
          {milestones.map(m => {
            const unlocked = doneCount >= m.needDone;
            const claimed = Boolean(bucket.claimed[m.id]);
            return (
              <div key={m.id} className={`quest-milestone-card ${claimed ? 'is-claimed' : (unlocked ? 'is-ready' : '')}`}>
                <div className="quest-milestone-info">
                  <div className="quest-milestone-title">
                    {claimed ? '✅' : (unlocked ? '🎁' : '🔒')} {m.label}
                  </div>
                  <div className="quest-milestone-reward">
                    +{m.gold.toLocaleString('vi-VN')}G • +{m.exp} EXP{m.collectiblePool ? ' • +1 Cổ Vật Hiếm!' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className={`px-btn px-btn--sm ${claimed ? 'px-btn--wood' : (unlocked ? 'px-btn--gold' : 'px-btn--wood')}`}
                  disabled={!unlocked || claimed}
                  onClick={() => onClaimReward?.(scope, m.id, true)}
                >
                  {claimed ? 'ĐÃ NHẬN' : (unlocked ? 'MỞ RƯƠNG' : `${doneCount}/${m.needDone}`)}
                </button>
              </div>
            );
          })}
        </div>

        {/* Danh sách Nhiệm vụ */}
        <div className="system-news-list">
          {defs.map(q => {
            const cur = Math.min(q.target, bucket.metrics[q.metric] || 0);
            const pct = Math.round((cur / q.target) * 100);
            const ready = cur >= q.target;
            const claimed = Boolean(bucket.claimed[q.id]);
            return (
              <div key={q.id} className={`quest-row-card ${claimed ? 'is-claimed' : (ready ? 'is-ready' : '')}`}>
                <div className="quest-row-icon">{q.icon}</div>
                <div className="quest-row-main">
                  <div className="quest-row-head">
                    <span className="quest-row-title">{q.title}</span>
                    <span className="quest-row-reward">
                      +{q.gold.toLocaleString('vi-VN')}G • +{q.exp} EXP
                    </span>
                  </div>
                  <div className="quest-row-desc">{q.desc}</div>
                  <div className="quest-progress-wrap">
                    <div className="quest-progress-bar">
                      <div className="quest-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="quest-progress-num">{cur}/{q.target}</span>
                  </div>
                </div>
                <div className="quest-row-act">
                  <button
                    type="button"
                    className={`px-btn px-btn--sm ${claimed ? 'px-btn--wood' : (ready ? 'px-btn--green' : 'px-btn--wood')}`}
                    disabled={!ready || claimed}
                    onClick={() => onClaimReward?.(scope, q.id, false)}
                  >
                    {claimed ? '✓ XONG' : (ready ? '🎁 NHẬN' : `${pct}%`)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

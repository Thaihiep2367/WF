// ============================================================================
// [DEV ADMIN TOOL] DevAdminPanel.jsx — Bảng điều khiển trận đấu & Reset nhanh
// - Bật/tắt bằng nút [🛠️ DEV] hoặc phím [F9].
// - Cho phép điều khiển trực tiếp trận đấu (đáp án, timer, wave, HP, buff/debuff,
//   quái vật, spawn Boss, thắng/thua ngay, reset trận/wave, thoát an toàn không mất quả)
//   và điều khiển nông trại / reset tài khoản.
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ROLES, STAGES, MONSTER_DEFS } from '../data/gameCatalog';
import { WEATHERS, formatGameClock, getDayPhase, getWeatherMeta } from '../game/worldTimeWeather';

const ROLE_LIST = Object.values(ROLES);
const MONSTER_LIST = Object.values(MONSTER_DEFS);

const SCENE_LABELS = {
  farm: 'Nông Trại',
  house: 'Nhà Chính',
  magic: 'Đền Cổ Gacha',
  village: 'Làng Cổ',
};

const TELEPORT_PRESETS = {
  world: [
    { id: 'farm_spawn', label: '🏠 Trước Nhà Chính', scene: 'farm', x: 11.5, y: 9.2, facing: 'south' },
    { id: 'farm_chest', label: '📦 Nhà Kho (Rương)', scene: 'farm', x: 4.5, y: 8.3, facing: 'north' },
    { id: 'farm_plots', label: '🌱 Vườn 16 Ô Đất', scene: 'farm', x: 8.5, y: 11.4, facing: 'south' },
    { id: 'farm_village_path', label: '⬅️ Lối Sang Làng Cổ', scene: 'farm', x: 2.6, y: 12.6, facing: 'west' },
    { id: 'farm_shop', label: '🛒 Xe Bán Vật Phẩm', scene: 'farm', x: 25.0, y: 10.4, facing: 'north' },
    { id: 'farm_forest', label: '🌲 Khu Rừng Nguyên Sinh', scene: 'farm', x: 22.5, y: 14.0, facing: 'south' },
    { id: 'farm_cave', label: '🕳️ Cổng Hang (25 Màn)', scene: 'farm', x: 41.5, y: 9.5, facing: 'north' },
    { id: 'farm_south', label: '🌉 Lối Xuống Đền Cổ', scene: 'farm', x: 35.0, y: 20.4, facing: 'south' },
  ],
  scenes: [
    { id: 'in_house', label: '🏡 Trong Nhà Chính', scene: 'house', x: 4.5, y: 9.6, facing: 'north' },
    { id: 'village_east', label: '🏘️ Làng Cổ (Cầu Đông)', scene: 'village', x: 33.8, y: 7.2, facing: 'west' },
    { id: 'village_center', label: '🏛️ Làng Cổ (Quảng Trường)', scene: 'village', x: 23.5, y: 7.2, facing: 'south' },
    { id: 'village_cave', label: '🕳️ Cửa Hang Cổ Phía Bắc', scene: 'village', x: 25.5, y: 2.8, facing: 'north' },
    { id: 'magic_stairs', label: '🔥 Đền Cổ (Cầu Thang)', scene: 'magic', x: 13.0, y: 2.8, facing: 'south' },
    { id: 'magic_center', label: '✨ Bệ Đá Gacha (Giữa Đền)', scene: 'magic', x: 13.0, y: 9.2, facing: 'south' },
  ],
};

export default function DevAdminPanel({
  open,
  onToggle,
  snapshot,
  inBattle,
  battleStageNumber,
  battleControllerRef,
  onResetBattle,
  onJumpStage,
  onSafeExitBattle,
  onDevRoleChange,
  onDevFarmAction,
  currentScene = 'farm',
  playerPosRef,
  onDevTeleport,
  worldEnv,
  onDevWorldEnv,
  adminRole = 'SP.Admin',
  canUseSandbox = false,
  onOpenTrainingRoom,
}) {
  const [tab, setTab] = useState(inBattle ? 'battle' : 'teleport');
  const [selectedStage, setSelectedStage] = useState(battleStageNumber || 1);
  const [selectedMonster, setSelectedMonster] = useState('stone_dragon_boss');
  const [tpScene, setTpScene] = useState(currentScene || 'farm');
  const [tpX, setTpX] = useState('11.5');
  const [tpY, setTpY] = useState('9.2');
  const [, setTick] = useState(0);

  // Popup nổi kéo-thả, thu gọn & chế độ Pop-out thành cửa sổ riêng (không che màn hình game!)
  const [minimized, setMinimized] = useState(false);
  const [pos, setPos] = useState(null); // null = mặc định góc trên-phải; { x, y } khi người dùng kéo
  const dragRef = useRef(null);
  const [popoutWin, setPopoutWin] = useState(null);
  const [popoutMount, setPopoutMount] = useState(null);
  const [popoutBlocked, setPopoutBlocked] = useState(false);

  // Tự chuyển tab phù hợp khi vào/thoát trận
  useEffect(() => {
    setTab(inBattle ? 'battle' : 'farm');
    if (battleStageNumber) setSelectedStage(battleStageNumber);
  }, [inBattle, battleStageNumber]);

  // Cập nhật live state trận đấu hoặc tọa độ nhân vật mỗi 220ms khi panel đang mở
  useEffect(() => {
    if (!open && !popoutWin) return;
    if (!inBattle && tab !== 'teleport') return;
    const id = setInterval(() => setTick(t => t + 1), 220);
    return () => clearInterval(id);
  }, [open, popoutWin, inBattle, tab]);

  // Đóng cửa sổ pop-out khi đăng xuất / unmount
  useEffect(() => {
    return () => {
      if (popoutWin && !popoutWin.closed) {
        try { popoutWin.close(); } catch {}
      }
    };
  }, [popoutWin]);

  // Kéo thả cửa sổ popup nổi bằng thanh tiêu đề
  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      const { offsetX, offsetY, width, height } = dragRef.current;
      const maxX = Math.max(8, window.innerWidth - width - 8);
      const maxY = Math.max(8, window.innerHeight - height - 8);
      const nx = Math.max(8, Math.min(maxX, e.clientX - offsetX));
      const ny = Math.max(8, Math.min(maxY, e.clientY - offsetY));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const handleHeaderMouseDown = (e) => {
    if (popoutWin || e.target.closest('button')) return;
    const aside = e.currentTarget.closest('.dev-admin-drawer');
    if (!aside) return;
    const rect = aside.getBoundingClientRect();
    dragRef.current = {
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  const closePopout = () => {
    if (popoutWin && !popoutWin.closed) {
      try { popoutWin.close(); } catch {}
    }
    setPopoutWin(null);
    setPopoutMount(null);
  };

  const openPopoutWindow = () => {
    if (popoutWin && !popoutWin.closed) {
      popoutWin.focus();
      return;
    }
    const win = window.open('', 'WordFarmDevAdminPopout', 'width=410,height=700,resizable=yes,scrollbars=yes');
    if (!win) {
      setPopoutBlocked(true);
      setTimeout(() => setPopoutBlocked(false), 3200);
      return;
    }
    setPopoutBlocked(false);
    win.document.title = '🛠️ Word Farm — Dev Admin Tool';
    win.document.head.innerHTML = '';
    win.document.body.innerHTML = '';

    // Chép toàn bộ CSS từ cửa sổ chính sang cửa sổ pop-out để giữ nguyên giao diện Pixel!
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      win.document.head.appendChild(node.cloneNode(true));
    });
    const extraStyle = win.document.createElement('style');
    extraStyle.textContent = `
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0f172a; overflow: hidden; }
      #dev-popout-root { width: 100%; height: 100%; display: flex; flex-direction: column; }
      #dev-popout-root .dev-admin-drawer {
        position: static !important; width: 100% !important; height: 100% !important;
        max-height: 100vh !important; border: none !important; box-shadow: none !important;
      }
    `;
    win.document.head.appendChild(extraStyle);

    const root = win.document.createElement('div');
    root.id = 'dev-popout-root';
    win.document.body.appendChild(root);

    const handleUnload = () => {
      setPopoutWin(null);
      setPopoutMount(null);
    };
    win.addEventListener('beforeunload', handleUnload);

    setPopoutWin(win);
    setPopoutMount(root);
    setMinimized(false);
  };

  const forceRefresh = () => setTick(t => t + 1);
  const ctrl = inBattle ? battleControllerRef?.current : null;
  const st = ctrl?.getState?.() || null;

  const runBattle = (fn) => {
    if (!ctrl || typeof fn !== 'function') return;
    fn(ctrl);
    forceRefresh();
  };

  if (!snapshot || !canUseSandbox) return null;

  const isPopout = Boolean(popoutWin && !popoutWin.closed && popoutMount);

  const panelContent = (
    <aside
      className={`dev-admin-drawer ${isPopout ? 'is-popout' : 'is-popup'} ${minimized && !isPopout ? 'is-minimized' : ''}`}
      style={!isPopout && pos ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto' } : undefined}
      onClick={e => e.stopPropagation()}
    >
      <div
        className="dev-admin-header"
        onMouseDown={handleHeaderMouseDown}
        title={isPopout ? 'Cửa sổ Dev Admin tách riêng' : 'Giữ chuột kéo để di chuyển popup'}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
          <span className="dev-badge">{adminRole || 'GM'}</span>
          <span style={{ fontSize: '0.76rem', color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {inBattle
              ? `Màn ${st?.stageId || battleStageNumber} • W${(st?.waveIdx ?? 0) + 1}/${st?.totalWaves || '?'}`
              : `${SCENE_LABELS[currentScene] || 'Nông Trại'}${playerPosRef?.current ? ` (${playerPosRef.current.x.toFixed(1)}, ${playerPosRef.current.y.toFixed(1)})` : ''}`}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.26rem', flexShrink: 0 }}>
          {!isPopout ? (
            <>
              <button
                type="button"
                className="dev-btn dev-btn--blue dev-btn--mini"
                onClick={openPopoutWindow}
                title="Tách thành cửa sổ riêng (không che màn hình game)"
              >
                🪟 Tách
              </button>
              <button
                type="button"
                className="dev-btn dev-btn--mini"
                onClick={() => setMinimized(m => !m)}
                title={minimized ? 'Mở rộng popup' : 'Thu gọn popup'}
              >
                {minimized ? '＋' : '—'}
              </button>
              <button type="button" className="dev-btn dev-btn--red dev-btn--mini" onClick={onToggle} title="Đóng [F9]">✕</button>
            </>
          ) : (
            <button
              type="button"
              className="dev-btn dev-btn--gold dev-btn--mini"
              onClick={closePopout}
              title="Đóng cửa sổ riêng & gắn lại vào game"
            >
              📥 Gắn lại
            </button>
          )}
        </div>
      </div>

      {popoutBlocked && !isPopout && (
        <div style={{ padding: '0.28rem 0.55rem', background: '#7f1d1d', color: '#fecaca', fontSize: '0.78rem', textAlign: 'center' }}>
          Trình duyệt đang chặn Pop-up! Hãy cho phép Pop-up trên localhost:5175 rồi bấm 🪟 Tách lại.
        </div>
      )}

      {(!minimized || isPopout) && (
        <>
          {/* 4 Tab điều khiển */}
          <div className="dev-admin-tabs">
            {onOpenTrainingRoom && !inBattle && (
              <button
                type="button"
                className="dev-tab"
                style={{ background: '#78350f', color: '#fde047' }}
                onClick={onOpenTrainingRoom}
                title="Mở Phòng Tập Hang Cổ Phía Bắc (DPS Meter, 0s CD, Test 11 Role)"
              >
                🎯 TẬP HANG CỔ
              </button>
            )}
            <button
              type="button"
              className={`dev-tab ${tab === 'battle' ? 'active' : ''}`}
              onClick={() => setTab('battle')}
            >
              ⚔️ TRẬN
            </button>
            <button
              type="button"
              className={`dev-tab ${tab === 'monsters' ? 'active' : ''}`}
              onClick={() => setTab('monsters')}
              disabled={!inBattle}
            >
              👹 QUÁI ({st?.monsters?.filter(m => m.alive).length || 0})
            </button>
            <button
              type="button"
              className={`dev-tab ${tab === 'teleport' ? 'active' : ''}`}
              onClick={() => setTab('teleport')}
            >
              🧭 DỊCH CHUYỂN
            </button>
            <button
              type="button"
              className={`dev-tab ${tab === 'farm' ? 'active' : ''}`}
              onClick={() => setTab('farm')}
            >
              🌾 TÀI KHOẢN
            </button>
          </div>

          <div className="dev-admin-body">
            {/* ==================== TAB 1: ĐIỀU KHIỂN TRẬN ĐẤU ==================== */}
            {tab === 'battle' && (
              inBattle && st ? (
                <>
                  {/* Đáp án hiện tại + Auto Solve */}
                  <section className="dev-card">
                    <div className="dev-card-title">📖 ĐÁP ÁN & ĐỒNG HỒ</div>
                    <div className="dev-answer-box">
                      <div>
                        <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>TỪ HIỆN TẠI: </span>
                        <strong style={{ color: '#fde047', fontSize: '1.05rem', letterSpacing: '0.08rem' }}>
                          {st.wordObj?.word || '---'}
                        </strong>
                        <span style={{ color: '#86efac', marginLeft: '0.4rem', fontSize: '0.86rem' }}>
                          ({st.wordObj?.meaningVi})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: st.timerFrozen ? '#38bdf8' : '#e2e8f0' }}>
                        ⏱️ {Math.ceil(st.timeLeft)}s / {st.turnMaxSec}s {st.timerFrozen ? '(ĐÓNG BĂNG)' : ''}
                      </div>
                    </div>
                    <div className="dev-btn-grid">
                      <button type="button" className="dev-btn dev-btn--green" onClick={() => runBattle(c => c.autoSolve(false))}>
                        ⚡ Auto Giải & Đánh
                      </button>
                      <button type="button" className="dev-btn dev-btn--gold" onClick={() => runBattle(c => c.autoSolve(true))}>
                        💥 Auto Chí Mạng
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.fillWord())}>
                        📝 Điền Sẵn Từ
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.nextWord())}>
                        ⏭️ Đổi Từ Khác
                      </button>
                      <button
                        type="button"
                        className={`dev-btn ${st.timerFrozen ? 'dev-btn--blue' : ''}`}
                        onClick={() => runBattle(c => c.toggleFreezeTimer())}
                      >
                        {st.timerFrozen ? '▶️ Chạy Timer' : '⏸️ Dừng Timer'}
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.addTime(30))}>
                        ⏱️ +30 Giây
                      </button>
                      <button type="button" className="dev-btn dev-btn--warn" onClick={() => runBattle(c => c.setTime(1.5))}>
                        ⌛ Đặt 1.5s (Hết giờ)
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.dismissPopups())}>
                        🧹 Đóng Popup
                      </button>
                    </div>
                  </section>

                  {/* Reset trận / Chuyển màn / Wave */}
                  <section className="dev-card">
                    <div className="dev-card-title">🔄 RESET & ĐIỀU KHIỂN MÀN</div>
                    <div className="dev-btn-grid">
                      <button type="button" className="dev-btn dev-btn--blue" onClick={onResetBattle}>
                        🔄 Reset Cả Trận
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.resetWave())}>
                        ♻️ Reset Wave Này
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.nextWave())}>
                        ⏭️ Qua Wave Kế
                      </button>
                      <button type="button" className="dev-btn dev-btn--green" onClick={() => runBattle(c => c.instantWin())}>
                        🏆 Thắng Ngay
                      </button>
                      <button type="button" className="dev-btn dev-btn--red" onClick={() => runBattle(c => c.instantDefeat())}>
                        💀 Thua Ngay
                      </button>
                      <button type="button" className="dev-btn dev-btn--gold" onClick={onSafeExitBattle}>
                        🚪 Thoát (0 mất quả)
                      </button>
                    </div>
                    <div className="dev-inline-row" style={{ marginTop: '0.45rem' }}>
                      <select
                        className="dev-select"
                        value={selectedStage}
                        onChange={e => setSelectedStage(Number(e.target.value))}
                      >
                        {STAGES.map(s => (
                          <option key={s.id} value={s.id}>
                            Màn {s.id} ({s.tier} • {s.waves.length} Wave)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="dev-btn dev-btn--blue"
                        onClick={() => onJumpStage(selectedStage)}
                      >
                        🚀 Đổi Màn
                      </button>
                    </div>
                  </section>

                  {/* Hero HP, Buff, Debuff & Đổi Role */}
                  <section className="dev-card">
                    <div className="dev-card-title">
                      🧙 HERO • Nộ {st.ultCharge ?? 0}% • Combo x{st.combo} • Khiên {st.holyShield} • DMG x{st.dmgMult}
                    </div>
                    <div className="dev-btn-grid">
                      <button type="button" className="dev-btn dev-btn--gold" onClick={() => runBattle(c => c.fillUltCharge())}>
                        ⚡ Hồi Nộ 100%
                      </button>
                      <button type="button" className="dev-btn dev-btn--blue" onClick={() => runBattle(c => c.resetPetCd())}>
                        🐾 Hồi Chiêu Pet
                      </button>
                      <button type="button" className="dev-btn dev-btn--green" onClick={() => runBattle(c => c.fullHealHero())}>
                        ❤️ Hồi 100% HP
                      </button>
                      <button type="button" className="dev-btn dev-btn--red" onClick={() => runBattle(c => c.damageHero(1))}>
                        💔 Hero -1 HP
                      </button>
                      <button type="button" className="dev-btn dev-btn--gold" onClick={() => runBattle(c => c.addShield(2))}>
                        🛡️ +2 Khiên
                      </button>
                      <button type="button" className="dev-btn dev-btn--warn" onClick={() => runBattle(c => c.setDmgMult(3))}>
                        🔥 Đòn Tới x3 DMG
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.setCombo(st.combo + 1))}>
                        ⚡ Combo +1
                      </button>
                      <button type="button" className="dev-btn" onClick={() => runBattle(c => c.setCombo(3))}>
                        ⚡ Đặt Combo x3
                      </button>
                    </div>

                    <div className="dev-sub-label">Đổi Chức Vụ (Role) trực tiếp:</div>
                    <div className="dev-chip-row">
                      {ROLE_LIST.map(r => (
                        <button
                          key={r.id}
                          type="button"
                          className={`dev-chip ${snapshot.role === r.id ? 'active' : ''}`}
                          onClick={() => { onDevRoleChange(r.id); forceRefresh(); }}
                        >
                          {r.nameVi}
                        </button>
                      ))}
                    </div>

                    <div className="dev-sub-label">Bật/Tắt Buff & Debuff (test icon & popup):</div>
                    <div className="dev-chip-row">
                      <button type="button" className={`dev-chip ${st.heroPoison ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('poison'))}>☠️ Độc</button>
                      <button type="button" className={`dev-chip ${st.heroBurn ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('burn'))}>🔥 Cháy</button>
                      <button type="button" className={`dev-chip ${st.heroChilled ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('chilled'))}>❄️ Lạnh</button>
                      <button type="button" className={`dev-chip ${st.clueBlind ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('blind'))}>👁️ Mù</button>
                      <button type="button" className={`dev-chip ${st.obscuredIdx >= 0 ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('hideChar'))}>❓ Ẩn Chữ</button>
                      <button type="button" className={`dev-chip ${st.immuneTurns > 0 ? 'active' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('immunity'))}>✨ Miễn Nhiễm</button>
                      <button type="button" className={`dev-chip ${st.thornTurns > 0 ? 'active' : ''}`} onClick={() => runBattle(c => c.toggleHeroEffect('thorns'))}>🌵 Gai Phản</button>
                      <button type="button" className="dev-chip" onClick={() => runBattle(c => c.clearDebuffs())}>🧹 Xóa Hết</button>
                    </div>
                  </section>
                </>
              ) : (
                <section className="dev-card">
                  <div className="dev-card-title">⚔️ VÀO NHANH TRẬN ĐẤU (KHÔNG CẦN ĐỨNG GẦN HANG)</div>
                  <p style={{ fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>
                    Bạn đang ở ngoài Nông Trại. Chọn màn bất kỳ để vào thẳng võ đài (tự lắp đủ 3 quả hợp lệ nếu đang thiếu):
                  </p>
                  <div className="dev-inline-row">
                    <select
                      className="dev-select"
                      value={selectedStage}
                      onChange={e => setSelectedStage(Number(e.target.value))}
                    >
                      {STAGES.map(s => (
                        <option key={s.id} value={s.id}>
                          Màn {s.id} — {s.tier} ({s.waves.length} Wave)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="dev-btn dev-btn--green"
                      onClick={() => onJumpStage(selectedStage)}
                    >
                      ⚔️ Vào Ngay
                    </button>
                  </div>
                </section>
              )
            )}

            {/* ==================== TAB 2: ĐIỀU KHIỂN QUÁI VẬT ==================== */}
            {tab === 'monsters' && inBattle && st && (
              <>
                <section className="dev-card">
                  <div className="dev-card-title">⚡ THAO TÁC TOÀN SÂN</div>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--red" onClick={() => runBattle(c => c.killAllMonsters())}>
                      💣 Giết Hết Wave
                    </button>
                    <button type="button" className="dev-btn dev-btn--blue" onClick={() => runBattle(c => c.freezeAllMonsters())}>
                      ❄️ Đóng Băng Hết
                    </button>
                    <button type="button" className="dev-btn dev-btn--warn" onClick={() => runBattle(c => c.forceMonstersAttack())}>
                      👹 Quái Đánh Ngay
                    </button>
                    <button type="button" className="dev-btn" onClick={() => runBattle(c => c.stepMonsterTurn())}>
                      ⏩ Qua 1 Lượt Quái
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🐉 TRIỆU HỒI QUÁI / BOSS BẤT KỲ</div>
                  <select
                    className="dev-select"
                    style={{ width: '100%', marginBottom: '0.4rem' }}
                    value={selectedMonster}
                    onChange={e => setSelectedMonster(e.target.value)}
                  >
                    {MONSTER_LIST.map(m => (
                      <option key={m.code} value={m.code}>
                        {m.boss ? '👑 [BOSS] ' : ''}{m.name} (HP {m.hp}, ⏱️{m.timer}, DMG {m.dmg})
                      </option>
                    ))}
                  </select>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--green" onClick={() => runBattle(c => c.spawnMonster(selectedMonster, false))}>
                      ➕ Gọi Thêm Vào Sân
                    </button>
                    <button type="button" className="dev-btn dev-btn--warn" onClick={() => runBattle(c => c.spawnMonster(selectedMonster, true))}>
                      ♻️ Thay Cả Wave
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">📋 DANH SÁCH QUÁI TRÊN SÂN</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {st.monsters.map((m, idx) => (
                      <div key={m.uid || idx} className={`dev-mob-row ${!m.alive ? 'dead' : ''}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.28rem' }}>
                          <strong style={{ fontSize: '0.84rem', color: m.alive ? '#fde047' : '#64748b' }}>
                            #{idx + 1} {m.name} {!m.alive ? '(ĐÃ CHẾT)' : ''}
                          </strong>
                          <span style={{ fontSize: '0.76rem', color: '#e2e8f0' }}>
                            ❤️{m.hp}/{m.maxHp} • ⏱️{m.timer} {m.armor > 0 ? `• 🛡️${m.armor}` : ''}
                          </span>
                        </div>
                        <div className="dev-chip-row">
                          <button type="button" className="dev-chip" onClick={() => runBattle(c => c.damageMonster(idx, 1))}>-1 HP</button>
                          <button type="button" className="dev-chip" onClick={() => runBattle(c => c.healMonster(idx, 2))}>+2 HP</button>
                          <button type="button" className="dev-chip danger" onClick={() => runBattle(c => c.killMonster(idx))}>💀 Giết</button>
                          <button type="button" className="dev-chip" onClick={() => runBattle(c => c.setMonsterTimer(idx, 1))}>⏱️=1</button>
                          {m.armor > 0 && (
                            <button type="button" className="dev-chip active" onClick={() => runBattle(c => c.breakMonsterArmor(idx))}>🔓 Phá Giáp</button>
                          )}
                          <button type="button" className={`dev-chip ${m.burning ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleMonsterFlag(idx, 'burning'))}>🔥</button>
                          <button type="button" className={`dev-chip ${m.acid ? 'danger' : ''}`} onClick={() => runBattle(c => c.toggleMonsterFlag(idx, 'acid'))}>🧪</button>
                          <button type="button" className={`dev-chip ${m.frozen ? 'active' : ''}`} onClick={() => runBattle(c => c.toggleMonsterFlag(idx, 'frozen'))}>❄️</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* ==================== TAB 3: DỊCH CHUYỂN NHANH (TELEPORT) ==================== */}
            {tab === 'teleport' && onDevTeleport && (
              <>
                <section className="dev-card">
                  <div className="dev-card-title">📍 VỊ TRÍ HIỆN TẠI</div>
                  <div className="dev-answer-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <div>
                      <div style={{ fontSize: '0.84rem', color: '#fde047', fontWeight: 700 }}>
                        🗺️ {inBattle ? `Đang trong trận (Màn ${battleStageNumber})` : (SCENE_LABELS[currentScene] || currentScene)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#bae6fd' }}>
                        Tọa độ: <strong>X = {playerPosRef?.current ? playerPosRef.current.x.toFixed(1) : '--'}</strong> • <strong>Y = {playerPosRef?.current ? playerPosRef.current.y.toFixed(1) : '--'}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dev-btn dev-btn--mini"
                      onClick={() => {
                        setTpScene(currentScene || 'farm');
                        if (playerPosRef?.current) {
                          setTpX(playerPosRef.current.x.toFixed(1));
                          setTpY(playerPosRef.current.y.toFixed(1));
                        }
                      }}
                      title="Điền tọa độ hiện tại vào ô dịch chuyển bên dưới"
                    >
                      📋 Chép X,Y
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🌾 DỊCH CHUYỂN — THẾ GIỚI NÔNG TRẠI</div>
                  <div className="dev-btn-grid">
                    {TELEPORT_PRESETS.world.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        className="dev-btn"
                        onClick={() => onDevTeleport(loc)}
                      >
                        {loc.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🚪 DỊCH CHUYỂN — KHU VỰC RIÊNG</div>
                  <div className="dev-btn-grid">
                    {TELEPORT_PRESETS.scenes.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        className="dev-btn dev-btn--blue"
                        onClick={() => onDevTeleport(loc)}
                      >
                        {loc.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🎯 DỊCH CHUYỂN THEO TỌA ĐỘ TÙY CHỌN</div>
                  <select
                    className="dev-select"
                    style={{ width: '100%', marginBottom: '0.4rem' }}
                    value={tpScene}
                    onChange={(e) => setTpScene(e.target.value)}
                  >
                    <option value="farm">🌾 Nông Trại (X: 0..48, Y: 0..24)</option>
                    <option value="house">🏡 Nhà Chính (X: 0..16, Y: 0..12)</option>
                    <option value="village">🏘️ Làng Cổ (X: 0..36, Y: 0..20)</option>
                    <option value="magic">🔥 Đền Cổ Gacha (X: 0..26, Y: 0..18)</option>
                  </select>
                  <div className="dev-inline-row">
                    <input
                      type="number"
                      step="0.5"
                      className="dev-select"
                      style={{ width: '4.5rem' }}
                      value={tpX}
                      onChange={(e) => setTpX(e.target.value)}
                      placeholder="X"
                      aria-label="Tọa độ X"
                    />
                    <input
                      type="number"
                      step="0.5"
                      className="dev-select"
                      style={{ width: '4.5rem' }}
                      value={tpY}
                      onChange={(e) => setTpY(e.target.value)}
                      placeholder="Y"
                      aria-label="Tọa độ Y"
                    />
                    <button
                      type="button"
                      className="dev-btn dev-btn--green"
                      style={{ flex: 1 }}
                      onClick={() => onDevTeleport({
                        scene: tpScene,
                        x: parseFloat(tpX),
                        y: parseFloat(tpY),
                        label: `${SCENE_LABELS[tpScene] || tpScene} (${tpX}, ${tpY})`,
                      })}
                    >
                      ⚡ Dịch Chuyển
                    </button>
                  </div>
                </section>
              </>
            )}

            {/* ==================== TAB 4: TÀI KHOẢN, NÔNG TRẠI & RESET ==================== */}
            {tab === 'farm' && (
              <>
                {worldEnv && onDevWorldEnv && (
                  <section className="dev-card">
                    <div className="dev-card-title">
                      🕒 THỜI GIAN, NGÀY/ĐÊM & THỜI TIẾT
                    </div>
                    <div className="dev-answer-box" style={{ marginBottom: '0.45rem' }}>
                      <div style={{ fontSize: '0.84rem', color: '#fde047', fontWeight: 700 }}>
                        {getDayPhase(worldEnv.minutes).icon} NGÀY {worldEnv.day} • {formatGameClock(worldEnv.minutes)} ({getDayPhase(worldEnv.minutes).label})
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#bae6fd' }}>
                        {getWeatherMeta(worldEnv.weather).icon} {getWeatherMeta(worldEnv.weather).name} • Tốc độ: <strong>{worldEnv.speed === 0 ? 'Tạm dừng' : `x${worldEnv.speed}`}</strong>
                      </div>
                    </div>

                    <div className="dev-sub-label">Tua thời gian nhanh (Tốc độ đồng hồ):</div>
                    <div className="dev-chip-row">
                      {[
                        { spd: 0,  label: '⏸️ Dừng' },
                        { spd: 1,  label: '▶️ 1x' },
                        { spd: 5,  label: '⏩ 5x' },
                        { spd: 20, label: '⏩⏩ 20x' },
                        { spd: 60, label: '🚀 60x' },
                      ].map(opt => (
                        <button
                          key={opt.spd}
                          type="button"
                          className={`dev-chip ${(worldEnv.speed ?? 1) === opt.spd ? 'active' : ''}`}
                          onClick={() => onDevWorldEnv('setSpeed', opt.spd)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="dev-sub-label">Nhảy nhanh khung giờ:</div>
                    <div className="dev-chip-row">
                      <button type="button" className="dev-chip" onClick={() => onDevWorldEnv('setTime', 6 * 60 + 15)}>🌅 Bình minh</button>
                      <button type="button" className="dev-chip" onClick={() => onDevWorldEnv('setTime', 12 * 60)}>☀️ Trưa</button>
                      <button type="button" className="dev-chip" onClick={() => onDevWorldEnv('setTime', 17 * 60 + 30)}>🌇 Hoàng hôn</button>
                      <button type="button" className="dev-chip" onClick={() => onDevWorldEnv('setTime', 21 * 60 + 30)}>🌙 Ban đêm</button>
                      <button type="button" className="dev-chip" onClick={() => onDevWorldEnv('addDay')}>⏭️ +1 Ngày</button>
                    </div>

                    <div className="dev-sub-label">Thời tiết & Ngẫu nhiên tự động:</div>
                    <div className="dev-chip-row">
                      {WEATHERS.map(w => (
                        <button
                          key={w.id}
                          type="button"
                          className={`dev-chip ${worldEnv.weather === w.id ? 'active' : ''}`}
                          onClick={() => onDevWorldEnv('setWeather', w.id)}
                        >
                          {w.icon} {w.name}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="dev-chip"
                        onClick={() => onDevWorldEnv('randomWeather')}
                        title="Đổi ngay sang thời tiết ngẫu nhiên theo xác suất tự nhiên"
                      >
                        🎲 Ngẫu nhiên
                      </button>
                      <button
                        type="button"
                        className={`dev-chip ${worldEnv.autoWeather !== false ? 'active' : ''}`}
                        onClick={() => onDevWorldEnv('toggleAutoWeather')}
                        title="Tự động đổi thời tiết ngẫu nhiên sau mỗi 3.5–6.5 giờ trong game"
                      >
                        {worldEnv.autoWeather !== false ? '🔄 Auto: BẬT' : '⏹️ Auto: TẮT'}
                      </button>
                    </div>
                  </section>
                )}

                <section className="dev-card">
                  <div className="dev-card-title">⚔️ NHẢY NHANH VÀO MÀN CHIẾN ĐẤU</div>
                  <div className="dev-inline-row">
                    <select
                      className="dev-select"
                      value={selectedStage}
                      onChange={e => setSelectedStage(Number(e.target.value))}
                    >
                      {STAGES.map(s => (
                        <option key={s.id} value={s.id}>
                          Màn {s.id} — {s.tier} ({s.waves.length} Wave)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="dev-btn dev-btn--green"
                      onClick={() => onJumpStage(selectedStage)}
                    >
                      🚀 Vào Màn
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">💰 TÀI NGUYÊN & KHO ĐỒ ({snapshot.gold}G • Lv.{snapshot.level})</div>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--gold" onClick={() => onDevFarmAction('addGold', 10000)}>
                      💰 +10,000G
                    </button>
                    <button type="button" className="dev-btn dev-btn--gold" onClick={() => onDevFarmAction('setGold', 99999)}>
                      👑 Full 99,999G
                    </button>
                    <button type="button" className="dev-btn dev-btn--blue" onClick={() => onDevFarmAction('unlockAll')}>
                      🔓 Mở {STAGES.length} Màn & {ROLE_LIST.length} Role
                    </button>
                    <button type="button" className="dev-btn dev-btn--green" onClick={() => onDevFarmAction('refillInventory')}>
                      📦 Bơm Full Kho & Túi
                    </button>
                  </div>

                  <div className="dev-sub-label">Đổi Chức Vụ (Role):</div>
                  <div className="dev-chip-row">
                    {ROLE_LIST.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        className={`dev-chip ${snapshot.role === r.id ? 'active' : ''}`}
                        onClick={() => onDevRoleChange(r.id)}
                      >
                        {r.nameVi}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🏠 TRANG TRÍ NHÀ CHÍNH ({snapshot.houseDecor?.length || 0} món đã đặt)</div>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--gold" onClick={() => onDevFarmAction('giveAllDecor')}>
                      🪑 Bơm Full Nội Thất & Búa
                    </button>
                    <button type="button" className="dev-btn dev-btn--warn" onClick={() => onDevFarmAction('clearHouseDecor')}>
                      🧹 Thu Hồi Hết Nội Thất
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🌱 NÔNG TRẠI (16 Ô ĐẤT)</div>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--green" onClick={() => onDevFarmAction('instantGrow')}>
                      🌾 Chín Ngay Tất Cả
                    </button>
                    <button type="button" className="dev-btn dev-btn--warn" onClick={() => onDevFarmAction('spawnPest')}>
                      🐛 Tạo Sâu (Test Quiz)
                    </button>
                    <button type="button" className="dev-btn" onClick={() => onDevFarmAction('resetPlots')}>
                      🧹 Xóa 16 Ô Đất
                    </button>
                  </div>
                </section>

                <section className="dev-card">
                  <div className="dev-card-title">🔄 RESET TÀI KHOẢN HIỆN TẠI ({snapshot.username})</div>
                  <div className="dev-btn-grid">
                    <button type="button" className="dev-btn dev-btn--blue" onClick={() => onDevFarmAction('resetTestFull')}>
                      🔄 Reset về Full Đồ
                    </button>
                    <button type="button" className="dev-btn dev-btn--red" onClick={() => onDevFarmAction('resetNewbie')}>
                      🆕 Reset về Tân Thủ
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );

  return (
    <>
      {/* Nút nổi bật/tắt Dev Admin (luôn gọn ở góc, phím tắt F9) */}
      <button
        type="button"
        className={`dev-admin-fab ${inBattle ? 'in-battle' : ''}`}
        onClick={() => {
          if (isPopout) popoutWin.focus();
          else onToggle();
        }}
        title="Mở/Đóng công cụ Dev Admin dạng Popup / Pop-out (Phím tắt: F9)"
      >
        🛠️ DEV {isPopout ? '🪟' : (open ? '✕' : '[F9]')}
      </button>

      {isPopout ? createPortal(panelContent, popoutMount) : (open && panelContent)}
    </>
  );
}

// ============================================================================
// MobaHudOverlay.jsx — HUD MOBA Kép cho Hang Cổ Phía Bắc:
//   • PC Mode: Phong cách Liên Minh Huyền Thoại (Dock giữa đáy + Minimap góc phải)
//   • Mobile Mode: Phong cách Vương Giả Vinh Diệu (Joystick trái + Cụm chiêu hình cung phải)
//   • Hạn chế chữ tối đa: Dùng 44 SVG Icon riêng + ảnh thật của Thú Cưng & Vật Phẩm
// ============================================================================
import React, { useRef, useState, useCallback } from 'react';
import { MobaSkillIcon } from './mobaSkillIcons';
import { PET_MAP, heroSpritePath } from '../data/gameCatalog';

const MINIMAP_BG = '/assets/PixelCrawler/CustomBuildings/ancient_cave_arena_map.jpg';
const SKILL_SLOTS = ['Q', 'W', 'E', 'R'];

function renderItemOrPetIcon(iconStr, size = 22, fallback = '🧪') {
  if (typeof iconStr === 'string' && iconStr.startsWith('/')) {
    return (
      <img
        src={iconStr}
        alt=""
        draggable={false}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          imageRendering: 'pixelated',
          pointerEvents: 'none',
        }}
      />
    );
  }
  return <span style={{ fontSize: Math.round(size * 0.78), lineHeight: 1 }}>{iconStr || fallback}</span>;
}

// SVG icon nhỏ cho nút Lăn Né, Nạp Hồn, Đánh Thường
function DodgeIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M5 17C8 17 11 15 14 11L19 6M19 6H13M19 6V12" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 12H8M4 8H7" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

function ChargeIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M13 2L4 14H11L10 22L20 10H13L13 2Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function AttackSwordIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <path d="M25 5L14 16L16 18L27 7L25 5Z" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.4" />
      <path d="M11 13L19 21" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M13 19L7 25L9 27L15 21" fill="#d97706" stroke="#fef3c7" strokeWidth="1.2" />
      <path d="M7 5L14 12" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

// Mini-map chỉ hiển thị vị trí (không tương tác click/kéo để tránh cấn chuột khi giao tranh)
function MobaMinimap({ minimapData, width, height }) {
  const mapW = minimapData?.mapW || 960;
  const mapH = minimapData?.mapH || 704;
  const hero = minimapData?.hero;
  const cam = minimapData?.camRect;
  const monsters = minimapData?.monsters || [];
  const remotes = minimapData?.remotePlayers || [];

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        borderRadius: 8,
        overflow: 'hidden',
        border: '2px solid rgba(202, 165, 92, 0.85)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(0,0,0,0.6)',
        background: '#111827',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <img
        src={MINIMAP_BG}
        alt=""
        draggable={false}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.84,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Camera Viewport Box */}
      {cam && (
        <div
          style={{
            position: 'absolute',
            left: `${(cam.x / mapW) * 100}%`,
            top: `${(cam.y / mapH) * 100}%`,
            width: `${Math.min(100, (cam.w / mapW) * 100)}%`,
            height: `${Math.min(100, (cam.h / mapH) * 100)}%`,
            border: '1.5px solid rgba(255, 255, 255, 0.88)',
            background: 'rgba(255, 255, 255, 0.06)',
            pointerEvents: 'none',
            boxSizing: 'border-box',
          }}
        />
      )}

      {/* Monsters */}
      {monsters.map((m, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: `${(m.x / mapW) * 100}%`,
            top: `${(m.y / mapH) * 100}%`,
            width: m.isBoss ? 8 : 4,
            height: m.isBoss ? 8 : 4,
            borderRadius: '50%',
            background: m.isBoss ? '#f97316' : '#ef4444',
            border: m.isBoss ? '1px solid #fef08a' : 'none',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
      ))}

      {/* Remote Players */}
      {remotes.map((rp, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: `${(rp.x / mapW) * 100}%`,
            top: `${(rp.y / mapH) * 100}%`,
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: rp.isEnemy ? '#f43f5e' : '#38bdf8',
            border: '1px solid #fff',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
      ))}

      {/* Local Hero */}
      {hero && (
        <div
          style={{
            position: 'absolute',
            left: `${(hero.x / mapW) * 100}%`,
            top: `${(hero.y / mapH) * 100}%`,
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: '#22c55e',
            border: '1.5px solid #ffffff',
            boxShadow: '0 0 6px #4ade80',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

// Joystick 360° cảm ứng (Vương Giả Vinh Diệu)
function MobileJoystick({ onMove }) {
  const baseRef = useRef(null);
  const activePtrRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const maxR = 42;

  const updateFromPointer = useCallback((clientX, clientY) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy, active: true });
    if (dist > 6) {
      onMove?.(dx / maxR, dy / maxR);
    } else {
      onMove?.(0, 0);
    }
  }, [onMove]);

  const reset = useCallback(() => {
    activePtrRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove?.(0, 0);
  }, [onMove]);

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        activePtrRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePtrRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePtrRef.current !== e.pointerId) return;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        reset();
      }}
      onPointerCancel={reset}
      style={{
        width: 124,
        height: 124,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(15,23,42,0.42) 0%, rgba(15,23,42,0.72) 100%)',
        border: `2px solid ${knob.active ? 'rgba(250, 204, 21, 0.8)' : 'rgba(148, 163, 184, 0.45)'}`,
        boxShadow: 'inset 0 0 18px rgba(0,0,0,0.55)',
        position: 'relative',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 48,
          height: 48,
          borderRadius: '50%',
          transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
          background: knob.active
            ? 'radial-gradient(circle at 35% 35%, #fde047, #d97706)'
            : 'radial-gradient(circle at 35% 35%, #cbd5e1, #475569)',
          border: '2px solid rgba(255,255,255,0.85)',
          boxShadow: knob.active ? '0 0 14px rgba(250, 204, 21, 0.65)' : '0 2px 8px rgba(0,0,0,0.5)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

// Nút chiêu tròn có hỗ trợ kéo chọn hướng (Drag-to-Aim kiểu Vương Giả Vinh Diệu)
function MobileSkillCircle({ slot, sk, cd, maxCd, souls, accent, size, onCast }) {
  const ptrRef = useRef(null);
  const startRef = useRef({ x: 0, y: 0 });
  const [aim, setAim] = useState(null);

  const onCd = cd > 0.05;
  const lackSoul = souls < (sk?.cost ?? 0);
  const ready = !onCd && !lackSoul;
  const cdPct = onCd ? Math.min(100, (cd / Math.max(0.1, maxCd)) * 100) : 0;
  const isUlt = slot === 'R';

  return (
    <div
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!ready) return;
        ptrRef.current = e.pointerId;
        startRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setAim({ dx: 0, dy: 0, dragged: false });
      }}
      onPointerMove={(e) => {
        if (ptrRef.current !== e.pointerId) return;
        e.stopPropagation();
        const dx = e.clientX - startRef.current.x;
        const dy = e.clientY - startRef.current.y;
        const dist = Math.hypot(dx, dy);
        setAim({ dx, dy, dragged: dist > 14 });
      }}
      onPointerUp={(e) => {
        if (ptrRef.current !== e.pointerId) return;
        e.stopPropagation();
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        const dx = e.clientX - startRef.current.x;
        const dy = e.clientY - startRef.current.y;
        const dist = Math.hypot(dx, dy);
        ptrRef.current = null;
        setAim(null);
        if (dist > 14) {
          onCast?.(slot, { dirX: dx / dist, dirY: dy / dist });
        } else {
          onCast?.(slot, null);
        }
      }}
      onPointerCancel={() => {
        ptrRef.current = null;
        setAim(null);
      }}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        position: 'relative',
        background: 'radial-gradient(circle at 30% 25%, #1e293b, #090d16)',
        border: `${isUlt ? 3 : 2.4}px solid ${ready ? (isUlt ? '#fde047' : accent || '#caa55c') : '#64748b'}`,
        boxShadow: ready
          ? (isUlt
            ? '0 0 18px rgba(250, 204, 21, 0.65), inset 0 1px 2px rgba(255,255,255,0.35)'
            : '0 4px 14px rgba(0,0,0,0.65), inset 0 1px 2px rgba(255,255,255,0.28)')
          : '0 2px 6px rgba(0,0,0,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: ready ? 'pointer' : 'not-allowed',
        touchAction: 'none',
        userSelect: 'none',
        overflow: 'visible',
      }}
    >
      <div
        style={{
          width: Math.round(size - 6),
          height: Math.round(size - 6),
          borderRadius: '50%',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          filter: onCd ? 'brightness(0.45)' : (lackSoul ? 'brightness(0.72) saturate(0.85)' : 'none'),
        }}
      >
        <MobaSkillIcon skillId={sk?.id} size={Math.round(size - 4)} />
      </div>

      {/* Cooldown overlay */}
      {onCd && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: `conic-gradient(rgba(0,0,0,0.78) ${cdPct}%, transparent 0)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fef08a',
            fontSize: '0.88rem',
            fontWeight: 900,
            textShadow: '0 1px 3px #000',
            pointerEvents: 'none',
          }}
        >
          {cd >= 1 ? Math.ceil(cd) : cd.toFixed(1)}
        </div>
      )}

      {/* Soul cost tiny dot */}
      {(sk?.cost ?? 0) > 0 && !onCd && (
        <span
          style={{
            position: 'absolute',
            bottom: -3,
            right: -2,
            background: lackSoul ? '#7f1d1d' : '#0f172a',
            border: `1px solid ${lackSoul ? '#ef4444' : '#38bdf8'}`,
            color: lackSoul ? '#fca5a5' : '#7dd3fc',
            fontSize: '0.62rem',
            fontWeight: 800,
            padding: '0 4px',
            borderRadius: 99,
            lineHeight: '13px',
            pointerEvents: 'none',
          }}
        >
          {sk.cost}
        </span>
      )}

      {/* Key label */}
      <span
        style={{
          position: 'absolute',
          top: -4,
          left: -2,
          background: isUlt ? '#ca8a04' : '#1e293b',
          border: '1px solid rgba(255,255,255,0.45)',
          color: '#fff',
          fontSize: '0.6rem',
          fontWeight: 900,
          width: 16,
          height: 16,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        {{ Q: '1', W: '2', E: '3', R: '4' }[slot] || slot}
      </span>

      {/* Drag-to-aim arrow preview */}
      {aim?.dragged && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 34,
            height: 4,
            background: '#fde047',
            borderRadius: 99,
            transformOrigin: '0% 50%',
            transform: `translate(0, -50%) rotate(${Math.atan2(aim.dy, aim.dx)}rad)`,
            boxShadow: '0 0 8px #facc15',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

export default function MobaHudOverlay({
  hud,
  activeKit,
  earned,
  mpMode,
  initialPet,
  supportSlots = [],
  controlMode = 'wasd',
  onToggleControlMode,
  hudLayout = 'pc',
  onToggleHudLayout,
  camLocked = true,
  onToggleCamLock,
  bannerMsg = '',
  trainingMode = false,
  onTriggerSkill,
  onBasicAttack,
  onDodge,
  onPetSkill,
  onUseSupportItem,
  onOpenCharge,
  onExit,
  onJoystickMove,
  onMinimapClick,
}) {
  const [hoveredTip, setHoveredTip] = useState(null);

  const hpPct = Math.max(0, Math.min(100, ((hud.hp || 0) / Math.max(1, hud.maxHp || 1)) * 100));
  const shieldPct = Math.max(0, Math.min(100, ((hud.shieldHp || 0) / Math.max(1, hud.maxHp || 1)) * 100));
  const soulPct = Math.max(0, Math.min(100, ((hud.souls || 0) / Math.max(1, hud.maxSouls || 100)) * 100));
  const petDef = initialPet ? PET_MAP[initialPet] : null;
  const skillCds = hud.skillCds || { Q: hud.skillQCd || 0, W: 0, E: 0, R: hud.ultCd || 0 };
  const skillMaxCds = hud.skillMaxCds || {
    Q: activeKit?.skills?.Q?.cooldown || 5,
    W: activeKit?.skills?.W?.cooldown || 8,
    E: activeKit?.skills?.E?.cooldown || 10,
    R: activeKit?.skills?.R?.cooldown || 15,
  };
  const dodgeCd = hud.battleCombat?.dodgeCd || 0;
  const petCd = hud.petCd || 0;

  // Status icons chip list (chỉ icon + giây, không chữ dài)
  const statusChips = [];
  if (hud.statuses?.stun > 0) statusChips.push({ ic: '💫', sec: hud.statuses.stun, bg: '#854d0e' });
  if (hud.statuses?.root > 0) statusChips.push({ ic: '🌿', sec: hud.statuses.root, bg: '#14532d' });
  if (hud.statuses?.burn > 0) statusChips.push({ ic: '🔥', sec: hud.statuses.burn, bg: '#7c2d12' });
  if (hud.statuses?.corrode > 0) statusChips.push({ ic: '☣️', sec: hud.statuses.corrode, bg: '#365314' });
  if (hud.statuses?.slow > 0) statusChips.push({ ic: '❄️', sec: hud.statuses.slow, bg: '#0c4a6e' });
  if (hud.statuses?.ccImmune > 0) statusChips.push({ ic: '✨', sec: hud.statuses.ccImmune, bg: '#713f12' });

  const topOffset = trainingMode ? 44 : 10;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 20,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* ==================== TOP-CENTER COMPACT SCOREBOARD ==================== */}
      <div
        style={{
          position: 'absolute',
          top: topOffset,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '4px 14px',
            borderRadius: 99,
            background: 'rgba(11, 15, 25, 0.84)',
            border: '1.5px solid rgba(202, 165, 92, 0.72)',
            boxShadow: '0 4px 14px rgba(0,0,0,0.55)',
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 800,
          }}
        >
          {mpMode === 'pvp' ? (
            <span style={{ color: '#fb7185' }}>⚔️ PVP</span>
          ) : mpMode === 'training' ? (
            <span style={{ color: '#fbbf24' }}>🎯 TẬP</span>
          ) : (
            <span style={{ color: '#fde047' }}>
              ⚔️ {hud.wave}/{hud.totalWaves} • 👹 {hud.remainingMonsters}
            </span>
          )}
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ color: '#fde047' }}>🪙 {earned?.gold || 0}</span>
          <span style={{ color: '#93c5fd' }}>⭐ {earned?.exp || 0}</span>
          {statusChips.map((s, idx) => (
            <span
              key={idx}
              style={{
                background: s.bg,
                padding: '1px 5px',
                borderRadius: 6,
                fontSize: '0.7rem',
                color: '#fff',
              }}
            >
              {s.ic}{s.sec}s
            </span>
          ))}
        </div>

        {/* Toast gọn nhẹ (không chiếm thanh gỗ dày) */}
        {bannerMsg && (
          <div
            style={{
              background: 'rgba(11, 15, 25, 0.72)',
              color: '#fef08a',
              fontSize: '0.72rem',
              fontWeight: 600,
              padding: '2px 10px',
              borderRadius: 99,
              maxWidth: 'min(480px, 76vw)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              border: '1px solid rgba(202, 165, 92, 0.32)',
            }}
          >
            {bannerMsg}
          </div>
        )}
      </div>

      {/* ==================== TOP-RIGHT ICON CONTROLS ==================== */}
      <div
        style={{
          position: 'absolute',
          top: topOffset,
          right: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          pointerEvents: 'auto',
        }}
      >
        {hudLayout === 'pc' && (
          <button
            type="button"
            onClick={onToggleCamLock}
            title={camLocked ? 'Camera đang KHÓA theo tướng [Y] — Bấm để mở khóa lia map' : 'Camera TỰ DO [Y] — Bấm để khóa lại vào tướng'}
            style={{
              ...topIconBtnStyle,
              borderColor: camLocked ? '#22c55e' : '#f59e0b',
            }}
          >
            {camLocked ? '🔒' : '🔓'}
          </button>
        )}

        <button
          type="button"
          onClick={onExit}
          title="Rời Hang Cổ [ESC]"
          style={{ ...topIconBtnStyle, background: 'rgba(127, 29, 29, 0.88)', borderColor: '#f87171' }}
        >
          🚪
        </button>
      </div>

      {/* ==================== PC MODE: LEAGUE OF LEGENDS HUD ==================== */}
      {hudLayout === 'pc' && (
        <>
          {/* Hover Tooltip nổi ngay trên Dock */}
          {hoveredTip && (
            <div
              style={{
                position: 'absolute',
                bottom: 126,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 'min(320px, 84vw)',
                background: 'rgba(9, 13, 22, 0.95)',
                border: '1.5px solid #caa55c',
                borderRadius: 8,
                padding: '8px 12px',
                color: '#f1f5f9',
                boxShadow: '0 8px 24px rgba(0,0,0,0.75)',
                pointerEvents: 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <strong style={{ color: '#fde047', fontSize: '0.84rem' }}>{hoveredTip.title}</strong>
                {hoveredTip.meta && (
                  <span style={{ fontSize: '0.7rem', color: '#7dd3fc', fontWeight: 700 }}>{hoveredTip.meta}</span>
                )}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.35 }}>{hoveredTip.desc}</div>
            </div>
          )}

          {/* Bottom-Center LoL Floating Dock */}
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'flex-end',
              gap: 10,
              padding: '8px 12px',
              borderRadius: 12,
              background: 'linear-gradient(180deg, rgba(14, 21, 34, 0.94) 0%, rgba(8, 12, 20, 0.97) 100%)',
              border: '2px solid rgba(202, 165, 92, 0.85)',
              boxShadow: '0 8px 28px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.12)',
              pointerEvents: 'auto',
              userSelect: 'none',
            }}
          >
            {/* Hero Portrait Circle + Passive */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
              <div
                onMouseEnter={() => setHoveredTip({
                  title: activeKit?.meta?.nameVi || hud.roleId,
                  meta: activeKit?.style === 'ranged' ? 'Tầm xa' : 'Cận chiến',
                  desc: activeKit?.meta?.skillShort || '',
                })}
                onMouseLeave={() => setHoveredTip(null)}
                style={{
                  width: 66,
                  height: 66,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #1e293b 0%, #090d16 100%)',
                  border: `2.5px solid ${activeKit?.accent || '#caa55c'}`,
                  boxShadow: 'inset 0 0 10px rgba(0,0,0,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <img
                  src={heroSpritePath(hud.roleId, 'south')}
                  alt=""
                  draggable={false}
                  style={{ width: 52, height: 52, objectFit: 'contain', imageRendering: 'pixelated' }}
                />
                {hud.shieldHp > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'rgba(14, 165, 233, 0.9)',
                      color: '#fff',
                      fontSize: '0.62rem',
                      fontWeight: 900,
                      padding: '0 5px',
                      borderRadius: 99,
                    }}
                  >
                    🛡️{hud.shieldHp}
                  </span>
                )}
              </div>

              {/* Passive small square */}
              {activeKit?.passive && (
                <div
                  onMouseEnter={() => setHoveredTip({
                    title: `Nội tại: ${activeKit.passive.nameVi}`,
                    meta: 'Bị động',
                    desc: activeKit.passive.desc,
                  })}
                  onMouseLeave={() => setHoveredTip(null)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: hud.passiveReady ? 'rgba(250, 204, 21, 0.25)' : 'rgba(15, 23, 42, 0.9)',
                    border: `1.5px solid ${hud.passiveReady ? '#fde047' : '#64748b'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.95rem',
                    cursor: 'help',
                    marginBottom: 4,
                  }}
                >
                  {activeKit.passive.icon}
                </div>
              )}
            </div>

            {/* Center: 4 Skill Icons (Q W E R) + HP/Souls Bars */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {SKILL_SLOTS.map((slot, idx) => {
                  const sk = activeKit?.skills?.[slot];
                  const cd = skillCds[slot] || 0;
                  const maxCd = skillMaxCds[slot] || sk?.cooldown || 6;
                  const onCd = cd > 0.05;
                  const lackSoul = (hud.souls || 0) < (sk?.cost ?? 0);
                  const ready = !onCd && !lackSoul;
                  const cdPct = onCd ? Math.min(100, (cd / Math.max(0.1, maxCd)) * 100) : 0;
                  const isUlt = slot === 'R';
                  const keyHint = controlMode === 'wasd' ? (['1', '2', '3', '4'][idx]) : slot;

                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onTriggerSkill?.(slot, null)}
                      onMouseEnter={() => sk && setHoveredTip({
                        title: `[${keyHint}] ${sk.nameVi}`,
                        meta: `${sk.cost}⚡ • ${sk.cooldown}s`,
                        desc: sk.desc,
                      })}
                      onMouseLeave={() => setHoveredTip(null)}
                      style={{
                        width: isUlt ? 58 : 54,
                        height: isUlt ? 58 : 54,
                        padding: 2,
                        borderRadius: 10,
                        position: 'relative',
                        background: ready
                          ? (isUlt
                            ? 'linear-gradient(145deg, #fde047 0%, #b45309 50%, #facc15 100%)'
                            : 'linear-gradient(145deg, #e2c278 0%, #7a5c2a 55%, #caa55c 100%)')
                          : 'linear-gradient(145deg, #475569 0%, #1e293b 100%)',
                        border: 'none',
                        boxShadow: ready
                          ? (isUlt
                            ? '0 0 16px rgba(250, 204, 21, 0.55), 0 4px 10px rgba(0,0,0,0.6)'
                            : '0 4px 10px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.35)')
                          : '0 2px 6px rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: ready ? 'pointer' : 'not-allowed',
                        overflow: 'hidden',
                        transition: 'transform 0.1s ease, filter 0.12s ease',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          borderRadius: 8,
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          filter: onCd ? 'brightness(0.45)' : (lackSoul ? 'brightness(0.72) saturate(0.85)' : 'none'),
                        }}
                      >
                        <MobaSkillIcon skillId={sk?.id} size={isUlt ? 54 : 50} />
                      </div>

                      {/* Radial/Curtain Cooldown */}
                      {onCd && (
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: `conic-gradient(rgba(0,0,0,0.82) ${cdPct}%, transparent 0)`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fef08a',
                            fontSize: '0.95rem',
                            fontWeight: 900,
                            textShadow: '0 1px 4px #000',
                          }}
                        >
                          {cd >= 1 ? Math.ceil(cd) : cd.toFixed(1)}
                        </div>
                      )}

                      {/* Key Badge */}
                      <span
                        style={{
                          position: 'absolute',
                          top: 2,
                          left: 2,
                          background: isUlt ? '#b45309' : 'rgba(15, 23, 42, 0.92)',
                          color: '#fff',
                          fontSize: '0.62rem',
                          fontWeight: 900,
                          padding: '0 4px',
                          borderRadius: 4,
                          border: '1px solid rgba(255,255,255,0.28)',
                          lineHeight: '14px',
                        }}
                      >
                        {keyHint}
                      </span>

                      {/* Soul Cost Badge */}
                      {(sk?.cost ?? 0) > 0 && !onCd && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: 2,
                            right: 2,
                            background: lackSoul ? 'rgba(127, 29, 29, 0.95)' : 'rgba(12, 74, 110, 0.92)',
                            color: lackSoul ? '#fca5a5' : '#bae6fd',
                            fontSize: '0.6rem',
                            fontWeight: 800,
                            padding: '0 4px',
                            borderRadius: 4,
                            lineHeight: '13px',
                          }}
                        >
                          {sk.cost}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* HP & Souls Bars (LoL classic double bar) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ height: 14, background: '#1c0f13', border: '1px solid #475569', borderRadius: 4, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ width: `${hpPct}%`, height: '100%', background: 'linear-gradient(90deg, #16a34a, #22c55e)', transition: 'width 0.12s' }} />
                  {shieldPct > 0 && (
                    <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${Math.min(100, shieldPct)}%`, background: 'rgba(226, 232, 240, 0.65)' }} />
                  )}
                  <span style={{ position: 'absolute', inset: 0, fontSize: '0.66rem', fontWeight: 800, color: '#fff', textAlign: 'center', lineHeight: '12px', textShadow: '0 1px 2px #000' }}>
                    {Math.round(hud.hp)} / {Math.round(hud.maxHp)}
                  </span>
                </div>
                <div style={{ height: 11, background: '#0c192c', border: '1px solid #334155', borderRadius: 4, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ width: `${soulPct}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7, #38bdf8)', transition: 'width 0.12s' }} />
                  <span style={{ position: 'absolute', inset: 0, fontSize: '0.6rem', fontWeight: 800, color: '#e0f2fe', textAlign: 'center', lineHeight: '9px', textShadow: '0 1px 2px #000' }}>
                    {Math.floor(hud.souls)} / {hud.maxSouls}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: 2×3 Utility & Item Icon Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 36px)', gap: 5 }}>
              {/* Pet [F] */}
              <button
                type="button"
                onClick={onPetSkill}
                disabled={!petDef}
                onMouseEnter={() => petDef && setHoveredTip({
                  title: `[F] ${petDef.nameVi}`,
                  meta: petCd > 0 ? `${petCd.toFixed(1)}s` : 'Sẵn sàng',
                  desc: 'Hồi máu & tấn công AOE xung quanh.',
                })}
                onMouseLeave={() => setHoveredTip(null)}
                style={{
                  ...miniSlotStyle,
                  borderColor: petDef && petCd <= 0.05 ? '#facc15' : '#475569',
                  opacity: petDef ? (petCd <= 0.05 ? 1 : 0.6) : 0.35,
                }}
              >
                {petDef ? renderItemOrPetIcon(petDef.icon, 24, '🐾') : <span style={{ fontSize: 14 }}>🐾</span>}
                <span style={miniKeyBadge}>F</span>
                {petCd > 0.05 && <span style={miniCdOverlay}>{Math.ceil(petCd)}</span>}
              </button>

              {/* Dodge [Spc] */}
              <button
                type="button"
                onClick={onDodge}
                onMouseEnter={() => setHoveredTip({
                  title: '[Space] Lăn Né',
                  meta: dodgeCd > 0 ? `${dodgeCd.toFixed(1)}s` : 'Sẵn sàng',
                  desc: 'Lăn nhanh né đòn & tạm bất tử.',
                })}
                onMouseLeave={() => setHoveredTip(null)}
                style={{
                  ...miniSlotStyle,
                  borderColor: dodgeCd <= 0.05 ? '#38bdf8' : '#475569',
                  opacity: dodgeCd <= 0.05 ? 1 : 0.6,
                }}
              >
                <DodgeIcon size={20} />
                <span style={miniKeyBadge}>Sp</span>
                {dodgeCd > 0.05 && <span style={miniCdOverlay}>{dodgeCd.toFixed(1)}</span>}
              </button>

              {/* Vocab Charge [G] */}
              <button
                type="button"
                onClick={onOpenCharge}
                onMouseEnter={() => setHoveredTip({
                  title: '[G] Nạp Linh Hồn',
                  meta: 'Từ vựng',
                  desc: 'Giải nhanh 1 từ vựng để hồi +50⚡ & hồi máu!',
                })}
                onMouseLeave={() => setHoveredTip(null)}
                style={{ ...miniSlotStyle, borderColor: '#38bdf8' }}
              >
                <ChargeIcon size={19} />
                <span style={miniKeyBadge}>G</span>
              </button>

              {/* 3 Support Items [5][6][7] */}
              {[0, 1, 2].map((idx) => {
                const slot = supportSlots[idx];
                const hasItem = slot && slot.qty > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!hasItem}
                    onClick={() => onUseSupportItem?.(idx)}
                    onMouseEnter={() => slot && setHoveredTip({
                      title: `[${idx + 5}] ${slot.nameVi}`,
                      meta: `x${slot.qty}`,
                      desc: slot.descVi || 'Vật phẩm hỗ trợ chiến đấu.',
                    })}
                    onMouseLeave={() => setHoveredTip(null)}
                    style={{
                      ...miniSlotStyle,
                      borderColor: hasItem ? '#caa55c' : '#334155',
                      opacity: hasItem ? 1 : 0.35,
                    }}
                  >
                    {slot ? renderItemOrPetIcon(slot.icon, 22, '🧪') : <span style={{ fontSize: 11, color: '#475569' }}>—</span>}
                    <span style={miniKeyBadge}>{idx + 5}</span>
                    {hasItem && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 1,
                          right: 2,
                          fontSize: '0.58rem',
                          fontWeight: 900,
                          color: '#fef08a',
                          textShadow: '0 1px 2px #000',
                        }}
                      >
                        {slot.qty}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-Right Live Minimap (chỉ xem, không bắt click) */}
          <div style={{ position: 'absolute', bottom: 10, right: 10, pointerEvents: 'none' }}>
            <MobaMinimap
              minimapData={hud.minimapData}
              width={168}
              height={124}
            />
          </div>
        </>
      )}

      {/* ==================== MOBILE MODE: HONOR OF KINGS HUD ==================== */}
      {hudLayout === 'mobile' && (
        <>
          {/* Top-Left Mini-Radar + Compact HP/Souls */}
          <div
            style={{
              position: 'absolute',
              top: topOffset,
              left: 10,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              pointerEvents: 'none',
            }}
          >
            <MobaMinimap
              minimapData={hud.minimapData}
              width={116}
              height={86}
            />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                padding: '5px 8px',
                borderRadius: 8,
                background: 'rgba(11, 15, 25, 0.84)',
                border: '1.5px solid rgba(202, 165, 92, 0.65)',
                width: 112,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <img
                  src={heroSpritePath(hud.roleId, 'south')}
                  alt=""
                  style={{ width: 22, height: 22, imageRendering: 'pixelated' }}
                />
                <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#fef08a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeKit?.meta?.nameVi}
                </span>
              </div>
              <div style={{ height: 9, background: '#1c0f13', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${hpPct}%`, height: '100%', background: '#22c55e' }} />
              </div>
              <div style={{ height: 7, background: '#0c192c', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${soulPct}%`, height: '100%', background: '#38bdf8' }} />
              </div>
            </div>
          </div>

          {/* Bottom-Left 360° Virtual Joystick */}
          <div style={{ position: 'absolute', bottom: 22, left: 22, pointerEvents: 'auto' }}>
            <MobileJoystick onMove={onJoystickMove} />
          </div>

          {/* Bottom-Right Arc Skill Cluster (Honor of Kings) */}
          <div
            style={{
              position: 'absolute',
              bottom: 18,
              right: 18,
              width: 230,
              height: 230,
              pointerEvents: 'none',
            }}
          >
            {/* Large Attack Button at bottom-right anchor */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onBasicAttack?.();
              }}
              style={{
                position: 'absolute',
                right: 6,
                bottom: 6,
                width: 78,
                height: 78,
                borderRadius: '50%',
                background: 'radial-gradient(circle at 35% 30%, #ca8a04, #713f12)',
                border: '3px solid #fef08a',
                boxShadow: '0 0 18px rgba(250, 204, 21, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'auto',
                touchAction: 'none',
                cursor: 'pointer',
              }}
            >
              <AttackSwordIcon size={38} />
            </button>

            {/* Curved Arc: Q (left), W (upper-left), E (upper-mid), R (top) */}
            {[
              { slot: 'Q', right: 112, bottom: 10, size: 54 },
              { slot: 'W', right: 98, bottom: 78, size: 54 },
              { slot: 'E', right: 56, bottom: 132, size: 54 },
              { slot: 'R', right: 4, bottom: 158, size: 58 },
            ].map((cfg) => (
              <div
                key={cfg.slot}
                style={{
                  position: 'absolute',
                  right: cfg.right,
                  bottom: cfg.bottom,
                  pointerEvents: 'auto',
                }}
              >
                <MobileSkillCircle
                  slot={cfg.slot}
                  sk={activeKit?.skills?.[cfg.slot]}
                  cd={skillCds[cfg.slot] || 0}
                  maxCd={skillMaxCds[cfg.slot] || 6}
                  souls={hud.souls || 0}
                  accent={activeKit?.accent}
                  size={cfg.size}
                  onCast={onTriggerSkill}
                />
              </div>
            ))}

            {/* Side Utility Circles: Dodge, Pet, Charge + 3 Support Items */}
            <div
              style={{
                position: 'absolute',
                right: 176,
                bottom: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                pointerEvents: 'auto',
              }}
            >
              <button
                type="button"
                onPointerDown={(e) => { e.stopPropagation(); onDodge?.(); }}
                style={{ ...mobileMiniCircle, borderColor: dodgeCd <= 0.05 ? '#38bdf8' : '#475569' }}
              >
                <DodgeIcon size={20} />
              </button>
              {petDef && (
                <button
                  type="button"
                  onPointerDown={(e) => { e.stopPropagation(); onPetSkill?.(); }}
                  style={{ ...mobileMiniCircle, borderColor: petCd <= 0.05 ? '#facc15' : '#475569' }}
                >
                  {renderItemOrPetIcon(petDef.icon, 24, '🐾')}
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => { e.stopPropagation(); onOpenCharge?.(); }}
                style={{ ...mobileMiniCircle, borderColor: '#38bdf8' }}
              >
                <ChargeIcon size={18} />
              </button>
            </div>

            {/* Support Items small row above joystick/left of arc */}
            {supportSlots.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  right: 164,
                  bottom: 146,
                  display: 'flex',
                  gap: 6,
                  pointerEvents: 'auto',
                }}
              >
                {supportSlots.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={slot.qty <= 0}
                    onPointerDown={(e) => { e.stopPropagation(); onUseSupportItem?.(idx); }}
                    style={{
                      ...mobileMiniCircle,
                      width: 34,
                      height: 34,
                      borderColor: slot.qty > 0 ? '#caa55c' : '#334155',
                      opacity: slot.qty > 0 ? 1 : 0.4,
                    }}
                  >
                    {renderItemOrPetIcon(slot.icon, 20, '🧪')}
                    <span style={{ position: 'absolute', bottom: -2, right: 0, fontSize: '0.58rem', fontWeight: 900, color: '#fef08a', textShadow: '0 1px 2px #000' }}>
                      {slot.qty}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const topIconBtnStyle = {
  width: 34,
  height: 34,
  borderRadius: 8,
  background: 'rgba(11, 15, 25, 0.86)',
  border: '1.5px solid rgba(202, 165, 92, 0.72)',
  color: '#fff',
  fontSize: '0.95rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
};

const miniSlotStyle = {
  width: 36,
  height: 36,
  borderRadius: 6,
  background: 'rgba(15, 23, 42, 0.92)',
  border: '1.5px solid #475569',
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
  cursor: 'pointer',
  overflow: 'hidden',
};

const miniKeyBadge = {
  position: 'absolute',
  top: 1,
  left: 2,
  fontSize: '0.52rem',
  fontWeight: 900,
  color: '#cbd5e1',
  textShadow: '0 1px 2px #000',
  pointerEvents: 'none',
};

const miniCdOverlay = {
  position: 'absolute',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.72)',
  color: '#fef08a',
  fontSize: '0.72rem',
  fontWeight: 900,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const mobileMiniCircle = {
  width: 40,
  height: 40,
  borderRadius: '50%',
  background: 'rgba(15, 23, 42, 0.88)',
  border: '2px solid #64748b',
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
  cursor: 'pointer',
  touchAction: 'none',
};

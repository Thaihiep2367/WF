import React, { useEffect, useState } from 'react';
import { GTA_CHEAT_CODES } from '../game/cheatCodes';

/**
 * Hiển thị:
 * 1) Banner kiểu GTA 5 "CHEAT ACTIVATED" góc trên trái
 * 2) Hiệu ứng hình ảnh vui (Mưa Mèo/Cún, Mưa Xu Vàng, Pháo Hoa Co-op PIXELPARTY)
 * 3) Console nhập mã bí mật (phím ~ hoặc nút trên Mobile)
 */
export default function CheatOverlayFx({
  banner,
  consoleOpen,
  onCloseConsole,
  onSubmitCode,
  activeFx, // null | { type: 'cat_rain' | 'gold_rain' | 'party_fx', key, actorName? }
  activeCheats = {}, // { speed, moonjump, bigHead, tinyHero, konami }
}) {
  const [inputCode, setInputCode] = useState('');
  const [drops, setDrops] = useState([]);

  useEffect(() => {
    if (!activeFx) {
      setDrops([]);
      return;
    }
    const icons = activeFx.type === 'cat_rain'
      ? ['🐱', '🐶', '🐾', '🐈', '🐕']
      : activeFx.type === 'gold_rain'
        ? ['🪙', '💰', '✨', '⭐']
        : ['🎆', '🎇', '🎉', '✨', '🎊', '🔥'];
    const arr = Array.from({ length: 28 }, (_, i) => ({
      id: `${activeFx.key}-${i}`,
      icon: icons[i % icons.length],
      left: Math.round((i * 3.7 + (i % 5) * 4) % 96) + 2,
      delay: ((i * 0.14) % 2.2).toFixed(2),
      duration: (2.2 + (i % 4) * 0.55).toFixed(2),
      size: 20 + (i % 4) * 7,
    }));
    setDrops(arr);
  }, [activeFx]);

  const activeTags = Object.entries(activeCheats)
    .filter(([, v]) => Boolean(v))
    .map(([k]) => k);

  return (
    <>
      {/* GTA 5 Style Banner */}
      {banner && (
        <div
          key={banner.key}
          style={{
            position: 'fixed',
            top: 64,
            left: 16,
            zIndex: 18500,
            minWidth: 250,
            maxWidth: 360,
            padding: '10px 14px',
            background: banner.isError ? 'rgba(127,29,29,0.94)' : 'rgba(15,23,42,0.94)',
            borderLeft: `5px solid ${banner.isError ? '#ef4444' : '#facc15'}`,
            borderRadius: 6,
            boxShadow: '0 8px 26px rgba(0,0,0,0.65)',
            color: '#f8fafc',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1.4, color: banner.isError ? '#fca5a5' : '#facc15', textTransform: 'uppercase' }}>
            {banner.isError ? 'CHEAT DENIED' : '★ CHEAT ACTIVATED ★'}
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, marginTop: 2 }}>{banner.title}</div>
          {banner.subtitle && <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>{banner.subtitle}</div>}
        </div>
      )}

      {/* Active Fun Cheat Badges */}
      {activeTags.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 52,
            left: 14,
            zIndex: 1200,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            pointerEvents: 'none',
          }}
        >
          {activeCheats.speed && <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(14,165,233,0.85)', color: '#fff', fontSize: 10, fontWeight: 800 }}>⚡ SPEED x1.5</span>}
          {activeCheats.moonjump && <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(168,85,247,0.85)', color: '#fff', fontSize: 10, fontWeight: 800 }}>🌙 MOONJUMP</span>}
          {activeCheats.bigHead && <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(245,158,11,0.85)', color: '#fff', fontSize: 10, fontWeight: 800 }}>🎈 BIGHEAD</span>}
          {activeCheats.tinyHero && <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(16,185,129,0.85)', color: '#fff', fontSize: 10, fontWeight: 800 }}>🐜 TINYHERO</span>}
          {activeCheats.konami && <span style={{ padding: '2px 7px', borderRadius: 6, background: 'linear-gradient(90deg,#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7)', color: '#fff', fontSize: 10, fontWeight: 900 }}>🌈 KONAMI AURA</span>}
        </div>
      )}

      {/* Particle Rain / Fireworks Overlay */}
      {activeFx && drops.length > 0 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 17000,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          <style>{`
            @keyframes wfCheatDrop {
              0% { transform: translateY(-60px) rotate(0deg) scale(0.9); opacity: 0; }
              12% { opacity: 1; }
              85% { opacity: 1; }
              100% { transform: translateY(105vh) rotate(360deg) scale(1.1); opacity: 0; }
            }
          `}</style>
          {activeFx.actorName && (
            <div
              style={{
                position: 'absolute',
                top: 90,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '6px 16px',
                borderRadius: 999,
                background: 'rgba(15,23,42,0.88)',
                border: '2px solid #facc15',
                color: '#fef08a',
                fontWeight: 900,
                fontSize: 13,
              }}
            >
              🎉 {activeFx.actorName} đã kích hoạt {activeFx.label || activeFx.type}!
            </div>
          )}
          {drops.map(d => (
            <span
              key={d.id}
              style={{
                position: 'absolute',
                top: 0,
                left: `${d.left}%`,
                fontSize: d.size,
                animation: `wfCheatDrop ${d.duration}s linear ${d.delay}s infinite`,
              }}
            >
              {d.icon}
            </span>
          ))}
        </div>
      )}

      {/* Cheat Console Modal (~ key or Mobile button) */}
      {consoleOpen && (
        <div
          onClick={onCloseConsole}
          onKeyDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 19000,
            background: 'rgba(2,6,23,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(480px, 95vw)',
              maxHeight: '82vh',
              overflowY: 'auto',
              background: '#0f172a',
              border: '2px solid #facc15',
              borderRadius: 12,
              padding: 14,
              color: '#f8fafc',
              boxShadow: '0 14px 40px rgba(0,0,0,0.75)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: 15, color: '#facc15' }}>🎮 CODE CHEAT CONSOLE</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Gõ trực tiếp trên bàn phím ngoài game hoặc bấm phím `~` để mở. Mã lợi thế sẽ gắn cờ UsedCheat (loại khỏi BXH).</div>
              </div>
              <button
                type="button"
                onClick={onCloseConsole}
                style={{ background: '#ef4444', border: 'none', color: '#fff', borderRadius: 6, padding: '3px 9px', fontWeight: 800, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inputCode.trim()) return;
                onSubmitCode?.(inputCode.trim().toUpperCase());
                setInputCode('');
              }}
              style={{ display: 'flex', gap: 6, marginBottom: 12 }}
            >
              <input
                type="text"
                autoFocus
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="Nhập mã cheat (VD: RAINMAKER, CATRAIN, PIXELPARTY...)"
                style={{
                  flex: 1,
                  background: '#1e293b',
                  border: '1px solid #facc15',
                  borderRadius: 7,
                  color: '#fff',
                  padding: '7px 10px',
                  fontSize: 13,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                style={{
                  background: '#facc15',
                  color: '#0f172a',
                  border: 'none',
                  borderRadius: 7,
                  padding: '7px 14px',
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                KÍCH HOẠT
              </button>
            </form>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 6 }}>
              {GTA_CHEAT_CODES.map(c => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => onSubmitCode?.(c.code)}
                  style={{
                    textAlign: 'left',
                    padding: '6px 8px',
                    borderRadius: 7,
                    border: '1px solid rgba(148,163,184,0.28)',
                    background: 'rgba(30,41,59,0.85)',
                    color: '#e2e8f0',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: 12, color: '#fde047' }}>{c.label}</div>
                  <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{c.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

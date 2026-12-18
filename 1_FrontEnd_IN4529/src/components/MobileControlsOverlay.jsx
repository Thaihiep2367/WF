// ============================================================================
// MobileControlsOverlay.jsx — Floating Virtual Joystick (Theo Trỏ Tay Người Chơi!)
// - Chạm & kéo bất kỳ đâu nửa trái màn hình -> vòng Joystick tự xuất hiện ngay dưới ngón tay!
// - Kéo đi xa hơn bán kính -> tâm Joystick mềm mại bám theo ngón tay (chuẩn Liên Quân / RPG Mobile)
// - Chạm nhanh (<10px không kéo) -> tự chuyển tiếp thành click vào ô đất / NPC phía dưới!
// - Bên phải: Nút ⚡ DÙNG [E] & 🔄 XOAY [R] (khi cầm nội thất trong nhà)
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { soundFx } from '../game/soundFx';

const MAX_RADIUS = 42;
const DEADZONE = 10;
const FOLLOW_THRESHOLD = 58; // Kéo vượt ngưỡng này tâm vòng tròn sẽ trượt nhẹ theo ngón tay

export default function MobileControlsOverlay({
  keysRef,
  onInteract,
  onCanvasTap,
  showRotate = false,
  onRotate,
}) {
  const pointerIdRef = useRef(null);
  const originRef = useRef({ x: 0, y: 0 });
  const downPosRef = useRef({ x: 0, y: 0, time: 0 });
  const draggedRef = useRef(false);

  const [stick, setStick] = useState({
    active: false,
    baseX: 0,
    baseY: 0,
    knobX: 0,
    knobY: 0,
  });

  const clearMoveKeys = () => {
    const ks = keysRef?.current;
    if (!ks) return;
    ks.delete('KeyW');
    ks.delete('KeyS');
    ks.delete('KeyA');
    ks.delete('KeyD');
  };

  const applyVector = (clientX, clientY) => {
    if (!keysRef?.current) return;
    let ox = originRef.current.x;
    let oy = originRef.current.y;
    let dx = clientX - ox;
    let dy = clientY - oy;
    let dist = Math.hypot(dx, dy);

    if (Math.hypot(clientX - downPosRef.current.x, clientY - downPosRef.current.y) > DEADZONE) {
      draggedRef.current = true;
    }

    // Nếu người chơi kéo quá xa khỏi tâm -> tâm Joystick nhẹ nhàng trượt bám theo ngón tay
    if (dist > FOLLOW_THRESHOLD) {
      const pull = dist - FOLLOW_THRESHOLD;
      const ux = dx / dist;
      const uy = dy / dist;
      ox = Math.max(54, Math.min(window.innerWidth * 0.65, ox + ux * pull));
      oy = Math.max(70, Math.min(window.innerHeight - 54, oy + uy * pull));
      originRef.current = { x: ox, y: oy };
      dx = clientX - ox;
      dy = clientY - oy;
      dist = Math.hypot(dx, dy);
    }

    let kx = dx;
    let ky = dy;
    if (dist > MAX_RADIUS) {
      kx = (dx / dist) * MAX_RADIUS;
      ky = (dy / dist) * MAX_RADIUS;
    }

    setStick({ active: true, baseX: ox, baseY: oy, knobX: kx, knobY: ky });

    const ks = keysRef.current;
    clearMoveKeys();
    if (dist < DEADZONE) return;

    const norm = Math.max(1, Math.min(dist, MAX_RADIUS));
    const rx = kx / norm;
    const ry = ky / norm;
    if (ry < -0.34) ks.add('KeyW');
    else if (ry > 0.34) ks.add('KeyS');
    if (rx < -0.34) ks.add('KeyA');
    else if (rx > 0.34) ks.add('KeyD');
  };

  const releaseStick = () => {
    pointerIdRef.current = null;
    clearMoveKeys();
    setStick(prev => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
  };

  useEffect(() => {
    window.addEventListener('blur', releaseStick);
    return () => {
      window.removeEventListener('blur', releaseStick);
      clearMoveKeys();
    };
  }, []);

  const handleZonePointerDown = (e) => {
    // Bỏ qua nếu đang chạm vào nút HUD/Hotbar nằm bên trên
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    e.stopPropagation();

    const ox = Math.max(54, Math.min(window.innerWidth - 54, e.clientX));
    const oy = Math.max(70, Math.min(window.innerHeight - 54, e.clientY));
    pointerIdRef.current = e.pointerId;
    originRef.current = { x: ox, y: oy };
    downPosRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    draggedRef.current = false;

    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    setStick({ active: true, baseX: ox, baseY: oy, knobX: 0, knobY: 0 });
  };

  const handleZonePointerMove = (e) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    applyVector(e.clientX, e.clientY);
  };

  const handleZonePointerUp = (e) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const wasQuickTap = !draggedRef.current && (performance.now() - downPosRef.current.time) < 260;
    const tapX = e.clientX;
    const tapY = e.clientY;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    releaseStick();
    if (wasQuickTap && onCanvasTap) {
      onCanvasTap({ clientX: tapX, clientY: tapY });
    }
  };

  return (
    <div className="mobile-controls-layer" aria-label="Điều khiển cảm ứng theo trỏ tay">
      {/* VÙNG CHẠM NỬA TRÁI MÀN HÌNH: ĐẶT NGÓN TAY ĐÂU, JOYSTICK HIỆN ĐÓ! */}
      <div
        className="touch-floating-zone"
        onPointerDown={handleZonePointerDown}
        onPointerMove={handleZonePointerMove}
        onPointerUp={handleZonePointerUp}
        onPointerCancel={releaseStick}
        onLostPointerCapture={releaseStick}
      />

      {/* VÒNG JOYSTICK MỜ GỢI Ý KHI CHƯA CHẠM, HOẶC BÁM CHÍNH XÁC DƯỚI NGÓN TAY KHI ĐANG KÉO */}
      {stick.active ? (
        <div
          className="touch-joystick-base is-floating is-active"
          style={{ left: `${stick.baseX}px`, top: `${stick.baseY}px` }}
        >
          <span className="touch-dir-arrow is-up">▲</span>
          <span className="touch-dir-arrow is-down">▼</span>
          <span className="touch-dir-arrow is-left">◀</span>
          <span className="touch-dir-arrow is-right">▶</span>
          <div
            className="touch-joystick-knob"
            style={{ transform: `translate(${stick.knobX}px, ${stick.knobY}px)` }}
          />
        </div>
      ) : (
        <div className="touch-joystick-base is-idle-hint">
          <span className="touch-dir-arrow is-up">▲</span>
          <span className="touch-dir-arrow is-down">▼</span>
          <span className="touch-dir-arrow is-left">◀</span>
          <span className="touch-dir-arrow is-right">▶</span>
          <div className="touch-joystick-knob" />
        </div>
      )}

      {/* CỤM NÚT HÀNH ĐỘNG NGÓN CÁI BÊN PHẢI */}
      <div className="touch-action-cluster">
        {showRotate && onRotate && (
          <button
            type="button"
            className="touch-action-btn is-rotate"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              soundFx.keyClick();
              onRotate();
            }}
            title="Xoay hướng nội thất [R]"
          >
            <span className="touch-btn-ico">🔄</span>
            <span className="touch-btn-lbl">XOAY</span>
          </button>
        )}

        <button
          type="button"
          className="touch-action-btn is-interact"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onInteract?.();
          }}
          title="Tương tác / Cuốc / Gieo / Tưới / Thu hoạch / Nói chuyện [E]"
        >
          <span className="touch-btn-ico">⚡</span>
          <span className="touch-btn-lbl">DÙNG [E]</span>
        </button>
      </div>
    </div>
  );
}

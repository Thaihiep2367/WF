// ============================================================================
// MobileLandscapeGate.jsx — Tự nhận diện thiết bị truy cập (PC vs Điện thoại)
// • Máy tính (PC): Không hiển thị, giữ nguyên 100% trải nghiệm cũ.
// • Điện thoại (Mobile): Bắt buộc xoay ngang + bấm nút Toàn Màn Hình
//   cho cả Web chính lẫn chế độ Hang Động Cổ Phía Bắc (z-index: 20000).
// ============================================================================
import React, { useEffect, useState, useCallback } from 'react';

export function detectMobileDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return true;
  if (navigator.userAgentData?.mobile === true) return true;
  const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  const touchPts = navigator.maxTouchPoints || 0;
  const minSide = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  return Boolean(isCoarse && touchPts > 0 && minSide <= 950);
}

function checkFullscreenNow() {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.msFullscreenElement
  );
}

function isFullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  return Boolean(el?.requestFullscreen || el?.webkitRequestFullscreen || el?.msRequestFullscreen);
}

export default function MobileLandscapeGate({ inAncientCave = false }) {
  const [isMobile, setIsMobile] = useState(() => detectMobileDevice());
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isFs, setIsFs] = useState(() => checkFullscreenNow());
  const [fallbackAck, setFallbackAck] = useState(false);
  const [tipNote, setTipNote] = useState('');

  useEffect(() => {
    const sync = () => {
      setIsMobile(detectMobileDevice());
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (portrait) setFallbackAck(false);
      setIsFs(checkFullscreenNow());
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const handleRequestFullscreenAndLandscape = useCallback(async () => {
    setTipNote('');
    const el = document.documentElement;
    let enteredFs = checkFullscreenNow();

    try {
      if (!enteredFs) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
          enteredFs = true;
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
          enteredFs = true;
        } else if (el.msRequestFullscreen) {
          el.msRequestFullscreen();
          enteredFs = true;
        }
      }
    } catch {
      // Một số trình duyệt (iOS Safari) không hỗ trợ requestFullscreen chuẩn
    }

    try {
      if (window.screen?.orientation?.lock) {
        await window.screen.orientation.lock('landscape');
      }
    } catch {
      // Trình duyệt yêu cầu người dùng tự xoay máy vật lý
    }

    const nowPortrait = window.innerHeight > window.innerWidth;
    setIsPortrait(nowPortrait);
    setIsFs(checkFullscreenNow());

    if (nowPortrait) {
      setTipNote('📱 Hãy xoay ngang điện thoại của bạn theo chiều ngang để vào game!');
    } else if (!enteredFs && !checkFullscreenNow()) {
      // iOS Safari không có Fullscreen API: cho vào chơi sau khi đã xoay ngang & ẩn thanh địa chỉ
      window.scrollTo(0, 1);
      setFallbackAck(true);
    }
  }, []);

  // Máy tính (PC): giữ nguyên như cũ, không hiện popup
  if (!isMobile) return null;

  const fsSupported = isFullscreenSupported();
  const needFullscreen = fsSupported ? !isFs : !fallbackAck;
  const shouldShow = isPortrait || needFullscreen;

  if (!shouldShow) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20000,
        background: 'radial-gradient(circle at center, rgba(24, 16, 12, 0.96) 0%, rgba(8, 10, 16, 0.98) 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        color: '#fef3c7',
        textAlign: 'center',
        userSelect: 'none',
        touchAction: 'manipulation',
      }}
    >
      <div
        style={{
          width: 'min(26rem, 94vw)',
          background: 'linear-gradient(180deg, #342114 0%, #1e130c 100%)',
          border: '3px solid #caa55c',
          borderRadius: 16,
          padding: '1.25rem 1.2rem',
          boxShadow: '0 14px 40px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,235,175,0.2)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <div
          className={isPortrait ? 'rotate-icon' : ''}
          style={{ fontSize: '2.8rem', lineHeight: 1 }}
        >
          {isPortrait ? '📱' : '⛶'}
        </div>

        <h2
          style={{
            margin: 0,
            fontFamily: 'var(--font-pixel-title, monospace)',
            fontSize: '0.98rem',
            color: '#fde047',
            lineHeight: 1.4,
          }}
        >
          {isPortrait
            ? 'XOAY NGANG ĐIỆN THOẠI & BẬT TOÀN MÀN HÌNH'
            : 'BẬT CHẾ ĐỘ TOÀN MÀN HÌNH ĐỂ CHƠI'}
        </h2>

        <p style={{ margin: 0, fontSize: '0.86rem', color: '#e5d4b7', lineHeight: 1.45 }}>
          {inAncientCave
            ? 'Hang Động Cổ Phía Bắc sử dụng cụm nút MOBA Vương Giả Vinh Diệu — cần màn hình ngang toàn màn hình để điều khiển mượt nhất.'
            : 'Word Farm Pixel 2D được tối ưu cho màn hình ngang toàn màn hình trên điện thoại.'}
        </p>

        {/* Checklist 2 bước trực quan */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            background: 'rgba(10, 8, 6, 0.55)',
            border: '1px solid rgba(202, 165, 92, 0.4)',
            borderRadius: 10,
            padding: '0.6rem 0.75rem',
            fontSize: '0.82rem',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>1. Xoay ngang điện thoại</span>
            <strong style={{ color: isPortrait ? '#fbbf24' : '#4ade80' }}>
              {isPortrait ? '🔄 Chưa xoay' : '✅ Đã xoay ngang'}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>2. Chế độ Toàn màn hình</span>
            <strong style={{ color: isFs ? '#4ade80' : '#38bdf8' }}>
              {isFs ? '✅ Đã bật' : '⛶ Bấm nút bên dưới'}
            </strong>
          </div>
        </div>

        <button
          type="button"
          className="px-btn px-btn--gold"
          onClick={handleRequestFullscreenAndLandscape}
          style={{
            width: '100%',
            padding: '0.78rem 1rem',
            fontSize: '0.92rem',
            fontWeight: 800,
          }}
        >
          {isPortrait
            ? '🔄 XOAY NGANG & FULL MÀN HÌNH'
            : '⛶ BẬT TOÀN MÀN HÌNH & VÀO GAME'}
        </button>

        {tipNote && (
          <div style={{ fontSize: '0.78rem', color: '#fca5a5', fontWeight: 600 }}>
            {tipNote}
          </div>
        )}
      </div>
    </div>
  );
}

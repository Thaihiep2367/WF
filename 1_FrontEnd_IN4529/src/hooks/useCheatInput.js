import { useEffect, useRef, useState } from 'react';
import { KNOWN_CHEAT_STRINGS } from '../game/cheatCodes';

/**
 * Hook lắng nghe gõ chuỗi mã Cheat kiểu GTA 5 (bộ đệm 36 phím cuối + Konami Code)
 * Tự động tắt khi đang gõ trong input/textarea/chat để tránh kích hoạt nhầm.
 * Bấm phím `~` (Backquote) để mở Console nhập mã trực tiếp.
 */
export function useCheatInput({ enabled = true, onTriggerCode }) {
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [banner, setBanner] = useState(null);
  const bufferRef = useRef('');
  const cbRef = useRef(onTriggerCode);
  cbRef.current = onTriggerCode;

  const showCheatBanner = (title, subtitle = '', isError = false) => {
    const key = Date.now();
    setBanner({ key, title, subtitle, isError });
    setTimeout(() => {
      setBanner(cur => (cur && cur.key === key ? null : cur));
    }, 3600);
  };

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if (e.code === 'Backquote' && !inInput) {
        e.preventDefault();
        setConsoleOpen(v => !v);
        return;
      }
      if (inInput) return;

      let token = '';
      if (e.key === 'ArrowUp') token = 'UP';
      else if (e.key === 'ArrowDown') token = 'DOWN';
      else if (e.key === 'ArrowLeft') token = 'LEFT';
      else if (e.key === 'ArrowRight') token = 'RIGHT';
      else if (/^[a-zA-Z0-9]$/.test(e.key)) token = e.key.toUpperCase();
      else return;

      bufferRef.current = (bufferRef.current + token).slice(-40);
      const buf = bufferRef.current;

      for (const code of KNOWN_CHEAT_STRINGS) {
        if (buf.endsWith(code)) {
          bufferRef.current = '';
          cbRef.current?.(code, showCheatBanner);
          break;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);

  return { consoleOpen, setConsoleOpen, banner, showCheatBanner };
}

// ============================================================================
// [PIXELFX UI ENGINE] PixelFxSprite.jsx — Phát sprite sheet pixelfx (.png + .json)
// sắc nét nearest-neighbor (image-rendering: pixelated) trực tiếp trong mọi Modal!
// ============================================================================
import React, { useEffect, useRef } from 'react';

const pfxUiCache = new Map();

export default function PixelFxSprite({
  imgSrc,
  jsonSrc,
  width = 64,
  height = 64,
  fps = 24,
  loop = true,
  className = '',
  style,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let alive = true;
    let rafId = 0;

    const loadAssets = async () => {
      let entry = pfxUiCache.get(jsonSrc);
      if (!entry) {
        const im = new Image();
        im.src = imgSrc;
        const framesPromise = fetch(jsonSrc)
          .then(r => r.json())
          .then(d => ({ frames: Array.isArray(d.frames) ? d.frames : [], fps: d?.meta?.pixelfx?.fps || fps }))
          .catch(() => ({ frames: [], fps }));
        entry = { im, framesPromise, data: null };
        pfxUiCache.set(jsonSrc, entry);
      }
      if (!entry.data) entry.data = await entry.framesPromise;
      if (!alive || !entry.data.frames.length) return;

      const frames = entry.data.frames;
      const playFps = fps || entry.data.fps || 24;
      let startMs = null;

      const draw = (now) => {
        if (!alive) return;
        const cvs = canvasRef.current;
        if (cvs && entry.im.complete && entry.im.naturalWidth > 0) {
          if (startMs === null) startMs = now;
          const ctx = cvs.getContext('2d');
          const elapsedSec = Math.max(0, (now - startMs) / 1000);
          const rawIdx = Math.floor(elapsedSec * playFps);
          const idx = loop ? (rawIdx % frames.length) : Math.min(frames.length - 1, rawIdx);
          const fr = frames[idx]?.frame;
          if (!fr) {
            rafId = requestAnimationFrame(draw);
            return;
          }
          if (cvs.width !== fr.w || cvs.height !== fr.h) {
            cvs.width = fr.w;
            cvs.height = fr.h;
          }
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, cvs.width, cvs.height);
          ctx.drawImage(entry.im, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
          if (!loop && rawIdx >= frames.length - 1) return;
        }
        rafId = requestAnimationFrame(draw);
      };
      rafId = requestAnimationFrame(draw);
    };

    loadAssets();
    return () => { alive = false; cancelAnimationFrame(rafId); };
  }, [imgSrc, jsonSrc, fps, loop]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width, height, imageRendering: 'pixelated', display: 'block', flexShrink: 0, ...style }}
    />
  );
}

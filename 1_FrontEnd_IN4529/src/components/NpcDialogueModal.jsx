// ============================================================================
// NpcDialogueModal.jsx — Hộp thoại RPG chuẩn Stardew Valley cho 4 NPC Làng Cổ
// Hỗ trợ: Chân dung pixel 32x32, hiệu ứng chữ chạy (typewriter), đọc phát âm
// từ vựng tiếng Anh, 4 lựa chọn hội thoại (Trò chuyện / Học từ / Mẹo / Tạm biệt).
// ============================================================================
import React, { useEffect, useState } from 'react';
import { nextNpcStory, nextNpcVocab, nextNpcTip } from '../game/villageNpcs';
import { getNpcDailyHotDemand, NPC_TRADE_PROFILES } from '../data/npcTradeCatalog';
import { soundFx } from '../game/soundFx';

export default function NpcDialogueModal({ dialogue, day = 1, onRecordTalk, onOpenTrade, onClose }) {
  const npc = dialogue?.npc;
  const def = npc?.def;

  const [lines, setLines] = useState(() => dialogue?.lines || []);
  const [lineIdx, setLineIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [vocabCard, setVocabCard] = useState(null);
  const [hearts, setHearts] = useState(() => dialogue?.hearts || 1);

  // Reset khi đổi sang nói chuyện với NPC khác
  useEffect(() => {
    setLines(dialogue?.lines || []);
    setLineIdx(0);
    setTypedLen(0);
    setVocabCard(null);
    setHearts(dialogue?.hearts || 1);
  }, [dialogue]);

  const currentText = lines[lineIdx] || '';
  const isTyping = typedLen < currentText.length;
  const hasMoreLines = lineIdx < lines.length - 1;

  // Hiệu ứng gõ chữ từng ký tự (typewriter)
  useEffect(() => {
    if (!currentText || typedLen >= currentText.length) return undefined;
    const timer = setTimeout(() => {
      setTypedLen(prev => Math.min(currentText.length, prev + 2));
    }, 18);
    return () => clearTimeout(timer);
  }, [currentText, typedLen]);

  const handleAdvanceText = () => {
    if (isTyping) {
      setTypedLen(currentText.length);
      return;
    }
    if (hasMoreLines) {
      soundFx.npcTalk();
      setLineIdx(prev => prev + 1);
      setTypedLen(0);
    }
  };

  const handleStory = () => {
    if (!def) return;
    soundFx.npcTalk();
    const storyLines = nextNpcStory(def.id);
    const rec = onRecordTalk?.(def.id);
    setVocabCard(null);
    setLines(storyLines);
    setLineIdx(0);
    setTypedLen(0);
    setHearts(rec?.hearts || Math.min(5, 1 + Math.floor((npc.talkCount || 1) / 2)));
  };

  const handleVocab = () => {
    if (!def) return;
    soundFx.uiConfirm();
    const vocab = nextNpcVocab(def.id);
    if (!vocab) return;
    const rec = onRecordTalk?.(def.id);
    setVocabCard(vocab);
    setLines([`Từ vựng hôm nay tôi muốn tặng bạn là "${vocab.word}" (${vocab.meaning})! Hãy thử ghi nhớ ví dụ bên dưới nhé.`]);
    setLineIdx(0);
    setTypedLen(0);
    setHearts(rec?.hearts || Math.min(5, 1 + Math.floor((npc.talkCount || 1) / 2)));
  };

  const handleTip = () => {
    if (!def) return;
    soundFx.npcTalk();
    const tip = nextNpcTip(def.id);
    const rec = onRecordTalk?.(def.id);
    setVocabCard(null);
    setLines([tip]);
    setLineIdx(0);
    setTypedLen(0);
    setHearts(rec?.hearts || Math.min(5, 1 + Math.floor((npc.talkCount || 1) / 2)));
  };

  const handleOpenTrade = () => {
    if (!npc || !onOpenTrade) return;
    soundFx.coinBuy();
    onOpenTrade(npc);
  };

  const handleSpeakVocab = (word) => {
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(word);
        u.lang = 'en-US';
        u.rate = 0.92;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ TTS
    }
  };

  // Phím tắt tiện lợi khi đang mở hộp thoại NPC: Space/Enter tiếp tục, 1-4 chọn mục, Esc thoát
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundFx.keyClick();
        onClose();
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (isTyping || hasMoreLines) {
          handleAdvanceText();
        }
        return;
      }
      if (e.key === '1') { e.preventDefault(); handleStory(); }
      else if (e.key === '2') { e.preventDefault(); handleVocab(); }
      else if (e.key === '3') { e.preventDefault(); handleTip(); }
      else if (e.key === '4' || e.key === 't' || e.key === 'T') { e.preventDefault(); handleOpenTrade(); }
      else if (e.key === '5') { e.preventDefault(); soundFx.keyClick(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!def) return null;
  const tradeProfile = NPC_TRADE_PROFILES[def.id];
  const hotDemand = getNpcDailyHotDemand(def.id, day);

  return (
    <div className="npc-dialog-backdrop" onClick={onClose}>
      <div
        className="npc-dialog-box"
        style={{ '--npc-accent': def.accentColor || '#f59e0b' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* CỘT TRÁI: CHÂN DUNG PIXEL 32x32 + TÊN & ĐỘ THÂN THIẾT */}
        <div className="npc-portrait-col">
          <div className="npc-portrait-frame">
            <img
              src={def.portrait}
              alt={def.name}
              className="npc-portrait-img"
              draggable={false}
            />
          </div>
          <div className="npc-portrait-name">{def.name}</div>
          <div className="npc-portrait-role">{def.badgeIcon} {def.title}</div>
          <div className="npc-hearts" title={`Độ thân thiết: ${hearts}/5 tim`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} className={i < hearts ? 'is-filled' : 'is-empty'}>♥</span>
            ))}
          </div>
        </div>

        {/* CỘT PHẢI: NỘI DUNG LỜI THOẠI + THẺ TỪ VỰNG + 4 LỰA CHỌN TƯƠNG TÁC */}
        <div className="npc-dialog-body">
          <div className="npc-dialog-header">
            <span className="npc-dialog-speaker">
              {def.badgeIcon} {def.name}
            </span>
            <button
              type="button"
              className="npc-dialog-close"
              onClick={() => { soundFx.keyClick(); onClose(); }}
              title="Đóng hội thoại (ESC)"
            >
              ✕ [ESC]
            </button>
          </div>

          <div
            className="npc-dialog-text-area"
            onClick={handleAdvanceText}
            title={isTyping ? 'Bấm để hiện nhanh cả câu' : (hasMoreLines ? 'Bấm để xem tiếp' : '')}
          >
            <p className="npc-dialog-text">
              {currentText.slice(0, typedLen)}
              {isTyping && <span className="npc-type-cursor">▌</span>}
            </p>

            {vocabCard && !isTyping && (
              <div className="npc-vocab-card">
                <div className="npc-vocab-top">
                  <div>
                    <strong className="npc-vocab-word">{vocabCard.word}</strong>
                    <span className="npc-vocab-ipa">{vocabCard.ipa}</span>
                  </div>
                  <button
                    type="button"
                    className="npc-vocab-speak"
                    onClick={(ev) => { ev.stopPropagation(); handleSpeakVocab(vocabCard.word); }}
                  >
                    🔊 Phát âm
                  </button>
                </div>
                <div className="npc-vocab-meaning">🇻🇳 Nghĩa: <strong>{vocabCard.meaning}</strong></div>
                <div className="npc-vocab-example">📝 Ví dụ: <em>"{vocabCard.example}"</em></div>
              </div>
            )}

            {hasMoreLines && !isTyping && (
              <div className="npc-next-hint">▶ Bấm vào chữ hoặc nhấn [SPACE] để đọc tiếp ({lineIdx + 1}/{lines.length})</div>
            )}
          </div>

          {tradeProfile && onOpenTrade && (
            <div className="npc-trade-cta-strip">
              <div className="npc-trade-cta-info">
                <span className="npc-trade-cta-title">🛒 {tradeProfile.shopName}</span>
                {hotDemand && (
                  <span className="npc-trade-cta-hot">
                    <img src={hotDemand.icon} alt={hotDemand.label} />
                    🔥 Đang cần: <strong>{hotDemand.label} (+40%)</strong>
                  </span>
                )}
              </div>
              <button type="button" className="npc-choice-btn is-trade" onClick={handleOpenTrade}>
                <span className="npc-choice-key">4</span> 🛒 Mua / Thu mua
              </button>
            </div>
          )}

          <div className="npc-choices-row">
            <button type="button" className="npc-choice-btn is-story" onClick={handleStory}>
              <span className="npc-choice-key">1</span> 💬 Trò chuyện
            </button>
            <button type="button" className="npc-choice-btn is-vocab" onClick={handleVocab}>
              <span className="npc-choice-key">2</span> 📚 Học từ vựng
            </button>
            <button type="button" className="npc-choice-btn is-tip" onClick={handleTip}>
              <span className="npc-choice-key">3</span> 🗺️ Mẹo chơi
            </button>
            <button
              type="button"
              className="npc-choice-btn is-bye"
              onClick={() => { soundFx.keyClick(); onClose(); }}
            >
              <span className="npc-choice-key">5</span> 👋 Tạm biệt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

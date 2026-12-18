// ============================================================================
// NewbieTutorialOverlay.jsx — Khung Nhiệm Vụ Tân Thủ Step-by-Step + Pop-up Ngữ Cảnh
// Gọn nhẹ, không khóa màn hình, tự động nhảy bước khi người chơi thực hiện thật!
// ============================================================================
import React from 'react';
import { TUTORIAL_STEPS } from '../game/newbieTutorial';

export default function NewbieTutorialOverlay({
  tutorial,
  areaTip,
  onToggleMinimize,
  onSkipTutorial,
  onCloseFinished,
  onDismissAreaTip,
  onOpenFullGuide,
}) {
  const step = tutorial?.active && !tutorial?.completed
    ? TUTORIAL_STEPS[tutorial.stepIndex]
    : null;

  return (
    <>
      {/* 1. KHUNG NHIỆM VỤ TÂN THỦ STEP-BY-STEP (GHIM GỌN GÓC TRÁI PHÍA DƯỚI BANNER) */}
      {step && (
        <div className={`newbie-quest-box ${tutorial.minimized ? 'is-mini' : ''}`}>
          <div className="newbie-quest-head" onClick={onToggleMinimize} role="button" tabIndex={0}>
            <div className="newbie-quest-badge">
              <span>🧭</span>
              <span>HƯỚNG DẪN {step.stepNum}/{step.total}</span>
            </div>
            <div className="newbie-quest-head-actions">
              <button
                type="button"
                className="newbie-quest-icon-btn"
                onClick={(e) => { e.stopPropagation(); onToggleMinimize(); }}
                title={tutorial.minimized ? 'Mở rộng hướng dẫn' : 'Thu gọn hướng dẫn'}
              >
                {tutorial.minimized ? '▾' : '▴'}
              </button>
            </div>
          </div>

          {!tutorial.minimized && (
            <div className="newbie-quest-body">
              <div className="newbie-quest-progress">
                <div
                  className="newbie-quest-progress-fill"
                  style={{ width: `${Math.round(((step.stepNum - 1) / step.total) * 100)}%` }}
                />
              </div>

              <div className="newbie-quest-title">
                <span>{step.icon}</span>
                <span>{step.title}</span>
              </div>

              <p className="newbie-quest-desc">{step.shortHint}</p>

              <div className="newbie-quest-tip">
                <span>💡 {step.tipKey}</span>
                <span className="newbie-quest-reward">+{step.rewardGold}G</span>
              </div>

              <div className="newbie-quest-foot">
                <button
                  type="button"
                  className="newbie-quest-link"
                  onClick={onOpenFullGuide}
                >
                  📖 Xem Cẩm Nang
                </button>
                <button
                  type="button"
                  className="newbie-quest-skip"
                  onClick={onSkipTutorial}
                >
                  Bỏ qua
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. THẺ CHÚC MỪNG KHI HOÀN THÀNH CẢ 5 BƯỚC TÂN THỦ */}
      {tutorial?.justFinished && (
        <div className="newbie-quest-box is-celebrate">
          <div className="newbie-quest-head">
            <div className="newbie-quest-badge">
              <span>🎉</span>
              <span>HOÀN THÀNH TÂN THỦ!</span>
            </div>
          </div>
          <div className="newbie-quest-body">
            <div className="newbie-quest-title">
              <span>🏆</span>
              <span>Bạn đã làm chủ Word Farm!</span>
            </div>
            <p className="newbie-quest-desc">
              Thưởng tốt nghiệp <strong>+100G</strong>! Hãy tiếp tục trồng cây lấy máu, chinh phục 25 Màn Hang Động để học 100 từ vựng và săn Cổ Vật hiếm nhé.
            </p>
            <button
              type="button"
              className="px-btn px-btn--gold px-btn--sm"
              style={{ width: '100%' }}
              onClick={onCloseFinished}
            >
              🚀 BẮT ĐẦU PHIÊU LƯU!
            </button>
          </div>
        </div>
      )}

      {/* 3. POP-UP GỢI Ý NGỮ CẢNH KHI LẦN ĐẦU ĐI TỚI KHU VỰC MỚI (KHÔNG CHẶN DI CHUYỂN) */}
      {areaTip && (
        <div className="area-context-popup" role="status">
          <div className="area-context-icon">{areaTip.icon}</div>
          <div className="area-context-content">
            <div className="area-context-title">{areaTip.title}</div>
            <div className="area-context-body">{areaTip.body}</div>
          </div>
          <button
            type="button"
            className="area-context-close"
            onClick={onDismissAreaTip}
            title="Đã hiểu"
          >
            Đã hiểu ✕
          </button>
        </div>
      )}
    </>
  );
}

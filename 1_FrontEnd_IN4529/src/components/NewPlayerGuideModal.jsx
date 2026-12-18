// ============================================================================
// NewPlayerGuideModal.jsx — Cẩm Nang Tân Thủ 6 Chương (Word Farm Pixel 2D)
// Tự động hiện ngay khi người chơi vừa tạo tài khoản mới & có thể mở lại bất cứ lúc nào!
// ============================================================================
import React, { useEffect, useState } from 'react';
import { soundFx } from '../game/soundFx';

const CHAPTERS = [
  {
    id: 'controls',
    badge: 'CHƯƠNG 1 / 6',
    title: 'CHÀO MỪNG ĐẾN WORD FARM PIXEL 2D!',
    subtitle: 'Nông trại Stardew RPG kết hợp Chiến đấu học từ vựng tiếng Anh',
    heroIcon: '/assets/Hero2D/Farmer 2/Farmer/rotations/south.png',
    cards: [
      {
        icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_82.png',
        title: 'Di Chuyển & Tương Tác',
        lines: [
          'Máy tính: Dùng phím W A S D hoặc mũi tên để di chuyển quanh bản đồ.',
          'Bấm phím E / Space hoặc Click chuột trái để cuốc đất, tưới cây, nói chuyện NPC, vào Nhà & vào Hang.',
          'Điện thoại: Bật nút 🎮 TOUCH ở góc phải để hiện cần điều khiển cảm ứng & nút tương tác.',
        ],
      },
      {
        icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_83.png',
        title: 'Thanh Đồ 8 Ô & Phím Tắt',
        lines: [
          'Phím 1 – 8: Chọn nhanh dụng cụ (Cuốc, Bình Tưới, Xẻng, Búa), Hạt giống, Quả & Nội thất.',
          'Phím B (nút SÁCH): Mở Sách Bách Khoa xem Nhân vật, Từ vựng, Quái vật, Hiệu ứng & Bộ Sưu Tập.',
          'Nút ☰ MENU (góc trên phải): Mở nhanh Toàn màn hình, Nhập Giftcode, Báo lỗi, Hướng dẫn & Phím cảm ứng.',
        ],
      },
    ],
    tip: '💡 Mọi tiến trình (vị trí đứng, vàng, nông trại, đồ đạc) đều tự động lưu lên Cloud — F5 không mất dữ liệu!',
  },
  {
    id: 'farming',
    badge: 'CHƯƠNG 2 / 6',
    title: 'TRỒNG TRỌT, RƯƠNG GỖ & BẮT SÂU',
    subtitle: 'Nông sản vừa bán kiếm Vàng, vừa là bình MÁU (HP) để mang vào Hang Động',
    heroIcon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_pumpkin.png',
    cards: [
      {
        icon: '/assets/TemplateObject/Icons/seed_carrot.png',
        title: '4 Bước Làm Nông Cực Dễ',
        lines: [
          'Bước 1: Cầm [1] Cuốc Đất → click vào ô cỏ trong vườn để xới đất.',
          'Bước 2: Chọn Hạt Giống (ô 3–8) → gieo lên ô đất đã xới.',
          'Bước 3: Cầm [2] Bình Tưới → tưới nước để cây bắt đầu mọc (hết nước thì ra bờ sông/ao bấm E để múc đầy 8/8!).',
          'Bước 4: Chờ cây chín → bấm vào để thu hoạch & học nhanh 1 từ vựng tiếng Anh!',
        ],
      },
      {
        icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/fruit_watermelon.png',
        title: 'Sâu Bệnh & Rương Gỗ Cạnh Nhà',
        lines: [
          'Ô đất đôi khi có sâu bệnh tấn công → click vào để giải Quiz 4 đáp án tiếng Anh bắt sạch sâu & nhận thưởng.',
          'Rương Gỗ (bên cạnh Nhà Chính): Kéo thả thoải mái để cất đồ dư, xếp sẵn 3 Ô Quả HP và 6 Ô Vật Phẩm vào Hang.',
          'Cây càng xịn (Dưa Hấu 4 HP, Bí Ngô / Củ Dền 5 HP) mang vào Hang càng trâu máu!',
        ],
      },
    ],
    tip: '💡 Mẹo: Trồng đúng "Quả Tủ" (yêu thích) của Nhân vật sẽ được cộng thêm +1 HP miễn phí khi vào Hang!',
  },
  {
    id: 'battle',
    badge: 'CHƯƠNG 3 / 6',
    title: 'CHIẾN ĐẤU HANG ĐỘNG (25 MÀN)',
    subtitle: '5 cấp độ từ Dễ → Sử Thi • Ghép từ tiếng Anh tung chiêu diệt Boss!',
    heroIcon: '/assets/Hero2D/Gundam/Gundam/rotations/south.png',
    cards: [
      {
        icon: '/assets/TemplateObject/Icons/bomb_crimson_orb.png',
        title: 'Chuẩn Bị Đội Hình Trước Cổng Hang',
        lines: [
          'Đi lên phía Bắc Nông Trại để vào Cổng Hang Động (25 màn, gồm Tiểu Boss & Trùm Cuối Rồng Đá).',
          'Bắt buộc lắp đủ 3 Quả Nông Sản làm thanh HP (mỗi quả bị đánh hết HP sẽ mất quả đó).',
          'Mang thêm tối đa 6 Vật Phẩm chiến thuật (Hồi máu, Giải độc, Đóng băng, Phá giáp, Bom AoE...) và Thú Cưng!',
        ],
      },
      {
        icon: '/assets/TemplateObject/Icons/quill_ink_reveal.png',
        title: 'Cách Đánh, Combo & Tuyệt Kỹ',
        lines: [
          'Đọc Gợi ý tiếng Việt → gõ phím chữ cái (hoặc click từng ô chữ) ghép thành từ tiếng Anh → bấm Enter tấn công!',
          'Dùng phím ← / → hoặc Tab để đổi mục tiêu quái. Trả lời đúng liên tiếp để tích Combo x2, x3 tăng sát thương.',
          'Đầy 100% thanh Tuyệt Kỹ (góc trên trái) → bấm kích hoạt Khai Triển Lãnh Địa cực mãn nhãn!',
        ],
      },
    ],
    tip: '💡 Thắng Hang Động nhận rất nhiều Vàng, EXP lên cấp và có tỷ lệ rớt Cổ Vật quý hiếm!',
  },
  {
    id: 'village',
    badge: 'CHƯƠNG 4 / 6',
    title: 'LÀNG CỔ BÊN SÔNG & 7 THƯƠNG NHÂN',
    subtitle: 'Đi qua cổng phía Tây Nông Trại — Mỗi NPC bán 1 nhóm hàng độc quyền!',
    heroIcon: '/assets/Hero2D/Mage/Mage/rotations/south.png',
    cards: [
      {
        icon: '/assets/TemplateObject/Icons/potion_health_jar.png',
        title: '7 Gian Hàng Chuyên Biệt',
        lines: [
          '🧪 Dược Sư Ngọc Như: 10 loại Thuốc (Hồi máu, Giải độc, Đóng băng, Axit, Tiên dược).',
          '🦸 Trần Nguyễn Phú Trình: Mở khóa 11 Nhân vật (Hero) khác nhau, đỉnh cao là Cơ Giáp Gundam!',
          '⚔️ Phạm Nguyễn Tuấn Anh: 14 Đồ chiến thuật (Bẫy, Tên phá giáp, Khiên, Bom, Nhẫn Vàng).',
          '🌱 Lê Bảo Khanh: 11 Hạt giống & 11 Nông sản chín.',
        ],
      },
      {
        icon: '/assets/Pets/cat_orange_icon.png',
        title: 'Nội Thất, Thú Cưng & Tim Thân Thiết',
        lines: [
          '🪑 Thái Hồng Hiệp: Bán 26 món Nội thất trang trí Nhà Chính.',
          '📚 Thủ Thư Ngọc Chung: Giám định & thu mua Cổ Vật giá cao.',
          '🐾 Quản Gia Khiêm: Nhận nuôi 8 Thú Cưng (Mèo & Chó đi theo chủ & dùng kỹ năng trong Hang).',
          '♥ Chăm trò chuyện & giao dịch giúp tăng Tim (1–5♥) để được Giảm giá mua & Tăng giá bán (+🔥 Nhu Cầu Nóng +40% mỗi ngày)!',
        ],
      },
    ],
    tip: '💡 Ở Chợ Quê ngay trong Nông Trại bạn cũng có thể mua nhanh đồ cơ bản, còn sang Làng Cổ sẽ có giá ưu đãi theo Tim ♥!',
  },
  {
    id: 'gacha',
    badge: 'CHƯƠNG 5 / 6',
    title: 'ĐỀN CỔ GACHA & SƯU TẬP CỔ VẬT',
    subtitle: 'Đi qua cầu sang phía Đông Nông Trại để triệu hồi 20 Cổ Vật Huyền Thoại',
    heroIcon: '/assets/Collectibles/floating_spellbook.png',
    cards: [
      {
        icon: '/assets/Collectibles/crystal_orb.png',
        title: '4 Bộ Sưu Tập — Buff Vĩnh Viễn',
        lines: [
          'Quay Gacha x1 hoặc x5 tại Đền Cổ Ma Thuật (có bảo hiểm Pity đảm bảo ra đồ hiếm!).',
          'Đủ 5/5 món mỗi bộ nhận Buff vĩnh viễn toàn game: +6 giây ghép từ, +20% Vàng Hang, +1 Khiên đầu trận, +1 HP Quả #1!',
          'Mở Sách [B] → tab Bộ Sưu Tập để xem tiến độ 20 Cổ vật & học thêm từ vựng tiếng Anh gắn trên từng cổ vật.',
        ],
      },
      {
        icon: '/assets/Collectibles/golden_trophy.png',
        title: 'Xử Lý Cổ Vật Trùng & Xe Thu Mua',
        lines: [
          'Cổ vật quay trùng không bị mất mà được cất thẳng vào Túi Đồ / Rương Gỗ.',
          'Mang cổ vật dư ra Xe Thu Mua Cổ Vật ở khu rừng Nông Trại (hoặc gặp Thủ Thư Ngọc Chung ở Làng Cổ) để bán lấy Vàng!',
          'Hoặc mang vào Nhà Chính đặt trưng bày trên sàn và mặt bàn cực đẹp!',
        ],
      },
    ],
    tip: '💡 Luôn giữ lại ít nhất 1 bản trong Bộ Sưu Tập để duy trì Buff vĩnh viễn — chỉ bán các bản dư thôi nhé!',
  },
  {
    id: 'house',
    badge: 'CHƯƠNG 6 / 6',
    title: 'NHÀ CHÍNH, THỜI TIẾT & MẸO TÂN THỦ',
    subtitle: 'Tự tay thiết kế ngôi nhà mơ ước & lộ trình cày Vàng nhanh cho người mới',
    heroIcon: '/assets/HouseDecor/fireplace_brick_icon.png',
    cards: [
      {
        icon: '/assets/TemplateObject/Icons/tool_hammer.png',
        title: 'Trang Trí Nhà Chính Cực Chill',
        lines: [
          'Click chuột trái (hoặc bấm E) trước cửa Nhà Chính để bước vào trong nhà.',
          'Cầm đồ Nội thất trên Hotbar → bấm [R] để xoay hướng → click vào ô xanh để đặt (Lò sưởi, Đèn, Vạc ma thuật tự phát sáng ban đêm!).',
          'Cầm [4] Búa Gỡ Đồ để thu hồi đồ về túi, hoặc bấm nút 🏆 TRƯNG BÀY để đặt 20 Cổ vật lên bàn/sàn nhà.',
        ],
      },
      {
        icon: '/assets/TemplateObject/Icons/ring_emerald_gold.png',
        title: 'Lộ Trình Khởi Đầu Nhanh (5 Phút Đầu)',
        lines: [
          '1. Xới đất & trồng hết hạt giống khởi đầu, tưới nước rồi thu hoạch để lấy Quả & Vàng.',
          '2. Lắp 3 Quả vào ô HP tại Rương Gỗ hoặc Cổng Hang → chinh phục Hang Màn 1–3 kiếm Vàng & EXP.',
          '3. Ghé Làng Cổ tăng Tim với NPC, nâng cấp lên Dưa Hấu/Bí Ngô, mở Hero mới & Thú Cưng yêu thích!',
          '4. Nhập mã Giftcode ở nút 🎁 QUÀ (nếu có sự kiện từ Admin) để nhận quà tân thủ miễn phí!',
        ],
      },
    ],
    tip: '🎉 Bạn đã nắm trọn toàn bộ tính năng Word Farm Pixel 2D! Bất cứ lúc nào quên, chỉ cần bấm nút ❓ HƯỚNG DẪN ở góc trên phải nhé!',
  },
];

export default function NewPlayerGuideModal({ username, isWelcome = false, onClose }) {
  const [step, setStep] = useState(0);
  const current = CHAPTERS[step];
  const isFirst = step === 0;
  const isLast = step === CHAPTERS.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        soundFx.keyClick();
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (step < CHAPTERS.length - 1) {
          soundFx.pageFlip();
          setStep(s => s + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (step > 0) {
          soundFx.pageFlip();
          setStep(s => s - 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel guide-modal-shell" onClick={e => e.stopPropagation()}>
        {/* HEADER */}
        <div className="guide-modal-head">
          <div className="guide-modal-head-left">
            <div className="guide-hero-frame">
              <img src={current.heroIcon} alt={current.title} />
            </div>
            <div>
              <div className="guide-badge-row">
                <span className="guide-chapter-badge">{current.badge}</span>
                {isWelcome && username && (
                  <span className="guide-welcome-tag">👋 Xin chào tân thủ {username}!</span>
                )}
              </div>
              <h2 className="guide-title">{current.title}</h2>
              <div className="guide-subtitle">{current.subtitle}</div>
            </div>
          </div>
          <button
            type="button"
            className="px-btn px-btn--red px-btn--sm"
            onClick={() => { soundFx.keyClick(); onClose(); }}
          >
            BỎ QUA [ESC]
          </button>
        </div>

        {/* THANH CHỌN NHANH 6 CHƯƠNG */}
        <div className="guide-step-pills">
          {CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              className={`guide-step-pill ${idx === step ? 'is-active' : (idx < step ? 'is-done' : '')}`}
              onClick={() => { soundFx.pageFlip(); setStep(idx); }}
            >
              <span>{idx + 1}.</span> {ch.id === 'controls' ? 'Điều khiển' : ch.id === 'farming' ? 'Nông trại' : ch.id === 'battle' ? 'Hang động' : ch.id === 'village' ? 'Làng Cổ' : ch.id === 'gacha' ? 'Gacha' : 'Nhà & Mẹo'}
            </button>
          ))}
        </div>

        {/* NỘI DUNG 2 CỘT */}
        <div className="guide-cards-grid">
          {current.cards.map((card, idx) => (
            <div className="guide-info-card" key={idx}>
              <div className="guide-info-card-head">
                <img src={card.icon} alt={card.title} />
                <h3>{card.title}</h3>
              </div>
              <ul className="guide-info-list">
                {card.lines.map((line, li) => (
                  <li key={li}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* MẸO NHANH */}
        <div className="guide-tip-bar">{current.tip}</div>

        {/* FOOTER ĐIỀU HƯỚNG */}
        <div className="guide-modal-foot">
          <button
            type="button"
            className="px-btn px-btn--wood px-btn--sm"
            disabled={isFirst}
            onClick={() => { soundFx.pageFlip(); setStep(s => Math.max(0, s - 1)); }}
          >
            ◀ TRANG TRƯỚC
          </button>

          <div className="guide-dots" aria-label="Tiến độ hướng dẫn">
            {CHAPTERS.map((ch, idx) => (
              <span
                key={ch.id}
                className={`guide-dot ${idx === step ? 'is-active' : ''}`}
                onClick={() => { soundFx.pageFlip(); setStep(idx); }}
              />
            ))}
          </div>

          {isLast ? (
            <button
              type="button"
              className="px-btn px-btn--gold px-btn--sm"
              onClick={() => { soundFx.harvest(); onClose(); }}
            >
              🚀 BẮT ĐẦU CHƠI NGAY!
            </button>
          ) : (
            <button
              type="button"
              className="px-btn px-btn--gold px-btn--sm"
              onClick={() => { soundFx.pageFlip(); setStep(s => Math.min(CHAPTERS.length - 1, s + 1)); }}
            >
              TIẾP THEO ▶
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

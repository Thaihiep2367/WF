// ============================================================================
// mobaSkillIcons.jsx — 44 Icon Chiêu Thức MOBA Cao Cấp (11 Role × 4 Chiêu)
// Đồ họa SVG đa lớp: Nền gradient phát sáng theo hệ + Hiệu ứng năng lượng +
// Chi tiết vũ khí/phép thuật có bóng đổ & viền sáng chuẩn LMHT / Vương Giả!
// ============================================================================
import React from 'react';

const ROLE_PALETTE = {
  farmer:     { bg1: '#422006', bg2: '#1a0e05', glow: '#facc15', pri: '#fde047', sec: '#ea580c', rim: '#fef08a' },
  ranger:     { bg1: '#064e3b', bg2: '#051c16', glow: '#4ade80', pri: '#86efac', sec: '#10b981', rim: '#d1fae5' },
  assassin:   { bg1: '#4c0519', bg2: '#150517', glow: '#f43f5e', pri: '#fb7185', sec: '#a855f7', rim: '#ffe4e6' },
  paladin:    { bg1: '#1e3a8a', bg2: '#0f172a', glow: '#fbbf24', pri: '#fde047', sec: '#38bdf8', rim: '#fef9c3' },
  mage:       { bg1: '#3b0764', bg2: '#0c1228', glow: '#a855f7', pri: '#38bdf8', sec: '#10b981', rim: '#e9d5ff' },
  trapper:    { bg1: '#14532d', bg2: '#0b1912', glow: '#a3e635', pri: '#bef264', sec: '#94a3b8', rim: '#ecfccb' },
  alchemist:  { bg1: '#365314', bg2: '#0f1b0a', glow: '#84cc16', pri: '#bef264', sec: '#f97316', rim: '#d9f99d' },
  cleric:     { bg1: '#713f12', bg2: '#1c150a', glow: '#fef08a', pri: '#ffffff', sec: '#facc15', rim: '#fefce8' },
  blacksmith: { bg1: '#7c2d12', bg2: '#1c0e09', glow: '#f97316', pri: '#fdba74', sec: '#cbd5e1', rim: '#ffedd5' },
  bard:       { bg1: '#701a75', bg2: '#1a0924', glow: '#ec4899', pri: '#f472b6', sec: '#c084fc', rim: '#fce7f3' },
  gundam:     { bg1: '#0c4a6e', bg2: '#061326', glow: '#06b6d4', pri: '#67e8f9', sec: '#38bdf8', rim: '#e0f2fe' },
};

function renderArt(id, p) {
  switch (id) {
    // ==================== 1. NÔNG DÂN (4) ====================
    case 'farmer_q': // Phóng Liềm Xoay
      return (
        <>
          <circle cx="24" cy="24" r="17" fill="none" stroke={p.glow} strokeWidth="2" strokeDasharray="8 5" opacity="0.55" />
          <path d="M12 34C10 20 20 10 35 12C27 16 23 21 22 29Z" fill={p.pri} stroke="#78350f" strokeWidth="1.5" />
          <path d="M15 31C14 21 21 14 32 14" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
          <path d="M21 27L35 37" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
          <path d="M21 27L35 37" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="36" cy="14" r="2.2" fill="#fff" />
        </>
      );
    case 'farmer_w': // Bù Nhìn Rơm
      return (
        <>
          <path d="M24 14V40M11 23H37" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M15 24L13 38H35L33 24Z" fill="#ca8a04" stroke="#713f12" strokeWidth="1.4" />
          <circle cx="24" cy="16" r="6.5" fill="#fde68a" stroke="#78350f" strokeWidth="1.4" />
          <path d="M13 13L24 5L35 13Z" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
          <circle cx="22" cy="16" r="1.2" fill="#451a03" />
          <circle cx="26" cy="16" r="1.2" fill="#451a03" />
          <path d="M21 19Q24 21 27 19" stroke="#451a03" strokeWidth="1.3" fill="none" />
        </>
      );
    case 'farmer_e': // Cày Xới Chấn Địa
      return (
        <>
          <path d="M8 34L17 27L24 32L32 25L40 34" fill="none" stroke={p.glow} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 38L20 32M24 39V31M34 38L28 32" stroke="#fed7aa" strokeWidth="2" strokeLinecap="round" />
          <path d="M24 9V27M17 17L24 27L31 17" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 9V27M17 17L24 27L31 17" fill="none" stroke={p.pri} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'farmer_r': // Mùa Màng Bội Thu
      return (
        <>
          <circle cx="24" cy="24" r="18" fill="none" stroke={p.pri} strokeWidth="2" opacity="0.7" />
          <path d="M24 39V11" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 14C18 11 16 17 24 20M24 20C30 17 32 23 24 26M24 24C17 21 15 28 24 31M24 30C31 27 33 34 24 36" fill={p.pri} stroke="#92400e" strokeWidth="1.1" />
          <path d="M10 14L13 17M38 14L35 17M10 34L14 31M38 34L34 31" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    // ==================== 2. XẠ THỦ (4) ====================
    case 'ranger_q': // Tên Xuyên Phá
      return (
        <>
          <path d="M9 39L37 11" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" opacity="0.35" />
          <path d="M10 38L36 12" stroke={p.pri} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M26 11L38 10L37 22L32 16Z" fill="#fff" stroke={p.sec} strokeWidth="1.4" />
          <path d="M10 32L10 38L16 38" fill="none" stroke="#bbf7d0" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 19L23 12M29 31L36 24" stroke={p.glow} strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        </>
      );
    case 'ranger_w': // Bắn Quạt 5 Tên
      return (
        <>
          <path d="M10 35C14 20 22 12 36 10" fill="none" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" />
          {[-0.45, -0.22, 0, 0.22, 0.45].map((a, i) => {
            const ang = -Math.PI / 4 + a;
            const x2 = 16 + Math.cos(ang) * 24;
            const y2 = 32 + Math.sin(ang) * 24;
            return <line key={i} x1="16" y1="32" x2={x2} y2={y2} stroke={i === 2 ? '#fff' : p.pri} strokeWidth={i === 2 ? 2.6 : 1.9} strokeLinecap="round" />;
          })}
          <circle cx="16" cy="32" r="4" fill={p.glow} />
        </>
      );
    case 'ranger_e': // Nhảy Lùi Bắn Trả
      return (
        <>
          <path d="M36 32C30 16 18 15 11 26" fill="none" stroke={p.pri} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M9 19L11 27L19 25" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 31L38 19" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="39,18 33,19 37,23" fill="#fff" />
        </>
      );
    case 'ranger_r': // Mưa Tên Ngọc Lục
      return (
        <>
          <ellipse cx="24" cy="36" rx="16" ry="5.5" fill="none" stroke={p.glow} strokeWidth="2.2" />
          <ellipse cx="24" cy="36" rx="9" ry="3" fill={p.glow} opacity="0.35" />
          {[[13, 8, 17, 31], [21, 6, 24, 34], [29, 8, 31, 32], [36, 12, 35, 30]].map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i === 1 ? '#fff' : p.pri} strokeWidth={i === 1 ? 3 : 2.2} strokeLinecap="round" />
          ))}
        </>
      );

    // ==================== 3. SÁT THỦ (4) ====================
    case 'assassin_q': // Ám Sát Lướt Chém
      return (
        <>
          <path d="M8 34Q22 24 38 12" fill="none" stroke={p.sec} strokeWidth="6" strokeLinecap="round" opacity="0.45" />
          <path d="M10 36L37 11" stroke={p.pri} strokeWidth="3" strokeLinecap="round" />
          <path d="M12 18L36 32" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="39,10 29,12 35,18" fill="#fff" />
        </>
      );
    case 'assassin_w': // Bom Khói Tàng Hình
      return (
        <>
          <circle cx="19" cy="28" r="10" fill="#6b21a8" opacity="0.7" />
          <circle cx="29" cy="26" r="11" fill="#4c1d95" opacity="0.75" />
          <circle cx="24" cy="19" r="9" fill="#9333ea" opacity="0.65" />
          <path d="M16 25Q24 19 32 25Q24 31 16 25Z" fill="#090d16" stroke={p.pri} strokeWidth="1.6" />
          <circle cx="24" cy="25" r="2.6" fill={p.pri} />
        </>
      );
    case 'assassin_e': // Phi Tiêu Chữ Thập
      return (
        <>
          <path d="M24 7L28 20L41 24L28 28L24 41L20 28L7 24L20 20Z" fill="#e2e8f0" stroke="#881337" strokeWidth="1.5" />
          <path d="M24 10L26.5 21L38 24L26.5 27L24 38L21.5 27L10 24L21.5 21Z" fill={p.pri} opacity="0.55" />
          <circle cx="24" cy="24" r="3.5" fill="#1f0510" stroke="#fff" strokeWidth="1.4" />
        </>
      );
    case 'assassin_r': // Ảnh Bộ Liên Trảm
      return (
        <>
          <path d="M8 12L40 36M40 12L8 36" stroke={p.glow} strokeWidth="5.5" strokeLinecap="round" opacity="0.45" />
          <path d="M9 13L39 35M39 13L9 35" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 7V41" stroke={p.pri} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="5" fill="#fff" />
        </>
      );

    // ==================== 4. HỘ VỆ (4) ====================
    case 'paladin_q': // Khiên Xung Kích
      return (
        <>
          <path d="M14 11H34V24C34 32 24 39 24 39C24 39 14 32 14 24Z" fill={p.pri} stroke="#1e3a8a" strokeWidth="2" />
          <path d="M24 14V34M17 22H31" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M7 22H12M36 22H41" stroke={p.sec} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 'paladin_w': // Thánh Quang Hộ Thể
      return (
        <>
          <circle cx="24" cy="24" r="16" fill={p.sec} opacity="0.22" stroke={p.pri} strokeWidth="2.4" />
          <polygon points="24,10 35,17 35,31 24,38 13,31 13,17" fill="none" stroke="#fff" strokeWidth="2" />
          <path d="M24 16V32M18 23H30" stroke={p.pri} strokeWidth="3.2" strokeLinecap="round" />
        </>
      );
    case 'paladin_e': // Trừng Phạt Thánh Búa
      return (
        <>
          <rect x="13" y="9" width="22" height="12" rx="3" fill={p.pri} stroke="#78350f" strokeWidth="1.6" />
          <path d="M24 21V39" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
          <path d="M10 34Q24 41 38 34" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="16" y1="13" x2="32" y2="13" stroke="#fff" strokeWidth="2" opacity="0.8" />
        </>
      );
    case 'paladin_r': // Phán Quyết Thánh Quang
      return (
        <>
          <rect x="18" y="4" width="12" height="34" fill={p.pri} opacity="0.35" />
          <path d="M24 6V38" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="M13 18H35" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="24" cy="36" rx="16" ry="5" fill="none" stroke={p.pri} strokeWidth="2.5" />
          <circle cx="24" cy="18" r="5" fill={p.pri} />
        </>
      );

    // ==================== 5. PHÁP SƯ (4) ====================
    case 'mage_q': // Băng Thương Xuyên Thấu
      return (
        <>
          <polygon points="39,9 26,15 10,36 16,38 33,22" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
          <polygon points="37,11 27,17 15,34 30,20" fill="#fff" opacity="0.7" />
          <path d="M12 16L18 16M15 13V19M31 32H37M34 29V35" stroke="#bae6fd" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'mage_w': // Sét Chuỗi Ma Pháp
      return (
        <>
          <path d="M29 6L14 24H25L18 42L35 21H24Z" fill="#22d3ee" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="13" cy="13" r="2.2" fill="#c084fc" />
          <circle cx="36" cy="34" r="2.5" fill="#c084fc" />
        </>
      );
    case 'mage_e': // Kết Giới Ngọc Lục
      return (
        <>
          <circle cx="24" cy="24" r="16" fill="#10b981" opacity="0.22" stroke="#34d399" strokeWidth="2.2" />
          <polygon points="24,10 36,31 12,31" fill="none" stroke="#fff" strokeWidth="1.8" />
          <polygon points="24,38 36,17 12,17" fill="none" stroke="#a855f7" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="4" fill="#34d399" />
        </>
      );
    case 'mage_r': // Tinh Vân Ngũ Hành
      return (
        <>
          <circle cx="24" cy="24" r="17" fill="none" stroke="#a855f7" strokeWidth="2.2" strokeDasharray="6 4" />
          <ellipse cx="24" cy="24" rx="17" ry="7" transform="rotate(-28 24 24)" fill="none" stroke="#38bdf8" strokeWidth="2.4" />
          <ellipse cx="24" cy="24" rx="17" ry="7" transform="rotate(28 24 24)" fill="none" stroke="#10b981" strokeWidth="2.2" />
          <circle cx="24" cy="24" r="6" fill="#fff" />
          <circle cx="24" cy="24" r="3.5" fill="#c084fc" />
        </>
      );

    // ==================== 6. THỢ SĂN BẪY (4) ====================
    case 'trapper_q': // Bẫy Gấu Sắt
      return (
        <>
          <ellipse cx="24" cy="28" rx="15" ry="9" fill="#334155" stroke="#cbd5e1" strokeWidth="2.2" />
          <path d="M12 24L16 17L20 23L24 16L28 23L32 17L36 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="24" cy="29" r="4.5" fill={p.pri} stroke="#14532d" strokeWidth="1.4" />
        </>
      );
    case 'trapper_w': // Rải Chông Gai
      return (
        <>
          {[[15, 29], [24, 18], [33, 30]].map(([cx, cy], i) => (
            <g key={i}>
              <polygon points={`${cx},${cy - 8} ${cx + 6},${cy + 5} ${cx - 6},${cy + 5}`} fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
              <circle cx={cx} cy={cy - 7} r="1.8" fill={p.pri} />
            </g>
          ))}
        </>
      );
    case 'trapper_e': // Lưới Dây Leo Trói
      return (
        <>
          <path d="M10 14Q24 20 38 14M10 24Q24 30 38 24M10 34Q24 40 38 34" fill="none" stroke={p.pri} strokeWidth="2.2" />
          <path d="M15 10V38M24 10V38M33 10V38" stroke="#4ade80" strokeWidth="2" />
          <circle cx="15" cy="14" r="2.2" fill="#fff" />
          <circle cx="33" cy="34" r="2.2" fill="#fff" />
        </>
      );
    case 'trapper_r': // Thiên La Địa Võng
      return (
        <>
          <circle cx="24" cy="24" r="16" fill="none" stroke={p.pri} strokeWidth="2.6" />
          <path d="M24 6V42M6 24H42M12 12L36 36M36 12L12 36" stroke="#86efac" strokeWidth="1.8" opacity="0.85" />
          <circle cx="24" cy="24" r="5" fill="#ef4444" stroke="#fff" strokeWidth="1.6" />
        </>
      );

    // ==================== 7. GIẢ KIM SƯ (4) ====================
    case 'alchemist_q': // Lọ Axit Ăn Mòn
      return (
        <>
          <rect x="20" y="8" width="8" height="5" rx="1.5" fill="#fde68a" />
          <path d="M21 13V18L12 33C11 36 13 39 16 39H32C35 39 37 36 36 33L27 18V13Z" fill="#365314" stroke="#e2e8f0" strokeWidth="1.8" />
          <path d="M15 30H33L35 34C35 36 33 37 31 37H17C15 37 13 36 13 34Z" fill="#a3e635" />
          <circle cx="21" cy="32" r="2" fill="#fff" />
          <circle cx="27" cy="26" r="1.8" fill="#bef264" />
        </>
      );
    case 'alchemist_w': // Mây Độc Lan Tỏa
      return (
        <>
          <circle cx="17" cy="27" r="9" fill="#65a30d" opacity="0.8" />
          <circle cx="30" cy="27" r="9.5" fill="#4d7c0f" opacity="0.85" />
          <circle cx="24" cy="19" r="10" fill="#84cc16" opacity="0.85" />
          <circle cx="20" cy="22" r="2.2" fill="#1a2e05" />
          <circle cx="28" cy="22" r="2.2" fill="#1a2e05" />
          <path d="M21 28H27" stroke="#1a2e05" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'alchemist_e': // Thuốc Tăng Tốc Hồi Phục
      return (
        <>
          <path d="M24 8C16 17 13 24 13 29C13 35 18 40 24 40C30 40 35 35 35 29C35 24 32 17 24 8Z" fill="#f97316" stroke="#ffedd5" strokeWidth="1.8" />
          <path d="M24 20V34M17 27H31" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
        </>
      );
    case 'alchemist_r': // Đại Hồng Thủy Axit
      return (
        <>
          <ellipse cx="24" cy="34" rx="17" ry="6" fill="#84cc16" opacity="0.7" stroke="#ecfccb" strokeWidth="1.8" />
          <path d="M14 29C14 19 20 12 24 8C28 12 34 19 34 29" fill="#a3e635" opacity="0.65" />
          <circle cx="19" cy="22" r="3" fill="#fff" opacity="0.8" />
          <circle cx="29" cy="26" r="2.2" fill="#fef08a" />
          <circle cx="24" cy="15" r="2" fill="#fff" />
        </>
      );

    // ==================== 8. MỤC SƯ (4) ====================
    case 'cleric_q': // Tia Sáng Thánh Thiện
      return (
        <>
          <path d="M9 39L38 10" stroke="#fef08a" strokeWidth="6" strokeLinecap="round" opacity="0.4" />
          <path d="M10 38L37 11" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M35 8V18M30 13H40" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 'cleric_w': // Hồi Máu & Thanh Tẩy
      return (
        <>
          <circle cx="24" cy="24" r="15" fill="#fef08a" opacity="0.22" stroke="#fde047" strokeWidth="2" />
          <rect x="20.5" y="12" width="7" height="24" rx="2" fill="#4ade80" stroke="#fff" strokeWidth="1.5" />
          <rect x="12" y="20.5" width="24" height="7" rx="2" fill="#4ade80" stroke="#fff" strokeWidth="1.5" />
        </>
      );
    case 'cleric_e': // Khiên Ánh Sáng
      return (
        <>
          <circle cx="24" cy="24" r="15" fill="none" stroke="#fff" strokeWidth="2.8" />
          <circle cx="24" cy="24" r="10" fill="#fde047" opacity="0.35" />
          <path d="M24 8V13M24 35V40M8 24H13M35 24H40" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 'cleric_r': // Thánh Vực Thiên Sứ
      return (
        <>
          <path d="M24 27C16 25 9 18 8 10C15 11 20 15 24 21C28 15 33 11 40 10C39 18 32 25 24 27Z" fill="#fff" stroke="#eab308" strokeWidth="1.5" />
          <ellipse cx="24" cy="11" rx="8" ry="2.6" fill="none" stroke="#fde047" strokeWidth="2.2" />
          <path d="M24 23V40M18 32H30" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        </>
      );

    // ==================== 9. THỢ RÈN (4) ====================
    case 'blacksmith_q': // Búa Nện Phá Giáp
      return (
        <>
          <rect x="14" y="10" width="22" height="12" rx="2.5" transform="rotate(-22 25 16)" fill="#cbd5e1" stroke="#7c2d12" strokeWidth="1.8" />
          <path d="M22 21L12 38" stroke="#92400e" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M32 28L39 34M27 33L33 40" stroke="#f97316" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    case 'blacksmith_w': // Giáp Gai Nóng Chảy
      return (
        <>
          <circle cx="24" cy="24" r="13" fill="#431407" stroke="#fb923c" strokeWidth="2.6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return <line key={deg} x1={24 + Math.cos(a) * 12} y1={24 + Math.sin(a) * 12} x2={24 + Math.cos(a) * 18} y2={24 + Math.sin(a) * 18} stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />;
          })}
          <circle cx="24" cy="24" r="5" fill="#f97316" />
        </>
      );
    case 'blacksmith_e': // Sóng Lửa Lò Rèn
      return (
        <>
          <path d="M9 34C14 20 20 12 24 8C28 14 34 20 39 34Z" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.5" />
          <path d="M15 35C18 25 21 19 24 15C27 19 30 25 33 35Z" fill="#fde047" />
          <path d="M8 38H40" stroke="#fb923c" strokeWidth="2.8" strokeLinecap="round" />
        </>
      );
    case 'blacksmith_r': // Búa Thần Rèn Lửa
      return (
        <>
          <path d="M10 35H38L34 26H14Z" fill="#64748b" stroke="#ffedd5" strokeWidth="1.6" />
          <rect x="16" y="7" width="16" height="10" rx="2" fill="#f97316" stroke="#fef08a" strokeWidth="1.8" />
          <path d="M24 17V26" stroke="#fff" strokeWidth="3.5" />
          <path d="M9 24L15 21M39 24L33 21M12 16L16 18M36 16L32 18" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );

    // ==================== 10. NHẠC CÔNG (4) ====================
    case 'bard_q': // Nốt Nhạc Sóng Âm
      return (
        <>
          <path d="M18 33V13L35 9V29" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="14.5" cy="33.5" rx="4.5" ry="3.2" fill="#f472b6" stroke="#fff" strokeWidth="1.4" />
          <ellipse cx="31.5" cy="29.5" rx="4.5" ry="3.2" fill="#c084fc" stroke="#fff" strokeWidth="1.4" />
        </>
      );
    case 'bard_w': // Khúc Ca Tăng Tốc
      return (
        <>
          <path d="M11 24C16 14 22 14 27 24C32 34 36 30 39 20" fill="none" stroke="#f472b6" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M11 30C16 20 22 20 27 30C32 40 36 36 39 26" fill="none" stroke="#e879f9" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <circle cx="38" cy="14" r="3" fill="#fef08a" />
        </>
      );
    case 'bard_e': // Hợp Âm Mê Hoặc
      return (
        <>
          <circle cx="24" cy="24" r="16" fill="none" stroke="#f472b6" strokeWidth="2" />
          <circle cx="24" cy="24" r="10" fill="none" stroke="#e879f9" strokeWidth="2.2" />
          <circle cx="24" cy="24" r="4.5" fill="#fff" />
        </>
      );
    case 'bard_r': // Giao Hưởng Tối Thượng
      return (
        <>
          <path d="M14 38C10 24 14 10 26 8C34 10 38 18 34 38Z" fill="none" stroke="#fde047" strokeWidth="2.4" />
          <line x1="19" y1="13" x2="19" y2="36" stroke="#f472b6" strokeWidth="1.8" />
          <line x1="24" y1="10" x2="24" y2="36" stroke="#fff" strokeWidth="2" />
          <line x1="29" y1="12" x2="29" y2="36" stroke="#c084fc" strokeWidth="1.8" />
          <circle cx="11" cy="12" r="2.2" fill="#f472b6" />
          <circle cx="38" cy="13" r="2.5" fill="#38bdf8" />
        </>
      );

    // ==================== 11. CƠ GIÁP GUNDAM (4) ====================
    case 'gundam_q': // Súng Trường Beam
      return (
        <>
          <path d="M8 29L38 15" stroke="#06b6d4" strokeWidth="8" strokeLinecap="round" opacity="0.4" />
          <path d="M9 28L38 15" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="40,14 31,13 34,21" fill="#67e8f9" />
          <rect x="8" y="25" width="9" height="7" rx="2" fill="#e2e8f0" stroke="#0c4a6e" strokeWidth="1.4" />
        </>
      );
    case 'gundam_w': // Song Đao Beam Chữ X
      return (
        <>
          <path d="M10 10L38 38" stroke="#f472b6" strokeWidth="6" strokeLinecap="round" opacity="0.45" />
          <path d="M38 10L10 38" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" opacity="0.45" />
          <path d="M11 11L37 37M37 11L11 37" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="24" r="4" fill="#67e8f9" />
        </>
      );
    case 'gundam_e': // Phản Lực GN Dash
      return (
        <>
          <polygon points="24,8 37,26 29,26 32,39 16,39 19,26 11,26" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="24,14 30,24 18,24" fill="#fff" />
          <path d="M19 41L17 45M24 40V45M29 41L31 45" stroke="#67e8f9" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 'gundam_r': // Pháo Hạt Newtype Beam Cannon
      return (
        <>
          <circle cx="24" cy="24" r="17" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 3" />
          <path d="M6 24H42M24 6V42" stroke="#67e8f9" strokeWidth="2" opacity="0.7" />
          <polygon points="24,11 35,17.5 35,30.5 24,37 13,30.5 13,17.5" fill="#0284c7" stroke="#fff" strokeWidth="2" />
          <circle cx="24" cy="24" r="6.5" fill="#fff" />
          <circle cx="24" cy="24" r="3.5" fill="#38bdf8" />
        </>
      );

    default:
      return <circle cx="24" cy="24" r="12" fill={p.pri} stroke="#fff" strokeWidth="2" />;
  }
}

export function MobaSkillIcon({ skillId = 'farmer_q', size = 44 }) {
  const key = String(skillId || 'farmer_q');
  const [rolePrefix, slot] = key.split('_');
  const p = ROLE_PALETTE[rolePrefix] || ROLE_PALETTE.farmer;
  const isUlt = slot === 'r';
  const uid = `sk_${key}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      style={{ display: 'block', pointerEvents: 'none', flexShrink: 0 }}
    >
      <defs>
        <radialGradient id={`${uid}_bg`} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </radialGradient>
        <radialGradient id={`${uid}_gl`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.glow} stopOpacity="0.48" />
          <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}_sh`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Nền màu sâu theo hệ */}
      <rect x="1" y="1" width="46" height="46" rx="8" fill={`url(#${uid}_bg)`} />
      {/* Quầng sáng trung tâm */}
      <circle cx="24" cy="24" r="20" fill={`url(#${uid}_gl)`} />
      {/* Đồ họa chiêu thức chính */}
      {renderArt(key, p)}
      {/* Ánh bóng kính phía trên */}
      <rect x="2" y="2" width="44" height="22" rx="7" fill={`url(#${uid}_sh)`} />
      {/* Viền trong tinh xảo (Ulti viền vàng rực) */}
      <rect
        x="1.5"
        y="1.5"
        width="45"
        height="45"
        rx="7.5"
        stroke={isUlt ? '#fde047' : p.rim}
        strokeWidth={isUlt ? 1.8 : 1.1}
        strokeOpacity={isUlt ? 0.85 : 0.4}
      />
    </svg>
  );
}

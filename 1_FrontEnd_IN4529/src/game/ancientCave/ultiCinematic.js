// ============================================================================
// ultiCinematic.js — Hệ Thống Cinematic Tuyệt Kỹ (Ulti) cho 11 Role
// • PvE / Training: Tối nền 60% + chân dung bay chéo + ấn tự + slow-mo 0.32x (~0.6s)
// • PvP: Splash gọn phía trên (KHÔNG slow-mo ván đấu để giữ công bằng đối kháng)
// ============================================================================

export const ROLE_ULTI_CINEMATICS = {
  Farmer:     { seal: '農', title: 'MÙA MÀNG BỘI THU',      c1: '#facc15', c2: '#92400e', subtitle: 'ĐẠI ĐỊA HOÀNG KIM' },
  Ranger:     { seal: '箭', title: 'MƯA TÊN NGỌC LỤC',      c1: '#4ade80', c2: '#065f46', subtitle: 'BÁCH PHÁT BÁCH TRÚNG' },
  Assassin:   { seal: '斬', title: 'ẢNH BỘ LIÊN TRẢM',      c1: '#fb7185', c2: '#4c0519', subtitle: 'VÔ ẢNH ĐOẠT MỆNH' },
  Paladin:    { seal: '聖', title: 'PHÁN QUYẾT THÁNH QUANG',c1: '#fde047', c2: '#1e3a8a', subtitle: 'KHIÊN THẦN BẤT HOẠI' },
  Mage:       { seal: '法', title: 'TINH VÂN NGŨ HÀNH',     c1: '#a855f7', c2: '#064e3b', subtitle: 'CỔ NGỮ ĐẠI MA PHÁP' },
  Trapper:    { seal: '罠', title: 'THIÊN LA ĐỊA VÕNG',     c1: '#a3e635', c2: '#14532d', subtitle: 'SĂN MỒI TUYỆT ĐỐI' },
  Alchemist:  { seal: '錬', title: 'ĐẠI HỒNG THỦY AXIT',    c1: '#bef264', c2: '#365314', subtitle: 'GIẢ KIM ĂN MÒN' },
  Cleric:     { seal: '光', title: 'THÁNH VỰC THIÊN SỨ',    c1: '#fef9c3', c2: '#713f12', subtitle: 'ÁNH SÁNG CỨU RỖI' },
  Blacksmith: { seal: '鍛', title: 'BÚA THẦN RÈN LỬA',      c1: '#fb923c', c2: '#7c2d12', subtitle: 'LÒ RÈN CHẤN ĐỊA' },
  Bard:       { seal: '響', title: 'GIAO HƯỞNG TỐI THƯỢNG', c1: '#f472b6', c2: '#581c87', subtitle: 'SÓNG ÂM HỦY DIỆT' },
  Gundam:     { seal: '機', title: 'NEWTYPE BEAM CANNON',   c1: '#38bdf8', c2: '#0c4a6e', subtitle: 'PHÁO HẠT GN TỐI ĐA' },
};

export function createUltiCinematicController() {
  let active = null; // { roleId, meta, timer, maxTimer, isPvp, casterName }

  function trigger(roleId, { isPvp = false, casterName = '' } = {}) {
    const meta = ROLE_ULTI_CINEMATICS[roleId] || ROLE_ULTI_CINEMATICS.Farmer;
    active = {
      roleId,
      meta,
      timer: isPvp ? 1.15 : 0.68,
      maxTimer: isPvp ? 1.15 : 0.68,
      isPvp: Boolean(isPvp),
      casterName,
    };
  }

  function update(realDt) {
    if (!active) return;
    active.timer -= realDt;
    if (active.timer <= 0) active = null;
  }

  /** Hệ số chậm thời gian: 0.32x trong 0.42s đỉnh của PvE/Training; PvP luôn = 1.0 */
  function getTimeScale() {
    if (!active || active.isPvp) return 1.0;
    const elapsed = active.maxTimer - active.timer;
    if (elapsed < 0.42) return 0.32;
    return 1.0;
  }

  function getSnapshot() {
    if (!active) return null;
    return {
      roleId: active.roleId,
      seal: active.meta.seal,
      title: active.meta.title,
      subtitle: active.meta.subtitle,
      c1: active.meta.c1,
      c2: active.meta.c2,
      isPvp: active.isPvp,
      casterName: active.casterName,
      progress: 1 - active.timer / Math.max(0.01, active.maxTimer),
    };
  }

  function clear() {
    active = null;
  }

  return { trigger, update, getTimeScale, getSnapshot, clear };
}

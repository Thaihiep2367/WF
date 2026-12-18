// ============================================================================
// questEngine.js — Hệ thống Nhiệm Vụ Tuần (7 ngày game) & Nhiệm Vụ Tháng (28 ngày game)
// - Tự động reset tiến độ khi Lịch trong game bước sang Tuần mới hoặc Tháng/Mùa mới!
// - Lưu trữ ngay trong snapshot.questState (đồng bộ lên PostgreSQL Cloud Save).
// ============================================================================
import { getGameCalendar } from './worldTimeWeather';

export const WEEKLY_QUEST_DEFS = [
  {
    id: 'wk_vocab',
    metric: 'vocab_correct',
    icon: '📖',
    title: 'Học Giả Chăm Chỉ',
    desc: 'Giải đúng 20 từ vựng tiếng Anh (trong Hang Động hoặc Bắt sâu)',
    target: 20,
    gold: 350,
    exp: 80,
  },
  {
    id: 'wk_harvest',
    metric: 'harvest_crop',
    icon: '🌾',
    title: 'Mùa Màng Bội Thu',
    desc: 'Thu hoạch 10 cây nông sản chín trên Nông Trại',
    target: 10,
    gold: 250,
    exp: 60,
  },
  {
    id: 'wk_battle',
    metric: 'battle_win',
    icon: '⚔️',
    title: 'Dũng Sĩ Hang Động',
    desc: 'Chiến thắng 3 trận Hang Động (Solo hoặc Co-op)',
    target: 3,
    gold: 450,
    exp: 120,
  },
  {
    id: 'wk_pest',
    metric: 'pest_cured',
    icon: '🐛',
    title: 'Bảo Vệ Vườn Cây',
    desc: 'Giải trắc nghiệm từ vựng diệt 2 sâu bệnh trên ruộng',
    target: 2,
    gold: 250,
    exp: 60,
  },
  {
    id: 'wk_npc',
    metric: 'npc_interact',
    icon: '💬',
    title: 'Dân Làng Thân Thiện',
    desc: 'Trò chuyện hoặc giao dịch 5 lần với các NPC Làng Cổ',
    target: 5,
    gold: 200,
    exp: 50,
  },
  {
    id: 'wk_coop_water',
    metric: 'coop_water',
    icon: '💧',
    title: 'Hàng Xóm Tốt Bụng (Co-op)',
    desc: 'Tưới nước giúp nông trại của bạn bè 5 lần trong chế độ Co-op',
    target: 5,
    gold: 300,
    exp: 70,
  },
  {
    id: 'wk_coop_battle',
    metric: 'coop_battle_win',
    icon: '🤝',
    title: 'Đồng Đội Ăn Ý (Co-op)',
    desc: 'Cùng bạn bè chiến thắng 2 trận Hang Động Co-op',
    target: 2,
    gold: 500,
    exp: 130,
  },
];

export const WEEKLY_MILESTONES = [
  { id: 'wk_mile_3', needDone: 3, label: 'Rương Tuần (3/5)', gold: 400, exp: 100, collectiblePool: null },
  {
    id: 'wk_mile_5',
    needDone: 5,
    label: 'Đại Rương Tuần (5/5)',
    gold: 800,
    exp: 200,
    collectiblePool: ['shard_blue', 'shard_red', 'cluster_green', 'key_gem_blue', 'boba_matcha', 'music_box'],
  },
];

export const MONTHLY_QUEST_DEFS = [
  {
    id: 'mo_vocab',
    metric: 'vocab_correct',
    icon: '🧠',
    title: 'Bậc Thầy Từ Vựng',
    desc: 'Giải đúng tổng cộng 80 từ vựng tiếng Anh trong tháng',
    target: 80,
    gold: 1500,
    exp: 350,
  },
  {
    id: 'mo_harvest',
    metric: 'harvest_crop',
    icon: '🚜',
    title: 'Đại Điền Chủ',
    desc: 'Thu hoạch 40 cây nông sản chín trong tháng',
    target: 40,
    gold: 1200,
    exp: 250,
  },
  {
    id: 'mo_battle',
    metric: 'battle_win',
    icon: '🐉',
    title: 'Chinh Phục Hang Sâu',
    desc: 'Chiến thắng 10 trận Hang Động trong tháng',
    target: 10,
    gold: 2000,
    exp: 400,
  },
  {
    id: 'mo_gacha',
    metric: 'gacha_pull',
    icon: '✨',
    title: 'Nhà Sưu Tầm Cổ Vật',
    desc: 'Quay Gacha Cổ Vật 5 lần trong Khu Ma Thuật',
    target: 5,
    gold: 1500,
    exp: 300,
  },
];

export const MONTHLY_MILESTONES = [
  {
    id: 'mo_mile_4',
    needDone: 4,
    label: 'Đại Rương Mùa (4/4)',
    gold: 3000,
    exp: 600,
    collectiblePool: ['crystal_orb', 'floating_spellbook', 'rune_tablet', 'golden_trophy', 'snow_globe', 'cheese_blue'],
  },
];

/** Đảm bảo questState khớp đúng Tuần & Tháng hiện tại của Lịch trong game */
export function ensureQuestStateForDay(rawState, gameDay = 1) {
  const cal = getGameCalendar(gameDay);
  const src = rawState && typeof rawState === 'object' ? rawState : {};
  let changed = false;

  let weekly = src.weekly;
  if (!weekly || weekly.weekNum !== cal.week) {
    weekly = { weekNum: cal.week, metrics: {}, claimed: {} };
    changed = true;
  }

  let monthly = src.monthly;
  if (!monthly || monthly.monthNum !== cal.month) {
    monthly = { monthNum: cal.month, metrics: {}, claimed: {} };
    changed = true;
  }

  return {
    state: {
      weekly: {
        weekNum: weekly.weekNum,
        metrics: { ...(weekly.metrics || {}) },
        claimed: { ...(weekly.claimed || {}) },
      },
      monthly: {
        monthNum: monthly.monthNum,
        metrics: { ...(monthly.metrics || {}) },
        claimed: { ...(monthly.claimed || {}) },
      },
    },
    changed,
    calendar: cal,
  };
}

/** Cộng tiến độ nhiệm vụ cho cả Tuần & Tháng theo metric */
export function addQuestMetric(rawState, gameDay, metric, delta = 1) {
  const inc = Math.max(0, Math.floor(Number(delta) || 0));
  const { state } = ensureQuestStateForDay(rawState, gameDay);
  if (inc <= 0 || !metric) return state;
  state.weekly.metrics[metric] = (state.weekly.metrics[metric] || 0) + inc;
  state.monthly.metrics[metric] = (state.monthly.metrics[metric] || 0) + inc;
  return state;
}

/** Đếm số phần thưởng Nhiệm vụ (Tuần + Tháng + Mốc) đang sẵn sàng bấm Nhận (để hiện chấm đỏ!) */
export function countClaimableQuests(rawState, gameDay = 1) {
  const { state } = ensureQuestStateForDay(rawState, gameDay);
  let count = 0;

  let wkDone = 0;
  for (const q of WEEKLY_QUEST_DEFS) {
    const prog = state.weekly.metrics[q.metric] || 0;
    if (prog >= q.target) {
      wkDone += 1;
      if (!state.weekly.claimed[q.id]) count += 1;
    }
  }
  for (const m of WEEKLY_MILESTONES) {
    if (wkDone >= m.needDone && !state.weekly.claimed[m.id]) count += 1;
  }

  let moDone = 0;
  for (const q of MONTHLY_QUEST_DEFS) {
    const prog = state.monthly.metrics[q.metric] || 0;
    if (prog >= q.target) {
      moDone += 1;
      if (!state.monthly.claimed[q.id]) count += 1;
    }
  }
  for (const m of MONTHLY_MILESTONES) {
    if (moDone >= m.needDone && !state.monthly.claimed[m.id]) count += 1;
  }

  return count;
}

// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] BattleStageView.jsx — Võ Đài 10 Màn Multi-Wave
// - Đồng bộ hóa trạng thái HP / Quái / Wave bằng Ref song song State (diệt 100% lỗi React 18 batching!).
// - Chỉ THUA khi CẢ 3 QUẢ MÁU đều về 0 HP; quả nào về 0 HP bị tiêu hao thật khỏi kho Nông Trại!
// - Khay chữ cái xáo trộn Pixel + Độ khó tăng theo 10 Màn (Màn 7-10 thêm chữ nhiễu & giới hạn 45-50s).
// - Dùng vật phẩm hạ quái cuối -> Chuyển đợt / CHIẾN THẮNG NGAY LẬP TỨC không chờ lượt!
// ============================================================================
import React, { useEffect, useRef, useState, useCallback } from 'react';
import vocab100 from '../data/vocab_100.json';
import { CROPS, ROLES, ROLE_ULTIMATES, PET_MAP, COMBAT_ITEMS, MONSTER_DEFS, STAGES, EFFECT_GUIDE, heroSpritePath, getEffectiveCropHp, getMonsterRewards, getCollectionBonuses } from '../data/gameCatalog';
import { renderBattleCanvas, getMonsterPositions, getStatusIconHitboxes, getMonsterEffectKeys, preloadBattleVfx } from '../game/battleVfxCanvas';
import { soundFx } from '../game/soundFx';
import { getStageVfxProfile, createSeededRng, COOP_BATTLE_PINGS } from '../game/stageVfxProfile';
import { coopClient } from '../services/coopClient';
import BookCodexModal, { PixelBookIcon } from './BookCodexModal';
import PixelFxSprite from './PixelFxSprite';

/** Hiển thị chuỗi số nguyên bằng ảnh Pixel thật trong public/assets/UI/Numbers/ */
function PixelNumber({ value, height = '1.35rem' }) {
  const digits = String(Math.max(0, Math.floor(value))).split('');
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.08rem' }}>
      {digits.map((d, i) => (
        <img key={i} src={`/assets/UI/Numbers/${d}.png`} alt={d} style={{ height, width: 'auto' }} />
      ))}
    </span>
  );
}

/** Thời gian cơ bản theo 5 Cấp Độ Màn (Dễ 1-5: 60s, Trung bình 6-10: 55s, Khó 11-15: 50s, Siuuu khó 16-20: 45s, Sử thi 21-25: 40s) */
function getStageBaseTimer(stageId) {
  if (stageId >= 21) return 40;
  if (stageId >= 16) return 45;
  if (stageId >= 11) return 50;
  if (stageId >= 6)  return 55;
  return 60;
}

/** Tạo khay chữ cái xáo trộn (Fisher-Yates) — chỉ lấy đúng đủ các chữ cái của từ, không thêm chữ nhiễu! */
function buildScrambledTiles(word, role) {
  const chars = (word || '').toUpperCase().split('');
  const tiles = chars.map((ch, idx) => ({ id: `${idx}_${ch}`, ch, used: false, isDecoy: false }));
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  if (new Set(chars).size > 1 && tiles.map(t => t.ch).join('').startsWith(chars.join(''))) {
    const swapIdx = tiles.findIndex(t => t.ch !== tiles[0].ch);
    if (swapIdx > 0) [tiles[0], tiles[swapIdx]] = [tiles[swapIdx], tiles[0]];
  }

  const filled = [];
  // Xạ Thủ tự mở sẵn chữ cái đầu tiên từ khay chữ cái xáo trộn
  if (role === 'Ranger' && chars.length > 0) {
    const t = tiles.find(x => !x.used && x.ch === chars[0]);
    if (t) {
      t.used = true;
      filled.push({ ch: t.ch, tileId: t.id });
    }
  }
  return { tiles, filled };
}

/** Tạo 1 con quái sống từ mã trong MONSTER_DEFS (nhân HP theo số người Co-op chuẩn Genshin!) */
function spawnMonster(code, uid, hpMult = 1) {
  const def = MONSTER_DEFS[code] || MONSTER_DEFS.slime;
  const scaledHp = Math.max(1, Math.ceil(def.hp * Math.max(1, hpMult)));
  return {
    uid, code: def.code, name: def.name, img: def.img, json: def.json, vfx: def.vfx,
    impactVfx: def.impactVfx || null,
    attackStyle: def.attackStyle || 'melee',
    hopArc: def.hopArc || 20,
    trailColor: def.trailColor || null,
    hp: scaledHp, maxHp: scaledHp, timer: def.timer, maxTimer: def.timer, dmg: def.dmg,
    armor: def.armor || 0, taunt: !!def.taunt, stealth: !!def.stealth, flying: !!def.flying,
    thorns: !!def.thorns, poison: !!def.poison, burn: !!def.burn, cutSec: def.cutSec || 0,
    lifesteal: !!def.lifesteal, bomb: !!def.bomb, blind: !!def.blind,
    pierceScarecrow: !!def.pierceScarecrow, healer: !!def.healer, hideChar: !!def.hideChar,
    shuffleTiles: !!def.shuffleTiles, goldBonus: def.goldBonus || 0,
    maxDmgPerHit: def.maxDmgPerHit || 0,
    rank: def.rank || 1,
    boss: !!def.boss, alive: true, rewarded: false, flashUntil: 0, lungePx: 0, anim: null, acid: false, burning: false,
    frozen: false, triggered70: false, triggered35: false, bossRot: 0,
  };
}

export default function BattleStageView({
  snapshot, stageNumber, loadoutCrops, activeBagCodes,
  onMarkSeen, onMarkEffectsSeen, onConsumeItem, onCompleteBattle, onRetreat,
  devControllerRef,
  coopBattle = null,
  myUserId = ''
}) {
  const isCoop = Boolean(coopBattle && (coopBattle.participants?.length || 0) > 1);
  const coopHpMult = isCoop ? (Number(coopBattle.hpMultiplier) || 1) : 1;
  const coopBonusPct = isCoop ? (Number(coopBattle.bonusPct) || 0) : 0;
  const [coopTurnUserId, setCoopTurnUserId] = useState(() => coopBattle?.currentTurnUserId || '');
  const [coopParticipants, setCoopParticipants] = useState(() => coopBattle?.participants || []);
  const [coopPingBanner, setCoopPingBanner] = useState(null);
  const [showPingMenu, setShowPingMenu] = useState(false);
  const [coopSummary, setCoopSummary] = useState(null);
  const lastCombatSeqRef = useRef(0);
  const stageVfx = getStageVfxProfile(stageNumber);
  const seededRngRef = useRef(createSeededRng(coopBattle?.battleSeed || stageNumber * 7919));
  const teammateLungeRef = useRef({});
  const isMyCoopTurn = !isCoop || String(coopTurnUserId || '').toLowerCase() === String(myUserId || '').toLowerCase();
  const isMyCoopTurnRef = useRef(isMyCoopTurn);
  useEffect(() => { isMyCoopTurnRef.current = isMyCoopTurn; }, [isMyCoopTurn]);
  const activeCoopActor = coopParticipants.find(p => String(p.userId || '').toLowerCase() === String(coopTurnUserId || '').toLowerCase());

  const stage = STAGES.find(s => s.id === stageNumber) || STAGES[0];
  const roleDef = ROLES[snapshot.role] || ROLES.Farmer;
  const roleUlt = ROLE_ULTIMATES[snapshot.role] || ROLE_ULTIMATES.Farmer;
  const activePetDef = snapshot.activePet ? (PET_MAP[snapshot.activePet] || null) : null;
  const colBonuses = getCollectionBonuses(snapshot.collectibles);
  // Quả tủ bắt buộc: KHÔNG mang quả tủ (favCount === 0) -> TẮT toàn bộ kỹ năng Role, chỉ có HP thuần!
  const favCount = roleDef.favorite ? loadoutCrops.filter(k => k === roleDef.favorite).length : 0;
  const hasRoleSkill = favCount > 0;
  const petExtraSec = activePetDef?.id === 'cat_white' ? 8 : 0;
  const stageBaseSec = getStageBaseTimer(stage.id) + (snapshot.role === 'Bard' && hasRoleSkill ? favCount * 5 : 0) + petExtraSec + (colBonuses.extraSec || 0);

  // Khởi tạo 3 Quả Máu + Ref đồng bộ tuyệt đối (KHÔNG BAO GIỜ BỊ LỖI CHẾT OAN DO REACT BATCHING!)
  const initialFruits = loadoutCrops.map((k, idx) => {
    const hp = getEffectiveCropHp(snapshot.role, k) + (idx === 0 ? (colBonuses.firstCropHp || 0) : 0);
    return { idx, key: k, hp, maxHp: hp };
  });
  const [fruits, setFruits] = useState(initialFruits);
  const fruitsRef = useRef(initialFruits);

  const initScarecrow = (snapshot.role === 'Farmer' && hasRoleSkill) ? favCount : 0;
  const [scarecrowHp, setScarecrowHp] = useState(initScarecrow);
  const scarecrowRef = useRef(initScarecrow);

  const [waveIdx, setWaveIdx] = useState(0);
  const waveIdxRef = useRef(0);

  const initMonsters = stage.waves[0].map((c, i) => spawnMonster(c, `w0_${i}`, coopHpMult));
  const [monsters, setMonsters] = useState(initMonsters);
  const monstersRef = useRef(initMonsters);
  const [targetIdx, setTargetIdx] = useState(0);

  const syncFruits = (next) => { fruitsRef.current = next; setFruits(next); };
  const syncScarecrow = (val) => { scarecrowRef.current = val; setScarecrowHp(val); };
  const syncMonsters = (next) => { monstersRef.current = next; setMonsters(next); };

  // Chọn từ vựng phân tầng độ khó theo 5 Cấp Độ Màn + 35% ưu tiên ôn từ hay sai (NeedReview)!
  const usedIdsRef = useRef(new Set());
  const needReviewSetRef = useRef(new Set(snapshot.needReviewVocabIds || []));
  const pickNextWord = useCallback(() => {
    const unused = vocab100.filter(w => !usedIdsRef.current.has(w.id));
    const base = unused.length ? unused : vocab100;
    const reviewPool = base.filter(w => needReviewSetRef.current.has(w.id));
    if (reviewPool.length > 0 && Math.random() < 0.35) {
      const rw = reviewPool[Math.floor(Math.random() * reviewPool.length)];
      usedIdsRef.current.add(rw.id);
      return { ...rw, isNeedReview: true };
    }
    let tierPool = base;
    if (stage.id <= 5)       tierPool = base.filter(w => w.word.length <= 5);
    else if (stage.id <= 10) tierPool = base.filter(w => w.word.length >= 5 && w.word.length <= 7);
    else if (stage.id <= 15) tierPool = base.filter(w => w.word.length >= 6 && w.word.length <= 8);
    else if (stage.id <= 20) tierPool = base.filter(w => w.word.length >= 6 && w.word.length <= 9);
    else                     tierPool = base.filter(w => w.word.length >= 7);
    const list = tierPool.length ? tierPool : base;
    const w = list[Math.floor(Math.random() * list.length)];
    usedIdsRef.current.add(w.id);
    return { ...w, isNeedReview: needReviewSetRef.current.has(w.id) };
  }, [stage.id]);

  const [wordObj, setWordObj] = useState(() => pickNextWord());
  const [letterTiles, setLetterTiles] = useState([]);
  const [filledSlots, setFilledSlots] = useState([]);
  const typed = filledSlots.map(s => s.ch).join('');
  const [timeLeft, setTimeLeft] = useState(stageBaseSec);
  const [turnMaxSec, setTurnMaxSec] = useState(stageBaseSec);
  const [timerFrozen, setTimerFrozen] = useState(false);
  const [showVnHint, setShowVnHint] = useState(false);

  // Trạng thái chiến thuật & Buff/Debuff (kèm Ref đồng bộ cho các hàm async!)
  const [combo, setCombo] = useState(0);
  const maxComboRef = useRef(0);
  const petBuffed = Boolean(activePetDef && snapshot.petBuffed);
  const petMaxCd = activePetDef ? Math.max(1, (activePetDef.cooldown || 3) - (petBuffed ? 1 : 0)) : 3;
  const initPetShield = (activePetDef?.id === 'dog_brown' ? 1 : 0) + (colBonuses.startShield || 0);
  const [holyShield, setHolyShield] = useState(initPetShield);
  const holyShieldRef = useRef(initPetShield);
  const syncHolyShield = (v) => { holyShieldRef.current = v; setHolyShield(v); };
  const [petCd, setPetCd] = useState(0); // Hồi chiêu chủ động của thú cưng (0 = sẵn sàng bấm!)
  const [ultCharge, setUltCharge] = useState(0); // Thanh Nộ Tuyệt Kỹ 0..100% (đủ 100% Khai Triển Lãnh Địa!)

  const [dmgMult, setDmgMult] = useState(1);
  const [immuneTurns, setImmuneTurns] = useState(0);
  const immuneTurnsRef = useRef(0);
  const syncImmune = (v) => { immuneTurnsRef.current = v; setImmuneTurns(v); };

  const [thornTurns, setThornTurns] = useState(0);
  const thornTurnsRef = useRef(0);
  const syncThorn = (v) => { thornTurnsRef.current = v; setThornTurns(v); };

  const [heroPoison, setHeroPoison] = useState(false);
  const heroPoisonRef = useRef(false);
  const syncPoison = (v) => { heroPoisonRef.current = v; setHeroPoison(v); };

  const [heroBurn, setHeroBurn] = useState(false);
  const heroBurnRef = useRef(false);
  const syncBurn = (v) => { heroBurnRef.current = v; setHeroBurn(v); };

  const [heroChilled, setHeroChilled] = useState(false);

  const [clueBlind, setClueBlind] = useState(false);
  const [obscuredIdx, setObscuredIdx] = useState(-1);
  const [usedBlitzBonus, setUsedBlitzBonus] = useState(false);
  const [firstHitWave, setFirstHitWave] = useState(true);
  const [usedEmeraldRing, setUsedEmeraldRing] = useState(false);
  const usedEmeraldRef = useRef(false);
  const bonusGoldRef = useRef(0);
  const bonusExpRef = useRef(0);

  const [combatLog, setCombatLog] = useState(
    `Màn ${stage.id} (${stage.tier}) bắt đầu! Ghép từ tiếng Anh & bấm Enter để tung chiêu!`
  );

  // UI Popups & Kết quả trận đấu
  const [bagOpen, setBagOpen] = useState(false);
  const [bagHover, setBagHover] = useState('Rê chuột vào vật phẩm để xem kỹ năng!');
  const [rolePopup, setRolePopup] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);        // Sách Bách Khoa ở góc màn hình trận đấu (Quái, Hiệu ứng, Vật phẩm, Role, Từ vựng!)
  const [effectPopup, setEffectPopup] = useState(null);     // { effectObj, ownerName } khi click icon hiệu ứng!
  const [retreatConfirm, setRetreatConfirm] = useState(false); // Xác nhận rút lui giữa trận (mất tất cả 3 quả!)
  const [seenLocal, setSeenLocal] = useState(() => new Set(snapshot.seenMonsters || []));
  const seenEffectsRef = useRef(new Set(snapshot.seenEffects || []));
  const recordEffectsSeen = useCallback((keys) => {
    const fresh = [];
    for (const k of keys) {
      if (k && !seenEffectsRef.current.has(k)) {
        seenEffectsRef.current.add(k);
        fresh.push(k);
      }
    }
    if (fresh.length && onMarkEffectsSeen) onMarkEffectsSeen(fresh);
  }, [onMarkEffectsSeen]);
  const [newMonsterQueue, setNewMonsterQueue] = useState([]);
  const [practiced, setPracticed] = useState([]);
  const practicedRef = useRef([]);
  const recordWord = (entry) => {
    const existingIdx = practicedRef.current.findIndex(p => p.vocabId === entry.vocabId);
    let next;
    if (existingIdx >= 0) {
      next = practicedRef.current.map((p, idx) => (idx === existingIdx ? { ...p, ...entry } : p));
    } else {
      next = [...practicedRef.current, entry];
    }
    practicedRef.current = next;
    setPracticed(next);
  };

  const [outcome, setOutcome] = useState(null);
  const outcomeRef = useRef(null);
  const [cinematic, setCinematic] = useState(null); // null | { kind: 'intro'|'wave'|'victory'|'defeat', title, subtitle, hasBoss, key }
  const [summaryPage, setSummaryPage] = useState(1);
  const [busyTurn, setBusyTurn] = useState(false);

  // Canvas & VFX Refs (60fps mượt: hiệu ứng PixelFX + hạt pixel + rung màn hình + lao cận chiến!)
  const canvasRef = useRef(null);
  const vfxRef = useRef([]);
  const particlesRef = useRef([]);
  const popTextRef = useRef([]);
  const shakeRef = useRef({ until: 0, power: 0 });
  const stageBannerRef = useRef(null);
  const advancingRef = useRef(false);
  const heroAnimRef = useRef({ lungePx: 0, flashUntil: 0, anim: null });
  const petAnimRef = useRef({ anim: null });
  const domainFxRef = useRef(null);
  const banterRef = useRef(null);
  const comboHudRef = useRef({ hits: 0, totalDmg: 0, isCrit: false, updatedMs: 0 });
  const skillBannerRef = useRef(null);
  const hitStopRef = useRef({ until: 0, flashUntil: 0 });
  const liveStateRef = useRef({});

  // Danh sách quả đã BỊ CẮN MẤT (hp < maxHp) -> mất luôn khỏi kho; quả còn nguyên vẹn (hp === maxHp) -> giữ lại dùng tiếp!
  const getConsumedCrops = () => fruitsRef.current.filter(f => f.hp < f.maxHp).map(f => f.key);
  const getKeptCrops = () => fruitsRef.current.filter(f => f.hp >= f.maxHp).map(f => f.key);

  // Danh sách vật phẩm thực sự đang có trong 6 ô Túi Hang vật lý (hết x0 tự biến mất ngay!)
  const liveBagSlots = (snapshot.combatBagSlots || []).filter(s => s && s.qty > 0);
  const liveBagCodes = liveBagSlots.map(s => s.code);

  // Preload toàn bộ sprite hiệu ứng & chạy hiệu ứng triệu hồi quái Wave 1 ngay sau khi màn chuyển cảnh vào trận mở ra!
  useEffect(() => {
    preloadBattleVfx();
    const tid = setTimeout(() => {
      const { w, h, hx, hy } = getStageCoords();
      spawnVfx('itch_fire_burst', hx, hy, hx, hy, 560, 125);
      spawnParticles(hx, hy, '#fde047', 12, 85);
      const curMobs = monstersRef.current || [];
      const mobPositions = getMonsterPositions(curMobs.length, w, h);
      curMobs.forEach((m, idx) => {
        const mp = mobPositions[idx] || { x: w * 0.7, y: hy };
        spawnVfx('spawn_portal', mp.x, mp.y, mp.x, mp.y, 1100, m.boss ? 200 : 145, false, { footOffset: m.boss ? 48 : 30 });
      });
      // Bong bóng thoại khiêu chiến đầu trận (Hero ↔ Quái / Boss)
      const leadMob = curMobs.find(m => m.boss) || curMobs[0];
      const mobLine = leadMob?.code === 'stone_dragon_boss'
        ? 'Kẻ phàm trần dám tiến vào hang cổ? Đỡ lấy lửa thiêng!'
        : (leadMob?.code === 'fire_worm_miniboss'
          ? 'Grừừ! Ngọn lửa địa tâm sẽ thiêu rụi ngươi!'
          : (leadMob ? `Hê hê! ${leadMob.name} tới đây — ra chiêu đi!` : ''));
      banterRef.current = {
        heroText: roleUlt.banter || 'Xin chỉ giáo — hãy xem sức mạnh từ vựng của ta!',
        mobText: mobLine,
        startMs: performance.now() + 260,
        durationMs: 3600,
      };
      stageBannerRef.current = {
        title: `STAGE ${stage.id} — WAVE 1/${stage.waves.length}`,
        subtitle: `${stage.tier} • Chiến đấu thôi!`,
        color: stage.isBossStage ? '#fb923c' : '#fde047',
        startMs: performance.now(),
        durationMs: 1200,
      };
    }, 320);
    return () => clearTimeout(tid);
  }, []);

  // Kiểm tra quái mới chưa từng gặp ở mỗi đợt để bật Popup Cuộn Giấy đúng 1 lần
  useEffect(() => {
    const fresh = [];
    monstersRef.current.forEach(m => {
      if (!seenLocal.has(m.code) && !fresh.some(f => f.code === m.code)) {
        fresh.push(MONSTER_DEFS[m.code]);
      }
    });
    if (fresh.length) setNewMonsterQueue(fresh);
  }, [waveIdx]);

  // Sinh khay chữ cái xáo trộn mỗi khi đổi từ
  useEffect(() => {
    const { tiles, filled } = buildScrambledTiles(wordObj?.word, snapshot.role, stage.id);
    setLetterTiles(tiles);
    setFilledSlots(filled);
    setShowVnHint((snapshot.role === 'Mage' && hasRoleSkill && combo >= 2) || (snapshot.role === 'Bard' && hasRoleSkill && combo >= 1));
  }, [wordObj, snapshot.role, stage.id]);

  const letterTilesRef = useRef([]);
  const filledSlotsRef = useRef([]);
  letterTilesRef.current = letterTiles;
  filledSlotsRef.current = filledSlots;

  // Chọn 1 chữ từ khay xáo trộn -> xếp vào ô đáp án (đồng bộ Ref tức thì để gõ bàn phím nhanh không bao giờ trượt chữ!)
  const handlePickTile = (tileId) => {
    if (busyTurn || outcomeRef.current || newMonsterQueue.length > 0) return;
    if (filledSlotsRef.current.length >= wordObj.word.length) return;
    const tile = letterTilesRef.current.find(t => t.id === tileId && !t.used);
    if (!tile) return;
    const nextTiles = letterTilesRef.current.map(t => (t.id === tileId ? { ...t, used: true } : t));
    const nextFilled = [...filledSlotsRef.current, { ch: tile.ch, tileId: tile.id }];
    letterTilesRef.current = nextTiles;
    filledSlotsRef.current = nextFilled;
    setLetterTiles(nextTiles);
    setFilledSlots(nextFilled);
    soundFx.keyClick();
  };

  // Bấm vào ô đáp án đã điền -> trả chữ về lại khay
  const handleRemoveSlot = (slotIdx) => {
    if (busyTurn || outcomeRef.current || !filledSlotsRef.current[slotIdx]) return;
    const removed = filledSlotsRef.current[slotIdx];
    const nextFilled = filledSlotsRef.current.filter((_, i) => i !== slotIdx);
    const nextTiles = letterTilesRef.current.map(t => (t.id === removed.tileId ? { ...t, used: false } : t));
    filledSlotsRef.current = nextFilled;
    letterTilesRef.current = nextTiles;
    setFilledSlots(nextFilled);
    setLetterTiles(nextTiles);
    soundFx.keyClick();
  };

  const handleClearSlots = () => {
    if (busyTurn || outcomeRef.current) return;
    const nextTiles = letterTilesRef.current.map(t => ({ ...t, used: false }));
    filledSlotsRef.current = [];
    letterTilesRef.current = nextTiles;
    setFilledSlots([]);
    setLetterTiles(nextTiles);
    soundFx.keyClick();
  };

  const handleReshuffleTiles = () => {
    if (busyTurn || outcomeRef.current) return;
    setLetterTiles(prev => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    soundFx.keyClick();
  };

  const applyExactPrefix = (prefixStr) => {
    const targetChars = prefixStr.toUpperCase().split('');
    const nextTiles = letterTiles.map(t => ({ ...t, used: false }));
    const nextFilled = [];
    for (const ch of targetChars) {
      const t = nextTiles.find(x => !x.used && x.ch === ch);
      if (t) { t.used = true; nextFilled.push({ ch: t.ch, tileId: t.id }); }
    }
    setLetterTiles(nextTiles);
    setFilledSlots(nextFilled);
  };

  const getStageCoords = () => {
    const cvs = canvasRef.current;
    const w = cvs?.width || 800;
    const h = cvs?.height || 300;
    return { w, h, hx: w * 0.28, hy: h * 0.62 };
  };

  const spawnVfx = (vfxKey, fromX, fromY, toX, toY, durationMs = 560, size = 135, flip = false, opts = {}) => {
    vfxRef.current.push({
      vfxKey, fromX, fromY, toX, toY,
      startMs: performance.now(),
      durationMs, size, flip,
      delayMs: opts.delayMs || 0,
      modeOverride: opts.modeOverride || null,
      footOffset: opts.footOffset,
    });
  };
  const spawnParticles = (x, y, color = '#fde047', count = 8, spread = 75) => {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * spread;
      particlesRef.current.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 22,
        gravity: 55,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        startMs: now,
        durationMs: 320 + Math.random() * 200,
      });
    }
  };
  const triggerShake = (power = 5, durationMs = 200) => {
    shakeRef.current = { until: performance.now() + durationMs, power };
  };
  const triggerHitStop = (ms = 65) => {
    const now = performance.now();
    hitStopRef.current = { until: now + ms, flashUntil: now + Math.max(85, ms) };
  };
  const spawnPopText = (text, x, y, color = '#ffe066', style = 'normal') => {
    popTextRef.current.push({ text, x, y, color, style, startMs: performance.now() });
  };
  const showSkillBanner = (category, title, accent = '#fde047') => {
    skillBannerRef.current = { category, title, accent, startMs: performance.now(), durationMs: 1850 };
  };
  const recordComboHit = (dmgVal = 1, isCrit = false) => {
    const prev = comboHudRef.current;
    comboHudRef.current = {
      hits: prev.hits + 1,
      totalDmg: prev.totalDmg + Math.max(0, dmgVal),
      isCrit: Boolean(isCrit),
      updatedMs: performance.now(),
    };
  };
  const spawnShieldShatter = (x, y, color = '#38bdf8', label = 'VỠ GIÁP!') => {
    spawnParticles(x, y, color, 14, 115);
    spawnParticles(x, y, '#ffffff', 6, 85);
    spawnPopText(label, x, y - 46, color, 'crit');
    if (label === 'HÓA GIẢI!' || label === 'GIÁP ĐỠ!') soundFx.shieldBlock();
    else {
      soundFx.shieldBreak();
      spawnVfx('kp_shockwave', x, y, x, y, 360, 145);
    }
    triggerHitStop(70);
  };

  // Thưởng Vàng & EXP rơi theo Cấp Quái mỗi khi tiêu diệt 1 con quái (chống cộng trùng bằng cờ rewarded)
  const awardMonsterKill = (mob, pos) => {
    if (!mob || mob.rewarded) return '';
    mob.rewarded = true;
    soundFx.monsterDeath();
    const rw = getMonsterRewards(mob);
    bonusGoldRef.current += rw.gold;
    bonusExpRef.current += rw.exp;
    if (pos) {
      spawnVfx('ss_poof', pos.x, pos.y, pos.x, pos.y, 480, 115);
      spawnVfx('ss_pickup_burst', pos.x, pos.y - 16, pos.x, pos.y - 16, 440, 96, false, { delayMs: 80 });
      if (rw.bonusGold > 0 || mob.rank >= 4) {
        spawnVfx('coin_spin', pos.x, pos.y - 12, pos.x, pos.y - 12, 720, 115);
      }
      spawnPopText(`+${rw.gold}G +${rw.exp}XP`, pos.x, pos.y - 54, '#fde047');
    }
    return ` 💰 Hạ ${mob.name} (${rw.tier.shortLabel}) rơi +${rw.gold}G & +${rw.exp} EXP!`;
  };

  // Đồng bộ toàn bộ Buff & Debuff hiển thị trực quan dưới chân Hero (chỉ hiện kỹ năng Role khi mang >= 1 Quả Tủ!)
  const heroEffects = [];
  if (hasRoleSkill) {
    if (snapshot.role === 'Farmer' && scarecrowHp > 0) heroEffects.push('divine_guard');
    if (snapshot.role === 'Assassin' && firstHitWave) heroEffects.push('atk_boost');
    if (snapshot.role === 'Ranger') {
      heroEffects.push('true_sight');
      heroEffects.push('crit_up');
    }
    if (snapshot.role === 'Assassin') {
      heroEffects.push('evasion');
      if (!usedBlitzBonus) heroEffects.push('swiftness');
    }
    if (snapshot.role === 'Mage') heroEffects.push('element_boost');
    if (snapshot.role === 'Cleric') heroEffects.push('cleanse');
    if (snapshot.role === 'Bard') heroEffects.push('ballad_tempo');
    if (snapshot.role === 'Farmer') heroEffects.push('lucky_boost');
  }
  if (holyShield > 0) heroEffects.push('shield');
  if (thornTurns > 0) heroEffects.push('thorns_buff');
  if (dmgMult > 1 && !heroEffects.includes('atk_boost')) heroEffects.push('atk_boost');
  if (usedEmeraldRing && !heroEffects.includes('lucky_boost')) heroEffects.push('lucky_boost');
  if (immuneTurns > 0) heroEffects.push('immunity');
  if (timerFrozen) heroEffects.push('time_freeze');
  if (heroBurn) heroEffects.push('burning');
  if (heroPoison) heroEffects.push('poison');
  if (heroChilled) heroEffects.push('slowed');
  if (clueBlind) heroEffects.push('blind');
  if (obscuredIdx >= 0) heroEffects.push('hidden_char');

  // Tự động ghi nhận toàn bộ hiệu ứng đã gặp / đã sử dụng trong trận vào Sách Bách Khoa!
  const activeEffectSig = [
    ...heroEffects,
    ...monsters.flatMap(m => (m.alive ? getMonsterEffectKeys(m) : [])),
  ].join('|');

  useEffect(() => {
    if (!activeEffectSig) return;
    recordEffectsSeen(activeEffectSig.split('|'));
  }, [activeEffectSig, recordEffectsSeen]);

  const heroHpTotal = fruits.reduce((sum, f) => sum + Math.max(0, f.hp), 0);
  const heroMaxHpTotal = fruits.reduce((sum, f) => sum + f.maxHp, 0);

  liveStateRef.current = {
    bgSrc: stage.bg, role: snapshot.role, activePet: activePetDef?.id || null, petBuffed,
    isBossStage: Boolean(stage.isBossStage || monsters.some(m => m.alive && m.boss)),
    scarecrowHp, monsters, targetIdx, heroEffects,
    heroHp: heroHpTotal,
    heroMaxHp: heroMaxHpTotal,
    holyShield,
    heroBurn,
    heroLungePx: heroAnimRef.current.lungePx,
    heroFlashUntil: heroAnimRef.current.flashUntil,
    heroAnim: heroAnimRef.current.anim,
    petAnim: petAnimRef.current.anim,
    domainFx: domainFxRef.current,
    banter: banterRef.current,
    comboHud: comboHudRef.current,
    skillBanner: skillBannerRef.current,
    hitStopFlashUntil: hitStopRef.current.flashUntil,
    activeVfx: vfxRef.current,
    particles: particlesRef.current,
    popTexts: popTextRef.current,
    shakeUntil: shakeRef.current.until,
    shakePower: shakeRef.current.power,
    stageBanner: stageBannerRef.current,
    coopTeammates: isCoop
      ? coopParticipants
          .filter(p => String(p.userId || '').toLowerCase() !== String(myUserId || '').toLowerCase())
          .map(p => ({
            ...p,
            isActiveTurn: String(p.userId || '').toLowerCase() === String(coopTurnUserId || '').toLowerCase(),
            lungePx: teammateLungeRef.current[String(p.userId || '').toLowerCase()] || 0,
          }))
      : [],
    myIsActiveTurn: isCoop && isMyCoopTurn,
  };

  // Vòng lặp vẽ Canvas 60fps (cận chiến lao tới, đạn tầm xa bay xoay hướng, hạt pixel & rung màn hình!)
  useEffect(() => {
    let rafId;
    const loop = (now) => {
      const cvs = canvasRef.current;
      if (cvs) {
        const rect = cvs.getBoundingClientRect();
        if (cvs.width !== Math.floor(rect.width) || cvs.height !== Math.floor(rect.height)) {
          cvs.width = Math.max(320, Math.floor(rect.width));
          cvs.height = Math.max(180, Math.floor(rect.height));
        }
        heroAnimRef.current.lungePx *= 0.84;
        if (Math.abs(heroAnimRef.current.lungePx) < 0.4) heroAnimRef.current.lungePx = 0;
        for (const k of Object.keys(teammateLungeRef.current)) {
          teammateLungeRef.current[k] *= 0.84;
          if (Math.abs(teammateLungeRef.current[k]) < 0.4) delete teammateLungeRef.current[k];
        }

        vfxRef.current = vfxRef.current.filter(v => now - (v.startMs + (v.delayMs || 0)) <= v.durationMs + 40);
        particlesRef.current = particlesRef.current.filter(p => now - p.startMs <= p.durationMs + 20);
        popTextRef.current = popTextRef.current.filter(p => now - p.startMs <= 980);
        liveStateRef.current.activeVfx = vfxRef.current;
        liveStateRef.current.particles = particlesRef.current;
        liveStateRef.current.popTexts = popTextRef.current;
        liveStateRef.current.heroLungePx = heroAnimRef.current.lungePx;
        liveStateRef.current.heroFlashUntil = heroAnimRef.current.flashUntil;
        liveStateRef.current.heroAnim = heroAnimRef.current.anim;
        liveStateRef.current.petAnim = petAnimRef.current.anim;
        liveStateRef.current.domainFx = domainFxRef.current;
        liveStateRef.current.banter = banterRef.current;
        liveStateRef.current.comboHud = comboHudRef.current;
        liveStateRef.current.skillBanner = skillBannerRef.current;
        liveStateRef.current.hitStopFlashUntil = hitStopRef.current.flashUntil;
        liveStateRef.current.shakeUntil = shakeRef.current.until;
        liveStateRef.current.shakePower = shakeRef.current.power;
        if (stageBannerRef.current && now - stageBannerRef.current.startMs > stageBannerRef.current.durationMs + 40) {
          stageBannerRef.current = null;
        }
        liveStateRef.current.stageBanner = stageBannerRef.current;
        const renderNow = (hitStopRef.current.until > now) ? (hitStopRef.current.until - 65) : now;
        try {
          renderBattleCanvas(cvs.getContext('2d'), cvs.width, cvs.height, liveStateRef.current, renderNow);
        } catch (err) {
          console.error('[BattleCanvas]', err);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Bộ đếm thời gian (tạm dừng khi mở Popup hoặc khi đang chờ lượt đồng đội Co-op!)
  useEffect(() => {
    if (outcome || !isMyCoopTurn || newMonsterQueue.length > 0 || busyTurn || timerFrozen || effectPopup || rolePopup || codexOpen || retreatConfirm) return;
    const id = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 0.1) {
          clearInterval(id);
          handleWrongOrTimeout(true);
          return 0;
        }
        return +(prev - 0.1).toFixed(1);
      });
    }, 100);
    return () => clearInterval(id);
  }, [outcome, isMyCoopTurn, newMonsterQueue.length, busyTurn, timerFrozen, effectPopup, rolePopup, codexOpen, retreatConfirm, wordObj]);

  // Đồng bộ lượt đánh Co-op từ đồng đội qua SignalR (CoopTurnSynced)
  useEffect(() => {
    if (!isCoop || !coopBattle?.battleId) return undefined;
    const myId = String(myUserId || '').toLowerCase();
    const unsub = coopClient.on('CoopTurnSynced', (payload) => {
      if (!payload || payload.battleId !== coopBattle.battleId) return;
      if (Array.isArray(payload.participants)) setCoopParticipants(payload.participants);
      if (payload.nextTurnUserId !== undefined) setCoopTurnUserId(payload.nextTurnUserId || '');

      const isFromOther = String(payload.actorUserId || '').toLowerCase() !== myId;
      if (payload.summary) setCoopSummary(payload.summary);
      if (isFromOther) {
        if (payload.waveIdx >= 0 && payload.waveIdx !== waveIdxRef.current) {
          waveIdxRef.current = payload.waveIdx;
          setWaveIdx(payload.waveIdx);
          const { w, h } = getStageCoords();
          const burstCount = stageVfx?.onWaveStart?.particleBurst || 14;
          spawnParticles(w * 0.5, h * 0.42, stageVfx?.particleColor || '#fde047', burstCount, 120);
          triggerShake(4, 200);
        }
        if (payload.monstersJson) {
          try {
            const parsed = JSON.parse(payload.monstersJson);
            if (Array.isArray(parsed) && parsed.length > 0) {
              syncMonsters(parsed);
            }
          } catch {}
        }
        if (payload.actionLog) setCombatLog(`🤝 [${payload.actorDisplayName}] ${payload.actionLog}`);
        if (payload.outcome === 'victory' && !outcomeRef.current) {
          waveIdxRef.current = stage.waves.length - 1;
          setWaveIdx(stage.waves.length - 1);
          advanceWaveOrWin();
          return;
        }
        if (payload.outcome === 'defeat' && !outcomeRef.current) {
          triggerDefeat('Cả đội đã gục ngã trong Hang Động Co-op!');
          return;
        }
      }

      if (String(payload.nextTurnUserId || '').toLowerCase() === myId && !outcomeRef.current) {
        soundFx.uiConfirm();
        setTurnMaxSec(stageBaseSec);
        setTimeLeft(stageBaseSec);
        setWordObj(pickNextWord());
        setBusyTurn(false);
        setCombatLog('⚡ TỚI LƯỢT BẠN! Giải từ để tung chiêu!');
      }
    });

    // Đồng bộ TRỰC TIẾP toàn bộ hiệu ứng VFX (Đòn đánh Role, Ulti Lãnh Địa, Chiêu Thú Cưng) của đồng đội!
    const unsubVfx = coopClient.on('CoopVfxEvent', (ev) => {
      if (!ev || ev.battleId !== coopBattle.battleId) return;
      const actorId = String(ev.actorUserId || '').toLowerCase();
      if (actorId === myId) return;

      const { w, h, hx, hy } = getStageCoords();
      const heroSize = Math.min(78, h * 0.28);
      const others = (coopParticipants || []).filter(p => String(p.userId || '').toLowerCase() !== myId);
      const tmIdx = Math.max(0, others.findIndex(p => String(p.userId || '').toLowerCase() === actorId));
      const formOffs = [
        { dx: -heroSize * 1.15, dy: -heroSize * 0.56 },
        { dx: -heroSize * 0.82, dy: heroSize * 0.58 },
        { dx: -heroSize * 1.75, dy: 0 },
      ];
      const off = formOffs[tmIdx % formOffs.length];
      const tx = Math.max(heroSize * 0.65, hx + off.dx);
      const ty = Math.max(heroSize * 0.85, Math.min(h - heroSize * 0.7, hy + off.dy));

      const mobs = monstersRef.current;
      const positions = getMonsterPositions(Math.max(1, mobs.length), w, h);
      const safeIdx = (ev.targetIdx >= 0 && ev.targetIdx < mobs.length && mobs[ev.targetIdx]?.alive)
        ? ev.targetIdx
        : Math.max(0, mobs.findIndex(m => m.alive));
      const mp = positions[safeIdx] || { x: w * 0.7, y: hy };
      const tmRoleDef = ROLES[ev.roleId] || ROLES.Farmer;
      const tmUltDef = ROLE_ULTIMATES[ev.roleId] || ROLE_ULTIMATES.Farmer;

      if (ev.vfxType === 'ultimate') {
        domainFxRef.current = {
          roleId: ev.roleId || 'Farmer',
          def: tmUltDef,
          startMs: performance.now(),
          durationMs: 2050,
        };
        soundFx.domainUltimate(ev.roleId || 'Farmer');
        showSkillBanner(`🤝 ${ev.actorDisplayName.toUpperCase()} • LÃNH ĐỊA`, `${tmUltDef.domainTitle} — ${tmUltDef.skillName}`, tmUltDef.accent);
        spawnParticles(tx, ty, tmUltDef.accent || '#fde047', 22, 130);
        triggerShake(7, 280);
        setCombatLog(`⚡ [${ev.actorDisplayName}] KHAI TRIỂN LÃNH ĐỊA: « ${tmUltDef.domainTitle} »!`);
        setTimeout(() => {
          const curMobs = monstersRef.current;
          const curPos = getMonsterPositions(Math.max(1, curMobs.length), w, h);
          const impactKey = ev.roleId === 'Mage' ? 'meteor'
            : (ev.roleId === 'Gundam' ? 'arcane_beam_blue'
              : (ev.roleId === 'Blacksmith' ? 'oga_explosion'
                : (ev.roleId === 'Assassin' ? 'double_slash'
                  : (ev.roleId === 'Alchemist' ? 'meteor_green'
                    : (ev.roleId === 'Cleric' || ev.roleId === 'Paladin' ? 'arcane_beam_gold' : 'plasma_explosion')))));
          curMobs.forEach((m, i) => {
            if (!m.alive) return;
            const pMob = curPos[i] || mp;
            m.flashUntil = performance.now() + 380;
            spawnVfx(impactKey, impactKey.includes('beam') ? tx + 22 : pMob.x, impactKey.includes('beam') ? ty - 6 : pMob.y, pMob.x, pMob.y, 520, 170);
            spawnParticles(pMob.x, pMob.y, tmUltDef.accent || '#fde047', 16, 120);
          });
          soundFx.critStrike();
          triggerShake(9, 300);
        }, 520);
      } else if (ev.vfxType === 'pet') {
        const pDef = PET_MAP[ev.petId];
        soundFx.petSkill(pDef?.species || 'cat');
        showSkillBanner(`🐾 THÚ CƯNG CỦA ${ev.actorDisplayName.toUpperCase()}`, pDef ? `${pDef.nameVi} • ${pDef.skillName}` : 'Hỗ trợ tấn công!', pDef?.accent || '#f59e0b');
        spawnVfx(ev.vfxKey || pDef?.vfxKey || 'double_slash', mp.x, mp.y, mp.x, mp.y, 520, 160);
        spawnParticles(mp.x, mp.y, pDef?.accent || '#f59e0b', 14, 100);
        if (ev.damage > 0) spawnPopText(`-${ev.damage}`, mp.x, mp.y - 44, pDef?.accent || '#fbbf24', 'crit');
      } else {
        // Đòn đánh chuẩn theo Role của đồng đội!
        teammateLungeRef.current[actorId] = 36;
        const atkKey = ev.vfxKey || tmRoleDef.vfxKey || 'double_slash';
        const isRanged = tmRoleDef.attackStyle === 'ranged';
        if (isRanged) {
          spawnVfx(atkKey, tx + 24, ty - 8, mp.x, mp.y, 320, 145);
          spawnVfx('ss_hit_spark', mp.x, mp.y, mp.x, mp.y, 360, 125, false, { delayMs: 140 });
        } else {
          spawnVfx(atkKey, mp.x, mp.y, mp.x, mp.y, 440, 160);
        }
        if (ev.isCrit) soundFx.critStrike();
        else soundFx.attack();
        if (mobs[safeIdx]) {
          mobs[safeIdx].flashUntil = performance.now() + 340;
          mobs[safeIdx].anim = { type: 'knockback', dirSign: 1, power: 22, durationMs: 320, startMs: performance.now() };
        }
        spawnParticles(mp.x, mp.y, tmUltDef.accent || '#fde047', 12, 95);
        if (ev.damage > 0) {
          spawnPopText(`${ev.damage}${ev.isCrit ? '!' : ''}`, mp.x, mp.y - 42, ev.isCrit ? '#fde047' : '#38bdf8', ev.isCrit ? 'crit' : 'normal');
        }
        triggerShake(ev.isCrit ? 6 : 3, 180);
        if (ev.logText) setCombatLog(`🤝 [${ev.actorDisplayName}] ${ev.logText}`);
      }
    });

    // Bus sự kiện chiến đấu thống nhất 25 màn (seq tăng dần: vật phẩm, trạng thái, quái đánh, boss phase, hồi máu/khiên)
    const unsubCombatEv = coopClient.on('CoopCombatEvent', (ev) => {
      if (!ev || ev.battleId !== coopBattle.battleId) return;
      if (ev.seq && ev.seq <= lastCombatSeqRef.current) return;
      if (ev.seq) lastCombatSeqRef.current = ev.seq;
      const actorId = String(ev.actorUserId || '').toLowerCase();
      if (actorId === myId) return;

      let data = {};
      try { data = JSON.parse(ev.payloadJson || '{}'); } catch {}
      const { w, h, hx, hy } = getStageCoords();
      const rng = seededRngRef.current;

      if (ev.eventType === 'item') {
        const px = w * (0.45 + rng() * 0.25);
        const py = hy + (rng() - 0.5) * 40;
        spawnParticles(px, py, data.color || '#38bdf8', 16, 110);
        spawnPopText(`🎒 ${data.itemName || 'Vật phẩm'}`, px, py - 30, data.color || '#fde047', 'normal');
        if (data.monstersJson) {
          try {
            const parsed = JSON.parse(data.monstersJson);
            if (Array.isArray(parsed) && parsed.length > 0) syncMonsters(parsed);
          } catch {}
        }
        if (data.log) setCombatLog(`🤝 [${ev.actorDisplayName}] ${data.log}`);
      } else if (ev.eventType === 'status' || ev.eventType === 'boss_phase') {
        spawnParticles(w * 0.68, hy, stageVfx?.particleColor || '#f97316', 18, 125);
        triggerShake(5, 220);
        if (data.label) showSkillBanner(`🌋 ${stageVfx.nameVi}`, data.label, stageVfx?.bossIntro?.color || '#f59e0b');
      } else if (ev.eventType === 'heal_shield') {
        spawnParticles(hx, hy, '#4ade80', 14, 95);
        spawnPopText(data.label || '+HP / KHIÊN', hx, hy - 36, '#4ade80', 'normal');
      }
    });

    // Ping & Emote chiến đấu đồng đội
    const unsubPing = coopClient.on('CoopBattlePing', (p) => {
      if (!p || p.battleId !== coopBattle.battleId) return;
      soundFx.uiConfirm();
      setCoopPingBanner({
        key: `${p.serverTimeMs}-${p.actorUserId}`,
        actor: p.actorDisplayName,
        label: p.label,
        pingType: p.pingType,
      });
      setTimeout(() => {
        setCoopPingBanner(cur => (cur && cur.key === `${p.serverTimeMs}-${p.actorUserId}` ? null : cur));
      }, 3200);
    });

    // Hồi sinh đồng đội trong Co-op
    const unsubRevive = coopClient.on('CoopAllyRevived', (ev) => {
      if (!ev || ev.battleId !== coopBattle.battleId) return;
      if (Array.isArray(ev.participants)) setCoopParticipants(ev.participants);
      const { hx, hy } = getStageCoords();
      spawnParticles(hx, hy, '#fde047', 26, 130);
      soundFx.heal();
      showSkillBanner('✨ HỒI SINH ĐỒNG ĐỘI', `${ev.actorDisplayName} đã hồi sinh ${ev.targetDisplayName}!`, '#facc15');
      setCombatLog(`✨ ${ev.actorDisplayName} đã hồi sinh ${ev.targetDisplayName} (+${ev.restoreHpPct || 50}% HP)!`);
      if (String(ev.targetUserId || '').toLowerCase() === myId) {
        const pct = Math.max(0.25, Math.min(1, (ev.restoreHpPct || 50) / 100));
        syncFruits(fruitsRef.current.map(f => ({ ...f, hp: Math.max(1, Math.ceil((f.maxHp || 3) * pct)) })));
      }
    });

    // Boss Intro hiệu ứng đồng bộ cho các màn Boss (5, 10, 15, 20, 25)
    if (stageVfx?.bossIntro) {
      showSkillBanner(stageVfx.bossIntro.title, stageVfx.nameVi, stageVfx.bossIntro.color);
      triggerShake(7, stageVfx.bossIntro.shakeMs || 550);
    }

    return () => {
      if (unsub) unsub();
      if (unsubVfx) unsubVfx();
      if (unsubCombatEv) unsubCombatEv();
      if (unsubPing) unsubPing();
      if (unsubRevive) unsubRevive();
    };
  }, [isCoop, coopBattle?.battleId, myUserId, coopParticipants]);

  // =========================================================================
  // TRỪ MÁU ĐỒNG BỘ VÀO 3 QUẢ NÔNG SẢN (CHỈ CHẾT KHI CẢ 3 QUẢ ĐỀU VỀ 0 HP!)
  // =========================================================================
  const applyDamageToHero = (dmg, bypassScarecrow = false, isAoE = false) => {
    if (dmg <= 0) return { dead: false, blocked: false };
    const { hx, hy } = getStageCoords();

    // 1. Khiên Thánh / Khiên Mai Rùa chặn 100% sát thương! (Vỡ Khiên vòng cung tóe mảnh sáng!)
    if (holyShieldRef.current > 0) {
      syncHolyShield(Math.max(0, holyShieldRef.current - 1));
      spawnVfx('shield_block', hx, hy, hx, hy, 520, 120);
      spawnShieldShatter(hx + 32, hy, '#fde047', 'HÓA GIẢI!');
      return { dead: false, blocked: true };
    }

    // 2. Sát Thủ 30% né đòn
    if (snapshot.role === 'Assassin' && Math.random() < 0.30) {
      soundFx.dodge();
      spawnPopText('DODGE!', hx, hy - 42, '#c084fc');
      return { dead: false, blocked: false };
    }

    // 3. Bù Nhìn Rơm của Nông Dân hứng sát thương trước (trừ đòn xuyên Bù Nhìn / AoE)
    let rem = dmg;
    if (!bypassScarecrow && !isAoE && scarecrowRef.current > 0) {
      const absorb = Math.min(scarecrowRef.current, rem);
      syncScarecrow(scarecrowRef.current - absorb);
      rem -= absorb;
      spawnPopText(`Bù nhìn -${absorb}`, hx + 28, hy - 35, '#fbbf24');
      if (rem <= 0) return { dead: false, blocked: false };
    }

    // 4. Trừ HP ĐỒNG BỘ trực tiếp trên fruitsRef.current (tuyệt đối không phụ thuộc callback async!)
    const nextFruits = fruitsRef.current.map(f => ({ ...f }));
    if (isAoE) {
      nextFruits.forEach(f => { f.hp = Math.max(0, f.hp - rem); });
    } else {
      let left = rem;
      for (const f of nextFruits) {
        if (f.hp > 0 && left > 0) {
          const take = Math.min(f.hp, left);
          f.hp -= take;
          left -= take;
        }
      }
    }
    syncFruits(nextFruits);

    const aliveSum = nextFruits.reduce((sum, f) => sum + f.hp, 0);
    heroAnimRef.current.flashUntil = performance.now() + 360;
    if (!heroAnimRef.current.anim || heroAnimRef.current.anim.type !== 'dash') {
      heroAnimRef.current.anim = {
        type: 'knockback',
        dirSign: -1,
        power: Math.min(26, 14 + rem * 4),
        durationMs: 320,
        startMs: performance.now(),
      };
    }
    setUltCharge(c => Math.min(100, c + 12));
    soundFx.hurt();
    spawnPopText(`-${rem} HP`, hx, hy - 44, '#ff5c5c');
    return { dead: aliveSum <= 0, blocked: false };
  };

  // Hồi HP nông sản đồng bộ (chỉ hồi cho quả đang còn sống > 0 HP; quả đã chết chỉ hồi sinh bằng Angel Wings!)
  const healHero = (amount) => {
    const { hx, hy } = getStageCoords();
    const nextFruits = fruitsRef.current.map(f => ({ ...f }));
    let left = amount;
    for (const f of nextFruits) {
      if (left <= 0) break;
      if (f.hp > 0 && f.hp < f.maxHp) {
        const add = Math.min(f.maxHp - f.hp, left);
        f.hp += add;
        left -= add;
      }
    }
    syncFruits(nextFruits);
    recordEffectsSeen(['regen']);
    soundFx.magicCast('heal');
    spawnVfx('heal_aoe', hx, hy, hx, hy, 600, 115);
    spawnVfx('ss_heal_plus', hx, hy - 14, hx, hy - 14, 560, 110);
    spawnPopText(`+${amount} HP`, hx, hy - 48, '#4ade80');
  };

  // Chốt Chiến Thắng hoặc Chuyển Đợt (kèm hiệu ứng pixelfx: slash-wipe / star-iris / spawn-portal / confetti / chest-open!)
  const advanceWaveOrWin = () => {
    if (outcomeRef.current || advancingRef.current) return;
    advancingRef.current = true;
    setBusyTurn(true);
    const { w, h, hx, hy } = getStageCoords();
    const curWave = waveIdxRef.current;

    if (curWave + 1 < stage.waves.length) {
      const nextW = curWave + 1;
      const nextCodes = stage.waves[nextW];
      const hasBossNext = nextCodes.some(c => MONSTER_DEFS[c]?.boss);
      soundFx.waveTransition();

      // 1. Hiệu ứng pixelfx chuyển cảnh toàn màn hình (star-iris cho đợt Boss, slash-wipe cho đợt thường!)
      setCinematic({
        kind: 'wave',
        title: hasBossNext ? `BOSS WAVE ${nextW + 1}/${stage.waves.length}!` : `WAVE ${nextW + 1} / ${stage.waves.length}`,
        subtitle: hasBossNext ? 'Rồng Đá Cổ Đại / Mini-Boss xuất trận!' : 'Đội hình quái mới đang tiến vào...',
        hasBoss: hasBossNext,
        key: Date.now(),
      });
      triggerShake(hasBossNext ? 6 : 4, hasBossNext ? 260 : 180);
      setCombatLog(hasBossNext ? `🐉 CẢNH BÁO BOSS — ĐỢT ${nextW + 1}/${stage.waves.length} XUẤT HIỆN!` : `🔥 CHUYỂN SANG ĐỢT ${nextW + 1}/${stage.waves.length}!`);

      // 2. Đúng khoảnh khắc màn chuyển cảnh khép kín (520ms) -> Triệu hồi đợt quái mới kèm cổng Spawn Portal!
      setTimeout(() => {
        if (outcomeRef.current) return;
        waveIdxRef.current = nextW;
        setWaveIdx(nextW);
        const nextMobs = nextCodes.map((c, i) => spawnMonster(c, `w${nextW}_${i}`, coopHpMult));
        syncMonsters(nextMobs);
        if (isCoop && coopBattle?.battleId && isMyCoopTurnRef.current) {
          coopClient.submitCoopTurnResult({
            battleId: coopBattle.battleId,
            monstersJson: JSON.stringify(nextMobs),
            waveIdx: nextW,
            isUltimate: false,
            actionLog: `🔥 Chuyển sang Đợt ${nextW + 1}/${stage.waves.length}!`,
            damageDealt: 1,
            actorRole: snapshot.role,
            actorDefeated: false,
            outcome: '',
          });
        }
        setTargetIdx(0);
        setFirstHitWave(true);
        if (activePetDef?.id === 'dog_brown') {
          syncHolyShield(holyShieldRef.current + 1);
          spawnVfx('shield_block', hx, hy, hx, hy, 560, 120);
          spawnPopText('🐾 +1 KHIÊN', hx - 20, hy - 54, '#fbbf24');
        }
        setTurnMaxSec(stageBaseSec);
        setTimeLeft(stageBaseSec);
        setWordObj(pickNextWord());

        const nextPositions = getMonsterPositions(nextMobs.length, w, h);
        nextMobs.forEach((m, idx) => {
          const mp = nextPositions[idx] || { x: w * 0.7, y: hy };
          spawnVfx('spawn_portal', mp.x, mp.y, mp.x, mp.y, 1150, m.boss ? 210 : 155, false, { footOffset: m.boss ? 48 : 30 });
          spawnParticles(mp.x, mp.y, m.boss ? '#fb923c' : '#c084fc', 10, 75);
        });
        if (hasBossNext) {
          const bossMob = nextMobs.find(m => m.boss);
          banterRef.current = {
            heroText: roleUlt.banter || 'Trùm cuối xuất hiện rồi — chuẩn bị đón chiêu!',
            mobText: bossMob?.code === 'stone_dragon_boss'
              ? 'RỒNG ĐÁ CỔ ĐẠI THỨC TỈNH! Hãy quỳ xuống trước ngọn lửa cổ!'
              : 'Giun Lửa Hang Sâu sẽ nuốt chửng kẻ xâm nhập!',
            startMs: performance.now() + 350,
            durationMs: 3900,
          };
        }

        setTimeout(() => {
          setCinematic(prev => (prev?.kind === 'wave' ? null : prev));
          advancingRef.current = false;
          setBusyTurn(false);
        }, 720);
      }, 520);
    } else {
      soundFx.victory();
      const hasRustyKey = liveBagSlots.some(s => s.code === 'rusty_bronze_key' && s.qty > 0);
      const killGold = bonusGoldRef.current;
      const killExp = bonusExpRef.current;
      const comboRewardMul = maxComboRef.current >= 7 ? 1.2 : (maxComboRef.current >= 4 ? 1.1 : 1.0);
      let gold = stage.gold + killGold;
      if (snapshot.role === 'Farmer' && hasRoleSkill) gold = Math.round(gold * (1 + favCount * 0.10));
      if (activePetDef?.id === 'cat_grey') gold = Math.round(gold * 1.35);
      if (colBonuses.goldPct > 0) gold = Math.round(gold * (1 + colBonuses.goldPct));
      if (coopBonusPct > 0) gold = Math.round(gold * (1 + coopBonusPct / 100));
      if (comboRewardMul > 1) gold = Math.round(gold * comboRewardMul);
      if (usedEmeraldRef.current) gold *= 2;
      if (hasRustyKey) gold += 30;
      let exp = stage.exp + killExp;
      if (snapshot.role === 'Bard' && hasRoleSkill) exp = Math.round(exp * (1 + favCount * 0.10));
      if (coopBonusPct > 0) exp = Math.round(exp * (1 + coopBonusPct / 100));
      if (comboRewardMul > 1) exp = Math.round(exp * comboRewardMul);
      if (usedEmeraldRef.current) exp *= 2;
      if (isCoop && coopBattle?.battleId && isMyCoopTurnRef.current) {
        coopClient.submitCoopTurnResult({
          battleId: coopBattle.battleId,
          monstersJson: JSON.stringify(monstersRef.current),
          waveIdx: waveIdxRef.current,
          isUltimate: false,
          actionLog: `🏆 Hạ gục đợt cuối — CHIẾN THẮNG MÀN ${stage.id}!`,
          damageDealt: 1,
          actorRole: snapshot.role,
          actorDefeated: false,
          outcome: 'victory',
        });
      }
      const destroyedCrops = getConsumedCrops();
      const keptCrops = getKeptCrops();
      // Trả về chính xác số quả còn sống sót (vd bị cắn 1 quả -> ra ngoài chỉ còn 2 quả trong ô HP!)
      const survivingLoadout = [keptCrops[0] || null, keptCrops[1] || null, keptCrops[2] || null];

      const resOutcome = { victory: true, killerName: null, gold, exp, killGold, killExp, destroyedCrops, keptCrops };
      outcomeRef.current = resOutcome;

      // Hiệu ứng ăn mừng Chiến Thắng toàn màn hình từ pixelfx + itch.io!
      setCinematic({
        kind: 'victory',
        title: `VICTORY! MÀN ${stage.id}`,
        subtitle: `+${gold}G  •  +${exp} EXP`,
        hasBoss: Boolean(stage.isBossStage),
        key: Date.now(),
      });
      spawnParticles(w * 0.56, hy - 12, '#fde047', 18, 115);
      spawnParticles(w * 0.42, h * 0.35, '#4ade80', 14, 95);
      spawnParticles(w * 0.72, h * 0.35, '#f472b6', 14, 95);
      setCombatLog(`🏆 CHIẾN THẮNG MÀN ${stage.id}! Rương kho báu mở tung (+${gold}G, +${exp} EXP)!`);

      // Chờ 2.0s để người chơi ngắm trọn hiệu ứng pixelfx + itch.io mừng chiến thắng rồi mở bảng tổng kết!
      setTimeout(() => {
        setCinematic(null);
        advancingRef.current = false;
        setOutcome(resOutcome);
        setBusyTurn(false);
        onCompleteBattle({
          stageNumber: stage.id, victory: true, goldEarned: gold, expEarned: exp,
          monsterBonusGold: killGold,
          monsterBonusExp: killExp,
          hasRustyKeyBonus: hasRustyKey, usedEmeraldRing: usedEmeraldRef.current,
          destroyedCrops, survivingLoadout,
          practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
        });
      }, 2000);
    }
  };

  // Chốt Thất Bại (chỉ gọi khi aliveSum === 0 — phát hiệu ứng vỡ màn hình shatter-wipe + linh hồn soul-rise trước khi mở bảng!)
  const triggerDefeat = (killerName) => {
    if (outcomeRef.current) return;
    soundFx.defeat();
    setBusyTurn(true);
    const { w, h, hx, hy } = getStageCoords();
    const destroyedCrops = getConsumedCrops();
    const keptCrops = getKeptCrops();
    const survivingLoadout = [keptCrops[0] || null, keptCrops[1] || null, keptCrops[2] || null];
    const resOutcome = { victory: false, killerName, gold: 0, exp: 0, destroyedCrops, keptCrops };
    outcomeRef.current = resOutcome;

    // Hiệu ứng Thất Bại toàn màn hình từ pixelfx + itch.io: Kính vỡ (shatter-wipe) + Linh hồn bay lên (soul-rise) + Nổ lửa (itch-fire-burst)!
    triggerShake(9, 340);
    setCinematic({
      kind: 'defeat',
      title: `DEFEAT • MÀN ${stage.id}`,
      subtitle: `Bị hạ bởi ${killerName}`,
      hasBoss: false,
      key: Date.now(),
    });
    spawnParticles(hx, hy, '#ef4444', 18, 105);
    setCombatLog(`💀 THẤT BẠI! Anh Hùng đã gục ngã trước ${killerName}...`);

    setTimeout(() => {
      setCinematic(null);
      setOutcome(resOutcome);
      setBusyTurn(false);
      onCompleteBattle({
        stageNumber: stage.id, victory: false, goldEarned: 0, expEarned: 0,
        destroyedCrops, survivingLoadout,
        practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
      });
    }, 1800);
  };

  // Lượt Quái Vật phản công tuần tự từng con (cách nhau 620ms) + tính sát thương Cháy & Axit!
  const runMonsterTurn = async (currentMonsters, nextTurnSecBase = stageBaseSec) => {
    setBusyTurn(true);
    const { w, h, hx, hy } = getStageCoords();
    const positions = getMonsterPositions(currentMonsters.length, w, h);
    let nextSec = nextTurnSecBase;
    const updated = currentMonsters.map(m => ({ ...m }));
    let killer = null;

    // 1. Xử lý Độc & Thiêu Đốt Lửa trên Hero cuối lượt
    if ((heroPoisonRef.current || heroBurnRef.current) && immuneTurnsRef.current <= 0) {
      if (heroBurnRef.current) spawnVfx('brazier', hx, hy, hx, hy, 540, 115, false, { footOffset: 30 });
      if (heroPoisonRef.current) spawnVfx('toxic_puddle', hx, hy, hx, hy, 520, 125);
      const pHit = applyDamageToHero(1, true, false);
      syncPoison(false);
      syncBurn(false);
      if (pHit.dead) { triggerDefeat('Trúng Độc / Thiêu Đốt'); return; }
    }
    setHeroChilled(false);
    if (immuneTurnsRef.current > 0) syncImmune(immuneTurnsRef.current - 1);
    if (thornTurnsRef.current > 0) syncThorn(thornTurnsRef.current - 1);

    // 2. Duyệt tuần tự từng quái còn sống
    for (let i = 0; i < updated.length; i++) {
      const m = updated[i];
      if (!m.alive) continue;
      const pos = positions[i] || { x: w * 0.7, y: hy };

      // Hiệu ứng Axit & Thiêu Đốt (Pháp Sư Lửa) trừ HP đầu lượt quái!
      if (m.acid || m.burning) {
        const dotDmg = (m.acid ? 1 : 0) + (m.burning ? 1 : 0);
        m.hp = Math.max(0, m.hp - dotDmg);
        m.burning = false; // Lửa đốt cháy 1 lượt (Axit ăn mòn vĩnh viễn)
        m.flashUntil = performance.now() + 260;
        spawnPopText(`🔥 -${dotDmg}`, pos.x, pos.y - 38, '#fb923c');
        if (m.hp <= 0) {
          m.alive = false;
          awardMonsterKill(m, pos);
          syncMonsters([...updated]);
          await new Promise(r => setTimeout(r, 320));
          continue;
        }
      }

      m.timer -= 1;
      if (m.stealth && m.timer <= 1) m.stealth = false;
      if (m.timer > 0) continue;

      // Quái tới lượt tung chiêu! Phân biệt rõ CẬN CHIẾN (lao sát Hero) vs TẦM XA (bắn đạn/tia/phép)!
      m.timer = m.maxTimer;

      if (m.healer) {
        // Đom Đóm Hồi Sinh (Tầm xa): tụ sáng -> phóng cầu ánh sáng tới đồng minh bị thương!
        const allyIdx = updated.findIndex(a => a.alive && a.hp < a.maxHp);
        const targetAlly = updated.filter(a => a.alive && a.hp < a.maxHp).sort((a, b) => a.hp - b.hp)[0];
        const aIdx = targetAlly ? updated.indexOf(targetAlly) : allyIdx;
        const aPos = (aIdx >= 0 && positions[aIdx]) ? positions[aIdx] : pos;
        m.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor: '#4ade80' };
        soundFx.magicCast('heal');
        syncMonsters([...updated]);
        if (targetAlly && aIdx !== i) {
          spawnVfx('arcane_missiles_gold', pos.x, pos.y, aPos.x, aPos.y, 280, 120);
          await new Promise(r => setTimeout(r, 270));
        }
        if (targetAlly) {
          targetAlly.hp = Math.min(targetAlly.maxHp, targetAlly.hp + 1);
          spawnPopText('+1 HP', aPos.x, aPos.y - 36, '#4ade80');
        }
        spawnVfx('heal_aoe', aPos.x, aPos.y, aPos.x, aPos.y, 520, 130);
        spawnParticles(aPos.x, aPos.y, '#4ade80', 8, 55);
        setCombatLog(`${m.name} bắn cầu ánh sáng hồi +1 HP cho đồng minh!`);
        syncMonsters([...updated]);
        await new Promise(r => setTimeout(r, 340));
        m.anim = null;
        syncMonsters([...updated]);
        continue;
      }

      const isMeleeMob = m.attackStyle === 'melee';
      let fxKey = m.vfx;
      let impactFx = m.impactVfx;
      let isAoE = m.bomb;
      let shakePow = m.boss ? 8 : (m.bomb ? 7 : 4);

      if (isMeleeMob) {
        // === QUÁI CẬN CHIẾN: LAO ÁP SÁT TRƯỚC MẶT HERO -> TUNG ĐÒN PIXELFX -> BẬT VỀ ===
        const dashMs = 230;
        const holdMs = m.bomb ? 180 : 220;
        const returnMs = m.bomb ? 80 : 230;
        m.anim = {
          type: 'dash',
          toDx: (hx + 58) - pos.x,
          toDy: hy - pos.y,
          arcHeight: m.hopArc || 24,
          startMs: performance.now(),
          dashMs, holdMs, returnMs,
          trailColor: m.trailColor || null,
        };
        spawnParticles(pos.x, pos.y + 24, '#cbd5e1', 6, 42);
        soundFx.monsterAttack(false, m.boss);
        syncMonsters([...updated]);
        await new Promise(r => setTimeout(r, dashMs));

        // Đã áp sát Hero -> tung hiệu ứng đánh cận chiến riêng của từng quái!
        if (m.bomb) soundFx.explosion(true);
        spawnVfx(fxKey, hx + 18, hy, hx, hy, 520, m.bomb ? 185 : 155, true);
        if (impactFx && impactFx !== 'arcane_missiles_pink') {
          spawnVfx(impactFx, hx, hy, hx, hy, 540, 150, true, { delayMs: 85 });
        }
        if (m.lifesteal) {
          // Cầu hút máu bay ngược từ Hero về lại Quái!
          spawnVfx('arcane_missiles_pink', hx, hy, pos.x, pos.y, 340, 125, false, { delayMs: 110 });
        }
        spawnParticles(hx, hy, m.poison ? '#4ade80' : (m.cutSec ? '#38bdf8' : (m.burn ? '#fb923c' : '#fde047')), 10, 75);
      } else {
        // === QUÁI TẦM XA: TỤ LỰC TẠI CHỖ -> PHÓNG ĐẠN / TIA LASER / THIÊN THẠCH BAY TỚI HERO ===
        let auraColor = '#a855f7';
        if (m.boss) auraColor = '#f97316';
        else if (m.cutSec > 0) auraColor = '#38bdf8';
        else if (m.poison) auraColor = '#4ade80';
        else if (m.thorns) auraColor = '#60a5fa';

        m.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor };
        soundFx.monsterAttack(true, m.boss);
        if (m.boss || m.burn) soundFx.magicCast('fire');
        else if (m.cutSec > 0) soundFx.magicCast('ice');
        else if (m.poison) soundFx.magicCast('poison');
        spawnVfx('charge_up', pos.x - 18, pos.y - 6, pos.x - 18, pos.y - 6, 260, 105);
        syncMonsters([...updated]);

        const launchX = pos.x - 24;
        const launchY = m.flying ? pos.y - 26 : pos.y - 4;
        let flightMs = 280;

        if (m.boss) {
          m.bossRot = (m.bossRot + 1) % 3;
          if (m.hp <= 10) {
            // Boss Cuồng Nộ: Cầu Lửa -> Bão Lửa & Nổ Plasma bám đúng chân model Hero!
            isAoE = true;
            nextSec = Math.min(nextSec, 30);
            spawnVfx('fireball', launchX - 18, launchY - 8, hx, hy, 260, 135);
            spawnVfx('fire_tornado', hx, hy, hx, hy, 680, 155, false, { delayMs: 210, footOffset: 32 });
            spawnVfx('plasma_explosion', hx, hy, hx, hy, 560, 165, false, { delayMs: 260, footOffset: 30 });
            setTimeout(() => soundFx.explosion(true), 220);
            flightMs = 260;
          } else if (m.bossRot === 1) {
            // Boss Thổi Lửa tầm xa: Luồng lửa phun trực tiếp từ miệng Rồng tới Hero!
            spawnVfx('fire_breath', pos.x - 42, pos.y - 12, hx, hy, 580, 155);
            spawnVfx('brazier', hx, hy, hx, hy, 540, 120, false, { delayMs: 180, footOffset: 30 });
            flightMs = 260;
          } else {
            // Boss Mưa Thiên Thạch + Địa Chấn bám chuẩn chân model Hero!
            isAoE = true;
            spawnVfx('meteor', hx, hy, hx, hy, 620, 180, false, { footOffset: 30 });
            spawnVfx('ground_slam', hx, hy, hx, hy, 560, 165, false, { delayMs: 250, footOffset: 32 });
            flightMs = 290;
          }
        } else if (m.code === 'shadow_mage') {
          spawnVfx('arcane_missiles', launchX, launchY, hx, hy, 280, 135);
          spawnVfx('arcane_missiles', launchX, launchY - 14, hx, hy + 8, 290, 135, false, { delayMs: 85 });
          flightMs = 280;
        } else if (m.flying) {
          // Đầu Lâu Bay gọi thiên thạch rơi chuẩn vào chân Hero!
          spawnVfx(fxKey, hx, hy, hx, hy, 620, 165, false, { footOffset: 30 });
          flightMs = 280;
        } else {
          // Mắt Quỷ (Laser Beam), Sứa Điện (Tia sét / Thương băng)
          spawnVfx(fxKey, launchX, launchY, hx, hy, 320, 145, true);
          flightMs = 250;
        }

        await new Promise(r => setTimeout(r, flightMs));

        // Đạn/tia chạm Hero -> nổ Impact PixelFX!
        if (!m.boss && impactFx) {
          spawnVfx(impactFx, hx, hy, hx, hy, 540, 155, true);
        }
        spawnParticles(hx, hy, auraColor, 10, 82);
      }

      // Áp dụng sát thương & hiệu ứng NGAY THỜI ĐIỂM CHẠM ĐÒN!
      triggerShake(shakePow, 210);
      if (m.cutSec > 0) {
        spawnVfx('snowflake_burst', hx, hy, hx, hy, 560, 150);
        nextSec = Math.max(15, nextSec - m.cutSec);
        if (immuneTurnsRef.current <= 0) setHeroChilled(true);
      }
      if (m.burn && immuneTurnsRef.current <= 0) {
        if (!isMeleeMob && !m.boss) spawnVfx('brazier', hx, hy, hx, hy, 540, 115, false, { footOffset: 30 });
        syncBurn(true);
      }
      if (m.bomb) { m.hp = 0; m.alive = false; }
      if (m.flying) m.flying = false;
      if (m.lifesteal) m.hp = Math.min(m.maxHp, m.hp + 1);
      if (m.poison && immuneTurnsRef.current <= 0) syncPoison(true);
      if (m.blind && immuneTurnsRef.current <= 0) setClueBlind(true);
      if (m.hideChar && immuneTurnsRef.current <= 0) setObscuredIdx(Math.floor(Math.random() * 4));
      if (m.shuffleTiles && immuneTurnsRef.current <= 0) {
        setLetterTiles(prev => {
          const next = [...prev];
          for (let si = next.length - 1; si > 0; si--) {
            const sj = Math.floor(Math.random() * (si + 1));
            [next[si], next[sj]] = [next[sj], next[si]];
          }
          return next;
        });
        spawnPopText('XÁO CHỮ!', hx, hy - 56, '#f472b6');
      }

      const hit = applyDamageToHero(m.dmg, m.pierceScarecrow, isAoE);
      if (hit.blocked && snapshot.role === 'Paladin') {
        m.hp = Math.max(0, m.hp - 1);
        m.flashUntil = performance.now() + 280;
        spawnPopText('Phản -1', pos.x, pos.y - 34, '#facc15');
        if (m.hp <= 0) { m.alive = false; awardMonsterKill(m, pos); }
      }
      if (thornTurnsRef.current > 0 && m.alive) {
        m.hp = Math.max(0, m.hp - 2);
        m.flashUntil = performance.now() + 280;
        spawnPopText('Gai -2', pos.x, pos.y - 34, '#fb923c');
        if (m.hp <= 0) { m.alive = false; awardMonsterKill(m, pos); }
      }
      setCombatLog(`${m.name} ${isMeleeMob ? 'áp sát tấn công' : 'tấn công tầm xa'} (-${m.dmg} HP)!`);
      syncMonsters([...updated]);
      if (hit.dead) { killer = m.name; break; }

      await new Promise(r => setTimeout(r, isMeleeMob ? 430 : 340));
      m.lungePx = 0;
      m.anim = null;
      syncMonsters([...updated]);
    }

    syncMonsters([...updated]);
    setUsedBlitzBonus(false);
    setTimerFrozen(false);

    if (killer) {
      triggerDefeat(killer);
      return;
    }

    // Kiểm tra xem quái tự nổ / bị phản đòn / cháy chết hết chưa -> THẮNG NGAY!
    if (updated.every(m => !m.alive)) {
      advanceWaveOrWin();
    } else {
      const curTarget = updated[targetIdx];
      if (!curTarget || !curTarget.alive || curTarget.stealth) {
        const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
        if (nextAlive >= 0) setTargetIdx(nextAlive);
      }
      setTurnMaxSec(nextSec);
      setTimeLeft(nextSec);
      setWordObj(pickNextWord());
      setBusyTurn(false);
      if (isCoop && coopBattle?.battleId && isMyCoopTurnRef.current) {
        coopClient.submitCoopTurnResult({
          battleId: coopBattle.battleId,
          monstersJson: JSON.stringify(monstersRef.current),
          waveIdx: waveIdxRef.current,
          isUltimate: false,
          actionLog: 'Hoàn thành lượt đánh!',
          damageDealt: 1,
          actorRole: snapshot.role,
          actorDefeated: false,
          outcome: '',
        });
      }
    }
  };

  // Xử lý gõ sai hoặc hết giờ
  const handleWrongOrTimeout = (isTimeout = false) => {
    if (busyTurn || outcomeRef.current) return;
    setBusyTurn(true);
    soundFx.hurt();
    setCombo(0);
    comboHudRef.current = { hits: 0, totalDmg: 0, isCrit: false, updatedMs: 0 };
    recordWord({ vocabId: wordObj.id, word: wordObj.word, meaningVi: wordObj.meaningVi, isCorrect: false });

    const elapsed = turnMaxSec - timeLeft;
    const blitzLimit = Math.max(4, 10 - loadoutCrops.filter(k => k === 'pumpkin').length * 3);
    if (!isTimeout && snapshot.role === 'Assassin' && elapsed <= blitzLimit) {
      const hit = applyDamageToHero(1, true, false);
      setCombatLog(`Sát Thủ hấp tấp gõ sai trong ${blitzLimit}s Thần Tốc (-1 HP)!`);
      if (hit.dead) { triggerDefeat('Ám Sát Hụt (Tự thương)'); return; }
    } else {
      setCombatLog(
        isTimeout
          ? `Hết giờ! Đáp án là ${wordObj.word} (${wordObj.meaningVi}).`
          : `Sai chính tả! Đáp án là ${wordObj.word} (${wordObj.meaningVi}).`
      );
    }
    // Màn 5+ gõ sai bị áp lực cắt -5s ở lượt tiếp theo!
    const penaltyNextSec = stage.id >= 5 ? Math.max(20, stageBaseSec - 5) : stageBaseSec;
    runMonsterTurn(monstersRef.current, penaltyNextSec);
  };

  // Xử lý nộp từ vựng ĐÚNG -> CHOREOGRAPHY CẬN CHIẾN (LAO ÁP SÁT) vs TẦM XA (BẮN ĐẠN/PHÉP) + TÍNH SÁT THƯƠNG!
  const handleSubmitWord = async (forceCorrect = false, forceCrit = false) => {
    if (busyTurn || !isMyCoopTurnRef.current || outcomeRef.current || newMonsterQueue.length > 0) return;
    const liveTyped = filledSlotsRef.current.map(s => s.ch).join('');
    const ok = forceCorrect || liveTyped.trim().toUpperCase() === wordObj.word.toUpperCase();
    if (!ok) { handleWrongOrTimeout(false); return; }

    setBusyTurn(true); // Khóa ngay tránh bấm Enter đúp!

    const newCombo = combo + 1;
    setCombo(newCombo);
    if (newCombo > maxComboRef.current) maxComboRef.current = newCombo;
    const solveElapsed = turnMaxSec - timeLeft;
    const isQuickHit = solveElapsed <= 8;
    const { hx: qx, hy: qy } = getStageCoords();
    if (isQuickHit) {
      soundFx.quickHit();
      spawnVfx('ss_pickup_burst', qx, qy - 12, qx, qy - 12, 420, 115);
      spawnPopText('⚡ QUICK HIT!', qx, qy - 68, '#38bdf8', 'crit');
    }
    if (wordObj.isNeedReview) {
      bonusGoldRef.current += 5;
      bonusExpRef.current += 5;
      needReviewSetRef.current.delete(wordObj.id);
      spawnPopText('🔁 ÔN ĐÚNG +5G +5XP', qx + 12, qy - 86, '#4ade80');
    }
    setUltCharge(c => Math.min(100, c + (isQuickHit ? 35 : 25)));
    if (activePetDef) setPetCd(c => Math.max(0, c - (isQuickHit ? 2 : 1)));
    showSkillBanner('KỸ NĂNG CHỨC VỤ', `${roleDef.nameVi} • ${roleUlt.skillName}`, roleUlt.accent);
    recordWord({ vocabId: wordObj.id, word: wordObj.word, meaningVi: wordObj.meaningVi, isCorrect: true });
    setClueBlind(false);
    setObscuredIdx(-1);

    // Xác định mục tiêu (bắt buộc đánh quái Taunt nếu cận chiến!)
    const updated = monstersRef.current.map(m => ({ ...m }));
    const isRangedHero = roleDef.attackStyle === 'ranged';
    const bypassTaunt = isRangedHero;
    let tIdx = targetIdx;
    const tauntIdx = updated.findIndex(m => m.alive && m.taunt);
    if (!bypassTaunt && tauntIdx >= 0) tIdx = tauntIdx;
    if (!updated[tIdx] || !updated[tIdx].alive || updated[tIdx].stealth) {
      tIdx = updated.findIndex(m => m.alive && !m.stealth);
    }
    if (tIdx < 0) {
      setCombatLog('Quái đang Tàng Hình! Hãy chờ lộ diện hoặc dùng True Sight Eye.');
      setTimeout(() => runMonsterTurn(updated, stageBaseSec), 480);
      return;
    }
    const target = updated[tIdx];
    setTargetIdx(tIdx);

    if (isCoop && coopBattle?.battleId) {
      coopClient.broadcastCoopVfx({
        battleId: coopBattle.battleId,
        vfxType: 'attack',
        roleId: snapshot.role,
        vfxKey: roleDef.vfxKey,
        targetIdx: tIdx,
        damage: Math.max(1, (forceCrit ? 2 : 1) * dmgMult),
        isCrit: Boolean(forceCrit),
        logText: `${roleDef.nameVi} tung đòn vào ${target.name}!`,
      });
    }

    const { w, h, hx, hy } = getStageCoords();
    const positions = getMonsterPositions(updated.length, w, h);
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    // Tính sát thương & chuẩn bị combo hiệu ứng riêng theo từng Chức vụ / 5 Hệ Pháp Sư
    let dmg = (forceCrit ? 2 : 1) * dmgMult;
    let ignoreArmor = false;
    let extraTurn = false;
    let isCritShot = forceCrit;
    // #5 PHA NGẮT CHIÊU TRÙM (BOSS INTERRUPT QTE): Giun Lửa (hp<=6) hoặc Rồng Đá (hp<=10) sắp xả Bão Lửa (timer===1)!
    const qteLimitSec = wordObj.word.length >= 8 ? 16 : 12;
    const interruptIdx = updated.findIndex(m =>
      m.alive && m.timer <= 1 && (
        (m.code === 'stone_dragon_boss' && m.hp <= 10) ||
        (m.code === 'fire_worm_miniboss' && m.hp <= 6)
      )
    );
    let bossInterrupted = false;
    if (interruptIdx >= 0 && solveElapsed <= qteLimitSec) {
      bossInterrupted = true;
      const bossMob = updated[interruptIdx];
      bossMob.timer += 2;
      bossMob.stunned = true;
      isCritShot = true;
      dmg *= 2;
      const bPos = positions[interruptIdx] || pos;
      soundFx.critStrike();
      spawnVfx('kp_shockwave', bPos.x, bPos.y, bPos.x, bPos.y, 440, 195);
      spawnVfx('kp_flare', bPos.x, bPos.y, bPos.x, bPos.y, 380, 190);
      spawnPopText('⚡ PHÁ CHIÊU BOSS! x2', bPos.x, bPos.y - 66, '#fb923c', 'crit');
      triggerShake(8, 260);
    }
    // #2 THANG THƯỞNG COMBO FEVER (cộng thẳng sau hệ số nhân, chống lạm phát sát thương!)
    const comboFeverBonus = newCombo >= 7 ? 2 : (newCombo >= 4 ? 1 : 0);
    if (comboFeverBonus > 0) dmg += comboFeverBonus;
    // Nội tại Mèo Đen Kuro: +25% tỷ lệ Chí Mạng (x2 DMG) cho mọi đòn đánh của chủ!
    if (activePetDef?.id === 'cat_black' && !isCritShot && Math.random() < 0.25) {
      isCritShot = true;
      dmg *= 2;
      petAnimRef.current.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor: '#a855f7' };
      spawnPopText('🐾 KURO CRIT x2!', hx - 26, hy - 58, '#c084fc');
    }
    let mageEl = -1;
    let log = '';
    const isFlyingMiss = !bypassTaunt && target.flying && Math.random() < 0.5;

    if (snapshot.role === 'Farmer') {
      log = `Nông Dân lao tới đâm giáo (-${dmg} HP)!`;
    } else if (snapshot.role === 'Ranger') {
      const carrots = loadoutCrops.filter(k => k === 'carrot').length;
      isCritShot = forceCrit || Math.random() < Math.min(0.45, carrots * 0.15);
      if (isCritShot) { dmg = Math.max(dmg, 2 * dmgMult); log = `Xạ Thủ CHÍ MẠNG Double Shot (-${dmg} HP)!`; }
      else { log = `Xạ Thủ bắn tên tầm xa (-${dmg} HP)!`; }
    } else if (snapshot.role === 'Assassin') {
      if (firstHitWave) dmg *= 2;
      const elapsed = turnMaxSec - timeLeft;
      const blitzLimit = Math.max(4, 10 - loadoutCrops.filter(k => k === 'pumpkin').length * 3);
      if (!usedBlitzBonus && elapsed <= blitzLimit) { extraTurn = true; setUsedBlitzBonus(true); }
      log = extraTurn ? `Sát Thủ tốc biến Ám Sát (-${dmg} HP) — THÊM 1 LƯỢT!` : `Sát Thủ áp sát chém 2 nhát (-${dmg} HP)!`;
    } else if (snapshot.role === 'Paladin') {
      if (newCombo % 3 === 0) {
        syncHolyShield(holyShieldRef.current + 1);
        spawnVfx('shield_block', hx, hy, hx, hy, 560, 125);
        log = `Hộ Vệ lao tới chém kiếm vàng (-${dmg} HP) & dựng KHIÊN THÁNH!`;
      } else {
        log = `Hộ Vệ lao tới chém kiếm vàng (-${dmg} HP)!`;
      }
    } else if (snapshot.role === 'Mage') {
      mageEl = Math.floor(Math.random() * 5); // 5 Hệ: 20% mỗi hệ!
      if (mageEl === 0) {
        log = `Pháp Sư [🔥 LỬA]: Phóng Cầu Lửa (-${dmg} HP + Thiêu đốt 1 HP)!`;
      } else if (mageEl === 1) {
        log = `Pháp Sư [⚡ ĐIỆN]: Phóng Sét Lan (-${dmg} HP) & giật quái kế bên!`;
      } else if (mageEl === 2) {
        log = `Pháp Sư [🌿 THẢO]: Phép Thảo tầm xa (-${dmg} HP) & hồi +1 HP!`;
      } else if (mageEl === 3) {
        log = `Pháp Sư [❄️ BĂNG]: Phóng Thương Băng (-${dmg} HP & làm chậm +1 lượt)!`;
      } else {
        dmg = 2 * dmgMult;
        ignoreArmor = true;
        recordEffectsSeen(['armor_break']);
        log = `Pháp Sư [✨ PHÉP THUẦN]: Loạt Đạn Năng Lượng xuyên giáp (-${dmg} HP)!`;
      }
    } else if (snapshot.role === 'Trapper') {
      target.taunt = false;
      target.flying = false;
      target.stunned = true;
      recordEffectsSeen(['stunned']);
      if (newCombo % 2 === 0) {
        target.timer += 1;
        log = `Thợ Săn Bẫy bắn lưới khóa mục tiêu (-${dmg} HP) & CHOÁNG +1 lượt!`;
      } else {
        log = `Thợ Săn Bẫy bắn nỏ bẫy phá Khiêu Khích/Bay (-${dmg} HP)!`;
      }
    } else if (snapshot.role === 'Alchemist') {
      target.acid = true;
      recordEffectsSeen(['acid']);
      log = `Giả Kim Sư ném lọ Axit ăn mòn (-${dmg} HP, -1 HP mỗi lượt)!`;
      if (newCombo >= 3) {
        log += ' Combo ≥ 3 nổ lan sang quái kế bên!';
      }
    } else if (snapshot.role === 'Cleric') {
      syncPoison(false);
      syncBurn(false);
      setHeroChilled(false);
      setClueBlind(false);
      setObscuredIdx(-1);
      if (newCombo % 2 === 0) {
        healHero(1);
        syncImmune(Math.max(immuneTurnsRef.current, 1));
        recordEffectsSeen(['immunity']);
        log = `Mục Sư phóng Tia Sáng (-${dmg} HP), Thanh Tẩy, hồi +1 HP & +1T Miễn Nhiễm!`;
      } else {
        log = `Mục Sư phóng Tia Sáng Thanh Tẩy (-${dmg} HP) & giải sạch bùa xấu!`;
      }
    } else if (snapshot.role === 'Blacksmith') {
      if (hasRoleSkill) {
        ignoreArmor = true;
        if (target.armor > 0) {
          target.armor = 0;
          target.armorBroken = true;
          dmg += 2;
          recordEffectsSeen(['armor_break']);
          log = `Thợ Rèn nện Búa Phá Giáp vỡ tan giáp (-${dmg} HP)!`;
        } else {
          log = `Thợ Rèn lao tới nện búa rèn (-${dmg} HP)!`;
        }
        if (newCombo % 2 === 0) {
          dmg += 1;
          log += ' Combo chẵn cường hóa búa (+1 DMG)!';
        }
      } else {
        log = `Thợ Rèn đánh thường (-${dmg} HP — chưa mang Củ Dền)!`;
      }
    } else if (snapshot.role === 'Bard') {
      log = `Nhạc Công gảy đàn phóng sóng âm (-${dmg} HP)!`;
    } else if (snapshot.role === 'Gundam') {
      if (hasRoleSkill && newCombo % 2 === 0) {
        ignoreArmor = true;
        dmg += 1;
        if (holyShieldRef.current < 2) {
          syncHolyShield(holyShieldRef.current + 1);
        }
        recordEffectsSeen(['armor_break', 'divine_guard']);
        log = `🤖 Gundam kích hoạt Đao Beam Hồng (Combo x${newCombo}): +1 DMG Xuyên Giáp (-${dmg} HP) & +1 Khiên Năng Lượng!`;
      } else {
        log = `🤖 Gundam khai hỏa Súng Beam Rifle (-${dmg} HP)!`;
      }
    }

    setDmgMult(1);
    setFirstHitWave(false);

    // =========================================================================
    // PHA 1: DI CHUYỂN CẬN CHIẾN (LAO SÁT MỤC TIÊU) HOẶC PHÓNG ĐẠN TẦM XA
    // =========================================================================
    if (!isRangedHero) {
      // CẬN CHIẾN (Farmer / Assassin / Paladin): Lao thẳng tới sát trước mặt mục tiêu!
      const dashMs = snapshot.role === 'Assassin' ? 180 : 220;
      const holdMs = snapshot.role === 'Assassin' ? 260 : 230;
      const returnMs = 220;
      heroAnimRef.current.anim = {
        type: 'dash',
        toDx: (pos.x - 58) - hx,
        toDy: pos.y - hy,
        arcHeight: snapshot.role === 'Paladin' ? 30 : (snapshot.role === 'Assassin' ? 10 : 18),
        startMs: performance.now(),
        dashMs, holdMs, returnMs,
        trailColor: snapshot.role === 'Assassin' ? '#a855f7' : (snapshot.role === 'Paladin' ? '#facc15' : null),
      };
      spawnParticles(hx, hy + 26, '#d6b483', 7, 48);
      await new Promise(r => setTimeout(r, dashMs));

      // Tới sát mục tiêu -> tung hiệu ứng vũ khí cận chiến riêng + âm thanh đặc trưng!
      if (!isFlyingMiss) {
        if (snapshot.role === 'Farmer') {
          soundFx.slash(false);
          spawnVfx('spear_thrust', pos.x - 24, pos.y, pos.x, pos.y, 460, 155);
          spawnVfx('ss_slash_arc', pos.x, pos.y, pos.x, pos.y, 340, 130);
          spawnParticles(pos.x, pos.y, '#fde047', 10, 82);
        } else if (snapshot.role === 'Assassin') {
          soundFx.slash(true);
          spawnVfx('double_slash', pos.x, pos.y, pos.x, pos.y, 420, 155);
          spawnVfx('ss_slash_arc', pos.x, pos.y, pos.x, pos.y, 340, 140);
          spawnVfx('kp_slash', pos.x, pos.y, pos.x, pos.y, 320, 155, false, { delayMs: 80 });
          spawnVfx('sword_pink', pos.x - 8, pos.y - 6, pos.x + 8, pos.y + 6, 420, 155, true, { delayMs: 110 });
          if (dmg >= 2) {
            spawnVfx('lightning_violet', pos.x, pos.y - 10, pos.x, pos.y, 460, 160, false, { delayMs: 65 });
          }
          spawnParticles(pos.x, pos.y, '#c084fc', 12, 92);
        } else if (snapshot.role === 'Paladin') {
          soundFx.slash(false);
          soundFx.heavySlam();
          spawnVfx('sword_gold', pos.x, pos.y, pos.x, pos.y, 480, 165);
          spawnVfx('kp_shockwave', pos.x, pos.y + 8, pos.x, pos.y + 8, 380, 155, false, { delayMs: 60 });
          spawnVfx('ground_slam', pos.x, pos.y + 14, pos.x, pos.y + 14, 460, 150, false, { delayMs: 85 });
          spawnParticles(pos.x, pos.y, '#facc15', 12, 90);
        } else if (snapshot.role === 'Blacksmith') {
          soundFx.heavySlam();
          spawnVfx('ground_slam', pos.x, pos.y + 12, pos.x, pos.y + 12, 480, 165);
          spawnVfx('oga_explosion', pos.x, pos.y - 6, pos.x, pos.y - 6, 460, 160, false, { delayMs: 65 });
          spawnVfx('kp_shockwave', pos.x, pos.y + 6, pos.x, pos.y + 6, 400, 175, false, { delayMs: 70 });
          spawnParticles(pos.x, pos.y, '#fb923c', 14, 96);
        }
      }
    } else if (snapshot.role === 'Ranger') {
      // XẠ THỦ (Tầm xa): Giật lùi khi bắn cung -> phóng mũi tên bay xoay góc xuyên sân!
      heroAnimRef.current.anim = { type: 'recoil', toDx: -18, toDy: -4, durationMs: 300, startMs: performance.now() };
      soundFx.bowShoot(isCritShot);
      const launchX = hx + 28;
      const launchY = hy - 6;
      if (isCritShot) {
        spawnVfx('arrow_green', launchX, launchY - 6, pos.x, pos.y, 260, 145);
        spawnVfx('arrow_green', launchX, launchY + 8, pos.x, pos.y, 260, 145, false, { delayMs: 90 });
      } else {
        spawnVfx('arrow_original', launchX, launchY, pos.x, pos.y, 270, 140);
      }
      await new Promise(r => setTimeout(r, 260));

      // Khi tên cắm trúng quái -> hiệu ứng nổ chạm đích!
      spawnVfx(isCritShot ? 'plasma_explosion' : 'zap_hit', pos.x, pos.y, pos.x, pos.y, 420, isCritShot ? 160 : 125);
      spawnParticles(pos.x, pos.y, isCritShot ? '#4ade80' : '#fde68a', isCritShot ? 14 : 9, 88);
    } else if (snapshot.role === 'Mage') {
      // PHÁP SƯ (Tầm xa — 5 Hệ Nguyên Tố riêng biệt): Tụ phép tại chỗ -> phóng đạn phép -> nổ tác động!
      const auraColors = ['#fb923c', '#38bdf8', '#4ade80', '#7dd3fc', '#c084fc'];
      const mageSounds = ['fire', 'lightning', 'nature', 'ice', 'arcane'];
      const aura = auraColors[mageEl] || '#c084fc';
      heroAnimRef.current.anim = { type: 'cast', durationMs: 440, startMs: performance.now(), auraColor: aura };
      soundFx.magicCast(mageSounds[mageEl] || 'arcane');
      spawnVfx('charge_up', hx + 22, hy - 8, hx + 22, hy - 8, 240, 105);
      spawnVfx('ss_magic_circle', hx, hy + 8, hx, hy + 8, 460, 125);

      const launchX = hx + 28;
      const launchY = hy - 8;
      let travelMs = 280;

      if (mageEl === 0) {
        spawnVfx('fireball', launchX, launchY, pos.x, pos.y, 290, 155);
        travelMs = 280;
      } else if (mageEl === 1) {
        spawnVfx('arcane_missiles_blue', launchX, launchY, pos.x, pos.y, 250, 140);
        travelMs = 240;
      } else if (mageEl === 2) {
        spawnVfx('arcane_missiles_green', launchX, launchY, pos.x, pos.y, 280, 145);
        travelMs = 270;
      } else if (mageEl === 3) {
        spawnVfx('ice_lance', launchX, launchY, pos.x, pos.y, 270, 165);
        travelMs = 260;
      } else {
        spawnVfx('arcane_missiles', launchX, launchY - 12, pos.x, pos.y, 260, 140);
        spawnVfx('arcane_missiles', launchX, launchY + 10, pos.x, pos.y, 260, 140, false, { delayMs: 70 });
        spawnVfx('arcane_missiles_gold', launchX, launchY, pos.x, pos.y, 270, 145, false, { delayMs: 135 });
        travelMs = 270;
      }

      await new Promise(r => setTimeout(r, travelMs));

      // Phép chạm mục tiêu -> Nổ hiệu ứng nguyên tố riêng (khớp chuẩn tỉ lệ & chân model mục tiêu!)
      const mobFoot = target.boss ? 48 : 28;
      if (mageEl === 0) {
        target.burning = true;
        soundFx.explosion(false);
        spawnVfx('small_explosion', pos.x, pos.y, pos.x, pos.y, 480, target.boss ? 195 : 145, false, { footOffset: mobFoot });
      } else if (mageEl === 1) {
        soundFx.magicCast('lightning');
        spawnVfx('lightning_strike', pos.x, pos.y - 24, pos.x, pos.y, 480, 165);
        const otherIdx = updated.findIndex((m, i) => i !== tIdx && m.alive);
        if (otherIdx >= 0) {
          const other = updated[otherIdx];
          other.stealth = false;
          other.paralyzed = true;
          recordEffectsSeen(['aoe_burst', 'paralyzed']);
          other.hp = Math.max(0, other.hp - 1);
          other.flashUntil = performance.now() + 340;
          const oPos = positions[otherIdx] || pos;
          spawnVfx('chain_lightning', pos.x, pos.y, oPos.x, oPos.y, 440, 150);
          spawnVfx('zap_hit', oPos.x, oPos.y, oPos.x, oPos.y, 440, 135, false, { delayMs: 60 });
          spawnPopText('⚡ -1', oPos.x, oPos.y - 34, '#38bdf8');
          if (other.hp <= 0) { other.alive = false; log += awardMonsterKill(other, oPos); }
        }
      } else if (mageEl === 2) {
        spawnVfx('snowflake_burst', pos.x, pos.y, pos.x, pos.y, 420, 130);
        healHero(1);
      } else if (mageEl === 3) {
        target.timer += 1;
        target.frozen = true;
        spawnVfx('ice_shatter', pos.x, pos.y, pos.x, pos.y, 500, 165);
      } else {
        spawnVfx('plasma_explosion', pos.x, pos.y, pos.x, pos.y, 500, 175);
      }
      spawnParticles(pos.x, pos.y, aura, 12, 92);
    } else if (snapshot.role === 'Trapper') {
      heroAnimRef.current.anim = { type: 'recoil', toDx: -16, toDy: -4, durationMs: 300, startMs: performance.now() };
      soundFx.bowShoot();
      spawnVfx('arrow_green', hx + 28, hy - 6, pos.x, pos.y, 260, 145);
      await new Promise(r => setTimeout(r, 250));
      soundFx.trapSnap();
      spawnVfx('ground_slam', pos.x, pos.y + 12, pos.x, pos.y + 12, 460, 155);
      spawnParticles(pos.x, pos.y, '#4ade80', 12, 85);
    } else if (snapshot.role === 'Alchemist') {
      heroAnimRef.current.anim = { type: 'cast', durationMs: 380, startMs: performance.now(), auraColor: '#4ade80' };
      soundFx.magicCast('acid');
      spawnVfx('arcane_missiles_green', hx + 28, hy - 8, pos.x, pos.y, 270, 145);
      await new Promise(r => setTimeout(r, 260));
      spawnVfx('toxic_puddle', pos.x, pos.y + 10, pos.x, pos.y + 10, 520, 155);
      if (newCombo >= 3) {
        const otherIdx = updated.findIndex((m, i) => i !== tIdx && m.alive);
        if (otherIdx >= 0) {
          const other = updated[otherIdx];
          other.hp = Math.max(0, other.hp - 1);
          other.acid = true;
          recordEffectsSeen(['aoe_burst', 'acid']);
          other.flashUntil = performance.now() + 340;
          other.anim = { type: 'knockback', dirSign: 1, power: 16, durationMs: 280, startMs: performance.now() };
          const oPos = positions[otherIdx] || pos;
          spawnVfx('toxic_puddle', oPos.x, oPos.y + 10, oPos.x, oPos.y + 10, 480, 135, false, { delayMs: 80 });
          spawnPopText('🧪 -1', oPos.x, oPos.y - 34, '#4ade80');
          if (other.hp <= 0) { other.alive = false; log += awardMonsterKill(other, oPos); }
        }
      }
      spawnParticles(pos.x, pos.y, '#4ade80', 12, 88);
    } else if (snapshot.role === 'Cleric') {
      heroAnimRef.current.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor: '#fde047' };
      soundFx.magicCast('heal');
      spawnVfx('arcane_beam_gold', hx + 26, hy - 6, pos.x, pos.y, 340, 150);
      await new Promise(r => setTimeout(r, 250));
      spawnVfx('heal_aoe', pos.x, pos.y, pos.x, pos.y, 460, 140);
      spawnParticles(pos.x, pos.y, '#fde047', 12, 86);
    } else if (snapshot.role === 'Bard') {
      heroAnimRef.current.anim = { type: 'cast', durationMs: 400, startMs: performance.now(), auraColor: '#f472b6' };
      soundFx.magicCast('music');
      spawnVfx('arcane_missiles_pink', hx + 28, hy - 8, pos.x, pos.y, 260, 145);
      await new Promise(r => setTimeout(r, 250));
      spawnVfx('lightning_pink', pos.x, pos.y - 8, pos.x, pos.y, 460, 155);
      if (newCombo % 3 === 0) {
        recordEffectsSeen(['aoe_burst']);
        updated.forEach((other, idx) => {
          if (idx !== tIdx && other.alive) {
            other.hp = Math.max(0, other.hp - 1);
            other.flashUntil = performance.now() + 340;
            const oPos = positions[idx] || pos;
            spawnVfx('lightning_pink', oPos.x, oPos.y - 8, oPos.x, oPos.y, 440, 135, false, { delayMs: 70 });
            spawnPopText('🎵 -1', oPos.x, oPos.y - 34, '#f472b6');
            if (other.hp <= 0) { other.alive = false; log += awardMonsterKill(other, oPos); }
          }
        });
      }
      spawnParticles(pos.x, pos.y, '#f472b6', 12, 92);
    } else if (snapshot.role === 'Gundam') {
      const isBeamSaber = hasRoleSkill && newCombo % 2 === 0;
      if (isBeamSaber) {
        // Đao Beam Hồng + Tia đẩy xanh lao sát chém xuyên Giáp!
        heroAnimRef.current.anim = {
          type: 'dash',
          toDx: (pos.x - 62) - hx,
          toDy: pos.y - hy,
          arcHeight: 14,
          startMs: performance.now(),
          dashMs: 185, holdMs: 240, returnMs: 210,
          trailColor: '#38bdf8',
        };
        soundFx.magicCast('lightning');
        spawnParticles(hx - 14, hy + 18, '#38bdf8', 12, 72);
        await new Promise(r => setTimeout(r, 185));
        soundFx.slash(true);
        spawnVfx('sword_pink', pos.x, pos.y, pos.x, pos.y, 440, 175);
        spawnVfx('ss_slash_arc', pos.x, pos.y, pos.x, pos.y, 360, 150);
        spawnVfx('kp_flare', pos.x, pos.y, pos.x, pos.y, 320, 165);
        spawnParticles(pos.x, pos.y, '#f472b6', 14, 96);
      } else {
        // Súng Beam Rifle xanh tầm xa xuyên Taunt & Quái Bay!
        heroAnimRef.current.anim = { type: 'recoil', toDx: -16, toDy: -3, durationMs: 300, startMs: performance.now(), auraColor: '#38bdf8' };
        soundFx.magicCast('arcane');
        spawnVfx('arcane_beam_blue', hx + 28, hy - 8, pos.x, pos.y, 320, 155);
        await new Promise(r => setTimeout(r, 230));
        soundFx.explosion(false);
        spawnVfx('plasma_explosion', pos.x, pos.y, pos.x, pos.y, 440, 150);
        spawnVfx('kp_shockwave', pos.x, pos.y, pos.x, pos.y, 340, 135);
        spawnParticles(pos.x, pos.y, '#38bdf8', 14, 92);
      }
    }

    // =========================================================================
    // PHA 2: ÁP DỤNG SÁT THƯƠNG, GIÁP, PHẢN ĐIỆN & CHUYỂN LƯỢT
    // =========================================================================
    if (isFlyingMiss) {
      soundFx.dodge();
      spawnPopText('MISS (BAY)!', pos.x, pos.y - 34, '#cbd5e1');
      setCombatLog(`${target.name} bay lên né đòn cận chiến!`);
    } else {
      triggerShake(dmg >= 2 || isCritShot ? 6 : 3.5, 190);
      if (target.armor > 0 && !ignoreArmor) {
        target.armor -= 1;
        spawnVfx('shield_block', pos.x, pos.y, pos.x, pos.y, 460, 120);
        spawnShieldShatter(pos.x - 24, pos.y, target.boss ? '#fb923c' : '#38bdf8', target.armor === 0 ? 'VỠ GIÁP!' : 'GIÁP ĐỠ!');
        log = `${target.name} dùng Giáp chặn đòn! (Còn ${target.armor} giáp)`;
      } else {
        if (ignoreArmor && target.armorBroken) {
          spawnShieldShatter(pos.x - 24, pos.y, '#fb923c', 'PHÁ GIÁP!');
        }
        const appliedDmg = (target.maxDmgPerHit > 0 && !ignoreArmor) ? Math.min(dmg, target.maxDmgPerHit) : dmg;
        target.hp = Math.max(0, target.hp - appliedDmg);
        target.flashUntil = performance.now() + 340;
        const heavyHit = isCritShot || appliedDmg >= 2;
        target.anim = {
          type: 'knockback',
          dirSign: 1,
          power: heavyHit ? 26 : 18,
          durationMs: heavyHit ? 350 : 280,
          startMs: performance.now(),
        };
        if (heavyHit) {
          soundFx.critStrike();
          spawnVfx('ss_hit_star', pos.x, pos.y - 4, pos.x, pos.y - 4, 340, 128);
          spawnVfx('kp_flare', pos.x, pos.y - 4, pos.x, pos.y - 4, 320, 165);
          spawnVfx('kp_shockwave', pos.x, pos.y, pos.x, pos.y, 380, 155);
          triggerHitStop(65);
        } else {
          soundFx.hitImpact(false);
          spawnVfx('ss_hit_spark', pos.x, pos.y - 4, pos.x, pos.y - 4, 300, 112);
        }
        recordComboHit(appliedDmg, heavyHit);
        spawnPopText(
          appliedDmg < dmg ? `-${appliedDmg} (KẾT GIỚI)` : (heavyHit ? `${appliedDmg}!` : `-${appliedDmg}`),
          pos.x,
          pos.y - 34,
          heavyHit ? '#fde047' : '#ffe066',
          heavyHit && appliedDmg >= dmg ? 'crit' : 'normal',
        );
        if (target.code === 'stone_dragon_boss' && !target.triggered70 && target.hp <= 17 && target.hp > 0) {
          target.triggered70 = true; target.armor += 2; log += ' 🐉 BOSS bật Giáp Nham Thạch!';
        }
        if (target.code === 'stone_dragon_boss' && !target.triggered35 && target.hp <= 9 && target.hp > 0) {
          target.triggered35 = true; target.armor += 2; target.maxTimer = 1; log += ' 🐉 BOSS CUỒNG NỘ!';
        }
        if (target.hp <= 0) {
          target.alive = false;
          log += awardMonsterKill(target, pos);
        }
      }
      // Sứa Điện phản sốc 1 DMG cận chiến
      if (!bypassTaunt && target.thorns) {
        spawnVfx('zap_hit', pos.x, pos.y, pos.x - 40, pos.y, 450, 115);
        const thornHit = applyDamageToHero(1, false, false);
        if (thornHit.dead) {
          syncMonsters(updated);
          triggerDefeat(`${target.name} (Phản Điện)`);
          return;
        }
      }

      // === NỘI TẠI HỖ TRỢ TỰ ĐỘNG CỦA THÚ CƯNG SAU KHI CHỦ TUNG CHIÊU ===
      if (activePetDef) {
        const petBaseX = hx - Math.min(78, h * 0.28) * 0.88;
        const petBaseY = hy + Math.min(78, h * 0.28) * 0.24;
        if (activePetDef.id === 'cat_orange' && newCombo % 2 === 0 && target.alive) {
          petAnimRef.current.anim = {
            type: 'dash', toDx: (pos.x - 46) - petBaseX, toDy: pos.y - petBaseY,
            arcHeight: 22, startMs: performance.now(), dashMs: 180, holdMs: 160, returnMs: 180,
            trailColor: '#f97316',
          };
          target.hp = Math.max(0, target.hp - 1);
          target.flashUntil = performance.now() + 340;
          spawnVfx('double_slash', pos.x, pos.y, pos.x, pos.y, 400, 120, false, { delayMs: 140 });
          spawnPopText('🐾 Mochi -1', pos.x, pos.y - 54, '#fb923c');
          log += ' 🐾 Mèo Mochi lao lên cào bồi -1 DMG!';
          if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
        } else if (activePetDef.id === 'dog_tan' && newCombo % 2 === 0) {
          petAnimRef.current.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor: '#4ade80' };
          healHero(1);
          log += ' 🐾 Cún Milo sủa hồi +1 HP cho chủ!';
        } else if (activePetDef.id === 'dog_white' && newCombo % 2 === 0 && target.alive) {
          petAnimRef.current.anim = { type: 'cast', durationMs: 420, startMs: performance.now(), auraColor: '#38bdf8' };
          target.timer += 1;
          target.frozen = true;
          spawnVfx('snowflake_burst', pos.x, pos.y, pos.x, pos.y, 440, 125);
          spawnPopText('🐾 Băng +1L', pos.x, pos.y - 54, '#7dd3fc');
          log += ' 🐾 Cún Shiro đóng băng làm chậm +1 lượt!';
        } else if (activePetDef.id === 'dog_black' && newCombo % 3 === 0) {
          petAnimRef.current.anim = { type: 'cast', durationMs: 460, startMs: performance.now(), auraColor: '#ef4444' };
          updated.forEach((m, idx) => {
            if (m.alive) {
              m.hp = Math.max(0, m.hp - 1);
              m.flashUntil = performance.now() + 340;
              const mp = positions[idx] || pos;
              spawnVfx('plasma_explosion', mp.x, mp.y, mp.x, mp.y, 440, 120);
              spawnPopText('🐾 Shadow -1', mp.x, mp.y - 52, '#f87171');
              if (m.hp <= 0) { m.alive = false; log += awardMonsterKill(m, mp); }
            }
          });
          log += ' 🐾 Hắc Khuyển Shadow quét -1 DMG toàn sân!';
        }
      }

      if (bossInterrupted) {
        log = `⚡ PHÁ CHIÊU BOSS THÀNH CÔNG (Choáng +2L, x2 DMG)! ` + log;
      }
      setCombatLog(log);
    }

    syncMonsters(updated);

    // Chờ Hero bật về chỗ cũ (nếu cận chiến) hoặc hiệu ứng nổ xong rồi chuyển lượt!
    const recoveryMs = !isRangedHero ? 440 : 380;
    if (updated.every(m => !m.alive)) {
      setTimeout(() => { petAnimRef.current.anim = null; advanceWaveOrWin(); }, recoveryMs);
    } else if (extraTurn) {
      const curTarget = updated[targetIdx];
      if (!curTarget || !curTarget.alive || curTarget.stealth) {
        const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
        if (nextAlive >= 0) setTargetIdx(nextAlive);
      }
      setTimeout(() => {
        heroAnimRef.current.anim = null;
        petAnimRef.current.anim = null;
        setWordObj(pickNextWord());
        setTimeLeft(stageBaseSec);
        setBusyTurn(false);
      }, recoveryMs);
    } else {
      setTimeout(() => {
        heroAnimRef.current.anim = null;
        petAnimRef.current.anim = null;
        runMonsterTurn(updated, stageBaseSec);
      }, recoveryMs);
    }
  };

  // =========================================================================
  // CHIÊU CHỦ ĐỘNG CỦA THÚ CƯNG ĐỒNG HÀNH (KHÔNG TỐN LƯỢT GHÉP TỪ!)
  // =========================================================================
  const handleUsePetSkill = async () => {
    if (!activePetDef || petCd > 0 || busyTurn || !isMyCoopTurnRef.current || outcomeRef.current || newMonsterQueue.length > 0) return;
    setBusyTurn(true);
    setPetCd(petMaxCd);
    showSkillBanner('THÚ CƯNG HỖ TRỢ', `${activePetDef.nameVi} • ${activePetDef.skillName}`, activePetDef.accent);
    soundFx.petSkill(activePetDef.species || 'cat');
    if (isCoop && coopBattle?.battleId) {
      coopClient.broadcastCoopVfx({
        battleId: coopBattle.battleId,
        vfxType: 'pet',
        roleId: snapshot.role,
        vfxKey: activePetDef.vfxKey,
        targetIdx,
        damage: 2,
        isCrit: false,
        logText: `${activePetDef.nameVi} dùng ${activePetDef.skillName}!`,
        petId: activePetDef.id,
      });
    }

    const { w, h, hx, hy } = getStageCoords();
    const heroSize = Math.min(78, h * 0.28);
    const petBaseX = hx - heroSize * 0.88;
    const petBaseY = hy + heroSize * 0.24;
    const updated = monstersRef.current.map(m => ({ ...m }));
    const positions = getMonsterPositions(updated.length, w, h);
    let tIdx = targetIdx;
    if (!updated[tIdx] || !updated[tIdx].alive) tIdx = updated.findIndex(m => m.alive);
    const target = updated[tIdx];
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    const isDashPet = ['cat_orange', 'cat_grey', 'cat_black', 'dog_black'].includes(activePetDef.id);
    if (isDashPet && target) {
      petAnimRef.current.anim = {
        type: 'dash',
        toDx: (pos.x - 48) - petBaseX,
        toDy: pos.y - petBaseY,
        arcHeight: 26,
        startMs: performance.now(),
        dashMs: 210, holdMs: 220, returnMs: 210,
        trailColor: activePetDef.accent || '#f59e0b',
      };
      await new Promise(r => setTimeout(r, 210));
    } else {
      petAnimRef.current.anim = {
        type: 'cast',
        durationMs: 520,
        startMs: performance.now(),
        auraColor: activePetDef.accent || '#38bdf8',
      };
      await new Promise(r => setTimeout(r, 140));
    }

    let log = '';
    if (activePetDef.id === 'cat_orange' && target) {
      spawnVfx('double_slash', pos.x, pos.y, pos.x, pos.y, 460, 150);
      spawnParticles(pos.x, pos.y, '#f97316', 12, 85);
      target.hp = Math.max(0, target.hp - 2);
      target.flashUntil = performance.now() + 340;
      spawnPopText('🐾 CÀO -2!', pos.x, pos.y - 42, '#fb923c');
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName} gây -2 DMG vào ${target.name}!`;
      if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
    } else if (activePetDef.id === 'dog_tan') {
      syncPoison(false);
      syncBurn(false);
      healHero(2);
      spawnParticles(hx, hy, '#4ade80', 12, 75);
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName}: Hồi +2 HP & giải sạch Độc/Cháy!`;
    } else if (activePetDef.id === 'cat_white') {
      setTimerFrozen(true);
      setShowVnHint(true);
      spawnVfx('snowflake_burst', hx, hy, hx, hy, 540, 140);
      spawnPopText('🐾 ĐÓNG BĂNG GIỜ!', hx, hy - 50, '#7dd3fc');
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName}: Đóng băng đồng hồ & mở gợi ý VN!`;
    } else if (activePetDef.id === 'dog_brown') {
      syncHolyShield(holyShieldRef.current + 1);
      spawnVfx('shield_block', hx, hy, hx, hy, 560, 130);
      spawnPopText('🐾 +1 KHIÊN!', hx, hy - 48, '#fbbf24');
      if (target) {
        target.timer += 1;
        spawnPopText('+1 LƯỢT', pos.x, pos.y - 38, '#fde047');
      }
      log = `🐾 ${activePetDef.nameVi} dựng Khiên Trung Thành (+1 Khiên) & làm chậm mục tiêu +1 lượt!`;
    } else if (activePetDef.id === 'cat_grey' && target) {
      bonusGoldRef.current += 35;
      spawnVfx('coin_spin', pos.x, pos.y, pos.x, pos.y, 520, 130);
      target.hp = Math.max(0, target.hp - 1);
      target.flashUntil = performance.now() + 340;
      spawnPopText('🐾 -1 & +35G!', pos.x, pos.y - 44, '#facc15');
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName}: -1 DMG & nhặt thêm +35G!`;
      if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
    } else if (activePetDef.id === 'dog_white') {
      updated.forEach((m, idx) => {
        if (m.alive) {
          m.hp = Math.max(0, m.hp - 1);
          m.timer += 1;
          m.frozen = true;
          m.flashUntil = performance.now() + 340;
          const mp = positions[idx] || pos;
          spawnVfx('ice_shatter', mp.x, mp.y, mp.x, mp.y, 500, 145);
          spawnPopText('🐾 ❄️ -1 & +1L', mp.x, mp.y - 42, '#7dd3fc');
          if (m.hp <= 0) { m.alive = false; log += awardMonsterKill(m, mp); }
        }
      });
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName}: -1 DMG & Đóng Băng toàn bộ quái!${log}`;
    } else if (activePetDef.id === 'cat_black' && target) {
      const hadArmor = (target.armor || 0) > 0;
      target.armor = 0;
      target.armorBroken = true;
      target.hp = Math.max(0, target.hp - 2);
      target.flashUntil = performance.now() + 340;
      spawnVfx('lightning_violet', pos.x, pos.y, pos.x, pos.y, 500, 155);
      if (hadArmor) spawnShieldShatter(pos.x - 24, pos.y, '#c084fc', 'PHÁ GIÁP!');
      recordComboHit(2, true);
      spawnPopText('2!', pos.x, pos.y - 44, '#c084fc', 'crit');
      log = `🐾 ${activePetDef.nameVi} phá tan Giáp ${target.name} & gây -2 DMG xuyên kết giới!`;
      if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
    } else if (activePetDef.id === 'dog_black') {
      updated.forEach((m, idx) => {
        if (m.alive) {
          m.hp = Math.max(0, m.hp - 2);
          m.flashUntil = performance.now() + 340;
          const mp = positions[idx] || pos;
          spawnVfx('plasma_explosion', mp.x, mp.y, mp.x, mp.y, 540, 160);
          spawnPopText('🐾 SHADOW -2!', mp.x, mp.y - 44, '#f87171');
          if (m.hp <= 0) { m.alive = false; log += awardMonsterKill(m, mp); }
        }
      });
      triggerShake(7, 240);
      log = `🐾 ${activePetDef.nameVi} tung ${activePetDef.skillName}: -2 DMG lên TẤT CẢ quái!${log}`;
    }

    setCombatLog(log);
    syncMonsters(updated);

    setTimeout(() => {
      petAnimRef.current.anim = null;
      if (updated.every(m => !m.alive)) {
        advanceWaveOrWin();
      } else {
        const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
        if (nextAlive >= 0 && (!updated[targetIdx] || !updated[targetIdx].alive)) setTargetIdx(nextAlive);
        setBusyTurn(false);
      }
    }, 460);
  };

  // =========================================================================
  // TUYỆT KỸ TỐI THƯỢNG 100% — KHAI TRIỂN LÃNH ĐỊA (DOMAIN EXPANSION!)
  // =========================================================================
  const handleUseUltimate = async () => {
    if (ultCharge < 100 || busyTurn || !isMyCoopTurnRef.current || outcomeRef.current || newMonsterQueue.length > 0) return;
    setBusyTurn(true);
    setUltCharge(0);
    soundFx.domainUltimate(snapshot.role);

    const { w, h, hx, hy } = getStageCoords();
    const updated = monstersRef.current.map(m => ({ ...m }));
    const positions = getMonsterPositions(updated.length, w, h);
    let tIdx = targetIdx;
    if (!updated[tIdx] || !updated[tIdx].alive) tIdx = updated.findIndex(m => m.alive);
    const target = updated[tIdx];
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    const rId = snapshot.role;

    // 1. Khai triển Lãnh Địa độc bản theo từng Role trên toàn Canvas trong 2.0 giây!
    domainFxRef.current = {
      roleId: rId,
      def: roleUlt,
      startMs: performance.now(),
      durationMs: 2050,
    };
    showSkillBanner('KHAI TRIỂN LÃNH ĐỊA', `${roleUlt.domainTitle} — ${roleUlt.skillName}`, roleUlt.accent);
    heroAnimRef.current.anim = { type: 'cast', durationMs: 780, startMs: performance.now(), auraColor: roleUlt.accent };
    if (isCoop && coopBattle?.battleId) {
      coopClient.broadcastCoopVfx({
        battleId: coopBattle.battleId,
        vfxType: 'ultimate',
        roleId: rId,
        vfxKey: roleUlt.style,
        targetIdx: tIdx,
        damage: 3,
        isCrit: true,
        logText: `KHAI TRIỂN LÃNH ĐỊA « ${roleUlt.domainTitle} »!`,
      });
    }

    // Hiệu ứng tụ năng lượng khởi đầu riêng cho từng chức vụ
    if (rId === 'Farmer') {
      spawnVfx('heal_aoe', hx, hy + 8, hx, hy + 8, 650, 155);
      spawnVfx('coin_spin', hx, hy - 28, hx, hy - 28, 560, 90);
      spawnParticles(hx, hy, '#facc15', 22, 125);
    } else if (rId === 'Ranger') {
      spawnVfx('charge_up', hx, hy, hx, hy, 560, 145);
      spawnVfx('kp_flare', hx + 18, hy - 10, hx + 18, hy - 10, 460, 150);
      spawnParticles(hx, hy, '#4ade80', 20, 120);
    } else if (rId === 'Assassin') {
      spawnVfx('smoke_bomb', hx, hy, hx, hy, 480, 150);
      spawnVfx('kp_slash', hx + 20, hy, hx + 20, hy, 420, 165);
      spawnParticles(hx, hy, '#f43f5e', 24, 150);
    } else if (rId === 'Paladin') {
      spawnVfx('shield_block', hx, hy, hx, hy, 640, 175);
      spawnVfx('kp_shockwave', hx, hy, hx, hy, 560, 225);
      spawnParticles(hx, hy, '#fde047', 22, 115);
    } else if (rId === 'Mage') {
      spawnVfx('ss_magic_circle', hx, hy + 10, hx, hy + 10, 740, 170);
      spawnVfx('kp_magic', hx, hy, hx, hy, 680, 195);
      spawnParticles(hx, hy, '#ef4444', 14, 120);
      spawnParticles(hx, hy, '#38bdf8', 14, 120);
    } else if (rId === 'Trapper') {
      spawnVfx('ss_magic_circle', hx, hy + 12, hx, hy + 12, 620, 155);
      spawnVfx('kp_shockwave', hx, hy, hx, hy, 520, 195);
      spawnParticles(hx, hy, '#22c55e', 22, 120);
    } else if (rId === 'Alchemist') {
      spawnVfx('toxic_puddle', hx + 10, hy + 18, hx + 10, hy + 18, 650, 150);
      spawnVfx('ss_smoke_rise', hx, hy - 6, hx, hy - 6, 620, 140);
      spawnParticles(hx, hy, '#84cc16', 24, 115);
    } else if (rId === 'Cleric') {
      spawnVfx('angel_revive', hx, hy, hx, hy, 720, 185);
      spawnVfx('ss_heal_plus', hx, hy - 14, hx, hy - 14, 650, 150);
      spawnParticles(hx, hy, '#fef08a', 26, 130);
    } else if (rId === 'Blacksmith') {
      spawnVfx('itch_fire_burst', hx, hy, hx, hy, 580, 165);
      spawnVfx('thunderclap', hx, hy - 12, hx, hy - 12, 540, 175);
      spawnParticles(hx, hy, '#fb923c', 26, 145);
    } else if (rId === 'Gundam') {
      spawnVfx('charge_up', hx + 16, hy - 8, hx + 16, hy - 8, 600, 175);
      spawnVfx('kp_flare', hx + 20, hy - 8, hx + 20, hy - 8, 520, 195);
      spawnParticles(hx, hy, '#38bdf8', 26, 150);
    } else {
      // Bard
      spawnVfx('ss_sparkle', hx, hy - 8, hx, hy - 8, 680, 175);
      spawnVfx('kp_magic', hx, hy, hx, hy, 640, 190);
      spawnParticles(hx, hy, '#f472b6', 24, 125);
    }

    triggerShake(6, 260);
    setCombatLog(`⚡ KHAI TRIỂN LÃNH ĐỊA: « ${roleUlt.domainTitle} » — ${roleUlt.skillName}!`);

    await new Promise(r => setTimeout(r, 520));

    // 2. Tung đòn liên kích & hiệu ứng tối thượng riêng từng Role
    let log = `⚡ « ${roleUlt.domainTitle} »: `;
    const hitAll = (dmgEach, vfxKey, extraFn = null, onHitFx = null) => {
      updated.forEach((m, idx) => {
        if (!m.alive) return;
        const mp = positions[idx] || pos;
        const dealt = extraFn ? extraFn(m, mp, idx) : dmgEach;
        if (dealt > 0) {
          m.hp = Math.max(0, m.hp - dealt);
          m.flashUntil = performance.now() + 380;
          m.anim = { type: 'knockback', dirSign: 1, power: 28, durationMs: 380, startMs: performance.now() };
          recordComboHit(dealt, true);
          soundFx.critStrike();
          if (vfxKey) spawnVfx(vfxKey, mp.x, mp.y, mp.x, mp.y, 560, 165);
          if (onHitFx) onHitFx(m, mp, idx);
          spawnPopText(`${dealt}!`, mp.x, mp.y - 44, roleUlt.accent || '#fde047', 'crit');
          if (m.hp <= 0) { m.alive = false; log += awardMonsterKill(m, mp); }
        }
      });
    };

    if (rId === 'Farmer') {
      healHero(2);
      syncScarecrow(scarecrowRef.current + 2);
      spawnVfx('ss_heal_plus', hx, hy - 10, hx, hy - 10, 560, 145);
      hitAll(2, 'ground_slam', null, (m, mp, idx) => {
        spawnVfx('spear_thrust', mp.x - 10, mp.y, mp.x, mp.y, 440, 165, false, { delayMs: idx * 70 });
        spawnVfx('coin_spin', mp.x, mp.y - 26, mp.x, mp.y - 26, 480, 75, false, { delayMs: 90 });
        spawnParticles(mp.x, mp.y, '#facc15', 14, 110);
      });
      log += 'Hồi +2 HP, vá Bù Nhìn +2 & quét -2 DMG toàn sân!';
    } else if (rId === 'Ranger') {
      if (target) {
        target.hp = Math.max(0, target.hp - 3);
        target.flashUntil = performance.now() + 380;
        recordComboHit(3, true);
        soundFx.critStrike();
        // 3 mũi tên ánh sao bắn liên hoàn + nổ plasma
        spawnVfx('arrow_green', hx + 22, hy - 18, pos.x, pos.y - 12, 230, 150);
        spawnVfx('arrow_original', hx + 24, hy - 4, pos.x, pos.y, 260, 165, false, { delayMs: 70 });
        spawnVfx('arrow_green', hx + 22, hy + 10, pos.x, pos.y + 10, 290, 150, false, { delayMs: 130 });
        spawnVfx('plasma_explosion', pos.x, pos.y, pos.x, pos.y, 520, 185, false, { delayMs: 160 });
        spawnParticles(pos.x, pos.y, '#4ade80', 20, 135);
        spawnPopText('3!', pos.x, pos.y - 46, '#4ade80', 'crit');
        if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
      }
      updated.forEach((m, idx) => {
        if (idx !== tIdx && m.alive) {
          const mp = positions[idx] || pos;
          m.hp = Math.max(0, m.hp - 1);
          m.flashUntil = performance.now() + 340;
          recordComboHit(1, true);
          spawnVfx('arrow_green', mp.x - 95, mp.y - 120, mp.x, mp.y, 240, 130, false, { delayMs: idx * 65 });
          spawnVfx('ss_hit_star', mp.x, mp.y, mp.x, mp.y, 420, 135, false, { delayMs: idx * 65 + 140 });
          spawnPopText('1!', mp.x, mp.y - 38, '#86efac', 'crit');
          if (m.hp <= 0) { m.alive = false; log += awardMonsterKill(m, mp); }
        }
      });
      log += 'Mưa Tên Xuyên Thấu -3 DMG mục tiêu & -1 DMG toàn bộ quái khác!';
    } else if (rId === 'Assassin') {
      syncHolyShield(holyShieldRef.current + 1);
      if (target) {
        // Sát Thủ lướt bóng tốc độ cao áp sát chém 3 nhát liên hoàn xé không gian!
        heroAnimRef.current.anim = { type: 'dash', dx: (pos.x - hx) * 0.72, dy: pos.y - hy, durationMs: 520, startMs: performance.now() };
        target.hp = Math.max(0, target.hp - 4);
        target.flashUntil = performance.now() + 450;
        recordComboHit(4, true);
        soundFx.critStrike();
        spawnVfx('double_slash', pos.x, pos.y, pos.x, pos.y, 440, 185);
        spawnVfx('sword_pink', pos.x, pos.y - 8, pos.x, pos.y - 8, 440, 190, false, { delayMs: 90 });
        spawnVfx('ss_slash_arc', pos.x, pos.y + 4, pos.x, pos.y + 4, 420, 180, false, { delayMs: 170 });
        spawnVfx('implosion', pos.x, pos.y, pos.x, pos.y, 500, 175, false, { delayMs: 220 });
        spawnParticles(pos.x, pos.y, '#f43f5e', 26, 155);
        spawnPopText('4!', pos.x, pos.y - 48, '#fb7185', 'crit');
        if (target.hp <= 0) { target.alive = false; log += awardMonsterKill(target, pos); }
      }
      log += 'Ảnh Bộ Liên Trảm -4 DMG xuyên Kết Giới & +1 Khiên né đòn!';
    } else if (rId === 'Paladin') {
      syncHolyShield(holyShieldRef.current + 2);
      syncThorn(Math.max(thornTurnsRef.current, 2));
      spawnVfx('shield_block', hx, hy, hx, hy, 580, 165);
      hitAll(2, 'sword_gold', null, (m, mp, idx) => {
        spawnVfx('arcane_beam_gold', mp.x, mp.y - 170, mp.x, mp.y, 460, 155, false, { delayMs: idx * 75 });
        spawnVfx('kp_shockwave', mp.x, mp.y, mp.x, mp.y, 440, 170, false, { delayMs: idx * 75 + 80 });
        spawnParticles(mp.x, mp.y, '#fde047', 16, 115);
      });
      log += '+2 Khiên Thánh, Phản Gai 2L & quét -2 DMG toàn sân!';
    } else if (rId === 'Mage') {
      // Ngũ Hành Phong Ấn: Thiên thạch + Băng vỡ + Sét tím giáng liên tiếp!
      hitAll(3, 'meteor', (m) => {
        m.burning = true;
        m.frozen = true;
        m.timer += 1;
        return 3;
      }, (m, mp, idx) => {
        spawnVfx('ice_shatter', mp.x, mp.y, mp.x, mp.y, 500, 160, false, { delayMs: 110 + idx * 60 });
        spawnVfx('lightning_violet', mp.x, mp.y - 16, mp.x, mp.y - 16, 480, 165, false, { delayMs: 200 + idx * 60 });
        spawnParticles(mp.x, mp.y, '#ef4444', 12, 120);
        spawnParticles(mp.x, mp.y, '#38bdf8', 12, 120);
      });
      log += 'Ngũ Hành Phong Ấn -3 DMG toàn sân + Thiêu Đốt & Đóng Băng +1L!';
    } else if (rId === 'Trapper') {
      hitAll(2, 'ground_slam', (m) => {
        m.taunt = false;
        m.flying = false;
        m.stunned = true;
        m.timer += (m.boss ? 1 : 2);
        return 2;
      }, (m, mp, idx) => {
        spawnVfx('arrow_green', hx + 20, hy - 8, mp.x, mp.y, 240, 140, false, { delayMs: idx * 55 });
        spawnVfx('sword_slash_green', mp.x, mp.y, mp.x, mp.y, 460, 160, false, { delayMs: 120 + idx * 55 });
        spawnParticles(mp.x, mp.y, '#22c55e', 16, 110);
      });
      log += 'Bẫy Sập Toàn Diện: Phá Taunt/Bay, Choáng toàn sân & -2 DMG!';
    } else if (rId === 'Alchemist') {
      hitAll(2, 'toxic_puddle', (m) => {
        const hadAcid = Boolean(m.acid);
        m.acid = true;
        return hadAcid ? 3 : 2;
      }, (m, mp, idx) => {
        spawnVfx('arcane_missiles_green', hx + 18, hy - 14, mp.x, mp.y, 260, 145, false, { delayMs: idx * 60 });
        spawnVfx('meteor_green', mp.x, mp.y, mp.x, mp.y, 520, 165, false, { delayMs: 130 + idx * 60 });
        spawnParticles(mp.x, mp.y, '#a3e635', 18, 120);
      });
      log += 'Đại Hồng Thủy Axit: Gắn Axit toàn sân & nổ -2/-3 DMG!';
    } else if (rId === 'Cleric') {
      syncPoison(false);
      syncBurn(false);
      setHeroChilled(false);
      setClueBlind(false);
      setObscuredIdx(-1);
      healHero(3);
      syncImmune(Math.max(immuneTurnsRef.current, 2));
      spawnVfx('angel_revive', hx, hy, hx, hy, 640, 175);
      hitAll(2, null, null, (m, mp, idx) => {
        spawnVfx('arcane_beam_gold', mp.x, mp.y - 190, mp.x, mp.y, 520, 170, false, { delayMs: idx * 75 });
        spawnVfx('ss_sparkle', mp.x, mp.y, mp.x, mp.y, 520, 155, false, { delayMs: 100 + idx * 75 });
        spawnParticles(mp.x, mp.y, '#fef08a', 18, 120);
      });
      log += 'Thanh Tẩy, hồi +3 HP, +2L Miễn Nhiễm & -2 DMG toàn sân!';
    } else if (rId === 'Blacksmith') {
      // Thợ Rèn nhảy đập búa tạo chấn động hỏa ngục & sét lò rèn!
      heroAnimRef.current.anim = { type: 'dash', dx: Math.min(140, (pos.x - hx) * 0.45), dy: 0, durationMs: 480, startMs: performance.now() };
      triggerShake(13, 380);
      hitAll(3, 'ground_slam', (m, mp) => {
        if ((m.armor || 0) > 0) {
          m.armor = 0;
          m.armorBroken = true;
          spawnShieldShatter(mp.x - 24, mp.y, '#fb923c', 'PHÁ GIÁP!');
        }
        return 3;
      }, (m, mp, idx) => {
        spawnVfx('fire_tornado', mp.x, mp.y + 10, mp.x, mp.y + 10, 560, 165, false, { delayMs: idx * 65 });
        spawnVfx('lightning_strike', mp.x, mp.y - 18, mp.x, mp.y - 18, 460, 170, false, { delayMs: 100 + idx * 65 });
        spawnVfx('oga_explosion', mp.x, mp.y, mp.x, mp.y, 460, 160, false, { delayMs: 140 + idx * 65 });
        spawnParticles(mp.x, mp.y, '#fb923c', 22, 145);
      });
      log += 'Thiên Lôi Rèn Búa: Đập vỡ sạch 100% Giáp & -3 DMG toàn sân!';
    } else if (rId === 'Gundam') {
      syncHolyShield(Math.min(3, holyShieldRef.current + 1));
      spawnVfx('shield_block', hx, hy, hx, hy, 540, 155);
      hitAll(3, null, (m, mp) => {
        if ((m.armor || 0) > 0) {
          m.armor = 0;
          m.armorBroken = true;
          spawnShieldShatter(mp.x - 24, mp.y, '#38bdf8', 'PHÁ GIÁP!');
        }
        return 3;
      }, (m, mp, idx) => {
        // Pháo Beam kép bắn thẳng từ Gundam tới từng mục tiêu + nổ lớn!
        spawnVfx('arcane_beam_blue', hx + 28, hy - 10, mp.x, mp.y, 460, 175, false, { delayMs: idx * 70 });
        spawnVfx('sword_slash_blue', mp.x, mp.y, mp.x, mp.y, 420, 165, false, { delayMs: 90 + idx * 70 });
        spawnVfx('oga_explosion', mp.x, mp.y - 6, mp.x, mp.y - 6, 480, 175, false, { delayMs: 120 + idx * 70 });
        spawnVfx('kp_shockwave', mp.x, mp.y, mp.x, mp.y, 420, 185, false, { delayMs: 100 + idx * 70 });
        spawnParticles(mp.x, mp.y, '#38bdf8', 22, 145);
      });
      log += 'NEWTYPE OVERDRIVE: +1 Khiên Năng Lượng, phá sạch Giáp & Pháo Beam -3 DMG toàn sân!';
    } else {
      // Bard — Sóng âm ngân hà + Sét hồng + Hồi phục giai điệu!
      setTimerFrozen(true);
      setShowVnHint(true);
      healHero(1);
      if (activePetDef) setPetCd(c => Math.max(0, c - 2));
      spawnVfx('ss_heal_plus', hx, hy - 12, hx, hy - 12, 540, 145);
      hitAll(2, 'lightning_pink', null, (m, mp, idx) => {
        spawnVfx('arcane_missiles_pink', hx + 20, hy - 10, mp.x, mp.y, 260, 145, false, { delayMs: idx * 65 });
        spawnVfx('arcane_beam_pink', hx + 22, hy, mp.x, mp.y, 420, 145, false, { delayMs: 90 + idx * 65 });
        spawnVfx('ss_sparkle', mp.x, mp.y, mp.x, mp.y, 480, 155, false, { delayMs: 130 + idx * 65 });
        spawnParticles(mp.x, mp.y, '#f472b6', 18, 125);
      });
      log += 'Khúc Khải Hoàn: Đóng băng giờ, hồi +1 HP, giảm -2L hồi Pet & -2 DMG toàn sân!';
    }

    triggerHitStop(80);
    triggerShake(9, 300);
    setCombatLog(log);
    syncMonsters(updated);

    setTimeout(() => {
      heroAnimRef.current.anim = null;
      if (updated.every(m => !m.alive)) {
        advanceWaveOrWin();
      } else {
        const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
        if (nextAlive >= 0 && (!updated[targetIdx] || !updated[targetIdx].alive)) setTargetIdx(nextAlive);
        setBusyTurn(false);
        if (isCoop && coopBattle?.battleId && isMyCoopTurnRef.current) {
          coopClient.submitCoopTurnResult({
            battleId: coopBattle.battleId,
            monstersJson: JSON.stringify(updated),
            waveIdx: waveIdxRef.current,
            isUltimate: true,
            actionLog: log,
            damageDealt: 3,
            actorRole: snapshot.role,
            actorDefeated: false,
            outcome: '',
          });
        }
      }
    }, 950);
  };

  // =========================================================================
  // SỬ DỤNG 1 TRONG 24 VẬT PHẨM [I] — NẾU HẠ HẾT QUÁI -> THẮNG LIỀN NGAY!
  // =========================================================================
  const handleUseItem = async (code) => {
    if (busyTurn || outcomeRef.current) return;
    const spec = COMBAT_ITEMS.find(i => i.code === code);
    const bagRow = liveBagSlots.find(s => s.code === code);
    if (!spec || !bagRow || bagRow.qty < 1) return;

    try { await onConsumeItem(code); } catch { return; }
    if (code === 'crimson_fire_bomb') soundFx.explosion(true);
    else if (code === 'iron_bear_trap') soundFx.trapSnap();
    else if (code === 'piercing_arrow') { soundFx.bowShoot(true); setTimeout(() => soundFx.shieldBreak(), 110); }
    else if (code === 'frost_freeze_vial') soundFx.magicCast('ice');
    else if (code === 'toxic_acid_flask') soundFx.magicCast('acid');
    else if (code === 'turtle_shell_shield') soundFx.shieldBlock();
    else if (['blood_rage_flask', 'iron_thorn_ring', 'emerald_gold_ring', 'sparkling_tonic', 'orange_haste_vial', 'espresso_shot'].includes(code)) soundFx.powerUp();
    else if (['small_health_potion', 'health_jar', 'green_antidote', 'angel_wings_elixir'].includes(code)) soundFx.magicCast('heal');
    else if (['void_hourglass', 'true_sight_eye', 'ancient_hint_scroll', 'master_quill_ink'].includes(code)) soundFx.magicCast('arcane');
    else soundFx.harvest();
    setBagOpen(false);

    const { w, h, hx, hy } = getStageCoords();
    const updated = monstersRef.current.map(m => ({ ...m }));
    const positions = getMonsterPositions(updated.length, w, h);
    let tIdx = targetIdx;
    if (!updated[tIdx] || !updated[tIdx].alive) tIdx = updated.findIndex(m => m.alive);
    const target = updated[tIdx];
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    spawnVfx(spec.vfx, hx, hy, pos.x, pos.y, 600, 125);

    switch (code) {
      case 'empty_water_vial': recordEffectsSeen(['ballad_tempo']); setTimeLeft(t => t + 2); setCombatLog('Empty Water Vial: Quái ngơ ngác (+2s)!'); break;
      case 'small_health_potion': healHero(1); setCombatLog('Small Health Potion: Hồi +1 HP!'); break;
      case 'espresso_shot': recordEffectsSeen(['ballad_tempo']); setTimeLeft(t => Math.min(90, t + 20)); setCombatLog('Espresso Shot: +20 giây suy nghĩ!'); break;
      case 'spotted_mushroom':
        if (Math.random() < 0.5) { healHero(3); setDmgMult(2); setCombatLog('Spotted Mushroom MAY MẮN: +3 HP & x2 DMG!'); }
        else {
          const hit = applyDamageToHero(1, true, false);
          setCombatLog('Spotted Mushroom XUI: Tự trúng độc -1 HP!');
          if (hit.dead) { triggerDefeat('Nấm Đốm Độc'); return; }
        }
        break;
      case 'mystery_pink_berry': {
        const roll = Math.floor(Math.random() * 4);
        if (roll === 0) { healHero(2); setCombatLog('Mystery Pink Berry: Hồi +2 HP!'); }
        else if (roll === 1) {
          updated.forEach((m, idx) => {
            if (m.alive) {
              m.hp = Math.max(0, m.hp - 1); m.flashUntil = performance.now() + 340;
              const mp = positions[idx] || pos; spawnPopText('-1', mp.x, mp.y - 34, '#f472b6');
              if (m.hp <= 0) { m.alive = false; awardMonsterKill(m, mp); }
            }
          });
          setCombatLog('Mystery Pink Berry: Bùng nổ hồng -1 HP toàn sân!');
        } else if (roll === 2) {
          updated.forEach(m => { if (m.alive) { m.timer += 1; m.frozen = true; } });
          setCombatLog('Mystery Pink Berry: Đóng băng toàn bộ quái +1 lượt!');
        } else {
          setWordObj(pickNextWord());
          setCombatLog('Mystery Pink Berry: Đổi sang từ vựng mới!');
        }
        break;
      }
      case 'green_antidote': recordEffectsSeen(['cleanse', 'immunity']); syncPoison(false); syncBurn(false); setHeroChilled(false); setClueBlind(false); setObscuredIdx(-1); syncImmune(2); setCombatLog('Green Antidote: Giải sạch Độc/Lửa/Băng/Mù & miễn nhiễm 2 lượt!'); break;
      case 'iron_bear_trap': if (target) { target.taunt = false; target.flying = false; target.stunned = true; } recordEffectsSeen(['stunned']); setCombatLog('Iron Bear Trap: Trói chặt — tắt Khiêu Khích & kéo Quái Bay!'); break;
      case 'true_sight_eye': recordEffectsSeen(['true_sight']); updated.forEach(m => { m.stealth = false; }); setObscuredIdx(-1); setCombatLog('True Sight Eye: Toàn bộ Bóng Ma hiện hình!'); break;
      case 'ancient_hint_scroll':
        recordEffectsSeen(['true_sight']);
        setShowVnHint(true);
        applyExactPrefix(wordObj.word.slice(0, Math.min(wordObj.word.length, filledSlots.length + 1)));
        setCombatLog('Ancient Hint Scroll: Mở 1 ký tự & nghĩa tiếng Việt!');
        break;
      case 'sparkling_tonic': healHero(1); setCombo(c => c + 1); setCombatLog('Sparkling Tonic: +1 HP & +1 Combo!'); break;
      case 'orange_haste_vial': recordEffectsSeen(['ballad_tempo', 'swiftness']); setUsedBlitzBonus(false); setTimeLeft(t => t + 10); setCombatLog('Orange Haste Vial: Reset 10s Thần Tốc & +10s!'); break;
      case 'health_jar':
        healHero(3);
        if (snapshot.role === 'Farmer' && scarecrowRef.current < 2) syncScarecrow(2);
        setCombatLog('Health Jar: Hồi +3 HP & vá đầy Bù Nhìn!');
        break;
      case 'frost_freeze_vial': updated.forEach(m => { if (m.alive) { m.timer += (m.boss ? 1 : 2); m.frozen = true; } }); setCombatLog('Frost Freeze Vial: Đóng băng toàn sân!'); break;
      case 'piercing_arrow':
        if (target) {
          target.armor = 0;
          target.armorBroken = true;
          target.hp = Math.max(0, target.hp - 2);
          target.flashUntil = performance.now() + 360;
          spawnPopText('-2 (XUYÊN GIÁP)', pos.x, pos.y - 36, '#4ade80');
          if (target.hp <= 0) {
            target.alive = false;
            awardMonsterKill(target, pos);
          }
        }
        setCombatLog('Piercing Arrow: Phá sạch Giáp Đá & gây 2 DMG!');
        break;
      case 'iron_thorn_ring': syncThorn(2); setCombatLog('Iron Thorn Ring: Phản 2 DMG trong 2 lượt!'); break;
      case 'toxic_acid_flask': if (target) target.acid = true; setCombatLog('Toxic Acid Flask: Axit ăn mòn -1 HP mỗi lượt!'); break;
      case 'turtle_shell_shield': syncHolyShield(holyShieldRef.current + 2); setCombatLog('Turtle Shell Shield: +2 tầng Khiên chặn 100%!'); break;
      case 'crimson_fire_bomb':
        recordEffectsSeen(['aoe_burst']);
        updated.forEach((m, idx) => {
          if (m.alive) {
            m.hp = Math.max(0, m.hp - 2);
            m.flashUntil = performance.now() + 360;
            const mp = positions[idx] || pos;
            spawnVfx('oga_explosion', mp.x, mp.y - 6, mp.x, mp.y - 6, 480, 165);
            spawnVfx('kp_shockwave', mp.x, mp.y, mp.x, mp.y, 400, 165);
            spawnPopText('💥 -2', mp.x, mp.y - 36, '#ff6b6b');
            if (m.hp <= 0) { m.alive = false; awardMonsterKill(m, mp); }
          }
        });
        setCombatLog('Crimson Fire Bomb: Nổ AoE -2 HP toàn bộ quái!');
        break;
      case 'void_hourglass': setTimerFrozen(true); setCombatLog('Void Hourglass: Đóng băng đồng hồ lượt này!'); break;
      case 'emerald_gold_ring': recordEffectsSeen(['lucky_boost', 'ballad_tempo']); usedEmeraldRef.current = true; setUsedEmeraldRing(true); setCombatLog('Emerald Gold Ring: x2 Vàng & EXP khi thắng màn!'); break;
      case 'blood_rage_flask': {
        const hit = applyDamageToHero(1, true, false);
        if (hit.dead) { triggerDefeat('Blood Rage (Cạn HP)'); return; }
        setDmgMult(3);
        setCombatLog('Blood Rage Flask: Hy sinh 1 HP -> Đòn tới x3 DMG!');
        break;
      }
      case 'master_quill_ink':
        recordEffectsSeen(['crit_up', 'true_sight']);
        applyExactPrefix(wordObj.word);
        handleSubmitWord(true, true); // Giải đúng 100% & đánh Chí Mạng ngay!
        return;
      case 'angel_wings_elixir':
        recordEffectsSeen(['divine_guard', 'cleanse']);
        syncFruits(fruitsRef.current.map(f => ({ ...f, hp: f.maxHp })));
        syncPoison(false);
        setClueBlind(false);
        setObscuredIdx(-1);
        setCombatLog('Angel Wings Elixir: Hồi sinh & hồi đầy 100% cả 3 quả!');
        break;
      default: break;
    }

    syncMonsters(updated);

    if (isCoop && coopBattle?.battleId) {
      const usedMeta = COMBAT_ITEMS.find(it => it.code === code);
      coopClient.broadcastCoopCombatEvent(coopBattle.battleId, 'item', {
        itemCode: code,
        itemName: usedMeta?.nameVi || usedMeta?.name || code,
        monstersJson: JSON.stringify(updated),
        waveIdx: waveIdxRef.current,
        log: `Dùng ${usedMeta?.nameVi || usedMeta?.name || code}!`,
      }).catch(() => {});
    }

    // NẾU VẬT PHẨM HẠ SẠCH QUÁI ĐỢT HIỆN TẠI -> KHÓA LƯỢT & CHUYỂN ĐỢT / THẮNG LIỀN NGAY!
    if (updated.every(m => !m.alive)) {
      setBusyTurn(true);
      setTimeout(() => advanceWaveOrWin(), 480);
    } else {
      const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
      if (nextAlive >= 0 && (!updated[targetIdx] || !updated[targetIdx].alive)) {
        setTargetIdx(nextAlive);
      }
    }
  };

  // Phím tắt bàn phím trong Chiến Đấu
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target?.closest?.('.dev-admin-drawer') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) {
        return;
      }
      if (newMonsterQueue.length > 0) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismissNewMonster(); }
        return;
      }
      if (outcomeRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (codexOpen) setCodexOpen(false);
        else if (effectPopup) setEffectPopup(null);
        else if (rolePopup) setRolePopup(false);
        else if (retreatConfirm) setRetreatConfirm(false);
        else if (bagOpen) setBagOpen(false);
        else setRetreatConfirm(true);
        return;
      }
      if (codexOpen || effectPopup || rolePopup || retreatConfirm) return;
      if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const aliveIdxs = monstersRef.current.map((m, i) => (m.alive && !m.stealth ? i : -1)).filter(i => i >= 0);
        if (aliveIdxs.length > 1) {
          const curPos = aliveIdxs.indexOf(targetIdx);
          const step = e.key === 'ArrowLeft' ? -1 : 1;
          const nextPos = curPos < 0 ? 0 : (curPos + step + aliveIdxs.length) % aliveIdxs.length;
          setTargetIdx(aliveIdxs[nextPos]);
          soundFx.keyClick();
        } else if (aliveIdxs.length === 1 && targetIdx !== aliveIdxs[0]) {
          setTargetIdx(aliveIdxs[0]);
          soundFx.keyClick();
        }
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); handleSubmitWord(false); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (filledSlotsRef.current.length > 0) handleRemoveSlot(filledSlotsRef.current.length - 1);
        return;
      }
      if (bagOpen && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        const code = liveBagCodes[Number(e.key) - 1];
        if (code) handleUseItem(code);
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        let ch = '';
        if (/^[a-zA-Z]$/.test(e.key)) ch = e.key.toUpperCase();
        else if (/^Key[A-Z]$/.test(e.code || '')) ch = e.code.slice(3);
        if (ch && filledSlotsRef.current.length < wordObj.word.length) {
          e.preventDefault();
          const matchTile = letterTilesRef.current.find(t => !t.used && t.ch === ch);
          if (matchTile) handlePickTile(matchTile.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Rút lui giữa trận: MẤT TẤT CẢ 3 QUẢ NÔNG SẢN MANG THEO (chống thoát ngang né phạt!)
  const confirmRetreatAndLoseAll = () => {
    setRetreatConfirm(false);
    if (isCoop && coopBattle?.battleId) {
      coopClient.leaveCoopBattle(coopBattle.battleId);
    }
    if (!outcomeRef.current) {
      onCompleteBattle({
        stageNumber: stage.id, victory: false, goldEarned: 0, expEarned: 0,
        destroyedCrops: [...loadoutCrops],
        survivingLoadout: [null, null, null],
        practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
      });
    }
    onRetreat('retreat');
  };

  const dismissNewMonster = () => {
    const first = newMonsterQueue[0];
    if (first) {
      setSeenLocal(prev => new Set([...prev, first.code]));
      onMarkSeen(first.code);
    }
    setNewMonsterQueue(q => q.slice(1));
  };

  // =========================================================================
  // [DEV ADMIN CONTROLLER] Đăng ký state sống & hàm điều khiển trận đấu trực tiếp!
  // =========================================================================
  useEffect(() => () => {
    if (devControllerRef) devControllerRef.current = null;
  }, [devControllerRef]);

  if (devControllerRef) {
    devControllerRef.current = {
      getState: () => ({
        stageId: stage.id,
        stageTier: stage.tier,
        waveIdx: waveIdxRef.current,
        totalWaves: stage.waves.length,
        wordObj,
        timeLeft,
        turnMaxSec,
        timerFrozen,
        fruits: fruitsRef.current,
        scarecrowHp: scarecrowRef.current,
        combo,
        ultCharge,
        holyShield: holyShieldRef.current,
        dmgMult,
        immuneTurns: immuneTurnsRef.current,
        thornTurns: thornTurnsRef.current,
        heroPoison: heroPoisonRef.current,
        heroBurn: heroBurnRef.current,
        heroChilled,
        clueBlind,
        obscuredIdx,
        monsters: monstersRef.current,
        targetIdx,
        outcome: outcomeRef.current,
        busyTurn,
        role: snapshot.role,
      }),
      fillWord: () => {
        if (!wordObj || outcomeRef.current) return;
        applyExactPrefix(wordObj.word);
        setCombatLog(`[DEV] Đã điền sẵn đáp án: ${wordObj.word}`);
      },
      autoSolve: (forceCrit = false) => {
        if (!wordObj || busyTurn || outcomeRef.current) return;
        applyExactPrefix(wordObj.word);
        handleSubmitWord(true, forceCrit);
      },
      nextWord: () => {
        if (outcomeRef.current) return;
        const w = pickNextWord();
        setWordObj(w);
        setTurnMaxSec(stageBaseSec);
        setTimeLeft(stageBaseSec);
        setClueBlind(false);
        setObscuredIdx(-1);
        setCombatLog(`[DEV] Đổi sang từ mới: ${w.word} (${w.meaningVi})`);
      },
      toggleFreezeTimer: () => {
        setTimerFrozen(prev => {
          setCombatLog(prev ? '[DEV] Tiếp tục chạy đồng hồ!' : '[DEV] Đã đóng băng đồng hồ!');
          return !prev;
        });
      },
      addTime: (sec) => {
        setTimeLeft(prev => {
          const next = Math.max(0.5, +(prev + sec).toFixed(1));
          setTurnMaxSec(mx => Math.max(mx, Math.ceil(next)));
          return next;
        });
      },
      setTime: (sec) => {
        const next = Math.max(0.5, sec);
        setTurnMaxSec(mx => Math.max(mx, Math.ceil(next)));
        setTimeLeft(next);
      },
      fullHealHero: () => {
        syncFruits(fruitsRef.current.map(f => ({ ...f, hp: f.maxHp })));
        if (snapshot.role === 'Farmer') syncScarecrow(2);
        syncPoison(false);
        syncBurn(false);
        setHeroChilled(false);
        setClueBlind(false);
        setObscuredIdx(-1);
        const { hx, hy } = getStageCoords();
        spawnVfx('angel_revive', hx, hy, hx, hy, 600, 140);
        spawnPopText('DEV FULL HP', hx, hy - 48, '#4ade80');
        setCombatLog('[DEV] Hồi đầy 100% HP 3 quả & xóa sạch Debuff!');
      },
      damageHero: (dmg = 1) => {
        if (outcomeRef.current) return;
        const hit = applyDamageToHero(dmg, true, false);
        setCombatLog(`[DEV] Gây -${dmg} HP lên Hero.`);
        if (hit.dead) triggerDefeat('Dev Admin');
      },
      setCombo: (val) => {
        setCombo(Math.max(0, val));
        setCombatLog(`[DEV] Đặt Combo = x${Math.max(0, val)}`);
      },
      addShield: (n = 2) => {
        syncHolyShield(holyShieldRef.current + n);
        setCombatLog(`[DEV] +${n} Khiên Thánh (hiện có ${holyShieldRef.current}).`);
      },
      setDmgMult: (n = 3) => {
        setDmgMult(n);
        setCombatLog(`[DEV] Sát thương đòn kế tiếp = x${n}!`);
      },
      clearDebuffs: () => {
        syncPoison(false);
        syncBurn(false);
        setHeroChilled(false);
        setClueBlind(false);
        setObscuredIdx(-1);
        setCombatLog('[DEV] Đã giải sạch mọi Debuff trên Hero!');
      },
      toggleHeroEffect: (kind) => {
        if (kind === 'poison') syncPoison(!heroPoisonRef.current);
        else if (kind === 'burn') syncBurn(!heroBurnRef.current);
        else if (kind === 'chilled') setHeroChilled(v => !v);
        else if (kind === 'blind') setClueBlind(v => !v);
        else if (kind === 'hideChar') setObscuredIdx(v => (v >= 0 ? -1 : 0));
        else if (kind === 'immunity') syncImmune(immuneTurnsRef.current > 0 ? 0 : 3);
        else if (kind === 'thorns') syncThorn(thornTurnsRef.current > 0 ? 0 : 3);
      },
      resetWave: () => {
        if (outcomeRef.current) return;
        const curW = waveIdxRef.current;
        const freshMobs = stage.waves[curW].map((c, i) => spawnMonster(c, `w${curW}_r${Date.now()}_${i}`));
        syncMonsters(freshMobs);
        setTargetIdx(0);
        setFirstHitWave(true);
        setBusyTurn(false);
        setTurnMaxSec(stageBaseSec);
        setTimeLeft(stageBaseSec);
        setCombatLog(`[DEV] Đã reset Wave ${curW + 1}/${stage.waves.length}!`);
      },
      nextWave: () => {
        if (outcomeRef.current) return;
        advanceWaveOrWin();
      },
      killAllMonsters: () => {
        if (outcomeRef.current) return;
        const updated = monstersRef.current.map(m => ({ ...m, hp: 0, alive: false }));
        syncMonsters(updated);
        setCombatLog('[DEV] Tiêu diệt toàn bộ quái đợt này!');
        setBusyTurn(true);
        setTimeout(() => advanceWaveOrWin(), 320);
      },
      freezeAllMonsters: () => {
        const updated = monstersRef.current.map(m => (m.alive ? { ...m, timer: m.timer + 2, frozen: true } : m));
        syncMonsters(updated);
        setCombatLog('[DEV] Đóng băng toàn bộ quái (+2 lượt)!');
      },
      forceMonstersAttack: () => {
        if (busyTurn || outcomeRef.current) return;
        const updated = monstersRef.current.map(m => (m.alive ? { ...m, timer: 1 } : m));
        syncMonsters(updated);
        runMonsterTurn(updated, stageBaseSec);
      },
      stepMonsterTurn: () => {
        if (busyTurn || outcomeRef.current) return;
        runMonsterTurn(monstersRef.current, stageBaseSec);
      },
      damageMonster: (idx, dmg = 1) => {
        if (outcomeRef.current) return;
        const updated = monstersRef.current.map((m, i) => {
          if (i !== idx || !m.alive) return m;
          const nextHp = Math.max(0, m.hp - dmg);
          return { ...m, hp: nextHp, alive: nextHp > 0, flashUntil: performance.now() + 260 };
        });
        syncMonsters(updated);
        if (updated.every(m => !m.alive)) {
          setBusyTurn(true);
          setTimeout(() => advanceWaveOrWin(), 350);
        }
      },
      healMonster: (idx, amt = 2) => {
        const updated = monstersRef.current.map((m, i) => (
          i === idx ? { ...m, hp: Math.min(m.maxHp, m.hp + amt), alive: true } : m
        ));
        syncMonsters(updated);
      },
      killMonster: (idx) => {
        if (outcomeRef.current) return;
        const updated = monstersRef.current.map((m, i) => (
          i === idx ? { ...m, hp: 0, alive: false } : m
        ));
        syncMonsters(updated);
        if (updated.every(m => !m.alive)) {
          setBusyTurn(true);
          setTimeout(() => advanceWaveOrWin(), 350);
        }
      },
      setMonsterTimer: (idx, val) => {
        const updated = monstersRef.current.map((m, i) => (
          i === idx ? { ...m, timer: Math.max(1, val) } : m
        ));
        syncMonsters(updated);
      },
      breakMonsterArmor: (idx) => {
        const updated = monstersRef.current.map((m, i) => (
          i === idx ? { ...m, armor: 0, armorBroken: true } : m
        ));
        syncMonsters(updated);
      },
      toggleMonsterFlag: (idx, flag) => {
        const updated = monstersRef.current.map((m, i) => (
          i === idx ? { ...m, [flag]: !m[flag] } : m
        ));
        syncMonsters(updated);
      },
      spawnMonster: (code, replaceAll = false) => {
        if (outcomeRef.current || !MONSTER_DEFS[code]) return;
        const newMob = spawnMonster(code, `dev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
        const next = replaceAll ? [newMob] : [...monstersRef.current.filter(m => m.alive).slice(0, 4), newMob];
        syncMonsters(next);
        setTargetIdx(next.length - 1);
        setCombatLog(`[DEV] Đã triệu hồi ${newMob.name}${replaceAll ? ' (thay toàn bộ Wave)' : ''}!`);
      },
      instantWin: () => {
        if (outcomeRef.current) return;
        waveIdxRef.current = stage.waves.length - 1;
        setWaveIdx(stage.waves.length - 1);
        syncMonsters(monstersRef.current.map(m => ({ ...m, hp: 0, alive: false })));
        advanceWaveOrWin();
      },
      instantDefeat: () => {
        if (outcomeRef.current) return;
        syncFruits(fruitsRef.current.map(f => ({ ...f, hp: 0 })));
        triggerDefeat('Dev Admin Test');
      },
      dismissPopups: () => {
        setNewMonsterQueue([]);
        setCodexOpen(false);
        setEffectPopup(null);
        setRolePopup(false);
        setRetreatConfirm(false);
      },
      fillUltCharge: () => {
        setUltCharge(100);
        soundFx.uiConfirm();
        setCombatLog('[DEV] ⚡ Đã nạp đầy 100% Nộ Tuyệt Kỹ — sẵn sàng Khai Triển Lãnh Địa!');
      },
      resetPetCd: () => {
        setPetCd(0);
        soundFx.uiConfirm();
        setCombatLog('[DEV] 🐾 Đã hồi ngay kỹ năng Thú Cưng!');
      },
    };
  }

  // Click trên Canvas: Ưu tiên kiểm tra CLICK VÀO ICON HIỆU ỨNG dưới chân Hero/Quái -> Mở Popup giải thích!
  const handleCanvasClick = (e) => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const rect = cvs.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (cvs.width / rect.width);
    const cy = (e.clientY - rect.top) * (cvs.height / rect.height);

    // 1. Kiểm tra bấm trúng icon Buff / Debuff dưới chân Hero hoặc Quái!
    const hitBoxes = getStatusIconHitboxes(cvs.width, cvs.height, liveStateRef.current);
    const hitFx = hitBoxes.find(b => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h);
    if (hitFx) {
      const effectObj = EFFECT_GUIDE.find(ef => ef.key === hitFx.key);
      if (effectObj) {
        soundFx.keyClick();
        setEffectPopup({ effectObj, ownerName: hitFx.ownerName });
        return;
      }
    }

    // 2. Bấm trực tiếp lên quái để đổi mục tiêu (KHÔNG RESET ĐỒNG HỒ!)
    const positions = getMonsterPositions(monstersRef.current.length, cvs.width, cvs.height);
    positions.forEach((p, idx) => {
      if (monstersRef.current[idx]?.alive && !monstersRef.current[idx]?.stealth && Math.hypot(cx - p.x, cy - p.y) < 58) {
        setTargetIdx(idx);
        soundFx.keyClick();
      }
    });
  };

  const summaryPerPage = 6;
  const summaryTotalPages = Math.max(1, Math.ceil(practiced.length / summaryPerPage));
  const summaryItems = practiced.slice((summaryPage - 1) * summaryPerPage, summaryPage * summaryPerPage);

  return (
    <div className="battle-screen">
      {/* 1. TOP BAR SÁNG ẤM: Thanh 3 Quả Máu + Combo + Stage/Wave */}
      <header className="battle-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem' }}>HP:</span>
          {fruits.map((f, i) => {
            const spec = CROPS.find(c => c.key === f.key);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.18rem 0.45rem', background: f.hp <= 0 ? '#9c8b7a' : '#fff4d4', border: '0.16rem solid #4b2d18', opacity: f.hp <= 0 ? 0.55 : 1 }}>
                {spec && <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.55rem', height: '1.55rem' }} />}
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', color: f.hp <= 1 ? '#d64242' : '#2c1607' }}>
                  {f.hp}/{f.maxHp}
                </span>
              </div>
            );
          })}
          <span className="tier-badge tier-S" style={{ marginLeft: '0.35rem' }}>COMBO x{combo}</span>
          {combo >= 7 ? (
            <span className="combo-fever-badge is-godlike">👑 HUYỀN THOẠI (+2 DMG • +20% THƯỞNG)</span>
          ) : combo >= 4 ? (
            <span className="combo-fever-badge is-fire">🔥 DŨNG SĨ BẤT BẠI (+1 DMG • +10% THƯỞNG)</span>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            minWidth: '23rem',
            background: 'url(/assets/TemplateObject/UI_Ribbons/ribbon_wide.png) center / 100% 100% no-repeat',
            padding: '0.48rem 3.9rem',
            imageRendering: 'pixelated',
          }}
        >
          <strong style={{
            fontFamily: 'var(--font-pixel-title)',
            fontSize: '0.8rem',
            letterSpacing: '0.06rem',
            color: '#fff8dc',
            textShadow: '2px 2px 0 #3b1e0a, -1px -1px 0 #3b1e0a, 1px -1px 0 #3b1e0a, -1px 1px 0 #3b1e0a',
            whiteSpace: 'nowrap',
          }}>
            STAGE {stage.id} - WAVE {waveIdx + 1}/{stage.waves.length}
          </strong>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button className="px-btn px-btn--gold px-btn--sm" onClick={() => setRolePopup(true)}>[?] {roleDef.nameVi}</button>
          <button className="px-btn px-btn--red px-btn--sm" onClick={() => setRetreatConfirm(true)}>RÚT LUI [ESC]</button>
        </div>
      </header>

      {/* 2. SÂN KHẤU HANG ĐỘNG CANVAS 60FPS */}
      <div className="battle-stage-area" style={{ boxShadow: `inset 0 0 60px ${stageVfx?.tint || 'transparent'}` }}>
        <canvas ref={canvasRef} onClick={handleCanvasClick} style={{ width: '100%', height: '100%', display: 'block' }} />
        <div style={{ position: 'absolute', top: '0.45rem', left: '50%', transform: 'translateX(-50%)', background: 'rgba(246, 223, 186, 0.94)', border: '0.15rem solid #4b2d18', padding: '0.22rem 0.8rem', fontSize: '1rem', fontWeight: 700, whiteSpace: 'nowrap', zIndex: 15 }}>
          {combatLog}
        </div>
        {/* PING BANNER ĐỒNG ĐỘI CO-OP */}
        {isCoop && coopPingBanner && (
          <div
            key={coopPingBanner.key}
            style={{
              position: 'absolute',
              top: '5.2rem',
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(15,23,42,0.92)',
              border: '2px solid #facc15',
              color: '#fef08a',
              padding: '0.32rem 0.9rem',
              borderRadius: 10,
              fontWeight: 800,
              fontSize: '0.92rem',
              zIndex: 25,
              boxShadow: '0 6px 18px rgba(0,0,0,0.55)',
            }}
          >
            📣 {coopPingBanner.actor}: {coopPingBanner.label}
          </div>
        )}
        {/* THANH THỨ TỰ LƯỢT ĐÁNH CO-OP (OVERLAY GỌN PHÍA DƯỚI LOG — KHÔNG ĐÈ LƯỚI SÂN KHẤU!) */}
        {isCoop && (
          <div className="coop-battle-turn-bar">
            <span className="coop-turn-meta">
              🤝 {stageVfx.nameVi} • HP x{coopHpMult.toFixed(1)} • +{coopBonusPct}%
            </span>
            <div className="coop-turn-chips">
              {coopParticipants.map((p, idx) => {
                const isActive = String(p.userId || '').toLowerCase() === String(coopTurnUserId || '').toLowerCase();
                const isMe = String(p.userId || '').toLowerCase() === String(myUserId || '').toLowerCase();
                return (
                  <span
                    key={p.userId}
                    className={`coop-turn-chip ${isActive ? 'is-active' : ''} ${p.alive === false ? 'is-dead' : ''}`}
                  >
                    {idx + 1}. {p.isHost ? '👑 ' : ''}{p.displayName} {isActive ? '◀ ĐANG ĐÁNH' : (p.alive === false ? '💀' : '')}
                    {p.alive === false && !isMe && !outcome && (
                      <button
                        type="button"
                        onClick={() => coopClient.reviveCoopAlly(coopBattle.battleId, p.userId, 50, snapshot.role === 'Cleric' ? 'cleric' : 'ally')}
                        style={{
                          marginLeft: 5,
                          padding: '1px 6px',
                          borderRadius: 5,
                          border: '1px solid #fde047',
                          background: '#16a34a',
                          color: '#fff',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                        title="Hồi sinh đồng đội (+50% HP)"
                      >
                        ✨ Cứu
                      </button>
                    )}
                  </span>
                );
              })}
              <button
                type="button"
                onClick={() => setShowPingMenu(v => !v)}
                style={{
                  padding: '2px 7px',
                  borderRadius: 6,
                  border: '1px solid #f59e0b',
                  background: 'rgba(245,158,11,0.22)',
                  color: '#fde68a',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                🎯 Ping
              </button>
              <button
                type="button"
                onClick={async () => {
                  const r = await coopClient.resyncCoopBattle(coopBattle.battleId);
                  if (r?.ok && r.room) {
                    if (Array.isArray(r.room.participants)) setCoopParticipants(r.room.participants);
                    if (r.room.currentTurnUserId) setCoopTurnUserId(r.room.currentTurnUserId);
                    if (r.monstersJson) {
                      try {
                        const parsed = JSON.parse(r.monstersJson);
                        if (Array.isArray(parsed) && parsed.length > 0) syncMonsters(parsed);
                      } catch {}
                    }
                    setCombatLog('🔄 Đã đồng bộ lại trạng thái trận Co-op mới nhất!');
                  }
                }}
                title="Đồng bộ lại trạng thái trận nếu bị lag/rớt mạng"
                style={{
                  padding: '2px 7px',
                  borderRadius: 6,
                  border: '1px solid #38bdf8',
                  background: 'rgba(56,189,248,0.2)',
                  color: '#bae6fd',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                🔄 Đồng bộ
              </button>
            </div>
            {showPingMenu && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4, justifyContent: 'center' }}>
                {COOP_BATTLE_PINGS.map(pg => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      coopClient.sendBattlePing(coopBattle.battleId, pg.id, `${pg.icon} ${pg.label}`, targetIdx);
                      setShowPingMenu(false);
                    }}
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      border: `1px solid ${pg.color}`,
                      background: 'rgba(15,23,42,0.92)',
                      color: '#f8fafc',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {pg.icon} {pg.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {/* BẢNG TỔNG KẾT CO-OP MVP & CHIẾN LỢI PHẨM */}
        {isCoop && outcome && coopSummary && (
          <div
            style={{
              position: 'absolute',
              right: '1rem',
              bottom: '1rem',
              zIndex: 35,
              width: 'min(22rem, 90vw)',
              background: 'rgba(15,23,42,0.95)',
              border: '2px solid #facc15',
              borderRadius: 12,
              padding: '0.75rem',
              color: '#f8fafc',
              boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
            }}
          >
            <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#fde047', marginBottom: 6 }}>
              👑 TỔNG KẾT CO-OP • MVP: {coopSummary.mvpDisplayName}
              {coopSummary.mvpBonusGold > 0 ? ` (+${coopSummary.mvpBonusGold}G)` : ''}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem' }}>
              {(coopSummary.stats || []).map((st, idx) => (
                <div
                  key={st.userId}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '3px 6px',
                    borderRadius: 6,
                    background: idx === 0 ? 'rgba(250,204,21,0.16)' : 'rgba(30,41,59,0.7)',
                  }}
                >
                  <span>{idx === 0 ? '🏆 ' : `${idx + 1}. `}{st.displayName}</span>
                  <span>⚔️ {st.damageDealt} • 💚 {st.healingDone} • ✨ {st.revivesDone}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* NHÓM NÚT TUYỆT KỸ TỐI THƯỢNG 100% + CHIÊU THÚ CƯNG GÓC DƯỚI-TRÁI SÂN KHẤU HANG */}
        <div className="battle-bottom-left-skills">
          <button
            type="button"
            className={`battle-ult-btn ${ultCharge >= 100 ? 'is-ready' : ''}`}
            disabled={ultCharge < 100 || busyTurn || Boolean(outcome)}
            onClick={handleUseUltimate}
            style={{ '--ult-accent': roleUlt.accent || '#facc15' }}
            title={`LÃNH ĐỊA: ${roleUlt.domainTitle}\n${roleUlt.skillName}: ${roleUlt.desc}\n(Giải đúng từ +25% Nộ, giải nhanh ≤8s +35% Nộ!)`}
          >
            <span className="battle-ult-seal">{roleUlt.sealChar}</span>
            <div className="battle-ult-meta">
              <span className="battle-ult-title">
                {ultCharge >= 100 ? `⚡ ${roleUlt.skillName.toUpperCase()}` : `TUYỆT KỸ (${ultCharge}%)`}
              </span>
              <div className="battle-ult-bar">
                <div className="battle-ult-fill" style={{ width: `${ultCharge}%` }} />
              </div>
            </div>
          </button>

          {activePetDef && (
            <button
              type="button"
              className={`battle-pet-btn ${petCd === 0 ? 'is-ready' : 'is-cooling'}`}
              disabled={petCd > 0 || busyTurn || Boolean(outcome)}
              onClick={handleUsePetSkill}
              style={{ '--pet-accent': activePetDef.accent || '#f59e0b' }}
              title={`${activePetDef.nameVi} (${activePetDef.title})\n• Nội tại: ${activePetDef.passiveShort}\n• Chủ động: ${activePetDef.activeShort}`}
            >
              <img src={activePetDef.icon} alt={activePetDef.nameVi} className="battle-pet-icon" />
              <div className="battle-pet-info">
                <span className="battle-pet-name">🐾 {activePetDef.nameVi} {petBuffed ? '✨' : ''}</span>
                <span className="battle-pet-skill">
                  {petCd === 0 ? `✨ ${activePetDef.skillName}` : `⏳ Hồi ${petCd}/${petMaxCd} lượt`}
                </span>
              </div>
            </button>
          )}
        </div>

        {/* CUỐN SÁCH BÁCH KHOA GÓC MÀN HÌNH: Tổng hợp toàn bộ Quái vật, Hiệu ứng, Vật phẩm, Chức vụ & Từ vựng */}
        <button
          type="button"
          className="battle-book-btn"
          onClick={() => { soundFx.keyClick(); setCodexOpen(true); }}
          title="Mở Sách Bách Khoa (Quái vật, Hiệu ứng, Vật phẩm, Chức vụ, Từ vựng)"
        >
          <PixelBookIcon size="2.05rem" />
          <span>SÁCH</span>
        </button>
      </div>

      {/* 3. BOTTOM DECK SÁNG ẤM: Trái Túi Đồ | Giữa Timer + Gợi Ý + Ô Đáp Án + Chữ Xáo | Phải ATTACK [ENTER] */}
      <footer className="battle-bottom-deck">
        {/* CỘT TRÁI: KHO ĐỒ / TÚI ĐỒ CHIẾN ĐẤU */}
        <button className="pixel-panel clickable" onClick={() => setBagOpen(o => !o)}
          style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', background: bagOpen ? '#fff1b3' : '#e8c794' }}>
          <img src="/assets/UI/chest.png" alt="Bag" style={{ width: '3.2rem', height: '2.5rem' }} />
          <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>TÚI ĐỒ</span>
          <span style={{ fontSize: '0.88rem' }}>({liveBagCodes.length} món)</span>
        </button>

        {/* CỘT GIỮA: BOSS QTE BANNER + TIMER + GỢI Ý + Ô ĐÁP ÁN CĂN GIỮA + KHAY CHỮ XÁO CĂN GIỮA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: 0, position: 'relative' }}>
          {isCoop && !isMyCoopTurn && !outcome && (
            <div className="coop-wait-turn-overlay">
              <div className="coop-wait-turn-title">
                ⏳ ĐANG TỚI LƯỢT CỦA {activeCoopActor?.displayName?.toUpperCase() || 'ĐỒNG ĐỘI'}...
              </div>
              <div className="coop-wait-turn-sub">
                Đồng hồ của bạn đang tạm dừng. Xong lượt đồng đội sẽ tự động chuyển sang lượt của bạn!
              </div>
            </div>
          )}
          {(() => {
            const qteBoss = !outcome && monsters.find(m =>
              m.alive && m.timer <= 1 && (
                (m.code === 'stone_dragon_boss' && m.hp <= 10) ||
                (m.code === 'fire_worm_miniboss' && m.hp <= 6)
              )
            );
            if (!qteBoss) return null;
            const qteLimit = wordObj.word.length >= 8 ? 16 : 12;
            const qteLeft = Math.max(0, Math.ceil(qteLimit - (turnMaxSec - timeLeft)));
            return (
              <div className="boss-interrupt-banner">
                ⚠️ {qteBoss.name.toUpperCase()} ĐANG TỤ BÃO LỬA! Giải đúng trong ≤ {qteLimit}s để NGẮT CHIÊU &amp; gây x2 DMG!
                {qteLeft > 0 ? ` (Còn ${qteLeft}s ⚡)` : ' (Hết giờ ngắt chiêu!)'}
              </div>
            );
          })()}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ flex: 1, height: '1.1rem', background: '#3a2416', border: '0.16rem solid #4b2d18', position: 'relative' }}>
              <div style={{
                height: '100%',
                width: `${Math.max(0, Math.min(100, (timeLeft / turnMaxSec) * 100))}%`,
                background: timerFrozen ? '#38bdf8' : (timeLeft < 15 ? '#ef4444' : '#48a842'),
                transition: 'width 0.1s linear'
              }} />
            </div>
            <PixelNumber value={Math.ceil(timeLeft)} height="1.25rem" />
            <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>/ {turnMaxSec}s</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div style={{ fontSize: '1.06rem', filter: clueBlind ? 'blur(4px)' : 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
              {wordObj.isNeedReview && (
                <span className="need-review-badge">🔁 ÔN LẠI TỪ KHÓ (+5G/+5XP)</span>
              )}
              <span><strong>Gợi ý:</strong> {wordObj.clueVi}</span>
              {showVnHint && <span style={{ color: '#1d7a36', fontWeight: 700 }}>→ ({wordObj.meaningVi})</span>}
            </div>
            <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
              <button className="px-btn px-btn--blue px-btn--sm" onClick={() => setShowVnHint(true)}>GỢI Ý VN</button>
              <button className="px-btn px-btn--wood px-btn--sm" onClick={() => soundFx.speakEnglish(wordObj.word)}>🔊</button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="word-slots-row" style={{ justifyContent: 'center' }}>
              {wordObj.word.split('').map((_, idx) => {
                const slot = filledSlots[idx];
                const ch = slot?.ch;
                const isObscured = idx === obscuredIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => slot && handleRemoveSlot(idx)}
                    title={slot ? 'Bấm để trả chữ này về khay' : 'Ô đáp án'}
                    className={`word-letter-box ${!ch ? 'empty' : 'filled'} ${isObscured ? 'obscured' : ''}`}
                  >
                    {ch && !isObscured && /^[A-Z]$/.test(ch) && (
                      <img src={`/assets/UI/Letters/${ch}.png`} alt={ch} style={{ height: '1.45rem', width: 'auto' }} />
                    )}
                    {isObscured && <span style={{ color: '#e9d5ff', fontFamily: 'var(--font-pixel-title)' }}>?</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(139, 85, 43, 0.16)', border: '0.14rem solid #8b552b', padding: '0.26rem 0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', flexWrap: 'nowrap', overflow: 'hidden' }}>
              {letterTiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used || busyTurn}
                  onClick={() => handlePickTile(tile.id)}
                  className={`scramble-tile-btn ${tile.used ? 'used' : ''}`}
                >
                  {/^[A-Z]$/.test(tile.ch) ? (
                    <img src={`/assets/UI/Letters/${tile.ch}.png`} alt={tile.ch} style={{ height: '1.3rem', width: 'auto' }} />
                  ) : tile.ch}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: NÚT ATTACK [ENTER] (VỊ TRÍ KHO ĐỒ TRƯỚC ĐÓ) */}
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <button
            className="px-btn"
            disabled={busyTurn}
            onClick={() => handleSubmitWord(false)}
            style={{
              flex: 1,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.25rem',
              fontSize: '0.86rem',
              lineHeight: 1.25,
            }}
          >
            <span>ATTACK</span>
            <span style={{ fontSize: '0.68rem', opacity: 0.92 }}>[ENTER]</span>
          </button>
          <span style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
            [← / → / Tab] Đổi quái
          </span>
        </div>
      </footer>

      {/* POPOVER 6 VẬT PHẨM KHI BẤM TÚI ĐỒ (DÙNG HẾT x0 LÀ TỰ MẤT KHỎI Ô!) */}
      {bagOpen && (
        <div className="pixel-panel bag-popover">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
            <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>TÚI ĐỒ CHIẾN ĐẤU (Phím 1–6)</strong>
            <button className="px-btn px-btn--red px-btn--sm" onClick={() => setBagOpen(false)}>X</button>
          </div>
          {liveBagCodes.length === 0 ? (
            <div style={{ padding: '0.8rem', textAlign: 'center', fontSize: '0.96rem', color: '#7a441e' }}>
              Đã dùng hết vật phẩm mang theo trong trận này!
            </div>
          ) : (
            <div className="bag-grid-6">
              {liveBagSlots.map((slot, i) => {
                const spec = COMBAT_ITEMS.find(x => x.code === slot.code);
                if (!spec || slot.qty <= 0) return null;
                return (
                  <button key={slot.code} disabled={busyTurn} className="bag-slot-card"
                    onMouseEnter={() => setBagHover(`[${spec.tier === 'SPlus' ? 'S+' : spec.tier}] ${spec.nameEn}: ${spec.descVi || spec.descEn}`)}
                    onClick={() => handleUseItem(slot.code)}>
                    <span style={{ position: 'absolute', top: '0.1rem', left: '0.2rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.58rem' }}>{i + 1}</span>
                    <img src={spec.icon} alt={spec.nameEn} style={{ width: '2rem', height: '2rem' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>x{slot.qty}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ marginTop: '0.45rem', padding: '0.3rem 0.45rem', background: '#fff4d4', border: '0.12rem solid #8b552b', fontSize: '0.92rem' }}>
            {bagHover}
          </div>
        </div>
      )}

      {/* KHUNG THÔNG BÁO THÔNG TIN PIXEL RPG KHI GẶP QUÁI MỚI LẦN ĐẦU (chờ hiệu ứng vào trận xong mới hiện!) */}
      {!cinematic && newMonsterQueue.length > 0 && (() => {
        const mob = newMonsterQueue[0];
        return (
          <div className="modal-backdrop">
            <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(32rem, 94vw)', padding: '0.85rem 1.05rem 1rem' }}>
              <div className={`rpg-modal-banner ${mob.boss ? 'is-danger' : ''}`} style={{ marginBottom: '0.65rem' }}>
                <div className="rpg-modal-banner-left">
                  <span className={`tier-badge ${mob.boss ? 'tier-SS' : 'tier-SPlus'}`} style={{ fontSize: '0.54rem' }}>
                    {mob.boss ? 'BOSS' : 'QUÁI MỚI'}
                  </span>
                  <div>
                    <h3 className="rpg-modal-title" style={{ fontSize: '0.88rem' }}>{mob.name}</h3>
                    <div className="rpg-modal-sub">
                      ❤️ HP {mob.hp} • ⚔️ DMG {mob.dmg} • ⏱️ {mob.timer} lượt {mob.armor ? `• 🛡️ Giáp ${mob.armor}` : ''}
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: '0.78rem', color: '#fde68a', fontFamily: 'var(--font-pixel-title)' }}>
                  {mob.attackStyle === 'ranged' ? 'TẦM XA' : 'CẬN CHIẾN'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'stretch', marginBottom: '0.7rem' }}>
                <div style={{
                  width: '6.2rem', flexShrink: 0, background: '#23150d',
                  border: '0.16rem solid #6e4120', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.35rem'
                }}>
                  {mob.json ? (
                    <PixelFxSprite
                      imgSrc={mob.img}
                      jsonSrc={mob.json}
                      width="4.9rem"
                      height="4.9rem"
                      fps={20}
                      loop={true}
                    />
                  ) : (
                    <img src={mob.img} alt={mob.name} style={{ width: '4.6rem', height: '4.6rem', objectFit: 'contain' }} />
                  )}
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.42rem', justifyContent: 'center' }}>
                  <div style={{ background: '#fff4d9', border: '0.14rem solid #8b552b', padding: '0.42rem 0.55rem', fontSize: '0.96rem', lineHeight: 1.32, color: '#2b180b' }}>
                    <strong style={{ color: '#b45309' }}>⚡ Chiêu thức:</strong> {mob.skill}
                  </div>
                  <div style={{ background: '#eaf7e6', border: '0.14rem solid #2e8b44', padding: '0.42rem 0.55rem', fontSize: '0.96rem', lineHeight: 1.32, color: '#14532d' }}>
                    <strong>🛡️ Khắc chế:</strong> {mob.counter}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="px-btn" style={{ padding: '0.48rem 1rem', fontSize: '0.78rem' }} onClick={dismissNewMonster}>
                  ✓ HIỂU RỒI [ENTER]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* KHUNG THÔNG BÁO THÔNG TIN NHANH CHỨC VỤ [?] */}
      {rolePopup && (
        <div className="modal-backdrop" onClick={() => setRolePopup(false)}>
          <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(29rem, 92vw)', padding: '0.85rem 1.05rem 1rem' }} onClick={e => e.stopPropagation()}>
            <div className="rpg-modal-banner" style={{ marginBottom: '0.65rem' }}>
              <div className="rpg-modal-banner-left">
                <img
                  src={heroSpritePath(roleDef.id, 'south-east')}
                  alt={roleDef.nameVi}
                  style={{ width: '2.4rem', height: '2.4rem', imageRendering: 'pixelated' }}
                />
                <div>
                  <h3 className="rpg-modal-title" style={{ fontSize: '0.86rem' }}>{roleDef.nameVi} ({roleDef.id})</h3>
                  <div className="rpg-modal-sub">
                    Lối đánh: {roleDef.attackStyle === 'ranged' ? 'Tầm xa (bỏ qua Khiêu Khích)' : 'Cận chiến'}
                  </div>
                </div>
              </div>
              <button className="px-btn px-btn--red px-btn--sm" onClick={() => setRolePopup(false)}>✕</button>
            </div>

            <div style={{ background: '#fff4d9', border: '0.14rem solid #8b552b', padding: '0.55rem 0.68rem', fontSize: '0.98rem', lineHeight: 1.4, color: '#2b180b', marginBottom: '0.65rem' }}>
              <strong style={{ color: '#92400e' }}>★ Kỹ năng độc quyền:</strong> {roleDef.skillShort}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="px-btn px-btn--sm" onClick={() => setRolePopup(false)}>ĐÓNG [ESC]</button>
            </div>
          </div>
        </div>
      )}

      {/* SÁCH BÁCH KHOA TOÀN TẬP (Mở từ cuốn sách góc màn hình — tạm dừng đồng hồ khi đang đọc!) */}
      {codexOpen && (
        <BookCodexModal
          snapshot={snapshot}
          initialTab="roles"
          initialMonsterCode={(monsters[targetIdx]?.alive ? monsters[targetIdx] : monsters.find(m => m.alive))?.code || null}
          inBattle={true}
          onClose={() => setCodexOpen(false)}
        />
      )}

      {/* POPUP NHỎ GỌN HIỆN ĐẦY ĐỦ CHI TIẾT HIỆU ỨNG KHI BẤM VÀO ICON DƯỚI CHÂN HERO / QUÁI */}
      {effectPopup && (() => {
        const ef = effectPopup.effectObj;
        const typeLabel = ef.type === 'Buff' ? 'BUFF CÓ LỢI' : (ef.type === 'Debuff' ? 'DEBUFF BẤT LỢI' : 'KỸ NĂNG QUÁI');
        const badgeClass = ef.type === 'Buff' ? 'tier-C' : (ef.type === 'Debuff' ? 'tier-SPlus' : 'tier-S');
        let liveDetail = null;
        if (effectPopup.ownerName === 'Anh Hùng') {
          if (ef.key === 'shield') liveDetail = `Đang có: ${holyShield} tầng Khiên`;
          else if (ef.key === 'divine_guard') liveDetail = `Bù Nhìn Rơm còn: ${scarecrowHp}/2 HP`;
          else if (ef.key === 'immunity') liveDetail = `Còn lại: ${immuneTurns} lượt miễn nhiễm`;
          else if (ef.key === 'thorns_buff') liveDetail = `Còn lại: ${thornTurns} lượt phản gai`;
          else if (ef.key === 'atk_boost') liveDetail = `Sát thương đòn kế: x${Math.max(dmgMult, snapshot.role === 'Assassin' && firstHitWave ? 2 : 1)}`;
          else if (ef.key === 'crit_up') liveDetail = `Cà Rốt mang theo: +${loadoutCrops.filter(k => k === 'carrot').length * 15}% Chí Mạng`;
          else if (ef.key === 'time_freeze') liveDetail = 'Đồng hồ đang đóng băng suốt lượt này';
        }
        return (
          <div className="modal-backdrop" onClick={() => setEffectPopup(null)}>
            <div className="effect-mini-popup" onClick={e => e.stopPropagation()}>
              <div className="effect-mini-header">
                <div className="effect-mini-icon-box">
                  <img src={ef.icon} alt={ef.name} style={{ width: '2.2rem', height: '2.2rem' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                    <span className={`tier-badge ${badgeClass}`} style={{ fontSize: '0.52rem' }}>{typeLabel}</span>
                    <span style={{ fontSize: '0.84rem', color: '#f3d299' }}>• {effectPopup.ownerName}</span>
                  </div>
                  <h3 className="scroll-title" style={{ margin: 0, fontSize: '0.78rem' }}>{ef.name}</h3>
                </div>
                <button
                  type="button"
                  className="px-btn px-btn--red px-btn--sm"
                  style={{ padding: '0.18rem 0.45rem', alignSelf: 'flex-start' }}
                  onClick={() => setEffectPopup(null)}
                  aria-label="Đóng"
                >
                  ✕
                </button>
              </div>

              <div className="effect-mini-body">
                <div className="scroll-text" style={{ textAlign: 'left', fontSize: '0.98rem', lineHeight: 1.42 }}>
                  {ef.desc}
                </div>
                {liveDetail && (
                  <div className="effect-mini-live">
                    ⚡ {liveDetail}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="px-btn px-btn--sm" onClick={() => setEffectPopup(null)}>ĐÃ HIỂU</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* KHUNG THÔNG BÁO CẢNH BÁO RÚT LUI GIỮA TRẬN -> MẤT TẤT CẢ 3 NÔNG SẢN! */}
      {retreatConfirm && (
        <div className="modal-backdrop" onClick={() => setRetreatConfirm(false)}>
          <div className="pixel-panel rpg-modal-shell is-danger" style={{ width: 'min(29rem, 92vw)', padding: '0.85rem 1.05rem 1rem' }} onClick={e => e.stopPropagation()}>
            <div className="rpg-modal-banner is-danger" style={{ marginBottom: '0.65rem' }}>
              <div className="rpg-modal-banner-left">
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/heart-lost.png"
                  jsonSrc="/assets/Effect/Combat/Victory/heart-lost.json"
                  width="2.4rem"
                  height="2.2rem"
                  fps={20}
                  loop={true}
                />
                <div>
                  <h3 className="rpg-modal-title" style={{ fontSize: '0.86rem' }}>CẢNH BÁO RÚT LUI!</h3>
                  <div className="rpg-modal-sub">Xác nhận thoát khỏi Hang động</div>
                </div>
              </div>
              <button className="px-btn px-btn--red px-btn--sm" onClick={() => setRetreatConfirm(false)}>✕</button>
            </div>

            <div style={{ background: '#fee2e2', border: '0.14rem solid #c93b3b', padding: '0.55rem 0.68rem', fontSize: '0.98rem', lineHeight: 1.4, color: '#7f1d1d', marginBottom: '0.7rem' }}>
              Nếu thoát ra giữa trận đấu, bạn sẽ <strong>MẤT TẤT CẢ 3 QUẢ NÔNG SẢN</strong> mang theo vào hang!
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button className="px-btn px-btn--red px-btn--sm" onClick={confirmRetreatAndLoseAll}>RÚT LUI (MẤT 3 QUẢ)</button>
              <button className="px-btn px-btn--sm" onClick={() => setRetreatConfirm(false)}>ĐÁNH TIẾP</button>
            </div>
          </div>
        </div>
      )}

      {/* LỚP PHỦ HIỆU ỨNG CINEMATIC TOÀN MÀN HÌNH (VÀO TRẬN / CHUYỂN ĐỢT / CHIẾN THẮNG / THẤT BẠI — PIXELFX + ITCH.IO!) */}
      {cinematic && (
        <div key={cinematic.key} className={`battle-cinematic-overlay is-${cinematic.kind}`}>
          {cinematic.kind === 'intro' && (
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Transitions/iris.png"
              jsonSrc="/assets/Effect/Combat/Transitions/iris.json"
              width="100%"
              height="100%"
              fps={34}
              loop={false}
              className="battle-cinematic-bg"
            />
          )}
          {cinematic.kind === 'wave' && (
            <PixelFxSprite
              imgSrc={cinematic.hasBoss ? '/assets/Effect/Combat/Transitions/star-iris.png' : '/assets/Effect/Combat/Transitions/slash-wipe.png'}
              jsonSrc={cinematic.hasBoss ? '/assets/Effect/Combat/Transitions/star-iris.json' : '/assets/Effect/Combat/Transitions/slash-wipe.json'}
              width="100%"
              height="100%"
              fps={36}
              loop={false}
              className="battle-cinematic-bg"
            />
          )}
          {cinematic.kind === 'victory' && (
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Victory/confetti.png"
              jsonSrc="/assets/Effect/Combat/Victory/confetti.json"
              width="100%"
              height="100%"
              fps={30}
              loop={true}
              className="battle-cinematic-bg"
            />
          )}
          {cinematic.kind === 'defeat' && (
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Defeat/shatter-wipe.png"
              jsonSrc="/assets/Effect/Combat/Defeat/shatter-wipe.json"
              width="100%"
              height="100%"
              fps={34}
              loop={false}
              className="battle-cinematic-bg"
            />
          )}

          <div className={`battle-cinematic-center is-${cinematic.kind}`}>
            {cinematic.kind === 'victory' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', marginBottom: '0.25rem' }}>
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="5rem"
                  height="5rem"
                  fps={12}
                  loop={true}
                />
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/quest-complete.png"
                  jsonSrc="/assets/Effect/Combat/Victory/quest-complete.json"
                  width="18rem"
                  height="8.1rem"
                  fps={28}
                  loop={false}
                />
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="5rem"
                  height="5rem"
                  fps={12}
                  loop={true}
                />
              </div>
            )}

            {cinematic.kind === 'defeat' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="4.5rem"
                  height="4.5rem"
                  fps={14}
                  loop={true}
                />
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Defeat/soul-rise.png"
                  jsonSrc="/assets/Effect/Combat/Defeat/soul-rise.json"
                  width="7.2rem"
                  height="10.2rem"
                  fps={30}
                  loop={false}
                />
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="4.5rem"
                  height="4.5rem"
                  fps={14}
                  loop={true}
                />
              </div>
            )}

            <div className={`battle-cinematic-banner is-${cinematic.kind}`}>
              {(cinematic.kind === 'intro' || cinematic.kind === 'wave') && (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="3.2rem"
                  height="3.2rem"
                  fps={14}
                  loop={true}
                />
              )}
              <div>
                <div className="battle-cinematic-title">{cinematic.title}</div>
                {cinematic.subtitle && <div className="battle-cinematic-sub">{cinematic.subtitle}</div>}
              </div>
              {(cinematic.kind === 'intro' || cinematic.kind === 'wave') && (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
                  jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
                  width="3.2rem"
                  height="3.2rem"
                  fps={14}
                  loop={true}
                />
              )}
            </div>

            {cinematic.kind === 'victory' && (
              <PixelFxSprite
                imgSrc="/assets/Effect/Combat/Victory/chest-open.png"
                jsonSrc="/assets/Effect/Combat/Victory/chest-open.json"
                width="10.5rem"
                height="6.8rem"
                fps={32}
                loop={false}
                style={{ marginTop: '0.2rem' }}
              />
            )}
          </div>
        </div>
      )}

      {/* MÀN HÌNH THẮNG / THUA 2 CỘT PIXEL RPG + TRANG TRÍ ĐỘNG BẰNG PIXELFX */}
      {outcome && (
        <div className="modal-backdrop">
          <div className={`pixel-panel outcome-pixel-shell ${outcome.victory ? 'is-victory' : 'is-defeat'}`}>
            {/* PHÁO GIẤY PIXELFX RƠI PHỦ NỀN KHI CHIẾN THẮNG */}
            {outcome.victory && (
              <PixelFxSprite
                imgSrc="/assets/Effect/Combat/Victory/confetti.png"
                jsonSrc="/assets/Effect/Combat/Victory/confetti.json"
                width="100%"
                height="100%"
                fps={24}
                loop={true}
                className="outcome-confetti-bg"
              />
            )}

            {/* DẢI BANNER TIÊU ĐỀ PIXEL RPG + 2 NGÔI SAO / TRÁI TIM PIXELFX HAI BÊN */}
            <div className={`outcome-banner ${outcome.victory ? 'is-victory' : 'is-defeat'}`}>
              {outcome.victory ? (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/power-star.png"
                  jsonSrc="/assets/Effect/Combat/Victory/power-star.json"
                  width="3.2rem"
                  height="3.1rem"
                  fps={24}
                  loop={true}
                />
              ) : (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/heart-lost.png"
                  jsonSrc="/assets/Effect/Combat/Victory/heart-lost.json"
                  width="3.1rem"
                  height="2.9rem"
                  fps={20}
                  loop={true}
                />
              )}

              <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
                <div className="outcome-stage-tag">
                  {outcome.victory ? `★ STAGE ${stage.id} CLEARED • ${stage.tier.toUpperCase()} ★` : `✕ STAGE ${stage.id} • ${stage.tier.toUpperCase()} ✕`}
                </div>
                <h2 className={`outcome-main-title ${outcome.victory ? 'is-victory' : 'is-defeat'}`}>
                  {outcome.victory ? `CHIẾN THẮNG MÀN ${stage.id}!` : `THẤT BẠI TẠI MÀN ${stage.id}`}
                </h2>
              </div>

              {outcome.victory ? (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/power-star.png"
                  jsonSrc="/assets/Effect/Combat/Victory/power-star.json"
                  width="3.2rem"
                  height="3.1rem"
                  fps={24}
                  loop={true}
                />
              ) : (
                <PixelFxSprite
                  imgSrc="/assets/Effect/Combat/Victory/heart-lost.png"
                  jsonSrc="/assets/Effect/Combat/Victory/heart-lost.json"
                  width="3.1rem"
                  height="2.9rem"
                  fps={20}
                  loop={true}
                />
              )}
            </div>

            {/* THÂN 2 CỘT: TRÁI (PHẦN THƯỞNG + RƯƠNG PIXELFX + QUẢ) | PHẢI (SỔ TỪ VỰNG TRẬN ĐẤU) */}
            <div className="outcome-body-grid">
              {/* CỘT TRÁI */}
              <div className="outcome-card">
                {outcome.victory ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {/* KHUNG ANH HÙNG + RƯƠNG KHO BÁU PIXELFX MỞ TUNG */}
                    <div className="outcome-hero-stage">
                      <img
                        src={heroSpritePath(snapshot.role, 'south-east')}
                        alt={roleDef.nameVi}
                        style={{ width: '3.9rem', height: '3.9rem', imageRendering: 'pixelated' }}
                      />
                      <PixelFxSprite
                        imgSrc="/assets/Effect/Combat/Victory/chest-open.png"
                        jsonSrc="/assets/Effect/Combat/Victory/chest-open.json"
                        width="7.2rem"
                        height="4.6rem"
                        fps={26}
                        loop={true}
                      />
                    </div>

                    {/* 2 Ô THƯỞNG VÀNG & EXP KÈM PIXELFX COIN-SPIN + XP-ORB */}
                    <div className="outcome-reward-grid">
                      <div className="outcome-reward-pill is-gold">
                        <PixelFxSprite
                          imgSrc="/assets/Effect/Combat/Coin/coin-spin.png"
                          jsonSrc="/assets/Effect/Combat/Coin/coin-spin.json"
                          width="2.1rem"
                          height="2.1rem"
                          fps={24}
                          loop={true}
                        />
                        <div>
                          <div className="outcome-reward-label">VÀNG THƯỞNG</div>
                          <div className="outcome-reward-val">+{outcome.gold}G</div>
                        </div>
                      </div>
                      <div className="outcome-reward-pill is-exp">
                        <PixelFxSprite
                          imgSrc="/assets/Effect/Combat/Victory/xp-orb.png"
                          jsonSrc="/assets/Effect/Combat/Victory/xp-orb.json"
                          width="2.3rem"
                          height="1.8rem"
                          fps={24}
                          loop={true}
                        />
                        <div>
                          <div className="outcome-reward-label">KINH NGHIỆM</div>
                          <div className="outcome-reward-val">+{outcome.exp} EXP</div>
                        </div>
                      </div>
                    </div>

                    {(outcome.killGold > 0 || outcome.killExp > 0) && (
                      <div style={{ fontSize: '0.8rem', color: '#6b4423', textAlign: 'center', fontWeight: 700, background: '#fff7d6', border: '0.1rem solid #c98a12', padding: '0.2rem 0.45rem' }}>
                        💰 Rơi từ hạ quái: +{outcome.killGold || 0}G • +{outcome.killExp || 0} EXP
                      </div>
                    )}

                    {stage.id < STAGES.length && (snapshot.unlockedStage || 1) <= stage.id && (
                      <div className="outcome-unlock-banner">
                        🔓 ĐÃ MỞ KHÓA <strong>MÀN {stage.id + 1}</strong>!
                      </div>
                    )}

                    {/* HIỂN THỊ NÔNG SẢN GIỮ LẠI / BỊ MẤT BẰNG ICON PIXEL */}
                    {outcome.keptCrops?.length > 0 && (
                      <div className="outcome-crops-box is-kept">
                        <div className="outcome-crops-title">✓ QUẢ CÒN NGUYÊN (GIỮ LẠI):</div>
                        <div className="outcome-crops-row">
                          {outcome.keptCrops.map((k, idx) => {
                            const c = CROPS.find(x => x.key === k);
                            return (
                              <span key={`kept_${idx}`} className="outcome-crop-chip">
                                {c?.icon && <img src={c.icon} alt={c.nameVi} style={{ width: '1.25rem', height: '1.25rem' }} />}
                                <span>{c?.nameVi || k}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {outcome.destroyedCrops?.length > 0 && (
                      <div className="outcome-crops-box is-lost">
                        <div className="outcome-crops-title">✕ QUẢ BỊ CẮN MẤT (TRỪ KHO):</div>
                        <div className="outcome-crops-row">
                          {outcome.destroyedCrops.map((k, idx) => {
                            const c = CROPS.find(x => x.key === k);
                            return (
                              <span key={`lost_${idx}`} className="outcome-crop-chip is-lost">
                                {c?.icon && <img src={c.icon} alt={c.nameVi} style={{ width: '1.25rem', height: '1.25rem', filter: 'grayscale(0.7)' }} />}
                                <span>{c?.nameVi || k}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    <div className="outcome-hero-stage is-defeat">
                      <img
                        src={heroSpritePath(snapshot.role, 'south-east')}
                        alt={roleDef.nameVi}
                        style={{ width: '3.8rem', height: '3.8rem', imageRendering: 'pixelated', filter: 'grayscale(0.45)' }}
                      />
                      <PixelFxSprite
                        imgSrc="/assets/Effect/Combat/Fire/campfire.png"
                        jsonSrc="/assets/Effect/Combat/Fire/campfire.json"
                        width="4.4rem"
                        height="4.4rem"
                        fps={20}
                        loop={true}
                      />
                    </div>
                    <div className="outcome-crops-box is-lost">
                      <div className="outcome-crops-title">💀 QUÁI KẾT LIỄU: {outcome.killerName}</div>
                      <div style={{ fontSize: '0.95rem', color: '#7f1d1d', marginTop: '0.2rem' }}>
                        Cả 3 quả máu mang theo đã bị tiêu hao khỏi kho Nông Trại!
                      </div>
                    </div>
                    <div style={{ fontSize: '0.94rem', color: '#5c3818', background: '#faeccb', border: '0.12rem dashed #a16f3b', padding: '0.45rem 0.55rem' }}>
                      <strong>Mẹo:</strong> Về Nông Trại trồng thêm Dưa Hấu / Bí Ngô, bắt sâu ôn lại các từ vừa sai & mua vật phẩm khắc chế!
                    </div>
                  </div>
                )}

                <button className="px-btn" style={{ width: '100%', padding: '0.62rem', fontSize: '0.86rem' }} onClick={() => onRetreat(outcome.victory ? 'victory' : 'defeat')}>
                  🏡 VỀ NÔNG TRẠI
                </button>
              </div>

              {/* CỘT PHẢI: TỔNG KẾT TỪ VỰNG TRẬN ĐẤU */}
              <div className="outcome-card outcome-vocab-card">
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <div className="outcome-vocab-header">
                    <span>📖 TỔNG KẾT TỪ VỰNG</span>
                    <span className="tier-badge tier-C" style={{ fontSize: '0.54rem' }}>
                      {practiced.filter(p => p.isCorrect).length}/{practiced.length} ĐÚNG
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', flex: 1 }}>
                    {summaryItems.length === 0 ? (
                      <div className="outcome-vocab-empty">
                        <img src="/assets/TemplateObject/Icons/scroll_ancient_hint.png" alt="" style={{ width: '2.4rem', height: '2.4rem', opacity: 0.85 }} />
                        <span>Chưa giải từ nào trong trận này.</span>
                      </div>
                    ) : (
                      summaryItems.map((w, i) => (
                        <div key={i} className={`outcome-vocab-row ${w.isCorrect ? 'is-ok' : 'is-miss'}`}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                            <button
                              type="button"
                              className="px-btn px-btn--blue px-btn--sm"
                              style={{ padding: '0.12rem 0.28rem', fontSize: '0.64rem' }}
                              onClick={() => soundFx.speakEnglish(w.word)}
                              title="Nghe phát âm"
                            >
                              🔊
                            </button>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <strong>{w.word}</strong> <span style={{ color: '#6b4423' }}>({w.meaningVi})</span>
                            </span>
                          </div>
                          <span className={`outcome-vocab-tag ${w.isCorrect ? 'is-ok' : 'is-miss'}`}>
                            {w.isCorrect ? '✓ THUỘC' : '! ÔN LẠI'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {summaryTotalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.45rem' }}>
                    <button className="px-btn px-btn--wood px-btn--sm" disabled={summaryPage <= 1} onClick={() => setSummaryPage(p => p - 1)}>◀ TRƯỚC</button>
                    <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem', color: '#4b2d18' }}>{summaryPage} / {summaryTotalPages}</span>
                    <button className="px-btn px-btn--wood px-btn--sm" disabled={summaryPage >= summaryTotalPages} onClick={() => setSummaryPage(p => p + 1)}>TIẾP ▶</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

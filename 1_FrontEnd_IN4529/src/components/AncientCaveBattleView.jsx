// ============================================================================
// AncientCaveBattleView.jsx — Phó Bản Cửa Hang Cổ Phía Bắc (Action-RPG 2D Pixel)
// Đồ họa đồng bộ 100% Pixel Crawler & hỗ trợ toàn bộ chuyển động + chiêu thức 11 Role!
// - WASD di chuyển (animation 8 hướng 8 frame của Role đang chọn)
// - Click / [J]: Đòn đánh & bị động riêng của từng Role (Cận chiến / Tầm xa / Ngũ Hành / Beam...)
// - [R]: Tuyệt Kỹ Lãnh Địa riêng của từng Role • [Q]: Đổi nhanh giữa các Role đã mở khóa
// - [Space / Chuột phải]: Lăn né • [1][2][3]: Cổ Vật Linh Hồn • [G]: Tụ Linh Hồn Từ Vựng
// ============================================================================
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createBattlefieldScene } from '../game/ancientCave/battlefieldScene';
import { createPixelFXManager } from '../game/ancientCave/pixelfxManager';
import { BattlefieldConfig } from '../game/ancientCave/battlefieldConfig';
import { getRoleCombatKit } from '../game/ancientCave/roleCombatKit';
import { ROLES, PET_MAP, COMBAT_ITEMS, heroSpritePath } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';
import { coopClient } from '../services/coopClient';
import vocab100 from '../data/vocab_100.json';
import MobaHudOverlay from './MobaHudOverlay';
import { detectMobileDevice } from './MobileLandscapeGate';

const ENCHANTMENT_DEFS = {
  swirling: {
    id: 'swirling',
    icon: '🌀',
    name: 'Chém Xoáy',
    tag: 'AOE',
    maxLevel: 3,
    desc: (lv) => `Đòn thứ 3 tạo sóng xoáy diện rộng (+${lv * 2} sát thương AOE).`,
  },
  dynamo: {
    id: 'dynamo',
    icon: '⚡',
    name: 'Động Năng',
    tag: 'Lăn né',
    maxLevel: 3,
    desc: (lv) => `Sau khi lăn né, đòn kế tăng ${Math.round((1.35 + lv * 0.3) * 100)}% sát thương & kéo dài cửa sổ buff.`,
  },
  ricochet: {
    id: 'ricochet',
    icon: '🏹',
    name: 'Bật Nảy',
    tag: 'Tầm xa',
    maxLevel: 3,
    desc: (lv) => `Tên / đạn nảy thêm ${lv} mục tiêu; cận chiến có ${30 + (lv - 1) * 20}% phóng tia phụ.`,
  },
  leeching: {
    id: 'leeching',
    icon: '❤️',
    name: 'Hút Sinh Lực',
    tag: 'Hồi máu',
    maxLevel: 3,
    desc: (lv) => `Hạ quái có ${35 + (lv - 1) * 25}% hồi +${lv >= 2 ? 2 : 1} HP (Lv.3 thêm +2 Max HP).`,
  },
  soul_siphon: {
    id: 'soul_siphon',
    icon: '✨',
    name: 'Hấp Thụ Linh Hồn',
    tag: 'Cổ Vật',
    maxLevel: 3,
    desc: (lv) => `Tăng +${lv * 40}% Linh Hồn nhận được mỗi đòn đánh & hạ quái.`,
  },
};

function buildVocabChargeQuiz() {
  const pool = Array.isArray(vocab100) && vocab100.length >= 4 ? vocab100 : [];
  if (pool.length < 4) return null;
  const target = pool[Math.floor(Math.random() * pool.length)];
  const distractors = [];
  const used = new Set([target.id]);
  let guard = 0;
  while (distractors.length < 3 && guard < 100) {
    guard++;
    const cand = pool[Math.floor(Math.random() * pool.length)];
    if (!used.has(cand.id)) {
      used.add(cand.id);
      distractors.push(cand);
    }
  }
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options, wrongIds: [] };
}

function playMappedSound(name) {
  try {
    if (name === 'hit' || name === 'arrow') soundFx.hit();
    else if (name === 'dodge' || name === 'step') soundFx.keyClick();
    else if (name === 'frost' || name === 'artifact' || name === 'shieldBlock') soundFx.uiConfirm();
    else if (name === 'harvest' || name === 'plant') soundFx.coinBuy();
    else if (name === 'error') soundFx.hurt();
    else if (name === 'roar') soundFx.bossWarning?.() || soundFx.hurt();
    else soundFx.keyClick();
  } catch {}
}

export default function AncientCaveBattleView({
  snapshot,
  multiplayerConfig = null,
  prepLoadout = null,
  pvpRoom = null,
  trainingMode = false,
  onConsumeSupportItem = null,
  onReturnToPvpLobby = null,
  onExit,
}) {
  const isArenaPvp = !trainingMode && Boolean(pvpRoom?.roomId);
  const mpMode = trainingMode
    ? 'training'
    : (isArenaPvp
      ? 'pvp'
      : (multiplayerConfig?.mode === 'pvp' ? 'pvp' : (multiplayerConfig?.mode === 'coop' ? 'coop' : 'solo')));
  const [trFlags, setTrFlags] = useState({ infiniteSouls: true, noCooldown: false, godMode: true });
  const [slowMoOn, setSlowMoOn] = useState(false);
  const mpRoomId = multiplayerConfig?.roomId || null;
  const mpSlot = Number(multiplayerConfig?.mySlot) || 0;
  const myUidStr = String(snapshot?.userId || '').toLowerCase();
  const myPvpPlayer = isArenaPvp
    ? (pvpRoom.players || []).find((p) => String(p.userId).toLowerCase() === myUidStr)
    : null;

  const unlockedRoles = Array.isArray(snapshot?.unlockedRoles) && snapshot.unlockedRoles.length > 0
    ? snapshot.unlockedRoles.filter((r) => Boolean(ROLES[r]))
    : ['Farmer'];
  const initialRole = ROLES[prepLoadout?.role]
    ? prepLoadout.role
    : (ROLES[snapshot?.role] ? snapshot.role : (unlockedRoles[0] || 'Farmer'));
  const initialPet = prepLoadout !== null
    ? (prepLoadout.petId && PET_MAP[prepLoadout.petId] ? prepLoadout.petId : null)
    : (snapshot?.activePet && PET_MAP[snapshot.activePet] ? snapshot.activePet : null);

  const initKit = getRoleCombatKit(initialRole);
  const pvpInfiniteMana = isArenaPvp && Boolean(pvpRoom?.infiniteMana || Number(pvpRoom?.maxMana) === 0);
  const pvpMaxSouls = isArenaPvp && !pvpInfiniteMana ? Math.max(50, Number(pvpRoom?.maxMana) || 100) : 100;
  const pvpAllowSupportItems = !isArenaPvp || pvpRoom?.allowSupportItems !== false;

  // PvP Không Quái Hang Cổ: theo hệ số máu chủ phòng chọn (x1 / x5 / x10 / x50 / x100)
  const baseHp = isArenaPvp ? (myPvpPlayer?.maxHp || 1300) : (mpMode === 'pvp' ? 1200 : 12);
  const initMaxHp = isArenaPvp
    ? baseHp
    : (mpMode === 'pvp'
      ? Math.max(1000, baseHp + (initKit.maxHpBonus || 0) * 60)
      : Math.max(8, baseHp + (initKit.maxHpBonus || 0)));

  const [supportSlots, setSupportSlots] = useState(() => {
    if (!pvpAllowSupportItems) return [];
    const codes = Array.isArray(prepLoadout?.supportItems) ? prepLoadout.supportItems.slice(0, 3) : [];
    const counts = {};
    for (const bi of (snapshot?.backpackItems || [])) {
      if (bi?.itemCode && bi.quantity > 0) counts[bi.itemCode] = bi.quantity;
    }
    return codes.map((code) => {
      const def = COMBAT_ITEMS.find((x) => x.code === code);
      return def ? { code, nameVi: def.nameVi || def.nameEn || def.name, descVi: def.descVi || def.descEn || '', icon: def.icon, qty: counts[code] || 1 } : null;
    }).filter(Boolean);
  });
  const supportSlotsRef = useRef(supportSlots);
  supportSlotsRef.current = supportSlots;

  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const keysDownRef = useRef({});
  const stateRef = useRef({
    activeRole: initialRole,
    activePet: initialPet,
    myTeam: myPvpPlayer?.team || 'FFA',
    hp: initMaxHp,
    maxHp: initMaxHp,
    souls: pvpInfiniteMana ? pvpMaxSouls : Math.min(pvpMaxSouls, Math.max(50, Math.round(pvpMaxSouls * 0.5))),
    maxSouls: pvpMaxSouls,
    gold: 0,
    exp: 0,
    controllingRanger: initKit.style === 'ranged',
    enchantments: {},
    farmBuffs: {
      pumpkinGuard: (snapshot?.loadoutCrops || []).includes('pumpkin'),
      frostFocus: false,
    },
    seeds: { carrot: 0, tomato: 0, potato: 0, dragonfruit: 0, frostberry: 0 },
  });

  const [hud, setHud] = useState({
    roleId: initialRole,
    hp: initMaxHp,
    maxHp: initMaxHp,
    souls: pvpInfiniteMana ? pvpMaxSouls : Math.min(pvpMaxSouls, Math.max(50, Math.round(pvpMaxSouls * 0.5))),
    maxSouls: pvpMaxSouls,
    wave: 1,
    totalWaves: BattlefieldConfig.WAVES.length,
    remainingMonsters: 0,
    cleared: false,
    shieldHp: 0,
    hasteSec: 0,
    skillQCd: 0,
    skillQMaxCd: initKit.skillQ?.cooldown || 6,
    skillQCost: initKit.skillQ?.cost ?? 12,
    ultCd: 0,
    ultMaxCd: initKit.ultCd || 12,
    ultCost: initKit.ultCost || 55,
    passiveReady: false,
    statuses: {},
    bossHud: null,
    artifacts: BattlefieldConfig.ARTIFACTS.map((a) => ({
      ...a,
      cdLeft: 0,
    })),
  });
  const [earned, setEarned] = useState({ gold: 0, exp: 0 });
  const [bannerMsg, setBannerMsg] = useState(
    mpMode === 'pvp'
      ? `🔥 Đấu trường PvP Hang Cổ Phía Bắc! Dùng kỹ năng ${initKit.meta?.nameVi} để đánh bại đối thủ!`
      : (mpMode === 'coop'
        ? `🤝 Co-op Hang Cổ Phía Bắc — Cùng đồng đội tiêu diệt 4 đợt quái & Boss!`
        : `🕳️ ${initKit.meta?.nameVi} tiến vào Hang Cổ Phía Bắc — ${initKit.meta?.skillShort}`)
  );
  const [enchantModal, setEnchantModal] = useState(null);
  const [chargeQuiz, setChargeQuiz] = useState(null);
  const [defeated, setDefeated] = useState(false);
  const [pvpVictory, setPvpVictory] = useState(false);
  const [hudLayout, setHudLayout] = useState(() => (detectMobileDevice() ? 'mobile' : 'pc'));
  const [controlMode, setControlMode] = useState('wasd'); // 'wasd' (WASD đi + 1/2/3/4 chiêu) | 'moba' (LMHT right-click + QWER)

  const handleToggleControlMode = useCallback(() => {
    setControlMode((prev) => {
      const next = prev === 'wasd' ? 'moba' : 'wasd';
      sceneRef.current?.setControlMode?.(next);
      setBannerMsg(
        next === 'wasd'
          ? '⌨️ Chế độ WASD: WASD di chuyển • 1/2/3/4 chiêu thức • 5/6/7 vật phẩm • Click trái đánh • Chuột phải/Space lăn né'
          : '🖱️ Chế độ LMHT: Chuột phải di chuyển • Q/W/E/R chiêu thức • Click trái đánh • [Y] Khóa Cam'
      );
      return next;
    });
  }, []);

  const handleToggleHudLayout = useCallback(() => {
    setHudLayout((prev) => (prev === 'pc' ? 'mobile' : 'pc'));
  }, []);

  const handleToggleCamLock = useCallback(() => {
    const nextLocked = !(hud.camLocked ?? true);
    sceneRef.current?.setCamLocked?.(nextLocked);
  }, [hud.camLocked]);

  const lockedRef = useRef(false);
  lockedRef.current = Boolean(enchantModal || chargeQuiz || defeated || pvpVictory);

  const syncEarnedFromState = useCallback(() => {
    setEarned({
      gold: Math.max(0, Math.round(stateRef.current.gold || 0)),
      exp: Math.max(0, Math.round(stateRef.current.exp || 0)),
    });
  }, []);

  const finishAndLeave = useCallback(() => {
    if (mpRoomId) {
      coopClient.leaveAncientCaveMatch(mpRoomId, defeated).catch(() => {});
    }
    const kit = getRoleCombatKit(stateRef.current.activeRole);
    const pvpBonusGold = pvpVictory ? 150 : 0;
    const pvpBonusExp = pvpVictory ? 60 : 0;
    const finalGold = Math.max(0, Math.round((stateRef.current.gold || 0) * (kit.goldMult || 1)) + pvpBonusGold);
    const finalExp = Math.max(0, Math.round((stateRef.current.exp || 0) * (kit.expMult || 1)) + pvpBonusExp);
    onExit?.({
      gold: finalGold,
      exp: finalExp,
      cleared: Boolean(hud.cleared || pvpVictory),
    });
  }, [onExit, hud.cleared, mpRoomId, defeated, pvpVictory]);

  const cycleUnlockedRole = useCallback(() => {
    if (unlockedRoles.length <= 1) {
      const k = getRoleCombatKit(stateRef.current.activeRole);
      setBannerMsg(`⚔️ Đang dùng ${k.meta?.nameVi} (mở khóa thêm Nhân Vật ở Làng Cổ để đổi nhanh bằng phím [Q]!)`);
      return;
    }
    const curIdx = unlockedRoles.indexOf(stateRef.current.activeRole);
    const nextRole = unlockedRoles[(curIdx + 1) % unlockedRoles.length];
    const nextKit = getRoleCombatKit(nextRole);
    const leechBonus = (stateRef.current.enchantments?.leeching || 0) >= 3 ? 2 : 0;
    const newMaxHp = Math.max(8, 12 + (nextKit.maxHpBonus || 0) + leechBonus);
    const hpRatio = stateRef.current.hp / Math.max(1, stateRef.current.maxHp);

    stateRef.current.activeRole = nextRole;
    stateRef.current.controllingRanger = nextKit.style === 'ranged';
    stateRef.current.maxHp = newMaxHp;
    stateRef.current.hp = Math.max(1, Math.min(newMaxHp, Math.round(hpRatio * newMaxHp)));

    soundFx.uiConfirm();
    setHud((prev) => ({
      ...prev,
      roleId: nextRole,
      hp: stateRef.current.hp,
      maxHp: newMaxHp,
      ultCost: nextKit.ultCost || 55,
      ultMaxCd: nextKit.ultCd || 12,
    }));
    setBannerMsg(
      `🔄 Đổi chức vụ → ${nextKit.meta?.nameVi} (${nextKit.style === 'ranged' ? '🏹 Tầm xa' : '⚔️ Cận chiến'}): ${nextKit.meta?.skillShort}`
    );
  }, [unlockedRoles]);

  const openEnchantDraft = useCallback((sourceLabel) => {
    const owned = stateRef.current.enchantments || {};
    const candidates = Object.values(ENCHANTMENT_DEFS).filter(
      (def) => (owned[def.id] || 0) < def.maxLevel
    );
    if (candidates.length === 0) {
      stateRef.current.gold += 80;
      syncEarnedFromState();
      setBannerMsg('✨ Bạn đã tối đa mọi Phù Phép! Nhận bù +80 Vàng!');
      return;
    }
    const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 3);
    const choices = shuffled.map((def) => {
      const currentLevel = owned[def.id] || 0;
      const nextLevel = currentLevel + 1;
      return {
        ...def,
        currentLevel,
        nextLevel,
        desc: def.desc(nextLevel),
      };
    });
    keysDownRef.current = {};
    setEnchantModal({ sourceLabel, choices });
  }, [syncEarnedFromState]);

  const handlePickEnchant = (id) => {
    const def = ENCHANTMENT_DEFS[id];
    if (!def) return;
    const prevLv = stateRef.current.enchantments[id] || 0;
    const nextLv = Math.min(def.maxLevel, prevLv + 1);
    stateRef.current.enchantments[id] = nextLv;
    if (id === 'leeching' && nextLv >= 3) {
      stateRef.current.maxHp += 2;
      stateRef.current.hp = Math.min(stateRef.current.maxHp, stateRef.current.hp + 2);
    }
    soundFx.uiConfirm();
    setBannerMsg(`🔮 Đã khắc Phù Phép ${def.icon} ${def.name} Lv.${nextLv}!`);
    setEnchantModal(null);
  };

  const handleChooseQuizOption = (opt) => {
    if (!chargeQuiz) return;
    if (opt.id === chargeQuiz.target.id) {
      soundFx.coinBuy();
      stateRef.current.souls = Math.min(
        stateRef.current.maxSouls,
        (stateRef.current.souls || 0) + 50
      );
      const quizHeal = mpMode === 'pvp' ? 100 : 4;
      stateRef.current.hp = Math.min(
        stateRef.current.maxHp,
        (stateRef.current.hp || 0) + quizHeal
      );
      stateRef.current.exp += 12;
      syncEarnedFromState();
      setHud((h) => ({
        ...h,
        hp: stateRef.current.hp,
        souls: stateRef.current.souls,
      }));
      setBannerMsg(`⚡ Chính xác "${opt.word}"! Hồi +50 Linh Hồn & +${quizHeal} HP!`);
      setChargeQuiz(null);
    } else {
      soundFx.hurt();
      setChargeQuiz((q) => (q ? { ...q, wrongIds: [...q.wrongIds, opt.id] } : q));
    }
  };

  const handleRestartRun = () => {
    stateRef.current.hp = stateRef.current.maxHp;
    stateRef.current.souls = 50;
    setDefeated(false);
    setBannerMsg('🔄 Tái chiến Hang Cổ Phía Bắc! Giữ nguyên Phù Phép & Vàng đã nhặt.');
    sceneRef.current?.enter();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const stageEl = stageRef.current;
    if (!canvas || !stageEl) return undefined;

    const pixelFX = createPixelFXManager();
    const host = {
      getState: () => stateRef.current,
      getKeysDown: () => keysDownRef.current,
      isLocked: () => lockedRef.current,
      playSound: (fn) => playMappedSound(fn),
      showToast: (msg) => setBannerMsg(msg),
      refreshHUD: () => {
        syncEarnedFromState();
        setHud((prev) => ({
          ...prev,
          roleId: stateRef.current.activeRole,
          hp: stateRef.current.hp,
          maxHp: stateRef.current.maxHp,
          souls: stateRef.current.souls,
          maxSouls: stateRef.current.maxSouls,
        }));
      },
      onBattleHudChange: (data) => {
        if (!data) return;
        syncEarnedFromState();
        setHud((prev) => ({
          ...prev,
          roleId: data.roleId ?? stateRef.current.activeRole,
          hp: data.hp ?? stateRef.current.hp,
          maxHp: data.maxHp ?? stateRef.current.maxHp,
          souls: data.souls ?? stateRef.current.souls,
          maxSouls: data.maxSouls ?? stateRef.current.maxSouls,
          wave: data.wave ?? prev.wave,
          totalWaves: data.totalWaves ?? prev.totalWaves,
          remainingMonsters: data.remainingMonsters ?? prev.remainingMonsters,
          cleared: Boolean(data.cleared),
          shieldHp: data.shieldHp ?? 0,
          hasteSec: data.hasteSec ?? 0,
          skillQCd: data.skillQCd ?? prev.skillQCd ?? 0,
          skillQMaxCd: data.skillQMaxCd ?? prev.skillQMaxCd,
          skillQCost: data.skillQCost ?? prev.skillQCost,
          ultCd: data.ultCd ?? prev.ultCd,
          ultMaxCd: data.ultMaxCd ?? prev.ultMaxCd,
          ultCost: data.ultCost ?? prev.ultCost,
          petCd: data.petCd ?? prev.petCd ?? 0,
          passiveReady: Boolean(data.passiveReady),
          statuses: data.statuses ?? prev.statuses ?? {},
          dpsHud: data.dpsHud ?? prev.dpsHud ?? null,
          bossHud: data.bossHud ?? null,
          artifacts: Array.isArray(data.artifacts) ? data.artifacts : prev.artifacts,
        }));
      },
      grantBattleReward: ({ exp = 0, gold = 0 } = {}) => {
        if (exp > 0) stateRef.current.exp += exp;
        if (gold > 0) stateRef.current.gold += gold;
        syncEarnedFromState();
      },
      togglePlayRanger: () => {
        cycleUnlockedRole();
      },
      openBattleCharge: () => {
        const q = buildVocabChargeQuiz();
        if (q) {
          keysDownRef.current = {};
          setChargeQuiz(q);
        }
      },
      onOpenEnchantDraft: (sourceLabel) => {
        openEnchantDraft(sourceLabel);
      },
      onHeroDefeated: () => {
        keysDownRef.current = {};
        soundFx.hurt();
        if (isArenaPvp) {
          // Chờ server gửi PvpMatchEnded hoặc để người chơi theo dõi
        } else if (mpRoomId) {
          coopClient.leaveAncientCaveMatch(mpRoomId, true).catch(() => {});
        }
        setDefeated(true);
      },
      consumeSupportItem: (slotIdx) => {
        const slot = supportSlotsRef.current[slotIdx];
        if (!slot || slot.qty <= 0) return { ok: false, message: 'Ô vật phẩm trống hoặc đã dùng hết!' };
        setSupportSlots((prev) =>
          prev.map((s, i) => (i === slotIdx ? { ...s, qty: Math.max(0, s.qty - 1) } : s))
        );
        onConsumeSupportItem?.(slot.code);
        return { ok: true, item: slot };
      },
      onLocalHeroSync: (stData) => {
        if (isArenaPvp) {
          coopClient.sendPvpState({
            x: stData.x,
            y: stData.y,
            facing: stData.facing,
            moving: stData.moving,
            shieldHp: stData.shieldHp,
          });
        } else if (mpRoomId) {
          coopClient.syncAncientCaveState(mpRoomId, stData);
        }
      },
      onBroadcastAction: (actData) => {
        if (isArenaPvp) {
          if (actData.actionType === 'pvp_hit' && actData.targetUserId) {
            coopClient.reportPvpHit({
              targetUserId: actData.targetUserId,
              damage: actData.damage,
              knockX: (actData.dirX || 0) * 140,
              knockY: (actData.dirY || 0) * 140,
              label: actData.ccTag || '',
            });
          } else {
            coopClient.sendPvpAction({
              actionType: actData.actionType,
              x: actData.x,
              y: actData.y,
              dirX: actData.dirX,
              dirY: actData.dirY,
              fxId: actData.fxId,
              label: actData.label || '',
            });
          }
        } else if (mpRoomId) {
          coopClient.broadcastAncientCaveAction(mpRoomId, actData);
        }
      },
      onEnterSpectator: () => {
        soundFx.hurt();
        setBannerMsg('👁️ Bạn đã bị hạ gục — đang ở chế độ Khán Giả theo dõi trận đấu cho tới khi kết thúc!');
      },
      onRequestExit: () => {
        if (isArenaPvp) coopClient.leavePvpRoom().catch(() => {});
        finishAndLeave();
      },
    };

    const scene = createBattlefieldScene({
      canvas,
      stageEl,
      host,
      pixelFX,
      worldTextures: { modelSprites: {} },
    });
    sceneRef.current = scene;
    const myPvpSlotIdx = isArenaPvp
      ? Math.max(0, (pvpRoom.players || []).findIndex((p) => String(p.userId).toLowerCase() === myUidStr))
      : mpSlot;
    scene.enter({
      mode: mpMode,
      spawnSlot: myPvpSlotIdx,
      spawnX: isArenaPvp ? myPvpPlayer?.x : undefined,
      spawnY: isArenaPvp ? myPvpPlayer?.y : undefined,
      infiniteMana: pvpInfiniteMana,
    });

    // Đồng bộ Realtime Co-op / PvP qua SignalR
    const unsubs = [];
    if (isArenaPvp) {
      // Khởi tạo toàn bộ đối thủ & đồng đội từ danh sách phòng PvP
      (pvpRoom.players || []).forEach((pl) => {
        if (String(pl.userId).toLowerCase() === myUidStr) return;
        scene.updateRemotePlayer?.({
          userId: pl.userId,
          displayName: `${pl.team === 'Red' ? '🔴 ' : (pl.team === 'Blue' ? '🔵 ' : '⚔️ ')}${pl.displayName}`,
          team: pl.team,
          x: pl.x,
          y: pl.y,
          facing: pl.facing,
          moving: false,
          role: pl.role,
          hp: pl.hp,
          maxHp: pl.maxHp,
          shieldHp: pl.shieldHp,
          dodging: false,
        });
      });

      unsubs.push(
        coopClient.on('PvpPlayerMoved', (data) => {
          if (data?.roomId !== pvpRoom.roomId) return;
          const orig = (pvpRoom.players || []).find((p) => String(p.userId).toLowerCase() === String(data.userId).toLowerCase());
          scene.updateRemotePlayer?.({
            userId: data.userId,
            displayName: orig ? `${orig.team === 'Red' ? '🔴 ' : (orig.team === 'Blue' ? '🔵 ' : '⚔️ ')}${orig.displayName}` : 'Người chơi',
            team: orig?.team || 'FFA',
            x: data.x,
            y: data.y,
            facing: data.facing,
            moving: data.moving,
            role: orig?.role || 'Farmer',
            hp: data.hp,
            maxHp: data.maxHp,
            shieldHp: data.shieldHp,
            dodging: false,
          });
        })
      );
      unsubs.push(
        coopClient.on('PvpActionBroadcast', (evt) => {
          if (evt?.roomId === pvpRoom.roomId) {
            scene.playRemoteAction?.({
              actionType: evt.actionType,
              actorDisplayName: evt.actorName,
              x: evt.x,
              y: evt.y,
              dirX: evt.dirX,
              dirY: evt.dirY,
              fxId: evt.fxId,
              label: evt.label,
            }, snapshot?.userId);
          }
        })
      );
      unsubs.push(
        coopClient.on('PvpHitConfirmed', (evt) => {
          if (evt?.roomId !== pvpRoom.roomId) return;
          if (String(evt.targetUserId).toLowerCase() === myUidStr) {
            stateRef.current.hp = evt.targetHp;
            setHud((h) => ({ ...h, hp: evt.targetHp, shieldHp: evt.targetShieldHp }));
            scene.playRemoteAction?.({
              actionType: 'pvp_hit',
              targetUserId: snapshot?.userId,
              actorDisplayName: evt.attackerName,
              damage: evt.damage,
              ccTag: evt.label || '',
              dirX: (evt.knockX || 0) / 140,
              dirY: (evt.knockY || 0) / 140,
            }, snapshot?.userId);
          } else {
            scene.updateRemotePlayer?.({
              userId: evt.targetUserId,
              hp: evt.targetHp,
              maxHp: evt.targetMaxHp,
              shieldHp: evt.targetShieldHp,
            });
          }
          if (evt.killed) {
            setBannerMsg(`💀 ${evt.attackerName} đã hạ gục ${evt.targetName}!`);
          }
        })
      );
      unsubs.push(
        coopClient.on('PvpMatchEnded', (endedRoom) => {
          if (endedRoom?.roomId !== pvpRoom.roomId) return;
          const myTeam = myPvpPlayer?.team || 'FFA';
          const iWon = endedRoom.mode === 'FFA'
            ? String(endedRoom.winnerUserId || '').toLowerCase() === myUidStr
            : endedRoom.winnerTeam === myTeam;
          setBannerMsg(`🏆 Trận PvP kết thúc! Chiến thắng thuộc về: ${endedRoom.winnerName || 'Người thắng'}!`);
          if (iWon) {
            soundFx.coinBuy();
            stateRef.current.gold += 150;
            stateRef.current.exp += 60;
            syncEarnedFromState();
            setPvpVictory(true);
          } else {
            soundFx.hurt();
            setDefeated(true);
          }
        })
      );
      unsubs.push(
        coopClient.on('PvpRoomClosed', (payload) => {
          if (payload?.roomId && payload.roomId !== pvpRoom.roomId) return;
          finishAndLeave();
        })
      );
    } else if (mpRoomId) {
      unsubs.push(
        coopClient.on('AncientCavePlayerState', (data) => {
          if (data?.roomId === mpRoomId) scene.updateRemotePlayer?.(data);
        })
      );
      unsubs.push(
        coopClient.on('AncientCaveActionEvent', (evt) => {
          if (evt?.roomId === mpRoomId) scene.playRemoteAction?.(evt, snapshot?.userId);
        })
      );
      unsubs.push(
        coopClient.on('AncientCavePlayerLeft', (evt) => {
          if (evt?.roomId !== mpRoomId) return;
          scene.removeRemotePlayer?.(evt.userId);
          setBannerMsg(
            evt.defeated
              ? `💥 ${evt.displayName || 'Đối thủ'} đã bị hạ gục!`
              : `🚪 ${evt.displayName || 'Bạn chơi'} đã rời Hang Cổ.`
          );
          if (mpMode === 'pvp' && evt.winnerUserId && String(evt.winnerUserId) === String(snapshot?.userId)) {
            soundFx.coinBuy();
            setPvpVictory(true);
          }
        })
      );
    }

    let rafId = 0;
    let lastTs = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      scene.tick(dt);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const onKeyDown = (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (chargeQuiz) {
          setChargeQuiz(null);
          return;
        }
        finishAndLeave();
        return;
      }
      if (lockedRef.current) return;
      keysDownRef.current[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      scene.handleKeyDown(e.code);
    };

    const onKeyUp = (e) => {
      delete keysDownRef.current[e.code];
    };

    const onBlur = () => {
      keysDownRef.current = {};
    };

    const onResize = () => scene.resize();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      unsubs.forEach((fn) => { try { fn(); } catch {} });
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeKit = getRoleCombatKit(hud.roleId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const soulPct = Math.max(0, Math.min(100, (hud.souls / Math.max(1, hud.maxSouls)) * 100));
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9500,
        background: '#0b0e14',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* THANH CÔNG CỤ PHÒNG TẬP (FLOATING COMPACT OVERLAY CHO GM) */}
      {trainingMode && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.4rem',
            flexWrap: 'wrap',
            padding: '0.28rem 0.65rem',
            background: 'rgba(15, 23, 42, 0.92)',
            borderBottom: '1.5px solid #f59e0b',
            color: '#e2e8f0',
            fontSize: '0.74rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <strong style={{ color: '#fbbf24' }}>🎯 TRAINING</strong>
            <select
              value={hud.roleId}
              onChange={(e) => {
                const nextR = e.target.value;
                const nk = getRoleCombatKit(nextR);
                stateRef.current.activeRole = nextR;
                stateRef.current.controllingRanger = nk.style === 'ranged';
                setHud((h) => ({ ...h, roleId: nextR }));
                setBannerMsg(`🔄 ${nk.meta?.nameVi} • Q/W/E/R sẵn sàng!`);
              }}
              style={{ background: '#1e293b', color: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 6, padding: '2px 6px', fontSize: '0.74rem' }}
            >
              {Object.values(ROLES).map((r) => (
                <option key={r.id} value={r.id}>{r.nameVi}</option>
              ))}
            </select>
            <button type="button" className="px-btn px-btn--gold px-btn--sm" onClick={() => sceneRef.current?.spawnTrainingTarget?.('dummy')}>+🎯</button>
            <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => sceneRef.current?.spawnTrainingTarget?.('skeleton_swordsman')}>+💀</button>
            <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => sceneRef.current?.spawnTrainingTarget?.('stone_dragon_boss')}>+🐉</button>
            <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={() => sceneRef.current?.clearTrainingMonsters?.()}>🧹</button>
            <span style={{ opacity: 0.35 }}>|</span>
            {['Q', 'W', 'E', 'R'].map((slot, i) => (
              <button
                key={slot}
                type="button"
                className="px-btn px-btn--blue px-btn--sm"
                title={`Xem nhanh VFX chiêu ${i + 1}`}
                onClick={() => sceneRef.current?.previewSkillVfx?.(slot)}
              >
                ✨{i + 1}
              </button>
            ))}
            <button
              type="button"
              className={`px-btn px-btn--sm ${slowMoOn ? 'px-btn--gold' : 'px-btn--wood'}`}
              title="Tua chậm 0.25x để soi từng pha hiệu ứng"
              onClick={() => {
                const next = !slowMoOn;
                setSlowMoOn(next);
                sceneRef.current?.setSlowMo?.(next ? 0.25 : 1.0);
              }}
            >
              🐢 {slowMoOn ? '0.25x' : '1x'}
            </button>
            <select
              value={hud.vfxQuality || 'high'}
              onChange={(e) => sceneRef.current?.setVfxQuality?.(e.target.value)}
              title="Chất lượng hiệu ứng VFX"
              style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #38bdf8', borderRadius: 6, padding: '2px 5px', fontSize: '0.72rem' }}
            >
              <option value="high">VFX: Cao</option>
              <option value="medium">VFX: Vừa</option>
              <option value="low">VFX: Thấp</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            {[
              { k: 'infiniteSouls', label: '⚡∞' },
              { k: 'noCooldown', label: '⏱️0s' },
              { k: 'godMode', label: '🛡️∞' },
            ].map((t) => (
              <button
                key={t.k}
                type="button"
                className={`px-btn px-btn--sm ${trFlags[t.k] ? 'px-btn--gold' : 'px-btn--wood'}`}
                onClick={() => {
                  const next = { ...trFlags, [t.k]: !trFlags[t.k] };
                  setTrFlags(next);
                  sceneRef.current?.setTrainingFlags?.(next);
                }}
              >
                {t.label}
              </button>
            ))}
            <span style={{ background: '#1e293b', border: '1px solid #38bdf8', borderRadius: 6, padding: '2px 7px', color: '#38bdf8', fontWeight: 700 }}>
              DPS: {hud.dpsHud?.dps ?? 0}/s • {hud.dpsHud?.totalDmg ?? 0}
            </span>
            <button type="button" className="px-btn px-btn--blue px-btn--sm" onClick={() => sceneRef.current?.resetDps?.()}>↺</button>
          </div>
        </div>
      )}

      {/* 2D PIXEL BATTLEFIELD FULLSCREEN CANVAS (CAMERA RỘNG KIỂU LMHT) */}
      <div
        ref={stageRef}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          background: '#0b0e14',
          cursor: 'crosshair',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            imageRendering: 'pixelated',
          }}
        />

        {/* BOSS HP BAR OVERLAY */}
        {hud.bossHud && (
          <div
            style={{
              position: 'absolute',
              top: trainingMode ? 96 : 62,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(26rem, 84vw)',
              background: 'rgba(20, 12, 16, 0.88)',
              border: '2px solid #dc2626',
              borderRadius: 8,
              padding: '0.32rem 0.65rem',
              pointerEvents: 'none',
              zIndex: 25,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 700, color: '#fca5a5', marginBottom: 4 }}>
              <span>🐉 {hud.bossHud.name} (Pha {hud.bossHud.phase})</span>
              <span>{hud.bossHud.hp}/{hud.bossHud.maxHp}</span>
            </div>
            <div style={{ height: 9, background: '#2b0d0d', borderRadius: 4, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #b91c1c, #f97316)',
                  transition: 'width 0.15s',
                }}
              />
            </div>
          </div>
        )}

        {/* CINEMATIC ULTI OVERLAY (11 ROLE — PvE/Training: Splash kịch tính | PvP: Banner gọn không slow-mo) */}
        {hud.ultiCinematic && (() => {
          const uc = hud.ultiCinematic;
          const fadeOut = uc.progress > 0.78 ? Math.max(0, (1 - uc.progress) / 0.22) : 1;
          const slideIn = Math.min(1, uc.progress / 0.18);
          if (uc.isPvp) {
            return (
              <div
                style={{
                  position: 'absolute',
                  top: trainingMode ? 104 : 68,
                  left: '50%',
                  transform: `translateX(-50%) translateY(${(1 - slideIn) * -18}px)`,
                  opacity: fadeOut,
                  pointerEvents: 'none',
                  zIndex: 35,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '6px 16px',
                  borderRadius: 99,
                  background: `linear-gradient(90deg, ${uc.c2}ee, #090d16ee, ${uc.c2}ee)`,
                  border: `2px solid ${uc.c1}`,
                  boxShadow: `0 0 22px ${uc.c1}88`,
                }}
              >
                <img src={heroSpritePath(uc.roleId, 'south-east')} alt="" style={{ width: 32, height: 32, imageRendering: 'pixelated' }} />
                <span style={{ fontSize: '1.35rem', fontWeight: 900, color: uc.c1, textShadow: `0 0 10px ${uc.c1}` }}>{uc.seal}</span>
                <div style={{ lineHeight: 1.15 }}>
                  <div style={{ fontSize: '0.68rem', color: '#e2e8f0', fontWeight: 700 }}>{uc.casterName} • TUYỆT KỸ</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: uc.c1, letterSpacing: '0.04em' }}>{uc.title}</div>
                </div>
              </div>
            );
          }
          return (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 35,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: fadeOut,
              }}
            >
              <div
                style={{
                  width: '100%',
                  padding: '14px 24px',
                  background: `linear-gradient(90deg, transparent 0%, ${uc.c2}e8 20%, #050814f0 50%, ${uc.c2}e8 80%, transparent 100%)`,
                  borderTop: `2.5px solid ${uc.c1}`,
                  borderBottom: `2.5px solid ${uc.c1}`,
                  boxShadow: `0 0 40px ${uc.c1}66`,
                  transform: `skewY(-2.5deg) translateX(${(1 - slideIn) * -60}px)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 18,
                }}
              >
                <img
                  src={heroSpritePath(uc.roleId, 'south-east')}
                  alt=""
                  style={{
                    width: 68,
                    height: 68,
                    imageRendering: 'pixelated',
                    filter: `drop-shadow(0 0 12px ${uc.c1})`,
                  }}
                />
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: '50%',
                    border: `2.5px solid ${uc.c1}`,
                    background: 'rgba(5, 8, 20, 0.85)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2rem',
                    fontWeight: 900,
                    color: uc.c1,
                    textShadow: `0 0 14px ${uc.c1}`,
                  }}
                >
                  {uc.seal}
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.16em', color: '#e2e8f0' }}>
                    {uc.subtitle}
                  </div>
                  <div
                    style={{
                      fontSize: 'clamp(1.15rem, 2.8vw, 1.75rem)',
                      fontWeight: 900,
                      color: uc.c1,
                      letterSpacing: '0.06em',
                      textShadow: `0 2px 16px ${uc.c1}99`,
                    }}
                  >
                    {uc.title}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MOBA HUD KÉP HOẶC THANH KHÁN GIẢ (SPECTATOR BAR KHI ĐÃ CHẾT TRONG PVP) */}
        {hud.spectating ? (
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 35,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              justifyContent: 'center',
              padding: '10px 16px',
              borderRadius: 12,
              background: 'rgba(10, 14, 24, 0.92)',
              border: '2px solid #caa55c',
              boxShadow: '0 8px 26px rgba(0,0,0,0.75)',
              color: '#f8fafc',
            }}
          >
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#fde047' }}>
              👁️ ĐANG XEM: {hud.spectateTarget ? `${hud.spectateTarget.displayName} (${Math.round(hud.spectateTarget.hp)}/${Math.round(hud.spectateTarget.maxHp)} HP)` : 'Chờ kết thúc trận...'}
            </span>
            {hud.aliveSpectateCount > 1 && (
              <>
                <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => sceneRef.current?.cycleSpectateTarget?.(-1)}>
                  ◀ Người trước
                </button>
                <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => sceneRef.current?.cycleSpectateTarget?.(1)}>
                  Người kế ▶
                </button>
              </>
            )}
            <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={finishAndLeave}>
              🚪 Rời phòng
            </button>
          </div>
        ) : (
          <MobaHudOverlay
            hud={hud}
            activeKit={activeKit}
            earned={earned}
            mpMode={mpMode}
            initialPet={initialPet}
            supportSlots={supportSlots}
            controlMode={controlMode}
            onToggleControlMode={handleToggleControlMode}
            hudLayout={hudLayout}
            onToggleHudLayout={handleToggleHudLayout}
            camLocked={hud.camLocked ?? true}
            onToggleCamLock={handleToggleCamLock}
            bannerMsg={bannerMsg}
            trainingMode={trainingMode}
            onTriggerSkill={(slot, aim) => sceneRef.current?.triggerSkillSlot?.(slot, aim)}
            onBasicAttack={() => sceneRef.current?.triggerBasicAttack?.()}
            onDodge={() => sceneRef.current?.triggerDodge?.()}
            onPetSkill={() => sceneRef.current?.triggerPetSkill?.()}
            onUseSupportItem={(idx) => sceneRef.current?.useSupportItem?.(idx)}
            onOpenCharge={() => sceneRef.current?.handleKeyDown?.('KeyG')}
            onExit={finishAndLeave}
            onJoystickMove={(dx, dy) => sceneRef.current?.setJoystickVector?.(dx, dy)}
            onMinimapClick={(wx, wy) => sceneRef.current?.panCameraTo?.(wx, wy)}
          />
        )}
      </div>

      {/* ENCHANTMENT DRAFT MODAL (1 TRONG 3 PHÙ PHÉP) */}
      {enchantModal && (
        <div className="modal-backdrop" style={{ zIndex: 10010 }}>
          <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(42rem, 95vw)', padding: '1rem 1.2rem' }}>
            <div className="rpg-modal-banner" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <h3 className="rpg-modal-title" style={{ margin: 0, fontSize: '0.9rem' }}>🔮 CHỌN PHÙ PHÉP (1 TRONG 3)</h3>
                <div className="rpg-modal-sub">Nguồn: {enchantModal.sourceLabel}</div>
              </div>
              <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => setEnchantModal(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem' }}>
              {enchantModal.choices.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: '#f7ebd2',
                    border: '2px solid #9a6b35',
                    borderRadius: 10,
                    padding: '0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.35rem',
                    textAlign: 'center',
                  }}
                >
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: '#9a6b35', color: '#fff' }}>
                    {item.tag}
                  </span>
                  <div style={{ fontSize: '2rem', lineHeight: 1.1 }}>{item.icon}</div>
                  <strong style={{ color: '#2b180a', fontSize: '0.95rem' }}>{item.name}</strong>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#b45309' }}>
                    {item.currentLevel > 0 ? `Lv.${item.currentLevel} → Lv.${item.nextLevel}` : 'MỚI • Lv.1'}
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#4a331d', margin: '0.15rem 0 0.4rem', flex: 1 }}>{item.desc}</p>
                  <button
                    type="button"
                    className="px-btn px-btn--gold px-btn--sm"
                    style={{ width: '100%' }}
                    onClick={() => handlePickEnchant(item.id)}
                  >
                    ✨ KHẮC PHÙ PHÉP
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SOUL CHARGE VOCAB QUIZ MODAL [G] */}
      {chargeQuiz && (
        <div className="modal-backdrop" style={{ zIndex: 10010 }}>
          <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(30rem, 94vw)', padding: '1rem 1.2rem' }}>
            <div className="rpg-modal-banner" style={{ justifyContent: 'space-between', marginBottom: '0.7rem' }}>
              <div>
                <h3 className="rpg-modal-title" style={{ margin: 0, fontSize: '0.86rem' }}>⚡ TỤ LINH HỒN TỪ VỰNG</h3>
                <div className="rpg-modal-sub">Chọn đúng từ tiếng Anh để hồi +50 Linh Hồn & +4 HP!</div>
              </div>
              <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => setChargeQuiz(null)}>✕</button>
            </div>
            <div style={{ background: '#f5e6c8', border: '2px solid #b6894d', borderRadius: 8, padding: '0.6rem 0.8rem', marginBottom: '0.75rem', textAlign: 'left' }}>
              <div><strong>Nghĩa tiếng Việt:</strong> <span style={{ color: '#15803d', fontWeight: 700 }}>{chargeQuiz.target.meaningVi}</span></div>
              <div style={{ color: '#5c3c20', fontSize: '0.88rem', marginTop: 4 }}><strong>Gợi ý:</strong> {chargeQuiz.target.clueVi}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              {chargeQuiz.options.map((opt) => {
                const isWrong = chargeQuiz.wrongIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isWrong}
                    className={`px-btn ${isWrong ? 'px-btn--red' : 'px-btn--gold'}`}
                    style={{ opacity: isWrong ? 0.5 : 1, padding: '0.55rem' }}
                    onClick={() => handleChooseQuizOption(opt)}
                  >
                    {opt.word}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PVP VICTORY MODAL */}
      {pvpVictory && (
        <div className="modal-backdrop" style={{ zIndex: 10025 }}>
          <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(26rem, 92vw)', padding: '1.1rem 1.25rem', textAlign: 'center' }}>
            <h2 className="rpg-modal-title" style={{ color: '#b45309', marginBottom: '0.4rem' }}>🏆 CHIẾN THẮNG PvP HANG CỔ!</h2>
            <p style={{ color: '#4a331d', fontSize: '0.94rem', marginBottom: '0.85rem' }}>
              Xuất sắc! Bạn là người trụ lại cuối cùng và nhận thưởng <strong>+150 Vàng</strong> & <strong>+60 EXP</strong>!
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {isArenaPvp && onReturnToPvpLobby && (
                <button
                  type="button"
                  className="px-btn px-btn--gold"
                  onClick={async () => {
                    try {
                      const res = await coopClient.returnPvpToLobby();
                      onReturnToPvpLobby(res?.room || pvpRoom, { gold: earned.gold, exp: earned.exp });
                    } catch {
                      onReturnToPvpLobby(pvpRoom, { gold: earned.gold, exp: earned.exp });
                    }
                  }}
                >
                  🔄 QUAY LẠI PHÒNG CHỜ
                </button>
              )}
              <button type="button" className="px-btn px-btn--wood" onClick={finishAndLeave}>
                🚪 THOÁT PHÒNG VỀ LÀNG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEFEAT MODAL */}
      {defeated && (
        <div className="modal-backdrop" style={{ zIndex: 10020 }}>
          <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(26rem, 92vw)', padding: '1.1rem 1.25rem', textAlign: 'center' }}>
            <h2 className="rpg-modal-title" style={{ color: '#b91c1c', marginBottom: '0.4rem' }}>
              {mpMode === 'pvp' ? '💀 BẠN ĐÃ THUA TRẬN PvP' : '💀 ĐÃ NGÃ XUỐNG TRONG HANG CỔ'}
            </h2>
            <p style={{ color: '#4a331d', fontSize: '0.94rem', marginBottom: '0.8rem' }}>
              {mpMode === 'pvp'
                ? 'Đối thủ đã giành chiến thắng trong trận so tài này! Quay lại Làng Cổ và phục thù nhé.'
                : <>Bạn vẫn mang về được <strong>+{earned.gold} Vàng</strong> & <strong>+{earned.exp} EXP</strong> đã nhặt trong chuyến thám hiểm này!</>}
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {isArenaPvp && onReturnToPvpLobby && (
                <button
                  type="button"
                  className="px-btn px-btn--gold"
                  onClick={async () => {
                    try {
                      const res = await coopClient.returnPvpToLobby();
                      onReturnToPvpLobby(res?.room || pvpRoom, { gold: earned.gold, exp: earned.exp });
                    } catch {
                      onReturnToPvpLobby(pvpRoom, { gold: earned.gold, exp: earned.exp });
                    }
                  }}
                >
                  🔄 QUAY LẠI PHÒNG CHỜ
                </button>
              )}
              {mpMode !== 'pvp' && (
                <button type="button" className="px-btn px-btn--gold" onClick={handleRestartRun}>
                  🔄 ĐÁNH LẠI
                </button>
              )}
              <button type="button" className="px-btn px-btn--wood" onClick={finishAndLeave}>
                🏘️ THOÁT VỀ LÀNG CỔ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

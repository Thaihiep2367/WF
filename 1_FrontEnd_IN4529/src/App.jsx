// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] App.jsx — Trái Tim Kết Nối Toàn Bộ Game
// - Bắt buộc xoay ngang trên điện thoại (Portrait Lock).
// - Màn hình Đăng ký/Đăng nhập Pixel -> Nông Trại 2.5D Zoom (WASD, 16 ô đất,
//   Popup học từ vựng mềm mại khi trồng/thu hoạch/bắt sâu) -> Chợ Quê -> Cổng Hang 10 Màn!
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { CROPS, ROLES, MONSTER_DEFS, COLLECTIBLES, COLLECTIBLE_MAP, COLLECTIBLE_RARITIES, heroSpritePath, getInventoryItemMeta } from './data/gameCatalog';
import vocab100 from './data/vocab_100.json';
import { wordFarmApi } from './services/wordFarmApi';
import { toUserFriendlyError } from './services/errorMessages';
import {
  MAP_COLS, MAP_ROWS, DEFAULT_SPAWN, INTERACT_ZONES, renderFarmCanvas, getAimTile,
  tileToPlotIndex, plotIndexToCenter, screenToFarmWorld, isFarmBlocked,
  isNearWaterSource, isClickOnWaterSource
} from './game/farmCanvasEngine';
import {
  createInitialWorldEnv, advanceWorldEnv, formatGameClock,
  getDayPhase, getWeatherMeta, jumpToNextTimePhase, rollNextWeather,
  getGameCalendar
} from './game/worldTimeWeather';
import {
  MAGIC_COLS, MAGIC_ROWS, MAGIC_SPAWN, MAGIC_RETURN_FARM,
  isMagicBlocked, findNearMagicZone, renderMagicSanctumCanvas
} from './game/magicSanctumScene';
import {
  HOUSE_COLS, HOUSE_ROWS, HOUSE_SPAWN, HOUSE_EXIT_FARM,
  isHouseBlocked, isNearHouseExit, renderHouseInteriorCanvas,
  screenToHouseTile, getHouseAimTile, canPlaceHouseDecor, findHouseDecorAt, getDecorOrientation,
  canPlaceHouseCollectible, findHouseCollectibleAt
} from './game/houseInteriorScene';
import {
  VILLAGE_COLS, VILLAGE_ROWS, VILLAGE_SPAWN_EAST, VILLAGE_RETURN_FARM,
  isVillageBlocked, findNearVillageZone, renderVillageCanvas, screenToVillageWorld
} from './game/villageScene';
import {
  updateVillageNpcs, findNearVillageNpc, findVillageNpcAtWorld, buildNpcGreeting,
  getVillageNpcById, syncNpcRelationsFromSnapshot
} from './game/villageNpcs';
import {
  updateCompanionPet, isClickOnCompanionPet, triggerPetLove
} from './game/petCompanion';
import { soundFx } from './game/soundFx';
import AuthPixelModal from './components/AuthPixelModal';
import DisplayNameSetupModal from './components/DisplayNameSetupModal';
import MobileLandscapeGate from './components/MobileLandscapeGate';
import AncientCaveBattleView from './components/AncientCaveBattleView';
import AncientCavePrepModal from './components/AncientCavePrepModal';
import BookCodexModal, { PixelBookIcon } from './components/BookCodexModal';
import ShopPixelModal from './components/ShopPixelModal';
import ForestRelicCartModal from './components/ForestRelicCartModal';
import ChestStorageModal from './components/ChestStorageModal';
import StardewInventoryModal from './components/StardewInventoryModal';
import LoadoutStageModal from './components/LoadoutStageModal';
import BattleStageView from './components/BattleStageView';
import DevAdminPanel from './components/DevAdminPanel';
import PixelFxSprite from './components/PixelFxSprite';
import NpcDialogueModal from './components/NpcDialogueModal';
import NpcTradeModal from './components/NpcTradeModal';
import MagicGachaModal from './components/MagicGachaModal';
import AdminDashboardPage from './components/AdminDashboardPage';
import MobileControlsOverlay from './components/MobileControlsOverlay';
import NewPlayerGuideModal from './components/NewPlayerGuideModal';
import NewbieTutorialOverlay from './components/NewbieTutorialOverlay';
import SystemNewsModal from './components/SystemNewsModal';
import ChatDock from './components/ChatDock';
import CheatOverlayFx from './components/CheatOverlayFx';
import { useCheatInput } from './hooks/useCheatInput';
import FriendsCoopModal from './components/FriendsCoopModal';
import CoopBattleInviteModal from './components/CoopBattleInviteModal';
import QuestModal from './components/QuestModal';
import LeaderboardModal from './components/LeaderboardModal';
import MailboxModal from './components/MailboxModal';
import { apiClient } from './services/apiClient';
import { countClaimableQuests } from './game/questEngine';
import { coopClient } from './services/coopClient';
import {
  clearRemotePlayers,
  syncRemoteMembers,
  applyRemotePlayerMove,
  attachRemoteChatBubble,
  stepRemotePlayers,
} from './game/remotePlayersRenderer';
import {
  TUTORIAL_STEPS,
  CONTEXTUAL_AREA_TIPS,
  loadTutorialState,
  saveTutorialState,
  loadSeenAreaTips,
  saveSeenAreaTips,
} from './game/newbieTutorial';
import { LIVE_GAME_CONFIG, isAdminUsername } from './data/liveConfig';

export default function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [booting, setBooting] = useState(true);
  const [hotbarIdx, setHotbarIdx] = useState(0); // 0..7 (phím 1..8 — thanh đồ 8 ô trên người!)
  const hotbarIdxRef = useRef(0);
  useEffect(() => { hotbarIdxRef.current = hotbarIdx; }, [hotbarIdx]);
  const [placeRot, setPlaceRot] = useState(0); // Hướng xoay món nội thất đang cầm đặt (phím [R] / chuột phải)
  const placeRotRef = useRef(0);
  useEffect(() => { placeRotRef.current = placeRot; }, [placeRot]);
  const [placingCollectibleId, setPlacingCollectibleId] = useState(null);
  const placingCollectibleRef = useRef(null);
  useEffect(() => { placingCollectibleRef.current = placingCollectibleId; }, [placingCollectibleId]);
  const [colDrawerOpen, setColDrawerOpen] = useState(false);
  const colDrawerOpenRef = useRef(false);
  useEffect(() => { colDrawerOpenRef.current = colDrawerOpen; }, [colDrawerOpen]);
  const houseHoverTileRef = useRef(null);

  const rotateHeldDecor = () => {
    const snap = snapshotRef.current;
    if (!inHouseRef.current || !snap) return false;
    const heldSlot = snap.hotbarSlots?.[hotbarIdxRef.current];
    const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;
    if (heldMeta?.kind !== 'decor' || !heldMeta.decor) return false;
    const next = placeRotRef.current + 1;
    const ori = getDecorOrientation(heldMeta.decor, next);
    placeRotRef.current = ori.rot;
    setPlaceRot(ori.rot);
    soundFx.keyClick();
    setToast(`🔄 Đã xoay ${heldMeta.label} → ${ori.dirLabel}`);
    return true;
  };
  const [activeModal, setActiveModal] = useState(null); // null | 'book' | 'shop' | 'chest' | 'cave'
  const activeModalRef = useRef(null);
  useEffect(() => { activeModalRef.current = activeModal; if (activeModal) keysRef.current.clear(); }, [activeModal]);
  const [battleConfig, setBattleConfig] = useState(null); // null | { stageNumber, loadoutCrops, activeBagCodes }
  const [farmVocabCard, setFarmVocabCard] = useState(null); // Khung học từ vựng mềm mại sau trồng/thu hoạch/bắt sâu!
  const [pestQuiz, setPestQuiz] = useState(null); // { plotIndex, wordObj, options: [w1..w4], wrongIds: [], fromBattleReview }
  const pestQuizRef = useRef(null);
  useEffect(() => { pestQuizRef.current = pestQuiz; if (pestQuiz) keysRef.current.clear(); }, [pestQuiz]);

  // Thông báo toàn Server (Broadcast Banner) & Popup nhập mã Giftcode
  const [configVersion, setConfigVersion] = useState(0);
  const [liveBroadcast, setLiveBroadcast] = useState({ active: false, text: '' });
  const [dismissedBroadcast, setDismissedBroadcast] = useState('');
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [activeCheats, setActiveCheats] = useState({ speed: false, moonjump: false, bigHead: false, tinyHero: false, konami: false });
  const activeCheatsRef = useRef(activeCheats);
  activeCheatsRef.current = activeCheats;
  const [cheatFxOverlay, setCheatFxOverlay] = useState(null);
  const [giftSubmitting, setGiftSubmitting] = useState(false);
  const [giftFeedback, setGiftFeedback] = useState(null); // { ok: boolean, text: string }

  // Popup Gửi Báo Lỗi / Tố Cáo / Góp Ý về Admin Dashboard
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState('Bug');
  const [reportSubject, setReportSubject] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState(null); // { ok: boolean, text: string }

  // Cẩm nang hướng dẫn tân thủ (tự mở ngay khi tạo tài khoản mới & mở lại bất cứ lúc nào)
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideIsWelcome, setGuideIsWelcome] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundFx.enabled !== false);

  const toggleSound = () => {
    const next = !soundFx.enabled;
    soundFx.enabled = next;
    setSoundEnabled(next);
    if (!next) {
      soundFx.stopWeatherAmbience();
    } else {
      soundFx.keyClick();
    }
    setToast(next ? 'Đã bật âm thanh 🔊' : 'Đã tắt âm thanh 🔇');
  };

  const handleLogout = async () => {
    const p = playerRef.current;
    await coopClient.disconnect();
    clearRemotePlayers();
    await wordFarmApi.logout(false, { x: p.x, y: p.y, facing: p.facing, mapZone: getCurrentMapZone() });
    soundFx.stopWeatherAmbience();
    setQuickMenuOpen(false);
    setBattleConfig(null);
    setActiveModal(null);
    setNewsOpen(false);
    setCoopModalOpen(false);
    setGuideOpen(false);
    setGiftModalOpen(false);
    setReportModalOpen(false);
    setSnapshot(null);
  };

  // ==================== HỆ THỐNG CO-OP MULTIPLAYER (GENSHIN-STYLE) ====================
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [coopConnected, setCoopConnected] = useState(false);
  const [coopMyUserId, setCoopMyUserId] = useState('');
  const [coopHostUserId, setCoopHostUserId] = useState('');
  const [coopHostName, setCoopHostName] = useState('');
  const [coopMembers, setCoopMembers] = useState([]);
  const [coopAllowJoin, setCoopAllowJoin] = useState(true);
  const [incomingJoinReq, setIncomingJoinReq] = useState(null);
  const [incomingWorldInvite, setIncomingWorldInvite] = useState(null);
  const [coopBattleInvite, setCoopBattleInvite] = useState(null);
  const [coopChatLog, setCoopChatLog] = useState([]);
  const [coopChatInput, setCoopChatInput] = useState('');
  const [hasFriendNotif, setHasFriendNotif] = useState(false);
  const coopMembersRef = useRef([]);
  useEffect(() => { coopMembersRef.current = coopMembers; }, [coopMembers]);
  const isVisitingFriend = Boolean(coopHostUserId && coopMyUserId && String(coopHostUserId).toLowerCase() !== String(coopMyUserId).toLowerCase());
  const isVisitingFriendRef = useRef(false);
  useEffect(() => { isVisitingFriendRef.current = isVisitingFriend; }, [isVisitingFriend]);
  const coopHostWorldRef = useRef({ plots: [], decor: [], collectibles: [] });

  useEffect(() => {
    if (!snapshot?.username) {
      coopClient.disconnect();
      clearRemotePlayers();
      setCoopConnected(false);
      setCoopMembers([]);
      setCoopHostUserId('');
      setCoopMyUserId('');
      setIncomingJoinReq(null);
      return undefined;
    }

    let alive = true;
    const unsubs = [
      coopClient.on('ConnectionChanged', ({ connected }) => { if (alive) setCoopConnected(Boolean(connected)); }),
      coopClient.on('CoopConnected', (d) => {
        if (!alive) return;
        setCoopConnected(true);
        setCoopMyUserId(d.userId || '');
        setCoopHostUserId(d.worldHostUserId || d.userId || '');
        setCoopAllowJoin(d.allowJoin !== false);
        setCoopMembers(d.members || []);
        syncRemoteMembers(d.members || [], d.userId);
        const snap = snapshotRef.current;
        if (snap) coopClient.syncOwnWorldState(snap.plots, snap.houseDecor, snap.houseCollectibles);
      }),
      coopClient.on('PlayerMoved', (m) => {
        if (!alive) return;
        applyRemotePlayerMove(m, coopMyUserId || snapshotRef.current?.userId || '');
      }),
      coopClient.on('WorldMembersUpdated', (d) => {
        if (!alive) return;
        setCoopMembers(d.members || []);
        syncRemoteMembers(d.members || [], coopMyUserId || snapshotRef.current?.userId || '');
        if (d.notice) setToast(d.notice);
      }),
      coopClient.on('HostWorldStateUpdated', (d) => {
        if (!alive) return;
        try {
          coopHostWorldRef.current = {
            plots: JSON.parse(d.plotsJson || '[]'),
            decor: JSON.parse(d.decorJson || '[]'),
            collectibles: JSON.parse(d.collectiblesJson || '[]'),
          };
        } catch {}
      }),
      coopClient.on('IncomingJoinRequest', (req) => {
        if (!alive) return;
        soundFx.uiConfirm();
        setIncomingJoinReq(req);
      }),
      coopClient.on('IncomingWorldInvite', (inv) => {
        if (!alive) return;
        soundFx.uiConfirm();
        setIncomingWorldInvite(inv);
      }),
      coopClient.on('WorldInviteDeclined', (data) => {
        if (!alive) return;
        setToast(`${data?.guestName || 'Bạn bè'} đã từ chối lời mời vào Map.`);
      }),
      coopClient.on('JoinedWorld', (d) => {
        if (!alive) return;
        soundFx.portal();
        setCoopHostUserId(d.hostUserId || '');
        setCoopHostName(d.hostDisplayName || d.hostUsername || 'Bạn bè');
        setCoopMembers(d.members || []);
        syncRemoteMembers(d.members || [], coopMyUserId || snapshotRef.current?.userId || '');
        try {
          coopHostWorldRef.current = {
            plots: JSON.parse(d.plotsJson || '[]'),
            decor: JSON.parse(d.decorJson || '[]'),
            collectibles: JSON.parse(d.collectiblesJson || '[]'),
          };
        } catch {}
        // Dịch chuyển sang đúng khu vực của Chủ thế giới!
        const z = d.hostMapZone || 'farm';
        inHouseRef.current = z === 'house';
        inVillageRef.current = z === 'village';
        inMagicZoneRef.current = z === 'magic';
        setInHouse(z === 'house');
        setInVillage(z === 'village');
        setInMagicZone(z === 'magic');
        playerRef.current.x = Number(d.hostX) || 11.5;
        playerRef.current.y = Number(d.hostY) || 9.2;
        setCoopModalOpen(false);
        setToast(`🤝 Đã vào thế giới của ${d.hostDisplayName}! (Chỉ chủ map mới thu hoạch được cây)`);
      }),
      coopClient.on('JoinWorldDeclined', (d) => {
        if (!alive) return;
        soundFx.uiDenied();
        setToast(d?.message || 'Chủ thế giới đã từ chối lời xin vào.');
      }),
      coopClient.on('LeftWorld', (d) => {
        if (!alive) return;
        setCoopHostUserId(d.worldHostUserId || coopMyUserId);
        setCoopHostName('');
        setCoopMembers(d.members || []);
        clearRemotePlayers();
        setToast('🏠 Đã trở về Thế Giới của chính bạn!');
      }),
      coopClient.on('WorldClosed', (d) => {
        if (!alive) return;
        setCoopHostUserId(coopMyUserId);
        setCoopHostName('');
        setCoopMembers([]);
        clearRemotePlayers();
        setToast(d?.reason || '🏠 Đã trở về Thế Giới của chính bạn!');
      }),
      coopClient.on('AllowJoinUpdated', (d) => {
        if (alive) setCoopAllowJoin(Boolean(d?.allowJoin));
      }),
      coopClient.on('WorldChatMessage', (msg) => {
        if (!alive) return;
        attachRemoteChatBubble(msg.userId, msg.text, msg.emote);
        setCoopChatLog(prev => [...prev.slice(-14), msg]);
      }),
      coopClient.on('FriendRequestReceived', (d) => {
        if (!alive) return;
        soundFx.uiConfirm();
        setHasFriendNotif(true);
        setToast(`📨 ${d?.fromDisplayName || 'Một người chơi'} vừa gửi lời mời kết bạn! Mở ☰ MENU → Bạn bè & Co-op.`);
      }),
      coopClient.on('FriendUpdated', (d) => {
        if (!alive) return;
        if (d?.message) setToast(d.message);
      }),
      coopClient.on('GuestHelpedWaterPlot', async (d) => {
        if (!alive || !snapshotRef.current) return;
        try {
          const res = await wordFarmApi.interactPlot(d.plotIndex, 'water', null, null, null, 'tool:water');
          if (res?.snapshot) {
            setSnapshot(res.snapshot);
            soundFx.waterSplash();
            setToast(`💧 ${d.guestDisplayName} vừa tưới nước giúp ô đất #${d.plotIndex + 1} của bạn!`);
          }
        } catch {}
      }),
      coopClient.on('IncomingBattleInvite', (room) => {
        if (!alive) return;
        soundFx.uiConfirm();
        setCoopBattleInvite(room);
      }),
      coopClient.on('BattleInviteUpdated', (room) => {
        if (!alive) return;
        setCoopBattleInvite(room);
      }),
      coopClient.on('BattleInviteCancelled', () => {
        if (!alive) return;
        setCoopBattleInvite(null);
        setToast('Lời mời vào Hang Động Co-op đã kết thúc.');
      }),
      coopClient.on('CoopBattleStarted', (room) => {
        if (!alive || !snapshotRef.current) return;
        setCoopBattleInvite(null);
        setActiveModal(null);
        const snap = snapshotRef.current;
        let loadout = (snap.loadoutCrops || []).filter(Boolean);
        if (loadout.length < 3) {
          const ensured = wordFarmApi.devEnsureBattleLoadout?.();
          if (ensured) {
            setSnapshot(ensured);
            loadout = ensured.loadoutCrops || ['carrot', 'tomato', 'potato'];
          } else {
            loadout = ['carrot', 'tomato', 'potato'];
          }
        }
        enterBattleWithTransition(room.stageNumber, loadout.slice(0, 3), snap.activeBagItems || [], room);
      }),
      coopClient.on('AncientCaveInviteReceived', (inv) => {
        if (!alive) return;
        soundFx.uiConfirm();
        setAncientCaveMenuOpen(false);
        setAncientCaveInvite(inv);
      }),
      coopClient.on('AncientCaveInviteUpdated', (inv) => {
        if (!alive) return;
        setAncientCaveInvite(inv);
      }),
      coopClient.on('AncientCaveInviteCancelled', () => {
        if (!alive) return;
        setAncientCaveInvite(null);
        setToast('Lời mời vào Hang Cổ Phía Bắc đã bị hủy.');
      }),
      coopClient.on('AncientCaveMatchStarted', (match) => {
        if (!alive || !snapshotRef.current) return;
        const myUid = String(snapshotRef.current.userId || '');
        const mePart = (match.participants || []).find(p => String(p.userId) === myUid);
        setAncientCaveInvite(null);
        setAncientCaveMenuOpen(false);
        setActiveModal(null);
        keysRef.current.clear();
        setAncientCaveMpConfig({
          roomId: match.roomId,
          mode: match.mode,
          hostUserId: match.hostUserId,
          participants: match.participants || [],
          mySlot: mePart?.spawnSlot ?? 0,
        });
        setAncientCaveOpen(true);
      }),
    ];

    coopClient.connect();
    return () => {
      alive = false;
      unsubs.forEach(fn => fn && fn());
    };
  }, [snapshot?.username]);

  // Đồng bộ trạng thái 16 ô đất & Nhà Chính của Chủ lên SignalR để khách thấy realtime (chỉ đọc)
  useEffect(() => {
    if (!coopConnected || !snapshot || isVisitingFriend) return;
    coopClient.syncOwnWorldState(snapshot.plots, snapshot.houseDecor, snapshot.houseCollectibles);
  }, [coopConnected, isVisitingFriend, snapshot?.plots, snapshot?.houseDecor, snapshot?.houseCollectibles]);

  // Bảng tin & Cập nhật hệ thống (đồng bộ trực tiếp từ LIVE_GAME_CONFIG.system.announcements)
  const [newsOpen, setNewsOpen] = useState(false);
  const [questModalOpen, setQuestModalOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [displayNameModalOpen, setDisplayNameModalOpen] = useState(false);
  const [ancientCaveOpen, setAncientCaveOpen] = useState(false);
  const [ancientCavePrepLoadout, setAncientCavePrepLoadout] = useState(null);
  const [ancientCavePvpRoom, setAncientCavePvpRoom] = useState(null);
  const [ancientCaveMenuOpen, setAncientCaveMenuOpen] = useState(false);
  const [ancientCaveInvite, setAncientCaveInvite] = useState(null);
  const [ancientCaveMpConfig, setAncientCaveMpConfig] = useState(null);
  const [lastSeenNewsId, setLastSeenNewsId] = useState('');
  useEffect(() => {
    if (!snapshot?.username) { setLastSeenNewsId(''); return; }
    try {
      setLastSeenNewsId(localStorage.getItem(`wf_news_seen_${String(snapshot.username).toLowerCase()}`) || '');
    } catch {
      setLastSeenNewsId('');
    }
  }, [snapshot?.username]);
  const liveAnnouncements = LIVE_GAME_CONFIG.system?.announcements || [];
  const newestNewsId = liveAnnouncements[0]?.id || '';
  const hasUnreadNews = Boolean(snapshot && newestNewsId && newestNewsId !== lastSeenNewsId);
  const openSystemNews = () => {
    soundFx.pageFlip();
    setQuickMenuOpen(false);
    setNewsOpen(true);
    if (newestNewsId && snapshot?.username) {
      setLastSeenNewsId(newestNewsId);
      try { localStorage.setItem(`wf_news_seen_${String(snapshot.username).toLowerCase()}`, newestNewsId); } catch {}
    }
  };

  // Hệ thống Hướng Dẫn Tân Thủ Step-by-Step (Quest Tracker + Mũi tên dẫn đường + Pop-up ngữ cảnh)
  const [tutorial, setTutorial] = useState(null);
  const tutorialRef = useRef(null);
  useEffect(() => { tutorialRef.current = tutorial; }, [tutorial]);
  const [areaTip, setAreaTip] = useState(null);
  const seenAreaTipsRef = useRef(new Set());
  const areaTipTimerRef = useRef(null);

  useEffect(() => {
    if (!snapshot?.username) {
      setTutorial(null);
      setAreaTip(null);
      seenAreaTipsRef.current = new Set();
      return;
    }
    const loaded = loadTutorialState(snapshot.username, snapshot);
    setTutorial(loaded);
    seenAreaTipsRef.current = loadSeenAreaTips(snapshot.username);
  }, [snapshot?.username]);

  const updateTutorial = (updater) => {
    setTutorial(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next && snapshotRef.current?.username) {
        saveTutorialState(snapshotRef.current.username, next);
      }
      return next;
    });
  };

  const triggerAreaTip = (tipId) => {
    const def = CONTEXTUAL_AREA_TIPS[tipId];
    if (!def || !snapshotRef.current?.username) return;
    if (seenAreaTipsRef.current.has(tipId)) return;
    seenAreaTipsRef.current.add(tipId);
    saveSeenAreaTips(snapshotRef.current.username, seenAreaTipsRef.current);
    setAreaTip(def);
    if (areaTipTimerRef.current) clearTimeout(areaTipTimerRef.current);
    areaTipTimerRef.current = setTimeout(() => setAreaTip(null), 9500);
  };

  const completeTutorialStep = (expectedStepId) => {
    const cur = tutorialRef.current;
    if (!cur || !cur.active || cur.completed) return;
    const step = TUTORIAL_STEPS[cur.stepIndex];
    if (!step || step.id !== expectedStepId) return;

    const isLast = cur.stepIndex + 1 >= TUTORIAL_STEPS.length;
    const totalBonus = step.rewardGold + (isLast ? 100 : 0);
    if (totalBonus > 0 && wordFarmApi.devAddGold) {
      const rewarded = wordFarmApi.devAddGold(totalBonus);
      if (rewarded) setSnapshot(rewarded);
    }
    soundFx.coinBuy();
    setToast(
      isLast
        ? `🎉 Hoàn thành Hướng Dẫn Tân Thủ! Nhận thưởng +${totalBonus}G!`
        : `✅ Xong bước ${step.stepNum}/${step.total}: ${step.title} (+${step.rewardGold}G)!`
    );
    updateTutorial({
      ...cur,
      stepIndex: isLast ? TUTORIAL_STEPS.length : cur.stepIndex + 1,
      active: !isLast,
      completed: isLast,
      justFinished: isLast,
      minimized: false,
    });
  };

  const restartTutorial = () => {
    const fresh = {
      active: true,
      stepIndex: 0,
      completed: false,
      dismissed: false,
      minimized: false,
      justFinished: false,
    };
    updateTutorial(fresh);
    soundFx.uiConfirm();
    setToast('🧭 Đã bật Hướng dẫn Tân thủ từng bước!');
  };

  const syncBroadcastFromLiveConfig = () => {
    const sys = LIVE_GAME_CONFIG.system || {};
    setLiveBroadcast({
      active: Boolean(sys.broadcastActive && sys.broadcastText),
      text: sys.broadcastText || '',
    });
    setConfigVersion(v => v + 1);
  };
  const [npcDialogue, setNpcDialogue] = useState(null); // null | { npc, lines, hearts }
  const npcDialogueRef = useRef(null);
  useEffect(() => { npcDialogueRef.current = npcDialogue; if (npcDialogue) keysRef.current.clear(); }, [npcDialogue]);
  const [npcTradeNpc, setNpcTradeNpc] = useState(null); // null | npc runtime object
  const npcTradeNpcRef = useRef(null);
  useEffect(() => { npcTradeNpcRef.current = npcTradeNpc; if (npcTradeNpc) keysRef.current.clear(); }, [npcTradeNpc]);
  useEffect(() => {
    if (snapshot?.npcRelations) syncNpcRelationsFromSnapshot(snapshot.npcRelations);
  }, [snapshot?.npcRelations]);
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(t);
  }, [toast]);
  const [devAdminOpen, setDevAdminOpen] = useState(false);
  const [adminDashOpen, setAdminDashOpen] = useState(() => (
    typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/wf-portal-9x')
  ));
  const adminDashOpenRef = useRef(adminDashOpen);
  useEffect(() => { adminDashOpenRef.current = adminDashOpen; if (adminDashOpen) keysRef.current.clear(); }, [adminDashOpen]);

  // Nút Toàn Màn Hình + Bộ điều khiển cảm ứng tự bật trên điện thoại/máy tính bảng
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [touchControlsOn, setTouchControlsOn] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.matchMedia?.('(pointer: coarse)')?.matches
      || ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth <= 1180)
    );
  });

  useEffect(() => {
    const syncFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const toggleFullscreen = async () => {
    soundFx.keyClick();
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch {
      setToast('📱 Trình duyệt này không hỗ trợ tự phóng toàn màn hình — bạn có thể thêm trang vào Màn hình chính!');
    }
  };
  const [sceneTransition, setSceneTransition] = useState(null); // null | { kind: 'enter'|'exit', title, subtitle, fxImg, fxJson, color, key }
  const transitionLockRef = useRef(false);
  const battleControllerRef = useRef(null);
  const lastFishMsRef = useRef(0);
  // Quyền Admin 4 cấp (SP.Admin / SuperAdmin / Moderator / Editor) đọc trực tiếp từ Backend /api/admin/me — không hard-code ở UI!
  const [adminMeta, setAdminMeta] = useState({ isAdmin: false, adminRole: 'None', canUseSandbox: false, isFounder: false });
  const [trainingRoomOpen, setTrainingRoomOpen] = useState(false);
  const [hasUnreadMail, setHasUnreadMail] = useState(false);
  const [gmPopupAlert, setGmPopupAlert] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!snapshot?.username) {
      setAdminMeta({ isAdmin: false, adminRole: 'None', canUseSandbox: false, isFounder: false });
      return () => { cancelled = true; };
    }
    const token = localStorage.getItem('wf_access_token');
    if (!token) {
      // Chế độ Offline Local không có token server -> fallback theo liveConfig
      const fallbackAdmin = isAdminUsername(snapshot.username);
      setAdminMeta({
        isAdmin: fallbackAdmin,
        adminRole: fallbackAdmin ? 'SP.Admin' : 'None',
        canUseSandbox: fallbackAdmin,
        isFounder: fallbackAdmin,
      });
      return () => { cancelled = true; };
    }
    apiClient.get('/api/admin/me')
      .then((res) => {
        if (!cancelled && res?.data) {
          setAdminMeta({
            isAdmin: Boolean(res.data.isAdmin),
            adminRole: res.data.adminRole || 'None',
            canUseSandbox: Boolean(res.data.canUseSandbox),
            isFounder: Boolean(res.data.isFounder),
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          const fallbackAdmin = isAdminUsername(snapshot.username);
          setAdminMeta({
            isAdmin: fallbackAdmin,
            adminRole: fallbackAdmin ? 'SuperAdmin' : 'None',
            canUseSandbox: fallbackAdmin,
            isFounder: false,
          });
        }
      });
    // Kiểm tra thư chưa đọc trong Hòm thư
    apiClient.get('/api/mailbox')
      .then((res) => {
        if (!cancelled) setHasUnreadMail((res?.data?.unreadCount || 0) > 0);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [snapshot?.username]);

  // Lắng nghe sự kiện Realtime từ GM Live Ops (Cảnh cáo, Mute, Cứu kẹt, Broadcast, Bảo trì, Thư mới)
  useEffect(() => {
    const unsubs = [
      coopClient.on('GmWarning', (ev) => {
        soundFx.hurt();
        setGmPopupAlert({ title: `⚠️ CẢNH CÁO TỪ QUẢN TRỊ VIÊN (${ev?.from || 'GM'})`, message: ev?.message || '' });
      }),
      coopClient.on('GmBroadcast', (ev) => {
        soundFx.uiConfirm();
        setToast(`📢 [${ev?.fromRole || 'SERVER'}] ${ev?.message || ''}`);
      }),
      coopClient.on('GmMuted', (ev) => {
        soundFx.hurt();
        setToast(ev?.muted ? `🔇 Bạn đã bị Mute chat: ${ev?.reason || ''}` : '🔊 Bạn đã được gỡ Mute chat!');
      }),
      coopClient.on('GmForceTeleport', (ev) => {
        soundFx.doorOpen();
        const targetScene = ev?.scene || 'house';
        setInHouse(targetScene === 'house');
        setInVillage(targetScene === 'village');
        setInMagicZone(targetScene === 'magic');
        playerRef.current.x = Number(ev?.x ?? 3.5);
        playerRef.current.y = Number(ev?.y ?? 6.2);
        setToast(`🧭 ${ev?.reason || 'Quản trị viên đã dịch chuyển bạn về vị trí an toàn!'}`);
      }),
      coopClient.on('MaintenanceCountdown', (ev) => {
        if (ev?.active && ev?.scheduledAtUtc) {
          const mins = Math.max(1, Math.round((new Date(ev.scheduledAtUtc).getTime() - Date.now()) / 60000));
          setToast(`⏰ THÔNG BÁO BẢO TRÌ: Server sẽ bảo trì sau ~${mins} phút (${ev.reason || 'Định kỳ'})!`);
        } else {
          setToast('✅ Lịch bảo trì hẹn giờ đã được hủy.');
        }
      }),
      coopClient.on('NewMailReceived', (ev) => {
        soundFx.coinBuy();
        setHasUnreadMail(true);
        setToast(`📬 Bạn nhận được thư quà mới: "${ev?.title || 'Quà từ Admin'}"! Mở Menu → Hòm thư để nhận.`);
      }),
    ];
    return () => unsubs.forEach((u) => { try { u(); } catch {} });
  }, []);

  const isDevAdminAccount = adminMeta.isAdmin;
  const canUseGmSandbox = adminMeta.canUseSandbox;

  const [inMagicZone, setInMagicZone] = useState(false);
  const inMagicZoneRef = useRef(false);
  useEffect(() => { inMagicZoneRef.current = inMagicZone; }, [inMagicZone]);
  const [inHouse, setInHouse] = useState(false);
  const inHouseRef = useRef(false);
  useEffect(() => { inHouseRef.current = inHouse; }, [inHouse]);
  const [inVillage, setInVillage] = useState(false);
  const inVillageRef = useRef(false);
  useEffect(() => { inVillageRef.current = inVillage; }, [inVillage]);
  useEffect(() => { setPlaceRot(0); setPlacingCollectibleId(null); if (!inHouse) setColDrawerOpen(false); }, [hotbarIdx, inHouse]);
  const [sceneFade, setSceneFade] = useState(0);
  const sceneBusyRef = useRef(false);

  // Chuyển cảnh nhẹ nhàng (fade-in/fade-out êm mắt) giữa Nông Trại ↔ Nhà Chính ↔ Đền Cổ Gacha ↔ Làng Cổ
  const transitionZone = (applyFn) => {
    if (sceneBusyRef.current) return;
    sceneBusyRef.current = true;
    keysRef.current.clear();
    playerRef.current.moving = false;
    setNpcDialogue(null);
    setNpcTradeNpc(null);
    setSceneFade(1);
    setTimeout(() => {
      applyFn();
      const p = playerRef.current;
      wordFarmApi.savePosition(p.x, p.y, p.facing, getCurrentMapZone());
      keysRef.current.clear();
      setSceneFade(0);
      setTimeout(() => { sceneBusyRef.current = false; }, 210);
    }, 190);
  };
  const [hotbarAtTop, setHotbarAtTop] = useState(false);
  const hotbarAtTopRef = useRef(false);

  // Trạng thái nhân vật đi lại 60fps trên Bản Đồ 3 Khu Vực (xuất phát ngay sân trước Nhà Chính!)
  const playerRef = useRef({ x: DEFAULT_SPAWN.x, y: DEFAULT_SPAWN.y, facing: 'south', moving: false });
  const worldEnvRef = useRef(createInitialWorldEnv());
  const [hudEnv, setHudEnv] = useState(() => ({ day: 1, minutes: 8 * 60 + 30, weather: 'sunny', speed: 1, autoWeather: true }));
  const claimableQuestCount = snapshot ? countClaimableQuests(snapshot.questState, hudEnv.day) : 0;

  // Khôi phục Ngày & Giờ trong game từ Cloud Save khi đăng nhập / tải lại trang
  useEffect(() => {
    if (!snapshot?.username) return;
    if (snapshot.worldDay && snapshot.worldDay > worldEnvRef.current.day) {
      worldEnvRef.current.day = snapshot.worldDay;
    }
    if (typeof snapshot.worldMinutes === 'number' && snapshot.worldMinutes >= 0 && snapshot.worldMinutes < 1440 && worldEnvRef.current.day === (snapshot.worldDay || 1)) {
      worldEnvRef.current.minutes = snapshot.worldMinutes;
      worldEnvRef.current.visualMinutes = snapshot.worldMinutes;
    }
  }, [snapshot?.username]);

  // Lưu định kỳ Ngày/Giờ trong game vào Cloud Save khi sang ngày mới
  const lastSavedDayRef = useRef(0);
  useEffect(() => {
    if (!snapshot?.username) return;
    if (hudEnv.day !== lastSavedDayRef.current) {
      lastSavedDayRef.current = hudEnv.day;
      wordFarmApi.saveWorldClock(hudEnv.day, hudEnv.minutes);
    }
  }, [hudEnv.day, snapshot?.username]);
  const keysRef = useRef(new Set());
  const farmCanvasRef = useRef(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const getCurrentMapZone = () => (
    inHouseRef.current ? 'house' : (inVillageRef.current ? 'village' : (inMagicZoneRef.current ? 'magic' : 'farm'))
  );

  const applyPlayerLocationFromSnapshot = (s) => {
    if (!s) return;
    const zone = s.mapZone || 'farm';
    const sx = Number(s.posX);
    const sy = Number(s.posY);
    const facing = s.facing || 'south';

    if (zone === 'village') {
      inHouseRef.current = false; setInHouse(false);
      inMagicZoneRef.current = false; setInMagicZone(false);
      inVillageRef.current = true; setInVillage(true);
      const valid = Number.isFinite(sx) && Number.isFinite(sy) && sx >= 0.6 && sx <= VILLAGE_COLS - 0.6 && sy >= 1.8 && sy <= VILLAGE_ROWS - 0.6 && !isVillageBlocked(sx, sy);
      playerRef.current.x = valid ? sx : VILLAGE_SPAWN_EAST.x;
      playerRef.current.y = valid ? sy : VILLAGE_SPAWN_EAST.y;
    } else if (zone === 'house') {
      inVillageRef.current = false; setInVillage(false);
      inMagicZoneRef.current = false; setInMagicZone(false);
      inHouseRef.current = true; setInHouse(true);
      const decorList = s.houseDecor || [];
      const valid = Number.isFinite(sx) && Number.isFinite(sy) && sx >= 1 && sx <= HOUSE_COLS - 1 && sy >= 2 && sy <= HOUSE_ROWS - 1 && !isHouseBlocked(sx, sy, decorList);
      playerRef.current.x = valid ? sx : HOUSE_SPAWN.x;
      playerRef.current.y = valid ? sy : HOUSE_SPAWN.y;
    } else if (zone === 'magic') {
      inHouseRef.current = false; setInHouse(false);
      inVillageRef.current = false; setInVillage(false);
      inMagicZoneRef.current = true; setInMagicZone(true);
      const valid = Number.isFinite(sx) && Number.isFinite(sy) && sx >= 1 && sx <= MAGIC_COLS - 1 && sy >= 1 && sy <= MAGIC_ROWS - 1 && !isMagicBlocked(sx, sy);
      playerRef.current.x = valid ? sx : MAGIC_SPAWN.x;
      playerRef.current.y = valid ? sy : MAGIC_SPAWN.y;
    } else {
      inHouseRef.current = false; setInHouse(false);
      inVillageRef.current = false; setInVillage(false);
      inMagicZoneRef.current = false; setInMagicZone(false);
      const valid = Number.isFinite(sx) && Number.isFinite(sy) && sx >= 1 && sx <= MAP_COLS - 1 && sy >= 2 && sy <= MAP_ROWS - 1 && !isFarmBlocked(sx, sy);
      playerRef.current.x = valid ? sx : DEFAULT_SPAWN.x;
      playerRef.current.y = valid ? sy : DEFAULT_SPAWN.y;
    }
    playerRef.current.facing = facing;
    playerRef.current.moving = false;

    // Khôi phục thời gian ngày/giờ/thời tiết lần cuối trước khi F5/Refresh
    let savedEnv = s.worldEnv;
    if (!savedEnv) {
      try { savedEnv = JSON.parse(localStorage.getItem('wf_world_env_v1') || 'null'); } catch {}
    }
    if (savedEnv && Number.isFinite(Number(savedEnv.minutes))) {
      const env = worldEnvRef.current;
      env.day = Math.max(1, Number(savedEnv.day) || 1);
      env.minutes = Math.max(0, Math.min(1439, Number(savedEnv.minutes)));
      env.visualMinutes = env.minutes;
      if (savedEnv.weather) env.weather = savedEnv.weather;
      setHudEnv({
        day: env.day,
        minutes: Math.floor(env.minutes),
        weather: env.weather,
        speed: env.speed ?? 1,
        autoWeather: env.autoWeather !== false,
      });
    }
  };

  // Hiệu ứng nhấn chuột Pixel toàn cục (tự đổi sang ảnh _click.png khi giữ chuột trái/phải)
  useEffect(() => {
    const onDown = () => document.body.classList.add('is-mouse-down');
    const onUp = () => document.body.classList.remove('is-mouse-down');
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
      document.body.classList.remove('is-mouse-down');
    };
  }, []);

  // Khôi phục phiên đăng nhập từ JWT / LocalStorage + tải cấu hình cân bằng Live & kho từ vựng từ Server
  useEffect(() => {
    wordFarmApi.fetchLiveConfig().then(() => syncBroadcastFromLiveConfig()).catch(() => {});
    wordFarmApi.syncLiveVocabs().catch(() => {});
    wordFarmApi.restoreSession().then(s => {
      if (s) {
        setSnapshot(s);
        applyPlayerLocationFromSnapshot(s);
      }
      setBooting(false);
    });
  }, []);

  // Heartbeat mỗi 25s + lắng nghe sự kiện bị đá phiên (Single Session KickOld) & lưu Cloud trước khi đóng tab!
  useEffect(() => {
    const onKicked = (e) => {
      wordFarmApi.cancelCloudTimers();
      wordFarmApi.logout(true);
      soundFx.stopWeatherAmbience();
      soundFx.uiDenied();
      setBattleConfig(null);
      setActiveModal(null);
      setPestQuiz(null);
      setNpcDialogue(null);
      setNpcTradeNpc(null);
      setSnapshot(null);
      const msg = e?.detail?.message || 'Tài khoản này đã được đăng nhập ở thiết bị hoặc tab khác!';
      setToast(`⚠️ ${msg}`);
      setTimeout(() => { if (typeof window !== 'undefined') window.alert(`⚠️ ${msg}`); }, 60);
    };
    window.addEventListener('wf:session-kicked', onKicked);
    return () => window.removeEventListener('wf:session-kicked', onKicked);
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    const hbId = setInterval(() => {
      wordFarmApi.sendHeartbeat().catch(() => {});
    }, 25000);
    // Đồng bộ cấu hình giá / tỷ lệ / thông báo từ Server mỗi 10 giây để mọi người chơi thấy giá mới ngay lập tức!
    const cfgSyncId = setInterval(() => {
      wordFarmApi.fetchLiveConfig().then(() => syncBroadcastFromLiveConfig()).catch(() => {});
    }, 10000);
    // Tự động lưu vị trí + thời gian/thời tiết mỗi 8s để F5 không mất bất kỳ tiến trình nào!
    const autosaveId = setInterval(() => {
      const p = playerRef.current;
      wordFarmApi.saveWorldEnv(worldEnvRef.current);
      wordFarmApi.savePosition(p.x, p.y, p.facing, getCurrentMapZone()).catch(() => {});
    }, 8000);
    const onPageHide = () => {
      const p = playerRef.current;
      wordFarmApi.saveWorldEnv(worldEnvRef.current);
      wordFarmApi.flushCloudSave({ x: p.x, y: p.y, facing: p.facing, mapZone: getCurrentMapZone() });
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      clearInterval(hbId);
      clearInterval(cfgSyncId);
      clearInterval(autosaveId);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, [Boolean(snapshot)]);

  // Tự động kéo giá live mới nhất ngay khi mở Shop, Đài Gacha hoặc Cửa hàng NPC!
  useEffect(() => {
    if (activeModal === 'shop' || activeModal === 'gacha' || npcTradeNpc) {
      wordFarmApi.fetchLiveConfig().then(() => syncBroadcastFromLiveConfig()).catch(() => {});
    }
  }, [activeModal, npcTradeNpc]);

  // Cập nhật đếm ngược cây chín mỗi giây trên Nông Trại
  useEffect(() => {
    if (!snapshot || battleConfig) return;
    const id = setInterval(() => {
      setSnapshot(prev => {
        if (!prev) return prev;
        const plots = prev.plots.map(pl => {
          // CHỈ chạy thời gian mọc cây khi ĐÃ TƯỚI NƯỚC (isWatered === true)!
          if (pl.state === 'Growing' && pl.isWatered && pl.remainingSeconds > 0) {
            const rem = pl.remainingSeconds - 1;
            return { ...pl, remainingSeconds: rem, state: rem <= 0 ? 'Harvestable' : 'Growing' };
          }
          return pl;
        });
        return { ...prev, plots };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [Boolean(snapshot), Boolean(battleConfig)]);

  const findNearZone = () => {
    const p = playerRef.current;
    let best = null;
    let bestDist = Infinity;
    for (const z of INTERACT_ZONES) {
      const d = Math.hypot(p.x - z.x, p.y - z.y);
      if (d <= z.r + 0.55 && d < bestDist) {
        best = z;
        bestDist = d;
      }
    }
    return best;
  };

  // Tạo câu đố bắt sâu 4 đáp án — ƯU TIÊN CÁC TỪ LÀM SAI TRONG CHIẾN TRƯỜNG (NeedReview)!
  const openPestQuizForPlot = (plotIdx, snap) => {
    const reviewIds = snap.needReviewVocabIds || [];
    const reviewPool = vocab100.filter(w => reviewIds.includes(w.id));
    const fromBattleReview = reviewPool.length > 0;
    const pool = fromBattleReview ? reviewPool : vocab100;
    const targetWord = pool[Math.floor(Math.random() * pool.length)];

    // Chọn 3 đáp án nhiễu khác nhau + xáo trộn đủ 4 phương án A/B/C/D
    const distractors = vocab100
      .filter(w => w.id !== targetWord.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [targetWord, ...distractors].sort(() => Math.random() - 0.5);
    setPestQuiz({ plotIndex: plotIdx, wordObj: targetWord, options, wrongIds: [], fromBattleReview });
  };

  // Thực hiện hành động tương tác nông trại (Space / E hoặc Click trực tiếp lên ô đất / công trình!)
  const triggerFarmInteract = async (forcedPlotIdx = null) => {
    const snap = snapshotRef.current;
    if (!snap || activeModalRef.current || pestQuizRef.current || npcDialogueRef.current || npcTradeNpcRef.current || adminDashOpenRef.current || battleConfig) return;

    // 0. Nếu đang ở trong Nhà Chính -> hỗ trợ Đặt Nội Thất / Gỡ bằng Búa / Ra Cửa
    if (inHouseRef.current) {
      const heldSlot = snap.hotbarSlots?.[hotbarIdxRef.current];
      const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;
      const hover = houseHoverTileRef.current;

      // 0A. Cầm đồ nội thất -> đặt tại ô đang rê chuột (hoặc ô trước mặt nhân vật)
      if (heldMeta?.kind === 'decor') {
        const aim = (hover && hover.inside) ? hover : getHouseAimTile(playerRef.current);
        const check = canPlaceHouseDecor(heldMeta.decorKey, aim.col, aim.row, snap.houseDecor, playerRef.current, placeRotRef.current);
        if (!check.ok) {
          soundFx.hurt();
          setToast(`❌ ${check.reason}`);
          return;
        }
        try {
          const res = wordFarmApi.placeHouseDecor(heldMeta.decorKey, check.col, check.row, hotbarIdxRef.current, check.rot);
          setSnapshot(res.snapshot);
          soundFx.harvest();
          setToast(`🪑 Đã đặt ${res.spec.nameVi}!`);
        } catch (err) {
          soundFx.hurt();
          setToast(err.message || 'Không thể đặt nội thất!');
        }
        return;
      }

      // 0B. Cầm Búa Gỡ Đồ -> gỡ món nội thất tại ô đang rê chuột (hoặc ô trước mặt nhân vật)
      if (heldSlot?.id === 'tool:hammer') {
        const probe = (hover && hover.inside)
          ? { wx: hover.wx, wy: hover.wy }
          : (() => { const a = getHouseAimTile(playerRef.current); return { wx: a.col + 0.5, wy: a.row + 0.5 }; })();
        const target = findHouseDecorAt(probe.wx, probe.wy, snap.houseDecor);
        if (!target) {
          soundFx.uiDenied();
          setToast('🔨 Hãy nhắm chuột hoặc đứng sát món đồ nội thất cần gỡ!');
          return;
        }
        try {
          const res = wordFarmApi.removeHouseDecor(target.uid);
          setSnapshot(res.snapshot);
          soundFx.hammer();
          setToast(`🔨 Đã gỡ ${res.spec?.nameVi}${res.toChest ? ' (cất vào Rương vì túi đầy)' : ' về Túi 8 Ô'}!`);
        } catch (err) {
          soundFx.uiDenied();
          setToast(err.message || 'Không thể gỡ nội thất!');
        }
        return;
      }

      // 0C. Đứng gần cửa -> bấm [E]/[Space] để ra ngoài Nông Trại
      if (isNearHouseExit(playerRef.current)) {
        soundFx.doorClose();
        transitionZone(() => {
          inHouseRef.current = false;
          playerRef.current.x = HOUSE_EXIT_FARM.x;
          playerRef.current.y = HOUSE_EXIT_FARM.y;
          playerRef.current.facing = 'south';
          setInHouse(false);
        });
      }
      return;
    }

    // 0b. Nếu đang ở trong Khu Ma Thuật (tách biệt hoàn toàn bản đồ gốc)
    if (inMagicZoneRef.current) {
      const mz = findNearMagicZone(playerRef.current);
      if (!mz) return;
      if (mz.id === 'magic_exit') {
        soundFx.portal();
        playerRef.current.x = MAGIC_RETURN_FARM.x;
        playerRef.current.y = MAGIC_RETURN_FARM.y;
        playerRef.current.facing = 'north';
        setInMagicZone(false);
        setToast('🌿 Đã quay lại Nông Trại!');
      } else if (mz.id === 'magic_gacha') {
        soundFx.uiConfirm();
        setActiveModal('gacha');
        setToast('✨ Chào mừng đến Đài Triệu Hồi Cổ Vật (Gacha)!');
      }
      return;
    }

    // 0c. Nếu đang ở trong Làng Cổ Bên Sông
    if (inVillageRef.current) {
      const nearNpc = findNearVillageNpc(playerRef.current);
      if (nearNpc) {
        soundFx.npcTalk();
        keysRef.current.clear();
        playerRef.current.moving = false;
          const rec = wordFarmApi.recordNpcTalk(nearNpc.id);
        if (rec?.snapshot) setSnapshot(rec.snapshot);
        setNpcDialogue(buildNpcGreeting(nearNpc.id, worldEnvRef.current, rec?.snapshot?.npcRelations || snapshotRef.current?.npcRelations));
        completeTutorialStep('village');
        const qSnapNpc = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'npc_interact', 1);
        if (qSnapNpc) setSnapshot(qSnapNpc);
        return;
      }
      const vz = findNearVillageZone(playerRef.current);
      if (!vz) return;
      if (vz.id === 'village_flower') {
        soundFx.doorOpen();
        const hiepNpc = getVillageNpcById('hiep');
        if (hiepNpc) setNpcTradeNpc(hiepNpc);
        else setActiveModal('shop');
        setToast('🪑 Chào mừng đến Xưởng Chuyên Gia Đồng Nát (Nội Thất) của Hồng Hiệp!');
      } else if (vz.id === 'village_bakery') {
        soundFx.doorOpen();
        const khanhNpc = getVillageNpcById('khanh');
        if (khanhNpc) setNpcTradeNpc(khanhNpc);
        else setActiveModal('shop');
        setToast('🌱 Chào mừng đến Nhà Nhân Giống Siuuuu Cấp của Bảo Khanh!');
      } else if (vz.id === 'village_stall') {
        soundFx.doorOpen();
        const tuananhNpc = getVillageNpcById('tuananh');
        if (tuananhNpc) setNpcTradeNpc(tuananhNpc);
        else setActiveModal('shop');
        setToast('⚙️ Chào mừng đến Kho Nhà Ve Chai Chiến Thuật của Tuấn Anh!');
      } else if (vz.id === 'village_cafe') {
        soundFx.doorOpen();
        const trinhNpc = getVillageNpcById('trinh');
        if (trinhNpc) setNpcTradeNpc(trinhNpc);
        setToast('⭐ Chào mừng đến Sàn Trùm Môi Giới Ngôi Sao (Hero) của Phú Trình!');
      } else if (vz.id === 'village_mayor') {
        soundFx.bookOpen();
        setActiveModal('book');
        setToast('🏠 Nhà Trưởng Làng — Mở Sách Bách Khoa & Hồ Sơ!');
      } else if (vz.id === 'village_warehouse') {
        soundFx.doorOpen();
        const libNpc = getVillageNpcById('librarian');
        if (libNpc) setNpcTradeNpc(libNpc);
        setToast('🏛️ Nhà Kho Giám Định Cổ Vật — Thủ Thư Ngọc Chung!');
      } else if (vz.id === 'village_cottage') {
        soundFx.doorOpen();
        const maidNpc = getVillageNpcById('maid');
        if (maidNpc) setNpcTradeNpc(maidNpc);
        setToast('🐾 Trại Thú Cưng Bên Cầu — Quản Gia Khiêm!');
      } else if (vz.id === 'village_waterfall') {
        soundFx.doorOpen();
        const healerNpc = getVillageNpcById('healer');
        if (healerNpc) setNpcTradeNpc(healerNpc);
        setToast('🧪 Dược Phòng Ven Thác — Dược Sư Ngọc Như!');
      } else if (vz.id === 'village_cave') {
        soundFx.doorOpen();
        keysRef.current.clear();
        setAncientCaveMenuOpen(true);
      } else if (vz.id === 'village_pier_w' || vz.id === 'village_pier_e') {
        const nowMs = Date.now();
        if (nowMs - lastFishMsRef.current < 2200) {
          setToast('🎣 Đang thả câu... chờ một nhịp rồi giật cần tiếp nhé!');
          return;
        }
        lastFishMsRef.current = nowMs;
        soundFx.waterSplash();
        if (Math.random() < 0.55) {
          const pierPool = ['seashell', 'teddy_bear', 'music_box', 'snow_globe', 'key_brass', 'key_gem_blue', 'map_scroll', 'boba_matcha', 'boba_taro'];
          const drop = wordFarmApi.awardCollectible(pierPool);
          if (drop?.snapshot) {
            setSnapshot(drop.snapshot);
            setTimeout(() => soundFx.coinBuy(), 180);
            setToast(
              drop.isNew
                ? `🎣 Tuyệt vời! Câu được cổ vật MỚI: ${drop.item.nameVi} (📖 ${drop.item.vocabWord}: ${drop.item.vocabMeaning})!`
                : `🎣 Câu được ${drop.item.nameVi} (trùng → hoàn +${drop.refund}G)!`
            );
          }
        } else {
          const bonusG = 15 + Math.floor(Math.random() * 21);
          const s = wordFarmApi.devAddGold(bonusG);
          if (s) setSnapshot(s);
          setTimeout(() => soundFx.coinBuy(), 180);
          setToast(`🎣 Bạn câu được cá sông tươi bán ngay nhận +${bonusG}G!`);
        }
      }
      return;
    }

    // 1. Nếu không click trực tiếp ô đất -> kiểm tra đang đứng gần Nguồn Nước hoặc Nhà / Rương / Shop / Cổng Hang
    if (forcedPlotIdx === null) {
      const heldForWater = snap.hotbarSlots?.[hotbarIdxRef.current];
      const nearWater = isNearWaterSource(playerRef.current.x, playerRef.current.y);
      if (nearWater && wordFarmApi.refillWater && (heldForWater?.id === 'tool:water' || (snap.waterCharges ?? 8) < 8)) {
        const s = await wordFarmApi.refillWater();
        setSnapshot(s);
        soundFx.waterSplash();
        setToast(`💧 Đã múc đầy Bình Tưới (8/8 lượt) từ ${nearWater === 'fountain' ? 'Đài Nước giữa sân' : 'Ao Nước'}!`);
        return;
      }
      const zone = findNearZone();
      if (zone) {
        if (zone.id === 'house') {
          soundFx.doorOpen();
          transitionZone(() => {
            inHouseRef.current = true;
            playerRef.current.x = HOUSE_SPAWN.x;
            playerRef.current.y = HOUSE_SPAWN.y;
            playerRef.current.facing = 'north';
            setInHouse(true);
          });
          return;
        }
        if (zone.id === 'chest') {
          if (isVisitingFriendRef.current) {
            soundFx.uiDenied();
            setToast('🔒 Rương Gỗ là tài sản riêng của chủ nông trại!');
            return;
          }
          soundFx.chestOpen(); setActiveModal('chest');
        }
        if (zone.id === 'shop')  { soundFx.doorOpen(); setActiveModal('relic_cart'); }
        if (zone.id === 'cave')  { soundFx.uiConfirm(); setActiveModal('cave'); }
        return;
      }
    }

    // 2. Xác định ô đất mục tiêu (từ click trực tiếp, ô đỏ trước mặt, hoặc ngay dưới chân)
    let plotIdx = forcedPlotIdx !== null ? forcedPlotIdx : -1;
    if (plotIdx < 0) {
      const aim = getAimTile(playerRef.current);
      plotIdx = tileToPlotIndex(aim.col, aim.row);
    }
    if (plotIdx < 0) plotIdx = tileToPlotIndex(Math.floor(playerRef.current.x), Math.floor(playerRef.current.y));
    if (plotIdx < 0) { setToast('Hãy đi vào khu đất trồng trong vườn (hoặc bấm trực tiếp lên ô đất) để canh tác!'); return; }

    // BẢO VỆ TUYỆT ĐỐI TÀI NGUYÊN CÂY TRỒNG CỦA CHỦ MAP (KHÁCH KHÔNG ĐƯỢC THU HOẠCH / XỚI / GIEO / NHỔ!)
    if (isVisitingFriendRef.current) {
      const hostPlot = coopHostWorldRef.current.plots?.[plotIdx] || { state: 'Empty' };
      const heldGuest = snap.hotbarSlots?.[hotbarIdxRef.current];
      if (hostPlot.state === 'Harvestable') {
        soundFx.uiDenied();
        setToast('🔒 Chỉ chủ nông trại mới có thể thu hoạch cây trồng của họ!');
        return;
      }
      if (heldGuest?.id === 'tool:water' && hostPlot.state === 'Growing' && !hostPlot.isWatered) {
        soundFx.waterSplash();
        coopClient.helpWaterHostPlot(plotIdx);
        const qWater = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'coop_water', 1);
        if (qWater) setSnapshot(qWater);
        setToast('💧 Bạn đã tưới nước giúp bạn bè! (+1 Nhiệm vụ Co-op)');
        return;
      }
      soundFx.uiDenied();
      setToast('🔒 Chỉ chủ nông trại mới được canh tác tại đây! (Bạn có thể cầm Bình Tưới [2] để tưới giúp cây khô)');
      return;
    }

    const pl = snap.plots[plotIdx] || { plotIndex: plotIdx, state: 'Empty', cropKey: null, isWatered: false };
    const curSlotIdx = hotbarIdxRef.current;
    const heldSlot = snap.hotbarSlots?.[curSlotIdx];
    const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;

    // Nếu đang cầm Xẻng -> cho phép nhổ bỏ cây / dọn sạch ô đất (kể cả khi đang có sâu hoặc chín!)
    let action = '';
    let cropKey = null;
    if (heldSlot?.id === 'tool:shovel') {
      action = 'clear';
    } else if (pl.state === 'Pest') {
      openPestQuizForPlot(plotIdx, snap);
      return;
    } else if (pl.state === 'Harvestable') {
      action = 'harvest';
    } else if (!heldSlot || !heldMeta) {
      soundFx.hurt();
      setToast(`Ô số [${curSlotIdx + 1}] đang trống! Chọn Cuốc [1], Bình Tưới [2], Xẻng [3] hoặc Hạt giống.`);
      return;
    } else if (heldSlot.id === 'tool:hoe') {
      action = 'till';
    } else if (heldSlot.id === 'tool:water') {
      action = 'water';
    } else if (heldMeta.plantable) {
      action = 'plant';
      cropKey = heldMeta.cropKey;
    } else if (heldMeta.kind === 'crop') {
      soundFx.hurt();
      setToast(`${heldMeta.label} (QUẢ) dùng làm máu vào Hang hoặc bán — muốn trồng hãy mua/chọn gói HẠT ${heldMeta.label}!`);
      return;
    } else {
      soundFx.hurt();
      setToast(`${heldMeta.label} là vật phẩm chiến đấu! Hãy cất vào Rương gỗ cạnh nhà hoặc mang vào Hang.`);
      return;
    }

    try {
      const res = await wordFarmApi.interactPlot(plotIdx, action, cropKey, null, null, heldSlot?.id || null);
      let nextSnap = res.snapshot;
      const wNow = worldEnvRef.current?.weather;
      if ((wNow === 'rain' || wNow === 'storm') && (action === 'till' || action === 'plant')) {
        const rained = wordFarmApi.waterAllPlotsByRain?.();
        if (rained) nextSnap = rained;
      }
      setSnapshot(nextSnap);
      if (res.message) setToast(res.message);
      if (res.skipped) {
        soundFx.keyClick();
      } else if (action === 'till' || action === 'clear') soundFx.dig();
      else if (action === 'water') soundFx.waterSplash();
      else if (action === 'plant') soundFx.plantSeed();
      else soundFx.harvest();
      // Khi trồng cây hoặc thu hoạch xong -> Hiện khung học từ vựng mềm mại!
      if (res.learningWord) {
        setFarmVocabCard(res.learningWord);
      }
      if (action === 'till') {
        completeTutorialStep('till');
      } else if (action === 'plant') {
        completeTutorialStep('plant');
        if (wNow === 'rain' || wNow === 'storm') {
          setTimeout(() => completeTutorialStep('water'), 450);
        }
      } else if (action === 'water') {
        completeTutorialStep('water');
      } else if (action === 'harvest') {
        const qSnapHarv = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'harvest_crop', 1);
        if (qSnapHarv) setSnapshot(qSnapHarv);
      }
    } catch (err) {
      soundFx.uiDenied();
      setToast(err.message);
    }
  };

  // Khi trời đang mưa hoặc giông bão -> tự động làm ướt toàn bộ ô đất đã xới / đang trồng!
  useEffect(() => {
    if (!snapshot || battleConfig) return;
    if (hudEnv.weather === 'rain' || hudEnv.weather === 'storm') {
      const rained = wordFarmApi.waterAllPlotsByRain?.();
      if (rained) setSnapshot(rained);
    }
  }, [hudEnv.weather, Boolean(snapshot), Boolean(battleConfig)]);

  // Khóa hoàn toàn chuột phải (chặn menu ngữ cảnh trình duyệt trên toàn game)
  useEffect(() => {
    const blockContext = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const blockRightMouse = (e) => {
      if (e.button === 2) {
        e.preventDefault();
      }
    };
    window.addEventListener('contextmenu', blockContext, true);
    window.addEventListener('mousedown', blockRightMouse, true);
    return () => {
      window.removeEventListener('contextmenu', blockContext, true);
      window.removeEventListener('mousedown', blockRightMouse, true);
    };
  }, []);

  // Phím tắt toàn cục [F9] để bật/tắt bảng Dev Admin (CHỈ dành riêng cho tài khoản thaihiep!)
  useEffect(() => {
    if (!isDevAdminAccount) {
      setDevAdminOpen(false);
      return;
    }
    const onGlobalKey = (e) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setDevAdminOpen(o => !o);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [isDevAdminAccount]);

  // Bắt phím di chuyển bằng mã phím vật lý (e.code: KeyW/A/S/D & Arrow) — miễn nhiễm Unikey/Tiếng Việt, Shift, CapsLock, không bao giờ bị kẹt phím tự chạy!
  useEffect(() => {
    if (!snapshot || battleConfig || ancientCaveOpen) {
      keysRef.current.clear();
      return;
    }
    const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const clearKeys = () => {
      keysRef.current.clear();
      playerRef.current.moving = false;
    };

    const down = (e) => {
      if (e.target?.closest?.('.dev-admin-drawer') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) {
        return;
      }
      if (npcDialogueRef.current || npcTradeNpcRef.current || adminDashOpenRef.current) {
        return;
      }
      if (activeModalRef.current || pestQuizRef.current) {
        if (e.key === 'Escape' || (e.code === 'KeyE' && (activeModalRef.current === 'inventory' || activeModalRef.current === 'chest'))) {
          e.preventDefault();
          soundFx.uiCancel();
          setActiveModal(null);
          setPestQuiz(null);
          return;
        }
        if (pestQuizRef.current && /^[1-4]$/.test(e.key)) {
          const picked = pestQuizRef.current.options[Number(e.key) - 1];
          if (picked) handleChoosePestOption(picked);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        clearKeys();
        return;
      }

      if (e.key === 'Escape' && (placingCollectibleRef.current || colDrawerOpenRef.current)) {
        setPlacingCollectibleId(null);
        setColDrawerOpen(false);
        return;
      }

      if (MOVE_CODES.has(e.code)) {
        e.preventDefault();
        keysRef.current.add(e.code);
        return;
      }

      const k = (e.key || '').toLowerCase();
      if (/^(Digit|Numpad)[1-8]$/.test(e.code) || /^[1-8]$/.test(k)) {
        const slotNum = /^(Digit|Numpad)[1-8]$/.test(e.code) ? Number(e.code.slice(-1)) : Number(k);
        setHotbarIdx(slotNum - 1);
        soundFx.keyClick();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        soundFx.bagRustle();
        setActiveModal('inventory');
      } else if (e.code === 'Space' || e.code === 'KeyF') {
        e.preventDefault();
        triggerFarmInteract();
      } else if (e.code === 'KeyR' && inHouseRef.current) {
        e.preventDefault();
        rotateHeldDecor();
      } else if (e.code === 'KeyB' || k === 'b') { setActiveModal('book'); soundFx.bookOpen(); }
      else if (e.code === 'KeyI' || k === 'i') { setActiveModal('cave'); soundFx.uiConfirm(); }
      else if (e.code === 'KeyM' || k === 'm') { toggleSound(); }
    };

    const up = (e) => {
      if (MOVE_CODES.has(e.code)) {
        keysRef.current.delete(e.code);
      }
    };
    const onVisibility = () => { if (document.hidden) clearKeys(); };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', onVisibility);
      clearKeys();
    };
  }, [Boolean(snapshot), Boolean(battleConfig), ancientCaveOpen]);

  // Vòng lặp di chuyển 8 hướng & vẽ Nông Trại 60fps + lưu tọa độ về BackEnd
  useEffect(() => {
    if (!snapshot || battleConfig || ancientCaveOpen) return;
    let rafId;
    let lastTs = performance.now();
    let lastSave = performance.now();
    let lastClockSync = 0;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      advanceWorldEnv(worldEnvRef.current, dt, now);
      soundFx.updateWeatherAmbience(worldEnvRef.current, {
        inHouse: inHouseRef.current,
        inMagic: inMagicZoneRef.current,
        nowMs: now,
      });
      if (now - lastClockSync > 250) {
        lastClockSync = now;
        const env = worldEnvRef.current;
        setHudEnv({ day: env.day, minutes: Math.floor(env.minutes), weather: env.weather, speed: env.speed ?? 1, autoWeather: env.autoWeather !== false });
      }
      const ks = keysRef.current;
      let dx = 0, dy = 0;
      if (!activeModalRef.current && !pestQuizRef.current && !npcDialogueRef.current && !npcTradeNpcRef.current && !adminDashOpenRef.current && !sceneBusyRef.current) {
        if (ks.has('KeyW') || ks.has('ArrowUp'))    dy -= 1;
        if (ks.has('KeyS') || ks.has('ArrowDown'))  dy += 1;
        if (ks.has('KeyA') || ks.has('ArrowLeft'))  dx -= 1;
        if (ks.has('KeyD') || ks.has('ArrowRight')) dx += 1;
      }

      const p = playerRef.current;
      const inMagic = inMagicZoneRef.current;
      const insideHouse = inHouseRef.current;
      const insideVillage = inVillageRef.current;
      // Tự động đưa thanh 8 ô đồ lên trên khi nhân vật đi gần mép phía Nam (chuẩn Stardew Valley!)
      const nearSouth = !insideHouse && p.y >= (
        inMagic ? MAGIC_ROWS - 4.5 : (insideVillage ? VILLAGE_ROWS - 4.5 : MAP_ROWS - 4.5)
      );
      if (nearSouth !== hotbarAtTopRef.current) {
        hotbarAtTopRef.current = nearSouth;
        setHotbarAtTop(nearSouth);
      }
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const speed = activeCheatsRef.current?.speed ? 9.3 : 6.2; // Tốc độ đi bộ mượt qua 3 khu vực (SPEEDYGONZ x1.5!)
        if (insideHouse) {
          const decorList = snapshotRef.current?.houseDecor || [];
          const nx = Math.max(1.2, Math.min(HOUSE_COLS - 1.2, p.x + (dx / len) * speed * dt));
          const ny = Math.max(2.2, Math.min(HOUSE_ROWS - 0.6, p.y + (dy / len) * speed * dt));
          if (!isHouseBlocked(nx, ny, decorList)) { p.x = nx; p.y = ny; }
          else if (!isHouseBlocked(nx, p.y, decorList)) { p.x = nx; }
          else if (!isHouseBlocked(p.x, ny, decorList)) { p.y = ny; }
        } else if (inMagic) {
          const nx = Math.max(0.4, Math.min(MAGIC_COLS - 0.4, p.x + (dx / len) * speed * dt));
          const ny = Math.max(0.6, Math.min(MAGIC_ROWS - 0.5, p.y + (dy / len) * speed * dt));
          if (!isMagicBlocked(nx, ny)) { p.x = nx; p.y = ny; }
          else if (!isMagicBlocked(nx, p.y)) { p.x = nx; }
          else if (!isMagicBlocked(p.x, ny)) { p.y = ny; }
          if (p.y <= 1.6 && p.x >= 11.0 && p.x <= 15.0 && dy < 0) {
            soundFx.portal();
            transitionZone(() => {
              inMagicZoneRef.current = false;
              p.x = MAGIC_RETURN_FARM.x;
              p.y = MAGIC_RETURN_FARM.y;
              if (isFarmBlocked(p.x, p.y)) { p.x = 35.0; p.y = 16.5; }
              p.facing = 'north';
              setInMagicZone(false);
            });
          }
        } else if (insideVillage) {
          const nx = Math.max(0.5, Math.min(VILLAGE_COLS - 0.5, p.x + (dx / len) * speed * dt));
          const ny = Math.max(1.8, Math.min(VILLAGE_ROWS - 0.6, p.y + (dy / len) * speed * dt));
          if (!isVillageBlocked(nx, ny)) { p.x = nx; p.y = ny; }
          else if (!isVillageBlocked(nx, p.y)) { p.x = nx; }
          else if (!isVillageBlocked(p.x, ny)) { p.y = ny; }
          // Đi qua hết Cầu Gỗ phía Đông (x >= 34.9, y: 6.6..7.7) -> tự động quay về lối Tây Map Chính Nông Trại!
          if (p.x >= VILLAGE_COLS - 1.1 && p.y >= 6.6 && p.y <= 7.7 && dx > 0) {
            transitionZone(() => {
              inVillageRef.current = false;
              p.x = VILLAGE_RETURN_FARM.x;
              p.y = VILLAGE_RETURN_FARM.y;
              if (isFarmBlocked(p.x, p.y)) { p.x = 3.2; p.y = 12.6; }
              p.facing = 'east';
              setInVillage(false);
              setToast('🌿 Đã quay lại Nông Trại!');
            });
          }
        } else {
          const nx = Math.max(0.6, Math.min(MAP_COLS - 0.8, p.x + (dx / len) * speed * dt));
          const ny = Math.max(1.8, Math.min(MAP_ROWS - 0.7, p.y + (dy / len) * speed * dt));
          // Kiểm tra va chạm Ao nước & Vách đá (cho phép đi lên cầu tàu gỗ!)
          if (!isFarmBlocked(nx, ny)) { p.x = nx; p.y = ny; }
          else if (!isFarmBlocked(nx, p.y)) { p.x = nx; }
          else if (!isFarmBlocked(p.x, ny)) { p.y = ny; }
          // Đi thẳng sang mép Tây Nông Trại theo lối đá cuội (rows 11.2..14.0) -> tự động sang Làng Cổ Bên Sông!
          if (p.x <= 1.05 && p.y >= 11.2 && p.y <= 14.0 && dx < 0) {
            transitionZone(() => {
              inVillageRef.current = true;
              p.x = VILLAGE_SPAWN_EAST.x;
              p.y = VILLAGE_SPAWN_EAST.y;
              p.facing = 'west';
              setInVillage(true);
              setToast('🏘️ Chào mừng đến Làng Cổ Bên Sông!');
              triggerAreaTip('village_entry');
            });
          }
          // Đi thẳng xuống mép Nam dải cỏ giữa Cầu #2 và Cầu #3 (cols 32.5..37.5) -> tự động sang Khu Ma Thuật!
          if (p.y >= 22.6 && p.x >= 32.5 && p.x <= 37.5 && dy > 0) {
            soundFx.portal();
            transitionZone(() => {
              inMagicZoneRef.current = true;
              p.x = MAGIC_SPAWN.x;
              p.y = MAGIC_SPAWN.y;
              p.facing = 'south';
              setInMagicZone(true);
              triggerAreaTip('magic_entry');
            });
          }
        }
        p.moving = true;
        soundFx.step(insideHouse ? 'wood' : (inMagic ? 'stone' : 'grass'));
        if (dy < 0 && dx > 0) p.facing = 'north-east';
        else if (dy < 0 && dx < 0) p.facing = 'north-west';
        else if (dy > 0 && dx > 0) p.facing = 'south-east';
        else if (dy > 0 && dx < 0) p.facing = 'south-west';
        else if (dy < 0) p.facing = 'north';
        else if (dy > 0) p.facing = 'south';
        else if (dx > 0) p.facing = 'east';
        else if (dx < 0) p.facing = 'west';

        if (now - lastSave > 1200) {
          lastSave = now;
          wordFarmApi.savePosition(p.x, p.y, p.facing, getCurrentMapZone());
        }
        if (coopMembersRef.current.length > 1 && snapshotRef.current) {
          coopClient.sendPositionThrottled(
            getCurrentMapZone(), p.x, p.y, p.facing, true,
            snapshotRef.current.role, snapshotRef.current.activePet, snapshotRef.current.level
          );
        }
      } else {
        if (p.moving) {
          lastSave = now;
          wordFarmApi.savePosition(p.x, p.y, p.facing, getCurrentMapZone());
          if (coopMembersRef.current.length > 1 && snapshotRef.current) {
            coopClient.sendPositionThrottled(
              getCurrentMapZone(), p.x, p.y, p.facing, false,
              snapshotRef.current.role, snapshotRef.current.activePet, snapshotRef.current.level, true
            );
          }
        }
        p.moving = false;
      }

      stepRemotePlayers(dt);

      const cvs = farmCanvasRef.current;
      if (cvs && snapshotRef.current) {
        const rect = cvs.getBoundingClientRect();
        if (cvs.width !== Math.floor(rect.width) || cvs.height !== Math.floor(rect.height)) {
          cvs.width = Math.max(320, Math.floor(rect.width));
          cvs.height = Math.max(200, Math.floor(rect.height));
        }
        const curPetId = snapshotRef.current.activePet || null;
        if (inHouseRef.current) {
          const decorList = isVisitingFriendRef.current ? (coopHostWorldRef.current.decor || []) : (snapshotRef.current.houseDecor || []);
          const colList = isVisitingFriendRef.current ? (coopHostWorldRef.current.collectibles || []) : (snapshotRef.current.houseCollectibles || []);
          updateCompanionPet(dt, p, curPetId, 'house', (nx, ny) => isHouseBlocked(nx, ny, decorList));
          const heldSlot = snapshotRef.current.hotbarSlots?.[hotbarIdxRef.current];
          const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;
          renderHouseInteriorCanvas(cvs.getContext('2d'), cvs.width, cvs.height, {
            player: p,
            role: snapshotRef.current.role,
            worldEnv: worldEnvRef.current,
            houseDecor: decorList,
            houseCollectibles: colList,
            heldMeta,
            hoverTile: houseHoverTileRef.current,
            placeRot: placeRotRef.current,
            activePet: curPetId,
            placingCollectibleId: placingCollectibleRef.current,
          }, now);
        } else if (inMagicZoneRef.current) {
          updateCompanionPet(dt, p, curPetId, 'magic', isMagicBlocked);
          renderMagicSanctumCanvas(cvs.getContext('2d'), cvs.width, cvs.height, {
            player: p,
            role: snapshotRef.current.role,
            nearZone: findNearMagicZone(p),
            activePet: curPetId,
          }, now);
        } else if (inVillageRef.current) {
          const busyNpcId = npcDialogueRef.current?.npc?.id || npcTradeNpcRef.current?.id || null;
          updateVillageNpcs(dt, p, busyNpcId, worldEnvRef.current, isVillageBlocked);
          updateCompanionPet(dt, p, curPetId, 'village', isVillageBlocked);
          const tutCur = tutorialRef.current;
          const tutStep = tutCur?.active && !tutCur?.completed ? TUTORIAL_STEPS[tutCur.stepIndex] : null;
          const villageGuideTarget = tutStep?.villageTarget || null;
          renderVillageCanvas(cvs.getContext('2d'), cvs.width, cvs.height, {
            player: p,
            role: snapshotRef.current.role,
            worldEnv: worldEnvRef.current,
            nearZone: findNearVillageZone(p),
            nearNpc: findNearVillageNpc(p),
            talkingNpcId: busyNpcId,
            activePet: curPetId,
            guideTarget: villageGuideTarget,
          }, now);
        } else {
          updateCompanionPet(dt, p, curPetId, 'farm', isFarmBlocked);
          const nearFarmZone = findNearZone();
          if (nearFarmZone && !activeModalRef.current && !adminDashOpenRef.current) {
            triggerAreaTip(nearFarmZone.id);
          }
          const tutCur = tutorialRef.current;
          const tutStep = tutCur?.active && !tutCur?.completed ? TUTORIAL_STEPS[tutCur.stepIndex] : null;
          const farmGuideTarget = tutStep?.target?.scene === 'farm' ? tutStep.target : null;
          renderFarmCanvas(cvs.getContext('2d'), cvs.width, cvs.height, {
            player: p,
            plots: isVisitingFriendRef.current ? (coopHostWorldRef.current.plots || []) : snapshotRef.current.plots,
            role: snapshotRef.current.role,
            nearZone: nearFarmZone,
            worldEnv: worldEnvRef.current,
            activePet: curPetId,
            guideTarget: farmGuideTarget,
          }, now);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      soundFx.stopWeatherAmbience();
    };
  }, [Boolean(snapshot), Boolean(battleConfig), ancientCaveOpen]);

  // Xử lý chọn 1 trong 4 đáp án Trắc nghiệm Bắt Sâu
  const handleChoosePestOption = async (chosenWordObj) => {
    const pq = pestQuizRef.current;
    if (!pq) return;
    if (chosenWordObj.id !== pq.wordObj.id) {
      soundFx.uiDenied();
      setPestQuiz(prev => prev ? { ...prev, wrongIds: [...new Set([...prev.wrongIds, chosenWordObj.id])] } : null);
      setToast(`Chưa đúng! '${chosenWordObj.word}' là ${chosenWordObj.meaningVi}. Hãy chọn lại nhé!`);
      return;
    }
    const res = await wordFarmApi.interactPlot(pq.plotIndex, 'cure_pest', null, chosenWordObj.word, pq.wordObj.id);
    setSnapshot(res.snapshot);
    setToast(res.message);
    if (res.pestSolved) {
      soundFx.harvest();
      setFarmVocabCard(res.learningWord);
      setPestQuiz(null);
      wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'pest_cured', 1);
      const qSnapPest = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'vocab_correct', 1);
      if (qSnapPest) setSnapshot(qSnapPest);
    }
  };

  const handleCanvasMouseMove = (e) => {
    if (!inHouseRef.current) {
      houseHoverTileRef.current = null;
      return;
    }
    const cvs = farmCanvasRef.current;
    if (!cvs) return;
    houseHoverTileRef.current = screenToHouseTile(e.clientX, e.clientY, cvs);
  };

  // Click / Tap bằng chuột trên Canvas (hỗ trợ Đặt & Gỡ nội thất trong Nhà Chính + canh tác ngoài Nông Trại!)
  const handleFarmCanvasClick = (e) => {
    const cvs = farmCanvasRef.current;
    const snap = snapshotRef.current;
    if (!cvs || !snap) return;
    const p = playerRef.current;

    // 0. Xử lý click bên trong Nhà Chính (đặt đồ nội thất / dùng Búa gỡ đồ / ra cửa)
    if (inHouseRef.current) {
      if (isVisitingFriendRef.current) {
        soundFx.uiDenied();
        setToast('🔒 Bạn đang tham quan Nhà Chính của bạn bè (chế độ chỉ xem, không thể đặt/gỡ đồ)!');
        return;
      }
      const hit = screenToHouseTile(e.clientX, e.clientY, cvs);
      if (!hit || !hit.inside) return;
      houseHoverTileRef.current = hit;
      const heldSlot = snap.hotbarSlots?.[hotbarIdxRef.current];
      const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;

      // 0a. Nếu đang ở chế độ đặt Trưng Bày Cổ Vật Sưu Tập
      if (placingCollectibleRef.current) {
        const chk = canPlaceHouseCollectible(hit.col, hit.row, snap.houseCollectibles || [], p);
        if (!chk.ok) {
          soundFx.uiDenied();
          setToast(`❌ ${chk.reason}`);
          return;
        }
        try {
          const res = wordFarmApi.placeHouseCollectible(placingCollectibleRef.current, chk.col, chk.row);
          setSnapshot(res.snapshot);
          soundFx.equip();
          setToast(`🏆 Đã đặt trưng bày ${res.spec.nameVi} trong Nhà Chính!`);
          setPlacingCollectibleId(null);
        } catch (err) {
          soundFx.uiDenied();
          setToast(err.message || 'Không thể đặt cổ vật!');
        }
        return;
      }

      if (heldMeta?.kind === 'decor') {
        const check = canPlaceHouseDecor(heldMeta.decorKey, hit.col, hit.row, snap.houseDecor, p, placeRotRef.current);
        if (!check.ok) {
          soundFx.uiDenied();
          setToast(`❌ ${check.reason}`);
          return;
        }
        try {
          const res = wordFarmApi.placeHouseDecor(heldMeta.decorKey, check.col, check.row, hotbarIdxRef.current, check.rot);
          setSnapshot(res.snapshot);
          soundFx.equip();
          setToast(`🪑 Đã đặt ${res.spec.nameVi}!`);
        } catch (err) {
          soundFx.uiDenied();
          setToast(err.message || 'Không thể đặt nội thất!');
        }
        return;
      }

      if (heldSlot?.id === 'tool:hammer') {
        const targetCol = findHouseCollectibleAt(hit.wx, hit.wy, snap.houseCollectibles || []);
        if (targetCol) {
          try {
            const res = wordFarmApi.removeHouseCollectible(targetCol.uid);
            setSnapshot(res.snapshot);
            soundFx.hammer();
            setToast(`🔨 Đã thu hồi cổ vật trưng bày ${res.spec?.nameVi} về Bộ Sưu Tập!`);
          } catch (err) {
            soundFx.uiDenied();
            setToast(err.message || 'Không thể gỡ cổ vật!');
          }
          return;
        }
        const target = findHouseDecorAt(hit.wx, hit.wy, snap.houseDecor);
        if (!target) {
          soundFx.uiDenied();
          setToast('🔨 Hãy bấm trực tiếp lên món nội thất bạn muốn gỡ!');
          return;
        }
        try {
          const res = wordFarmApi.removeHouseDecor(target.uid);
          setSnapshot(res.snapshot);
          soundFx.hammer();
          setToast(`🔨 Đã gỡ ${res.spec?.nameVi}${res.toChest ? ' (cất vào Rương vì túi đầy)' : ' về Túi 8 Ô'}!`);
        } catch (err) {
          soundFx.uiDenied();
          setToast(err.message || 'Không thể gỡ nội thất!');
        }
        return;
      }

      // Không cầm Búa mà bấm trúng nội thất đã đặt -> nhắc cầm Búa!
      const clickedDecor = findHouseDecorAt(hit.wx, hit.wy, snap.houseDecor);
      if (clickedDecor) {
        soundFx.uiDenied();
        setToast(`🔨 Muốn gỡ "${clickedDecor.spec.nameVi}", bạn phải cầm Búa Gỡ Đồ trên thanh đồ!`);
        return;
      }
      // Bấm vào thú cưng trong nhà -> vuốt ve thả tim ♥!
      if (isClickOnCompanionPet(hit.wx, hit.wy, snap.activePet)) {
        const spec = triggerPetLove(snap.activePet);
        soundFx.petVoice(spec?.species || 'cat');
        if (spec) setToast(`🐾 Bạn đã vuốt ve ${spec.nameVi}! ${spec.cry}`);
      }
      return;
    }

    if (inVillageRef.current) {
      if (npcDialogueRef.current || npcTradeNpcRef.current) return;
      const hitV = screenToVillageWorld(e.clientX, e.clientY, cvs, p);
      if (isClickOnCompanionPet(hitV.wx, hitV.wy, snap.activePet)) {
        const spec = triggerPetLove(snap.activePet);
        soundFx.petVoice(spec?.species || 'cat');
        if (spec) setToast(`🐾 ${spec.nameVi} vẫy đuôi vui vẻ! ${spec.cry}`);
        return;
      }
      const clickedNpc = findVillageNpcAtWorld(hitV.wx, hitV.wy);
      if (clickedNpc) {
        const dist = Math.hypot(p.x - clickedNpc.x, p.y - clickedNpc.y);
        if (dist <= 4.5) {
          soundFx.npcTalk();
          keysRef.current.clear();
          p.moving = false;
          const rec = wordFarmApi.recordNpcTalk(clickedNpc.id);
          if (rec?.snapshot) setSnapshot(rec.snapshot);
          setNpcDialogue(buildNpcGreeting(clickedNpc.id, worldEnvRef.current, rec?.snapshot?.npcRelations || snapshotRef.current?.npcRelations));
          completeTutorialStep('village');
        } else {
          setToast(`💬 Hãy đi lại gần ${clickedNpc.def.name} hơn để nói chuyện!`);
        }
      }
      return;
    }

    if (inMagicZoneRef.current) {
      const mz = findNearMagicZone(p);
      if (mz?.id === 'magic_gacha') {
        soundFx.uiConfirm();
        setActiveModal('gacha');
        setToast('✨ Chào mừng đến Đài Triệu Hồi Cổ Vật (Gacha)!');
      } else if (mz?.id === 'magic_exit') {
        soundFx.portal();
        p.x = MAGIC_RETURN_FARM.x;
        p.y = MAGIC_RETURN_FARM.y;
        p.facing = 'north';
        setInMagicZone(false);
        setToast('🌿 Đã quay lại Nông Trại!');
      } else {
        setToast('✨ Hãy đi lại sát Đài Triệu Hồi Gacha rồi bấm chuột trái hoặc [F] để quay nhé!');
      }
      return;
    }
    const hit = screenToFarmWorld(e.clientX, e.clientY, cvs, p);

    // 0b. Click trực tiếp vào thú cưng đang đi theo ở Nông Trại -> vuốt ve thả tim ♥!
    if (isClickOnCompanionPet(hit.wx, hit.wy, snap.activePet)) {
      const spec = triggerPetLove(snap.activePet);
      soundFx.harvest();
      if (spec) setToast(`🐾 Bạn đã vuốt ve ${spec.nameVi}! ${spec.cry}`);
      return;
    }

    // 1. Nếu click vào 1 trong 16 ô đất 4x4 -> cho thao tác thoải mái khi đứng trong phạm vi <= 2.45 ô!
    const clickedPlot = tileToPlotIndex(hit.col, hit.row);
    if (clickedPlot >= 0) {
      const center = plotIndexToCenter(clickedPlot);
      const dist = Math.hypot(p.x - center.x, p.y - center.y);
      if (dist > 2.45) {
        soundFx.uiDenied();
        setToast('🚶 Hãy đi lại gần ô đất hơn một chút để cuốc đất / gieo hạt / tưới cây!');
        return;
      }
      triggerFarmInteract(clickedPlot);
      return;
    }

    // 2. Nếu click vào Quầy Shop / Nhà Chính / Rương Gỗ / Cổng Hang -> BẮT BUỘC Hero đang đứng sát điểm đó!
    const clickedZone = INTERACT_ZONES.find(z => {
      const dy = z.id === 'chest' ? 0.65 : 1.4;
      const rad = z.id === 'chest' ? 1.2 : 1.75;
      return Math.hypot(hit.wx - z.x, hit.wy - (z.y - dy)) <= rad;
    });
    if (clickedZone) {
      const distToZone = Math.hypot(p.x - clickedZone.x, p.y - clickedZone.y);
      if (distToZone > clickedZone.r + 0.1) {
        soundFx.hurt();
        const zoneName = clickedZone.id === 'shop' ? 'Xe Bán Vật Phẩm' : (clickedZone.id === 'house' ? 'Nhà Chính' : (clickedZone.id === 'chest' ? 'Nhà Kho' : 'Cổng Hang'));
        setToast(`Bạn đang đứng quá xa! Hãy di chuyển lại sát ${zoneName} mới tương tác được.`);
        return;
      }
      soundFx.keyClick();
      if (clickedZone.id === 'shop') setActiveModal('relic_cart');
      if (clickedZone.id === 'house') {
        soundFx.doorOpen();
        transitionZone(() => {
          inHouseRef.current = true;
          playerRef.current.x = HOUSE_SPAWN.x;
          playerRef.current.y = HOUSE_SPAWN.y;
          playerRef.current.facing = 'north';
          setInHouse(true);
        });
      }
      if (clickedZone.id === 'chest') {
        if (isVisitingFriendRef.current) {
          soundFx.uiDenied();
          setToast('🔒 Rương Gỗ là tài sản riêng của chủ nông trại!');
          return;
        }
        setActiveModal('chest');
      }
      if (clickedZone.id === 'cave') setActiveModal('cave');
      return;
    }

    // 3. Nếu click vào Đài Nước / Ao Nước khi đang cầm Bình Tưới -> chỉ múc nước khi CẢ chuột lẫn nhân vật đều gần nguồn nước!
    if (isClickOnWaterSource(hit.wx, hit.wy)) {
      if (!isNearWaterSource(p.x, p.y)) {
        soundFx.hurt();
        setToast('Hãy di chuyển lại gần Đài Nước / Ao Nước mới múc nước được!');
        return;
      }
      triggerFarmInteract(null);
      return;
    }
    // Click ra khoảng trống xa công trình/ô đất -> KHÔNG tự tương tác!
  };

  // Chuyển cảnh mượt 2 pha (pixelfx) khi VÀO TRẬN (Nông Trại -> Hang Động)
  const enterBattleWithTransition = (stageNum, loadoutCrops, activeBagCodes, coopBattleRoom = null) => {
    if (transitionLockRef.current) return;
    completeTutorialStep('cave');
    transitionLockRef.current = true;
    const isBossStage = stageNum === 7 || stageNum === 10;
    soundFx.attack();
    setActiveModal(null);
    setPestQuiz(null);
    setSceneTransition({
      kind: 'enter',
      title: coopBattleRoom
        ? `🤝 HANG ĐỘNG CO-OP (${coopBattleRoom.participants?.length || 2} NGƯỜI) — MÀN ${stageNum}`
        : (isBossStage ? `⚔️ TIẾN VÀO HANG BOSS — MÀN ${stageNum}` : `⚔️ TIẾN VÀO HANG — MÀN ${stageNum}`),
      subtitle: coopBattleRoom
        ? `HP Quái x${Number(coopBattleRoom.hpMultiplier || 1).toFixed(1)} • Đánh theo lượt lần lượt từng người!`
        : (isBossStage ? 'Cảnh báo: Chủng loài Boss đang chờ phía trước!' : 'Chuẩn bị ghép từ & tung chiêu!'),
      fxImg: isBossStage ? '/assets/Effect/Combat/Transitions/star-iris.png' : '/assets/Effect/Combat/Transitions/slash-wipe.png',
      fxJson: isBossStage ? '/assets/Effect/Combat/Transitions/star-iris.json' : '/assets/Effect/Combat/Transitions/slash-wipe.json',
      color: isBossStage ? '#fb923c' : '#fde047',
      key: Date.now(),
    });
    // Đổi sang màn Võ Đài đúng khoảnh khắc hiệu ứng khép kín & tắt ngay banner để không đè lên popup QUÁI MỚI!
    setTimeout(() => {
      setBattleConfig({
        stageNumber: stageNum,
        loadoutCrops: [...loadoutCrops],
        activeBagCodes: [...(activeBagCodes || [])],
        coopBattle: coopBattleRoom || null,
        runKey: Date.now(),
      });
      setSceneTransition(null);
      transitionLockRef.current = false;
    }, 640);
  };

  // Chuyển cảnh mượt 2 pha (pixelfx iris) khi RA KHỎI TRẬN (Hang Động -> Nông Trại)
  const exitBattleWithTransition = (reason = 'exit') => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    if (reason === 'victory') soundFx.harvest();
    else soundFx.keyClick();
    setSceneTransition({
      kind: 'exit',
      title: reason === 'victory'
        ? '🏆 KHẢI HOÀN VỀ NÔNG TRẠI!'
        : (reason === 'defeat' ? '🏡 RÚT VỀ HỒI PHỤC...' : '🏡 TRỞ VỀ NÔNG TRẠI...'),
      subtitle: reason === 'victory'
        ? 'Thu hoạch thêm nông sản & nâng cấp đội hình!'
        : 'Trồng thêm quả máu & chuẩn bị cho lần chinh phục tiếp theo!',
      fxImg: '/assets/Effect/Combat/Transitions/iris.png',
      fxJson: '/assets/Effect/Combat/Transitions/iris.json',
      color: reason === 'victory' ? '#4ade80' : '#fde047',
      key: Date.now(),
    });
    // Trả về Nông Trại đúng khoảnh khắc vòng tròn iris khép kín (520ms)
    setTimeout(() => {
      setBattleConfig(null);
      if (reason === 'safe') setToast('[DEV] Đã thoát trận an toàn (không mất nông sản)!');
    }, 520);
    setTimeout(() => {
      setSceneTransition(null);
      transitionLockRef.current = false;
    }, 1280);
  };

  const handleDevJumpStage = (stageNum) => {
    const s = wordFarmApi.devEnsureBattleLoadout() || snapshotRef.current;
    if (!s) return;
    setSnapshot(s);
    enterBattleWithTransition(stageNum, s.loadoutCrops, s.activeBagItems || []);
  };

  const handleDevResetBattle = () => {
    setBattleConfig(prev => (prev ? { ...prev, runKey: Date.now() } : prev));
    soundFx.keyClick();
  };

  const handleDevSafeExitBattle = () => {
    exitBattleWithTransition('safe');
  };

  const handleDevRoleChange = (roleId) => {
    const s = wordFarmApi.devSetRole(roleId);
    if (s) {
      setSnapshot(s);
      setToast(`[DEV] Đã đổi chức vụ sang ${ROLES[roleId]?.nameVi || roleId}!`);
      soundFx.keyClick();
    }
  };

  const handleDevTeleport = ({ scene, x, y, facing = 'south', label }) => {
    const targetScene = (scene === 'house' || scene === 'magic' || scene === 'village') ? scene : 'farm';
    const maxX = targetScene === 'house'
      ? HOUSE_COLS - 1.2
      : targetScene === 'magic'
        ? MAGIC_COLS - 0.5
        : targetScene === 'village'
          ? VILLAGE_COLS - 0.5
          : MAP_COLS - 0.8;
    const maxY = targetScene === 'house'
      ? HOUSE_ROWS - 0.8
      : targetScene === 'magic'
        ? MAGIC_ROWS - 0.5
        : targetScene === 'village'
          ? VILLAGE_ROWS - 0.6
          : MAP_ROWS - 0.8;
    const tx = Math.max(0.5, Math.min(maxX, Number(x) || 1));
    const ty = Math.max(0.6, Math.min(maxY, Number(y) || 1));

    const applyTeleport = () => {
      setBattleConfig(null);
      setActiveModal(null);
      const toHouse = targetScene === 'house';
      const toMagic = targetScene === 'magic';
      const toVillage = targetScene === 'village';
      inHouseRef.current = toHouse;
      inMagicZoneRef.current = toMagic;
      inVillageRef.current = toVillage;
      setInHouse(toHouse);
      setInMagicZone(toMagic);
      setInVillage(toVillage);
      playerRef.current.x = tx;
      playerRef.current.y = ty;
      playerRef.current.facing = facing || 'south';
      playerRef.current.moving = false;
      soundFx.keyClick();
      setToast(`🧭 [DEV] Dịch chuyển → ${label || `${targetScene} (${tx.toFixed(1)}, ${ty.toFixed(1)})`}`);
    };

    const currentScene = inHouseRef.current ? 'house' : inMagicZoneRef.current ? 'magic' : inVillageRef.current ? 'village' : 'farm';
    if (currentScene !== targetScene || battleConfig) {
      transitionZone(applyTeleport);
    } else {
      applyTeleport();
    }
  };

  const handleDevFarmAction = (action, payload) => {
    let s = null;
    let msg = '';
    if (action === 'addGold') { s = wordFarmApi.devAddGold(payload); msg = `[DEV] +${payload}G!`; }
    else if (action === 'setGold') { s = wordFarmApi.devSetGold(payload); msg = `[DEV] Đặt vàng = ${payload}G!`; }
    else if (action === 'unlockAll') { s = wordFarmApi.devUnlockAll(); msg = `[DEV] Đã mở khóa 25/25 Màn, ${Object.keys(ROLES).length} Role & ${Object.keys(MONSTER_DEFS).length} Quái!`; }
    else if (action === 'refillInventory') { s = wordFarmApi.devRefillFullInventory(); msg = '[DEV] Đã bơm full Kho, Hotbar & Túi Hang!'; }
    else if (action === 'instantGrow') { s = wordFarmApi.devInstantGrowAll(); msg = '[DEV] Toàn bộ cây đã chín sẵn sàng thu hoạch!'; }
    else if (action === 'spawnPest') { s = wordFarmApi.devSpawnPest(); msg = '[DEV] Đã tạo sâu bệnh trên 1 ô đất để test Quiz!'; }
    else if (action === 'resetPlots') { s = wordFarmApi.devResetFarmPlots(); msg = '[DEV] Đã dọn trống 16 ô đất!'; }
    else if (action === 'giveAllDecor') { s = wordFarmApi.devGiveAllDecor(); msg = '[DEV] Đã bơm Búa Gỡ Đồ + 5 cái mỗi món Nội Thất vào Rương!'; }
    else if (action === 'clearHouseDecor') { s = wordFarmApi.clearAllHouseDecor(); msg = '[DEV] Đã thu hồi toàn bộ nội thất trong Nhà Chính về Rương!'; }
    else if (action === 'resetTestFull') {
      s = wordFarmApi.devResetAccount('thaihiep');
      setBattleConfig(null);
      setActiveModal(null);
      msg = '[DEV] Đã Reset tài khoản thaihiep về trạng thái Full Đồ!';
    } else if (action === 'resetNewbie') {
      s = wordFarmApi.devResetAccount('newbie');
      setBattleConfig(null);
      setActiveModal(null);
      msg = '[DEV] Đã Reset tài khoản về Tân Thủ (Lv.1)!';
    }
    if (s) {
      setSnapshot(s);
      setToast(msg);
      soundFx.harvest();
    }
  };

  // ==================== HỆ THỐNG MÃ CHEAT KIỂU GTA 5 & HIỆU ỨNG CO-OP MAP ====================
  const triggerVisualCheatOverlay = (type, label = '', actorName = '') => {
    const key = Date.now();
    setCheatFxOverlay({ type, label, actorName, key });
    setTimeout(() => {
      setCheatFxOverlay(cur => (cur && cur.key === key ? null : cur));
    }, 6500);
  };

  useEffect(() => {
    const offFx = coopClient.on('CoopMapCheatFx', (ev) => {
      if (!ev?.fxCode) return;
      soundFx.uiConfirm();
      if (ev.fxCode === 'PIXELPARTY') triggerVisualCheatOverlay('party_fx', 'PIXELPARTY 🎆', ev.actorDisplayName);
      else if (ev.fxCode === 'CATRAIN') triggerVisualCheatOverlay('cat_rain', 'CATRAIN 🐱', ev.actorDisplayName);
      else if (ev.fxCode === 'GOLDRAIN') triggerVisualCheatOverlay('gold_rain', 'GOLDRAIN 🪙', ev.actorDisplayName);
    });
    return () => offFx?.();
  }, []);

  const handleActivateCheat = async (rawCode, bannerFn) => {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code || !snapshot) return;
    const scope = ancientCaveOpen
      ? 'ancient_cave'
      : (trainingRoomOpen ? 'sandbox' : (coopMembers.length > 1 ? 'coop' : 'village'));
    try {
      const { data } = await apiClient.post('/api/cheats/activate', { code, scope });
      soundFx.uiConfirm();
      const eff = data.effectType;
      const env = worldEnvRef.current;

      if (eff === 'gold_heal' || eff === 'farm_grow' || eff === 'starter_bag') {
        const updatedSnap = wordFarmApi.applyVerifiedCheatEffect(eff, data.rewardGold || 0);
        if (updatedSnap) setSnapshot(updatedSnap);
      } else if (eff === 'weather_rain') {
        env.weather = 'rain';
        const rained = wordFarmApi.waterAllPlotsByRain?.();
        if (rained) setSnapshot(rained);
        setHudEnv(h => ({ ...h, weather: 'rain' }));
      } else if (eff === 'weather_sun') {
        env.weather = 'clear';
        setHudEnv(h => ({ ...h, weather: 'clear' }));
      } else if (eff === 'weather_night') {
        env.minutes = 21 * 60 + 30;
        setHudEnv(h => ({ ...h, minutes: env.minutes }));
      } else if (eff === 'speed') {
        setActiveCheats(c => ({ ...c, speed: true }));
        setTimeout(() => setActiveCheats(c => ({ ...c, speed: false })), 10 * 60 * 1000);
      } else if (eff === 'moonjump') {
        setActiveCheats(c => ({ ...c, moonjump: !c.moonjump }));
      } else if (eff === 'big_head') {
        setActiveCheats(c => ({ ...c, bigHead: !c.bigHead, tinyHero: false }));
      } else if (eff === 'tiny_hero') {
        setActiveCheats(c => ({ ...c, tinyHero: !c.tinyHero, bigHead: false }));
      } else if (eff === 'konami') {
        setActiveCheats(c => ({ ...c, konami: !c.konami }));
        triggerVisualCheatOverlay('party_fx', 'KONAMI CODE 🌈', snapshot.displayName || snapshot.username);
      } else if (eff === 'cat_rain') {
        triggerVisualCheatOverlay('cat_rain', 'CATRAIN 🐱');
        if (coopConnected) coopClient.broadcastMapCheatFx('CATRAIN', 'Mưa Mèo & Cún');
      } else if (eff === 'gold_rain') {
        triggerVisualCheatOverlay('gold_rain', 'GOLDRAIN 🪙');
        if (coopConnected) coopClient.broadcastMapCheatFx('GOLDRAIN', 'Mưa Xu Vàng');
      } else if (eff === 'party_fx') {
        triggerVisualCheatOverlay('party_fx', 'PIXELPARTY 🎆');
        if (coopConnected) coopClient.broadcastMapCheatFx('PIXELPARTY', 'Tiệc Pháo Hoa');
      } else if (eff === 'ulti_full' && battleControllerRef.current?.fillUlt) {
        battleControllerRef.current.fillUlt();
      } else if (eff === 'god_mode' && battleControllerRef.current?.healFull) {
        battleControllerRef.current.healFull();
      }

      const warn = data.markedUsedCheat ? ' ⚠️ Tài khoản đã gắn cờ UsedCheat (không tính BXH).' : '';
      (bannerFn || showCheatBanner)?.(data.title || code, `${data.description || ''}${warn}`, false);
    } catch (err) {
      soundFx.uiDenied();
      const msg = err?.response?.data?.detail || toUserFriendlyError(err, 'Không thể kích hoạt mã cheat!');
      (bannerFn || showCheatBanner)?.(code, msg, true);
    }
  };

  const {
    consoleOpen: cheatConsoleOpen,
    setConsoleOpen: setCheatConsoleOpen,
    banner: cheatBanner,
    showCheatBanner,
  } = useCheatInput({
    enabled: Boolean(snapshot) && !adminDashOpen,
    onTriggerCode: (code, bannerFn) => handleActivateCheat(code, bannerFn),
  });

  if (booting) return <div className="game-viewport" style={{ alignItems: 'center', justifyContent: 'center', color: '#f6dfba' }}>Đang tải Word Farm Pixel 2D...</div>;

  return (
    <div className="game-viewport">
      {/* TỰ NHẬN DIỆN ĐIỆN THOẠI: BẮT XOAY NGANG & BẬT TOÀN MÀN HÌNH (CẢ WEB CHÍNH & HANG CỔ PHÍA BẮC) */}
      <MobileLandscapeGate inAncientCave={ancientCaveOpen || trainingRoomOpen} />

      {/* MÀN HÌNH ĐĂNG NHẬP / ĐĂNG KÝ 100% PIXEL */}
      {!snapshot && (
        <AuthPixelModal
          onSuccess={(s, meta) => {
            setSnapshot(s);
            const uKey = `wf_guide_seen_${String(s?.username || '').toLowerCase()}`;
            const isFreshNewbie = (s?.level ?? 1) <= 1 && (s?.unlockedStage ?? 1) <= 1 && !localStorage.getItem(uKey);
            if (meta?.isNewAccount) {
              // Chuẩn Stardew Valley: Tài khoản mới tạo luôn thức dậy ngay trong Nhà Chính cạnh Giường Đôi Đỏ!
              applyPlayerLocationFromSnapshot({ ...s, mapZone: 'house', posX: 3.5, posY: 6.2, facing: 'south' });
              wordFarmApi.savePosition(3.5, 6.2, 'south', 'house');
            } else {
              applyPlayerLocationFromSnapshot(s);
            }
            if (meta?.isNewAccount || isFreshNewbie) {
              setGuideIsWelcome(true);
              setGuideOpen(true);
            }
          }}
        />
      )}

      {/* MÀN HÌNH SÂN KHẤU CHIẾN ĐẤU 10 MÀN MULTI-WAVE */}
      {snapshot && battleConfig && (
        <BattleStageView
          key={battleConfig.runKey || battleConfig.stageNumber}
          snapshot={snapshot}
          stageNumber={battleConfig.stageNumber}
          loadoutCrops={battleConfig.loadoutCrops}
          activeBagCodes={battleConfig.activeBagCodes}
          coopBattle={battleConfig.coopBattle}
          myUserId={coopMyUserId}
          devControllerRef={isDevAdminAccount ? battleControllerRef : null}
          onMarkSeen={(code) => {
            wordFarmApi.markMonsterSeen(code);
            setSnapshot(prev => ({ ...prev, seenMonsters: [...new Set([...prev.seenMonsters, code])] }));
          }}
          onMarkEffectsSeen={(keys) => {
            wordFarmApi.markEffectsSeen(keys);
            setSnapshot(prev => (prev ? { ...prev, seenEffects: [...new Set([...(prev.seenEffects || []), ...keys])] } : prev));
          }}
          onConsumeItem={async (code) => {
            const s = await wordFarmApi.consumeCombatItem(code);
            setSnapshot(s);
          }}
          onCompleteBattle={async (payload) => {
            let s = await wordFarmApi.completeBattle(payload);
            const correctWords = (payload?.practicedWords || []).filter(w => w.isCorrect).length;
            if (correctWords > 0) {
              const qs1 = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'vocab_correct', correctWords);
              if (qs1) s = qs1;
            }
            if (payload?.victory) {
              const qs2 = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'battle_win', 1);
              if (qs2) s = qs2;
              const isBoss = [15, 20, 22, 23, 24, 25].includes(payload.stageNumber);
              if (isBoss || Math.random() < (LIVE_GAME_CONFIG.rates?.caveCollectibleDropChance ?? 0.65)) {
                const cavePool = isBoss
                  ? ['cluster_green', 'crystal_orb', 'floating_spellbook', 'diary_locked', 'rune_tablet', 'golden_trophy', 'snow_globe', 'cheese_blue']
                  : ['shard_blue', 'shard_red', 'cluster_green', 'crystal_orb', 'key_brass', 'key_gem_blue', 'map_scroll', 'diary_locked'];
                const drop = wordFarmApi.awardCollectible(cavePool);
                if (drop?.snapshot) {
                  s = drop.snapshot;
                  setToast(
                    drop.isNew
                      ? `🏆 Chiến lợi phẩm Hang Động! Nhận cổ vật MỚI: ${drop.item.nameVi} (đã vào ${drop.toChest ? 'Rương Gỗ' : 'Túi Đồ'})!`
                      : `🏆 Rớt ${drop.item.nameVi} (đã vào ${drop.toChest ? 'Rương Gỗ' : 'Túi Đồ'} — mang ra Xe Rừng bán hoặc sưu tầm)!`
                  );
                }
              }
            }
            setSnapshot(s);
          }}
          onRetreat={(reason) => exitBattleWithTransition(reason || 'exit')}
        />
      )}

      {/* MÀN HÌNH NÔNG TRẠI 2.5D ZOOM STARDEW */}
      {snapshot && !battleConfig && (
        <>
          <canvas
            ref={farmCanvasRef}
            onClick={handleFarmCanvasClick}
            onContextMenu={(e) => e.preventDefault()}
            onMouseMove={handleCanvasMouseMove}
            onMouseLeave={() => { houseHoverTileRef.current = null; }}
            style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          />

          {/* NÚT MỞ NHANH KHO NỘI THẤT, MUA NỘI THẤT & XOAY ĐỒ [R] KHI ĐANG TRANG TRÍ TRONG NHÀ */}
          {inHouse && (() => {
            const heldSlot = snapshot.hotbarSlots?.[hotbarIdx];
            const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;
            const holdingDecor = heldMeta?.kind === 'decor' && heldMeta.decor;
            const ori = holdingDecor ? getDecorOrientation(heldMeta.decor, placeRot) : null;
            return (
              <div style={{ position: 'absolute', bottom: '0.9rem', left: '0.9rem', display: 'flex', gap: '0.45rem', zIndex: 25, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="px-btn px-btn--gold px-btn--sm"
                  onClick={() => { soundFx.keyClick(); setActiveModal('chest'); }}
                  title="Mở Rương Đồ để lấy Búa Gỡ Đồ & các món nội thất ra thanh 8 ô"
                >
                  📦 RƯƠNG NỘI THẤT
                </button>
                <button
                  type="button"
                  className="px-btn px-btn--blue px-btn--sm"
                  onClick={() => { soundFx.keyClick(); setActiveModal('shop'); }}
                  title="Mở Chợ Quê mua thêm đồ trang trí nhà"
                >
                  🪑 MUA NỘI THẤT
                </button>
                <button
                  type="button"
                  className={`px-btn px-btn--sm ${colDrawerOpen || placingCollectibleId ? 'px-btn--gold' : 'px-btn--wood'}`}
                  onClick={() => { soundFx.keyClick(); setColDrawerOpen(o => !o); }}
                  title="Chọn cổ vật đã sưu tập để đặt trưng bày trên bệ hoặc mặt bàn trong nhà"
                >
                  🏆 TRƯNG BÀY ({Object.keys(snapshot.collectibles || {}).length}/20)
                </button>
                {placingCollectibleId && COLLECTIBLE_MAP[placingCollectibleId] && (
                  <button
                    type="button"
                    className="px-btn px-btn--red px-btn--sm"
                    onClick={() => { soundFx.keyClick(); setPlacingCollectibleId(null); }}
                  >
                    ✕ HỦY ĐẶT: {COLLECTIBLE_MAP[placingCollectibleId].nameVi}
                  </button>
                )}
                {holdingDecor && ori && (
                  <button
                    type="button"
                    className="px-btn px-btn--sm"
                    onClick={rotateHeldDecor}
                    title="Xoay hướng món nội thất đang cầm (Phím tắt: R)"
                  >
                    🔄 XOAY [R]: {ori.dirLabel}
                  </button>
                )}
              </div>
            );
          })()}

          {/* KHAY CHỌN CỔ VẬT ĐỂ TRƯNG BÀY TRONG NHÀ CHÍNH */}
          {inHouse && colDrawerOpen && (() => {
            const ownedMap = snapshot.collectibles || {};
            const ownedList = COLLECTIBLES.filter(c => (ownedMap[c.id] || 0) > 0);
            const placedIds = new Set((snapshot.houseCollectibles || []).map(x => x.itemId));
            return (
              <div className="house-col-drawer">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.64rem', color: '#fde047' }}>
                    🏆 CHỌN CỔ VẬT TRƯNG BÀY TRONG NHÀ ({ownedList.length}/20)
                  </strong>
                  <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={() => setColDrawerOpen(false)}>✕</button>
                </div>
                {ownedList.length === 0 ? (
                  <div style={{ fontSize: '0.88rem', color: '#e2e8f0', padding: '0.4rem 0' }}>
                    Chưa có cổ vật nào! Hãy quay Gacha ở <strong>Đền Cổ Ma Thuật</strong>, thắng <strong>Hang Động</strong> hoặc câu cá ở <strong>Làng Cổ</strong> nhé!
                  </div>
                ) : (
                  <div className="house-col-grid">
                    {ownedList.map(c => {
                      const rar = COLLECTIBLE_RARITIES[c.rarity] || COLLECTIBLE_RARITIES.common;
                      const isPicking = placingCollectibleId === c.id;
                      const isPlaced = placedIds.has(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className={`house-col-item ${isPicking ? 'is-active' : ''}`}
                          style={{ borderColor: isPicking ? '#fde047' : rar.border }}
                          onClick={() => {
                            soundFx.keyClick();
                            setPlacingCollectibleId(c.id);
                            setColDrawerOpen(false);
                            setToast(`🏆 Bấm lên sàn gỗ hoặc mặt bàn để đặt trưng bày ${c.nameVi}! (Dùng Búa để gỡ)`);
                          }}
                          title={`${c.nameVi} (${rar.label}) • Đang có x${ownedMap[c.id]}${isPlaced ? ' • Đã trưng bày' : ''}`}
                        >
                          <img src={c.icon} alt={c.nameVi} />
                          <span>{c.nameVi}</span>
                          {isPlaced && <em className="house-col-placed">ĐÃ ĐẶT</em>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ĐỒNG HỒ NGÀY/ĐÊM, THỜI TIẾT & TIỀN GÓC TRÊN-PHẢI (THIẾT KẾ GỌN CHUẨN STARDEW VALLEY) */}
          {(() => {
            const phase = getDayPhase(hudEnv.minutes);
            const wMeta = getWeatherMeta(hudEnv.weather);
            const isNightClear = (hudEnv.minutes >= 19 * 60 || hudEnv.minutes < 5 * 60) && hudEnv.weather === 'sunny';
            const weatherIcon = isNightClear ? '✨' : wMeta.icon;
            const weatherLabel = isNightClear ? 'Trời Quang' : wMeta.name;
            return (
              <div
                className="pixel-panel"
                style={{
                  position: 'absolute',
                  top: '0.75rem',
                  right: '0.85rem',
                  padding: '0.42rem 0.72rem',
                  zIndex: 24,
                  minWidth: '10.6rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.22rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', gap: '0.45rem' }}>
                  {(() => {
                    const cal = getGameCalendar(hudEnv.day);
                    return <span>{cal.season.icon} T{cal.month}•W{cal.weekOfMonth}•D{cal.dayOfMonth}</span>;
                  })()}
                  <strong>
                    {formatGameClock(hudEnv.minutes)}
                    {hudEnv.speed === 0 ? ' ⏸️' : (hudEnv.speed > 1 ? ` ⏩x${hudEnv.speed}` : '')}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem', color: 'var(--ink-soft)' }}>
                  <span>{phase.label}</span>
                  <span>{weatherIcon} {weatherLabel}</span>
                </div>
                <div style={{ borderTop: '2px solid rgba(110, 68, 32, 0.35)', paddingTop: '0.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--font-pixel-title)', fontSize: '0.78rem', color: '#9a5b08' }}>
                  <span>💰 VÀNG</span>
                  <strong>{(snapshot.gold ?? 0).toLocaleString()}G</strong>
                </div>
              </div>
            );
          })()}

          {/* BỘ ĐIỀU KHIỂN CẢM ỨNG 8 HƯỚNG + NÚT HÀNH ĐỘNG CHO ĐIỆN THOẠI / TABLET */}
          {touchControlsOn && !activeModal && !npcDialogue && !npcTradeNpc && !pestQuiz && !adminDashOpen && (() => {
            const heldSlot = snapshot.hotbarSlots?.[hotbarIdx];
            const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;
            const holdingDecor = Boolean(inHouse && heldMeta?.kind === 'decor' && heldMeta.decor);
            return (
              <MobileControlsOverlay
                keysRef={keysRef}
                onInteract={() => triggerFarmInteract()}
                onCanvasTap={(pt) => handleFarmCanvasClick(pt)}
                showRotate={holdingDecor}
                onRotate={rotateHeldDecor}
              />
            );
          })()}

          {/* LỚP PHỦ CHUYỂN CẢNH FADE NHẸ ÊM MẮT GIỮA CÁC KHU VỰC */}
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: '#100c0a',
              pointerEvents: 'none',
              opacity: sceneFade,
              transition: 'opacity 180ms ease-in-out',
              zIndex: 90,
            }}
          />

          {/* KHUNG HỌC TỪ VỰNG MỀM MẠI KHI TRỒNG CÂY / THU HOẠCH / BẮT SÂU */}
          {farmVocabCard && (
            <div className="pixel-panel farm-vocab-toast">
              <div>
                <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#1f7a38' }}>
                  🌱 HỌC NHANH TỪ MỚI: {farmVocabCard.word} ({farmVocabCard.meaningVi})
                </div>
                <div style={{ fontSize: '0.98rem' }}>{farmVocabCard.clueVi}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--blue px-btn--sm" onClick={() => soundFx.speakEnglish(farmVocabCard.word)}>🔊 NGHE</button>
                <button className="px-btn px-btn--sm" onClick={() => setFarmVocabCard(null)}>OK</button>
              </div>
            </div>
          )}

          {/* THANH HOTBAR 8 Ô TRÊN NGƯỜI (TỰ ĐỘNG NHẢY LÊN TRÊN KHI ĐI SÁT MÉP NAM CHUẨN STARDEW VALLEY!) */}
          <div
            className="farm-hotbar-wrap"
            style={hotbarAtTop ? { top: '0.65rem', bottom: 'auto', flexDirection: 'column-reverse' } : undefined}
          >
            {(() => {
              const cur = snapshot.hotbarSlots?.[hotbarIdx];
              const cm = cur ? getInventoryItemMeta(cur.id) : null;
              return (
                <div className="hotbar-caption">
                  {cm
                    ? `[${hotbarIdx + 1}] ${cm.label} — ${
                        cm.kind === 'tool'
                          ? (
                              cm.id === 'tool:hoe' ? 'Xới đất trồng'
                                : cm.id === 'tool:shovel' ? 'Nhổ bỏ cây & dọn sạch ô đất'
                                  : cm.id === 'tool:hammer' ? 'Gỡ đồ nội thất trong Nhà Chính (Click vào đồ để gỡ)'
                                    : 'Tưới cây để bắt đầu mọc'
                            )
                          : cm.kind === 'decor'
                            ? `Nội thất Nhà Chính (${cm.decor?.w}×${cm.decor?.h}) — Bấm [R] để xoay, Click ô xanh để đặt`
                            : cm.kind === 'seed'
                              ? 'HẠT GIỐNG (Dùng để gieo trồng)'
                              : cm.kind === 'crop'
                                ? (cm.plantable ? `Vừa trồng vừa đem vào Hang (${cm.hp} HP)` : `QUẢ thu hoạch — Đem vào Hang (${cm.hp} HP) hoặc bán`)
                                : cm.kind === 'collectible'
                                  ? 'Cổ Vật Gacha — Mang ra Xe Thu Mua trong rừng để bán hoặc trưng bày trong Nhà Chính'
                                  : 'Vật phẩm chiến đấu (Cất vào Rương hoặc mang vào Hang)'
                      }`
                    : `[${hotbarIdx + 1}] Ô trống — Mua thêm ở Shop hoặc lấy đồ từ Rương cạnh nhà`}
                </div>
              );
            })()}
            <div className="farm-hotbar-row">
              <div className="pixel-panel farm-hotbar">
                {(snapshot.hotbarSlots || Array(8).fill(null)).map((slot, idx) => {
                  const meta = slot ? getInventoryItemMeta(slot.id) : null;
                  return (
                    <button
                      key={idx}
                      className={`hotbar-slot ${hotbarIdx === idx ? 'active' : ''}`}
                      onClick={() => { setHotbarIdx(idx); soundFx.keyClick(); }}
                      title={meta ? `${meta.label} (${meta.shortTag})` : `Ô trống #${idx + 1}`}
                    >
                      <span className="hotbar-key">{idx + 1}</span>
                      {meta && (
                        <>
                          {(idx >= 2 || meta.kind !== 'tool') && <span className={`slot-mini-tag slot-mini-tag--${meta.kind}`}>{meta.shortTag}</span>}
                          <img src={meta.icon} alt={meta.label} style={{ width: '2rem', height: '2rem', objectFit: 'contain' }} />
                          {meta.kind !== 'tool' && <span className="hotbar-qty">{slot.qty}</span>}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="battle-book-btn farm-book-btn-inline"
                onClick={() => { soundFx.chestOpen(); setActiveModal(prev => (prev === 'inventory' ? null : 'inventory')); }}
                title="Mở Túi Đồ Stardew (Sắp xếp thanh Hotbar & Balo) [Phím E]"
              >
                <span style={{ fontSize: '1.45rem', lineHeight: 1 }}>🎒</span>
                <span>TÚI [E]</span>
              </button>
              <button
                type="button"
                className="battle-book-btn farm-book-btn-inline"
                onClick={() => { soundFx.keyClick(); setActiveModal('book'); }}
                title="Mở Sách Bách Khoa (Bắt đầu từ Nhân Vật) [Phím B]"
              >
                <PixelBookIcon size="1.85rem" />
                <span>SÁCH [B]</span>
              </button>
            </div>
          </div>

          {/* POPUP BẮT SÂU BỆNH 4 ĐÁP ÁN PIXEL RPG + HIỆU ỨNG PIXELFX */}
          {pestQuiz && (
            <div className="modal-backdrop">
              <div className="pixel-panel rpg-modal-shell is-danger" style={{ width: 'min(36rem, 94vw)', padding: '0.9rem 1.15rem 1.05rem' }}>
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
                      <h3 className="rpg-modal-title" style={{ fontSize: '0.84rem' }}>SÂU BỆNH TẤN CÔNG Ô ĐẤT!</h3>
                      <div className="rpg-modal-sub">Chọn đúng từ tiếng Anh để bắt sạch sâu</div>
                    </div>
                  </div>
                  <span className={`tier-badge ${pestQuiz.fromBattleReview ? 'tier-SPlus' : 'tier-B'}`}>
                    {pestQuiz.fromBattleReview ? 'ÔN TỪ SAI CHIẾN TRƯỜNG' : 'ÔN TỪ VỰNG'}
                  </span>
                </div>

                <div style={{ background: '#fff4d6', border: '0.16rem solid #8b552b', padding: '0.65rem 0.8rem', fontSize: '1.12rem', lineHeight: 1.35 }}>
                  <div><strong>Nghĩa tiếng Việt:</strong> <span style={{ color: '#1b7333', fontWeight: 700 }}>{pestQuiz.wordObj.meaningVi}</span></div>
                  <div style={{ color: '#5c3c20', marginTop: '0.2rem' }}><strong>Gợi ý:</strong> {pestQuiz.wordObj.clueVi}</div>
                </div>

                <div className="pest-options-grid">
                  {pestQuiz.options.map((opt, idx) => {
                    const isWrong = pestQuiz.wrongIds.includes(opt.id);
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isWrong}
                        onClick={() => handleChoosePestOption(opt)}
                        className={`pest-choice-btn ${isWrong ? 'wrong' : ''}`}
                      >
                        <span className="pest-choice-key">{letter}</span>
                        <span>{opt.word}</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.65rem', fontSize: '0.94rem', color: 'var(--ink-soft)' }}>
                  <span>Bấm chọn đáp án đúng (hoặc nhấn phím <strong>1–4</strong>) để bắt sạch sâu!</span>
                  <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => setPestQuiz(null)}>ĐỂ SAU</button>
                </div>
              </div>
            </div>
          )}

          {/* CÁC MODAL PIXEL: SỔ CUỐN SÁCH, CHỢ QUÊ, CỔNG HANG 10 MÀN */}
          {(activeModal === 'book' || activeModal === 'book_collection') && (
            <BookCodexModal
              snapshot={snapshot}
              initialTab={activeModal === 'book_collection' ? 'collection' : 'roles'}
              currentScene={inHouse ? 'house' : inMagicZone ? 'magic' : inVillage ? 'village' : 'farm'}
              playerPos={{ x: playerRef.current.x, y: playerRef.current.y }}
              onClose={() => setActiveModal(null)}
              onRoleChange={async (role) => setSnapshot(await wordFarmApi.changeRole(role))}
              onLogout={handleLogout}
            />
          )}
          {activeModal === 'relic_cart' && (
            <ForestRelicCartModal
              snapshot={snapshot}
              onSellCollectible={async (colId, qty, price) => setSnapshot(await wordFarmApi.sellCollectible(colId, qty, price))}
              onClose={() => setActiveModal(null)}
            />
          )}
          {activeModal === 'shop' && (
            <ShopPixelModal
              configVersion={configVersion}
              snapshot={snapshot}
              initialTab={inHouse ? 'decor' : 'seeds'}
              onClose={() => setActiveModal(null)}
              onBuySeed={async (k, q) => setSnapshot(await wordFarmApi.buySeed(k, q))}
              onBuyItem={async (k, q) => setSnapshot(await wordFarmApi.buyCombatItem(k, q))}
              onBuyDecor={async (k, q) => {
                const res = await wordFarmApi.buyDecor(k, q);
                setSnapshot(res.snapshot);
                return res;
              }}
              onBuyPet={async (petId) => setSnapshot(await wordFarmApi.buyPet(petId))}
              onEquipPet={async (petId) => setSnapshot(await wordFarmApi.equipPet(petId))}
              onUnlockRole={async (roleId) => setSnapshot(await wordFarmApi.unlockRole(roleId))}
              onSellProduce={async (k, q) => setSnapshot(await wordFarmApi.sellProduce(k, q))}
            />
          )}
          {activeModal === 'inventory' && (
            <StardewInventoryModal
              snapshot={snapshot}
              activeHotbarIdx={hotbarIdx}
              onSelectHotbarIdx={setHotbarIdx}
              onClose={() => setActiveModal(null)}
              onMoveToChest={async (slotIdx, qty) => setSnapshot(await wordFarmApi.moveHotbarToChest(slotIdx, qty))}
              onMoveToHotbar={async (chestIdx, qty, targetSlotIdx) => setSnapshot(await wordFarmApi.moveChestToHotbar(chestIdx, qty, targetSlotIdx))}
              onQuickTransferAll={async (fromSource, itemId) => {
                const res = await wordFarmApi.quickTransferAllStacks(fromSource, itemId);
                setSnapshot(res.snapshot);
                return res.moved;
              }}
              onSwapHotbar={async (fromIdx, toIdx, qty) => setSnapshot(await wordFarmApi.swapHotbarSlots(fromIdx, toIdx, qty))}
              onReorderChest={async (fromIdx, toIdx) => setSnapshot(await wordFarmApi.reorderChestItems(fromIdx, toIdx))}
              onMoveFruitToHp={async (src, srcIdx, cropKey, hpIdx) => setSnapshot(await wordFarmApi.moveFruitToHpSlot(src, srcIdx, cropKey, hpIdx))}
              onRemoveFruitFromHp={async (hpIdx, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeFruitFromHpSlot(hpIdx, dest, destSlotIdx))}
              onMoveItemToBag={async (src, srcIdx, itemCode, qty, bagIdx) => setSnapshot(await wordFarmApi.moveCombatItemToBagSlot(src, srcIdx, itemCode, qty, bagIdx))}
              onRemoveItemFromBag={async (bagIdx, qty, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeCombatItemFromBagSlot(bagIdx, qty, dest, destSlotIdx))}
            />
          )}
          {activeModal === 'chest' && (
            <ChestStorageModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onMoveToChest={async (slotIdx, qty) => setSnapshot(await wordFarmApi.moveHotbarToChest(slotIdx, qty))}
              onMoveToHotbar={async (chestIdx, qty, targetSlotIdx) => setSnapshot(await wordFarmApi.moveChestToHotbar(chestIdx, qty, targetSlotIdx))}
              onQuickTransferAll={async (fromSource, itemId) => {
                const res = await wordFarmApi.quickTransferAllStacks(fromSource, itemId);
                setSnapshot(res.snapshot);
                return res.moved;
              }}
              onSwapHotbar={async (fromIdx, toIdx, qty) => setSnapshot(await wordFarmApi.swapHotbarSlots(fromIdx, toIdx, qty))}
              onReorderChest={async (fromIdx, toIdx) => setSnapshot(await wordFarmApi.reorderChestItems(fromIdx, toIdx))}
              onMoveFruitToHp={async (src, srcIdx, cropKey, hpIdx) => setSnapshot(await wordFarmApi.moveFruitToHpSlot(src, srcIdx, cropKey, hpIdx))}
              onRemoveFruitFromHp={async (hpIdx, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeFruitFromHpSlot(hpIdx, dest, destSlotIdx))}
              onMoveItemToBag={async (src, srcIdx, itemCode, qty, bagIdx) => setSnapshot(await wordFarmApi.moveCombatItemToBagSlot(src, srcIdx, itemCode, qty, bagIdx))}
              onRemoveItemFromBag={async (bagIdx, qty, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeCombatItemFromBagSlot(bagIdx, qty, dest, destSlotIdx))}
            />
          )}
          {activeModal === 'cave' && (
            <LoadoutStageModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onRoleChange={async (role) => setSnapshot(await wordFarmApi.changeRole(role))}
              onEquipPet={async (petId) => setSnapshot(await wordFarmApi.equipPet(petId))}
              onFeedPet={async () => {
                const res = await wordFarmApi.feedActivePet();
                setSnapshot(res.snapshot);
                setToast(`🍖 Đã cho ${res.petSpec.nameVi} ăn 1 ${res.cropSpec?.nameVi || 'quả'} — ✨ HƯNG PHẤN (-1L hồi chiêu trận tới)!`);
              }}
              onMoveFruitToHp={async (src, srcIdx, cropKey, hpIdx) => setSnapshot(await wordFarmApi.moveFruitToHpSlot(src, srcIdx, cropKey, hpIdx))}
              onRemoveFruitFromHp={async (hpIdx, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeFruitFromHpSlot(hpIdx, dest, destSlotIdx))}
              onMoveItemToBag={async (src, srcIdx, itemCode, qty, bagIdx) => setSnapshot(await wordFarmApi.moveCombatItemToBagSlot(src, srcIdx, itemCode, qty, bagIdx))}
              onRemoveItemFromBag={async (bagIdx, qty, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeCombatItemFromBagSlot(bagIdx, qty, dest, destSlotIdx))}
              onValidateStart={async () => {
                const s = await wordFarmApi.validateReadyForBattle();
                setSnapshot(s);
                return s;
              }}
              onEnterStage={(stageNumber, loadoutCrops, activeBagCodes) => {
                enterBattleWithTransition(stageNumber, loadoutCrops, activeBagCodes);
              }}
              coopCanInvite={!isVisitingFriend && coopMembers.length > 1}
              coopMemberCount={coopMembers.length}
              onInviteCoopBattle={async (stageNum) => {
                const res = await coopClient.createBattleInvite(stageNum);
                if (res?.ok && res.room) {
                  setActiveModal(null);
                  setCoopBattleInvite(res.room);
                } else {
                  setToast(res?.message || 'Không thể tạo lời mời Hang Động Co-op!');
                }
              }}
            />
          )}
          {activeModal === 'gacha' && (
            <MagicGachaModal
              configVersion={configVersion}
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onPullGacha={async (times) => {
                const res = await wordFarmApi.pullMagicGacha(times);
                const qSnapG = wordFarmApi.recordQuestProgress(worldEnvRef.current.day, 'gacha_pull', Number(times) || 1);
                setSnapshot(qSnapG || res.snapshot);
                return res;
              }}
              onOpenCollection={() => setActiveModal('book_collection')}
            />
          )}
          {npcDialogue && (
            <NpcDialogueModal
              dialogue={npcDialogue}
              day={hudEnv.day}
              onRecordTalk={(npcId) => {
                const rec = wordFarmApi.recordNpcTalk(npcId);
                if (rec?.snapshot) setSnapshot(rec.snapshot);
                return rec;
              }}
              onOpenTrade={(npcObj) => {
                setNpcDialogue(null);
                setNpcTradeNpc(npcObj);
              }}
              onClose={() => setNpcDialogue(null)}
            />
          )}
          {npcTradeNpc && (
            <NpcTradeModal
              configVersion={configVersion}
              npc={npcTradeNpc}
              snapshot={snapshot}
              day={hudEnv.day}
              onBuyFromNpc={async (npcId, offerUid, qty) => {
                const res = await wordFarmApi.buyFromNpc(npcId, offerUid, qty);
                setSnapshot(res.snapshot);
                return res;
              }}
              onSellToNpc={async (npcId, sellUid, qty, dayNum) => {
                const res = await wordFarmApi.sellToNpc(npcId, sellUid, qty, dayNum);
                setSnapshot(res.snapshot);
                return res;
              }}
              onEquipPet={async (petId) => setSnapshot(await wordFarmApi.equipPet(petId))}
              onClose={() => setNpcTradeNpc(null)}
            />
          )}
        </>
      )}

      {/* LỚP PHỦ CHUYỂN CẢNH 2 PHA MƯỢT MÀ GIỮA NÔNG TRẠI ↔ HANG ĐỘNG (PIXELFX + ITCH.IO!) */}
      {sceneTransition && (
        <div key={sceneTransition.key} className={`scene-transition-overlay is-${sceneTransition.kind}`}>
          <PixelFxSprite
            imgSrc={sceneTransition.fxImg}
            jsonSrc={sceneTransition.fxJson}
            width="100%"
            height="100%"
            fps={38}
            loop={false}
            className="battle-cinematic-bg"
          />
          <div className="scene-transition-card" style={{ borderColor: sceneTransition.color }}>
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
              jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
              width="3rem"
              height="3rem"
              fps={14}
              loop={true}
            />
            <div>
              <div className="scene-transition-title" style={{ color: sceneTransition.color }}>
                {sceneTransition.title}
              </div>
              <div className="scene-transition-sub">{sceneTransition.subtitle}</div>
            </div>
            <PixelFxSprite
              imgSrc="/assets/Effect/Combat/Itch/itch-fire-burst.png"
              jsonSrc="/assets/Effect/Combat/Itch/itch-fire-burst.json"
              width="3rem"
              height="3rem"
              fps={14}
              loop={true}
            />
          </div>
        </div>
      )}

      {/* NÚT MENU GỌN GÓC PHẢI — BẤM RA ĐỂ CHỌN CÁC CHỨC NĂNG (FULL, QUÀ, BÁO LỖI, HƯỚNG DẪN, TOUCH) */}
      {!adminDashOpen && (
        <div className={`hud-quick-controls ${battleConfig ? 'is-battle' : ''}`}>
          <div className="hud-menu-wrap">
            <button
              type="button"
              className={`hud-quick-btn hud-menu-trigger hud-menu-toggle ${quickMenuOpen ? 'is-on' : ''}`}
              onClick={() => { soundFx.keyClick(); setQuickMenuOpen(o => !o); }}
              title="Mở menu chức năng nhanh"
            >
              {quickMenuOpen ? '✕ ĐÓNG' : '☰ MENU'}
              {(hasUnreadNews || hasFriendNotif || claimableQuestCount > 0) && !quickMenuOpen && <span className="hud-unread-dot" title="Có thông báo / phần thưởng mới!" />}
            </button>

            {quickMenuOpen && (
              <>
                <div className="hud-menu-backdrop" onClick={() => setQuickMenuOpen(false)} />
                <div className="hud-menu-dropdown" role="menu">
                  <button
                    type="button"
                    className={`hud-menu-item ${isFullscreen ? 'is-on' : ''}`}
                    onClick={() => { setQuickMenuOpen(false); toggleFullscreen(); }}
                  >
                    <span>{isFullscreen ? '🗗' : '⛶'}</span>
                    <span>{isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</span>
                  </button>
                  <button
                    type="button"
                    className={`hud-menu-item ${soundEnabled ? 'is-on' : ''}`}
                    onClick={toggleSound}
                  >
                    <span>{soundEnabled ? '🔊' : '🔇'}</span>
                    <span>Âm thanh: {soundEnabled ? 'BẬT' : 'TẮT'}</span>
                  </button>
                  {snapshot && !battleConfig && (
                    <>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setQuestModalOpen(true);
                        }}
                      >
                        <span>📜</span>
                        <span style={{ flex: 1 }}>Nhiệm vụ Tuần / Tháng</span>
                        {claimableQuestCount > 0 && <span className="hud-unread-pill">{claimableQuestCount}</span>}
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setLeaderboardOpen(true);
                        }}
                      >
                        <span>🏆</span>
                        <span style={{ flex: 1 }}>Bảng xếp hạng</span>
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setHasFriendNotif(false);
                          setCoopModalOpen(true);
                        }}
                      >
                        <span>🤝</span>
                        <span style={{ flex: 1 }}>Bạn bè &amp; Co-op</span>
                        {hasFriendNotif && <span className="hud-unread-pill">MỚI</span>}
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setHasUnreadMail(false);
                          setActiveModal('mailbox');
                        }}
                      >
                        <span>📬</span>
                        <span style={{ flex: 1 }}>Hòm thư quà tặng</span>
                        {hasUnreadMail && <span className="hud-unread-pill">MỚI</span>}
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={openSystemNews}
                      >
                        <span>📰</span>
                        <span style={{ flex: 1 }}>Bảng tin &amp; Cập nhật</span>
                        {hasUnreadNews && <span className="hud-unread-pill">MỚI</span>}
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setGiftFeedback(null);
                          setGiftCodeInput('');
                          setGiftModalOpen(true);
                        }}
                      >
                        <span>🎁</span>
                        <span>Nhập mã Giftcode</span>
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setCheatConsoleOpen(true);
                        }}
                      >
                        <span>🎮</span>
                        <span>Mã bí mật (Cheat ~)</span>
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setQuickMenuOpen(false);
                          setReportFeedback(null);
                          setReportCategory('Bug');
                          setReportSubject('');
                          setReportMessage('');
                          setReportModalOpen(true);
                        }}
                      >
                        <span>📩</span>
                        <span>Báo lỗi &amp; Góp ý</span>
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.pageFlip();
                          setQuickMenuOpen(false);
                          setGuideIsWelcome(false);
                          setGuideOpen(true);
                        }}
                      >
                        <span>❓</span>
                        <span>Cẩm nang tân thủ</span>
                      </button>
                      <button
                        type="button"
                        className={`hud-menu-item ${tutorial?.active ? 'is-on' : ''}`}
                        onClick={() => {
                          setQuickMenuOpen(false);
                          restartTutorial();
                        }}
                      >
                        <span>🧭</span>
                        <span>Hướng dẫn từng bước</span>
                      </button>
                      <button
                        type="button"
                        className={`hud-menu-item ${touchControlsOn ? 'is-on' : ''}`}
                        onClick={() => {
                          soundFx.keyClick();
                          setTouchControlsOn(v => !v);
                          setQuickMenuOpen(false);
                        }}
                      >
                        <span>🎮</span>
                        <span>Phím cảm ứng: {touchControlsOn ? 'BẬT' : 'TẮT'}</span>
                      </button>
                    </>
                  )}
                  {snapshot && !battleConfig && (
                    <>
                      <button
                        type="button"
                        className="hud-menu-item"
                        onClick={() => {
                          soundFx.keyClick();
                          setDisplayNameModalOpen(true);
                          setQuickMenuOpen(false);
                        }}
                      >
                        <span>✏️</span>
                        <span>Đổi tên In-Game</span>
                      </button>
                      <button
                        type="button"
                        className="hud-menu-item"
                        style={{ color: '#fca5a5', borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: '0.18rem', paddingTop: '0.45rem' }}
                        onClick={handleLogout}
                      >
                        <span>🚪</span>
                        <span>Đăng xuất</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* HƯỚNG DẪN TÂN THỦ TỪNG BƯỚC (QUEST TRACKER) + POP-UP NGỮ CẢNH KHU VỰC */}
      {snapshot && !battleConfig && !adminDashOpen && (
        <div className={isDevAdminAccount ? 'newbie-tutorial-anchor has-admin-bar' : 'newbie-tutorial-anchor'}>
          <NewbieTutorialOverlay
            tutorial={tutorial}
            areaTip={areaTip}
            onToggleMinimize={() => updateTutorial(prev => (prev ? { ...prev, minimized: !prev.minimized } : prev))}
            onSkipTutorial={() => {
              soundFx.uiCancel();
              updateTutorial(prev => (prev ? { ...prev, active: false, dismissed: true, justFinished: false } : prev));
              setToast('Bạn có thể bật lại Hướng dẫn từng bước trong ☰ MENU bất cứ lúc nào!');
            }}
            onCloseFinished={() => {
              soundFx.uiConfirm();
              updateTutorial(prev => (prev ? { ...prev, justFinished: false } : prev));
            }}
            onDismissAreaTip={() => {
              if (areaTipTimerRef.current) clearTimeout(areaTipTimerRef.current);
              setAreaTip(null);
            }}
            onOpenFullGuide={() => {
              soundFx.pageFlip();
              setGuideIsWelcome(false);
              setGuideOpen(true);
            }}
          />
        </div>
      )}

      {/* THÔNG BÁO HÀNH ĐỘNG NHANH (TOAST) TRONG GAME */}
      {!adminDashOpen && toast && (
        <div className="farm-action-toast" role="status">
          <span>{toast}</span>
        </div>
      )}

      {/* BANNER THÔNG BÁO TOÀN SERVER (ADMIN BROADCAST) */}
      {!adminDashOpen && liveBroadcast.active && liveBroadcast.text && dismissedBroadcast !== liveBroadcast.text && (
        <div className="server-broadcast-banner" role="status">
          <span className="server-broadcast-ico">📢</span>
          <span className="server-broadcast-text">{liveBroadcast.text}</span>
          <button
            type="button"
            className="server-broadcast-close"
            onClick={() => setDismissedBroadcast(liveBroadcast.text)}
            title="Ẩn thông báo này"
          >
            ✕
          </button>
        </div>
      )}

      {/* POPUP NHẬP MÃ GIFTCODE */}
      {giftModalOpen && snapshot && !adminDashOpen && (
        <div className="modal-backdrop" onClick={() => setGiftModalOpen(false)}>
          <div className="giftcode-modal-row" onClick={e => e.stopPropagation()}>
            <div className="giftcode-modal-card">
              <div className="giftcode-modal-head">
                <h3>🎁 NHẬP MÃ GIFTCODE</h3>
                <button type="button" className="pixel-btn" onClick={() => setGiftModalOpen(false)}>✕</button>
              </div>
              <p className="giftcode-modal-sub">
                Nhập mã sự kiện do Admin phát để nhận Vàng & Vật phẩm trực tiếp vào Rương Gỗ!
              </p>
              <form
                className="giftcode-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!giftCodeInput.trim() || giftSubmitting) return;
                  setGiftSubmitting(true);
                  setGiftFeedback(null);
                  try {
                    const res = await wordFarmApi.redeemGiftcode(giftCodeInput);
                    soundFx.coinBuy();
                    if (res?.snapshot) setSnapshot(res.snapshot);
                    const parts = [];
                    if (res?.goldReward > 0) parts.push(`+${Number(res.goldReward).toLocaleString('vi-VN')}G`);
                    if (res?.itemCode && res?.itemQty > 0) parts.push(`${res.itemCode} ×${res.itemQty} (đã vào Rương Gỗ)`);
                    setGiftFeedback({ ok: true, text: `🎉 Đổi mã ${res.code} thành công! Nhận: ${parts.join(' + ')}` });
                    setGiftCodeInput('');
                  } catch (err) {
                    soundFx.uiDenied();
                    setGiftFeedback({
                      ok: false,
                      text: toUserFriendlyError(err, 'Mã Giftcode không hợp lệ hoặc đã được sử dụng!'),
                    });
                  } finally {
                    setGiftSubmitting(false);
                  }
                }}
              >
                <input
                  type="text"
                  className="giftcode-input"
                  placeholder="VD: WORDFARM2026"
                  maxLength={24}
                  value={giftCodeInput}
                  onChange={e => setGiftCodeInput(e.target.value.toUpperCase())}
                  autoFocus
                />
                <button type="submit" className="pixel-btn is-gold" disabled={giftSubmitting || !giftCodeInput.trim()}>
                  {giftSubmitting ? '⏳ Đang kiểm tra...' : '🎁 NHẬN QUÀ'}
                </button>
              </form>
            </div>
            {giftFeedback && (
              <div className={`giftcode-feedback-side ${giftFeedback.ok ? 'is-ok' : 'is-err'}`} role="status">
                <div className="giftcode-feedback-title">
                  {giftFeedback.ok ? '✅ THÀNH CÔNG' : '⚠️ THÔNG BÁO'}
                </div>
                <div>{giftFeedback.text}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POPUP GỬI BÁO LỖI / TỐ CÁO / GÓP Ý CHO ADMIN */}
      {reportModalOpen && snapshot && !adminDashOpen && (
        <div className="modal-backdrop" onClick={() => setReportModalOpen(false)}>
          <div className="giftcode-modal-row" onClick={e => e.stopPropagation()}>
            <div className="giftcode-modal-card" style={{ maxWidth: '30rem', width: '92vw' }}>
              <div className="giftcode-modal-head">
                <h3>📩 BÁO LỖI &amp; GÓP Ý</h3>
                <button type="button" className="pixel-btn" onClick={() => setReportModalOpen(false)}>✕</button>
              </div>
              <p className="giftcode-modal-sub">
                Phát hiện lỗi game, từ vựng sai, gian lận hoặc muốn góp ý? Gửi trực tiếp về Admin Dashboard để đội ngũ xử lý nhanh!
              </p>
              <form
                className="giftcode-form"
                style={{ flexDirection: 'column', gap: '0.55rem' }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!reportSubject.trim() || !reportMessage.trim() || reportSubmitting) return;
                  setReportSubmitting(true);
                  setReportFeedback(null);
                  try {
                    await wordFarmApi.submitPlayerReport({
                      category: reportCategory,
                      title: reportSubject.trim(),
                      description: reportMessage.trim(),
                    });
                    soundFx.uiConfirm();
                    setReportFeedback({ ok: true, text: '✅ Đã gửi báo cáo thành công! Admin sẽ xem xét và xử lý sớm nhất.' });
                    setReportSubject('');
                    setReportMessage('');
                  } catch (err) {
                    soundFx.uiDenied();
                    setReportFeedback({
                      ok: false,
                      text: toUserFriendlyError(err, 'Không thể gửi báo cáo lúc này. Vui lòng thử lại sau!'),
                    });
                  } finally {
                    setReportSubmitting(false);
                  }
                }}
              >
              <select
                className="giftcode-input"
                style={{ width: '100%', textTransform: 'none', fontWeight: 600 }}
                value={reportCategory}
                onChange={e => setReportCategory(e.target.value)}
              >
                <option value="Bug">🐛 Báo lỗi kỹ thuật / Lỗi game</option>
                <option value="Abuse">🚫 Tố cáo gian lận / Vi phạm</option>
                <option value="Feedback">💡 Góp ý tính năng / Từ vựng</option>
                <option value="Other">📌 Vấn đề khác</option>
              </select>
              <input
                type="text"
                className="giftcode-input"
                style={{ width: '100%', textTransform: 'none' }}
                placeholder="Tiêu đề ngắn gọn (VD: Lỗi kẹt nhân vật ở hang màn 5)..."
                maxLength={120}
                value={reportSubject}
                onChange={e => setReportSubject(e.target.value)}
                autoFocus
              />
              <textarea
                className="giftcode-input"
                style={{ width: '100%', minHeight: '5.5rem', textTransform: 'none', resize: 'vertical', fontFamily: 'inherit', padding: '0.55rem 0.7rem' }}
                placeholder="Mô tả chi tiết tình huống bạn gặp phải..."
                maxLength={1200}
                value={reportMessage}
                onChange={e => setReportMessage(e.target.value)}
              />
              <button
                type="submit"
                className="pixel-btn is-gold"
                style={{ width: '100%' }}
                disabled={reportSubmitting || !reportSubject.trim() || !reportMessage.trim()}
              >
                {reportSubmitting ? '⏳ Đang gửi...' : '📩 GỬI BÁO CÁO CHO ADMIN'}
              </button>
              </form>
            </div>
            {reportFeedback && (
              <div className={`giftcode-feedback-side ${reportFeedback.ok ? 'is-ok' : 'is-err'}`} role="status">
                <div className="giftcode-feedback-title">
                  {reportFeedback.ok ? '✅ ĐÃ GỬI' : '⚠️ THÔNG BÁO'}
                </div>
                <div>{reportFeedback.text}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POPUP DUYỆT YÊU CẦU XIN VÀO THẾ GIỚI CO-OP (CHUẨN GENSHIN IMPACT) */}
      {incomingJoinReq && snapshot && !adminDashOpen && (
        <div className="coop-join-request-toast" role="alertdialog">
          <div className="coop-join-req-head">
            <span>🤝 YÊU CẦU XIN VÀO THẾ GIỚI</span>
          </div>
          <div className="coop-join-req-body">
            <strong>{incomingJoinReq.guestDisplayName}</strong> (@{incomingJoinReq.guestUsername} • Lv.{incomingJoinReq.guestLevel}) muốn vào thế giới của bạn!
          </div>
          <div className="coop-join-req-actions">
            <button
              type="button"
              className="px-btn px-btn--green px-btn--sm"
              onClick={async () => {
                await coopClient.respondJoinWorld(incomingJoinReq.requestId, true);
                soundFx.uiConfirm();
                setIncomingJoinReq(null);
              }}
            >
              ✅ CHẤP NHẬN
            </button>
            <button
              type="button"
              className="px-btn px-btn--red px-btn--sm"
              onClick={async () => {
                await coopClient.respondJoinWorld(incomingJoinReq.requestId, false);
                soundFx.uiCancel();
                setIncomingJoinReq(null);
              }}
            >
              ✕ TỪ CHỐI
            </button>
          </div>
        </div>
      )}

      {/* POPUP NHẬN LỜI MỜI VÀO MAP TỪ CHỦ THẾ GIỚI */}
      {incomingWorldInvite && snapshot && !adminDashOpen && (
        <div className="coop-join-request-toast" role="alertdialog">
          <div className="coop-join-req-head">
            <span>📨 LỜI MỜI VÀO MAP TỪ BẠN BÈ</span>
          </div>
          <div className="coop-join-req-body">
            <strong>{incomingWorldInvite.hostName}</strong> (Lv.{incomingWorldInvite.hostLevel}) mời bạn vào Thế Giới của họ!
          </div>
          <div className="coop-join-req-actions">
            <button
              type="button"
              className="px-btn px-btn--green px-btn--sm"
              onClick={async () => {
                const res = await coopClient.respondWorldInvite(incomingWorldInvite.inviteId, true);
                soundFx.uiConfirm();
                setIncomingWorldInvite(null);
                if (!res?.ok && res?.message) setToast(res.message);
              }}
            >
              ✅ VÀO MAP NGAY
            </button>
            <button
              type="button"
              className="px-btn px-btn--red px-btn--sm"
              onClick={async () => {
                await coopClient.respondWorldInvite(incomingWorldInvite.inviteId, false);
                soundFx.uiCancel();
                setIncomingWorldInvite(null);
              }}
            >
              ✕ TỪ CHỐI
            </button>
          </div>
        </div>
      )}

      {/* THANH TRẠNG THÁI CO-OP & KHUNG CHAT NHANH KHI ĐANG CHƠI CHUNG (>= 2 NGƯỜI) */}
      {snapshot && !battleConfig && !adminDashOpen && coopMembers.length > 1 && (
        <>
          <div className="coop-live-banner">
            <span>
              {isVisitingFriend
                ? `🌍 Thế giới của ${coopHostName} (${coopMembers.length}/4)`
                : `👑 Thế giới của bạn (${coopMembers.length}/4)`}
            </span>
            {isVisitingFriend && (
              <button
                type="button"
                className="coop-banner-leave"
                onClick={() => coopClient.leaveWorld()}
              >
                🏠 Về nhà
              </button>
            )}
          </div>
          <div className="coop-chat-widget">
            {coopChatLog.length > 0 && (
              <div className="coop-chat-messages">
                {coopChatLog.slice(-4).map(m => (
                  <div key={m.id} className="coop-chat-line">
                    <strong>{m.displayName}:</strong> {m.emote ? `${m.emote} ` : ''}{m.text}
                  </div>
                ))}
              </div>
            )}
            <div className="coop-chat-emotes">
              {['👋', '❤️', '🔥', '⚔️', '😂'].map(em => (
                <button
                  key={em}
                  type="button"
                  className="coop-emote-btn"
                  onClick={() => { soundFx.keyClick(); coopClient.sendWorldChat('', em); }}
                >
                  {em}
                </button>
              ))}
            </div>
            <form
              className="coop-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!coopChatInput.trim()) return;
                coopClient.sendWorldChat(coopChatInput.trim(), '');
                setCoopChatInput('');
              }}
            >
              <input
                type="text"
                className="coop-chat-input"
                placeholder="Chat với bạn bè..."
                maxLength={120}
                value={coopChatInput}
                onChange={e => setCoopChatInput(e.target.value)}
              />
              <button type="submit" className="coop-chat-send">Gửi</button>
            </form>
          </div>
        </>
      )}

      {/* MODAL PHÒNG CHỜ MỜI / SẴN SÀNG HANG ĐỘNG CO-OP */}
      {coopBattleInvite && snapshot && !battleConfig && !adminDashOpen && (
        <CoopBattleInviteModal
          room={coopBattleInvite}
          myUserId={coopMyUserId}
          onRespondReady={async (battleId, ready) => {
            await coopClient.respondBattleInvite(battleId, ready);
            if (!ready) setCoopBattleInvite(null);
          }}
          onStartBattle={async (battleId) => {
            const res = await coopClient.startCoopBattle(battleId);
            if (!res?.ok) setToast(res?.message || 'Không thể bắt đầu trận Co-op!');
          }}
          onCancelInvite={async (battleId) => {
            await coopClient.cancelBattleInvite(battleId);
            setCoopBattleInvite(null);
          }}
        />
      )}

      {/* MODAL BẠN BÈ & CO-OP THẾ GIỚI */}
      {coopModalOpen && snapshot && !adminDashOpen && (
        <FriendsCoopModal
          myUserId={coopMyUserId}
          coopConnected={coopConnected}
          worldHostUserId={coopHostUserId}
          worldHostName={coopHostName}
          worldMembers={coopMembers}
          allowJoin={coopAllowJoin}
          onToggleAllowJoin={(val) => coopClient.setAllowJoin(val)}
          onLeaveWorld={() => coopClient.leaveWorld()}
          onKickGuest={(uid) => coopClient.kickGuest(uid)}
          onClose={() => setCoopModalOpen(false)}
          onToast={(msg) => setToast(msg)}
        />
      )}

      {/* MODAL NHIỆM VỤ TUẦN (7 NGÀY) & THÁNG (28 NGÀY) THEO LỊCH TRONG GAME */}
      {questModalOpen && snapshot && !adminDashOpen && (
        <QuestModal
          snapshot={snapshot}
          gameDay={hudEnv.day}
          onClaimReward={(scope, id, isMilestone) => {
            try {
              const res = wordFarmApi.claimQuestReward(hudEnv.day, scope, id, isMilestone);
              setSnapshot(res.snapshot);
              soundFx.coinBuy();
              setToast(
                `🎁 Đã nhận +${res.gold.toLocaleString('vi-VN')}G & +${res.exp} EXP${res.collectible ? ` + Cổ vật ${res.collectible.nameVi}` : ''}!`
              );
            } catch (e) {
              soundFx.uiDenied();
              setToast(e.message || 'Không thể nhận thưởng!');
            }
          }}
          onClaimAllScope={(scope) => {
            const res = wordFarmApi.claimAllQuests(hudEnv.day, scope);
            if (res?.snapshot) {
              setSnapshot(res.snapshot);
              soundFx.coinBuy();
              setToast(
                `🎁 Đã nhận ${res.count} phần thưởng: +${res.gold.toLocaleString('vi-VN')}G & +${res.exp} EXP${res.collectible ? ` + ${res.collectible.nameVi}` : ''}!`
              );
            }
          }}
          onClose={() => setQuestModalOpen(false)}
        />
      )}

      {/* MODAL BẢNG XẾP HẠNG TOÀN SERVER (5 HẠNG MỤC) */}
      {leaderboardOpen && snapshot && !adminDashOpen && (
        <LeaderboardModal
          myUsername={snapshot.username}
          isAdminUser={isDevAdminAccount}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {/* MODAL CHUẨN BỊ CỬA HANG CỔ PHÍA BẮC (CHỌN ROLE, PET, VẬT PHẨM HỖ TRỢ & PVP 1v1/2v2/4v4/FFA) */}
      {ancientCaveMenuOpen && snapshot && !battleConfig && !ancientCaveOpen && !adminDashOpen && (
        <AncientCavePrepModal
          snapshot={snapshot}
          initialPvpRoom={ancientCavePvpRoom}
          onStartPve={(loadout) => {
            setAncientCaveMenuOpen(false);
            setAncientCaveMpConfig(null);
            setAncientCavePvpRoom(null);
            setAncientCavePrepLoadout(loadout);
            setAncientCaveOpen(true);
          }}
          onStartPvp={({ room, role, petId, supportItems }) => {
            setAncientCaveMenuOpen(false);
            setAncientCaveMpConfig(null);
            setAncientCavePvpRoom(room);
            setAncientCavePrepLoadout({ role, petId, supportItems });
            setAncientCaveOpen(true);
          }}
          onClose={() => {
            setAncientCaveMenuOpen(false);
            setAncientCavePvpRoom(null);
          }}
        />
      )}

      {/* MODAL PHÒNG CHỜ LỜI MỜI HANG CỔ PHÍA BẮC (CO-OP / PVP) */}
      {ancientCaveInvite && snapshot && !ancientCaveOpen && !adminDashOpen && (() => {
        const myUid = String(snapshot.userId || '');
        const isHost = String(ancientCaveInvite.hostUserId) === myUid;
        const isPvp = ancientCaveInvite.mode === 'pvp';
        const meReady = (ancientCaveInvite.readyUserIds || []).some(id => String(id) === myUid);
        const readyCount = (ancientCaveInvite.readyUserIds || []).length;
        return (
          <div className="modal-backdrop" style={{ zIndex: 9450 }}>
            <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(29rem, 94vw)', padding: '1rem 1.2rem' }}>
              <div className="rpg-modal-banner" style={{ justifyContent: 'space-between', marginBottom: '0.7rem' }}>
                <div>
                  <h3 className="rpg-modal-title" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {isPvp ? '🔥 THÁCH ĐẤU PvP HANG CỔ' : '🤝 PHÒNG CHỜ CO-OP HANG CỔ'}
                  </h3>
                  <div className="rpg-modal-sub">
                    Chủ phòng: {ancientCaveInvite.hostDisplayName} • Đã sẵn sàng: {readyCount}/{(ancientCaveInvite.members || []).length}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.8rem' }}>
                {(ancientCaveInvite.members || []).map(m => (
                  <div
                    key={m.userId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: m.ready ? '#dcfce7' : '#f5e6c8',
                      border: `2px solid ${m.ready ? '#16a34a' : '#b6894d'}`,
                      borderRadius: 8,
                      padding: '0.4rem 0.65rem',
                      fontSize: '0.88rem',
                    }}
                  >
                    <span>
                      <strong>{m.displayName}</strong> ({m.role} • Lv.{m.level}) {m.isHost ? '👑' : ''}
                    </span>
                    <strong style={{ color: m.ready ? '#15803d' : '#92400e' }}>
                      {m.ready ? '✅ Sẵn sàng' : '⏳ Đang chờ'}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                {isHost ? (
                  <>
                    <button
                      type="button"
                      className="px-btn px-btn--wood px-btn--sm"
                      onClick={() => coopClient.cancelAncientCaveInvite(ancientCaveInvite.roomId)}
                    >
                      HỦY PHÒNG
                    </button>
                    <button
                      type="button"
                      className={`px-btn px-btn--sm ${isPvp ? 'px-btn--red' : 'px-btn--gold'}`}
                      disabled={readyCount < 2}
                      onClick={async () => {
                        const res = await coopClient.startAncientCaveMatch(ancientCaveInvite.roomId);
                        if (!res?.ok) setToast(res?.message || 'Không thể bắt đầu trận!');
                      }}
                    >
                      {isPvp ? '🔥 BẮT ĐẦU PvP!' : '🚀 BẮT ĐẦU CO-OP!'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="px-btn px-btn--wood px-btn--sm"
                      onClick={() => {
                        coopClient.respondAncientCaveInvite(ancientCaveInvite.roomId, false);
                        setAncientCaveInvite(null);
                      }}
                    >
                      TỪ CHỐI
                    </button>
                    <button
                      type="button"
                      className={`px-btn px-btn--sm ${meReady ? 'px-btn--blue' : 'px-btn--gold'}`}
                      onClick={() => coopClient.respondAncientCaveInvite(ancientCaveInvite.roomId, !meReady)}
                    >
                      {meReady ? '✅ ĐÃ SẴN SÀNG' : '⚡ CHẤP NHẬN & SẴN SÀNG'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* PHÓ BẢN CỬA HANG CỔ PHÍA BẮC (ACTION-RPG 2D PIXEL — PVE / PVP KHÔNG QUÁI) */}
      {ancientCaveOpen && snapshot && !battleConfig && !adminDashOpen && (
        <AncientCaveBattleView
          snapshot={snapshot}
          multiplayerConfig={ancientCaveMpConfig}
          prepLoadout={ancientCavePrepLoadout}
          pvpRoom={ancientCavePvpRoom}
          onConsumeSupportItem={(itemCode) => {
            const updated = wordFarmApi.consumeAncientCaveSupportItem(itemCode);
            if (updated) setSnapshot(updated);
          }}
          onReturnToPvpLobby={(lobbyRoom, reward = {}) => {
            if (reward.gold > 0 || reward.exp > 0) {
              const updated = wordFarmApi.claimAncientCaveReward({
                gold: reward.gold || 0,
                exp: reward.exp || 0,
                cleared: false,
                gameDay: worldEnvRef.current.day,
              });
              if (updated) setSnapshot(updated);
            }
            setAncientCaveOpen(false);
            setAncientCavePvpRoom(lobbyRoom || ancientCavePvpRoom);
            setAncientCaveMenuOpen(true);
            setToast('🏟️ Đã quay lại Phòng Chờ PvP — Sẵn sàng cho trận tiếp theo!');
          }}
          onExit={({ gold = 0, exp = 0, cleared = false } = {}) => {
            if (ancientCavePvpRoom) coopClient.leavePvpRoom().catch(() => {});
            setAncientCaveOpen(false);
            setAncientCaveMpConfig(null);
            setAncientCavePvpRoom(null);
            setAncientCavePrepLoadout(null);
            if (gold > 0 || exp > 0 || cleared) {
              const updated = wordFarmApi.claimAncientCaveReward({
                gold,
                exp,
                cleared,
                gameDay: worldEnvRef.current.day,
              });
              if (updated) setSnapshot(updated);
              soundFx.coinBuy();
              setToast(
                cleared
                  ? `🏆 Chinh phục Hang Cổ Phía Bắc! Nhận +${gold}G & +${exp} EXP!`
                  : `🕳️ Rời Hang Cổ Phía Bắc — Mang về +${gold}G & +${exp} EXP!`
              );
            } else {
              setToast('🏘️ Đã trở lại Làng Cổ.');
            }
          }}
        />
      )}

      {/* MODAL ĐẶT / ĐỔI TÊN NHÂN VẬT IN-GAME (BẮT BUỘC LẦN ĐẦU CHO MỌI TÀI KHOẢN CŨ & SAU RESET) */}
      {snapshot && !adminDashOpen && (!snapshot.hasChosenDisplayName || displayNameModalOpen) && (
        <DisplayNameSetupModal
          username={snapshot.username}
          currentDisplayName={snapshot.displayName}
          mandatory={!snapshot.hasChosenDisplayName}
          onSuccess={(updatedSnap) => {
            setSnapshot(updatedSnap);
            setDisplayNameModalOpen(false);
            setToast(`✨ Đã đặt tên nhân vật in-game thành "${updatedSnap.displayName}"!`);
          }}
          onClose={() => setDisplayNameModalOpen(false)}
        />
      )}

      {/* BẢNG TIN & CẬP NHẬT HỆ THỐNG (PATCH NOTES, GIÁ BÁN, SỰ KIỆN) */}
      {newsOpen && snapshot && !adminDashOpen && (
        <SystemNewsModal
          announcements={liveAnnouncements}
          onClose={() => setNewsOpen(false)}
        />
      )}

      {/* CẨM NANG HƯỚNG DẪN TÂN THỦ (TỰ MỞ KHI ĐĂNG KÝ MỚI HOẶC BẤM ❓ HƯỚNG DẪN) */}
      {guideOpen && snapshot && !adminDashOpen && (
        <NewPlayerGuideModal
          username={snapshot.displayName || snapshot.username}
          isWelcome={guideIsWelcome}
          onClose={() => {
            if (snapshot?.username) {
              try { localStorage.setItem(`wf_guide_seen_${String(snapshot.username).toLowerCase()}`, '1'); } catch {}
            }
            setGuideOpen(false);
            setGuideIsWelcome(false);
          }}
        />
      )}

      {/* POPUP CẢNH CÁO REALTIME TỪ QUẢN TRỊ VIÊN (GM WARNING) */}
      {gmPopupAlert && (
        <div className="modal-backdrop" style={{ zIndex: 10050 }} onClick={() => setGmPopupAlert(null)}>
          <div className="pixel-panel rpg-modal-shell is-danger" style={{ width: 'min(28rem, 94vw)', padding: '1rem 1.2rem' }} onClick={(e) => e.stopPropagation()}>
            <h3 className="rpg-modal-title" style={{ color: '#b91c1c', marginBottom: '0.45rem' }}>{gmPopupAlert.title}</h3>
            <p style={{ color: '#2b180a', fontSize: '0.96rem', marginBottom: '0.85rem', whiteSpace: 'pre-wrap' }}>{gmPopupAlert.message}</p>
            <div style={{ textAlign: 'right' }}>
              <button type="button" className="px-btn px-btn--red" onClick={() => setGmPopupAlert(null)}>ĐÃ HIỂU</button>
            </div>
          </div>
        </div>
      )}

      {/* HÒM THƯ QUÀ TẶNG & ĐỀN BÙ TỪ ADMIN */}
      {activeModal === 'mailbox' && (
        <MailboxModal
          onClose={() => setActiveModal(null)}
          onClaimed={(resData) => {
            if (resData?.newGold != null) {
              setSnapshot((prev) => (prev ? { ...prev, gold: resData.newGold, level: resData.newLevel ?? prev.level, exp: resData.newExp ?? prev.exp } : prev));
            }
            setToast(`🎁 Đã nhận quà từ Hòm thư thành công!`);
          }}
        />
      )}

      {/* PHÒNG TẬP CÂN BẰNG HANG CỔ PHÍA BẮC (TRAINING ROOM CHO SP.Admin / SuperAdmin) */}
      {canUseGmSandbox && trainingRoomOpen && (
        <AncientCaveBattleView
          snapshot={snapshot}
          trainingMode={true}
          onExit={() => setTrainingRoomOpen(false)}
        />
      )}

      {/* NÚT MỞ TRANG ADMIN DASHBOARD TOÀN QUYỀN (ĐỌC QUYỀN RBAC THẬT TỪ SERVER) */}
      {isDevAdminAccount && !adminDashOpen && (
        <button
          type="button"
          className={`admin-open-btn ${battleConfig ? 'in-battle' : ''}`}
          onClick={() => { soundFx.keyClick(); setAdminDashOpen(true); }}
          title={`Mở Trang Quản Trị (${adminMeta.adminRole})`}
        >
          🛡️ {adminMeta.adminRole === 'SP.Admin' ? 'SP.ADMIN' : 'ADMIN'}
        </button>
      )}

      {/* TRANG ADMIN DASHBOARD TOÀN QUYỀN (/wf-portal-9x hoặc nút 🛡️ ADMIN) */}
      {isDevAdminAccount && adminDashOpen && (
        <AdminDashboardPage
          adminUser={{ username: snapshot?.username, displayName: snapshot?.displayName, role: snapshot?.role, adminRole: adminMeta.adminRole }}
          onConfigApplied={() => {
            syncBroadcastFromLiveConfig();
            setSnapshot(prev => (prev ? { ...prev } : prev));
          }}
          onClose={() => {
            setAdminDashOpen(false);
            if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/wf-portal-9x')) {
              window.history.replaceState({}, '', '/');
            }
          }}
        />
      )}

      {/* KHUNG CHAT 5 KÊNH (THẾ GIỚI / MAP / NHÓM / THÌ THẦM / HỆ THỐNG) */}
      {snapshot && !adminDashOpen && (
        <ChatDock
          snapshot={snapshot}
          coopWorldState={{ hostUserId: coopHostUserId }}
          activeBattleId={battleConfig?.coopBattle?.battleId || null}
          onToast={setToast}
          onQuickAddFriend={async (uname) => {
            try {
              await wordFarmApi.sendFriendRequest(uname);
              setToast(`✅ Đã gửi lời mời kết bạn tới @${uname}!`);
            } catch (e) {
              setToast(toUserFriendlyError(e, 'Không thể gửi lời mời kết bạn.'));
            }
          }}
          systemNotices={liveBroadcast?.text ? [{ text: liveBroadcast.text }] : []}
        />
      )}

      {/* HIỆU ỨNG & CONSOLE MÃ CHEAT KIỂU GTA 5 */}
      <CheatOverlayFx
        banner={cheatBanner}
        consoleOpen={cheatConsoleOpen}
        onCloseConsole={() => setCheatConsoleOpen(false)}
        onSubmitCode={(code) => handleActivateCheat(code, showCheatBanner)}
        activeFx={cheatFxOverlay}
        activeCheats={activeCheats}
      />

      {/* BẢNG NỔI GM SANDBOX / TRAINING [F9] — CHỈ DÀNH CHO SP.Admin & SuperAdmin (KHÔNG HARD-CODE!) */}
      {canUseGmSandbox && !adminDashOpen && !trainingRoomOpen && (
        <DevAdminPanel
          open={devAdminOpen}
          onToggle={() => setDevAdminOpen(o => !o)}
          snapshot={snapshot}
          adminRole={adminMeta.adminRole}
          canUseSandbox={canUseGmSandbox}
          onOpenTrainingRoom={() => {
            setDevAdminOpen(false);
            setTrainingRoomOpen(true);
          }}
          inBattle={Boolean(battleConfig)}
          battleStageNumber={battleConfig?.stageNumber}
          battleControllerRef={battleControllerRef}
          onResetBattle={handleDevResetBattle}
          onJumpStage={handleDevJumpStage}
          onSafeExitBattle={handleDevSafeExitBattle}
          onDevRoleChange={handleDevRoleChange}
          onDevFarmAction={handleDevFarmAction}
          currentScene={inHouse ? 'house' : inMagicZone ? 'magic' : inVillage ? 'village' : 'farm'}
          playerPosRef={playerRef}
          onDevTeleport={handleDevTeleport}
          worldEnv={hudEnv}
          onDevWorldEnv={(action, val) => {
            const env = worldEnvRef.current;
            if (action === 'setSpeed') {
              env.speed = Number(val);
              env.paused = env.speed === 0;
            } else if (action === 'setTime') {
              env.minutes = Number(val);
            } else if (action === 'nextPhase') {
              jumpToNextTimePhase(env);
            } else if (action === 'addDay') {
              env.day += 1;
              env.minutes = 6 * 60 + 15;
              env.weather = rollNextWeather(env.weather);
            } else if (action === 'setWeather') {
              env.weather = val;
              env.nextWeatherInMin = 240 + Math.floor(Math.random() * 180);
              env.lightningAlpha = val === 'storm' ? 0.65 : 0;
            } else if (action === 'randomWeather') {
              env.weather = rollNextWeather(env.weather);
              env.nextWeatherInMin = 210 + Math.floor(Math.random() * 210);
              env.lightningAlpha = env.weather === 'storm' ? 0.65 : 0;
            } else if (action === 'toggleAutoWeather') {
              env.autoWeather = env.autoWeather === false ? true : false;
            }
            setHudEnv({ day: env.day, minutes: Math.floor(env.minutes), weather: env.weather, speed: env.speed ?? 1, autoWeather: env.autoWeather !== false });
          }}
        />
      )}
    </div>
  );
}

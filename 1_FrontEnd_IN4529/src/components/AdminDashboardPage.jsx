// ============================================================================
// AdminDashboardPage.jsx — Modern Dark Gaming Admin Dashboard (Word Farm)
// Layout: Collapsible Vertical Sidebar + Fixed Header + Modular Sections + RBAC
// ============================================================================
import React, { useEffect, useMemo, useState } from 'react';
import {
  CROPS,
  ROLES,
  PETS,
  COMBAT_ITEMS,
  HOUSE_DECOR_ITEMS,
  COLLECTIBLE_RARITIES,
  heroSpritePath,
} from '../data/gameCatalog';
import { getCurrentAdminConfig, getDefaultAdminConfig, ANNOUNCEMENT_CATEGORIES } from '../data/liveConfig';
import { wordFarmApi, getConnectionMode } from '../services/wordFarmApi';
import { toUserFriendlyError } from '../services/errorMessages';
import { soundFx } from '../game/soundFx';
import AdminChatCheatsSection from './admin/AdminChatCheatsSection';
import '../styles/adminDashboard.css';
import {
  IconDashboard,
  IconUsers,
  IconSwords,
  IconSprout,
  IconPackage,
  IconBook,
  IconSliders,
  IconGift,
  IconReport,
  IconShield,
  IconLogs,
  IconSettings,
  IconSearch,
  IconBell,
  IconMenu,
  IconCollapse,
  IconExpand,
  IconExit,
  IconSave,
  IconReset,
  IconRefresh,
  IconPlus,
  IconClose,
  IconAlert,
} from './admin/AdminIcons';
import AdminOverviewSection from './admin/AdminOverviewSection';
import AdminPlayersSection from './admin/AdminPlayersSection';
import AdminGmLiveSection from './admin/AdminGmLiveSection';
import AdminGmEventsMailSection from './admin/AdminGmEventsMailSection';
import AdminGmHealthSection from './admin/AdminGmHealthSection';
import { DthuThemeToggle, DthuButton } from './admin/dthuUi';

const NAV_GROUPS = [
  {
    id: 'general',
    label: 'TỔNG QUAN',
    items: [
      { id: 'overview', label: 'Dashboard', icon: IconDashboard, roles: ['SP.Admin', 'SuperAdmin', 'Moderator', 'Editor'] },
    ],
  },
  {
    id: 'gm',
    label: 'VẬN HÀNH LIVE (GM)',
    items: [
      { id: 'gm_live', label: 'Giám sát Live & PvP', icon: IconUsers, roles: ['SP.Admin', 'SuperAdmin', 'Moderator'] },
      { id: 'gm_events', label: 'Hòm thư & Sự kiện', icon: IconGift, roles: ['SP.Admin', 'SuperAdmin', 'Editor'] },
      { id: 'gm_health', label: 'Sức khỏe & Hoàn tác', icon: IconShield, roles: ['SP.Admin', 'SuperAdmin'] },
    ],
  },
  {
    id: 'game',
    label: 'QUẢN LÝ GAME',
    items: [
      { id: 'players', label: 'Người chơi', icon: IconUsers, roles: ['SP.Admin', 'SuperAdmin', 'Moderator'] },
      { id: 'heroes', label: 'Nhân vật', icon: IconSwords, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'crops', label: 'Nông sản', icon: IconSprout, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'catalog', label: 'Items / Nội thất / Pet', icon: IconPackage, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'vocabs', label: 'Từ vựng & Học tập', icon: IconBook, roles: ['SP.Admin', 'SuperAdmin', 'Editor'] },
    ],
  },
  {
    id: 'economy',
    label: 'KINH TẾ',
    items: [
      { id: 'rates', label: 'Tỷ lệ & Kinh tế', icon: IconSliders, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'giftcodes', label: 'Giftcode', icon: IconGift, roles: ['SP.Admin', 'SuperAdmin', 'Editor'] },
      { id: 'chatlog', label: 'Chat & Lọc từ', icon: IconLogs, roles: ['SP.Admin', 'SuperAdmin', 'Moderator'] },
      { id: 'cheats', label: 'Code Cheat', icon: IconSliders, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'reports', label: 'Báo cáo & Thống kê', icon: IconReport, roles: ['SP.Admin', 'SuperAdmin', 'Moderator', 'Editor'] },
    ],
  },
  {
    id: 'system',
    label: 'HỆ THỐNG',
    items: [
      { id: 'rbac', label: 'Phân quyền Admin', icon: IconShield, roles: ['SP.Admin', 'SuperAdmin'] },
      { id: 'logs', label: 'Nhật ký hoạt động', icon: IconLogs, roles: ['SP.Admin', 'SuperAdmin', 'Moderator'] },
      { id: 'settings', label: 'Cài đặt hệ thống', icon: IconSettings, roles: ['SP.Admin', 'SuperAdmin'] },
    ],
  },
];

const CONFIG_TABS = new Set(['heroes', 'crops', 'catalog', 'rates', 'settings']);

export default function AdminDashboardPage({ onClose, onConfigApplied, adminUser }) {
  const [tab, setTab] = useState('overview');
  const [darkMode, setDarkMode] = useState(() => {
    try { return localStorage.getItem('wf_admin_dthu_dark') === '1'; } catch { return false; }
  });
  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try { localStorage.setItem('wf_admin_dthu_dark', next ? '1' : '0'); } catch {}
      return next;
    });
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [catalogSub, setCatalogSub] = useState('items'); // 'items' | 'decor' | 'pets'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null); // { text, isErr }

  const [overview, setOverview] = useState(null);
  const [players, setPlayers] = useState([]);
  const [playersPage, setPlayersPage] = useState(1);
  const [playersMeta, setPlayersMeta] = useState({ totalItems: 0, totalPages: 1 });
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerFilter, setPlayerFilter] = useState('all'); // 'all' | 'online' | 'offline' | 'banned' | 'admin'
  const [adminAccounts, setAdminAccounts] = useState([]);

  const [viewingPlayer, setViewingPlayer] = useState(null);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [deductGoldTarget, setDeductGoldTarget] = useState(null);
  const [revokeRolesTarget, setRevokeRolesTarget] = useState(null);
  const [resetDataTarget, setResetDataTarget] = useState(null);
  const [banningPlayer, setBanningPlayer] = useState(null);
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({ username: '', password: '', displayName: '', fullStats: true });

  const [logSub, setLogSub] = useState('admin'); // 'admin' | 'server'
  const [adminLogs, setAdminLogs] = useState([]);
  const [adminLogsPage, setAdminLogsPage] = useState(1);
  const [adminLogsMeta, setAdminLogsMeta] = useState({ totalItems: 0, totalPages: 1 });
  const [serverLogs, setServerLogs] = useState([]);
  const [serverLogLevel, setServerLogLevel] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [autoRefreshLogs, setAutoRefreshLogs] = useState(false);

  const [vocabSub, setVocabSub] = useState('list'); // 'list' | 'analytics'
  const [vocabs, setVocabs] = useState([]);
  const [vocabsPage, setVocabsPage] = useState(1);
  const [vocabsMeta, setVocabsMeta] = useState({ totalItems: 0, totalPages: 1, categories: [] });
  const [vocabQuery, setVocabQuery] = useState('');
  const [vocabCatFilter, setVocabCatFilter] = useState('ALL');
  const [editingVocab, setEditingVocab] = useState(null);
  const [vocabAnalytics, setVocabAnalytics] = useState(null);

  const [reports, setReports] = useState([]);
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsMeta, setReportsMeta] = useState({ totalItems: 0, totalPages: 1 });
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');
  const [reportQuery, setReportQuery] = useState('');
  const [editingReport, setEditingReport] = useState(null);

  const [dangerConfirm, setDangerConfirm] = useState(null);
  const [dangerInput, setDangerInput] = useState('');

  const [giftcodes, setGiftcodes] = useState([]);
  const [gcForm, setGcForm] = useState({
    code: '',
    goldReward: 300,
    itemCode: '',
    itemQty: 1,
    maxUses: 100,
    note: '',
  });

  const [cfg, setCfg] = useState(() => getCurrentAdminConfig());
  const [newsForm, setNewsForm] = useState({
    id: null,
    category: 'update',
    version: '',
    title: '',
    body: '',
    pinned: false,
  });

  const persistAnnouncements = async (nextList, okMsg) => {
    const nextCfg = {
      ...cfg,
      system: { ...(cfg.system || {}), announcements: nextList },
    };
    setCfg(nextCfg);
    setSaving(true);
    try {
      await wordFarmApi.saveAdminConfig(nextCfg);
      soundFx.uiConfirm();
      showToast(okMsg);
      onConfigApplied?.();
    } catch (e) {
      soundFx.uiDenied();
      showToast(toUserFriendlyError(e, 'Không thể lưu thông báo hệ thống lên server!'), true);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAnnouncement = async (e) => {
    e.preventDefault();
    const title = newsForm.title.trim();
    if (!title) {
      showToast('Vui lòng nhập tiêu đề thông báo!', true);
      return;
    }
    const curList = Array.isArray(cfg.system?.announcements) ? [...cfg.system.announcements] : [];
    const entry = {
      id: newsForm.id || `news-${Date.now()}`,
      category: newsForm.category || 'update',
      version: newsForm.version.trim(),
      title,
      body: newsForm.body.trim(),
      pinned: Boolean(newsForm.pinned),
      createdAt: newsForm.id
        ? (curList.find(x => x.id === newsForm.id)?.createdAt || new Date().toISOString())
        : new Date().toISOString(),
      author: adminUser?.displayName || adminUser?.username || 'Admin',
    };
    const nextList = newsForm.id
      ? curList.map(x => (x.id === newsForm.id ? entry : x))
      : [entry, ...curList].slice(0, 40);
    setNewsForm({ id: null, category: 'update', version: '', title: '', body: '', pinned: false });
    await persistAnnouncements(
      nextList,
      newsForm.id ? '✅ Đã cập nhật bài thông báo trên toàn Server!' : '📰 Đã đăng thông báo mới tới toàn bộ người chơi!'
    );
  };

  const handleDeleteAnnouncement = async (id) => {
    const curList = Array.isArray(cfg.system?.announcements) ? cfg.system.announcements : [];
    const nextList = curList.filter(x => x.id !== id);
    await persistAnnouncements(nextList, '🗑️ Đã xóa bài thông báo hệ thống!');
  };

  const handleTogglePinAnnouncement = async (id) => {
    const curList = Array.isArray(cfg.system?.announcements) ? cfg.system.announcements : [];
    const nextList = curList.map(x => (x.id === id ? { ...x, pinned: !x.pinned } : x));
    await persistAnnouncements(nextList, '📌 Đã cập nhật trạng thái ghim thông báo!');
  };

  const handleAutoDraftEconomyNews = () => {
    const def = getDefaultAdminConfig();
    const lines = [];
    if (cfg.gacha?.costSingle !== def.gacha.costSingle || cfg.gacha?.costFive !== def.gacha.costFive) {
      lines.push(`- Gacha Cổ Vật: x1 = ${cfg.gacha?.costSingle}G, x5 = ${cfg.gacha?.costFive}G.`);
    }
    if (cfg.rates?.battleGoldMult !== def.rates.battleGoldMult || cfg.rates?.battleExpMult !== def.rates.battleExpMult) {
      lines.push(`- Tỷ lệ thưởng Hang Động: Vàng x${cfg.rates?.battleGoldMult}, EXP x${cfg.rates?.battleExpMult}.`);
    }
    const changedRoles = Object.values(ROLES).filter(r => (cfg.roles?.[r.id]?.price ?? r.price) !== def.roles[r.id]?.price);
    if (changedRoles.length > 0) {
      lines.push(`- Điều chỉnh giá mở khóa ${changedRoles.length} Hero (${changedRoles.slice(0, 4).map(r => `${r.nameVi}: ${cfg.roles[r.id].price}G`).join(', ')}${changedRoles.length > 4 ? '...' : ''}).`);
    }
    const changedCrops = CROPS.filter(c =>
      (cfg.crops?.[c.key]?.seedPrice ?? c.seedPrice) !== def.crops[c.key]?.seedPrice
      || (cfg.crops?.[c.key]?.sellPrice ?? c.sellPrice) !== def.crops[c.key]?.sellPrice
    );
    if (changedCrops.length > 0) {
      lines.push(`- Điều chỉnh giá ${changedCrops.length} loại Nông sản / Hạt giống.`);
    }
    const changedItems = COMBAT_ITEMS.filter(it => (cfg.items?.[it.code]?.price ?? it.price) !== def.items[it.code]?.price);
    if (changedItems.length > 0) {
      lines.push(`- Điều chỉnh giá ${changedItems.length} Vật phẩm chiến đấu trong Shop.`);
    }
    const changedPets = PETS.filter(p => (cfg.pets?.[p.id]?.price ?? p.price) !== def.pets[p.id]?.price);
    if (changedPets.length > 0) {
      lines.push(`- Điều chỉnh giá ${changedPets.length} Thú Cưng đồng hành.`);
    }
    if (lines.length === 0) {
      lines.push('- Điều chỉnh cân bằng giá vật phẩm và tỷ lệ thưởng toàn Server.');
    }
    setNewsForm({
      id: null,
      category: 'economy',
      version: '',
      title: 'Cập nhật điều chỉnh giá bán & cân bằng kinh tế Server',
      body: lines.join('\n'),
      pinned: false,
    });
    showToast('⚖️ Đã tự động soạn nháp tin Cân bằng giá — bạn có thể chỉnh sửa rồi bấm Đăng!');
  };

  const currentAdminRole = overview?.currentAdminRole || adminUser?.adminRole || 'SuperAdmin';
  const isSpAdmin = currentAdminRole === 'SP.Admin';
  const isFounder = (adminUser?.username || '').trim().toLowerCase() === 'thaihiep';
  const isSuperAdmin = isSpAdmin || currentAdminRole === 'SuperAdmin';
  const canManagePlayers = isSuperAdmin || currentAdminRole === 'Moderator';

  const visibleNavGroups = useMemo(() => {
    return NAV_GROUPS.map(g => ({
      ...g,
      items: g.items.filter(it => it.roles.includes(currentAdminRole)),
    })).filter(g => g.items.length > 0);
  }, [currentAdminRole]);

  const currentNavInfo = useMemo(() => {
    for (const g of NAV_GROUPS) {
      const found = g.items.find(i => i.id === tab);
      if (found) return { groupLabel: g.label, itemLabel: found.label };
    }
    return { groupLabel: 'TỔNG QUAN', itemLabel: 'Dashboard' };
  }, [tab]);

  const flashMsg = (text, isErr = false) => {
    const clean = isErr ? toUserFriendlyError(text, 'Thao tác chưa thể thực hiện. Vui lòng thử lại!') : text;
    setToast({ text: clean, isErr, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4800);
    return () => clearTimeout(t);
  }, [toast]);

  const navigateTo = (nextTab) => {
    soundFx.keyClick();
    setTab(nextTab);
    setDrawerOpen(false);
    setNotifOpen(false);
  };

  const loadPlayers = async (p = playersPage, q = playerQuery, f = playerFilter) => {
    try {
      const apiFilter = f === 'offline' ? 'all' : f;
      const res = await wordFarmApi.getAdminPlayers({ page: p, pageSize: 20, q, filter: apiFilter });
      setPlayers(res.items || []);
      setPlayersMeta({ totalItems: res.totalItems || 0, totalPages: res.totalPages || 1 });
    } catch {}
  };

  const loadAdminAccounts = async () => {
    try {
      const res = await wordFarmApi.getAdminPlayers({ page: 1, pageSize: 50, q: '', filter: 'admin' });
      setAdminAccounts(res.items || []);
    } catch {}
  };

  const loadAll = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const apiFilter = playerFilter === 'offline' ? 'all' : playerFilter;
      const [ov, pl] = await Promise.all([
        wordFarmApi.getAdminOverview(),
        wordFarmApi.getAdminPlayers({ page: playersPage, pageSize: 20, q: playerQuery, filter: apiFilter }),
      ]);
      setOverview(ov);
      setPlayers(pl.items || []);
      setPlayersMeta({ totalItems: pl.totalItems || 0, totalPages: pl.totalPages || 1 });
      setCfg(getCurrentAdminConfig());
    } catch (err) {
      const msg = toUserFriendlyError(err, 'Không thể tải dữ liệu Admin từ máy chủ.');
      setLoadError(msg);
      flashMsg(msg, true);
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async (lvl = serverLogLevel, p = adminLogsPage, q = logSearch) => {
    try {
      const [al, sl] = await Promise.all([
        wordFarmApi.getAdminAuditLogs({ page: p, pageSize: 25, q }),
        wordFarmApi.getServerLogs(lvl, 250),
      ]);
      setAdminLogs(al.items || []);
      setAdminLogsMeta({ totalItems: al.totalItems || 0, totalPages: al.totalPages || 1 });
      setServerLogs(sl);
    } catch {}
  };

  const loadVocabsAndAnalytics = async (p = vocabsPage, q = vocabQuery, cat = vocabCatFilter) => {
    try {
      const [vs, an] = await Promise.all([
        wordFarmApi.getAdminVocabs({ page: p, pageSize: 25, q, category: cat }),
        wordFarmApi.getAdminVocabAnalytics(),
      ]);
      setVocabs(vs.items || []);
      setVocabsMeta({ totalItems: vs.totalItems || 0, totalPages: vs.totalPages || 1, categories: vs.categories || [] });
      setVocabAnalytics(an);
    } catch {}
  };

  const loadReports = async (st = reportStatusFilter, p = reportsPage, q = reportQuery) => {
    try {
      const res = await wordFarmApi.getAdminReports({ status: st, page: p, pageSize: 15, q });
      setReports(res.items || []);
      setReportsMeta({ totalItems: res.totalItems || 0, totalPages: res.totalPages || 1 });
    } catch {}
  };

  const loadGiftcodes = async () => {
    try {
      const list = await wordFarmApi.getAdminGiftcodes();
      setGiftcodes(list);
    } catch {}
  };

  useEffect(() => {
    loadAll();
    loadLogs('ALL', 1, '');
    loadVocabsAndAnalytics(1, '', 'ALL');
    loadGiftcodes();
    loadReports('ALL', 1, '');
    loadAdminAccounts();
  }, []);

  useEffect(() => {
    if (tab === 'players') loadPlayers(playersPage, playerQuery, playerFilter);
  }, [tab, playersPage, playerQuery, playerFilter]);

  useEffect(() => {
    if (tab === 'rbac') loadAdminAccounts();
  }, [tab]);

  useEffect(() => {
    if (tab === 'vocabs') loadVocabsAndAnalytics(vocabsPage, vocabQuery, vocabCatFilter);
  }, [tab, vocabsPage, vocabQuery, vocabCatFilter]);

  useEffect(() => {
    if (tab === 'reports') loadReports(reportStatusFilter, reportsPage, reportQuery);
  }, [tab, reportStatusFilter, reportsPage, reportQuery]);

  useEffect(() => {
    if (tab === 'giftcodes') loadGiftcodes();
  }, [tab]);

  useEffect(() => {
    if (tab !== 'logs') return undefined;
    loadLogs(serverLogLevel, adminLogsPage, logSearch);
    if (!autoRefreshLogs) return undefined;
    const id = setInterval(() => loadLogs(serverLogLevel, adminLogsPage, logSearch), 5000);
    return () => clearInterval(id);
  }, [tab, serverLogLevel, autoRefreshLogs, adminLogsPage, logSearch]);

  // ====== HANDLERS (GIỮ NGUYÊN 100% API & LOGIC) ======
  const handleSaveConfig = async () => {
    if (!isSuperAdmin) return;
    setSaving(true);
    try {
      const { applied } = await wordFarmApi.saveAdminConfig(cfg);
      setCfg(applied);
      onConfigApplied?.(applied);
      soundFx.uiConfirm();
      flashMsg('Đã lưu & áp dụng cấu hình mới cho TOÀN SERVER thành công!');
      await loadAll();
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Lưu cấu hình thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleResetConfig = () => {
    if (!isSuperAdmin) return;
    setDangerInput('');
    setDangerConfirm({
      title: 'Khôi phục toàn bộ cấu hình về mặc định',
      desc: 'Thao tác này sẽ ghi đè toàn bộ giá bán, tỷ lệ Gacha, hệ số kinh tế và thông báo về mặc định gốc của game.',
      keyword: 'RESET',
      onConfirm: async () => {
        setSaving(true);
        try {
          const resetCfg = await wordFarmApi.resetAdminConfig();
          setCfg(resetCfg);
          onConfigApplied?.(resetCfg);
          soundFx.uiConfirm();
          flashMsg('Đã khôi phục toàn bộ cấu hình về mặc định ban đầu!');
          await loadAll();
        } catch (err) {
          flashMsg(err?.response?.data?.detail || err?.message || 'Khôi phục thất bại!', true);
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleResetAllPlayersData = () => {
    if (!isSuperAdmin) return;
    setDangerInput('');
    setDangerConfirm({
      title: 'Reset toàn bộ dữ liệu game của tất cả người chơi',
      desc: 'Đưa toàn bộ tài khoản về trạng thái tân thủ (Lv.1, 320G, Màn 1, xuất phát trong Nhà Chính có sẵn giường & nội thất, bắt buộc đặt Tên In-Game mới, xóa túi đồ/nông trại/BXH). GIỮ NGUYÊN toàn bộ tài khoản, mật khẩu, email, quyền Admin, bạn bè và cấu hình giá Shop.',
      keyword: 'RESET_ALL_PLAYERS',
      onConfirm: async () => {
        setSaving(true);
        try {
          const res = await wordFarmApi.adminResetAllPlayersData('RESET_ALL_PLAYERS', true);
          soundFx.uiConfirm();
          flashMsg(res?.message || `Đã reset dữ liệu của ${res?.resetCount ?? 0} tài khoản thành công!`);
          await loadAll();
        } catch (err) {
          flashMsg(err?.response?.data?.detail || err?.message || 'Reset dữ liệu người chơi thất bại!', true);
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleNormalizeGachaWeights = () => {
    const w = cfg.gacha.weights;
    const sum = (Number(w.common) || 0) + (Number(w.rare) || 0) + (Number(w.epic) || 0) + (Number(w.legendary) || 0);
    if (sum <= 0) {
      setCfg(prev => ({ ...prev, gacha: { ...prev.gacha, weights: { common: 75, rare: 23, epic: 1.995, legendary: 0.005 } } }));
      return;
    }
    const c = Number(((w.common / sum) * 100).toFixed(3));
    const r = Number(((w.rare / sum) * 100).toFixed(3));
    const e = Number(((w.epic / sum) * 100).toFixed(3));
    const l = Math.max(0, Number((100 - c - r - e).toFixed(3)));
    setCfg(prev => ({ ...prev, gacha: { ...prev.gacha, weights: { common: c, rare: r, epic: e, legendary: l } } }));
  };

  const scaleAllCropPrices = (mult) => {
    const def = getDefaultAdminConfig().crops;
    setCfg(prev => {
      const nextCrops = { ...prev.crops };
      for (const k of Object.keys(nextCrops)) {
        nextCrops[k] = {
          ...nextCrops[k],
          seedPrice: Math.max(1, Math.round(def[k].seedPrice * mult)),
          sellPrice: Math.max(1, Math.round(def[k].sellPrice * mult)),
        };
      }
      return { ...prev, crops: nextCrops };
    });
  };

  const handleSavePlayer = async () => {
    if (!editingPlayer || !isSuperAdmin) return;
    setSaving(true);
    try {
      await wordFarmApi.adminUpdatePlayer(editingPlayer.userId, {
        gold: Number(editingPlayer.gold),
        level: Number(editingPlayer.level),
        exp: Number(editingPlayer.exp),
        unlockedStage: Number(editingPlayer.unlockedStage),
        role: editingPlayer.role,
        unlockAllRoles: Boolean(editingPlayer.unlockAllRoles),
        adminRole: editingPlayer.adminRole || (editingPlayer.isAdmin ? 'SuperAdmin' : 'None'),
      });
      soundFx.uiConfirm();
      flashMsg(`Đã cập nhật hồ sơ người chơi '${editingPlayer.username}' trên Server!`);
      setEditingPlayer(null);
      await Promise.all([loadAll(), loadAdminAccounts()]);
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Cập nhật người chơi thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleChangeRbacRoleDirect = async (pl, nextRole) => {
    if (!isSuperAdmin || (pl.username || '').toLowerCase() === 'thaihiep') return;
    setSaving(true);
    try {
      await wordFarmApi.adminUpdatePlayer(pl.userId, { adminRole: nextRole, isAdmin: nextRole !== 'None' });
      await wordFarmApi.fetchLiveConfig();
      soundFx.uiConfirm();
      flashMsg(`Đã cập nhật quyền RBAC của '${pl.username}' thành ${nextRole}.`);
      await Promise.all([loadAll(), loadAdminAccounts()]);
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Cập nhật phân quyền thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAdmin = async () => {
    if (!isSuperAdmin) return;
    if (!newAdminForm.username.trim() || !newAdminForm.password) {
      flashMsg('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!', true);
      return;
    }
    setSaving(true);
    try {
      await wordFarmApi.adminCreateAdminAccount(newAdminForm);
      soundFx.uiConfirm();
      flashMsg(`Đã tạo tài khoản Admin mới '${newAdminForm.username.trim()}' thành công!`);
      setCreateAdminOpen(false);
      setNewAdminForm({ username: '', password: '', displayName: '', fullStats: true });
      await Promise.all([loadAll(), loadAdminAccounts()]);
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Tạo tài khoản Admin thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleKickPlayer = async (userId, username) => {
    if (!window.confirm(`Ngắt phiên (Kick) đăng nhập của '${username}' ngay lập tức?`)) return;
    try {
      await wordFarmApi.adminKickPlayer(userId);
      soundFx.uiConfirm();
      flashMsg(`Đã kick phiên đăng nhập của '${username}'!`);
      await loadAll();
    } catch (err) {
      flashMsg(err?.response?.data?.detail || err?.message || 'Kick thất bại!', true);
    }
  };

  const handleToggleAdminPermission = async (pl) => {
    if (!isSuperAdmin || !pl || (pl.username || '').toLowerCase() === 'thaihiep') return;
    const nextAdmin = !pl.isAdmin;
    const confirmMsg = nextAdmin
      ? `Cấp quyền Admin Dashboard (/wf-portal-9x) & Dev Tool [F9] cho tài khoản '${pl.username}'?`
      : `Thu hồi quyền Admin Dashboard & Dev Tool [F9] khỏi tài khoản '${pl.username}'?`;
    if (!window.confirm(confirmMsg)) return;
    setSaving(true);
    try {
      await wordFarmApi.adminUpdatePlayer(pl.userId, { isAdmin: nextAdmin });
      await wordFarmApi.fetchLiveConfig();
      soundFx.uiConfirm();
      flashMsg(
        nextAdmin
          ? `Đã cấp quyền Admin & Dev Tool [F9] cho '${pl.username}'!`
          : `Đã thu hồi quyền Admin & Dev Tool [F9] của '${pl.username}'.`
      );
      await Promise.all([loadAll(), loadAdminAccounts()]);
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Cập nhật quyền Admin thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlayer = (userId, username) => {
    if (!isSuperAdmin) return;
    setDangerInput('');
    setDangerConfirm({
      title: `Xóa vĩnh viễn tài khoản '${username}'`,
      desc: `Mọi dữ liệu nông trại, vàng, cổ vật, từ vựng và tiến trình của '${username}' sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
      keyword: username,
      onConfirm: async () => {
        try {
          await wordFarmApi.adminDeletePlayer(userId);
          soundFx.uiConfirm();
          flashMsg(`Đã xóa vĩnh viễn tài khoản '${username}'.`);
          await Promise.all([loadAll(), loadAdminAccounts()]);
        } catch (err) {
          flashMsg(err?.response?.data?.detail || err?.message || 'Xóa tài khoản thất bại!', true);
        }
      },
    });
  };

  const handleBanSubmit = async () => {
    if (!banningPlayer) return;
    setSaving(true);
    try {
      await wordFarmApi.adminBanPlayer(banningPlayer.userId, true, banningPlayer.reason);
      soundFx.uiConfirm();
      flashMsg(`Đã khóa tài khoản '${banningPlayer.username}' và ngắt phiên online!`);
      setBanningPlayer(null);
      await loadAll();
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Khóa tài khoản thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleUnbanPlayer = async (pl) => {
    if (!window.confirm(`Mở khóa (Unban) tài khoản '${pl.username}'?`)) return;
    try {
      await wordFarmApi.adminBanPlayer(pl.userId, false, '');
      soundFx.uiConfirm();
      flashMsg(`Đã mở khóa tài khoản '${pl.username}'.`);
      await loadAll();
    } catch (err) {
      flashMsg(err?.response?.data?.detail || err?.message || 'Mở khóa thất bại!', true);
    }
  };

  const handleUpdateReport = async (rep, status, adminNote = rep.adminNote) => {
    try {
      await wordFarmApi.adminUpdateReport(rep.id, { status, adminNote });
      soundFx.uiConfirm();
      flashMsg(`Đã cập nhật báo cáo "${rep.title}" → ${status}!`);
      setEditingReport(null);
      await Promise.all([loadReports(reportStatusFilter, reportsPage, reportQuery), loadAll()]);
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Cập nhật báo cáo thất bại!', true);
    }
  };

  const handleSaveVocab = async () => {
    if (!editingVocab) return;
    const payload = {
      word: (editingVocab.word || '').trim().toUpperCase(),
      meaningVi: (editingVocab.meaningVi || '').trim(),
      category: (editingVocab.category || 'Nông sản').trim(),
      clueVi: (editingVocab.clueVi || '').trim(),
    };
    if (!payload.word || !payload.meaningVi) {
      flashMsg('Vui lòng nhập đầy đủ Từ tiếng Anh và Nghĩa tiếng Việt!', true);
      return;
    }
    setSaving(true);
    try {
      if (editingVocab.id) {
        await wordFarmApi.adminUpdateVocab(editingVocab.id, payload);
        flashMsg(`Đã cập nhật từ vựng #${editingVocab.id} (${payload.word})!`);
      } else {
        await wordFarmApi.adminCreateVocab(payload);
        flashMsg(`Đã thêm từ vựng mới '${payload.word}' vào kho!`);
      }
      soundFx.uiConfirm();
      setEditingVocab(null);
      await loadVocabsAndAnalytics();
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Lưu từ vựng thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVocab = async (v) => {
    if (!window.confirm(`Xóa vĩnh viễn từ vựng '${v.word}' (${v.meaningVi}) khỏi kho?`)) return;
    try {
      await wordFarmApi.adminDeleteVocab(v.id);
      soundFx.uiConfirm();
      flashMsg(`Đã xóa từ '${v.word}'.`);
      await loadVocabsAndAnalytics();
    } catch (err) {
      flashMsg(err?.response?.data?.detail || err?.message || 'Xóa từ vựng thất bại!', true);
    }
  };

  const handleCreateGiftcode = async () => {
    const code = (gcForm.code || '').trim().toUpperCase();
    if (code.length < 3) {
      flashMsg('Mã Giftcode phải dài tối thiểu 3 ký tự!', true);
      return;
    }
    setSaving(true);
    try {
      await wordFarmApi.adminCreateGiftcode({
        code,
        goldReward: Math.min(10000000, Math.max(0, Math.round(Number(gcForm.goldReward) || 0))),
        itemCode: gcForm.itemCode || null,
        itemQty: gcForm.itemCode ? Math.min(99, Math.max(1, Math.round(Number(gcForm.itemQty) || 1))) : 0,
        maxUses: Math.min(1000000, Math.max(1, Math.round(Number(gcForm.maxUses) || 100))),
        note: gcForm.note || '',
      });
      soundFx.uiConfirm();
      flashMsg(`Đã tạo mã Giftcode '${code}' thành công!`);
      setGcForm({ code: '', goldReward: 300, itemCode: '', itemQty: 1, maxUses: 100, note: '' });
      await loadGiftcodes();
    } catch (err) {
      soundFx.uiDenied();
      flashMsg(err?.response?.data?.detail || err?.message || 'Tạo Giftcode thất bại!', true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleGiftcode = async (gc) => {
    try {
      await wordFarmApi.adminToggleGiftcode(gc.code);
      soundFx.uiConfirm();
      flashMsg(`Đã ${gc.isActive ? 'tạm khóa' : 'mở lại'} mã Giftcode '${gc.code}'.`);
      await loadGiftcodes();
    } catch (err) {
      flashMsg(err?.response?.data?.detail || err?.message || 'Cập nhật trạng thái thất bại!', true);
    }
  };

  const handleDeleteGiftcode = async (gc) => {
    if (!window.confirm(`Xóa vĩnh viễn mã Giftcode '${gc.code}'?`)) return;
    try {
      await wordFarmApi.adminDeleteGiftcode(gc.code);
      soundFx.uiConfirm();
      flashMsg(`Đã xóa mã Giftcode '${gc.code}'.`);
      await loadGiftcodes();
    } catch (err) {
      flashMsg(err?.response?.data?.detail || err?.message || 'Xóa Giftcode thất bại!', true);
    }
  };

  const vocabCategories = useMemo(() => ['ALL', ...(vocabsMeta.categories || [])], [vocabsMeta.categories]);
  const gachaWeightTotal = useMemo(() => {
    const w = cfg.gacha?.weights || {};
    return Number(((Number(w.common) || 0) + (Number(w.rare) || 0) + (Number(w.epic) || 0) + (Number(w.legendary) || 0)).toFixed(3));
  }, [cfg.gacha?.weights]);

  // Global Search quick suggestions (từ dữ liệu thật + menu hợp lệ theo RBAC)
  const searchSuggestions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const hits = [];
    for (const g of visibleNavGroups) {
      for (const item of g.items) {
        if (item.label.toLowerCase().includes(q)) {
          hits.push({ key: `nav-${item.id}`, label: item.label, sub: g.label, action: () => navigateTo(item.id) });
        }
      }
    }
    if (canManagePlayers) {
      for (const pl of players.slice(0, 20)) {
        if (`${pl.username} ${pl.email || ''} ${pl.displayName || ''}`.toLowerCase().includes(q)) {
          hits.push({
            key: `pl-${pl.userId}`,
            label: pl.username,
            sub: `Người chơi • Lv.${pl.level} • ${Number(pl.gold || 0).toLocaleString('vi-VN')}G`,
            action: () => {
              setPlayerQuery(pl.username);
              setPlayersPage(1);
              navigateTo('players');
            },
          });
        }
      }
    }
    for (const v of vocabs.slice(0, 20)) {
      if (`${v.word} ${v.meaningVi}`.toLowerCase().includes(q)) {
        hits.push({
          key: `vc-${v.id}`,
          label: `${v.word} — ${v.meaningVi}`,
          sub: `Từ vựng • ${v.category}`,
          action: () => {
            setVocabQuery(v.word);
            setVocabsPage(1);
            navigateTo('vocabs');
          },
        });
      }
    }
    return hits.slice(0, 8);
  }, [globalSearch, visibleNavGroups, players, vocabs, canManagePlayers]);

  // Thông báo thật cho chuông Header
  const notifications = useMemo(() => {
    const list = [];
    if ((overview?.openReports || 0) > 0) {
      list.push({ id: 'rep', title: `${overview.openReports} báo cáo chưa xử lý`, sub: 'Bấm để mở trang Báo cáo & Thống kê', target: 'reports' });
    }
    if (cfg?.system?.maintenanceMode) {
      list.push({ id: 'mnt', title: 'Chế độ Bảo Trì đang kích hoạt', sub: 'Người chơi thường tạm không thể đăng nhập', target: 'settings' });
    }
    const errCount = serverLogs.filter(l => l.level === 'ERROR').length;
    if (errCount > 0) {
      list.push({ id: 'err', title: `${errCount} lỗi ERROR trong Log Server`, sub: 'Kiểm tra chi tiết tại Nhật ký hoạt động', target: 'logs' });
    }
    if ((overview?.onlineCount || 0) > 0) {
      list.push({ id: 'onl', title: `${overview.onlineCount} người chơi đang Online`, sub: 'Theo dõi Single Session tại Dashboard', target: 'overview' });
    }
    return list;
  }, [overview, cfg, serverLogs]);

  const adminName = adminUser?.username || 'Admin';
  const adminInitials = adminName.slice(0, 2).toUpperCase();

  // Thanh hành động lưu/mặc định chỉ xuất hiện trong các trang cấu hình server
  const renderConfigBar = (contextLabel) => {
    if (!CONFIG_TABS.has(tab)) return null;
    return (
      <div className="adm-config-bar">
        <div className="adm-config-bar-info">
          <IconSliders size={16} />
          <span>
            Khu vực cấu hình: <strong>{contextLabel}</strong>
            {overview?.configUpdatedAtUtc && (
              <> • Cập nhật cuối: {new Date(overview.configUpdatedAtUtc).toLocaleString('vi-VN')}</>
            )}
          </span>
        </div>
        <div className="adm-config-bar-actions">
          <button
            className="adm-btn adm-btn--danger adm-btn--sm"
            onClick={handleResetConfig}
            disabled={saving || !isSuperAdmin}
            title={isSuperAdmin ? 'Khôi phục toàn bộ cấu hình về mặc định (yêu cầu gõ RESET)' : 'Chỉ SuperAdmin mới có quyền'}
          >
            <IconReset size={14} /> Mặc định
          </button>
          <button
            className="adm-btn adm-btn--primary adm-btn--sm"
            onClick={handleSaveConfig}
            disabled={saving || !isSuperAdmin}
            title={isSuperAdmin ? 'Lưu & áp dụng ngay cho toàn bộ người chơi trên Server' : 'Chỉ SuperAdmin mới có quyền'}
          >
            <IconSave size={14} /> {saving ? 'Đang lưu...' : 'Lưu & Áp dụng toàn Server'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={`adm-shell${darkMode ? ' dark' : ''}`}>
      {/* BACKDROP CHO MOBILE DRAWER */}
      <div
        className={`adm-drawer-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      {/* SIDEBAR DỌC BÊN TRÁI (DThU APPSHELL NAVY #003a61) */}
      <aside className={`adm-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''} ${drawerOpen ? 'is-drawer-open' : ''}`}>
        <div className="adm-sidebar-brand">
          <div className="adm-brand-left">
            <div className="adm-brand-logo">WF</div>
            {!sidebarCollapsed && (
              <div className="adm-brand-text">
                <div className="adm-brand-title">WORD FARM</div>
                <div className="adm-brand-sub">DThU Admin Portal</div>
              </div>
            )}
          </div>
          <button
            className="adm-collapse-btn"
            onClick={() => setSidebarCollapsed(c => !c)}
            title={sidebarCollapsed ? 'Mở rộng Sidebar' : 'Thu gọn Sidebar'}
          >
            {sidebarCollapsed ? <IconExpand size={16} /> : <IconCollapse size={16} />}
          </button>
        </div>

        <nav className="adm-sidebar-nav">
          {visibleNavGroups.map(group => (
            <div className="adm-nav-group" key={group.id}>
              <div className="adm-nav-group-label">
                {sidebarCollapsed ? '•••' : group.label}
              </div>
              {group.items.map(item => {
                const IconComp = item.icon;
                const isActive = tab === item.id;
                const badgeCount = item.id === 'reports' ? (overview?.openReports || 0) : 0;
                return (
                  <button
                    key={item.id}
                    className={`adm-nav-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => navigateTo(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <IconComp size={18} />
                    {!sidebarCollapsed && <span>{item.label}</span>}
                    {badgeCount > 0 && <span className="adm-nav-badge">{badgeCount}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-foot">
          {!sidebarCollapsed ? (
            <>
              <span>Kết nối: <strong style={{ color: '#cbd5e1' }}>{getConnectionMode()}</strong></span>
              <span className="adm-badge adm-badge--online" style={{ padding: '1px 7px', fontSize: 10 }}>LIVE</span>
            </>
          ) : (
            <span className="adm-dot" style={{ color: '#10b981', margin: '0 auto' }} title={`Kết nối: ${getConnectionMode()}`} />
          )}
        </div>
      </aside>

      {/* CỘT NỘI DUNG PHẢI */}
      <div className="adm-main-col">
        {/* HEADER CỐ ĐỊNH */}
        <header className="adm-header">
          <div className="adm-header-left">
            <button
              className="adm-mobile-menu-btn"
              onClick={() => setDrawerOpen(o => !o)}
              title="Mở menu điều hướng"
            >
              <IconMenu size={18} />
            </button>
            <div className="adm-breadcrumb">
              <span>Word Farm</span>
              <span>/</span>
              <span>{currentNavInfo.groupLabel}</span>
              <span>/</span>
              <strong>{currentNavInfo.itemLabel}</strong>
            </div>
          </div>

          <div className="adm-header-center">
            <div className="adm-global-search">
              <IconSearch size={15} />
              <input
                type="text"
                placeholder="Tìm nhanh trang, người chơi, từ vựng..."
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={e => setGlobalSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && searchSuggestions.length > 0) {
                    searchSuggestions[0].action();
                    setGlobalSearch('');
                  }
                }}
              />
              {globalSearch && (
                <button
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'inline-flex' }}
                  onClick={() => setGlobalSearch('')}
                >
                  <IconClose size={14} />
                </button>
              )}
            </div>
            {searchFocused && globalSearch.trim() && (
              <div className="adm-search-popover">
                {searchSuggestions.length === 0 ? (
                  <div className="adm-empty" style={{ padding: '14px 10px' }}>Không có kết quả phù hợp.</div>
                ) : (
                  searchSuggestions.map(hit => (
                    <button
                      key={hit.key}
                      className="adm-search-hit"
                      onMouseDown={e => {
                        e.preventDefault();
                        hit.action();
                        setGlobalSearch('');
                      }}
                    >
                      <strong>{hit.label}</strong>
                      <span className="adm-cell-sub">{hit.sub}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="adm-header-right">
            <DthuThemeToggle dark={darkMode} onToggle={toggleDarkMode} />

            <div className="adm-notif-wrap">
              <button
                className="adm-icon-btn"
                onClick={() => setNotifOpen(o => !o)}
                title="Thông báo hệ thống"
              >
                <IconBell size={17} />
                {((overview?.openReports || 0) > 0 || cfg?.system?.maintenanceMode) && (
                  <span className="adm-notif-dot" />
                )}
              </button>
              {notifOpen && (
                <div className="adm-notif-popover">
                  <div className="adm-notif-head">
                    <span>Thông báo hệ thống</span>
                    <span className="adm-badge adm-badge--amber">{notifications.length}</span>
                  </div>
                  <div className="adm-notif-list">
                    {notifications.length === 0 ? (
                      <div className="adm-empty" style={{ padding: '18px 12px' }}>Không có cảnh báo mới.</div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          className="adm-notif-item"
                          onClick={() => navigateTo(n.target)}
                        >
                          <IconAlert size={15} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                            <div className="adm-cell-sub">{n.sub}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="adm-profile-chip" title={`Tài khoản: ${adminName} (${currentAdminRole})`}>
              <span className="adm-avatar">{adminInitials}</span>
              <div className="adm-profile-meta">
                <span className="adm-profile-name">{adminName}</span>
                <span className="adm-profile-role">{currentAdminRole}</span>
              </div>
            </div>

            <DthuButton variant="outline" onClick={onClose} title="Đóng Admin Dashboard và quay lại game">
              <IconExit size={15} /> Về Game
            </DthuButton>
          </div>
        </header>

        {/* NỘI DUNG WORKSPACE */}
        <main className="adm-content">
          {loadError && (
            <div className="adm-error-box" style={{ maxWidth: 1440, margin: '0 auto 16px' }}>
              <span>{loadError}</span>
              <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadAll}>
                <IconRefresh size={14} /> Thử tải lại
              </button>
            </div>
          )}

          {loading && !overview ? (
            <div className="adm-page">
              <div className="adm-skeleton" style={{ height: 52, width: '40%' }} />
              <div className="adm-skeleton-grid">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="adm-skeleton" style={{ height: 112 }} />
                ))}
              </div>
              <div className="adm-grid-2">
                <div className="adm-skeleton" style={{ height: 280 }} />
                <div className="adm-skeleton" style={{ height: 280 }} />
              </div>
            </div>
          ) : (
            <>
              {/* 1. DASHBOARD TỔNG QUAN */}
              {tab === 'overview' && (
                <AdminOverviewSection
                  overview={overview}
                  players={players}
                  adminLogs={adminLogs}
                  serverLogs={serverLogs}
                  cfg={cfg}
                  onNavigate={navigateTo}
                  onKickPlayer={handleKickPlayer}
                  onRefresh={loadAll}
                  canManagePlayers={canManagePlayers}
                  isSuperAdmin={isSuperAdmin}
                />
              )}

              {/* 1B. GIÁM SÁT LIVE & PHÒNG PVP */}
              {tab === 'gm_live' && canManagePlayers && (
                <AdminGmLiveSection
                  currentAdminRole={currentAdminRole}
                  onToast={flashMsg}
                />
              )}

              {/* 1C. HÒM THƯ QUÀ TẶNG, SỰ KIỆN & BẢO TRÌ HẸN GIỜ */}
              {tab === 'gm_events' && (isSuperAdmin || currentAdminRole === 'Editor') && (
                <AdminGmEventsMailSection
                  currentAdminRole={currentAdminRole}
                  onToast={flashMsg}
                />
              )}

              {/* 1D. SỨC KHỎE HỆ THỐNG, CẢNH BÁO & HOÀN TÁC */}
              {tab === 'gm_health' && isSuperAdmin && (
                <AdminGmHealthSection onToast={flashMsg} />
              )}

              {/* 2. QUẢN LÝ NGƯỜI CHƠI */}
              {tab === 'players' && canManagePlayers && (
                <AdminPlayersSection
                  overview={overview}
                  players={players}
                  playersPage={playersPage}
                  playersMeta={playersMeta}
                  playerQuery={playerQuery}
                  playerFilter={playerFilter}
                  setPlayersPage={setPlayersPage}
                  setPlayerQuery={setPlayerQuery}
                  setPlayerFilter={setPlayerFilter}
                  isSuperAdmin={isSuperAdmin}
                  saving={saving}
                  onOpenCreateAdmin={() => setCreateAdminOpen(true)}
                  onViewPlayer={setViewingPlayer}
                  onEditPlayer={setEditingPlayer}
                  onDeductGold={(pl) => setDeductGoldTarget({
                    userId: pl.userId,
                    username: pl.username,
                    gold: Number(pl.gold || 0),
                    amount: Math.min(Number(pl.gold || 0), 1000),
                    setZero: false,
                    reason: '',
                  })}
                  onRevokeRoles={(pl) => setRevokeRolesTarget({
                    userId: pl.userId,
                    username: pl.username,
                    role: pl.role || 'Farmer',
                    unlockedRoles: Array.isArray(pl.unlockedRoles) ? pl.unlockedRoles : [pl.role || 'Farmer'],
                    selected: [],
                    revokeAll: false,
                    reason: '',
                  })}
                  onResetPlayerData={(pl) => setResetDataTarget({
                    userId: pl.userId,
                    username: pl.username,
                    gold: Number(pl.gold || 0),
                    level: pl.level || 1,
                    role: pl.role || 'Farmer',
                    reason: '',
                  })}
                  onToggleAdmin={handleToggleAdminPermission}
                  onBanPlayer={setBanningPlayer}
                  onUnbanPlayer={handleUnbanPlayer}
                  onKickPlayer={handleKickPlayer}
                  onDeletePlayer={handleDeletePlayer}
                />
              )}

              {/* 3. QUẢN LÝ 11 NHÂN VẬT (HERO) */}
              {tab === 'heroes' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Quản lý Nhân vật (11 Hero)</h2>
                      <p className="adm-page-desc">Điều chỉnh giá mở khóa và cây trồng yêu thích của từng nhân vật trên toàn server.</p>
                    </div>
                  </div>
                  {renderConfigBar('11 Nhân vật (Hero)')}
                  <div className="adm-card">
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Nhân vật</th>
                            <th>Tầm đánh</th>
                            <th>Kỹ năng đặc trưng</th>
                            <th>Cây yêu thích</th>
                            <th style={{ textAlign: 'right' }}>Giá mở khóa (G)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.values(ROLES).map(r => {
                            const row = cfg.roles[r.id] || { price: r.price, favorite: r.favorite };
                            return (
                              <tr key={r.id}>
                                <td>
                                  <div className="adm-item-cell">
                                    <img src={heroSpritePath(r.id, 'south')} alt={r.nameVi} />
                                    <div>
                                      <div className="adm-cell-title">{r.nameVi}</div>
                                      <div className="adm-cell-sub">{r.id}</div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span className={`adm-badge ${r.attackStyle === 'ranged' ? 'adm-badge--info' : 'adm-badge--amber'}`}>
                                    {r.attackStyle === 'ranged' ? 'Tầm xa' : 'Cận chiến'}
                                  </span>
                                </td>
                                <td className="adm-cell-sub" style={{ maxWidth: 340 }}>{r.skillShort}</td>
                                <td>
                                  <select
                                    className="adm-select"
                                    value={row.favorite || 'corn'}
                                    onChange={e => setCfg(p => ({ ...p, roles: { ...p.roles, [r.id]: { ...row, favorite: e.target.value } } }))}
                                  >
                                    {CROPS.map(c => <option key={c.key} value={c.key}>{c.nameVi}</option>)}
                                  </select>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  {r.id === 'Farmer' ? (
                                    <span className="adm-cell-sub">Mặc định (0G)</span>
                                  ) : (
                                    <input
                                      type="number"
                                      min="0"
                                      max="100000"
                                      className="adm-input adm-input--num"
                                      value={row.price}
                                      onChange={e => setCfg(p => ({ ...p, roles: { ...p.roles, [r.id]: { ...row, price: Number(e.target.value) } } }))}
                                    />
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. QUẢN LÝ 11 NÔNG SẢN */}
              {tab === 'crops' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Quản lý 11 Nông sản</h2>
                      <p className="adm-page-desc">Cân chỉnh chỉ số HP khi vào Hang, thời gian chín, giá hạt giống và giá bán quả.</p>
                    </div>
                    <div className="adm-toolbar-group">
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => scaleAllCropPrices(0.8)}>×0.8 Giá</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => scaleAllCropPrices(1.0)}>×1.0 Gốc</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => scaleAllCropPrices(1.5)}>×1.5 Giá</button>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => scaleAllCropPrices(2.0)}>×2.0 Giá</button>
                    </div>
                  </div>
                  {renderConfigBar('11 Loại Nông sản')}
                  <div className="adm-card">
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Cây trồng</th>
                            <th>HP Hang</th>
                            <th>Thời gian chín (s)</th>
                            <th>Giá Hạt giống (G)</th>
                            <th>Giá Bán Quả (G)</th>
                            <th style={{ textAlign: 'right' }}>Giá Quả Chín (2×)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {CROPS.map(c => {
                            const row = cfg.crops[c.key] || c;
                            return (
                              <tr key={c.key}>
                                <td>
                                  <div className="adm-item-cell">
                                    <img src={c.icon} alt={c.nameVi} />
                                    <div>
                                      <div className="adm-cell-title">{c.nameVi}</div>
                                      <div className="adm-cell-sub">{c.nameEn}</div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <input type="number" min="1" max="10" className="adm-input adm-input--num" value={row.hp}
                                    onChange={e => setCfg(p => ({ ...p, crops: { ...p.crops, [c.key]: { ...row, hp: Number(e.target.value) } } }))} />
                                </td>
                                <td>
                                  <input type="number" min="3" max="600" className="adm-input adm-input--num" value={row.growSec}
                                    onChange={e => setCfg(p => ({ ...p, crops: { ...p.crops, [c.key]: { ...row, growSec: Number(e.target.value) } } }))} />
                                </td>
                                <td>
                                  <input type="number" min="1" max="5000" className="adm-input adm-input--num" value={row.seedPrice}
                                    onChange={e => setCfg(p => ({ ...p, crops: { ...p.crops, [c.key]: { ...row, seedPrice: Number(e.target.value) } } }))} />
                                </td>
                                <td>
                                  <input type="number" min="1" max="10000" className="adm-input adm-input--num" value={row.sellPrice}
                                    onChange={e => setCfg(p => ({ ...p, crops: { ...p.crops, [c.key]: { ...row, sellPrice: Number(e.target.value) } } }))} />
                                </td>
                                <td style={{ textAlign: 'right' }} className="adm-gold">
                                  {Math.ceil((Number(row.sellPrice) || 1) * 2).toLocaleString('vi-VN')}G
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. ITEMS / NỘI THẤT / PET */}
              {tab === 'catalog' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Items / Nội thất / Thú cưng</h2>
                      <p className="adm-page-desc">Điều chỉnh giá bán vật phẩm chiến đấu, đồ trang trí nhà chính và thú cưng đồng hành.</p>
                    </div>
                    <div className="adm-seg-tabs">
                      <button className={`adm-seg-btn ${catalogSub === 'items' ? 'is-active' : ''}`} onClick={() => setCatalogSub('items')}>
                        24 Vật phẩm Hang
                      </button>
                      <button className={`adm-seg-btn ${catalogSub === 'decor' ? 'is-active' : ''}`} onClick={() => setCatalogSub('decor')}>
                        26 Đồ Nội thất
                      </button>
                      <button className={`adm-seg-btn ${catalogSub === 'pets' ? 'is-active' : ''}`} onClick={() => setCatalogSub('pets')}>
                        8 Thú cưng
                      </button>
                    </div>
                  </div>
                  {renderConfigBar('Vật phẩm, Nội thất & Thú cưng')}
                  <div className="adm-card">
                    {catalogSub === 'items' && (
                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead>
                            <tr>
                              <th>Vật phẩm</th>
                              <th>Tier</th>
                              <th>Công dụng</th>
                              <th style={{ textAlign: 'right' }}>Giá mua (G)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {COMBAT_ITEMS.map(it => {
                              const row = cfg.items[it.code] || { price: it.price };
                              return (
                                <tr key={it.code}>
                                  <td>
                                    <div className="adm-item-cell">
                                      <img src={it.icon} alt={it.nameEn} />
                                      <span className="adm-cell-title">{it.nameEn}</span>
                                    </div>
                                  </td>
                                  <td><span className="adm-badge adm-badge--amber">{it.tier === 'SPlus' ? 'S+' : it.tier}</span></td>
                                  <td className="adm-cell-sub">{it.descVi || it.descEn}</td>
                                  <td style={{ textAlign: 'right' }}>
                                    <input type="number" min="1" max="20000" className="adm-input adm-input--num" value={row.price}
                                      onChange={e => setCfg(p => ({ ...p, items: { ...p.items, [it.code]: { price: Number(e.target.value) } } }))} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {catalogSub === 'decor' && (
                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead>
                            <tr>
                              <th>Nội thất</th>
                              <th>Danh mục</th>
                              <th>Kích thước</th>
                              <th style={{ textAlign: 'right' }}>Giá mua (G)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {HOUSE_DECOR_ITEMS.map(d => {
                              const row = cfg.decor[d.key] || { price: d.price };
                              return (
                                <tr key={d.key}>
                                  <td>
                                    <div className="adm-item-cell">
                                      <img src={d.icon} alt={d.nameVi} />
                                      <span className="adm-cell-title">{d.nameVi}</span>
                                    </div>
                                  </td>
                                  <td><span className="adm-badge adm-badge--offline">{d.category}</span></td>
                                  <td className="adm-cell-sub">{d.w}×{d.h} ô ({d.layer})</td>
                                  <td style={{ textAlign: 'right' }}>
                                    <input type="number" min="1" max="20000" className="adm-input adm-input--num" value={row.price}
                                      onChange={e => setCfg(p => ({ ...p, decor: { ...p.decor, [d.key]: { price: Number(e.target.value) } } }))} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {catalogSub === 'pets' && (
                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead>
                            <tr>
                              <th>Thú cưng</th>
                              <th>Kỹ năng</th>
                              <th>Giá nhận nuôi (G)</th>
                              <th style={{ textAlign: 'right' }}>Hồi chiêu (lượt)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {PETS.map(pet => {
                              const row = cfg.pets[pet.id] || { price: pet.price, cooldown: pet.cooldown };
                              return (
                                <tr key={pet.id}>
                                  <td>
                                    <div className="adm-item-cell">
                                      <img src={pet.icon} alt={pet.nameVi} />
                                      <div>
                                        <div className="adm-cell-title">{pet.nameVi}</div>
                                        <div className="adm-cell-sub">{pet.title}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="adm-cell-sub">{pet.skillName}: {pet.activeShort}</td>
                                  <td>
                                    <input type="number" min="0" max="20000" className="adm-input adm-input--num" value={row.price}
                                      onChange={e => setCfg(p => ({ ...p, pets: { ...p.pets, [pet.id]: { ...row, price: Number(e.target.value) } } }))} />
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <input type="number" min="1" max="8" className="adm-input adm-input--num" value={row.cooldown}
                                      onChange={e => setCfg(p => ({ ...p, pets: { ...p.pets, [pet.id]: { ...row, cooldown: Number(e.target.value) } } }))} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 6. TỪ VỰNG & HỌC TẬP */}
              {tab === 'vocabs' && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Từ vựng & Học tập</h2>
                      <p className="adm-page-desc">Biên tập kho từ vựng tiếng Anh live và theo dõi tỷ lệ thuộc từ toàn server.</p>
                    </div>
                    <div className="adm-seg-tabs">
                      <button className={`adm-seg-btn ${vocabSub === 'list' ? 'is-active' : ''}`} onClick={() => setVocabSub('list')}>
                        Kho từ vựng ({vocabsMeta.totalItems})
                      </button>
                      <button className={`adm-seg-btn ${vocabSub === 'analytics' ? 'is-active' : ''}`} onClick={() => setVocabSub('analytics')}>
                        Thống kê học tập
                      </button>
                    </div>
                  </div>

                  {vocabSub === 'list' ? (
                    <div className="adm-card">
                      <div className="adm-toolbar">
                        <div className="adm-toolbar-group">
                          <input
                            type="text"
                            className="adm-input adm-input--search"
                            placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt..."
                            value={vocabQuery}
                            onChange={e => { setVocabQuery(e.target.value); setVocabsPage(1); }}
                          />
                          <select className="adm-select" value={vocabCatFilter} onChange={e => { setVocabCatFilter(e.target.value); setVocabsPage(1); }}>
                            {vocabCategories.map(c => (
                              <option key={c} value={c}>{c === 'ALL' ? 'Tất cả chủ đề' : c}</option>
                            ))}
                          </select>
                        </div>
                        <button
                          className="adm-btn adm-btn--primary"
                          onClick={() => setEditingVocab({ id: null, word: '', meaningVi: '', category: 'Trái cây', clueVi: '' })}
                        >
                          <IconPlus size={15} /> Thêm từ mới
                        </button>
                      </div>

                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Từ tiếng Anh</th>
                              <th>Nghĩa tiếng Việt</th>
                              <th>Chủ đề</th>
                              <th>Câu gợi ý</th>
                              <th>Thuộc / Cần ôn</th>
                              <th style={{ textAlign: 'right' }}>Thao tác</th>
                            </tr>
                          </thead>
                          <tbody>
                            {vocabs.map(v => (
                              <tr key={v.id}>
                                <td className="adm-cell-sub">{v.id}</td>
                                <td><strong style={{ color: '#fbbf24' }}>{v.word}</strong></td>
                                <td>{v.meaningVi}</td>
                                <td><span className="adm-badge adm-badge--offline">{v.category}</span></td>
                                <td className="adm-cell-sub" style={{ maxWidth: 300 }}>{v.clueVi}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>
                                  <span style={{ color: '#34d399', fontWeight: 700 }}>✓ {v.masteredCount}</span>
                                  {' / '}
                                  <span style={{ color: '#f87171', fontWeight: 700 }}>✗ {v.needReviewCount}</span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <div className="adm-toolbar-group" style={{ justifyContent: 'flex-end' }}>
                                    <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditingVocab({ ...v })}>Sửa</button>
                                    <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => handleDeleteVocab(v)}>Xóa</button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {vocabs.length === 0 && (
                              <tr><td colSpan={7}><div className="adm-empty">Không tìm thấy từ vựng phù hợp.</div></td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="adm-pagination">
                        <span>Tổng: <strong>{vocabsMeta.totalItems}</strong> từ vựng (Phân trang Backend)</span>
                        <div className="adm-toolbar-group">
                          <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={vocabsPage <= 1} onClick={() => setVocabsPage(p => Math.max(1, p - 1))}>◀ Trước</button>
                          <span>Trang <strong>{vocabsPage}</strong> / {vocabsMeta.totalPages}</span>
                          <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={vocabsPage >= vocabsMeta.totalPages} onClick={() => setVocabsPage(p => Math.min(vocabsMeta.totalPages, p + 1))}>Sau ▶</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="adm-kpi-grid adm-kpi-grid--4">
                        <div className="adm-kpi-card">
                          <div className="adm-kpi-label">Tổng từ vựng</div>
                          <div className="adm-kpi-value">{vocabAnalytics?.totalWords ?? vocabsMeta.totalItems}</div>
                        </div>
                        <div className="adm-kpi-card">
                          <div className="adm-kpi-label">Tỷ lệ thuộc từ</div>
                          <div className="adm-kpi-value" style={{ color: '#34d399' }}>{vocabAnalytics?.masteryRatePct ?? 0}%</div>
                        </div>
                        <div className="adm-kpi-card">
                          <div className="adm-kpi-label">Lượt đã thuộc</div>
                          <div className="adm-kpi-value">{vocabAnalytics?.masteredTotal ?? 0}</div>
                        </div>
                        <div className="adm-kpi-card">
                          <div className="adm-kpi-label">Lượt cần ôn (Sai)</div>
                          <div className="adm-kpi-value" style={{ color: '#f87171' }}>{vocabAnalytics?.needReviewTotal ?? 0}</div>
                        </div>
                      </div>

                      <div className="adm-grid-2">
                        <div className="adm-card">
                          <div className="adm-card-head"><h3 className="adm-card-title">Top 10 từ hay sai nhất</h3></div>
                          <div className="adm-table-wrap">
                            <table className="adm-table">
                              <thead><tr><th>Từ</th><th>Nghĩa</th><th>Cần ôn</th><th>Đã thuộc</th></tr></thead>
                              <tbody>
                                {(vocabAnalytics?.topHardWords || []).map(w => (
                                  <tr key={w.vocabId}>
                                    <td><strong style={{ color: '#fbbf24' }}>{w.word}</strong></td>
                                    <td>{w.meaningVi}</td>
                                    <td style={{ color: '#f87171', fontWeight: 700 }}>{w.needReviewCount}</td>
                                    <td style={{ color: '#34d399', fontWeight: 700 }}>{w.masteredCount}</td>
                                  </tr>
                                ))}
                                {(!vocabAnalytics?.topHardWords || vocabAnalytics.topHardWords.length === 0) && (
                                  <tr><td colSpan={4}><div className="adm-empty">Chưa có dữ liệu từ sai từ người chơi.</div></td></tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                        <div className="adm-card">
                          <div className="adm-card-head"><h3 className="adm-card-title">Tiến độ học tập từng người chơi</h3></div>
                          <div className="adm-table-wrap">
                            <table className="adm-table">
                              <thead><tr><th>Người chơi</th><th>Đã thuộc</th><th>Cần ôn</th><th>Hoàn thành</th></tr></thead>
                              <tbody>
                                {(vocabAnalytics?.playerProgress || []).map(p => (
                                  <tr key={p.userId}>
                                    <td><strong>{p.username}</strong></td>
                                    <td style={{ color: '#34d399', fontWeight: 700 }}>{p.masteredCount}</td>
                                    <td style={{ color: '#f87171', fontWeight: 700 }}>{p.needReviewCount}</td>
                                    <td><strong>{p.masteryPct}%</strong></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 7. TỶ LỆ & KINH TẾ */}
              {tab === 'rates' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Tỷ lệ & Kinh tế</h2>
                      <p className="adm-page-desc">Cấu hình tỷ lệ Gacha cổ vật, bảo hiểm Pity, thưởng hang động và hệ số giao thương NPC.</p>
                    </div>
                  </div>
                  {renderConfigBar('Tỷ lệ Gacha & Kinh tế')}
                  <div className="adm-grid-2">
                    <div className="adm-card">
                      <div className="adm-card-head">
                        <h3 className="adm-card-title">Gacha Cổ Vật</h3>
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={handleNormalizeGachaWeights}>
                          Cân bằng 100% (Hiện: {gachaWeightTotal}%)
                        </button>
                      </div>
                      <div className="adm-form-grid">
                        <label className="adm-field">
                          Giá quay x1 (Vàng)
                          <input type="number" min="10" max="20000" className="adm-input" value={cfg.gacha.costSingle}
                            onChange={e => setCfg(p => ({ ...p, gacha: { ...p.gacha, costSingle: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Giá quay x5 (Vàng)
                          <input type="number" min="50" max="100000" className="adm-input" value={cfg.gacha.costFive}
                            onChange={e => setCfg(p => ({ ...p, gacha: { ...p.gacha, costFive: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field" title="Số lượt quay tối đa đảm bảo ra Epic/Legendary">
                          Bảo hiểm Pity (lượt)
                          <input type="number" min="2" max="50" className="adm-input" value={cfg.gacha.pityThreshold}
                            onChange={e => setCfg(p => ({ ...p, gacha: { ...p.gacha, pityThreshold: Number(e.target.value) } }))} />
                        </label>
                      </div>
                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead><tr><th>Độ hiếm</th><th>Tỷ lệ (%)</th><th>Vàng hoàn trùng (G)</th></tr></thead>
                          <tbody>
                            {(['common', 'rare', 'epic', 'legendary']).map(rk => (
                              <tr key={rk}>
                                <td><span style={{ color: COLLECTIBLE_RARITIES[rk].color, fontWeight: 700 }}>● {COLLECTIBLE_RARITIES[rk].label}</span></td>
                                <td>
                                  <input type="number" step="0.001" min="0" max="100" className="adm-input adm-input--num" value={cfg.gacha.weights[rk]}
                                    onChange={e => setCfg(p => ({ ...p, gacha: { ...p.gacha, weights: { ...p.gacha.weights, [rk]: Number(e.target.value) } } }))} />
                                </td>
                                <td>
                                  <input type="number" min="5" max="10000" className="adm-input adm-input--num" value={cfg.gacha.dupGold[rk]}
                                    onChange={e => setCfg(p => ({ ...p, gacha: { ...p.gacha, dupGold: { ...p.gacha.dupGold, [rk]: Number(e.target.value) } } }))} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="adm-card">
                      <div className="adm-card-head"><h3 className="adm-card-title">Hệ số Chiến đấu, Nông trại & NPC</h3></div>
                      <div className="adm-form-grid">
                        <label className="adm-field">
                          Tỷ lệ rớt Cổ Vật Hang (0.0 – 1.0)
                          <input type="number" step="0.05" min="0" max="1" className="adm-input" value={cfg.rates.caveCollectibleDropChance}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, caveCollectibleDropChance: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Hệ số Vàng thắng Hang (×)
                          <input type="number" step="0.1" min="0.25" max="10" className="adm-input" value={cfg.rates.battleGoldMult}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, battleGoldMult: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Hệ số EXP thắng Hang (×)
                          <input type="number" step="0.1" min="0.25" max="10" className="adm-input" value={cfg.rates.battleExpMult}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, battleExpMult: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Hệ số Tốc độ mọc cây (×)
                          <input type="number" step="0.1" min="0.25" max="10" className="adm-input" value={cfg.rates.growSpeedMult}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, growSpeedMult: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Thưởng Nhu Cầu Nóng NPC (+%)
                          <input type="number" min="5" max="150" className="adm-input" value={cfg.rates.npcHotBonusPct}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, npcHotBonusPct: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Giảm giá mua mỗi Tim (-%/♥)
                          <input type="number" min="0" max="10" className="adm-input" value={cfg.rates.npcHeartBuyDiscountPerHeart}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, npcHeartBuyDiscountPerHeart: Number(e.target.value) } }))} />
                        </label>
                        <label className="adm-field">
                          Tăng giá thu mua mỗi Tim (+%/♥)
                          <input type="number" min="0" max="15" className="adm-input" value={cfg.rates.npcHeartSellBonusPerHeart}
                            onChange={e => setCfg(p => ({ ...p, rates: { ...p.rates, npcHeartSellBonusPerHeart: Number(e.target.value) } }))} />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 8. GIFTCODE */}
              {tab === 'giftcodes' && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Quản lý Giftcode</h2>
                      <p className="adm-page-desc">Tạo mã quà tặng sự kiện (Vàng & Vật phẩm). Mỗi tài khoản chỉ nhận 1 lần cho mỗi mã.</p>
                    </div>
                  </div>
                  <div className="adm-card">
                    <div className="adm-card-head"><h3 className="adm-card-title">Tạo mã Giftcode mới</h3></div>
                    <div className="adm-form-grid">
                      <label className="adm-field">
                        Mã Giftcode (3–24 ký tự)
                        <input type="text" className="adm-input" placeholder="VD: WORDFARM2026" value={gcForm.code}
                          onChange={e => setGcForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} />
                      </label>
                      <label className="adm-field">
                        Vàng thưởng (Gold)
                        <input type="number" min="0" max="500000" className="adm-input" value={gcForm.goldReward}
                          onChange={e => setGcForm(f => ({ ...f, goldReward: Number(e.target.value) }))} />
                      </label>
                      <label className="adm-field">
                        Vật phẩm thưởng (tùy chọn)
                        <select className="adm-select" value={gcForm.itemCode} onChange={e => setGcForm(f => ({ ...f, itemCode: e.target.value }))}>
                          <option value="">— Không kèm vật phẩm —</option>
                          {COMBAT_ITEMS.map(it => <option key={it.code} value={it.code}>{it.nameEn} ({it.tier})</option>)}
                        </select>
                      </label>
                      <label className="adm-field">
                        Số lượng vật phẩm
                        <input type="number" min="1" max="99" className="adm-input" disabled={!gcForm.itemCode} value={gcForm.itemQty}
                          onChange={e => setGcForm(f => ({ ...f, itemQty: Number(e.target.value) }))} />
                      </label>
                      <label className="adm-field">
                        Lượt nhập tối đa
                        <input type="number" min="1" max="100000" className="adm-input" value={gcForm.maxUses}
                          onChange={e => setGcForm(f => ({ ...f, maxUses: Number(e.target.value) }))} />
                      </label>
                      <label className="adm-field">
                        Ghi chú sự kiện
                        <input type="text" className="adm-input" placeholder="VD: Quà chào mừng tân thủ" value={gcForm.note}
                          onChange={e => setGcForm(f => ({ ...f, note: e.target.value }))} />
                      </label>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button className="adm-btn adm-btn--primary" onClick={handleCreateGiftcode} disabled={saving}>
                        <IconPlus size={15} /> {saving ? 'Đang tạo...' : 'Tạo mã Giftcode'}
                      </button>
                    </div>
                  </div>

                  <div className="adm-card">
                    <div className="adm-card-head">
                      <h3 className="adm-card-title">Danh sách Giftcode ({giftcodes.length})</h3>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadGiftcodes}>
                        <IconRefresh size={14} /> Tải lại
                      </button>
                    </div>
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Mã Code</th>
                            <th>Phần thưởng</th>
                            <th>Lượt đã dùng</th>
                            <th>Trạng thái</th>
                            <th>Ghi chú</th>
                            <th>Tạo bởi</th>
                            <th style={{ textAlign: 'right' }}>Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {giftcodes.map(gc => (
                            <tr key={gc.code}>
                              <td><strong style={{ color: '#fbbf24', letterSpacing: '0.05em' }}>{gc.code}</strong></td>
                              <td>
                                {gc.goldReward > 0 && <span className="adm-gold">+{Number(gc.goldReward).toLocaleString('vi-VN')}G</span>}
                                {gc.goldReward > 0 && gc.itemCode && ' • '}
                                {gc.itemCode && <span>{COMBAT_ITEMS.find(i => i.code === gc.itemCode)?.nameEn || gc.itemCode} ×{gc.itemQty}</span>}
                              </td>
                              <td className="adm-num-cell">{gc.usedCount} / {gc.maxUses}</td>
                              <td>
                                <span className={`adm-badge ${gc.isActive ? 'adm-badge--online' : 'adm-badge--banned'}`}>
                                  <span className="adm-dot" /> {gc.isActive ? 'Đang mở' : 'Đã khóa'}
                                </span>
                              </td>
                              <td className="adm-cell-sub">{gc.note || '—'}</td>
                              <td>{gc.createdBy}</td>
                              <td style={{ textAlign: 'right' }}>
                                <div className="adm-toolbar-group" style={{ justifyContent: 'flex-end' }}>
                                  <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => handleToggleGiftcode(gc)}>
                                    {gc.isActive ? 'Khóa' : 'Mở lại'}
                                  </button>
                                  <button className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => handleDeleteGiftcode(gc)}>Xóa</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {giftcodes.length === 0 && (
                            <tr><td colSpan={7}><div className="adm-empty">Chưa có mã Giftcode nào.</div></td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'chatlog' && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Nhật Ký Chat & Bộ Lọc Từ Cấm</h2>
                      <p className="adm-page-desc">Kiểm duyệt tin nhắn 5 kênh, bật/tắt kênh Thế Giới và cấu hình từ khóa bị chặn.</p>
                    </div>
                  </div>
                  <AdminChatCheatsSection mode="chat" onToast={(m) => showToast('info', m)} />
                </div>
              )}

              {tab === 'cheats' && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Quản Lý Code Cheat</h2>
                      <p className="adm-page-desc">Bật/tắt mã cheat từ xa, thêm mã sự kiện mới, xem lịch sử kích hoạt và gỡ cờ UsedCheat.</p>
                    </div>
                  </div>
                  <AdminChatCheatsSection mode="cheats" onToast={(m) => showToast('info', m)} />
                </div>
              )}

              {/* 9. BÁO CÁO & THỐNG KÊ */}
              {tab === 'reports' && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Báo cáo & Thống kê</h2>
                      <p className="adm-page-desc">Tiếp nhận, phân loại và xử lý báo lỗi, tố cáo, góp ý gửi từ nút Báo Lỗi trong game.</p>
                    </div>
                  </div>
                  <div className="adm-card">
                    <div className="adm-toolbar">
                      <div className="adm-toolbar-group">
                        <input
                          type="text"
                          className="adm-input adm-input--search"
                          placeholder="Tìm theo người gửi, tiêu đề, nội dung..."
                          value={reportQuery}
                          onChange={e => { setReportQuery(e.target.value); setReportsPage(1); }}
                        />
                        <select className="adm-select" value={reportStatusFilter} onChange={e => { setReportStatusFilter(e.target.value); setReportsPage(1); }}>
                          <option value="ALL">Tất cả trạng thái</option>
                          <option value="Open">Chưa xử lý (Open)</option>
                          <option value="InProgress">Đang xử lý (InProgress)</option>
                          <option value="Resolved">Đã xong (Resolved)</option>
                        </select>
                      </div>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => loadReports(reportStatusFilter, reportsPage, reportQuery)}>
                        <IconRefresh size={14} /> Tải lại
                      </button>
                    </div>
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Thời gian</th>
                            <th>Người gửi</th>
                            <th>Loại</th>
                            <th>Tiêu đề & Nội dung</th>
                            <th>Trạng thái</th>
                            <th>Ghi chú Admin</th>
                            <th style={{ textAlign: 'right' }}>Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reports.map(r => (
                            <tr key={r.id}>
                              <td style={{ whiteSpace: 'nowrap' }} className="adm-cell-sub">{new Date(r.createdAtUtc).toLocaleString('vi-VN')}</td>
                              <td><strong>{r.username}</strong></td>
                              <td><span className="adm-badge adm-badge--info">{r.category}</span></td>
                              <td style={{ maxWidth: 340 }}>
                                <div className="adm-cell-title">{r.title}</div>
                                <div className="adm-cell-sub">{r.description}</div>
                              </td>
                              <td>
                                <span className={`adm-badge ${r.status === 'Resolved' ? 'adm-badge--online' : (r.status === 'InProgress' ? 'adm-badge--amber' : 'adm-badge--banned')}`}>
                                  <span className="adm-dot" />
                                  {r.status === 'Resolved' ? 'Đã xong' : (r.status === 'InProgress' ? 'Đang xử lý' : 'Chưa xử lý')}
                                </span>
                              </td>
                              <td className="adm-cell-sub">
                                {r.adminNote || '—'}
                                {r.handledBy && <div><small>bởi {r.handledBy}</small></div>}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div className="adm-toolbar-group" style={{ justifyContent: 'flex-end' }}>
                                  {r.status !== 'InProgress' && (
                                    <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => handleUpdateReport(r, 'InProgress')}>Nhận xử lý</button>
                                  )}
                                  {r.status !== 'Resolved' && (
                                    <button className="adm-btn adm-btn--success adm-btn--sm" onClick={() => handleUpdateReport(r, 'Resolved')}>Hoàn tất</button>
                                  )}
                                  <button className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setEditingReport({ ...r })}>Ghi chú</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {reports.length === 0 && (
                            <tr><td colSpan={7}><div className="adm-empty">Chưa có báo cáo / góp ý nào khớp bộ lọc.</div></td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="adm-pagination">
                      <span>Tổng: <strong>{reportsMeta.totalItems}</strong> báo cáo</span>
                      <div className="adm-toolbar-group">
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={reportsPage <= 1} onClick={() => setReportsPage(p => Math.max(1, p - 1))}>◀ Trước</button>
                        <span>Trang <strong>{reportsPage}</strong> / {reportsMeta.totalPages}</span>
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={reportsPage >= reportsMeta.totalPages} onClick={() => setReportsPage(p => Math.min(reportsMeta.totalPages, p + 1))}>Sau ▶</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 10. PHÂN QUYỀN ADMIN (RBAC) */}
              {tab === 'rbac' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Phân quyền Admin (RBAC)</h2>
                      <p className="adm-page-desc">Quản lý danh sách quản trị viên và vai trò truy cập được bảo vệ đồng bộ ở cả Frontend & Backend.</p>
                    </div>
                    <button className="adm-btn adm-btn--primary" onClick={() => setCreateAdminOpen(true)}>
                      <IconPlus size={15} /> Tạo tài khoản Admin mới
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                    <div className="adm-card" style={{ borderColor: '#f59e0b' }}>
                      <span className="adm-badge adm-badge--amber" style={{ alignSelf: 'flex-start' }}>👑 SP.Admin (Tối cao)</span>
                      <div className="adm-cell-title">Quyền tối thượng</div>
                      <div className="adm-cell-sub">Toàn quyền hệ thống + quản lý SuperAdmin + dùng bảng nổi F9 (Sandbox/Training). Chỉ tài khoản gốc thaihiep mới được cấp/gỡ SP.Admin.</div>
                    </div>
                    <div className="adm-card">
                      <span className="adm-badge adm-badge--amber" style={{ alignSelf: 'flex-start' }}>SuperAdmin</span>
                      <div className="adm-cell-title">Quản trị toàn diện</div>
                      <div className="adm-cell-sub">Cấu hình kinh tế, Hero, Nông sản, Items, Bảo trì, Sức khỏe & Hoàn tác, quản lý Mod/Editor và dùng bảng nổi F9.</div>
                    </div>
                    <div className="adm-card">
                      <span className="adm-badge adm-badge--info" style={{ alignSelf: 'flex-start' }}>Moderator</span>
                      <div className="adm-cell-title">Vận hành & Kiểm duyệt</div>
                      <div className="adm-cell-sub">Giám sát Online realtime, Cảnh cáo, Mute, Cứu kẹt, Kick, Ban có thời hạn, Đóng phòng PvP treo, Báo cáo & Nhật ký.</div>
                    </div>
                    <div className="adm-card">
                      <span className="adm-badge adm-badge--online" style={{ alignSelf: 'flex-start' }}>Editor</span>
                      <div className="adm-cell-title">Biên tập & Sự kiện</div>
                      <div className="adm-cell-sub">Quản lý Kho Từ Vựng, Giftcode, Sự kiện theo giờ, Phát thông báo, gửi thư quà tặng (trong hạn mức) và xử lý Báo cáo.</div>
                    </div>
                  </div>

                  <div className="adm-card">
                    <div className="adm-card-head">
                      <h3 className="adm-card-title">Danh sách tài khoản Quản trị ({adminAccounts.length})</h3>
                      <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={loadAdminAccounts}>
                        <IconRefresh size={14} /> Làm mới
                      </button>
                    </div>
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Tài khoản</th>
                            <th>Trạng thái</th>
                            <th>Vai trò RBAC hiện tại</th>
                            <th style={{ textAlign: 'right' }}>Điều chỉnh vai trò</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminAccounts.map(adm => {
                            const isRoot = (adm.username || '').toLowerCase() === 'thaihiep';
                            const roleVal = adm.adminRole || 'SuperAdmin';
                            return (
                              <tr key={adm.userId}>
                                <td>
                                  <div className="adm-item-cell">
                                    <span className="adm-avatar">{(adm.username || '?').slice(0, 2).toUpperCase()}</span>
                                    <div>
                                      <div className="adm-cell-title">{adm.username} {isRoot && <span className="adm-badge adm-badge--amber" style={{ marginLeft: 6, fontSize: 10 }}>GỐC</span>}</div>
                                      <div className="adm-cell-sub">{adm.displayName}{adm.email ? ` • ${adm.email}` : ''}</div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span className={`adm-badge ${adm.isOnline ? 'adm-badge--online' : 'adm-badge--offline'}`}>
                                    <span className="adm-dot" /> {adm.isOnline ? 'Online' : 'Offline'}
                                  </span>
                                </td>
                                <td><span className="adm-badge adm-badge--amber">{roleVal}</span></td>
                                <td style={{ textAlign: 'right' }}>
                                  {isRoot ? (
                                    <span className="adm-cell-sub">SP.Admin gốc (không thể gỡ)</span>
                                  ) : (roleVal === 'SP.Admin' && !isFounder) ? (
                                    <span className="adm-cell-sub">Chỉ thaihiep được sửa SP.Admin</span>
                                  ) : (roleVal === 'SuperAdmin' && !isSpAdmin) ? (
                                    <span className="adm-cell-sub">Chỉ SP.Admin được sửa SuperAdmin</span>
                                  ) : (
                                    <select
                                      className="adm-select"
                                      disabled={saving}
                                      value={roleVal}
                                      onChange={e => handleChangeRbacRoleDirect(adm, e.target.value)}
                                    >
                                      {isFounder && <option value="SP.Admin">👑 SP.Admin</option>}
                                      {(isSpAdmin || isFounder) && <option value="SuperAdmin">SuperAdmin</option>}
                                      <option value="Moderator">Moderator</option>
                                      <option value="Editor">Editor</option>
                                      <option value="None">Thu hồi quyền Admin (User)</option>
                                    </select>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {adminAccounts.length === 0 && (
                            <tr><td colSpan={4}><div className="adm-empty">Chưa có tài khoản quản trị nào khác.</div></td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 11. NHẬT KÝ HOẠT ĐỘNG */}
              {tab === 'logs' && canManagePlayers && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Nhật ký hoạt động & Log Server</h2>
                      <p className="adm-page-desc">Truy vết đầy đủ mọi thao tác quản trị (old → new) và luồng log backend trực tiếp.</p>
                    </div>
                    <div className="adm-seg-tabs">
                      <button className={`adm-seg-btn ${logSub === 'admin' ? 'is-active' : ''}`} onClick={() => setLogSub('admin')}>
                        Nhật ký Admin ({adminLogsMeta.totalItems})
                      </button>
                      <button className={`adm-seg-btn ${logSub === 'server' ? 'is-active' : ''}`} onClick={() => setLogSub('server')}>
                        Log Server ({serverLogs.length})
                      </button>
                    </div>
                  </div>

                  <div className="adm-card">
                    <div className="adm-toolbar">
                      <div className="adm-toolbar-group">
                        <input
                          type="text"
                          className="adm-input adm-input--search"
                          placeholder="Lọc theo hành động, admin, đối tượng, đường dẫn..."
                          value={logSearch}
                          onChange={e => { setLogSearch(e.target.value); setAdminLogsPage(1); }}
                        />
                        {logSub === 'server' && (
                          <select className="adm-select" value={serverLogLevel} onChange={e => setServerLogLevel(e.target.value)}>
                            <option value="ALL">Tất cả mức độ</option>
                            <option value="INFO">INFO</option>
                            <option value="WARN">WARN</option>
                            <option value="ERROR">ERROR</option>
                          </select>
                        )}
                      </div>
                      <div className="adm-toolbar-group">
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#94a3b8', cursor: 'pointer' }}>
                          <input type="checkbox" checked={autoRefreshLogs} onChange={e => setAutoRefreshLogs(e.target.checked)} />
                          Tự làm mới 5s
                        </label>
                        <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => loadLogs(serverLogLevel, adminLogsPage, logSearch)}>
                          <IconRefresh size={14} /> Tải Log
                        </button>
                      </div>
                    </div>

                    {logSub === 'admin' ? (
                      <>
                        <div className="adm-table-wrap">
                          <table className="adm-table">
                            <thead>
                              <tr>
                                <th>Thời gian</th>
                                <th>Admin</th>
                                <th>Hành động</th>
                                <th>Đối tượng</th>
                                <th>Chi tiết thay đổi</th>
                                <th>IP</th>
                              </tr>
                            </thead>
                            <tbody>
                              {adminLogs.map(l => (
                                <tr key={l.id}>
                                  <td style={{ whiteSpace: 'nowrap' }} className="adm-cell-sub">{new Date(l.createdAtUtc).toLocaleString('vi-VN')}</td>
                                  <td><strong>{l.adminUsername}</strong></td>
                                  <td><span className="adm-badge adm-badge--amber">{l.action}</span></td>
                                  <td><code style={{ color: '#94a3b8' }}>{l.target}</code></td>
                                  <td>{l.summary}</td>
                                  <td><code style={{ color: '#64748b' }}>{l.ipAddress || '—'}</code></td>
                                </tr>
                              ))}
                              {adminLogs.length === 0 && (
                                <tr><td colSpan={6}><div className="adm-empty">Chưa có bản ghi nhật ký Admin nào.</div></td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                        <div className="adm-pagination">
                          <span>Tổng: <strong>{adminLogsMeta.totalItems}</strong> bản ghi (Phân trang Backend)</span>
                          <div className="adm-toolbar-group">
                            <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={adminLogsPage <= 1} onClick={() => setAdminLogsPage(p => Math.max(1, p - 1))}>◀ Trước</button>
                            <span>Trang <strong>{adminLogsPage}</strong> / {adminLogsMeta.totalPages}</span>
                            <button className="adm-btn adm-btn--secondary adm-btn--sm" disabled={adminLogsPage >= adminLogsMeta.totalPages} onClick={() => setAdminLogsPage(p => Math.min(adminLogsMeta.totalPages, p + 1))}>Sau ▶</button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="adm-table-wrap">
                        <table className="adm-table">
                          <thead>
                            <tr>
                              <th>Thời gian</th>
                              <th>Mức độ</th>
                              <th>Nguồn</th>
                              <th>Nội dung Log Server</th>
                            </tr>
                          </thead>
                          <tbody>
                            {serverLogs
                              .filter(l => !logSearch.trim() || `${l.level} ${l.category} ${l.message}`.toLowerCase().includes(logSearch.trim().toLowerCase()))
                              .map(l => (
                                <tr key={l.seq}>
                                  <td style={{ whiteSpace: 'nowrap' }} className="adm-cell-sub">{new Date(l.timestampUtc).toLocaleTimeString('vi-VN')}</td>
                                  <td>
                                    <span className={`adm-badge ${l.level === 'ERROR' ? 'adm-badge--banned' : (l.level === 'WARN' ? 'adm-badge--amber' : 'adm-badge--offline')}`}>
                                      {l.level}
                                    </span>
                                  </td>
                                  <td><code style={{ color: '#94a3b8' }}>{l.category}</code></td>
                                  <td style={{ fontFamily: 'Consolas, monospace', fontSize: 12.2 }}>{l.message}</td>
                                </tr>
                              ))}
                            {serverLogs.length === 0 && (
                              <tr><td colSpan={4}><div className="adm-empty">Chưa có dòng log Server nào khớp bộ lọc.</div></td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 12. CÀI ĐẶT HỆ THỐNG */}
              {tab === 'settings' && isSuperAdmin && (
                <div className="adm-page">
                  <div className="adm-page-head">
                    <div>
                      <h2 className="adm-page-title">Cài đặt hệ thống</h2>
                      <p className="adm-page-desc">Điều khiển thông báo toàn server, chế độ bảo trì, quyền đăng ký mới và liên kết hạ tầng.</p>
                    </div>
                  </div>
                  {renderConfigBar('Cài đặt hệ thống & Bảo trì')}
                  <div className="adm-grid-2">
                    <div className="adm-card">
                      <h3 className="adm-card-title">Thông báo toàn Server & Bảo trì</h3>
                      <label className="adm-field">
                        Nội dung Banner thông báo chạy trên màn hình người chơi
                        <input
                          type="text"
                          className="adm-input"
                          placeholder="VD: Sự kiện cuối tuần x2 Vàng hang động! Nhập mã WORDFARM2026..."
                          value={cfg.system?.broadcastText || ''}
                          onChange={e => setCfg(p => ({ ...p, system: { ...(p.system || {}), broadcastText: e.target.value } }))}
                        />
                      </label>
                      <label className="adm-field">
                        Thông điệp hiển thị khi bật Chế độ Bảo Trì
                        <input
                          type="text"
                          className="adm-input"
                          placeholder="Server đang bảo trì định kỳ, vui lòng quay lại sau ít phút!"
                          value={cfg.system?.maintenanceMessage || ''}
                          onChange={e => setCfg(p => ({ ...p, system: { ...(p.system || {}), maintenanceMessage: e.target.value } }))}
                        />
                      </label>
                      <label className="adm-toggle-row">
                        <div>
                          <div className="adm-cell-title">Hiển thị Banner thông báo toàn Server</div>
                          <div className="adm-cell-sub">Tất cả người chơi đang trực tuyến sẽ thấy banner trên đầu màn hình</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(cfg.system?.broadcastActive)}
                          onChange={e => setCfg(p => ({ ...p, system: { ...(p.system || {}), broadcastActive: e.target.checked } }))}
                        />
                      </label>
                      <label className="adm-toggle-row">
                        <div>
                          <div className="adm-cell-title">Chế độ Bảo Trì (Maintenance Mode)</div>
                          <div className="adm-cell-sub">Chặn người chơi thường đăng nhập, chỉ cho phép tài khoản Admin truy cập</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(cfg.system?.maintenanceMode)}
                          onChange={e => setCfg(p => ({ ...p, system: { ...(p.system || {}), maintenanceMode: e.target.checked } }))}
                        />
                      </label>
                      <label className="adm-toggle-row">
                        <div>
                          <div className="adm-cell-title">Cho phép đăng ký tài khoản mới</div>
                          <div className="adm-cell-sub">Tắt tùy chọn này khi muốn khóa tạo tài khoản mới tạm thời</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={cfg.system?.allowRegistration !== false}
                          onChange={e => setCfg(p => ({ ...p, system: { ...(p.system || {}), allowRegistration: e.target.checked } }))}
                        />
                      </label>
                    </div>

                    <div className="adm-card">
                      <h3 className="adm-card-title">Công cụ Hạ tầng & Bảo mật</h3>
                      <div className="adm-detail-grid">
                        <div className="adm-detail-box">
                          <span>Chế độ kết nối</span>
                          <strong>{getConnectionMode()}</strong>
                        </div>
                        <div className="adm-detail-box">
                          <span>Đường dẫn Admin bí mật</span>
                          <strong>/wf-portal-9x</strong>
                        </div>
                        <div className="adm-detail-box">
                          <span>Cập nhật cấu hình cuối bởi</span>
                          <strong>{overview?.configUpdatedBy || 'default'}</strong>
                        </div>
                        <div className="adm-detail-box">
                          <span>Thời điểm cập nhật</span>
                          <strong>{overview?.configUpdatedAtUtc ? new Date(overview.configUpdatedAtUtc).toLocaleString('vi-VN') : 'Chưa có'}</strong>
                        </div>
                      </div>
                      <div className="adm-toolbar-group" style={{ marginTop: 6 }}>
                        <a className="adm-btn adm-btn--secondary" href="/pgadmin/" target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                          Mở pgAdmin 4
                        </a>
                        <a className="adm-btn adm-btn--secondary" href="/swagger" target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                          Mở Swagger API
                        </a>
                      </div>

                      {/* DANGER ZONE: RESET TOÀN BỘ DATA NGƯỜI CHƠI (GIỮ LẠI TÀI KHOẢN) */}
                      <div
                        style={{
                          marginTop: 14,
                          padding: '12px 14px',
                          borderRadius: 10,
                          border: '1px solid rgba(239, 68, 68, 0.45)',
                          background: 'rgba(239, 68, 68, 0.08)',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#fca5a5', fontSize: 13, marginBottom: 4 }}>
                          ⚠️ Vùng nguy hiểm — Reset mùa mới (Giữ nguyên tài khoản)
                        </div>
                        <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.45, marginBottom: 10 }}>
                          Xóa toàn bộ tiến trình chơi (Level, Vàng, Nông trại, Túi đồ, Cổ vật, Từ vựng, BXH) để mọi người chơi bắt đầu lại trong Nhà Chính và đặt <strong>Tên In-Game</strong> mới. Giữ nguyên 100% Tài khoản, Mật khẩu, Email, Quyền Admin & Danh sách Bạn bè.
                        </div>
                        <button
                          type="button"
                          className="adm-btn adm-btn--danger"
                          disabled={saving}
                          onClick={handleResetAllPlayersData}
                        >
                          🔄 Reset toàn bộ data người chơi (Giữ tài khoản)
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* QUẢN LÝ BẢNG TIN & THÔNG BÁO HỆ THỐNG (PATCH NOTES, GIÁ BÁN, SỰ KIỆN) */}
                  <div className="adm-grid-2" style={{ marginTop: 16 }}>
                    <div className="adm-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                        <h3 className="adm-card-title" style={{ margin: 0 }}>
                          📰 {newsForm.id ? 'Chỉnh sửa thông báo hệ thống' : 'Đăng thông báo / Cập nhật mới'}
                        </h3>
                        <button
                          type="button"
                          className="adm-btn adm-btn--secondary"
                          onClick={handleAutoDraftEconomyNews}
                          title="Tự động quét các mục giá vừa thay đổi để soạn sẵn bài thông báo"
                        >
                          ⚖️ Soạn nhanh tin đổi giá
                        </button>
                      </div>
                      <form onSubmit={handleSubmitAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="adm-grid-2">
                          <label className="adm-field">
                            Phân loại tin
                            <select
                              className="adm-select"
                              value={newsForm.category}
                              onChange={e => setNewsForm(p => ({ ...p, category: e.target.value }))}
                            >
                              {Object.values(ANNOUNCEMENT_CATEGORIES).map(c => (
                                <option key={c.id} value={c.id}>{c.icon} {c.label}</option>
                              ))}
                            </select>
                          </label>
                          <label className="adm-field">
                            Phiên bản (tùy chọn)
                            <input
                              type="text"
                              className="adm-input"
                              placeholder="VD: v1.6"
                              maxLength={20}
                              value={newsForm.version}
                              onChange={e => setNewsForm(p => ({ ...p, version: e.target.value }))}
                            />
                          </label>
                        </div>
                        <label className="adm-field">
                          Tiêu đề thông báo
                          <input
                            type="text"
                            className="adm-input"
                            placeholder="VD: Cập nhật giá Hero & Sự kiện x2 Vàng cuối tuần..."
                            maxLength={140}
                            value={newsForm.title}
                            onChange={e => setNewsForm(p => ({ ...p, title: e.target.value }))}
                          />
                        </label>
                        <label className="adm-field">
                          Nội dung chi tiết (mỗi dòng bắt đầu bằng &quot;- &quot; sẽ hiện thành gạch đầu dòng đẹp)
                          <textarea
                            className="adm-input"
                            rows={5}
                            style={{ resize: 'vertical', minHeight: 110, fontFamily: 'inherit' }}
                            placeholder={'- Tăng thưởng Vàng Hang Động +20%\n- Giảm giá mở khóa Thú Cưng 15%\n- Nhập mã WORDFARM2026 để nhận quà!'}
                            maxLength={2000}
                            value={newsForm.body}
                            onChange={e => setNewsForm(p => ({ ...p, body: e.target.value }))}
                          />
                        </label>
                        <label className="adm-toggle-row">
                          <div>
                            <div className="adm-cell-title">📌 Ghim thông báo lên đầu Bảng Tin</div>
                            <div className="adm-cell-sub">Tin ghim luôn hiển thị nổi bật trên cùng cho mọi người chơi</div>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(newsForm.pinned)}
                            onChange={e => setNewsForm(p => ({ ...p, pinned: e.target.checked }))}
                          />
                        </label>
                        <div className="adm-toolbar-group">
                          <button type="submit" className="adm-btn adm-btn--primary" disabled={saving || !newsForm.title.trim()}>
                            {saving ? 'Đang lưu...' : (newsForm.id ? '💾 Lưu chỉnh sửa' : '📰 Đăng lên Bảng Tin Server')}
                          </button>
                          {newsForm.id && (
                            <button
                              type="button"
                              className="adm-btn adm-btn--secondary"
                              onClick={() => setNewsForm({ id: null, category: 'update', version: '', title: '', body: '', pinned: false })}
                            >
                              Hủy sửa
                            </button>
                          )}
                        </div>
                      </form>
                    </div>

                    <div className="adm-card">
                      <h3 className="adm-card-title">
                        📋 Danh sách thông báo đang hiển thị ({(cfg.system?.announcements || []).length})
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
                        {(cfg.system?.announcements || []).length === 0 ? (
                          <div className="adm-empty">Chưa có thông báo nào. Hãy đăng bài đầu tiên ở bên trái!</div>
                        ) : (
                          (cfg.system?.announcements || []).map(item => {
                            const cat = ANNOUNCEMENT_CATEGORIES[item.category] || ANNOUNCEMENT_CATEGORIES.update;
                            return (
                              <div
                                key={item.id}
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: 10,
                                  background: 'rgba(15, 23, 42, 0.72)',
                                  border: `1px solid ${item.pinned ? '#f59e0b' : 'rgba(148, 163, 184, 0.2)'}`,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 6,
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    {item.pinned && <span className="adm-badge adm-badge--amber">📌 GHIM</span>}
                                    <span className="adm-badge" style={{ borderColor: cat.color, color: cat.color }}>
                                      {cat.icon} {cat.label}
                                    </span>
                                    {item.version && <span className="adm-badge adm-badge--offline">{item.version}</span>}
                                  </div>
                                  <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                                    {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''}
                                  </span>
                                </div>
                                <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: 13.5 }}>{item.title}</div>
                                <div style={{ fontSize: 12.2, color: '#cbd5e1', whiteSpace: 'pre-line', maxHeight: 68, overflow: 'hidden' }}>
                                  {item.body}
                                </div>
                                <div className="adm-toolbar-group" style={{ marginTop: 2 }}>
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn--secondary"
                                    onClick={() => setNewsForm({
                                      id: item.id,
                                      category: item.category || 'update',
                                      version: item.version || '',
                                      title: item.title || '',
                                      body: item.body || '',
                                      pinned: Boolean(item.pinned),
                                    })}
                                  >
                                    ✏️ Sửa
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn--secondary"
                                    onClick={() => handleTogglePinAnnouncement(item.id)}
                                  >
                                    {item.pinned ? 'Bỏ ghim' : '📌 Ghim'}
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn--danger"
                                    onClick={() => handleDeleteAnnouncement(item.id)}
                                  >
                                    🗑️ Xóa
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* TOAST THÔNG BÁO */}
      {toast && (
        <div className={`adm-toast ${toast.isErr ? 'is-err' : 'is-ok'}`} role="status">
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)}><IconClose size={15} /></button>
        </div>
      )}

      {/* MODAL XEM CHI TIẾT NGƯỜI CHƠI */}
      {viewingPlayer && (
        <div className="adm-modal-backdrop" onClick={() => setViewingPlayer(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Hồ sơ người chơi: {viewingPlayer.username}</h3>
              <button className="adm-icon-btn" onClick={() => setViewingPlayer(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-detail-grid">
              <div className="adm-detail-box"><span>User ID</span><strong>#{viewingPlayer.userId}</strong></div>
              <div className="adm-detail-box"><span>Tên hiển thị</span><strong>{viewingPlayer.displayName || '—'}</strong></div>
              <div className="adm-detail-box"><span>Email</span><strong>{viewingPlayer.email || 'Chưa cập nhật'}</strong></div>
              <div className="adm-detail-box"><span>Quyền RBAC</span><strong>{viewingPlayer.isAdmin ? (viewingPlayer.adminRole || 'SuperAdmin') : 'Người chơi thường'}</strong></div>
              <div className="adm-detail-box"><span>Nhân vật hiện tại</span><strong>{ROLES[viewingPlayer.role]?.nameVi || viewingPlayer.role}</strong></div>
              <div className="adm-detail-box"><span>Cấp độ / EXP</span><strong>Lv.{viewingPlayer.level} ({viewingPlayer.exp || 0} EXP)</strong></div>
              <div className="adm-detail-box"><span>Vàng</span><strong className="adm-gold">{Number(viewingPlayer.gold || 0).toLocaleString('vi-VN')}G</strong></div>
              <div className="adm-detail-box"><span>Tiến độ Hang động</span><strong>Màn {viewingPlayer.unlockedStage} / 25</strong></div>
              <div className="adm-detail-box" style={{ gridColumn: '1 / -1' }}>
                <span>Hero đã mở ({(viewingPlayer.unlockedRoles || []).length}/{Object.keys(ROLES).length})</span>
                <strong>{(viewingPlayer.unlockedRoles || []).map(r => ROLES[r]?.nameVi || r).join(', ') || 'Farmer'}</strong>
              </div>
              {viewingPlayer.isBanned && (
                <div className="adm-detail-box" style={{ gridColumn: '1 / -1', borderColor: 'rgba(239, 68, 68, 0.4)' }}>
                  <span style={{ color: '#f87171' }}>Trạng thái khóa tài khoản</span>
                  <strong style={{ color: '#fecaca' }}>{viewingPlayer.banReason || 'Không có lý do cụ thể'}</strong>
                </div>
              )}
            </div>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setViewingPlayer(null)}>Đóng</button>
              {isSuperAdmin && (
                <button className="adm-btn adm-btn--primary" onClick={() => { const p = viewingPlayer; setViewingPlayer(null); setEditingPlayer({ ...p, unlockAllRoles: false }); }}>
                  Chỉnh sửa dữ liệu game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA NGƯỜI CHƠI */}
      {editingPlayer && (
        <div className="adm-modal-backdrop" onClick={() => setEditingPlayer(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Chỉnh sửa tài khoản: {editingPlayer.username}</h3>
              <button className="adm-icon-btn" onClick={() => setEditingPlayer(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-form-grid">
              <label className="adm-field">
                Vàng (Gold)
                <input type="number" min="0" className="adm-input" value={editingPlayer.gold}
                  onChange={e => setEditingPlayer(p => ({ ...p, gold: Number(e.target.value) }))} />
              </label>
              <label className="adm-field">
                Cấp độ (Level)
                <input type="number" min="1" max="999" className="adm-input" value={editingPlayer.level}
                  onChange={e => setEditingPlayer(p => ({ ...p, level: Number(e.target.value) }))} />
              </label>
              <label className="adm-field">
                EXP
                <input type="number" min="0" className="adm-input" value={editingPlayer.exp}
                  onChange={e => setEditingPlayer(p => ({ ...p, exp: Number(e.target.value) }))} />
              </label>
              <label className="adm-field">
                Màn đã mở (1–25)
                <input type="number" min="1" max="25" className="adm-input" value={editingPlayer.unlockedStage}
                  onChange={e => setEditingPlayer(p => ({ ...p, unlockedStage: Number(e.target.value) }))} />
              </label>
              <label className="adm-field">
                Nhân vật hiện tại (Role)
                <select className="adm-select" value={editingPlayer.role}
                  onChange={e => setEditingPlayer(p => ({ ...p, role: e.target.value }))}>
                  {Object.values(ROLES).map(r => <option key={r.id} value={r.id}>{r.nameVi} ({r.id})</option>)}
                </select>
              </label>
              <label className="adm-field">
                Phân quyền RBAC
                <select
                  className="adm-select"
                  disabled={(editingPlayer.username || '').toLowerCase() === 'thaihiep'}
                  value={editingPlayer.adminRole || (editingPlayer.isAdmin ? 'SuperAdmin' : 'None')}
                  onChange={e => setEditingPlayer(p => ({ ...p, adminRole: e.target.value, isAdmin: e.target.value !== 'None' }))}
                >
                  <option value="None">Người chơi thường (None)</option>
                  <option value="Editor">Editor (Từ vựng, Giftcode, Báo cáo)</option>
                  <option value="Moderator">Moderator (Kick/Ban, Báo cáo, Log)</option>
                  <option value="SuperAdmin">SuperAdmin (Toàn quyền + Dev Tool F9)</option>
                </select>
              </label>
            </div>
            <div className="adm-toolbar-group">
              <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditingPlayer(p => ({ ...p, gold: (Number(p.gold) || 0) + 10000 }))}>
                +10,000G
              </button>
              <button className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setEditingPlayer(p => ({ ...p, unlockedStage: 25 }))}>
                Mở Full 25 Màn
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#cbd5e1', cursor: 'pointer' }}>
                <input type="checkbox" checked={Boolean(editingPlayer.unlockAllRoles)}
                  onChange={e => setEditingPlayer(p => ({ ...p, unlockAllRoles: e.target.checked }))} />
                Mở khóa Full 11 Hero
              </label>
            </div>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setEditingPlayer(null)}>Hủy</button>
              <button className="adm-btn adm-btn--primary" onClick={handleSavePlayer} disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THU HỒI TIỀN (VÀNG) */}
      {deductGoldTarget && (
        <div className="adm-modal-backdrop" onClick={() => setDeductGoldTarget(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>💰 Thu hồi tiền (Vàng): {deductGoldTarget.username}</h3>
              <button className="adm-icon-btn" onClick={() => setDeductGoldTarget(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-alert-row is-warn">
              <span>Số dư hiện tại: <strong className="adm-gold">{deductGoldTarget.gold.toLocaleString('vi-VN')}G</strong></span>
            </div>
            <div className="adm-toolbar-group">
              {[1000, 5000, 10000, 50000].map(amt => (
                <button
                  key={amt}
                  type="button"
                  className="adm-btn adm-btn--secondary adm-btn--sm"
                  onClick={() => setDeductGoldTarget(p => ({ ...p, amount: amt, setZero: false }))}
                >
                  -{amt.toLocaleString('vi-VN')}G
                </button>
              ))}
              <button
                type="button"
                className={`adm-btn adm-btn--sm ${deductGoldTarget.setZero ? 'adm-btn--danger-solid' : 'adm-btn--danger'}`}
                onClick={() => setDeductGoldTarget(p => ({ ...p, setZero: !p.setZero, amount: p.gold }))}
              >
                {deductGoldTarget.setZero ? '✅ Thu hồi sạch về 0G' : 'Thu hồi hết về 0G'}
              </button>
            </div>
            <div className="adm-form-grid">
              <label className="adm-field">
                Số vàng thu hồi
                <input
                  type="number"
                  min="0"
                  disabled={deductGoldTarget.setZero}
                  className="adm-input"
                  value={deductGoldTarget.setZero ? deductGoldTarget.gold : deductGoldTarget.amount}
                  onChange={e => setDeductGoldTarget(p => ({ ...p, amount: Math.max(0, Number(e.target.value) || 0) }))}
                />
              </label>
              <label className="adm-field">
                Lý do (ghi vào Audit Log)
                <input
                  type="text"
                  className="adm-input"
                  placeholder="VD: Thu hồi vàng lỗi / hoàn tác..."
                  value={deductGoldTarget.reason}
                  onChange={e => setDeductGoldTarget(p => ({ ...p, reason: e.target.value }))}
                />
              </label>
            </div>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setDeductGoldTarget(null)}>Hủy</button>
              <button
                className="adm-btn adm-btn--danger-solid"
                disabled={saving || (!deductGoldTarget.setZero && (Number(deductGoldTarget.amount) || 0) <= 0)}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const res = await wordFarmApi.adminDeductGold(deductGoldTarget.userId, {
                      amount: deductGoldTarget.amount,
                      setZero: deductGoldTarget.setZero,
                      reason: deductGoldTarget.reason,
                    });
                    notify(res?.message || `Đã thu hồi tiền của ${deductGoldTarget.username}!`);
                    setDeductGoldTarget(null);
                    await loadPlayers(playersPage, playerQuery);
                    await loadOverview();
                  } catch (e) {
                    notify(toUserFriendlyError(e, 'Không thể thu hồi tiền!'), true);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? 'Đang xử lý...' : 'Xác nhận thu hồi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THU HỒI NHÂN VẬT (ROLE) */}
      {revokeRolesTarget && (
        <div className="adm-modal-backdrop" onClick={() => setRevokeRolesTarget(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>🦸 Thu hồi nhân vật (Role): {revokeRolesTarget.username}</h3>
              <button className="adm-icon-btn" onClick={() => setRevokeRolesTarget(null)}><IconClose size={16} /></button>
            </div>
            <p className="adm-page-desc" style={{ margin: 0 }}>
              Chọn các nhân vật cần thu hồi (Nông Dân là nhân vật mặc định không thể thu hồi). Nếu nhân vật đang dùng bị thu hồi, hệ thống tự chuyển về Nông Dân.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {Object.values(ROLES)
                .filter(r => r.id !== 'Farmer' && revokeRolesTarget.unlockedRoles.includes(r.id))
                .map(r => {
                  const picked = revokeRolesTarget.revokeAll || revokeRolesTarget.selected.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={revokeRolesTarget.revokeAll}
                      className={`adm-btn adm-btn--sm ${picked ? 'adm-btn--danger-solid' : 'adm-btn--secondary'}`}
                      onClick={() => setRevokeRolesTarget(p => ({
                        ...p,
                        selected: p.selected.includes(r.id) ? p.selected.filter(x => x !== r.id) : [...p.selected, r.id],
                      }))}
                    >
                      {picked ? '✕ ' : ''}{r.nameVi} ({r.id})
                    </button>
                  );
                })}
              {revokeRolesTarget.unlockedRoles.filter(r => r !== 'Farmer').length === 0 && (
                <div className="adm-cell-sub">Người chơi này hiện chỉ có nhân vật Nông Dân mặc định.</div>
              )}
            </div>
            <label className="adm-toggle-row" style={{ cursor: 'pointer' }}>
              <span><strong>Thu hồi toàn bộ nhân vật</strong> (chỉ giữ lại Nông Dân mặc định)</span>
              <input
                type="checkbox"
                checked={revokeRolesTarget.revokeAll}
                onChange={e => setRevokeRolesTarget(p => ({ ...p, revokeAll: e.target.checked }))}
              />
            </label>
            <label className="adm-field">
              Lý do (ghi vào Audit Log)
              <input
                type="text"
                className="adm-input"
                placeholder="VD: Thu hồi nhân vật mở nhầm / gian lận..."
                value={revokeRolesTarget.reason}
                onChange={e => setRevokeRolesTarget(p => ({ ...p, reason: e.target.value }))}
              />
            </label>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setRevokeRolesTarget(null)}>Hủy</button>
              <button
                className="adm-btn adm-btn--danger-solid"
                disabled={saving || (!revokeRolesTarget.revokeAll && revokeRolesTarget.selected.length === 0)}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const res = await wordFarmApi.adminRevokeRoles(revokeRolesTarget.userId, {
                      rolesToRevoke: revokeRolesTarget.selected,
                      revokeAll: revokeRolesTarget.revokeAll,
                      reason: revokeRolesTarget.reason,
                    });
                    notify(res?.message || `Đã thu hồi nhân vật của ${revokeRolesTarget.username}!`);
                    setRevokeRolesTarget(null);
                    await loadPlayers(playersPage, playerQuery);
                  } catch (e) {
                    notify(toUserFriendlyError(e, 'Không thể thu hồi nhân vật!'), true);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? 'Đang xử lý...' : 'Xác nhận thu hồi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESET DATA NHÂN VẬT (GIỮ TÀI KHOẢN ĐĂNG NHẬP) */}
      {resetDataTarget && (
        <div className="adm-modal-backdrop" onClick={() => setResetDataTarget(null)}>
          <div className="adm-modal is-danger" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>♻️ Reset data nhân vật: {resetDataTarget.username}</h3>
              <button className="adm-icon-btn" onClick={() => setResetDataTarget(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-alert-row is-danger">
              <div>
                <strong>Cảnh báo:</strong> Toàn bộ tiến trình game (Vàng, Level, Nhân vật đã mở, Nông trại, Túi đồ, Vật phẩm, Từ vựng, Cloud Save) của <strong>{resetDataTarget.username}</strong> sẽ được đưa về <strong>Tân Thủ Lv.1</strong>. Tài khoản & mật khẩu đăng nhập vẫn được giữ nguyên!
              </div>
            </div>
            <label className="adm-field">
              Lý do Reset (ghi vào Audit Log)
              <input
                type="text"
                className="adm-input"
                placeholder="VD: Reset theo yêu cầu người chơi / xử lý vi phạm..."
                value={resetDataTarget.reason}
                onChange={e => setResetDataTarget(p => ({ ...p, reason: e.target.value }))}
              />
            </label>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setResetDataTarget(null)}>Hủy</button>
              <button
                className="adm-btn adm-btn--danger-solid"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const res = await wordFarmApi.adminResetPlayerData(resetDataTarget.userId, resetDataTarget.reason);
                    notify(res?.message || `Đã reset data của ${resetDataTarget.username}!`);
                    setResetDataTarget(null);
                    await loadPlayers(playersPage, playerQuery);
                    await loadOverview();
                  } catch (e) {
                    notify(toUserFriendlyError(e, 'Không thể reset data nhân vật!'), true);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {saving ? 'Đang reset...' : '♻️ Xác nhận Reset về Tân Thủ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA TỪ VỰNG */}
      {editingVocab && (
        <div className="adm-modal-backdrop" onClick={() => setEditingVocab(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>{editingVocab.id ? `Sửa từ vựng #${editingVocab.id}` : 'Thêm từ vựng mới'}</h3>
              <button className="adm-icon-btn" onClick={() => setEditingVocab(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-form-grid">
              <label className="adm-field">
                Từ tiếng Anh (viết hoa)
                <input type="text" className="adm-input" placeholder="VD: AVOCADO" value={editingVocab.word}
                  onChange={e => setEditingVocab(v => ({ ...v, word: e.target.value.toUpperCase() }))} />
              </label>
              <label className="adm-field">
                Nghĩa tiếng Việt
                <input type="text" className="adm-input" placeholder="VD: Quả Bơ" value={editingVocab.meaningVi}
                  onChange={e => setEditingVocab(v => ({ ...v, meaningVi: e.target.value }))} />
              </label>
              <label className="adm-field">
                Chủ đề (Category)
                <input type="text" className="adm-input" placeholder="VD: Trái cây / Rau củ" value={editingVocab.category}
                  onChange={e => setEditingVocab(v => ({ ...v, category: e.target.value }))} />
              </label>
              <label className="adm-field" style={{ gridColumn: '1 / -1' }}>
                Câu gợi ý tiếng Việt
                <input type="text" className="adm-input" placeholder="Mô tả gợi ý không để lộ từ tiếng Anh" value={editingVocab.clueVi}
                  onChange={e => setEditingVocab(v => ({ ...v, clueVi: e.target.value }))} />
              </label>
            </div>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setEditingVocab(null)}>Hủy</button>
              <button className="adm-btn adm-btn--primary" onClick={handleSaveVocab} disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu từ vựng'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KHÓA TÀI KHOẢN (BAN) */}
      {banningPlayer && (
        <div className="adm-modal-backdrop" onClick={() => setBanningPlayer(null)}>
          <div className="adm-modal is-danger" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Khóa tài khoản (Ban): {banningPlayer.username}</h3>
              <button className="adm-icon-btn" onClick={() => setBanningPlayer(null)}><IconClose size={16} /></button>
            </div>
            <p className="adm-card-sub" style={{ margin: 0 }}>
              Tài khoản bị khóa sẽ bị ngắt phiên ngay lập tức và bị chặn đăng nhập từ Backend cho đến khi được Mở khóa.
            </p>
            <label className="adm-field">
              Lý do khóa tài khoản
              <input
                type="text"
                className="adm-input"
                placeholder="VD: Gian lận điểm số / Vi phạm quy tắc cộng đồng..."
                value={banningPlayer.reason}
                onChange={e => setBanningPlayer(b => ({ ...b, reason: e.target.value }))}
                autoFocus
              />
            </label>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setBanningPlayer(null)}>Hủy</button>
              <button className="adm-btn adm-btn--danger-solid" onClick={handleBanSubmit} disabled={saving}>
                {saving ? 'Đang khóa...' : 'Xác nhận khóa tài khoản'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XỬ LÝ BÁO CÁO */}
      {editingReport && (
        <div className="adm-modal-backdrop" onClick={() => setEditingReport(null)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Xử lý báo cáo — {editingReport.username}</h3>
              <button className="adm-icon-btn" onClick={() => setEditingReport(null)}><IconClose size={16} /></button>
            </div>
            <div className="adm-detail-box">
              <span>[{editingReport.category}] {editingReport.title}</span>
              <div style={{ marginTop: 4, fontSize: 13 }}>{editingReport.description}</div>
            </div>
            <div className="adm-form-grid">
              <label className="adm-field">
                Trạng thái xử lý
                <select className="adm-select" value={editingReport.status} onChange={e => setEditingReport(r => ({ ...r, status: e.target.value }))}>
                  <option value="Open">Chưa xử lý (Open)</option>
                  <option value="InProgress">Đang xử lý (InProgress)</option>
                  <option value="Resolved">Đã xong (Resolved)</option>
                </select>
              </label>
              <label className="adm-field" style={{ gridColumn: '1 / -1' }}>
                Ghi chú phản hồi của Admin
                <input type="text" className="adm-input" placeholder="VD: Đã sửa ở bản cập nhật mới nhất..." value={editingReport.adminNote || ''}
                  onChange={e => setEditingReport(r => ({ ...r, adminNote: e.target.value }))} />
              </label>
            </div>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setEditingReport(null)}>Hủy</button>
              <button className="adm-btn adm-btn--primary" onClick={() => handleUpdateReport(editingReport, editingReport.status, editingReport.adminNote)}>
                Lưu trạng thái
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN HÀNH ĐỘNG NGUY HIỂM */}
      {dangerConfirm && (
        <div className="adm-modal-backdrop" onClick={() => setDangerConfirm(null)}>
          <div className="adm-modal is-danger" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3 style={{ color: '#fca5a5' }}>{dangerConfirm.title}</h3>
              <button className="adm-icon-btn" onClick={() => setDangerConfirm(null)}><IconClose size={16} /></button>
            </div>
            <p style={{ margin: 0, color: '#fecaca', fontSize: 13.5 }}>{dangerConfirm.desc}</p>
            <label className="adm-field">
              <span>Gõ chính xác <strong style={{ color: '#fbbf24' }}>{dangerConfirm.keyword}</strong> để xác nhận:</span>
              <input
                type="text"
                className="adm-input"
                placeholder={dangerConfirm.keyword}
                value={dangerInput}
                onChange={e => setDangerInput(e.target.value)}
                autoFocus
              />
            </label>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setDangerConfirm(null)}>Hủy bỏ</button>
              <button
                className="adm-btn adm-btn--danger-solid"
                disabled={dangerInput.trim() !== dangerConfirm.keyword || saving}
                onClick={async () => {
                  const fn = dangerConfirm.onConfirm;
                  setDangerConfirm(null);
                  setDangerInput('');
                  await fn();
                }}
              >
                Xác nhận thực hiện
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TẠO TÀI KHOẢN ADMIN MỚI */}
      {createAdminOpen && (
        <div className="adm-modal-backdrop" onClick={() => setCreateAdminOpen(false)}>
          <div className="adm-modal" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Tạo tài khoản Admin mới</h3>
              <button className="adm-icon-btn" onClick={() => setCreateAdminOpen(false)}><IconClose size={16} /></button>
            </div>
            <div className="adm-form-grid">
              <label className="adm-field">
                Tên đăng nhập (3–20 ký tự)
                <input type="text" className="adm-input" placeholder="VD: admin_trinh" value={newAdminForm.username}
                  onChange={e => setNewAdminForm(f => ({ ...f, username: e.target.value }))} />
              </label>
              <label className="adm-field">
                Mật khẩu (tối thiểu 6 ký tự)
                <input type="password" className="adm-input" placeholder="••••••••" value={newAdminForm.password}
                  onChange={e => setNewAdminForm(f => ({ ...f, password: e.target.value }))} />
              </label>
              <label className="adm-field" style={{ gridColumn: '1 / -1' }}>
                Tên hiển thị (tùy chọn)
                <input type="text" className="adm-input" placeholder="VD: Phú Trình (Admin)" value={newAdminForm.displayName}
                  onChange={e => setNewAdminForm(f => ({ ...f, displayName: e.target.value }))} />
              </label>
            </div>
            <label className="adm-toggle-row">
              <div>
                <div className="adm-cell-title">Cấp sẵn gói tài khoản Test Full</div>
                <div className="adm-cell-sub">99,999G • Lv.10 • 11 Hero • 24 Items • 25 Màn</div>
              </div>
              <input type="checkbox" checked={newAdminForm.fullStats}
                onChange={e => setNewAdminForm(f => ({ ...f, fullStats: e.target.checked }))} />
            </label>
            <div className="adm-modal-foot">
              <button className="adm-btn adm-btn--secondary" onClick={() => setCreateAdminOpen(false)}>Hủy</button>
              <button className="adm-btn adm-btn--primary" onClick={handleCreateAdmin} disabled={saving}>
                {saving ? 'Đang tạo...' : 'Tạo tài khoản Admin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

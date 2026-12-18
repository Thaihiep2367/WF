// ============================================================================
// coopClient.js — SignalR WebSocket Client + Friends REST API cho Co-op Multiplayer
// - Tự động kết nối /hubs/coop bằng JWT Bearer Token hiện tại (auto-reconnect).
// - Throttle gửi vị trí 12Hz (85ms) để siêu mượt và cực nhẹ cho VPS!
// ============================================================================
import * as signalR from '@microsoft/signalr';
import { apiClient, API_BASE_URL } from './apiClient';

// --- REST API: Hệ thống Kết bạn ---
export const friendsApi = {
  async getFriends() {
    const { data } = await apiClient.get('/api/friends');
    return data;
  },
  async searchPlayers(q) {
    const { data } = await apiClient.get('/api/friends/search', { params: { q } });
    return data?.items || [];
  },
  async sendRequest({ targetUserId, targetUsername }) {
    const { data } = await apiClient.post('/api/friends/request', { targetUserId, targetUsername });
    return data;
  },
  async respondRequest(friendshipId, accept) {
    const { data } = await apiClient.post('/api/friends/respond', { friendshipId, accept });
    return data;
  },
  async removeFriend(targetUserId) {
    const { data } = await apiClient.delete(`/api/friends/${targetUserId}`);
    return data;
  },
};

// --- SignalR Realtime Co-op Client ---
class CoopRealtimeClient {
  constructor() {
    this.conn = null;
    this.handlers = new Map();
    this.lastPosSentMs = 0;
    this.connected = false;
  }

  on(eventName, fn) {
    if (!this.handlers.has(eventName)) this.handlers.set(eventName, new Set());
    this.handlers.get(eventName).add(fn);
    return () => this.handlers.get(eventName)?.delete(fn);
  }

  emit(eventName, payload) {
    const set = this.handlers.get(eventName);
    if (!set) return;
    set.forEach(fn => {
      try { fn(payload); } catch {}
    });
  }

  async connect() {
    const token = localStorage.getItem('wf_access_token');
    if (!token) return false;
    if (this.conn && this.conn.state === signalR.HubConnectionState.Connected) return true;
    if (this.conn && this.conn.state === signalR.HubConnectionState.Connecting) return true;

    const hubUrl = `${API_BASE_URL || ''}/hubs/coop`;
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => localStorage.getItem('wf_access_token') || '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.Error)
      .build();

    const events = [
      'CoopConnected',
      'PlayerMoved',
      'WorldMembersUpdated',
      'HostWorldStateUpdated',
      'WorldChatMessage',
      'IncomingJoinRequest',
      'IncomingWorldInvite',
      'WorldInviteDeclined',
      'JoinedWorld',
      'JoinWorldDeclined',
      'LeftWorld',
      'WorldClosed',
      'AllowJoinUpdated',
      'FriendRequestReceived',
      'FriendUpdated',
      'GuestHelpedWaterPlot',
      'IncomingBattleInvite',
      'BattleInviteUpdated',
      'BattleInviteCancelled',
      'CoopBattleStarted',
      'CoopTurnSynced',
      'CoopVfxEvent',
      'CoopCombatEvent',
      'CoopBattlePing',
      'CoopAllyRevived',
      'ChatMessage',
      'ChatMessageDeleted',
      'CoopMapCheatFx',
      'AncientCaveInviteReceived',
      'AncientCaveInviteUpdated',
      'AncientCaveInviteCancelled',
      'AncientCaveMatchStarted',
      'AncientCavePlayerState',
      'AncientCaveActionEvent',
      'AncientCavePlayerLeft',
      'PvpRoomsListChanged',
      'PvpRoomUpdated',
      'PvpRoomClosed',
      'PvpMatchStarted',
      'PvpMatchEnded',
      'PvpPlayerMoved',
      'PvpActionBroadcast',
      'PvpHitConfirmed',
      'GmWarning',
      'GmMuted',
      'GmForceTeleport',
      'GmBroadcast',
      'MaintenanceCountdown',
      'NewMailReceived',
    ];
    events.forEach(ev => {
      conn.on(ev, (payload) => this.emit(ev, payload));
    });

    conn.onreconnected(() => {
      this.connected = true;
      this.emit('ConnectionChanged', { connected: true });
    });
    conn.onclose(() => {
      this.connected = false;
      this.emit('ConnectionChanged', { connected: false });
    });

    this.conn = conn;
    try {
      await conn.start();
      this.connected = true;
      this.emit('ConnectionChanged', { connected: true });
      return true;
    } catch {
      this.connected = false;
      return false;
    }
  }

  async disconnect() {
    this.connected = false;
    if (this.conn) {
      const c = this.conn;
      this.conn = null;
      try { await c.stop(); } catch {}
    }
  }

  async invoke(method, ...args) {
    if (!this.conn || this.conn.state !== signalR.HubConnectionState.Connected) return null;
    try {
      return await this.conn.invoke(method, ...args);
    } catch {
      return null;
    }
  }

  sendPositionThrottled(mapZone, x, y, facing, moving, role, activePet, level, force = false) {
    if (!this.conn || this.conn.state !== signalR.HubConnectionState.Connected) return;
    const now = performance.now();
    if (!force && now - this.lastPosSentMs < 85) return;
    this.lastPosSentMs = now;
    this.conn.invoke('UpdatePosition', mapZone, x, y, facing, Boolean(moving), role || 'Farmer', activePet || null, level || 1).catch(() => {});
  }

  syncOwnWorldState(plots, houseDecor, houseCollectibles) {
    if (!this.conn || this.conn.state !== signalR.HubConnectionState.Connected) return;
    try {
      this.conn.invoke(
        'SyncOwnWorldState',
        JSON.stringify(plots || []),
        JSON.stringify(houseDecor || []),
        JSON.stringify(houseCollectibles || [])
      ).catch(() => {});
    } catch {}
  }

  requestJoinWorld(hostUserId) {
    return this.invoke('RequestJoinWorld', hostUserId);
  }

  inviteFriendToWorld(friendUserId) {
    return this.invoke('InviteFriendToWorld', friendUserId);
  }

  respondWorldInvite(inviteId, accept) {
    return this.invoke('RespondWorldInvite', inviteId, Boolean(accept));
  }

  respondJoinWorld(requestId, accept) {
    return this.invoke('RespondJoinWorld', requestId, Boolean(accept));
  }

  leaveWorld() {
    return this.invoke('LeaveWorld');
  }

  kickGuest(guestUserId) {
    return this.invoke('KickGuest', guestUserId);
  }

  setAllowJoin(allow) {
    return this.invoke('SetAllowJoin', Boolean(allow));
  }

  sendWorldChat(text, emote = '') {
    return this.invoke('SendWorldChat', text || '', emote || '');
  }

  sendChat({ channel = 'local', text = '', targetUsername = null, battleId = null, emote = '' }) {
    return this.invoke('SendChat', channel, text || '', targetUsername || null, battleId || null, emote || '');
  }

  broadcastMapCheatFx(fxCode, label = '') {
    return this.invoke('BroadcastMapCheatFx', fxCode || '', label || '');
  }

  broadcastCoopCombatEvent(battleId, eventType, payload = {}) {
    if (!battleId) return Promise.resolve(null);
    return this.invoke('BroadcastCoopCombatEvent', battleId, eventType || 'vfx', JSON.stringify(payload || {}));
  }

  resyncCoopBattle(battleId) {
    if (!battleId) return Promise.resolve(null);
    return this.invoke('ResyncCoopBattle', battleId);
  }

  sendBattlePing(battleId, pingType, label, targetIdx = null) {
    if (!battleId) return Promise.resolve(null);
    return this.invoke('SendBattlePing', battleId, pingType || 'focus', label || '', targetIdx);
  }

  reviveCoopAlly(battleId, targetUserId, restoreHpPct = 50, method = 'ally') {
    if (!battleId || !targetUserId) return Promise.resolve(null);
    return this.invoke('ReviveCoopAlly', battleId, targetUserId, Number(restoreHpPct) || 50, method || 'ally');
  }

  helpWaterHostPlot(plotIndex) {
    return this.invoke('HelpWaterHostPlot', plotIndex);
  }

  // --- Giai đoạn 2: Hang Động Co-op Đánh Theo Lượt ---
  createBattleInvite(stageNumber) {
    return this.invoke('CreateBattleInvite', Number(stageNumber) || 1);
  }

  respondBattleInvite(battleId, ready) {
    return this.invoke('RespondBattleInvite', battleId, Boolean(ready));
  }

  cancelBattleInvite(battleId) {
    return this.invoke('CancelBattleInvite', battleId);
  }

  startCoopBattle(battleId) {
    return this.invoke('StartCoopBattle', battleId);
  }

  submitCoopTurnResult({ battleId, monstersJson, waveIdx, isUltimate, actionLog, damageDealt, actorRole, actorDefeated, outcome }) {
    return this.invoke(
      'SubmitCoopTurnResult',
      battleId,
      monstersJson || '[]',
      Number(waveIdx) || 0,
      Boolean(isUltimate),
      actionLog || '',
      Number(damageDealt) || 0,
      actorRole || 'Farmer',
      Boolean(actorDefeated),
      outcome || ''
    );
  }

  leaveCoopBattle(battleId) {
    return this.invoke('LeaveCoopBattle', battleId);
  }

  broadcastCoopVfx({ battleId, vfxType, roleId, vfxKey, targetIdx = 0, damage = 0, isCrit = false, logText = '', petId = '' }) {
    if (!battleId) return;
    this.invoke(
      'BroadcastCoopVfx',
      battleId,
      vfxType || 'attack',
      roleId || 'Farmer',
      vfxKey || '',
      Number(targetIdx) || 0,
      Number(damage) || 0,
      Boolean(isCrit),
      logText || '',
      petId || ''
    );
  }

  // --- Hang Cổ Phía Bắc: Realtime Co-op & PvP ---
  createAncientCaveInvite(mode = 'coop') {
    return this.invoke('CreateAncientCaveInvite', mode === 'pvp' ? 'pvp' : 'coop');
  }

  respondAncientCaveInvite(roomId, accept) {
    return this.invoke('RespondAncientCaveInvite', roomId, Boolean(accept));
  }

  cancelAncientCaveInvite(roomId) {
    return this.invoke('CancelAncientCaveInvite', roomId);
  }

  startAncientCaveMatch(roomId) {
    return this.invoke('StartAncientCaveMatch', roomId);
  }

  syncAncientCaveState(roomId, { x, y, facing, moving, role, hp, maxHp, shieldHp, dodging }) {
    if (!roomId || !this.conn || this.conn.state !== signalR.HubConnectionState.Connected) return;
    const now = performance.now();
    if (now - (this.lastAncientCaveSentMs || 0) < 65) return;
    this.lastAncientCaveSentMs = now;
    this.conn.invoke(
      'SyncAncientCaveState',
      roomId,
      Number(x) || 480,
      Number(y) || 560,
      facing || 'south',
      Boolean(moving),
      role || 'Farmer',
      Math.round(Number(hp) || 0),
      Math.round(Number(maxHp) || 12),
      Math.round(Number(shieldHp) || 0),
      Boolean(dodging)
    ).catch(() => {});
  }

  broadcastAncientCaveAction(roomId, { actionType, x, y, dirX, dirY, role, fxId = '', damage = 0, targetUserId = '', ccTag = '', label = '' }) {
    if (!roomId) return;
    this.invoke(
      'BroadcastAncientCaveAction',
      roomId,
      actionType || 'attack',
      Number(x) || 480,
      Number(y) || 560,
      Number(dirX) || 0,
      Number(dirY) || 1,
      role || 'Farmer',
      fxId || '',
      Math.round(Number(damage) || 0),
      targetUserId ? String(targetUserId) : '',
      ccTag || '',
      label || ''
    );
  }

  leaveAncientCaveMatch(roomId, defeated = false) {
    if (!roomId) return Promise.resolve();
    return this.invoke('LeaveAncientCaveMatch', roomId, Boolean(defeated));
  }

  // ==================== PVP ĐẤU TRƯỜNG HANG CỔ (1v1 / 2v2 / 4v4 / FFA) ====================
  listPvpRooms() {
    return this.invoke('ListPvpRooms');
  }

  createPvpRoom({
    roomName = '', mode = '1v1', password = '', maxPlayers = 2,
    role = 'Farmer', petId = null, supportItems = [],
    hpMultiplier = 1, maxMana = 100, allowSupportItems = true,
  } = {}) {
    return this.invoke(
      'CreatePvpRoom',
      roomName || '',
      mode || '1v1',
      password || '',
      Number(maxPlayers) || 2,
      role || 'Farmer',
      petId || null,
      Array.isArray(supportItems) ? supportItems.slice(0, 3) : [],
      Number(hpMultiplier) || 1,
      Number(maxMana ?? 100),
      Boolean(allowSupportItems)
    );
  }

  joinPvpRoom({ roomId, password = '', role = 'Farmer', petId = null, supportItems = [] } = {}) {
    return this.invoke(
      'JoinPvpRoom',
      String(roomId || ''),
      password || '',
      role || 'Farmer',
      petId || null,
      Array.isArray(supportItems) ? supportItems.slice(0, 3) : []
    );
  }

  leavePvpRoom() {
    return this.invoke('LeavePvpRoom');
  }

  returnPvpToLobby() {
    return this.invoke('ReturnPvpToLobby');
  }

  switchPvpTeam(targetTeam) {
    return this.invoke('SwitchPvpTeam', targetTeam);
  }

  updatePvpLoadout(role, petId, supportItems = []) {
    return this.invoke('UpdatePvpLoadout', role || 'Farmer', petId || null, Array.isArray(supportItems) ? supportItems.slice(0, 3) : []);
  }

  setPvpReady(ready) {
    return this.invoke('SetPvpReady', Boolean(ready));
  }

  startPvpMatch() {
    return this.invoke('StartPvpMatch');
  }

  returnPvpToLobby() {
    return this.invoke('ReturnPvpToLobby');
  }

  sendPvpState({ x, y, facing, moving, shieldHp = null, healHp = null }) {
    if (!this.conn || !this.connected) return;
    this.conn.send(
      'SendPvpState',
      Number(x) || 480,
      Number(y) || 352,
      facing || 'south',
      Boolean(moving),
      shieldHp === null ? null : Math.round(Number(shieldHp) || 0),
      healHp === null ? null : Math.round(Number(healHp) || 0)
    ).catch(() => {});
  }

  sendPvpAction({ actionType, x, y, dirX = 0, dirY = 1, fxId = '', label = '' }) {
    if (!this.conn || !this.connected) return;
    this.conn.send(
      'SendPvpAction',
      actionType || 'attack',
      Number(x) || 480,
      Number(y) || 352,
      Number(dirX) || 0,
      Number(dirY) || 1,
      fxId || '',
      label || ''
    ).catch(() => {});
  }

  reportPvpHit({ targetUserId, damage = 3, knockX = 0, knockY = 0, label = '' }) {
    if (!this.conn || !this.connected || !targetUserId) return;
    this.conn.send(
      'ReportPvpHit',
      String(targetUserId),
      Math.round(Number(damage) || 1),
      Number(knockX) || 0,
      Number(knockY) || 0,
      label || ''
    ).catch(() => {});
  }
}

export const coopClient = new CoopRealtimeClient();

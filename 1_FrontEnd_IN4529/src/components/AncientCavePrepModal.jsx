// ============================================================================
// AncientCavePrepModal.jsx — Phòng Chuẩn Bị Hang Cổ Phía Bắc
// - Chọn Nhân Vật (Role), Thú Cưng (Pet) & tối đa 3 Vật Phẩm Hỗ Trợ trước khi vào
// - 2 Chế Độ: PvE (Đánh Quái 4 Đợt + Boss) & PvP Không Quái (1v1 / 2v2 / 4v4 / Hỗn Chiến)
// - Hỗ trợ tạo phòng Công khai hoặc đặt Mật khẩu (Riêng tư) qua SignalR /hubs/coop
// ============================================================================
import React, { useEffect, useMemo, useState } from 'react';
import { ROLES, PETS, PET_MAP, COMBAT_ITEMS, heroSpritePath } from '../data/gameCatalog';
import { getRoleCombatKit } from '../game/ancientCave/roleCombatKit';
import { coopClient } from '../services/coopClient';
import { soundFx } from '../game/soundFx';

const PVP_MODES = [
  { id: '1v1', label: '1v1', desc: '2 người • Đấu tay đôi', max: 2 },
  { id: '2v2', label: '2v2', desc: '4 người • Đỏ vs Xanh', max: 4 },
  { id: '4v4', label: '4v4', desc: '8 người • Đại chiến', max: 8 },
  { id: 'FFA', label: 'Hỗn Chiến', desc: '2–8 người • Tự do', max: 8 },
];

function collectOwnedSupportItems(snapshot) {
  const counts = {};
  for (const bi of (snapshot?.backpackItems || [])) {
    if (bi?.itemCode && bi.quantity > 0) {
      counts[bi.itemCode] = Math.max(counts[bi.itemCode] || 0, bi.quantity);
    }
  }
  const addFromSlot = (id, qty) => {
    if (!id || !id.startsWith('item:') || !qty) return;
    const code = id.slice(5);
    counts[code] = (counts[code] || 0) + qty;
  };
  if (Object.keys(counts).length === 0) {
    for (const s of (snapshot?.hotbarSlots || [])) if (s) addFromSlot(s.id, s.qty);
    for (const s of (snapshot?.chestItems || [])) if (s) addFromSlot(s.id, s.qty);
    for (const s of (snapshot?.combatBagSlots || [])) if (s?.code) counts[s.code] = (counts[s.code] || 0) + (s.qty || 1);
  }
  return COMBAT_ITEMS
    .filter((it) => (counts[it.code] || 0) > 0)
    .map((it) => ({ ...it, ownedQty: counts[it.code] }));
}

const HP_MULTIPLIERS = [1, 5, 10, 50, 100];
const MANA_PRESETS = [
  { val: 100, label: '100⚡' },
  { val: 200, label: '200⚡' },
  { val: 500, label: '500⚡' },
  { val: 0,   label: '∞ Vô hạn' },
];

export default function AncientCavePrepModal({
  snapshot,
  initialPvpRoom = null,
  onStartPve,
  onStartPvp,
  onClose,
}) {
  const unlockedRoles = useMemo(() => {
    const raw = Array.isArray(snapshot?.unlockedRoles) && snapshot.unlockedRoles.length > 0
      ? snapshot.unlockedRoles
      : ['Farmer'];
    return raw.filter((r) => Boolean(ROLES[r]));
  }, [snapshot?.unlockedRoles]);

  const unlockedPets = useMemo(() => {
    const raw = Array.isArray(snapshot?.unlockedPets) ? snapshot.unlockedPets : ['cat_orange'];
    return raw.map((id) => PET_MAP[id]).filter(Boolean);
  }, [snapshot?.unlockedPets]);

  const ownedSupportItems = useMemo(() => collectOwnedSupportItems(snapshot), [snapshot]);

  const [selectedRole, setSelectedRole] = useState(
    ROLES[snapshot?.role] ? snapshot.role : (unlockedRoles[0] || 'Farmer')
  );
  const [selectedPet, setSelectedPet] = useState(
    snapshot?.activePet && PET_MAP[snapshot.activePet] ? snapshot.activePet : (unlockedPets[0]?.id || null)
  );
  const [selectedItems, setSelectedItems] = useState(() =>
    ownedSupportItems.slice(0, 3).map((x) => x.code)
  );

  const [modeTab, setModeTab] = useState(initialPvpRoom ? 'pvp' : 'pve'); // 'pve' | 'pvp'

  // PvP Lobby state
  const [pvpConnected, setPvpConnected] = useState(Boolean(coopClient.connected));
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(initialPvpRoom || null);
  const [pvpError, setPvpError] = useState('');
  const [pvpBusy, setPvpBusy] = useState(false);

  // Create room form
  const [roomName, setRoomName] = useState('');
  const [pvpMode, setPvpMode] = useState('1v1');
  const [roomPassword, setRoomPassword] = useState('');
  const [hpMultiplier, setHpMultiplier] = useState(1);
  const [maxMana, setMaxMana] = useState(100);
  const [allowSupportItems, setAllowSupportItems] = useState(true);

  // Join password prompt
  const [joinTargetRoom, setJoinTargetRoom] = useState(null);
  const [joinPassword, setJoinPassword] = useState('');

  const myUserId = String(snapshot?.userId || '').toLowerCase();

  const toggleSupportItem = (code) => {
    soundFx.keyClick();
    setSelectedItems((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 3) return [...prev.slice(1), code];
      return [...prev, code];
    });
  };

  // Khi mở tab PvP -> đảm bảo SignalR đã kết nối & tải danh sách phòng
  useEffect(() => {
    if (modeTab !== 'pvp') return undefined;
    let alive = true;

    const initPvp = async () => {
      setPvpError('');
      if (!coopClient.connected) {
        const ok = await coopClient.connect();
        if (!alive) return;
        setPvpConnected(ok);
        if (!ok) {
          setPvpError('Chưa kết nối được máy chủ PvP (yêu cầu đăng nhập tài khoản Online).');
          return;
        }
      } else {
        setPvpConnected(true);
      }
      try {
        const list = await coopClient.listPvpRooms();
        if (alive && Array.isArray(list)) setRooms(list);
      } catch {}
    };
    initPvp();

    const offList = coopClient.on('PvpRoomsListChanged', (list) => {
      if (Array.isArray(list)) setRooms(list);
    });
    const offRoom = coopClient.on('PvpRoomUpdated', (room) => {
      if (room) setActiveRoom(room);
    });
    const offClosed = coopClient.on('PvpRoomClosed', (payload) => {
      setActiveRoom(null);
      setPvpError(payload?.message || 'Chủ phòng đã thoát — phòng đấu đã đóng!');
    });
    const offStart = coopClient.on('PvpMatchStarted', (room) => {
      if (!room) return;
      soundFx.uiConfirm();
      onStartPvp?.({
        room,
        role: selectedRole,
        petId: selectedPet,
        supportItems: room.allowSupportItems === false ? [] : selectedItems,
      });
    });

    return () => {
      alive = false;
      offList();
      offRoom();
      offClosed();
      offStart();
    };
  }, [modeTab, onStartPvp, selectedRole, selectedPet, selectedItems]);

  // Nếu đang ở trong phòng PvP mà đổi Role / Pet / Vật phẩm -> đồng bộ ngay lên phòng chờ
  useEffect(() => {
    if (activeRoom && activeRoom.status === 'Lobby' && coopClient.connected) {
      coopClient.updatePvpLoadout(selectedRole, selectedPet, selectedItems).catch(() => {});
    }
  }, [selectedRole, selectedPet, selectedItems, activeRoom?.roomId, activeRoom?.status]);

  const handleCreateRoom = async () => {
    setPvpError('');
    setPvpBusy(true);
    soundFx.keyClick();
    try {
      const mDef = PVP_MODES.find((x) => x.id === pvpMode) || PVP_MODES[0];
      const res = await coopClient.createPvpRoom({
        roomName: roomName.trim(),
        mode: pvpMode,
        password: roomPassword.trim(),
        maxPlayers: mDef.max,
        role: selectedRole,
        petId: selectedPet,
        supportItems: allowSupportItems ? selectedItems : [],
        hpMultiplier,
        maxMana,
        allowSupportItems,
      });
      if (!res?.ok) {
        setPvpError(res?.message || 'Không thể tạo phòng PvP!');
      } else {
        soundFx.uiConfirm();
        setActiveRoom(res.room);
      }
    } catch (err) {
      setPvpError(err?.message || 'Lỗi kết nối tạo phòng PvP!');
    } finally {
      setPvpBusy(false);
    }
  };

  const handleJoinRoom = async (roomSummary, pwd = '') => {
    setPvpError('');
    setPvpBusy(true);
    soundFx.keyClick();
    try {
      const res = await coopClient.joinPvpRoom({
        roomId: roomSummary.roomId,
        password: pwd,
        role: selectedRole,
        petId: selectedPet,
        supportItems: selectedItems,
      });
      if (!res?.ok) {
        setPvpError(res?.message || 'Không thể vào phòng PvP!');
      } else {
        soundFx.uiConfirm();
        setJoinTargetRoom(null);
        setJoinPassword('');
        setActiveRoom(res.room);
      }
    } catch (err) {
      setPvpError(err?.message || 'Lỗi kết nối khi vào phòng!');
    } finally {
      setPvpBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    soundFx.keyClick();
    await coopClient.leavePvpRoom().catch(() => {});
    setActiveRoom(null);
    setPvpError('');
    try {
      const list = await coopClient.listPvpRooms();
      if (Array.isArray(list)) setRooms(list);
    } catch {}
  };

  const handleCloseModal = async () => {
    if (activeRoom) {
      await coopClient.leavePvpRoom().catch(() => {});
    }
    onClose?.();
  };

  const roleKit = getRoleCombatKit(selectedRole);
  const myRoomPlayer = activeRoom?.players?.find((p) => String(p.userId).toLowerCase() === myUserId);
  const isRoomHost = activeRoom && String(activeRoom.hostUserId).toLowerCase() === myUserId;

  return (
    <div className="modal-backdrop" style={{ zIndex: 9600 }} onClick={handleCloseModal}>
      <div
        className="pixel-panel rpg-modal-shell"
        style={{ width: 'min(64rem, 96vw)', height: 'min(90vh, 720px)', overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: '0.75rem 0.95rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="rpg-modal-banner" style={{ justifyContent: 'space-between', marginBottom: '0.55rem', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <img
              src={heroSpritePath(selectedRole, 'south-east')}
              alt={roleKit.meta?.nameVi}
              style={{ width: 40, height: 40, imageRendering: 'pixelated' }}
            />
            <div>
              <h2 className="rpg-modal-title" style={{ margin: 0, fontSize: '0.96rem' }}>
                🕳️ CỬA HANG CỔ PHÍA BẮC — CHUẨN BỊ CHIẾN ĐẤU
              </h2>
              <div className="rpg-modal-sub">
                Chọn Nhân Vật, Thú Cưng & Vật Phẩm Hỗ Trợ trước khi vào PvE hoặc Đấu Trường PvP!
              </div>
            </div>
          </div>
          <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={handleCloseModal}>
            ✕ ĐÓNG
          </button>
        </div>

        {/* BODY: 2 CỘT CỐ ĐỊNH TRÊN 1 BẢNG — CHỈ CUỘN TỪNG MỤC BÊN TRONG */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1.05fr)', gap: '0.75rem', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* CỘT TRÁI: CHỌN ROLE, PET & VẬT PHẨM HỖ TRỢ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: 0, overflow: 'hidden' }}>
            {/* 1. CHỌN ROLE */}
            <div style={{ background: '#f7ebd2', border: '2px solid #9a6b35', borderRadius: 10, padding: '0.5rem 0.65rem', flex: '1.15 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.66rem', color: '#5c3317', marginBottom: '0.35rem', flexShrink: 0 }}>
                1. CHỌN NHÂN VẬT (ROLE) — ĐÃ MỞ {unlockedRoles.length}/{Object.keys(ROLES).length}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: '0.32rem', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 3 }}>
                {unlockedRoles.map((rId) => {
                  const r = ROLES[rId];
                  const active = selectedRole === rId;
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => { soundFx.keyClick(); setSelectedRole(rId); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.32rem',
                        padding: '0.26rem 0.38rem',
                        borderRadius: 8,
                        border: active ? '2px solid #d97706' : '2px solid #cbb28a',
                        background: active ? '#fef3c7' : '#fffaf0',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <img src={heroSpritePath(rId, 'south-east')} alt={r.nameVi} style={{ width: 24, height: 24, imageRendering: 'pixelated', flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#2b180a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.nameVi}</div>
                        <div style={{ fontSize: '0.62rem', color: '#785a3a' }}>{r.attackStyle === 'ranged' ? '🏹 Tầm xa' : '⚔️ Cận chiến'}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                style={{ marginTop: '0.32rem', fontSize: '0.71rem', color: '#4a331d', background: '#efe0be', padding: '0.24rem 0.45rem', borderRadius: 6, flexShrink: 0, lineHeight: 1.35 }}
                title={`${roleKit.meta?.nameVi}\n• [Q] ${roleKit.skillQ?.nameVi}: ${roleKit.skillQ?.desc}\n• [R] ${roleKit.ult?.skillName}: ${roleKit.ult?.desc}\n• Nội tại (${roleKit.passive?.nameVi}): ${roleKit.passive?.desc}`}
              >
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <strong>[Q]</strong> {roleKit.skillQ?.icon} {roleKit.skillQ?.nameVi} • <strong>[R]</strong> {roleKit.ult?.skillName}
                </div>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#6b4423' }}>
                  <strong>Nội tại:</strong> {roleKit.passive?.icon} {roleKit.passive?.nameVi} — {roleKit.passive?.desc}
                </div>
              </div>
            </div>

            {/* 2. CHỌN THÚ CƯNG (PET) */}
            <div style={{ background: '#f7ebd2', border: '2px solid #9a6b35', borderRadius: 10, padding: '0.5rem 0.65rem', flex: '0.95 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.66rem', color: '#5c3317', marginBottom: '0.35rem', flexShrink: 0 }}>
                2. CHỌN THÚ CƯNG ĐỒNG HÀNH (PHÍM [F] KỸ NĂNG PET)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: '0.32rem', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 3 }}>
                <button
                  type="button"
                  onClick={() => { soundFx.keyClick(); setSelectedPet(null); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    padding: '0.26rem 0.45rem',
                    borderRadius: 8,
                    border: !selectedPet ? '2px solid #d97706' : '2px solid #cbb28a',
                    background: !selectedPet ? '#fef3c7' : '#fffaf0',
                    cursor: 'pointer',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#4a331d',
                  }}
                >
                  <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>🚫</span>
                  <span>Không mang</span>
                </button>
                {unlockedPets.map((pet) => {
                  const active = selectedPet === pet.id;
                  const isImgIcon = typeof pet.icon === 'string' && pet.icon.startsWith('/');
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => { soundFx.keyClick(); setSelectedPet(pet.id); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.24rem 0.42rem',
                        borderRadius: 8,
                        border: active ? '2px solid #d97706' : '2px solid #cbb28a',
                        background: active ? '#fef3c7' : '#fffaf0',
                        cursor: 'pointer',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: '#2b180a',
                        textAlign: 'left',
                      }}
                    >
                      {isImgIcon ? (
                        <img src={pet.icon} alt={pet.nameVi} style={{ width: 24, height: 24, imageRendering: 'pixelated', flexShrink: 0 }} />
                      ) : (
                        <span>{pet.icon || '🐾'}</span>
                      )}
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pet.nameVi}</span>
                    </button>
                  );
                })}
              </div>
              {selectedPet && PET_MAP[selectedPet] && (
                <div style={{ marginTop: '0.32rem', fontSize: '0.72rem', color: '#4a331d', background: '#efe0be', padding: '0.24rem 0.45rem', borderRadius: 6, flexShrink: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={`${PET_MAP[selectedPet].skillName}: ${PET_MAP[selectedPet].activeShort || PET_MAP[selectedPet].passiveShort || ''}`}>
                  🐾 <strong>{PET_MAP[selectedPet].skillName || 'Kỹ năng Pet'}:</strong> {PET_MAP[selectedPet].activeShort || PET_MAP[selectedPet].passiveShort || PET_MAP[selectedPet].title}
                </div>
              )}
            </div>

            {/* 3. CHỌN VẬT PHẨM HỖ TRỢ (TỐI ĐA 3 MÓN - PHÍM [5][6][7]) */}
            <div style={{ background: '#f7ebd2', border: '2px solid #9a6b35', borderRadius: 10, padding: '0.5rem 0.65rem', flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.66rem', color: '#5c3317', marginBottom: '0.35rem', flexShrink: 0 }}>
                3. VẬT PHẨM HỖ TRỢ ({selectedItems.length}/3 Ô • PHÍM [5][6][7])
              </div>
              {ownedSupportItems.length === 0 ? (
                <div style={{ fontSize: '0.76rem', color: '#785a3a' }}>
                  Chưa có vật phẩm chiến đấu trong kho. Bạn có thể mua Thuốc Hồi Máu, Khiên, Bom... tại Dược Sư Ngọc Như &amp; Quầy Chiến Thuật ở Làng Cổ!
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: '0.3rem', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 3 }}>
                  {ownedSupportItems.map((it) => {
                    const pickedIdx = selectedItems.indexOf(it.code);
                    const picked = pickedIdx >= 0;
                    const itemLabel = it.nameVi || it.nameEn || it.name || it.code;
                    return (
                      <button
                        key={it.code}
                        type="button"
                        onClick={() => toggleSupportItem(it.code)}
                        title={it.descVi || it.descEn || it.desc}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.24rem 0.38rem',
                          borderRadius: 8,
                          border: picked ? '2px solid #16a34a' : '2px solid #cbb28a',
                          background: picked ? '#dcfce7' : '#fffaf0',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {it.icon && <img src={it.icon} alt={itemLabel} style={{ width: 22, height: 22, imageRendering: 'pixelated', flexShrink: 0 }} />}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2b180a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {picked ? `[${pickedIdx + 5}] ` : ''}{itemLabel}
                          </div>
                          <div style={{ fontSize: '0.62rem', color: '#5c4328' }}>Có: x{it.ownedQty}</div>
                          {it.descVi && (
                            <div style={{ fontSize: '0.58rem', color: '#7c4a1e', lineHeight: 1.2, marginTop: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {it.descVi}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: TAB PVE vs PVP ĐẤU TRƯỜNG KHÔNG QUÁI */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: '0.45rem', flexShrink: 0 }}>
              <button
                type="button"
                className={`px-btn ${modeTab === 'pve' ? 'px-btn--gold' : 'px-btn--wood'}`}
                style={{ flex: 1, padding: '0.48rem' }}
                onClick={() => { soundFx.keyClick(); setModeTab('pve'); }}
              >
                ⚔️ PVE ĐÁNH QUÁI
              </button>
              <button
                type="button"
                className={`px-btn ${modeTab === 'pvp' ? 'px-btn--gold' : 'px-btn--wood'}`}
                style={{ flex: 1, padding: '0.48rem' }}
                onClick={() => { soundFx.keyClick(); setModeTab('pvp'); }}
              >
                🥊 PVP KHÔNG QUÁI
              </button>
            </div>

            {modeTab === 'pve' ? (
              <div style={{ background: '#f7ebd2', border: '2px solid #9a6b35', borderRadius: 10, padding: '0.85rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.7rem' }}>
                <div>
                  <h3 style={{ margin: '0 0 0.45rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#5c3317' }}>
                    ⚔️ THÁM HIỂM HANG CỔ (PVE)
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.84rem', color: '#4a331d', lineHeight: 1.55 }}>
                    <li>Chiến đấu thời gian thực qua <strong>4 đợt quái cổ đại & Boss Rồng Đá</strong>.</li>
                    <li>Mở Rương Thưởng chọn <strong>1 trong 3 Phù Phép</strong> cường hóa lối đánh.</li>
                    <li>Dùng phím <strong>[F]</strong> gọi kỹ năng Thú Cưng và <strong>[4][5][6]</strong> dùng Vật Phẩm Hỗ Trợ.</li>
                    <li>Nhận toàn bộ <strong>Vàng & EXP</strong> thật mang về Nông Trại!</li>
                  </ul>
                </div>
                <button
                  type="button"
                  className="px-btn px-btn--gold"
                  style={{ width: '100%', padding: '0.72rem', fontSize: '0.86rem' }}
                  onClick={() => {
                    soundFx.doorOpen();
                    onStartPve?.({
                      role: selectedRole,
                      petId: selectedPet,
                      supportItems: selectedItems,
                    });
                  }}
                >
                  ⚔️ BƯỚC VÀO HANG CỔ PVE NGAY!
                </button>
              </div>
            ) : (
              <div style={{ background: '#f7ebd2', border: '2px solid #9a6b35', borderRadius: 10, padding: '0.65rem', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {pvpError && (
                  <div style={{ background: '#fee2e2', border: '1.5px solid #dc2626', color: '#991b1b', padding: '0.35rem 0.55rem', borderRadius: 6, fontSize: '0.78rem', fontWeight: 600 }}>
                    ⚠️ {pvpError}
                  </div>
                )}

                {!activeRoom ? (
                  <>
                    {/* FORM TẠO PHÒNG PVP */}
                    <div style={{ background: '#efe0be', border: '1.5px solid #b6894d', borderRadius: 8, padding: '0.55rem' }}>
                      <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem', color: '#5c3317', marginBottom: '0.4rem' }}>
                        ➕ TẠO PHÒNG PVP MỚI (KHÔNG QUÁI)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.3rem', marginBottom: '0.45rem' }}>
                        {PVP_MODES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setPvpMode(m.id); }}
                            style={{
                              padding: '0.3rem 0.25rem',
                              borderRadius: 6,
                              border: pvpMode === m.id ? '2px solid #b45309' : '1.5px solid #bfa47a',
                              background: pvpMode === m.id ? '#fde68a' : '#fffaf0',
                              cursor: 'pointer',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: '#2b180a',
                            }}
                            title={m.desc}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr', gap: '0.35rem', marginBottom: '0.45rem' }}>
                        <input
                          className="px-input"
                          style={{ marginTop: 0, padding: '0.32rem 0.45rem', fontSize: '0.8rem' }}
                          maxLength={32}
                          placeholder="Tên phòng (tùy chọn)..."
                          value={roomName}
                          onChange={(e) => setRoomName(e.target.value)}
                        />
                        <input
                          className="px-input"
                          style={{ marginTop: 0, padding: '0.32rem 0.45rem', fontSize: '0.8rem' }}
                          maxLength={16}
                          placeholder="🔒 Mật khẩu (bỏ trống = Công khai)"
                          value={roomPassword}
                          onChange={(e) => setRoomPassword(e.target.value)}
                        />
                      </div>
                      {/* CÀI ĐẶT MÁU, MANA & VẬT PHẨM HỖ TRỢ */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', marginBottom: '0.45rem', background: '#f7ebd2', border: '1px solid #cbb28a', borderRadius: 6, padding: '0.38rem 0.45rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#7f1d1d' }}>❤️ Máu:</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {HP_MULTIPLIERS.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => { soundFx.keyClick(); setHpMultiplier(m); }}
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: 5,
                                  border: hpMultiplier === m ? '2px solid #dc2626' : '1px solid #bfa47a',
                                  background: hpMultiplier === m ? '#fee2e2' : '#fffaf0',
                                  color: hpMultiplier === m ? '#991b1b' : '#4a331d',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                x{m}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0369a1' }}>⚡ Mana:</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {MANA_PRESETS.map((mp) => (
                              <button
                                key={mp.val}
                                type="button"
                                onClick={() => { soundFx.keyClick(); setMaxMana(mp.val); }}
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: 5,
                                  border: maxMana === mp.val ? '2px solid #0284c7' : '1px solid #bfa47a',
                                  background: maxMana === mp.val ? '#e0f2fe' : '#fffaf0',
                                  color: maxMana === mp.val ? '#075985' : '#4a331d',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                }}
                              >
                                {mp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#5c3317' }}>🧪 Vật phẩm hỗ trợ:</span>
                          <button
                            type="button"
                            onClick={() => { soundFx.keyClick(); setAllowSupportItems((v) => !v); }}
                            style={{
                              padding: '2px 10px',
                              borderRadius: 5,
                              border: allowSupportItems ? '2px solid #16a34a' : '2px solid #dc2626',
                              background: allowSupportItems ? '#dcfce7' : '#fee2e2',
                              color: allowSupportItems ? '#166534' : '#991b1b',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            {allowSupportItems ? '✅ Được mang' : '🚫 Cấm mang'}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={pvpBusy || !pvpConnected}
                        className="px-btn px-btn--gold px-btn--sm"
                        style={{ width: '100%', padding: '0.45rem' }}
                        onClick={handleCreateRoom}
                      >
                        {pvpBusy ? 'ĐANG TẠO...' : `🏟️ TẠO PHÒNG ${pvpMode} ${roomPassword.trim() ? '🔒 (RIÊNG TƯ)' : '🌐 (CÔNG KHAI)'}`}
                      </button>
                    </div>

                    {/* DANH SÁCH PHÒNG PVP HIỆN CÓ */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                        <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.66rem', color: '#5c3317' }}>
                          🌐 DANH SÁCH PHÒNG PVP ({rooms.length})
                        </span>
                        <button
                          type="button"
                          className="px-btn px-btn--wood px-btn--sm"
                          onClick={async () => {
                            const list = await coopClient.listPvpRooms().catch(() => []);
                            if (Array.isArray(list)) setRooms(list);
                          }}
                        >
                          🔄 Làm mới
                        </button>
                      </div>

                      {joinTargetRoom && (
                        <div style={{ background: '#fef3c7', border: '2px solid #d97706', borderRadius: 8, padding: '0.45rem', marginBottom: '0.4rem', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                          <input
                            className="px-input"
                            style={{ flex: 1, marginTop: 0, padding: '0.28rem 0.45rem', fontSize: '0.8rem' }}
                            placeholder={`Nhập mật khẩu phòng "${joinTargetRoom.roomName}"...`}
                            value={joinPassword}
                            onChange={(e) => setJoinPassword(e.target.value)}
                            autoFocus
                          />
                          <button type="button" className="px-btn px-btn--gold px-btn--sm" onClick={() => handleJoinRoom(joinTargetRoom, joinPassword)}>VÀO</button>
                          <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => { setJoinTargetRoom(null); setJoinPassword(''); }}>HỦY</button>
                        </div>
                      )}

                      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem', paddingRight: 3 }}>
                        {rooms.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '1.2rem 0.5rem', fontSize: '0.8rem', color: '#785a3a' }}>
                            Chưa có phòng PvP nào đang mở. Hãy tạo phòng mới ở phía trên nhé!
                          </div>
                        ) : rooms.map((r) => (
                          <div
                            key={r.roomId}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.4rem',
                              background: '#fffaf0',
                              border: '1.5px solid #cbb28a',
                              borderRadius: 8,
                              padding: '0.4rem 0.55rem',
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#2b180a' }}>
                                {r.hasPassword ? '🔒 ' : '🌐 '}{r.roomName}
                              </div>
                              <div style={{ fontSize: '0.7rem', color: '#6b5338' }}>
                                Thể thức: <strong>{r.mode}</strong> • {r.playerCount}/{r.maxPlayers} người • ❤️x{r.hpMultiplier || 1} • ⚡{r.infiniteMana ? '∞' : (r.maxMana || 100)} • {r.allowSupportItems === false ? '🚫Vật phẩm' : '🧪Có VP'}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={pvpBusy || r.status !== 'Lobby' || r.playerCount >= r.maxPlayers}
                              className={`px-btn px-btn--sm ${r.status === 'Lobby' ? 'px-btn--gold' : 'px-btn--wood'}`}
                              onClick={() => {
                                if (r.hasPassword) {
                                  setJoinTargetRoom(r);
                                  setJoinPassword('');
                                } else {
                                  handleJoinRoom(r, '');
                                }
                              }}
                            >
                              {r.status !== 'Lobby' ? 'ĐANG ĐẤU' : (r.playerCount >= r.maxPlayers ? 'ĐẦY' : 'VÀO PHÒNG')}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  /* PHÒNG CHỜ PVP ĐANG THAM GIA */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#efe0be', padding: '0.45rem 0.6rem', borderRadius: 8 }}>
                      <div>
                        <div style={{ fontWeight: 800, color: '#2b180a', fontSize: '0.86rem' }}>
                          {activeRoom.hasPassword ? '🔒 ' : '🌐 '}{activeRoom.roomName} ({activeRoom.roomId})
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#5c4328' }}>
                          Thể thức: <strong>{activeRoom.mode}</strong> • {activeRoom.players.length}/{activeRoom.maxPlayers} người • ❤️x{activeRoom.hpMultiplier || 1} • ⚡{activeRoom.infiniteMana ? '∞' : (activeRoom.maxMana || 100)} • {activeRoom.allowSupportItems === false ? '🚫Cấm VP' : '🧪Có VP'}
                        </div>
                      </div>
                      <button type="button" className="px-btn px-btn--red px-btn--sm" onClick={handleLeaveRoom}>
                        🚪 Rời phòng
                      </button>
                    </div>

                    {/* DANH SÁCH ĐỘI / NGƯỜI CHƠI */}
                    {activeRoom.mode === 'FFA' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1, overflowY: 'auto', maxHeight: 205 }}>
                        {activeRoom.players.map((pl) => (
                          <div key={pl.userId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fffaf0', border: '1.5px solid #cbb28a', borderRadius: 7, padding: '0.32rem 0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <img src={heroSpritePath(pl.role, 'south-east')} alt={pl.role} style={{ width: 26, height: 26, imageRendering: 'pixelated' }} />
                              <div>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#2b180a' }}>
                                  {pl.isHost ? '👑 ' : ''}{pl.displayName}
                                </div>
                                <div style={{ fontSize: '0.67rem', color: '#6b5338' }}>
                                  {ROLES[pl.role]?.nameVi || pl.role}{pl.petId && PET_MAP[pl.petId] ? ` • 🐾 ${PET_MAP[pl.petId].nameVi}` : ''}
                                </div>
                              </div>
                            </div>
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: pl.ready ? '#15803d' : '#b45309' }}>
                              {pl.isHost ? 'CHỦ PHÒNG' : (pl.ready ? '✅ SẴN SÀNG' : '⏳ CHỜ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', flex: 1 }}>
                        {['Red', 'Blue'].map((team) => {
                          const isRed = team === 'Red';
                          const list = activeRoom.players.filter((p) => p.team === team);
                          return (
                            <div
                              key={team}
                              style={{
                                background: isRed ? '#fef2f2' : '#eff6ff',
                                border: `2px solid ${isRed ? '#dc2626' : '#2563eb'}`,
                                borderRadius: 8,
                                padding: '0.45rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.3rem',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong style={{ fontSize: '0.76rem', color: isRed ? '#b91c1c' : '#1d4ed8' }}>
                                  {isRed ? '🔴 ĐỘI ĐỎ' : '🔵 ĐỘI XANH'} ({list.length}/{activeRoom.maxPlayers / 2})
                                </strong>
                                {myRoomPlayer && myRoomPlayer.team !== team && (
                                  <button
                                    type="button"
                                    className="px-btn px-btn--wood px-btn--sm"
                                    style={{ padding: '0.15rem 0.35rem', fontSize: '0.66rem' }}
                                    onClick={async () => {
                                      const r = await coopClient.switchPvpTeam(team);
                                      if (!r?.ok && r?.message) setPvpError(r.message);
                                    }}
                                  >
                                    Đổi sang
                                  </button>
                                )}
                              </div>
                              {list.map((pl) => (
                                <div key={pl.userId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', borderRadius: 6, padding: '0.26rem 0.38rem', border: '1px solid rgba(0,0,0,0.08)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', minWidth: 0 }}>
                                    <img src={heroSpritePath(pl.role, 'south-east')} alt={pl.role} style={{ width: 22, height: 22, imageRendering: 'pixelated' }} />
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2b180a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {pl.isHost ? '👑 ' : ''}{pl.displayName}
                                      </div>
                                      <div style={{ fontSize: '0.62rem', color: '#6b5338' }}>{ROLES[pl.role]?.nameVi || pl.role}</div>
                                    </div>
                                  </div>
                                  <span style={{ fontSize: '0.66rem', fontWeight: 700, color: pl.ready ? '#15803d' : '#b45309' }}>
                                    {pl.ready ? '✅' : '⏳'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* NÚT SẴN SÀNG / BẮT ĐẦU TRẬN */}
                    <div style={{ display: 'flex', gap: '0.45rem', marginTop: 'auto' }}>
                      {isRoomHost ? (
                        <button
                          type="button"
                          className="px-btn px-btn--gold"
                          style={{ flex: 1, padding: '0.58rem' }}
                          onClick={async () => {
                            setPvpError('');
                            const res = await coopClient.startPvpMatch().catch((e) => ({ ok: false, message: e?.message }));
                            if (!res?.ok && res?.message) setPvpError(res.message);
                          }}
                        >
                          ⚔️ BẮT ĐẦU TRẬN PVP (KHÔNG QUÁI)
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`px-btn ${myRoomPlayer?.ready ? 'px-btn--wood' : 'px-btn--gold'}`}
                          style={{ flex: 1, padding: '0.58rem' }}
                          onClick={() => coopClient.setPvpReady(!myRoomPlayer?.ready)}
                        >
                          {myRoomPlayer?.ready ? '⏳ HỦY SẴN SÀNG' : '✅ BẤM SẴN SÀNG'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { coopClient } from '../services/coopClient';
import { apiClient } from '../services/wordFarmApi';

const CHANNELS = [
  { id: 'world', label: 'Thế Giới', icon: '🌍', color: '#60a5fa' },
  { id: 'local', label: 'Map', icon: '🏡', color: '#4ade80' },
  { id: 'party', label: 'Nhóm', icon: '👥', color: '#c084fc' },
  { id: 'whisper', label: 'Thì Thầm', icon: '💌', color: '#f472b6' },
  { id: 'system', label: 'Hệ Thống', icon: '📢', color: '#fbbf24' },
];

const QUICK_EMOTES = [
  { emote: '👍', text: 'Tuyệt vời!' },
  { emote: '😂', text: 'Haha!' },
  { emote: '🔥', text: 'Chiến thôi!' },
  { emote: '🆘', text: 'Cứu tôi với!' },
  { emote: '🎯', text: 'Tập trung đánh!' },
  { emote: '💚', text: 'Cảm ơn nhé!' },
  { emote: '🌾', text: 'Tưới cây giúp mình với!' },
  { emote: '⚔️', text: 'Đi Hang Động nào!' },
];

export default function ChatDock({
  snapshot,
  coopWorldState,
  activeBattleId = null,
  onToast,
  onQuickAddFriend,
  systemNotices = [],
}) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState('world');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [whisperTarget, setWhisperTarget] = useState('');
  const [showEmotes, setShowEmotes] = useState(false);
  const [unread, setUnread] = useState({ world: 0, local: 0, party: 0, whisper: 0, system: 0 });
  const [contextMsg, setContextMsg] = useState(null);
  const [blockedIds, setBlockedIds] = useState(() => new Set());

  const inputRef = useRef(null);
  const listRef = useRef(null);
  const openRef = useRef(open);
  const channelRef = useRef(channel);
  openRef.current = open;
  channelRef.current = channel;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const roomKey = channel === 'party'
    ? (activeBattleId || coopWorldState?.hostUserId || '')
    : (coopWorldState?.hostUserId || '');

  // Load blocked users once
  useEffect(() => {
    if (!localStorage.getItem('wf_access_token')) return;
    apiClient.get('/api/chat/blocks')
      .then(({ data }) => {
        setBlockedIds(new Set((data?.items || []).map(x => String(x.userId))));
      })
      .catch(() => {});
  }, [snapshot?.username]);

  // Load history when opening or switching channel
  useEffect(() => {
    if (!open || channel === 'system' || !localStorage.getItem('wf_access_token')) return;
    apiClient.get('/api/chat/history', { params: { channel, roomKey, limit: 60 } })
      .then(({ data }) => {
        const rows = data?.items || [];
        setMessages(prev => {
          const other = prev.filter(m => m.channel !== channel);
          const merged = [...other, ...rows].slice(-180);
          return merged;
        });
      })
      .catch(() => {});
  }, [open, channel, roomKey]);

  // Listen to live SignalR ChatMessage & ChatMessageDeleted
  useEffect(() => {
    const offMsg = coopClient.on('ChatMessage', (msg) => {
      if (!msg) return;
      if (blockedIds.has(String(msg.userId))) return;
      setMessages(prev => {
        if (prev.some(x => x.id === msg.id)) return prev;
        return [...prev.slice(-179), msg];
      });
      if (!openRef.current || channelRef.current !== msg.channel) {
        setUnread(u => ({ ...u, [msg.channel]: Math.min(99, (u[msg.channel] || 0) + 1) }));
      }
    });
    const offDel = coopClient.on('ChatMessageDeleted', ({ id }) => {
      if (!id) return;
      setMessages(prev => prev.filter(m => String(m.id) !== String(id)));
    });
    const offMuted = coopClient.on('GmMuted', (p) => {
      if (p?.reason) onToast?.(`🔇 ${p.reason}`);
    });
    return () => { offMsg?.(); offDel?.(); offMuted?.(); };
  }, [blockedIds, onToast]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, channel]);

  // Enter to open/focus, Esc to close (never steal focus from other inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const inOtherInput = (tag === 'input' || tag === 'textarea' || tag === 'select') && e.target !== inputRef.current;
      if (inOtherInput) return;

      if (e.key === 'Enter' && !openRef.current) {
        e.preventDefault();
        setOpen(true);
        setUnread(u => ({ ...u, [channelRef.current]: 0 }));
        setTimeout(() => inputRef.current?.focus(), 40);
      } else if (e.key === 'Escape' && openRef.current) {
        e.preventDefault();
        setContextMsg(null);
        setShowEmotes(false);
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleMessages = useMemo(() => {
    if (channel === 'system') {
      const sysFromNet = messages.filter(m => m.channel === 'system');
      const localSys = (systemNotices || []).map((n, i) => ({
        id: `sys-${i}`,
        channel: 'system',
        displayName: 'HỆ THỐNG',
        text: typeof n === 'string' ? n : (n.text || n.message || ''),
        sentAtUtc: n.sentAtUtc || new Date().toISOString(),
      }));
      return [...localSys, ...sysFromNet].slice(-100);
    }
    return messages.filter(m => m.channel === channel && !blockedIds.has(String(m.userId))).slice(-100);
  }, [messages, channel, systemNotices, blockedIds]);

  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);

  const handleSend = async (overrideText = null, overrideEmote = '') => {
    const raw = (overrideText !== null ? overrideText : input).trim();
    if (!raw && !overrideEmote) return;

    let sendCh = channel;
    let sendText = raw;
    let target = whisperTarget.trim();

    // Hỗ trợ cú pháp /w tên nội dung
    if (raw.startsWith('/w ') || raw.startsWith('/whisper ')) {
      const parts = raw.replace(/^\/(w|whisper)\s+/i, '').trim().split(/\s+/);
      if (parts.length >= 2) {
        sendCh = 'whisper';
        target = parts[0];
        sendText = parts.slice(1).join(' ');
        setWhisperTarget(target);
        setChannel('whisper');
      } else {
        onToast?.('Cú pháp thì thầm: /w <tên_người_chơi> <nội_dung>');
        return;
      }
    }

    if (sendCh === 'system') {
      onToast?.('Kênh Hệ Thống chỉ dùng để đọc thông báo.');
      return;
    }

    if (!coopClient.connected) {
      onToast?.('Chưa kết nối máy chủ Chat trực tuyến.');
      return;
    }

    const res = await coopClient.sendChat({
      channel: sendCh,
      text: sendText,
      targetUsername: sendCh === 'whisper' ? target : null,
      battleId: activeBattleId,
      emote: overrideEmote,
    });

    if (res && res.ok === false) {
      onToast?.(`💬 ${res.message || 'Không gửi được tin nhắn.'}`);
      return;
    }
    if (overrideText === null) setInput('');
    setShowEmotes(false);
  };

  const handleBlock = async (msg) => {
    try {
      await apiClient.post('/api/chat/block', { targetUsername: msg.username });
      setBlockedIds(prev => new Set([...prev, String(msg.userId)]));
      onToast?.(`🚫 Đã chặn tin nhắn từ ${msg.displayName || msg.username}.`);
    } catch {
      onToast?.('Không thể chặn người chơi này.');
    }
    setContextMsg(null);
  };

  const handleReport = async (msg) => {
    try {
      await apiClient.post('/api/chat/report', { messageId: msg.id, reason: 'Ngôn từ không phù hợp / Spam' });
      onToast?.(`🚩 Đã gửi báo cáo tin nhắn của ${msg.displayName || msg.username} tới Quản trị viên.`);
    } catch {
      onToast?.('Không thể gửi báo cáo lúc này.');
    }
    setContextMsg(null);
  };

  const switchChannel = (chId) => {
    setChannel(chId);
    setUnread(u => ({ ...u, [chId]: 0 }));
    setContextMsg(null);
  };

  const activeChMeta = CHANNELS.find(c => c.id === channel) || CHANNELS[0];

  if (!open) {
    return (
      <div
        style={{
          position: 'fixed',
          left: isMobile ? 10 : 14,
          bottom: isMobile ? 74 : 92,
          zIndex: 1400,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setUnread(u => ({ ...u, [channel]: 0 }));
            setTimeout(() => inputRef.current?.focus(), 40);
          }}
          title="Mở khung Chat (Phím Enter)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: isMobile ? '7px 10px' : '7px 12px',
            borderRadius: 10,
            border: '2px solid rgba(251,191,36,0.7)',
            background: 'rgba(15,23,42,0.88)',
            color: '#f8fafc',
            fontWeight: 700,
            fontSize: 12,
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
          }}
        >
          <span>💬</span>
          {!isMobile && <span>CHAT [Enter]</span>}
          {totalUnread > 0 && (
            <span
              style={{
                background: '#ef4444',
                color: '#fff',
                borderRadius: 999,
                padding: '1px 6px',
                fontSize: 10,
                fontWeight: 800,
              }}
            >
              {totalUnread}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        left: isMobile ? 8 : 14,
        bottom: isMobile ? 66 : 92,
        width: isMobile ? 'min(94vw, 340px)' : 370,
        height: isMobile ? 250 : 285,
        zIndex: 1600,
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(11,17,32,0.94)',
        border: '2px solid rgba(251,191,36,0.65)',
        borderRadius: 12,
        boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
        color: '#f1f5f9',
        fontFamily: 'inherit',
        overflow: 'hidden',
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {/* Header tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '5px 6px',
          background: 'rgba(30,41,59,0.95)',
          borderBottom: '1px solid rgba(148,163,184,0.2)',
          gap: 3,
        }}
      >
        <div style={{ display: 'flex', gap: 3, overflowX: 'auto', flex: 1 }}>
          {CHANNELS.map(ch => {
            const active = ch.id === channel;
            const uCount = unread[ch.id] || 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => switchChannel(ch.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '3px 7px',
                  borderRadius: 6,
                  border: active ? `1px solid ${ch.color}` : '1px solid transparent',
                  background: active ? 'rgba(255,255,255,0.12)' : 'transparent',
                  color: active ? ch.color : '#cbd5e1',
                  fontSize: 11,
                  fontWeight: active ? 800 : 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{ch.icon}</span>
                <span>{ch.label}</span>
                {uCount > 0 && (
                  <span style={{ background: '#ef4444', color: '#fff', borderRadius: 999, padding: '0 4px', fontSize: 9 }}>
                    {uCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          title="Thu gọn (Esc)"
          style={{
            background: 'rgba(239,68,68,0.2)',
            border: '1px solid rgba(239,68,68,0.45)',
            color: '#fca5a5',
            borderRadius: 6,
            padding: '2px 7px',
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>
      </div>

      {/* Whisper target bar */}
      {channel === 'whisper' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: 'rgba(244,114,182,0.12)', fontSize: 11 }}>
          <span style={{ color: '#f9a8d4', fontWeight: 700 }}>Gửi tới:</span>
          <input
            type="text"
            value={whisperTarget}
            onChange={e => setWhisperTarget(e.target.value)}
            placeholder="Nhập username hoặc tên ingame..."
            style={{
              flex: 1,
              background: 'rgba(15,23,42,0.8)',
              border: '1px solid rgba(244,114,182,0.45)',
              borderRadius: 5,
              color: '#fff',
              padding: '2px 6px',
              fontSize: 11,
              outline: 'none',
            }}
          />
        </div>
      )}

      {/* Message list */}
      <div
        ref={listRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          fontSize: 12,
        }}
      >
        {visibleMessages.length === 0 && (
          <div style={{ color: '#64748b', textAlign: 'center', marginTop: 28, fontSize: 11 }}>
            Chưa có tin nhắn nào ở kênh {activeChMeta.label}.
          </div>
        )}
        {visibleMessages.map((m) => {
          const isMe = m.username && snapshot?.username && m.username.toLowerCase() === snapshot.username.toLowerCase();
          const timeStr = m.sentAtUtc
            ? new Date(m.sentAtUtc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
            : '';
          return (
            <div key={m.id} style={{ lineHeight: 1.38, wordBreak: 'break-word' }}>
              <span style={{ color: '#64748b', fontSize: 10, marginRight: 4 }}>{timeStr}</span>
              <button
                type="button"
                onClick={() => !isMe && m.channel !== 'system' && setContextMsg(m)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  marginRight: 4,
                  color: isMe ? '#fde047' : activeChMeta.color,
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: !isMe && m.channel !== 'system' ? 'pointer' : 'default',
                }}
                title={!isMe && m.channel !== 'system' ? 'Bấm để Thì thầm / Kết bạn / Chặn / Báo cáo' : undefined}
              >
                {m.displayName || m.username || 'Hệ thống'}
                {m.channel === 'whisper' && m.targetUsername ? ` ➔ ${m.targetUsername}` : ''}:
              </button>
              {m.emote && <span style={{ marginRight: 4 }}>{m.emote}</span>}
              <span style={{ color: '#e2e8f0' }}>{m.text}</span>
            </div>
          );
        })}
      </div>

      {/* Player action menu (Whisper / Add Friend / Block / Report) */}
      {contextMsg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 4,
            padding: '4px 8px',
            background: 'rgba(30,41,59,0.98)',
            borderTop: '1px solid rgba(251,191,36,0.35)',
            fontSize: 11,
          }}
        >
          <span style={{ color: '#fde047', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            @{contextMsg.username}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              onClick={() => {
                setWhisperTarget(contextMsg.username);
                setChannel('whisper');
                setContextMsg(null);
                setTimeout(() => inputRef.current?.focus(), 30);
              }}
              style={{ padding: '2px 6px', borderRadius: 5, border: 'none', background: '#ec4899', color: '#fff', fontSize: 10, cursor: 'pointer', fontWeight: 700 }}
            >
              💌 Nhắn riêng
            </button>
            {onQuickAddFriend && (
              <button
                type="button"
                onClick={() => { onQuickAddFriend(contextMsg.username); setContextMsg(null); }}
                style={{ padding: '2px 6px', borderRadius: 5, border: 'none', background: '#22c55e', color: '#fff', fontSize: 10, cursor: 'pointer', fontWeight: 700 }}
              >
                ➕ Bạn
              </button>
            )}
            <button
              type="button"
              onClick={() => handleBlock(contextMsg)}
              style={{ padding: '2px 6px', borderRadius: 5, border: 'none', background: '#64748b', color: '#fff', fontSize: 10, cursor: 'pointer', fontWeight: 700 }}
            >
              🚫 Chặn
            </button>
            <button
              type="button"
              onClick={() => handleReport(contextMsg)}
              style={{ padding: '2px 6px', borderRadius: 5, border: 'none', background: '#ef4444', color: '#fff', fontSize: 10, cursor: 'pointer', fontWeight: 700 }}
            >
              🚩 Báo cáo
            </button>
            <button
              type="button"
              onClick={() => setContextMsg(null)}
              style={{ padding: '2px 5px', borderRadius: 5, border: 'none', background: 'transparent', color: '#94a3b8', fontSize: 10, cursor: 'pointer' }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Quick Emote Bar */}
      {showEmotes && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 4,
            padding: '5px 6px',
            background: 'rgba(15,23,42,0.98)',
            borderTop: '1px solid rgba(148,163,184,0.2)',
          }}
        >
          {QUICK_EMOTES.map((q) => (
            <button
              key={q.text}
              type="button"
              onClick={() => handleSend(q.text, q.emote)}
              style={{
                padding: '4px 5px',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.25)',
                background: 'rgba(30,41,59,0.9)',
                color: '#f8fafc',
                fontSize: 10,
                cursor: 'pointer',
                textAlign: 'left',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={q.text}
            >
              {q.emote} {q.text}
            </button>
          ))}
        </div>
      )}

      {/* Input row */}
      <form
        onSubmit={(e) => { e.preventDefault(); handleSend(); }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          padding: '5px 6px',
          background: 'rgba(15,23,42,0.95)',
          borderTop: '1px solid rgba(148,163,184,0.2)',
        }}
      >
        <button
          type="button"
          onClick={() => setShowEmotes(v => !v)}
          title="Emote & Câu nhanh"
          style={{
            padding: '4px 7px',
            borderRadius: 6,
            border: '1px solid rgba(251,191,36,0.45)',
            background: showEmotes ? 'rgba(251,191,36,0.25)' : 'rgba(30,41,59,0.9)',
            color: '#fde047',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          😊
        </button>
        <input
          ref={inputRef}
          type="text"
          disabled={channel === 'system'}
          maxLength={200}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={channel === 'system' ? 'Kênh chỉ đọc...' : `Nhắn vào ${activeChMeta.label}... (/w tên tin)`}
          style={{
            flex: 1,
            background: 'rgba(30,41,59,0.9)',
            border: '1px solid rgba(148,163,184,0.3)',
            borderRadius: 7,
            color: '#f8fafc',
            padding: '5px 8px',
            fontSize: 12,
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={channel === 'system'}
          style={{
            padding: '5px 10px',
            borderRadius: 7,
            border: 'none',
            background: channel === 'system' ? '#475569' : '#f59e0b',
            color: '#0f172a',
            fontWeight: 800,
            fontSize: 11,
            cursor: channel === 'system' ? 'not-allowed' : 'pointer',
          }}
        >
          Gửi
        </button>
      </form>
    </div>
  );
}

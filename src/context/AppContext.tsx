import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CallHistoryRecord,
  CallMode,
  CallSession,
  ChatChannel,
  ChatMessage,
  User,
} from '../types';
import { SEED_CHANNELS } from '../data/seedData';
import { apiUrl } from '../utils/apiClient';
import { playCallChime } from '../utils/callAudio';
import { createUserFromGmail, getDirectChannelId } from '../utils/userHelper';
import { requestNotificationPermission, sendPushNotification } from '../utils/notifications';

interface PersistedState {
  currentUserId: string;
  isLoggedOut?: boolean;
  users: User[];
  channels: ChatChannel[];
  messages: ChatMessage[];
  callHistory: CallHistoryRecord[];
}

export const CALL_SIGNAL_CHANNEL = 'simple_chat_call_signal_v2';
const DB_SYNC_CHANNEL = 'simple_chat_db_sync_v2';
const STORAGE_KEY = 'simple_chat_persisted_state_v2';
export const AUTH_TOKEN_KEY = 'simple_chat_auth_token_v3';

const DUMMY_USER: User = {
  id: 'guest',
  code: 'GUEST',
  name: 'Chưa đăng nhập',
  email: '',
  phone: '',
  role: 'Khách',
  department: 'Chung',
  avatarColor: '#64748B',
  initials: 'SC',
  status: 'offline',
};

interface AppContextType {
  currentUser: User;
  users: User[];
  channels: ChatChannel[];
  messages: ChatMessage[];
  callHistory: CallHistoryRecord[];
  activeChannelId: string;
  activeCall: CallSession | null;
  currentView: 'chats' | 'contacts' | 'calls';
  toastMessage: string | null;
  dbConnected: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
  showDeviceModal: boolean;
  showAdminModal: boolean;
  authToken: string | null;

  setShowDeviceModal: (show: boolean) => void;
  setShowAdminModal: (show: boolean) => void;
  setCurrentView: (view: 'chats' | 'contacts' | 'calls') => void;
  setActiveChannelId: (id: string) => void;
  sendMessage: (channelId: string, content: string, replyToId?: string) => void;
  sendReaction: (messageId: string, emoji: string) => void;
  pinMessage: (messageId: string) => void;
  markChannelRead: (channelId: string) => void;

  startCall: (channelId: string, mode: CallMode) => void;
  startDirectCallWithUser: (userId: string, mode: CallMode) => void;
  openDirectChatWithUser: (userId: string) => void;
  createChatGroup: (name: string, memberIds: string[], departmentTag?: string, description?: string) => ChatChannel;
  addMembersToGroup: (channelId: string, memberIds: string[]) => void;
  leaveChatGroup: (channelId: string) => void;

  acceptCall: (asMode?: CallMode) => void;
  declineCall: () => void;
  endCall: (reason?: 'completed' | 'missed' | 'declined') => void;
  toggleCallMinimized: () => void;
  switchCallMode: (mode: CallMode) => void;

  updateMyStatus: (status: User['status']) => void;
  showToast: (msg: string) => void;
  logout: () => void;
  loginWithPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerUser: (data: { email: string; password: string; name: string; department?: string }) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogleGIS: (credential: string, email: string, name?: string, picture?: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGmail: (email: string, displayName?: string, avatarUrl?: string) => boolean;
  addFriendByEmail: (email: string) => { ok: boolean; message: string; channelId?: string };
  refreshUsersList: () => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // Ignore
  }
  return {
    currentUserId: '',
    isLoggedOut: false,
    users: [],
    channels: SEED_CHANNELS,
    messages: [],
    callHistory: [],
  };
}

function syncMutualFriendChannels(
  users: User[],
  existingChannels: ChatChannel[],
  currentUserId: string
): ChatChannel[] {
  if (!currentUserId || currentUserId === 'guest' || users.length <= 1) return existingChannels;
  const otherUsers = users.filter((u) => u.id !== currentUserId);
  const newChannels = [...existingChannels];
  let modified = false;

  for (const other of otherUsers) {
    const dmId = getDirectChannelId(currentUserId, other.id);
    const exists = newChannels.some(
      (c) =>
        c.id === dmId ||
        (c.type === 'dm' &&
          c.participantIds.includes(currentUserId) &&
          c.participantIds.includes(other.id))
    );
    if (!exists) {
      newChannels.unshift({
        id: dmId,
        type: 'dm',
        name: other.name,
        participantIds: [currentUserId, other.id],
        unreadCount: 0,
        lastMessageAt: 'Bạn bè mới kết nối',
        description: `Đã tự động kết nối bạn bè với ${other.name} (${other.email})`,
      });
      modified = true;
    }
  }
  return modified ? newChannels : existingChannels;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialState);
  const [activeChannelId, setActiveChannelId] = useState<string>(() => state.channels[0]?.id || 'ch-general');
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [currentView, setCurrentView] = useState<'chats' | 'contacts' | 'calls'>('chats');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dbConnected, setDbConnected] = useState(false);
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const authTokenRef = useRef<string | null>(authToken);
  authTokenRef.current = authToken;

  const stateRef = useRef(state);
  stateRef.current = state;
  const activeCallRef = useRef(activeCall);
  activeCallRef.current = activeCall;

  const signalChannelRef = useRef<BroadcastChannel | null>(null);
  const dbSyncChannelRef = useRef<BroadcastChannel | null>(null);
  const dbReadyRef = useRef(false);
  const skipNextSyncRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const currentUser = useMemo(() => {
    if (!state.currentUserId) return state.users[0] || DUMMY_USER;
    return state.users.find((u) => u.id === state.currentUserId) || DUMMY_USER;
  }, [state.users, state.currentUserId]);

  const isAdmin = useMemo(() => {
    return Boolean(
      currentUser &&
      currentUser.id !== 'guest' &&
      (currentUser.role === 'admin' ||
       currentUser.role === 'Quản trị viên' ||
       currentUser.email?.toLowerCase().includes('truongqphong') ||
       currentUser.email?.toLowerCase().includes('admin'))
    );
  }, [currentUser]);

  const isLoggedIn = Boolean(
    authToken &&
    currentUser.id &&
    currentUser.id !== 'guest' &&
    state.currentUserId &&
    !state.isLoggedOut
  );

  const postCallSignal = (payload: Record<string, unknown>, explicitTargets?: string[]) => {
    const envelope = { ...payload, from: currentUser.id };
    try {
      signalChannelRef.current?.postMessage(envelope);
    } catch {
      // Ignore
    }
    const cur = activeCallRef.current;
    const callObj = (payload.call as CallSession | undefined) || cur;
    const targets =
      explicitTargets ||
      (callObj ? callObj.participantIds.filter((id) => id !== currentUser.id) : []);
    if (targets.length > 0) {
      const currentToken = authTokenRef.current || localStorage.getItem(AUTH_TOKEN_KEY);
      fetch(apiUrl('/api/calls/signal'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        },
        body: JSON.stringify({ ...envelope, targetUserIds: targets }),
      }).catch(() => {});
    }
  };

  const recordCallFinish = (
    session: CallSession,
    finalStatus: 'completed' | 'missed' | 'declined',
    durationSec: number
  ) => {
    const rec: CallHistoryRecord = {
      id: `call-${Date.now()}`,
      channelId: session.channelId,
      channelName: session.channelName,
      mode: session.mode,
      callerId: session.callerId,
      participantIds: session.participantIds,
      status: finalStatus,
      durationSeconds: durationSec,
      timestamp: 'Vừa xong',
    };

    const sysMsg: ChatMessage = {
      id: `msg-call-${Date.now()}`,
      channelId: session.channelId,
      senderId: session.callerId,
      content:
        finalStatus === 'completed'
          ? `Cuộc gọi ${session.mode === 'video' ? 'Video' : 'thoại'} kết thúc`
          : finalStatus === 'declined'
            ? 'Cuộc gọi bị từ chối'
            : 'Cuộc gọi nhỡ',
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      callRecord: {
        mode: session.mode,
        durationSeconds: durationSec,
        status: finalStatus,
      },
    };

    setState((prev) => ({
      ...prev,
      callHistory: [rec, ...prev.callHistory],
      messages: [...prev.messages, sysMsg],
    }));

    const targets = session.participantIds.filter((id) => id !== currentUser.id);
    if (targets.length > 0) {
      postCallSignal({ type: 'chat-message', message: sysMsg }, targets);
    }
  };

  const pushStateToDb = async (st: PersistedState) => {
    try {
      const currentToken = authTokenRef.current || localStorage.getItem(AUTH_TOKEN_KEY);
      const res = await fetch(apiUrl('/api/state'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        },
        body: JSON.stringify(st),
      });
      if (res.ok) {
        setDbConnected(true);
      }
    } catch {
      setDbConnected(false);
    }
  };

  const refreshFromDb = async () => {
    try {
      const res = await fetch(apiUrl('/api/state'));
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.state) {
        skipNextSyncRef.current = true;
        setState((prev) => {
          const loadedUsers: User[] = Array.isArray(data.state.users) ? data.state.users : [];
          const curId = prev.currentUserId || (loadedUsers[0]?.id ?? '');
          const rawChannels: ChatChannel[] = Array.isArray(data.state.channels) ? data.state.channels : prev.channels;
          const syncedChannels = curId ? syncMutualFriendChannels(loadedUsers, rawChannels, curId) : rawChannels;
          return {
            ...prev,
            ...data.state,
            users: loadedUsers,
            channels: syncedChannels,
            currentUserId: curId,
            isLoggedOut: prev.isLoggedOut,
          };
        });
        setDbConnected(true);
      }
    } catch {
      setDbConnected(false);
    }
  };

  // Verify auth token on mount
  useEffect(() => {
    const savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    if (savedToken) {
      fetch(apiUrl('/api/auth/me'), {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.ok && d.user) {
            setAuthToken(savedToken);
            authTokenRef.current = savedToken;
            setState((prev) => ({
              ...prev,
              currentUserId: d.user.id,
              isLoggedOut: false,
              users: prev.users.some((u) => u.id === d.user.id)
                ? prev.users.map((u) => (u.id === d.user.id ? d.user : u))
                : [...prev.users, d.user],
            }));
          } else {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            setAuthToken(null);
            authTokenRef.current = null;
            setState((prev) => ({ ...prev, currentUserId: '', isLoggedOut: true }));
          }
        })
        .catch(() => {});
    } else {
      setState((prev) => ({ ...prev, currentUserId: '', isLoggedOut: true }));
    }
  }, []);

  // DB Sync & Initial fetch
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await fetch(apiUrl('/api/state'));
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        if (data && data.initialized && data.state) {
          skipNextSyncRef.current = true;
          const loadedUsers: User[] = Array.isArray(data.state.users) ? data.state.users : [];
          setState((prev) => {
            const curId = prev.currentUserId || (loadedUsers[0]?.id ?? '');
            const rawChannels: ChatChannel[] = Array.isArray(data.state.channels) ? data.state.channels : prev.channels;
            const syncedChannels = curId ? syncMutualFriendChannels(loadedUsers, rawChannels, curId) : rawChannels;
            return {
              ...prev,
              ...data.state,
              users: loadedUsers,
              channels: syncedChannels,
              currentUserId: curId,
              isLoggedOut: prev.isLoggedOut,
            };
          });
          setDbConnected(true);
          dbReadyRef.current = true;
        } else {
          await pushStateToDb(stateRef.current);
          dbReadyRef.current = true;
          setDbConnected(true);
        }
      } catch {
        // Offline / Vite fallback
      }
    };
    init();

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(DB_SYNC_CHANNEL);
      dbSyncChannelRef.current = bc;
      bc.onmessage = (evt) => {
        if (evt.data?.type === 'db-updated') {
          refreshFromDb();
        }
      };
    }

    return () => {
      active = false;
      dbSyncChannelRef.current?.close();
      dbSyncChannelRef.current = null;
    };
  }, []);

  // Persist to localStorage & Debounced push to DB
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }

    if (!dbReadyRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      pushStateToDb(state);
    }, 250);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [state]);

  // Real-time SSE Stream & BroadcastChannel listener for calls & messages
  useEffect(() => {
    if (!currentUser.id || currentUser.id === 'guest') return;

    const handleIncomingSignal = (data: Record<string, unknown> | null) => {
      if (!data) return;
      if (typeof data.type === 'string' && data.type.startsWith('webrtc-')) {
        window.dispatchEvent(new CustomEvent('simple-chat-webrtc-signal', { detail: data }));
        return;
      }

      if (data.type === 'user-joined' && data.user) {
        const newUser = data.user as User;
        setState((prev) => {
          const nextUsers = prev.users.some((u) => u.id === newUser.id)
            ? prev.users.map((u) => (u.id === newUser.id ? newUser : u))
            : [...prev.users, newUser];
          let nextChannels = prev.channels.map((c) =>
            c.id === 'ch-general' && !c.participantIds.includes(newUser.id)
              ? { ...c, participantIds: [...c.participantIds, newUser.id] }
              : c
          );
          if (currentUser.id && currentUser.id !== 'guest') {
            nextChannels = syncMutualFriendChannels(nextUsers, nextChannels, currentUser.id);
          }
          return {
            ...prev,
            users: nextUsers,
            channels: nextChannels,
          };
        });
        showToast(`🎉 ${newUser.name} (${newUser.email}) vừa tham gia! Đã tự động kết nối bạn bè & có thể gọi điện ngay!`);
        return;
      }

      if (data.type === 'chat-message' && data.message) {
        const msg = data.message as ChatMessage;
        const newCh = data.channel as ChatChannel | undefined;
        setState((prev) => {
          if (prev.messages.some((m) => m.id === msg.id)) return prev;
          let nextChannels = prev.channels;
          if (newCh && !nextChannels.some((c) => c.id === newCh.id)) {
            nextChannels = [newCh, ...nextChannels];
          }
          return {
            ...prev,
            channels: nextChannels.map((c) =>
              c.id === msg.channelId
                ? {
                    ...c,
                    lastMessageAt: msg.createdAt,
                    unreadCount: activeChannelId === c.id ? 0 : c.unreadCount + 1,
                  }
                : c
            ),
            messages: [...prev.messages, msg],
          };
        });

        // Trigger native notification if message is from another user
        if (msg.senderId !== currentUser.id) {
          const senderUser = stateRef.current.users.find((u) => u.id === msg.senderId);
          sendPushNotification(`${senderUser?.name || 'Đồng nghiệp'} vừa nhắn tin:`, {
            body: msg.content,
            tag: `msg-${msg.channelId}`,
            onClick: () => {
              setActiveChannelId(msg.channelId);
              setCurrentView('chats');
            },
          });
        }
        return;
      }

      const cur = activeCallRef.current;

      if (data.type === 'call-start') {
        const incoming = data.call as CallSession;
        if (!incoming || !incoming.participantIds.includes(currentUser.id)) return;
        if (cur?.id === incoming.id) return;
        if (cur) {
          postCallSignal({ type: 'call-decline', callId: incoming.id, by: currentUser.id }, [incoming.callerId]);
          return;
        }
        setActiveCall({
          ...incoming,
          status: 'ringing_in',
          isMinimized: false,
          isRealPeer: true,
        });

        // Trigger native browser notification for incoming call
        const callerUser = stateRef.current.users.find((u) => u.id === incoming.callerId);
        sendPushNotification(
          `📞 Cuộc gọi ${incoming.mode === 'video' ? 'Video' : 'thoại'} từ ${callerUser?.name || incoming.channelName}`,
          {
            body: 'Đang đổ chuông... Nhấp để mở cuộc gọi.',
            requireInteraction: true,
            tag: `call-${incoming.id}`,
            onClick: () => {
              window.focus();
            },
          }
        );
        return;
      }

      if (data.type === 'call-accept') {
        if (!cur || cur.id !== data.callId) return;
        playCallChime('connected');
        setActiveCall({
          ...cur,
          status: 'connected',
          connectedAtMs: Date.now(),
          mode: (data.mode as CallMode) || cur.mode,
          isRealPeer: true,
        });
        return;
      }

      if (data.type === 'call-decline') {
        if (!cur || cur.id !== data.callId) return;
        recordCallFinish(cur, 'declined', 0);
        playCallChime('ended');
        setActiveCall(null);
        showToast('Đối phương đã từ chối cuộc gọi.');
        return;
      }

      if (data.type === 'call-end') {
        if (!cur || cur.id !== data.callId) return;
        const duration = cur.connectedAtMs ? Math.max(1, Math.round((Date.now() - cur.connectedAtMs) / 1000)) : 0;
        recordCallFinish(cur, cur.status === 'connected' ? 'completed' : 'missed', duration);
        playCallChime('ended');
        setActiveCall(null);
        showToast('Cuộc gọi đã kết thúc.');
        return;
      }

      if (data.type === 'call-mode' && cur && cur.id === data.callId) {
        setActiveCall({ ...cur, mode: data.mode as CallMode });
        return;
      }
    };

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CALL_SIGNAL_CHANNEL);
      signalChannelRef.current = bc;
      bc.onmessage = (evt) => handleIncomingSignal(evt.data);
    }

    const sse = new EventSource(apiUrl(`/api/calls/stream?userId=${encodeURIComponent(currentUser.id)}`));
    sse.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        handleIncomingSignal(payload);
      } catch {
        // Ignore
      }
    };

    return () => {
      sse.close();
      signalChannelRef.current?.close();
      signalChannelRef.current = null;
    };
  }, [currentUser.id, activeChannelId]);

  const sendMessage = (channelId: string, content: string, replyToId?: string) => {
    if (!content.trim()) return;
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channelId,
      senderId: currentUser.id,
      content: content.trim(),
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      replyToId,
    };

    const targetCh = state.channels.find((c) => c.id === channelId);
    const updatedCh: ChatChannel | undefined = targetCh
      ? { ...targetCh, lastMessageAt: msg.createdAt }
      : undefined;

    setState((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => (c.id === channelId ? { ...c, lastMessageAt: msg.createdAt } : c)),
      messages: [...prev.messages, msg],
    }));

    const targets = targetCh
      ? targetCh.participantIds.filter((id) => id !== currentUser.id)
      : [];
    if (targets.length > 0 && updatedCh) {
      postCallSignal({ type: 'chat-message', message: msg, channel: updatedCh }, targets);
    }
  };

  const sendReaction = (messageId: string, emoji: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => {
        if (m.id !== messageId) return m;
        const currentReactions = { ...(m.reactions || {}) };
        const usersForEmoji = new Set(currentReactions[emoji] || []);
        if (usersForEmoji.has(currentUser.id)) {
          usersForEmoji.delete(currentUser.id);
        } else {
          usersForEmoji.add(currentUser.id);
        }
        if (usersForEmoji.size === 0) {
          delete currentReactions[emoji];
        } else {
          currentReactions[emoji] = Array.from(usersForEmoji);
        }
        return { ...m, reactions: currentReactions };
      }),
    }));
  };

  const pinMessage = (messageId: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === messageId ? { ...m, isPinned: !m.isPinned } : m)),
    }));
    showToast('Đã ghim / bỏ ghim tin nhắn!');
  };

  const markChannelRead = (channelId: string) => {
    setState((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c)),
    }));
  };

  const ensureDirectChannel = (userId: string): { channel: ChatChannel; targetUser: User } | null => {
    const targetUser = state.users.find((u) => u.id === userId);
    if (!targetUser) return null;
    const dmId = getDirectChannelId(currentUser.id, userId);
    const existingDm = state.channels.find(
      (c) =>
        c.id === dmId ||
        (c.type === 'dm' &&
          c.participantIds.includes(currentUser.id) &&
          c.participantIds.includes(userId))
    );
    if (existingDm) {
      return { channel: existingDm, targetUser };
    }
    const newCh: ChatChannel = {
      id: dmId,
      type: 'dm',
      name: targetUser.name,
      participantIds: [currentUser.id, userId],
      unreadCount: 0,
      lastMessageAt: 'Vừa xong',
      description: `Đã kết nối bạn bè với ${targetUser.name}`,
    };
    setState((prev) => ({
      ...prev,
      channels: [newCh, ...prev.channels],
    }));
    return { channel: newCh, targetUser };
  };

  const launchOutgoingCall = (channel: ChatChannel, channelName: string, mode: CallMode) => {
    const session: CallSession = {
      id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channelId: channel.id,
      channelName,
      isGroup: channel.type === 'group',
      mode,
      status: 'ringing_out',
      callerId: currentUser.id,
      participantIds: channel.participantIds,
      startedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isMinimized: false,
      isRealPeer: true,
    };

    setActiveCall(session);
    postCallSignal({ type: 'call-start', call: session });
  };

  const startCall = (channelId: string, mode: CallMode) => {
    if (activeCallRef.current) {
      setActiveCall((prev) => (prev ? { ...prev, isMinimized: false } : prev));
      showToast('Bạn đang trong một cuộc gọi.');
      return;
    }
    const ch = state.channels.find((c) => c.id === channelId);
    if (!ch) return;
    const peer =
      ch.type === 'dm'
        ? state.users.find((u) => u.id !== currentUser.id && ch.participantIds.includes(u.id))
        : undefined;
    launchOutgoingCall(ch, ch.type === 'dm' ? peer?.name || ch.name : ch.name, mode);
  };

  const startDirectCallWithUser = (userId: string, mode: CallMode) => {
    if (userId === currentUser.id) {
      showToast('Không thể gọi cho chính mình.');
      return;
    }
    const ensured = ensureDirectChannel(userId);
    if (!ensured) return;
    setActiveChannelId(ensured.channel.id);
    launchOutgoingCall(ensured.channel, ensured.targetUser.name, mode);
  };

  const openDirectChatWithUser = (userId: string) => {
    if (userId === currentUser.id) return;
    const ensured = ensureDirectChannel(userId);
    if (!ensured) return;
    setActiveChannelId(ensured.channel.id);
    setCurrentView('chats');
  };

  const createChatGroup = (
    name: string,
    memberIds: string[],
    departmentTag?: string,
    description?: string
  ): ChatChannel => {
    const trimmed = name.trim() || 'Nhóm trò chuyện mới';
    const unique = Array.from(new Set([currentUser.id, ...memberIds.filter(Boolean)]));
    const newCh: ChatChannel = {
      id: `ch-grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      type: 'group',
      departmentTag: departmentTag?.trim() || undefined,
      description: description?.trim() || undefined,
      participantIds: unique,
      adminIds: [currentUser.id],
      unreadCount: 0,
      lastMessageAt: 'Vừa xong',
    };

    const initMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId: newCh.id,
      senderId: currentUser.id,
      content: `🎉 ${currentUser.name} đã tạo nhóm chat "${newCh.name}" với ${unique.length} thành viên.`,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      reactions: { '👏': [currentUser.id] },
    };

    setState((prev) => ({
      ...prev,
      channels: [newCh, ...prev.channels],
      messages: [...prev.messages, initMsg],
    }));

    setActiveChannelId(newCh.id);
    setCurrentView('chats');

    const targets = unique.filter((id) => id !== currentUser.id);
    if (targets.length > 0) {
      postCallSignal({ type: 'chat-message', channel: newCh, message: initMsg }, targets);
    }

    showToast(`Đã tạo nhóm "${newCh.name}" thành công!`);
    return newCh;
  };

  const addMembersToGroup = (channelId: string, memberIds: string[]) => {
    const ch = state.channels.find((c) => c.id === channelId);
    if (!ch) return;
    const toAdd = memberIds.filter((id) => !ch.participantIds.includes(id));
    if (toAdd.length === 0) {
      showToast('Các thành viên được chọn đã có trong nhóm.');
      return;
    }
    const updatedParticipants = [...ch.participantIds, ...toAdd];
    const updatedCh: ChatChannel = {
      ...ch,
      participantIds: updatedParticipants,
      lastMessageAt: 'Vừa xong',
    };
    const memberNames = toAdd.map((id) => state.users.find((u) => u.id === id)?.name || id).join(', ');
    const sysMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId,
      senderId: currentUser.id,
      content: `👋 ${currentUser.name} đã thêm ${memberNames} vào nhóm chat.`,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => (c.id === channelId ? updatedCh : c)),
      messages: [...prev.messages, sysMsg],
    }));

    const targets = updatedParticipants.filter((id) => id !== currentUser.id);
    postCallSignal({ type: 'chat-message', channel: updatedCh, message: sysMsg }, targets);
    showToast(`Đã thêm ${toAdd.length} thành viên vào nhóm.`);
  };

  const leaveChatGroup = (channelId: string) => {
    const ch = state.channels.find((c) => c.id === channelId);
    if (!ch) return;
    const remaining = ch.participantIds.filter((id) => id !== currentUser.id);
    const updatedCh: ChatChannel = { ...ch, participantIds: remaining };
    const leaveMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      channelId,
      senderId: currentUser.id,
      content: `🚪 ${currentUser.name} đã rời nhóm chat.`,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => {
      const nextVisible = prev.channels.filter((c) => c.id !== channelId);
      return {
        ...prev,
        channels: prev.channels.map((c) => (c.id === channelId ? updatedCh : c)),
        messages: [...prev.messages, leaveMsg],
        activeChannelId: nextVisible[0]?.id || 'ch-general',
      };
    });

    if (remaining.length > 0) {
      postCallSignal({ type: 'chat-message', channel: updatedCh, message: leaveMsg }, remaining);
    }
    showToast(`Đã rời khỏi nhóm "${ch.name}"`);
  };

  const acceptCall = (asMode?: CallMode) => {
    const cur = activeCallRef.current;
    if (!cur || cur.status !== 'ringing_in') return;
    const finalMode = asMode || cur.mode;
    playCallChime('connected');
    setActiveCall({
      ...cur,
      mode: finalMode,
      status: 'connected',
      connectedAtMs: Date.now(),
      isRealPeer: true,
    });
    postCallSignal({ type: 'call-accept', callId: cur.id, calleeId: currentUser.id, mode: finalMode });
  };

  const declineCall = () => {
    const cur = activeCallRef.current;
    if (!cur) return;
    postCallSignal({ type: 'call-decline', callId: cur.id, by: currentUser.id });
    recordCallFinish(cur, 'declined', 0);
    playCallChime('ended');
    setActiveCall(null);
  };

  const endCall = (reason?: 'completed' | 'missed' | 'declined') => {
    const cur = activeCallRef.current;
    if (!cur) return;
    const duration = cur.connectedAtMs ? Math.max(1, Math.round((Date.now() - cur.connectedAtMs) / 1000)) : 0;
    const finalStatus = reason || (cur.status === 'connected' ? 'completed' : 'missed');
    recordCallFinish(cur, finalStatus, duration);
    postCallSignal({ type: 'call-end', callId: cur.id });
    playCallChime('ended');
    setActiveCall(null);
  };

  const toggleCallMinimized = () => {
    setActiveCall((prev) => (prev ? { ...prev, isMinimized: !prev.isMinimized } : prev));
  };

  const switchCallMode = (mode: CallMode) => {
    setActiveCall((prev) => {
      if (!prev) return prev;
      postCallSignal({ type: 'call-mode', callId: prev.id, mode });
      return { ...prev, mode };
    });
  };

  const updateMyStatus = (status: User['status']) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, status } : u)),
    }));
    showToast(`Trạng thái hoạt động: ${status}`);
  };

  const logout = () => {
    const token = authTokenRef.current;
    if (token) {
      void fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setAuthToken(null);
    authTokenRef.current = null;
    setState((prev) => ({
      ...prev,
      currentUserId: '',
      isLoggedOut: true,
    }));
    setActiveCall(null);
    showToast('Đã đăng xuất an toàn.');
  };

  const loginWithPassword = async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Đăng nhập không thành công.' };
      }

      const token = data.token as string;
      const loggedUser = data.user as User;

      localStorage.setItem(AUTH_TOKEN_KEY, token);
      setAuthToken(token);
      authTokenRef.current = token;

      setState((prev) => {
        const nextUsers = prev.users.some((u) => u.id === loggedUser.id)
          ? prev.users.map((u) => (u.id === loggedUser.id ? loggedUser : u))
          : [...prev.users, loggedUser];
        const nextChannels = syncMutualFriendChannels(nextUsers, prev.channels, loggedUser.id);
        return {
          ...prev,
          currentUserId: loggedUser.id,
          isLoggedOut: false,
          users: nextUsers,
          channels: nextChannels,
        };
      });

      void requestNotificationPermission();
      showToast(`Xin chào ${loggedUser.name}! Đăng nhập thành công.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Không thể kết nối tới máy chủ.' };
    }
  };

  const registerUser = async (data: { email: string; password: string; name: string; department?: string }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (!res.ok || !resData.ok) {
        return { ok: false, error: resData.error || 'Đăng ký không thành công.' };
      }

      const token = resData.token as string;
      const newUser = resData.user as User;

      localStorage.setItem(AUTH_TOKEN_KEY, token);
      setAuthToken(token);
      authTokenRef.current = token;

      setState((prev) => {
        const nextUsers = [...prev.users.filter((u) => u.id !== newUser.id), newUser];
        const nextChannels = syncMutualFriendChannels(nextUsers, prev.channels, newUser.id);
        return {
          ...prev,
          currentUserId: newUser.id,
          isLoggedOut: false,
          users: nextUsers,
          channels: nextChannels,
        };
      });

      void requestNotificationPermission();
      showToast(`Chúc mừng ${newUser.name}! Tài khoản đã được tạo thành công.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Không thể kết nối tới máy chủ.' };
    }
  };

  const loginWithGoogleGIS = async (credential: string, email: string, name?: string, picture?: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(apiUrl('/api/auth/google'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, email, name, picture }),
      });
      const resData = await res.json();
      if (!res.ok || !resData.ok) {
        return { ok: false, error: resData.error || 'Xác thực Google thất bại.' };
      }

      const token = resData.token as string;
      const user = resData.user as User;

      localStorage.setItem(AUTH_TOKEN_KEY, token);
      setAuthToken(token);
      authTokenRef.current = token;

      setState((prev) => {
        const nextUsers = prev.users.some((u) => u.id === user.id)
          ? prev.users.map((u) => (u.id === user.id ? user : u))
          : [...prev.users, user];
        const nextChannels = syncMutualFriendChannels(nextUsers, prev.channels, user.id);
        return {
          ...prev,
          currentUserId: user.id,
          isLoggedOut: false,
          users: nextUsers,
          channels: nextChannels,
        };
      });

      void requestNotificationPermission();
      showToast(`Xin chào ${user.name}! Đăng nhập Google thành công.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Lỗi khi kết nối tới máy chủ Google.' };
    }
  };

  const refreshUsersList = async () => {
    try {
      const res = await fetch(apiUrl('/api/state'));
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.state && Array.isArray(data.state.users)) {
        setState((prev) => ({
          ...prev,
          users: data.state.users,
          channels: prev.currentUserId
            ? syncMutualFriendChannels(data.state.users, prev.channels, prev.currentUserId)
            : prev.channels,
        }));
      }
    } catch {}
  };

  const loginWithGmail = (email: string, displayName?: string, avatarUrl?: string) => {
    let clean = email.trim().toLowerCase();
    if (!clean) return false;
    if (!clean.includes('@')) {
      clean = `${clean}@gmail.com`;
    }

    let existing = state.users.find((u) => u.email.toLowerCase() === clean);
    let userToLogin: User;

    if (existing) {
      userToLogin = {
        ...existing,
        name: displayName?.trim() || existing.name,
        avatarUrl: avatarUrl || existing.avatarUrl,
      };
      setState((prev) => {
        const updatedUsers = prev.users.map((u) => (u.id === userToLogin.id ? userToLogin : u));
        const updatedChannels = syncMutualFriendChannels(updatedUsers, prev.channels, userToLogin.id);
        return {
          ...prev,
          currentUserId: userToLogin.id,
          isLoggedOut: false,
          users: updatedUsers,
          channels: updatedChannels,
        };
      });
    } else {
      userToLogin = createUserFromGmail(clean, displayName, avatarUrl);
      setState((prev) => {
        const nextUsers = [...prev.users, userToLogin];
        let nextChannels = prev.channels.map((c) =>
          c.id === 'ch-general' && !c.participantIds.includes(userToLogin.id)
            ? { ...c, participantIds: [...c.participantIds, userToLogin.id] }
            : c
        );
        nextChannels = syncMutualFriendChannels(nextUsers, nextChannels, userToLogin.id);
        return {
          ...prev,
          currentUserId: userToLogin.id,
          isLoggedOut: false,
          users: nextUsers,
          channels: nextChannels,
        };
      });
    }

    // Broadcast user joined
    const currentToken = authTokenRef.current || localStorage.getItem(AUTH_TOKEN_KEY);
    void fetch(apiUrl('/api/calls/signal'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      },
      body: JSON.stringify({
        type: 'user-joined',
        user: userToLogin,
      }),
    }).catch(() => {});

    void requestNotificationPermission();
    showToast(`Xin chào ${userToLogin.name}! Đã kết nối bạn bè & sẵn sàng gọi.`);
    return true;
  };

  const addFriendByEmail = (inputEmail: string): { ok: boolean; message: string; channelId?: string } => {
    let clean = inputEmail.trim().toLowerCase();
    if (!clean) {
      return { ok: false, message: 'Vui lòng nhập địa chỉ Gmail.' };
    }
    if (!clean.includes('@')) {
      clean = `${clean}@gmail.com`;
    }
    if (clean === currentUser.email.toLowerCase()) {
      return { ok: false, message: 'Bạn không thể tự kết bạn với chính mình.' };
    }

    const foundUser = state.users.find((u) => u.email.toLowerCase() === clean);
    if (foundUser) {
      const ensured = ensureDirectChannel(foundUser.id);
      if (ensured) {
        setActiveChannelId(ensured.channel.id);
        setCurrentView('chats');
        showToast(`🎉 Đã kết nối bạn bè với ${foundUser.name}!`);
        return { ok: true, message: `Đã kết nối với ${foundUser.name}!`, channelId: ensured.channel.id };
      }
    }

    return {
      ok: false,
      message: `Tài khoản "${clean}" chưa có trên hệ thống. Hãy gửi link https://www.connectchat.dpdns.org cho bạn bè đăng nhập vào, hệ thống sẽ tự động kết bạn ngay!`,
    };
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users: state.users,
        channels: state.channels,
        messages: state.messages,
        callHistory: state.callHistory,
        activeChannelId,
        activeCall,
        currentView,
        toastMessage,
        dbConnected,
        isLoggedIn,
        isAdmin,
        showDeviceModal,
        showAdminModal,
        authToken,

        setShowDeviceModal,
        setShowAdminModal,
        setCurrentView,
        setActiveChannelId,
        sendMessage,
        sendReaction,
        pinMessage,
        markChannelRead,

        startCall,
        startDirectCallWithUser,
        openDirectChatWithUser,
        createChatGroup,
        addMembersToGroup,
        leaveChatGroup,

        acceptCall,
        declineCall,
        endCall,
        toggleCallMinimized,
        switchCallMode,

        updateMyStatus,
        showToast,
        logout,
        loginWithPassword,
        registerUser,
        loginWithGoogleGIS,
        loginWithGmail,
        addFriendByEmail,
        refreshUsersList,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

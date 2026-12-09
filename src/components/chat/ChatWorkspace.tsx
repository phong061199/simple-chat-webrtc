import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Hash,
  Info,
  MoreVertical,
  Paperclip,
  Phone,
  PhoneMissed,
  Pin,
  Plus,
  Search,
  Send,
  Smile,
  Users,
  Video,
  X,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { ChatChannel, ChatMessage } from '../../types';
import { NewChatModal } from './NewChatModal';
import { GroupInfoModal } from './GroupInfoModal';
import { AddFriendModal } from './AddFriendModal';
import { getDirectChannelId } from '../../utils/userHelper';

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '👏', '🎉', '😂'];

export const ChatWorkspace: React.FC = () => {
  const {
    currentUser,
    users,
    channels,
    messages,
    activeChannelId,
    setActiveChannelId,
    sendMessage,
    sendReaction,
    pinMessage,
    markChannelRead,
    startCall,
    startDirectCallWithUser,
  } = useApp();

  const [channelFilter, setChannelFilter] = useState<'all' | 'dm' | 'group'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<string | null>(null);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);
  const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const visibleChannels = useMemo(() => {
    return channels.filter((c) => {
      if (channelFilter === 'dm' && c.type !== 'dm') return false;
      if (channelFilter === 'group' && c.type !== 'group') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return c.name.toLowerCase().includes(q);
      }
      return true;
    });
  }, [channels, channelFilter, searchQuery]);

  const activeChannel = useMemo(() => {
    return channels.find((c) => c.id === activeChannelId) || visibleChannels[0] || channels[0];
  }, [channels, activeChannelId, visibleChannels]);

  const activePeer = useMemo(() => {
    if (!activeChannel || activeChannel.type !== 'dm') return undefined;
    const peerId = activeChannel.participantIds.find((id) => id !== currentUser.id);
    return users.find((u) => u.id === peerId);
  }, [activeChannel, currentUser.id, users]);

  const channelMessages = useMemo(() => {
    if (!activeChannel) return [];
    return messages.filter((m) => m.channelId === activeChannel.id);
  }, [messages, activeChannel]);

  const pinnedMessages = useMemo(() => {
    return channelMessages.filter((m) => m.isPinned);
  }, [channelMessages]);

  useEffect(() => {
    if (activeChannel) {
      markChannelRead(activeChannel.id);
    }
  }, [activeChannelId]);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [channelMessages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeChannel) return;
    sendMessage(activeChannel.id, draft.trim(), replyingTo?.id);
    setDraft('');
    setReplyingTo(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  const handleSelectChannel = (id: string) => {
    setActiveChannelId(id);
    setMobileShowThread(true);
  };

  return (
    <div className="flex-1 flex h-full overflow-hidden bg-white">
      {/* 1. LEFT SIDEBAR: CONVERSATIONS LIST */}
      <aside
        className={`${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        } w-full md:w-80 lg:w-96 flex-col border-r border-slate-200 bg-slate-50/60 shrink-0 h-full`}
      >
        {/* Top Header of Sidebar */}
        <div className="p-4 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">Đoạn chat</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsAddFriendOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 cursor-pointer transition-colors"
                title="Thêm bạn hoặc chia sẻ link kết nối"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Kết bạn</span>
              </button>
              <button
                type="button"
                onClick={() => setIsNewChatOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nhóm mới</span>
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm cuộc trò chuyện, bạn bè..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Tabs Filter */}
          <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 mt-3 text-xs">
            <button
              type="button"
              onClick={() => setChannelFilter('all')}
              className={`flex-1 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                channelFilter === 'all' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setChannelFilter('dm')}
              className={`flex-1 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                channelFilter === 'dm' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bạn bè (DM)
            </button>
            <button
              type="button"
              onClick={() => setChannelFilter('group')}
              className={`flex-1 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                channelFilter === 'group' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nhóm
            </button>
          </div>
        </div>

        {/* Active Friends Row */}
        {users.filter((u) => u.id !== currentUser.id).length > 0 && (
          <div className="px-3 pt-2.5 pb-2 border-b border-slate-200/80 bg-white">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Bạn bè trực tuyến ({users.filter((u) => u.id !== currentUser.id).length})
              </span>
              <button
                type="button"
                onClick={() => setIsAddFriendOpen(true)}
                className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer"
              >
                + Thêm
              </button>
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {users
                .filter((u) => u.id !== currentUser.id)
                .map((friend) => (
                  <div
                    key={friend.id}
                    onClick={() => {
                      const dmId = getDirectChannelId(currentUser.id, friend.id);
                      handleSelectChannel(dmId);
                    }}
                    className="flex flex-col items-center gap-1 cursor-pointer shrink-0 group"
                    title={`${friend.name} (${friend.email}) — Nhấp để chat hoặc gọi`}
                  >
                    <div className="relative">
                      <Avatar user={friend} size="md" />
                      <div className="absolute -bottom-1 -right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startDirectCallWithUser(friend.id, 'video');
                          }}
                          className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs hover:bg-blue-700 cursor-pointer"
                          title="Gọi Video ngay"
                        >
                          <Video className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-slate-700 max-w-[58px] truncate text-center group-hover:text-blue-600">
                      {friend.name.split(' ').slice(-1)[0]}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Channel Items List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {visibleChannels.length === 0 ? (
            <div className="text-center py-12 px-4">
              <p className="text-xs text-slate-400">Không tìm thấy cuộc trò chuyện nào.</p>
            </div>
          ) : (
            visibleChannels.map((c) => {
              const isSelected = activeChannel?.id === c.id;
              const isDm = c.type === 'dm';
              const peer = isDm
                ? users.find((u) => u.id !== currentUser.id && c.participantIds.includes(u.id))
                : undefined;

              const lastMsg = messages
                .filter((m) => m.channelId === c.id)
                .slice(-1)[0];

              return (
                <div
                  key={c.id}
                  onClick={() => handleSelectChannel(c.id)}
                  className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-colors relative ${
                    isSelected
                      ? 'bg-blue-50/80 border border-blue-200 shadow-xs'
                      : 'hover:bg-slate-100/80 border border-transparent'
                  }`}
                >
                  <div className="relative shrink-0">
                    {isDm ? (
                      <Avatar user={peer} size="md" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        <Users className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-bold truncate ${
                          isSelected ? 'text-blue-900' : 'text-slate-900'
                        }`}
                      >
                        {isDm ? peer?.name || c.name : c.name}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">{c.lastMessageAt}</span>
                    </div>

                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <p className="text-[11px] text-slate-500 truncate">
                        {lastMsg
                          ? lastMsg.senderId === currentUser.id
                            ? `Bạn: ${lastMsg.content}`
                            : lastMsg.content
                          : c.description || 'Chưa có tin nhắn'}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        {c.unreadCount > 0 && (
                          <span className="shrink-0 px-1.5 py-0.2 rounded-full bg-blue-600 text-white text-[10px] font-extrabold min-w-[18px] text-center shadow-xs">
                            {c.unreadCount}
                          </span>
                        )}
                        {isDm && peer && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startDirectCallWithUser(peer.id, 'audio');
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                              title={`Gọi thoại cho ${peer.name}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startDirectCallWithUser(peer.id, 'video');
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title={`Gọi Video cho ${peer.name}`}
                            >
                              <Video className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* 2. RIGHT MAIN CHAT AREA */}
      <main
        className={`${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col h-full bg-white relative overflow-hidden`}
      >
        {activeChannel ? (
          <>
            {/* Chat Top Header */}
            <header className="px-5 py-3.5 border-b border-slate-200 bg-white/95 backdrop-blur-xs flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  className="md:hidden p-1.5 -ml-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <div className="relative shrink-0">
                  {activeChannel.type === 'dm' ? (
                    <Avatar user={activePeer} size="md" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold text-sm">
                      <Users className="w-5 h-5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {activeChannel.type === 'dm' ? activePeer?.name || activeChannel.name : activeChannel.name}
                    </h3>
                    {activeChannel.departmentTag && (
                      <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold border border-blue-100">
                        {activeChannel.departmentTag}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {activeChannel.type === 'dm'
                      ? activePeer
                        ? `${activePeer.role} • ${activePeer.status === 'online' ? 'Đang hoạt động' : 'Ngoại tuyến'}`
                        : 'Tin nhắn trực tiếp'
                      : `${activeChannel.participantIds.length} thành viên tham gia`}
                  </p>
                </div>
              </div>

              {/* Call & Info Action Buttons in Header */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startCall(activeChannel.id, 'audio')}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 hover:border-emerald-200 border border-transparent transition-all shadow-xs cursor-pointer group"
                  title="Gọi thoại thoại trực tiếp"
                >
                  <Phone className="w-4 h-4 transition-transform group-hover:scale-110" />
                </button>

                <button
                  type="button"
                  onClick={() => startCall(activeChannel.id, 'video')}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md hover:shadow-blue-500/25 cursor-pointer group flex items-center gap-1.5"
                  title="Gọi Video Call HD"
                >
                  <Video className="w-4 h-4 transition-transform group-hover:scale-110" />
                  <span className="hidden sm:inline text-xs font-bold">Gọi Video</span>
                </button>

                {activeChannel.type === 'group' && (
                  <button
                    type="button"
                    onClick={() => setIsGroupInfoOpen(true)}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                    title="Thông tin nhóm"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                )}
              </div>
            </header>

            {/* Pinned Messages Banner */}
            {pinnedMessages.length > 0 && (
              <div className="px-5 py-2 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between gap-3 text-xs text-blue-900">
                <div className="flex items-center gap-2 truncate">
                  <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="font-bold shrink-0">Tin nhắn đã ghim:</span>
                  <span className="truncate">{pinnedMessages[pinnedMessages.length - 1].content}</span>
                </div>
                <button
                  type="button"
                  onClick={() => pinMessage(pinnedMessages[pinnedMessages.length - 1].id)}
                  className="text-slate-400 hover:text-slate-600 text-[11px] font-bold"
                >
                  Bỏ ghim
                </button>
              </div>
            )}

            {/* Messages Thread */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40">
              {channelMessages.length === 0 ? (
                <div className="text-center py-20">
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3">
                    <Smile className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-700">Chưa có tin nhắn trong cuộc trò chuyện này</h4>
                  <p className="text-xs text-slate-400 mt-1">Hãy gửi lời chào hoặc bắt đầu cuộc gọi video!</p>
                </div>
              ) : (
                channelMessages.map((m) => {
                  const isMe = m.senderId === currentUser.id;
                  const sender = users.find((u) => u.id === m.senderId);
                  const isCallRecord = Boolean(m.callRecord);

                  return (
                    <div
                      key={m.id}
                      className={`flex gap-3 group relative ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {!isMe && <Avatar user={sender} size="sm" />}

                      <div className={`max-w-[78%] sm:max-w-[65%] space-y-1 ${isMe ? 'items-end' : 'items-start'}`}>
                        {!isMe && (
                          <div className="text-[11px] font-bold text-slate-500 pl-1">
                            {sender?.name} <span className="font-normal text-slate-400 ml-1">{m.createdAt}</span>
                          </div>
                        )}

                        {/* Call Event Bubble */}
                        {isCallRecord ? (
                          <div
                            className={`p-3.5 rounded-2xl border flex items-center gap-3 shadow-xs ${
                              m.callRecord?.status === 'completed'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                : 'bg-rose-50 border-rose-200 text-rose-950'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                m.callRecord?.status === 'completed'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-600 text-white'
                              }`}
                            >
                              {m.callRecord?.mode === 'video' ? (
                                <Video className="w-4 h-4" />
                              ) : (
                                <Phone className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold">
                                {m.callRecord?.mode === 'video' ? 'Cuộc gọi Video' : 'Cuộc gọi thoại'} •{' '}
                                {m.callRecord?.status === 'completed'
                                  ? `${Math.floor(m.callRecord.durationSeconds / 60)}m ${
                                      m.callRecord.durationSeconds % 60
                                    }s`
                                  : 'Cuộc gọi nhỡ'}
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5">{m.createdAt}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => startCall(activeChannel.id, m.callRecord!.mode)}
                              className="ml-auto px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold hover:bg-slate-50 shadow-2xs cursor-pointer"
                            >
                              Gọi lại
                            </button>
                          </div>
                        ) : (
                          /* Standard Message Bubble */
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed relative ${
                              isMe
                                ? 'bg-blue-600 text-white rounded-br-xs shadow-xs'
                                : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs shadow-xs'
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{m.content}</p>

                            <div
                              className={`text-[10px] mt-1 text-right ${
                                isMe ? 'text-blue-100' : 'text-slate-400'
                              }`}
                            >
                              {m.createdAt}
                            </div>
                          </div>
                        )}

                        {/* Reactions List */}
                        {m.reactions && Object.keys(m.reactions).length > 0 && (
                          <div className={`flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                            {Object.entries(m.reactions).map(([emoji, userIds]) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => sendReaction(m.id, emoji)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border shadow-2xs transition-colors cursor-pointer ${
                                  userIds.includes(currentUser.id)
                                    ? 'bg-blue-50 border-blue-300 text-blue-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="text-[10px] font-bold">{userIds.length}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Quick hover reaction popover */}
                        {!isCallRecord && (
                          <div
                            className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 pt-0.5 ${
                              isMe ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {QUICK_EMOJIS.slice(0, 4).map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => sendReaction(m.id, em)}
                                className="w-6 h-6 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-xs shadow-xs cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => pinMessage(m.id)}
                              className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] text-slate-500 hover:text-blue-600 shadow-xs cursor-pointer"
                            >
                              {m.isPinned ? 'Bỏ ghim' : 'Ghim'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Input Area */}
            <footer className="p-3.5 sm:p-4 border-t border-slate-200 bg-white">
              {replyingTo && (
                <div className="mb-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate">Đang trả lời: "{replyingTo.content}"</span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-end gap-2">
                <div className="flex-1 bg-slate-100 rounded-2xl border border-slate-200 focus-within:border-blue-500 focus-within:bg-white transition-all px-3.5 py-2 flex items-center gap-2">
                  <textarea
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={`Gửi tin nhắn tới ${
                      activeChannel.type === 'dm' ? activePeer?.name || activeChannel.name : activeChannel.name
                    }...`}
                    className="flex-1 bg-transparent text-xs text-slate-800 outline-none resize-none max-h-28"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft((d) => `${d} 👍`)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Chèn biểu tượng cảm xúc"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="p-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white disabled:text-slate-400 transition-all shadow-md cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
            <h3 className="text-sm font-bold text-slate-600">Chọn hoặc tạo một cuộc trò chuyện để bắt đầu</h3>
          </div>
        )}
      </main>

      <NewChatModal open={isNewChatOpen} onClose={() => setIsNewChatOpen(false)} />
      <AddFriendModal isOpen={isAddFriendOpen} onClose={() => setIsAddFriendOpen(false)} />
      {activeChannel && (
        <GroupInfoModal
          open={isGroupInfoOpen}
          onClose={() => setIsGroupInfoOpen(false)}
          channel={activeChannel}
        />
      )}
    </div>
  );
};

export type CallMode = 'audio' | 'video';
export type CallStatus = 'ringing_out' | 'ringing_in' | 'connected';

export interface User {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  avatarColor: string;
  avatarUrl?: string;
  initials: string;
  status: 'online' | 'busy' | 'away' | 'offline';
  bio?: string;
  password?: string;
  friendIds?: string[];
  isBlocked?: boolean;
  createdAt?: string;
}

export interface AttachmentFile {
  id: string;
  name: string;
  size: string;
  type: 'pdf' | 'docx' | 'xlsx' | 'image' | 'video';
  url?: string;
  previewSummary?: string;
}

export interface CallRecordSummary {
  mode: CallMode;
  durationSeconds: number;
  status: 'completed' | 'missed' | 'declined';
}

export interface CallSession {
  id: string;
  channelId: string;
  channelName: string;
  isGroup: boolean;
  mode: CallMode;
  status: CallStatus;
  callerId: string;
  participantIds: string[];
  startedAt: string;
  connectedAtMs?: number;
  isMinimized?: boolean;
  isRealPeer?: boolean;
}

export interface CallHistoryRecord {
  id: string;
  channelId: string;
  channelName: string;
  mode: CallMode;
  callerId: string;
  participantIds: string[];
  status: 'completed' | 'missed' | 'declined';
  durationSeconds: number;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  createdAt: string;
  replyToId?: string;
  attachment?: AttachmentFile;
  reactions?: Record<string, string[]>;
  isPinned?: boolean;
  callRecord?: CallRecordSummary;
}

export interface ChatChannel {
  id: string;
  type: 'dm' | 'group';
  name: string;
  departmentTag?: string;
  description?: string;
  participantIds: string[];
  adminIds?: string[];
  unreadCount: number;
  lastMessageAt: string;
  avatarUrl?: string;
}

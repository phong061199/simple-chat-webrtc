import { CallHistoryRecord, ChatChannel, ChatMessage, User } from '../types';

// Clean initial state: No fake accounts! All accounts are created from real Gmail logins.
export const SEED_USERS: User[] = [];

export const SEED_CHANNELS: ChatChannel[] = [
  {
    id: 'ch-general',
    type: 'group',
    name: '💬 Sảnh trò chuyện chung',
    departmentTag: 'Tất cả thành viên',
    description: 'Kênh giao lưu, kết nối và gọi điện thoại & video call trực tuyến.',
    participantIds: [],
    adminIds: [],
    unreadCount: 0,
    lastMessageAt: 'Bắt đầu',
  },
];

export const SEED_MESSAGES: ChatMessage[] = [];

export const SEED_CALL_HISTORY: CallHistoryRecord[] = [];

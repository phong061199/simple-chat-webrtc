import { User } from '../types';

const AVATAR_COLORS = [
  '#2563EB', // Blue
  '#059669', // Emerald
  '#7C3AED', // Purple
  '#D97706', // Amber
  '#DC2626', // Red
  '#0D9488', // Teal
  '#DB2777', // Pink
  '#4F46E5', // Indigo
  '#EA580C', // Orange
  '#0284C7', // Sky
];

export function getAvatarColorForEmail(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = (hash << 5) - hash + email.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

export function getNameFromGmail(email: string): string {
  const localPart = email.split('@')[0] || 'User';
  // If localPart has dots or underscores, e.g. phong.tran -> Phong Tran
  const formatted = localPart
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return formatted || localPart;
}

export function getInitials(nameOrEmail: string): string {
  const parts = nameOrEmail.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return nameOrEmail.slice(0, 2).toUpperCase();
}

/**
 * Sinh channel ID cố định cho 2 người dùng để cuộc trò chuyện 1-1 luôn đồng bộ tuyệt đối giữa 2 chiều.
 */
export function getDirectChannelId(userId1: string, userId2: string): string {
  const sorted = [userId1, userId2].sort();
  return `ch-dm-${sorted[0]}__${sorted[1]}`;
}

export function createUserFromGmail(email: string, displayName?: string, avatarUrl?: string): User {
  const cleanEmail = email.trim().toLowerCase();
  const name = displayName?.trim() || getNameFromGmail(cleanEmail);
  const initials = getInitials(name);
  const avatarColor = getAvatarColorForEmail(cleanEmail);
  const id = `user-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`;

  return {
    id,
    code: cleanEmail.split('@')[0].slice(0, 8).toUpperCase(),
    name,
    email: cleanEmail,
    phone: '',
    role: 'Thành viên',
    department: 'Chung',
    avatarColor,
    avatarUrl: avatarUrl || undefined,
    initials,
    status: 'online',
    bio: `Tài khoản: ${cleanEmail}`,
  };
}

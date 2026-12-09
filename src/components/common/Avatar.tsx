import React from 'react';
import { User } from '../../types';

interface AvatarProps {
  user?: User;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showStatus?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl',
  '2xl': 'w-20 h-20 text-2xl',
};

const STATUS_DOT: Record<User['status'], string> = {
  online: 'bg-emerald-500',
  busy: 'bg-rose-500',
  away: 'bg-amber-400',
  offline: 'bg-slate-400',
};

export const Avatar: React.FC<AvatarProps> = ({ user, size = 'md', showStatus = true }) => {
  const initials = user?.initials || 'SC';
  const bg = user?.avatarColor || '#2563EB';
  const status = user?.status || 'online';

  return (
    <div className="relative inline-flex shrink-0 select-none">
      <div
        className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-bold text-white shadow-sm ring-2 ring-white/80 overflow-hidden`}
        style={{ backgroundColor: bg }}
        title={user ? `${user.name} — ${user.role}` : 'Simple Chat'}
      >
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </div>
      {showStatus && user && (
        <span
          className={`absolute bottom-0 right-0 block rounded-full ring-2 ring-white ${STATUS_DOT[status]} ${
            size === 'xs' || size === 'sm' ? 'w-2 h-2' : size === '2xl' ? 'w-4 h-4' : 'w-2.5 h-2.5'
          }`}
          aria-label={`Trạng thái: ${status}`}
        />
      )}
    </div>
  );
};

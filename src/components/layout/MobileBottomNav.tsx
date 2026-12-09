import React from 'react';
import { MessageSquare, PhoneCall, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const MobileBottomNav: React.FC = () => {
  const { currentView, setCurrentView, users, channels } = useApp();

  const totalUnread = channels.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <nav className="md:hidden flex items-center justify-around bg-white border-t border-slate-200 px-2 py-1.5 shrink-0 z-30 select-none pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))]">
      {/* Tab Tin nhắn */}
      <button
        type="button"
        onClick={() => setCurrentView('chats')}
        className={`flex-1 flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-colors cursor-pointer relative ${
          currentView === 'chats' ? 'text-blue-600 font-bold' : 'text-slate-500 font-medium hover:text-slate-800'
        }`}
      >
        <div className="relative">
          <MessageSquare className={`w-5 h-5 ${currentView === 'chats' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          {totalUnread > 0 && (
            <span className="absolute -top-1 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center">
              {totalUnread}
            </span>
          )}
        </div>
        <span className="text-[10px] mt-0.5">Đoạn chat</span>
      </button>

      {/* Tab Cuộc gọi */}
      <button
        type="button"
        onClick={() => setCurrentView('calls')}
        className={`flex-1 flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-colors cursor-pointer ${
          currentView === 'calls' ? 'text-blue-600 font-bold' : 'text-slate-500 font-medium hover:text-slate-800'
        }`}
      >
        <PhoneCall className={`w-5 h-5 ${currentView === 'calls' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        <span className="text-[10px] mt-0.5">Cuộc gọi</span>
      </button>

      {/* Tab Danh bạ */}
      <button
        type="button"
        onClick={() => setCurrentView('contacts')}
        className={`flex-1 flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-colors cursor-pointer relative ${
          currentView === 'contacts' ? 'text-blue-600 font-bold' : 'text-slate-500 font-medium hover:text-slate-800'
        }`}
      >
        <div className="relative">
          <Users className={`w-5 h-5 ${currentView === 'contacts' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          {users.length > 1 && (
            <span className="absolute -top-1 -right-2 px-1 min-w-[14px] h-3.5 rounded-full bg-slate-200 text-slate-700 text-[9px] font-bold flex items-center justify-center">
              {users.length - 1}
            </span>
          )}
        </div>
        <span className="text-[10px] mt-0.5">Danh bạ</span>
      </button>
    </nav>
  );
};

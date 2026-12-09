import React, { useState } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  LogOut,
  Mail,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { User } from '../../types';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    users,
    currentView,
    setCurrentView,
    updateMyStatus,
    logout,
    dbConnected,
    setShowDeviceModal,
    isAdmin,
    setShowAdminModal,
  } = useApp();

  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <header className="h-14 sm:h-16 px-3 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 z-30 select-none pt-[env(safe-area-inset-top,0px)]">
      {/* Brand Logo & Name */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-blue-500 to-indigo-600 text-white flex items-center justify-center font-black text-sm sm:text-lg shadow-md shadow-blue-500/20 shrink-0">
          SC
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm sm:text-base font-black tracking-tight text-slate-900">Simple Chat</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-400">
            <span className={`w-1.5 h-1.5 rounded-full ${dbConnected ? 'bg-emerald-500' : 'bg-amber-400'}`} />
            <span>{dbConnected ? 'Trực tuyến' : 'Đang kết nối'}</span>
          </div>
        </div>
      </div>

      {/* Center Navigation Tabs (Desktop only - Mobile uses MobileBottomNav) */}
      <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setCurrentView('chats')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            currentView === 'chats'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Tin nhắn</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentView('calls')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            currentView === 'calls'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          <span>Cuộc gọi</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentView('contacts')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            currentView === 'contacts'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Danh bạ ({users.length > 1 ? users.length - 1 : 0})</span>
        </button>
      </nav>

      {/* Right Controls: Device & Permission Test + User Account */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Admin Dashboard Button (Only for Admins) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdminModal(true)}
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="Trang quản trị người dùng & hệ thống"
          >
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span className="hidden sm:inline">Quản trị</span>
          </button>
        )}

        {/* Current User & Quick Account Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowUserMenu((v) => !v)}
            className="flex items-center gap-1.5 sm:gap-2.5 p-1 sm:p-1.5 sm:pr-2.5 rounded-2xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
          >
            <Avatar user={currentUser} size="sm" />
            <div className="hidden md:block text-left">
              <div className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[130px]">
                {currentUser.name}
              </div>
              <div className="text-[10px] text-slate-500 truncate max-w-[130px]">{currentUser.email}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="p-2 border-b border-slate-100">
                <div className="font-bold text-xs text-slate-900">{currentUser.name}</div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span>{currentUser.email}</span>
                </div>
              </div>

              {/* Status Selector */}
              <div className="py-2 border-b border-slate-100">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 px-2">
                  Trạng thái hoạt động
                </span>
                <div className="grid grid-cols-2 gap-1 text-xs font-medium">
                  {(['online', 'busy', 'away', 'offline'] as User['status'][]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        updateMyStatus(st);
                        setShowUserMenu(false);
                      }}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left cursor-pointer ${
                        currentUser.status === st ? 'bg-blue-50 text-blue-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          st === 'online'
                            ? 'bg-emerald-500'
                            : st === 'busy'
                              ? 'bg-rose-500'
                              : st === 'away'
                                ? 'bg-amber-400'
                                : 'bg-slate-400'
                        }`}
                      />
                      <span className="capitalize">{st}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cấp quyền thiết bị shortcut in menu */}
              <div className="py-2 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    setShowDeviceModal(true);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-blue-600" />
                  <span>Cấp quyền Camera / Micro / Thông báo</span>
                </button>
              </div>

              {/* Admin Panel Link in Dropdown */}
              {isAdmin && (
                <div className="py-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setShowAdminModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors cursor-pointer border border-indigo-200"
                  >
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>Trang Quản trị Hệ thống</span>
                  </button>
                </div>
              )}

              {/* Logout Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-600 text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất tài khoản</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

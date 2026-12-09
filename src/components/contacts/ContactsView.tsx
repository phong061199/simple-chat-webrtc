import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  Phone,
  Search,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { matchesUser } from '../../utils/textSearch';
import { AddFriendModal } from '../chat/AddFriendModal';

export const ContactsView: React.FC = () => {
  const { users, currentUser, openDirectChatWithUser, startDirectCallWithUser } = useApp();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);

  const departments = useMemo(() => {
    const list = Array.from(new Set(users.map((u) => u.department)));
    return ['all', ...list];
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (u.id === currentUser.id) return false;
      if (deptFilter !== 'all' && u.department !== deptFilter) return false;
      return matchesUser(u, search);
    });
  }, [users, currentUser.id, deptFilter, search]);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="p-6 bg-white border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Danh bạ & Bạn bè</h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tự động kết nối bạn bè khi đăng nhập — Gọi thoại và gọi video trực tuyến 1 chạm
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc Gmail..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAddFriendOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Thêm bạn</span>
            </button>
          </div>
        </div>

        {/* Department Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto mt-4 pb-1">
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setDeptFilter(dept)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                deptFilter === dept
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {dept === 'all' ? `Tất cả (${Math.max(0, users.filter(u => u.id !== currentUser.id).length)})` : dept}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Users */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
          {filteredUsers.length === 0 ? (
            <div className="col-span-full text-center py-16 bg-white rounded-2xl border border-dashed border-slate-200 p-8">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-700">Chưa có người dùng nào khác tham gia</p>
              <p className="text-xs text-slate-500 mt-1">
                Gửi liên kết trang web cho đồng nghiệp để họ đăng nhập bằng Gmail và bắt đầu trò chuyện hoặc gọi video!
              </p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const statusLabel =
                u.status === 'online'
                  ? 'Đang hoạt động'
                  : u.status === 'busy'
                    ? 'Bận'
                    : u.status === 'away'
                      ? 'Vắng mặt'
                      : 'Ngoại tuyến';

              return (
                <div
                  key={u.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <Avatar user={u} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{u.name}</h3>
                        <span className="px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 text-[10px] font-semibold">
                          Bạn bè
                        </span>
                      </div>
                      <p className="text-xs text-blue-600 font-semibold truncate mt-0.5">{u.email}</p>
                      <p className="text-[11px] text-slate-500 truncate">{u.department}</p>
                      <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-500">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            u.status === 'online'
                              ? 'bg-emerald-500'
                              : u.status === 'busy'
                                ? 'bg-rose-500'
                                : u.status === 'away'
                                  ? 'bg-amber-400'
                                  : 'bg-slate-400'
                          }`}
                        />
                        <span>{statusLabel}</span>
                      </div>
                    </div>
                  </div>

                  {u.bio && (
                    <p className="text-xs text-slate-600 line-clamp-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      "{u.bio}"
                    </p>
                  )}

                  {/* Actions */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openDirectChatWithUser(u.id)}
                      className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      title="Nhắn tin"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Nhắn tin
                    </button>
                    <button
                      type="button"
                      onClick={() => startDirectCallWithUser(u.id, 'audio')}
                      className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 hover:border-emerald-200 border border-transparent text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      title="Gọi thoại"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Gọi thoại
                    </button>
                    <button
                      type="button"
                      onClick={() => startDirectCallWithUser(u.id, 'video')}
                      className="py-2 px-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                      title="Gọi Video HD"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Video HD
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <AddFriendModal isOpen={isAddFriendOpen} onClose={() => setIsAddFriendOpen(false)} />
    </div>
  );
};

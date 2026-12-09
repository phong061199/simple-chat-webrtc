import React, { useState } from 'react';
import { MessageSquare, Search, UserCheck, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import { matchesUser } from '../../utils/textSearch';

interface NewChatModalProps {
  open: boolean;
  onClose: () => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({ open, onClose }) => {
  const { users, currentUser, openDirectChatWithUser, createChatGroup } = useApp();
  const [mode, setMode] = useState<'dm' | 'group'>('dm');
  const [search, setSearch] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupDept, setGroupDept] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const filteredUsers = users.filter((u) => u.id !== currentUser.id && matchesUser(u, search));

  const handleStartDm = (userId: string) => {
    openDirectChatWithUser(userId);
    onClose();
  };

  const toggleSelectUser = (id: string) => {
    setSelectedUserIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedUserIds.length === 0) return;
    createChatGroup(groupName.trim(), selectedUserIds, groupDept.trim(), groupDesc.trim());
    onClose();
    setGroupName('');
    setGroupDept('');
    setGroupDesc('');
    setSelectedUserIds([]);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'dm' ? 'Bắt đầu cuộc trò chuyện mới' : 'Tạo nhóm trò chuyện mới'}
      subtitle="Kết nối đồng nghiệp, trao đổi công việc và gọi điện trực tiếp"
    >
      <div className="p-5 space-y-4">
        {/* Mode Switcher */}
        <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            onClick={() => setMode('dm')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'dm' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Nhắn tin 1-1
          </button>
          <button
            type="button"
            onClick={() => setMode('group')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'group' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Tạo nhóm chat
          </button>
        </div>

        {mode === 'group' && (
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tên nhóm chat <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="VD: Dự án App Mobile 2026..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Thẻ phòng ban</label>
                <input
                  type="text"
                  value={groupDept}
                  onChange={(e) => setGroupDept(e.target.value)}
                  placeholder="Kỹ thuật / Thiết kế..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả mục đích</label>
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Trao đổi định kỳ..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* User Search & Selection */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700">
              {mode === 'dm' ? 'Chọn đồng nghiệp để nhắn' : `Chọn thành viên (${selectedUserIds.length} đã chọn)`}
            </label>
          </div>
          <div className="relative mb-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên, email, chức danh..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
            {filteredUsers.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Không tìm thấy người dùng phù hợp.</p>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = selectedUserIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    onClick={() => (mode === 'dm' ? handleStartDm(u.id) : toggleSelectUser(u.id))}
                    className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50 border border-blue-200'
                        : 'hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar user={u} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{u.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {u.role} • {u.department}
                        </div>
                      </div>
                    </div>
                    {mode === 'group' && (
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center border text-xs ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <UserCheck className="w-3.5 h-3.5" />}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {mode === 'group' && (
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleCreateGroup}
              disabled={!groupName.trim() || selectedUserIds.length === 0}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold shadow-md cursor-pointer disabled:cursor-not-allowed"
            >
              Tạo nhóm ngay
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};

import React, { useState } from 'react';
import { LogOut, Phone, Shield, UserPlus, Users, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import { ChatChannel } from '../../types';

interface GroupInfoModalProps {
  open: boolean;
  onClose: () => void;
  channel: ChatChannel;
}

export const GroupInfoModal: React.FC<GroupInfoModalProps> = ({ open, onClose, channel }) => {
  const { users, currentUser, addMembersToGroup, leaveChatGroup, startCall, startDirectCallWithUser } = useApp();
  const [tab, setTab] = useState<'members' | 'add'>('members');
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);

  const groupMembers = channel.participantIds
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const availableToAdd = users.filter((u) => !channel.participantIds.includes(u.id));

  const toggleSelect = (id: string) => {
    setSelectedToAdd((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAdd = () => {
    if (selectedToAdd.length === 0) return;
    addMembersToGroup(channel.id, selectedToAdd);
    setSelectedToAdd([]);
    setTab('members');
  };

  const handleLeave = () => {
    if (window.confirm(`Bạn có chắc muốn rời khỏi nhóm "${channel.name}"?`)) {
      leaveChatGroup(channel.id);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={channel.name} subtitle={`${groupMembers.length} thành viên tham gia`}>
      <div className="p-5 space-y-4">
        {/* Quick Group Call Actions */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-slate-900 truncate">{channel.name}</h4>
            <p className="text-[11px] text-slate-500 truncate">{channel.description || 'Kênh nhóm Simple Chat'}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                startCall(channel.id, 'audio');
              }}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-emerald-600 hover:border-emerald-300 shadow-xs cursor-pointer"
              title="Gọi thoại nhóm"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                startCall(channel.id, 'video');
              }}
              className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-xs cursor-pointer"
              title="Gọi Video nhóm"
            >
              <Video className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
              tab === 'members' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Thành viên ({groupMembers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('add')}
            className={`flex-1 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              tab === 'add' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Thêm người ({availableToAdd.length})
          </button>
        </div>

        {tab === 'members' ? (
          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {groupMembers.map((u) => {
              const isAdmin = channel.adminIds?.includes(u.id);
              const isMe = u.id === currentUser.id;
              return (
                <div key={u.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar user={u} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {u.name} {isMe ? '(Bạn)' : ''}
                        </span>
                        {isAdmin && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                            <Shield className="w-2.5 h-2.5" />
                            Quản trị
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {u.role} • {u.department}
                      </div>
                    </div>
                  </div>
                  {!isMe && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          startDirectCallWithUser(u.id, 'audio');
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 cursor-pointer"
                        title={`Gọi thoại cho ${u.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          startDirectCallWithUser(u.id, 'video');
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 cursor-pointer"
                        title={`Gọi Video cho ${u.name}`}
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
              {availableToAdd.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Tất cả nhân sự đã ở trong nhóm này.</p>
              ) : (
                availableToAdd.map((u) => {
                  const isChecked = selectedToAdd.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      onClick={() => toggleSelect(u.id)}
                      className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                        isChecked ? 'bg-blue-50 border border-blue-200' : 'hover:bg-slate-50'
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
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                    </div>
                  );
                })
              )}
            </div>
            {availableToAdd.length > 0 && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={selectedToAdd.length === 0}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold shadow-xs cursor-pointer disabled:cursor-not-allowed"
                >
                  Thêm {selectedToAdd.length > 0 ? `(${selectedToAdd.length})` : ''} vào nhóm
                </button>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={handleLeave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Rời khỏi nhóm
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </Modal>
  );
};

import React, { useState } from 'react';
import { Check, Copy, Mail, MessageSquare, Phone, Share2, UserCheck, UserPlus, Video, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';

interface AddFriendModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddFriendModal: React.FC<AddFriendModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, users, addFriendByEmail, openDirectChatWithUser, startDirectCallWithUser, showToast } = useApp();
  const [friendEmail, setFriendEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!isOpen) return null;

  const inviteUrl = 'https://www.connectchat.dpdns.org';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    showToast('Đã sao chép liên kết mời bạn bè!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!friendEmail.trim()) return;

    const res = addFriendByEmail(friendEmail);
    if (res.ok) {
      setMessage({ text: res.message, type: 'success' });
      setFriendEmail('');
      setTimeout(() => {
        onClose();
      }, 1200);
    } else {
      setMessage({ text: res.message, type: 'error' });
    }
  };

  const otherUsers = users.filter((u) => u.id !== currentUser.id);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-bold">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">Kết bạn & Kết nối</h2>
              <p className="text-xs text-blue-100 mt-0.5">Kết nối để gọi điện thoại và gọi video HD miễn phí</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Form Kết Bạn bằng Gmail */}
          <form onSubmit={handleAddFriend} className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              Nhập Gmail của bạn bè để kết nối ngay:
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={friendEmail}
                  onChange={(e) => {
                    setFriendEmail(e.target.value);
                    setMessage(null);
                  }}
                  placeholder="VD: banbe@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                disabled={!friendEmail.trim()}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white disabled:text-slate-400 text-xs font-bold transition-colors shrink-0 shadow-xs cursor-pointer disabled:cursor-not-allowed"
              >
                Kết bạn ngay
              </button>
            </div>

            {message && (
              <p
                className={`text-xs p-3 rounded-xl border ${
                  message.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {message.text}
              </p>
            )}
          </form>

          {/* Chia sẻ liên kết mời */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
              <Share2 className="w-4 h-4 text-blue-600" />
              <span>Gửi link mời bạn bè (Tự động kết bạn khi đăng nhập)</span>
            </div>
            <p className="text-[11px] text-blue-800 leading-relaxed">
              Bạn chỉ cần gửi liên kết này cho người kia. Khi họ mở link và đăng nhập bằng Google hoặc Gmail, 
              <strong> hệ thống sẽ tự động kết nối 2 bạn thành bạn bè và cho phép gọi điện ngay lập tức!</strong>
            </p>
            <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-blue-200">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                className="flex-1 text-xs text-slate-700 bg-transparent outline-none font-mono"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã chép' : 'Sao chép link'}</span>
              </button>
            </div>
          </div>

          {/* Danh sách người dùng đã có trên hệ thống */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Thành viên đã tham gia ({otherUsers.length})
              </label>
              <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Tự động kết nối sẵn sàng gọi
              </span>
            </div>

            {otherUsers.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-4">
                <UserCheck className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-bold text-slate-600">Chưa có người dùng nào khác</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Hãy sao chép link mời phía trên gửi cho người bạn muốn gọi nhé!
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {otherUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-blue-50/50 hover:border-blue-200 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar user={u} size="md" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                          <span>{u.name}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700 text-[9px] font-semibold">
                            Bạn bè
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          openDirectChatWithUser(u.id);
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition-colors cursor-pointer"
                        title="Mở đoạn chat"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startDirectCallWithUser(u.id, 'audio');
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200 transition-colors cursor-pointer"
                        title="Gọi thoại"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startDirectCallWithUser(u.id, 'video');
                          onClose();
                        }}
                        className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                        title="Gọi Video HD"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

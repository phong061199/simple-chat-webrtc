import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Phone,
  PhoneCall,
  PhoneMissed,
  Search,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { CallMode } from '../../types';

function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 giây';
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export const CallHistoryView: React.FC = () => {
  const { callHistory, currentUser, users, startDirectCallWithUser, startCall, channels } = useApp();
  const [filter, setFilter] = useState<'all' | 'missed' | 'video' | 'audio'>('all');
  const [search, setSearch] = useState('');

  const filteredHistory = useMemo(() => {
    return callHistory.filter((c) => {
      if (filter === 'missed' && c.status !== 'missed') return false;
      if (filter === 'video' && c.mode !== 'video') return false;
      if (filter === 'audio' && c.mode !== 'audio') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.channelName.toLowerCase().includes(q) ||
          c.timestamp.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [callHistory, filter, search]);

  const handleCallBack = (channelId: string, callerId: string, participantIds: string[], mode: CallMode) => {
    const isDm = channelId.startsWith('ch-dm');
    if (isDm) {
      const otherId = callerId === currentUser.id ? participantIds.find((id) => id !== currentUser.id) : callerId;
      if (otherId) {
        startDirectCallWithUser(otherId, mode);
        return;
      }
    }
    startCall(channelId, mode);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* Top Banner Header */}
      <div className="p-6 bg-white border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <PhoneCall className="w-4 h-4" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Lịch sử cuộc gọi</h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Nhật ký toàn bộ cuộc gọi thoại & video trực tuyến của bạn
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              Cuộc gọi trực tuyến
            </span>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-5">
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                filter === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({callHistory.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('video')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                filter === 'video'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Video Call
            </button>
            <button
              type="button"
              onClick={() => setFilter('audio')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                filter === 'audio'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Cuộc gọi thoại
            </button>
            <button
              type="button"
              onClick={() => setFilter('missed')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                filter === 'missed'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Cuộc gọi nhỡ
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhật ký cuộc gọi..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5 max-w-4xl mx-auto w-full">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <PhoneMissed className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-700">Chưa có lịch sử cuộc gọi phù hợp</h3>
            <p className="text-xs text-slate-400 mt-1">Các cuộc gọi thoại & video đã thực hiện sẽ lưu lại ở đây.</p>
          </div>
        ) : (
          filteredHistory.map((item) => {
            const isOutgoing = item.callerId === currentUser.id;
            const otherUser = users.find(
              (u) => u.id !== currentUser.id && item.participantIds.includes(u.id)
            );
            const isMissed = item.status === 'missed' || item.status === 'declined';

            return (
              <div
                key={item.id}
                className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative">
                    <Avatar user={otherUser} size="lg" showStatus={false} />
                    <span
                      className={`absolute -bottom-1 -right-1 p-1 rounded-full text-white ${
                        isMissed
                          ? 'bg-rose-500'
                          : isOutgoing
                            ? 'bg-blue-500'
                            : 'bg-emerald-500'
                      }`}
                    >
                      {isMissed ? (
                        <PhoneMissed className="w-2.5 h-2.5" />
                      ) : isOutgoing ? (
                        <ArrowUpRight className="w-2.5 h-2.5" />
                      ) : (
                        <ArrowDownLeft className="w-2.5 h-2.5" />
                      )}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {otherUser?.name || item.channelName}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.mode === 'video'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {item.mode === 'video' ? <Video className="w-2.5 h-2.5" /> : <Phone className="w-2.5 h-2.5" />}
                        {item.mode === 'video' ? 'Video' : 'Thoại'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <span>{item.timestamp}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {item.status === 'completed'
                          ? formatDuration(item.durationSeconds)
                          : item.status === 'declined'
                            ? 'Bị từ chối'
                            : 'Cuộc gọi nhỡ'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Call Back Buttons */}
                <div className="flex items-center gap-1.5 shrink-0 pl-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleCallBack(item.channelId, item.callerId, item.participantIds, 'audio')
                    }
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 hover:border-emerald-200 border border-transparent transition-colors cursor-pointer"
                    title="Gọi thoại lại"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCallBack(item.channelId, item.callerId, item.participantIds, 'video')
                    }
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 hover:border-blue-200 border border-transparent transition-colors cursor-pointer"
                    title="Gọi Video lại"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

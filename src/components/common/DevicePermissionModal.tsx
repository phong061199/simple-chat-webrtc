import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  Mic,
  RefreshCw,
  ShieldCheck,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { Modal } from './Modal';
import { getNotificationPermission, requestNotificationPermission, sendPushNotification } from '../../utils/notifications';
import { createAudioLevelMonitor } from '../../utils/callAudio';

interface DevicePermissionModalProps {
  open: boolean;
  onClose: () => void;
}

export const DevicePermissionModal: React.FC<DevicePermissionModalProps> = ({ open, onClose }) => {
  const [notifState, setNotifState] = useState<NotificationPermission>('default');
  const [micState, setMicState] = useState<'granted' | 'prompt' | 'denied'>('prompt');
  const [camState, setCamState] = useState<'granted' | 'prompt' | 'denied'>('prompt');
  const [isTesting, setIsTesting] = useState(false);
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const stopMonitorRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) {
      setNotifState(getNotificationPermission());
      checkPermissions();
    } else {
      stopTest();
    }
  }, [open]);

  const checkPermissions = async () => {
    try {
      if (navigator.permissions?.query) {
        try {
          const micQuery = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          setMicState(micQuery.state as 'granted' | 'prompt' | 'denied');
          micQuery.onchange = () => setMicState(micQuery.state as 'granted' | 'prompt' | 'denied');
        } catch {
          // Ignore
        }
        try {
          const camQuery = await navigator.permissions.query({ name: 'camera' as PermissionName });
          setCamState(camQuery.state as 'granted' | 'prompt' | 'denied');
          camQuery.onchange = () => setCamState(camQuery.state as 'granted' | 'prompt' | 'denied');
        } catch {
          // Ignore
        }
      }
    } catch {
      // Ignore
    }
  };

  const handleRequestNotification = async () => {
    const res = await requestNotificationPermission();
    setNotifState(res);
    if (res === 'granted') {
      sendPushNotification('Simple Chat — Thông báo đã được bật!', {
        body: 'Bạn sẽ nhận được chuông và thông báo khi có người nhắn tin hoặc gọi video.',
      });
    }
  };

  const startMediaTest = async () => {
    setErrorMessage(null);
    setIsTesting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });

      setTestStream(stream);
      setCamState('granted');
      setMicState('granted');

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }

      stopMonitorRef.current?.();
      stopMonitorRef.current = createAudioLevelMonitor(stream, setMicLevel);
    } catch (err) {
      const e = err as Error;
      setErrorMessage(
        e.name === 'NotAllowedError'
          ? 'Trình duyệt chưa được phép truy cập Camera/Micro. Vui lòng bấm vào biểu tượng Ổ khóa trên thanh địa chỉ của trình duyệt để Cho phép (Allow).'
          : `Không thể kết nối thiết bị: ${e.message}`
      );
      setCamState('denied');
      setMicState('denied');
    }
  };

  const stopTest = () => {
    stopMonitorRef.current?.();
    stopMonitorRef.current = null;
    if (testStream) {
      testStream.getTracks().forEach((t) => t.stop());
      setTestStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsTesting(false);
    setMicLevel(0);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        stopTest();
        onClose();
      }}
      title="Cấp quyền & Kiểm tra thiết bị cuộc gọi"
      subtitle="Đảm bảo Camera, Micro và Thông báo hoạt động tốt nhất cho gọi Video HD"
      maxWidthClass="max-w-lg"
    >
      <div className="p-6 space-y-5 text-slate-800">
        {/* Permission Status Cards */}
        <div className="grid grid-cols-3 gap-2.5">
          {/* Notification */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center flex flex-col items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Thông báo</div>
              <div className="text-[10px] mt-0.5">
                {notifState === 'granted' ? (
                  <span className="text-emerald-600 font-bold inline-flex items-center gap-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Đã bật
                  </span>
                ) : notifState === 'denied' ? (
                  <span className="text-rose-600 font-bold">Bị chặn</span>
                ) : (
                  <span className="text-amber-600 font-bold">Chưa bật</span>
                )}
              </div>
            </div>
            {notifState !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestNotification}
                className="w-full py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-xs cursor-pointer"
              >
                Bật ngay
              </button>
            )}
          </div>

          {/* Microphone */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center flex flex-col items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Micro</div>
              <div className="text-[10px] mt-0.5">
                {micState === 'granted' ? (
                  <span className="text-emerald-600 font-bold inline-flex items-center gap-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Sẵn sàng
                  </span>
                ) : micState === 'denied' ? (
                  <span className="text-rose-600 font-bold">Bị chặn</span>
                ) : (
                  <span className="text-amber-600 font-bold">Cần cấp quyền</span>
                )}
              </div>
            </div>
            <span className="text-[10px] text-slate-400">Âm thanh đàm thoại</span>
          </div>

          {/* Camera */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center flex flex-col items-center justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Camera</div>
              <div className="text-[10px] mt-0.5">
                {camState === 'granted' ? (
                  <span className="text-emerald-600 font-bold inline-flex items-center gap-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Sẵn sàng
                  </span>
                ) : camState === 'denied' ? (
                  <span className="text-rose-600 font-bold">Bị chặn</span>
                ) : (
                  <span className="text-amber-600 font-bold">Cần cấp quyền</span>
                )}
              </div>
            </div>
            <span className="text-[10px] text-slate-400">Hình ảnh Video HD</span>
          </div>
        </div>

        {/* Live Preview Stage */}
        <div className="relative rounded-2xl bg-slate-950 aspect-video overflow-hidden border border-slate-800 flex flex-col items-center justify-center text-white">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover scale-x-[-1] ${isTesting && testStream ? 'block' : 'hidden'}`}
          />

          {(!isTesting || !testStream) && (
            <div className="flex flex-col items-center gap-3 p-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-blue-400">
                <Video className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold">Kiểm tra trực tiếp Camera & Micro</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Nhấn nút bên dưới để cấp quyền và soi hình ảnh của bạn trước khi bắt đầu cuộc gọi.
                </p>
              </div>
            </div>
          )}

          {/* Live Mic Level Visualizer */}
          {isTesting && (
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-slate-900/85 backdrop-blur-md px-3.5 py-2 rounded-xl text-xs border border-slate-700/80">
              <div className="flex items-center gap-2">
                <Mic className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-bold">Mức âm lượng mic:</span>
              </div>
              <div className="w-32 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-blue-500 rounded-full transition-all duration-75"
                  style={{ width: `${Math.min(100, micLevel * 2)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Bảo mật trực tiếp</span>
          </div>

          <div className="flex items-center gap-2">
            {isTesting ? (
              <button
                type="button"
                onClick={stopTest}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Dừng test
              </button>
            ) : (
              <button
                type="button"
                onClick={startMediaTest}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Cấp quyền & Thử Camera/Micro</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopTest();
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

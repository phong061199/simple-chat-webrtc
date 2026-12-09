import React, { useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ChatWorkspace } from './components/chat/ChatWorkspace';
import { CallHistoryView } from './components/chat/CallHistoryView';
import { ContactsView } from './components/contacts/ContactsView';
import { CallOverlayModal } from './components/chat/CallOverlayModal';
import { Toast } from './components/common/Toast';
import { LoginModal } from './components/auth/LoginModal';
import { DevicePermissionModal } from './components/common/DevicePermissionModal';
import { AdminDashboardModal } from './components/admin/AdminDashboardModal';
import { requestAllMediaAndNotificationPermissions } from './utils/notifications';

const AppContent: React.FC = () => {
  const {
    currentView,
    toastMessage,
    isLoggedIn,
    showDeviceModal,
    setShowDeviceModal,
    showAdminModal,
    setShowAdminModal,
  } = useApp();

  const permissionRequestedRef = useRef(false);

  useEffect(() => {
    // Lock window scroll so Chrome Android never pushes header off-screen
    window.scrollTo(0, 0);
    const handleScroll = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Tự động yêu cầu quyền Video call (Camera, Mic) và Thông báo khi vào web hoặc đăng nhập
  useEffect(() => {
    if (!isLoggedIn) return;
    if (permissionRequestedRef.current) return;

    const triggerPermissions = async () => {
      permissionRequestedRef.current = true;
      try {
        await requestAllMediaAndNotificationPermissions();
      } catch (err) {
        console.warn('Auto permission request error:', err);
      }
    };

    // Yêu cầu ngay lập tức
    triggerPermissions();

    // Đồng thời gắn 1 listener vào thao tác chạm/click đầu tiên phòng trường hợp trình duyệt chặn khi chưa có user gesture
    const handleFirstGesture = () => {
      triggerPermissions();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [isLoggedIn]);

  return (
    <div className="fixed inset-0 flex flex-col h-[100dvh] w-full overflow-hidden bg-slate-100 select-none">
      <Navbar />

      <div className="flex-1 overflow-hidden flex relative min-h-0">
        {currentView === 'chats' && <ChatWorkspace />}
        {currentView === 'calls' && <CallHistoryView />}
        {currentView === 'contacts' && <ContactsView />}
      </div>

      <MobileBottomNav />

      <CallOverlayModal />
      <DevicePermissionModal open={showDeviceModal} onClose={() => setShowDeviceModal(false)} />
      <AdminDashboardModal open={showAdminModal} onClose={() => setShowAdminModal(false)} />
      <Toast message={toastMessage} />
      {!isLoggedIn && <LoginModal />}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

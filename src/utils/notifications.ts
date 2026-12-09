// Web Notifications API helper for Simple Chat

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return 'denied';
  }
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  return Notification.permission;
}

export function sendPushNotification(
  title: string,
  options?: {
    body?: string;
    icon?: string;
    tag?: string;
    requireInteraction?: boolean;
    onClick?: () => void;
  }
): Notification | null {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }
  if (Notification.permission !== 'granted') {
    return null;
  }

  try {
    const notif = new Notification(title, {
      body: options?.body,
      icon: options?.icon || '/icon-192.svg',
      badge: '/icon-192.svg',
      tag: options?.tag,
      requireInteraction: options?.requireInteraction || false,
    });

    if (options?.onClick) {
      notif.onclick = () => {
        window.focus();
        options.onClick?.();
        notif.close();
      };
    }

    return notif;
  } catch {
    return null;
  }
}

/**
 * Tự động yêu cầu toàn bộ quyền gọi video (Camera, Micro) và Thông báo (Web Notifications)
 * ngay khi người dùng truy cập web.
 */
export async function requestAllMediaAndNotificationPermissions(): Promise<{
  camera: boolean;
  microphone: boolean;
  notifications: boolean;
}> {
  let notifGranted = false;
  let micGranted = false;
  let camGranted = false;

  // 1. Quyền thông báo (Notifications)
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        notifGranted = perm === 'granted';
      } else {
        notifGranted = Notification.permission === 'granted';
      }
    } catch (e) {
      console.warn('Lỗi xin quyền thông báo:', e);
    }
  }

  // 2. Quyền Camera & Microphone (cho tính năng video call)
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      // Tắt stream ngay sau khi trình duyệt cấp quyền để không giữ camera sáng đèn
      stream.getTracks().forEach((track) => track.stop());
      micGranted = true;
      camGranted = true;
    } catch {
      // Nếu thiết bị không có camera hoặc từ chối video, thử xin riêng quyền Micro
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStream.getTracks().forEach((track) => track.stop());
        micGranted = true;
      } catch (audioErr) {
        console.warn('Lỗi xin quyền Micro/Camera:', audioErr);
      }
    }
  }

  return { camera: camGranted, microphone: micGranted, notifications: notifGranted };
}

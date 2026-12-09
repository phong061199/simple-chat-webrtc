# Simple Chat — Ứng dụng Nhắn tin & Gọi điện Video HD

Ứng dụng web chuyên biệt dành riêng cho **Chat** và **Gọi điện (Voice & HD Video Call)** được xây dựng và trích xuất tối ưu từ kiến trúc của dự án 1Office.

---

## 🌟 Tính năng nổi bật

### 1. Gọi điện Thoại & Video HD (Voice & Video Call)
- **WebRTC Peer-to-Peer:** Kết nối trực tiếp giữa 2 thiết bị với độ trễ siêu thấp (<60ms), hỗ trợ STUN của Google & Cloudflare.
- **WebSocket Media Relay Fallback:** Tự động chuyển tiếp luồng video canvas & âm thanh PCM 16kHz qua WebSocket Server khi mạng 4G/NAT chặn UDP.
- **Cuộc gọi 1-1 & Cuộc gọi Nhóm:** Gọi trực tiếp từng đồng nghiệp hoặc gọi cả nhóm chat.
- **Âm báo cuộc gọi chân thực:** Tự tổng hợp âm thanh bằng Web Audio API (chuông gọi đến, tiếng đổ chuông dial-tone, chuông kết nối và kết thúc).
- **Điều khiển trong cuộc gọi:**
  - Bật / Tắt Micro (có thanh đo âm lượng trực quan).
  - Bật / Tắt Camera, chuyển đổi giữa cuộc gọi thoại và video mượt mà.
  - Chia sẻ màn hình (Screen Sharing) chất lượng cao.
  - Thu nhỏ cuộc gọi thành thanh nổi (Picture-in-Picture) để vừa gọi vừa duyệt tin nhắn.
  - Hộp thoại tin nhắn nhanh ngay trong khi đang gọi.
  - Chọn thiết bị Micro / Camera đầu vào.

### 2. Trò chuyện & Nhắn tin thời gian thực (Chat Workspace)
- **Kênh cá nhân (Direct Messages) & Kênh nhóm (Group Chats):** Tạo nhóm chat mới, thêm thành viên, rời nhóm.
- **Đồng bộ thời gian thực:** Kết hợp Server-Sent Events (SSE), API Signaling và BroadcastChannel (hoạt động mượt mà khi mở nhiều tab/cửa sổ để test).
- **Biểu tượng cảm xúc (Reactions):** Thả reaction (👍, ❤️, 🔥, 👏, 🎉) tương tác nhanh trên từng tin nhắn.
- **Ghim tin nhắn (Pin):** Ghim các thông tin quan trọng lên đầu kênh chat.
- **Nhật ký cuộc gọi trong luồng chat:** Hiển thị thẻ cuộc gọi hoàn tất/cuộc gọi nhỡ kèm nút bấm gọi lại tức thì.

### 3. Lịch sử cuộc gọi (Call History)
- Xem toàn bộ nhật ký cuộc gọi thoại & video.
- Phân loại: Tất cả, Cuộc gọi Video, Cuộc gọi thoại, Cuộc gọi nhỡ.
- Nút gọi lại nhanh bằng 1 click.

### 4. Danh bạ nhân sự (Contacts Directory)
- Tìm kiếm nhanh đồng nghiệp theo tên, phòng ban, chức vụ.
- Hiển thị trạng thái hoạt động: Online (Trực tuyến), Busy (Bận), Away (Vắng mặt), Offline (Ngoại tuyến).
- Gọi thoại hoặc gọi video trực tiếp ngay từ danh bạ.

### 5. Backend & Cơ sở dữ liệu SQLite
- Sử dụng Node.js built-in `node:sqlite` (không phụ thuộc package ngoài).
- Lưu trữ người dùng, kênh chat, tin nhắn và lịch sử cuộc gọi.
- Server chạy cổng `3002`, Vite Frontend chạy cổng `5174`.

---

## 🚀 Hướng dẫn khởi chạy

### Chạy chế độ Phát triển (Development)
Chạy cả Backend và Frontend cùng lúc:
```bash
npm run dev
```
Trình duyệt mở tại: `http://localhost:5174` (Backend chạy tại `http://localhost:3002`).

### Hoặc chạy từng phần riêng:
```bash
# Khởi chạy Backend SQLite & WebSocket/SSE Server:
npm run server

# Khởi chạy Vite Frontend:
npm run dev:vite
```

### Build Production & Chạy thử:
```bash
npm run build
npm start
```

---

## 👥 Tài khoản thử nghiệm có sẵn
Bạn có thể chuyển đổi tài khoản ở góc trên bên phải hoặc mở 2 tab/cửa sổ ẩn danh để thử nghiệm gọi 2 chiều:
1. **Nguyễn Văn Phong** (`phong@simplechat.vn`) — Tech Lead / Quản trị viên
2. **Trần Thu Hà** (`ha.tt@simplechat.vn`) — UI/UX Designer
3. **Lê Hoàng Nam** (`nam.lh@simplechat.vn`) — Senior Fullstack Engineer
4. **Phạm Khánh Linh** (`linh.pk@simplechat.vn`) — Trưởng nhóm Vận hành & CSKH
5. **Đỗ Tuấn Kiệt** (`kiet.dt@simplechat.vn`) — Mobile & Frontend Specialist
6. **Vũ Thu Trang** (`trang.vt@simplechat.vn`) — Product Marketing Manager

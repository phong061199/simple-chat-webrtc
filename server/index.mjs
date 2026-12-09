import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

const LOG_FILE = path.resolve(process.cwd(), 'data', 'server.log');

export function logServer(...args) {
  const line = `[${new Date().toISOString()}] ${args
    .map((a) => (typeof a === 'object' ? JSON.stringify(a, Object.getOwnPropertyNames(a)) : String(a)))
    .join(' ')}\n`;
  try {
    fs.appendFileSync(LOG_FILE, line);
  } catch {}
  console.log(...args);
}

process.on('uncaughtException', (err) => {
  logServer('[Uncaught Exception]', err?.stack || err);
});

process.on('unhandledRejection', (reason) => {
  logServer('[Unhandled Rejection]', reason?.stack || reason);
});

process.on('exit', (code) => {
  logServer('[Process Exit code]', code);
});
import {
  adminCreateUser,
  adminDeleteUser,
  adminGetAllUsers,
  adminUpdateUser,
  appendChatMessageInDb,
  createSessionToken,
  getDatabaseStats,
  getUserByToken,
  loadFullStateFromDb,
  loginWithPassword,
  registerUserInDb,
  revokeToken,
  saveFullStateToDb,
  upsertGoogleUserInDb,
  upsertUserInDb,
} from './db.mjs';

const PORT = Number(process.env.PORT || 5174);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

// Real-time SSE clients keyed by userId
const sseClientsByUser = new Map();

// In-memory sliding window rate limiter
const rateLimits = new Map();

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (cfIp) return String(cfIp).trim();
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return req.socket?.remoteAddress || '127.0.0.1';
}

function checkRateLimit(ip, bucket, maxAttempts, windowMs) {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const entry = rateLimits.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + windowMs;
    rateLimits.set(key, entry);
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count++;
  rateLimits.set(key, entry);
  return true;
}

// Clean up expired rate limit entries every 5 mins
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimits.entries()) {
    if (now > entry.resetAt) rateLimits.delete(key);
  }
}, 5 * 60 * 1000);

function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const clean = email.trim();
  if (clean.length < 5 || clean.length > 100) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

function addSseClient(userId, res) {
  if (!userId) return;
  if (!sseClientsByUser.has(userId)) {
    sseClientsByUser.set(userId, new Set());
  }
  sseClientsByUser.get(userId).add(res);
}

function removeSseClient(userId, res) {
  const set = sseClientsByUser.get(userId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) sseClientsByUser.delete(userId);
}

function broadcastCallSignalToUsers(targetIds, payload) {
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const uid of targetIds) {
    const clients = sseClientsByUser.get(uid);
    if (!clients) continue;
    for (const res of clients) {
      try {
        res.write(frame);
      } catch {
        // Socket error handled on close
      }
    }
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload, req) {
  const body = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id, Authorization',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-XSS-Protection': '1; mode=block',
  };
  const acceptEnc = String(req?.headers?.['accept-encoding'] || '');
  if (body.length > 1024 && acceptEnc.includes('gzip')) {
    const gz = zlib.gzipSync(body);
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(statusCode, headers);
    res.end(gz);
    return;
  }
  res.writeHead(statusCode, headers);
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 15 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function tryServeStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }
  const safePath = pathname === '/' ? '/index.html' : pathname;
  let filePath = path.join(DIST_DIR, safePath);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=*, microphone=*, display-capture=*',
  };
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

function getAuthUser(req) {
  const authHeader = req.headers['authorization'] || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return getUserByToken(token);
}

function parseSafeUrl(req) {
  try {
    const rawHost = String(req.headers.host || 'localhost').trim();
    const cleanHost = rawHost.replace(/[^a-zA-Z0-9.:_-]/g, '') || 'localhost';
    return new URL(req.url || '/', `http://${cleanHost}`);
  } catch {
    return new URL('http://localhost/');
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id, Authorization',
    });
    res.end();
    return;
  }

  const url = parseSafeUrl(req);
  const pathname = url.pathname;

  try {
    // 1. Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, app: 'Simple Chat', ...getDatabaseStats() });
      return;
    }

    // 2. Auth: Register new user
    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp, 'register', 10, 5 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau 5 phút.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.email || !body.password || !body.name) {
        sendJson(res, 400, { error: 'Vui lòng điền đầy đủ Họ tên, Email và Mật khẩu.' });
        return;
      }
      if (!isValidEmail(body.email)) {
        sendJson(res, 400, { error: 'Địa chỉ Email không đúng định dạng.' });
        return;
      }
      if (typeof body.name !== 'string' || body.name.trim().length === 0 || body.name.trim().length > 80) {
        sendJson(res, 400, { error: 'Họ tên phải từ 1 đến 80 ký tự.' });
        return;
      }
      if (typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 128) {
        sendJson(res, 400, { error: 'Mật khẩu phải từ 6 đến 128 ký tự.' });
        return;
      }
      try {
        const user = registerUserInDb(body);
        const token = createSessionToken(user.id);
        const onlineUids = Array.from(sseClientsByUser.keys());
        broadcastCallSignalToUsers(onlineUids, { type: 'user-joined', user });
        sendJson(res, 200, { ok: true, token, user });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 3. Auth: Login with Email & Password
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp, 'login', 25, 5 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 5 phút.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.email || !body.password) {
        sendJson(res, 400, { error: 'Vui lòng nhập Email và Mật khẩu.' });
        return;
      }
      if (
        typeof body.email !== 'string' ||
        body.email.length > 100 ||
        typeof body.password !== 'string' ||
        body.password.length > 128
      ) {
        sendJson(res, 400, { error: 'Thông tin đăng nhập không hợp lệ.' });
        return;
      }
      try {
        const user = loginWithPassword(body.email, body.password);
        const token = createSessionToken(user.id);
        sendJson(res, 200, { ok: true, token, user });
      } catch (err) {
        sendJson(res, 401, { error: err.message });
      }
      return;
    }

    // 4. Auth: Google Sign-in callback
    if (req.method === 'POST' && pathname === '/api/auth/google') {
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp, 'google_auth', 30, 5 * 60 * 1000)) {
        sendJson(res, 429, { error: 'Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau ít phút.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.email || !isValidEmail(body.email)) {
        sendJson(res, 400, { error: 'Thiếu hoặc sai thông tin tài khoản Google.' });
        return;
      }
      try {
        const user = upsertGoogleUserInDb(body);
        const token = createSessionToken(user.id);
        const onlineUids = Array.from(sseClientsByUser.keys());
        broadcastCallSignalToUsers(onlineUids, { type: 'user-joined', user });
        sendJson(res, 200, { ok: true, token, user });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 5. Auth: Logout
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      const authHeader = req.headers['authorization'] || '';
      if (authHeader.startsWith('Bearer ')) {
        revokeToken(authHeader.slice(7).trim());
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // 6. Auth: Get current session user
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = getAuthUser(req);
      if (!user) {
        sendJson(res, 401, { error: 'Chưa đăng nhập hoặc phiên đã hết hạn.' });
        return;
      }
      sendJson(res, 200, { ok: true, user });
      return;
    }

    // 7. Admin: Get all users
    if (req.method === 'GET' && pathname === '/api/admin/users') {
      const user = getAuthUser(req);
      if (!user || user.role !== 'admin') {
        sendJson(res, 403, { error: 'Bạn không có quyền quản trị.' });
        return;
      }
      sendJson(res, 200, { ok: true, users: adminGetAllUsers() });
      return;
    }

    // 8. Admin: Create user
    if (req.method === 'POST' && pathname === '/api/admin/users') {
      const user = getAuthUser(req);
      if (!user || user.role !== 'admin') {
        sendJson(res, 403, { error: 'Bạn không có quyền quản trị.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.email || !body.name || !body.password) {
        sendJson(res, 400, { error: 'Vui lòng nhập Họ tên, Email và Mật khẩu.' });
        return;
      }
      try {
        const newUser = adminCreateUser(body);
        const onlineUids = Array.from(sseClientsByUser.keys());
        broadcastCallSignalToUsers(onlineUids, { type: 'user-joined', user: newUser });
        sendJson(res, 200, { ok: true, user: newUser });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 9. Admin: Update user
    if (req.method === 'PUT' && pathname.startsWith('/api/admin/users/')) {
      const user = getAuthUser(req);
      if (!user || user.role !== 'admin') {
        sendJson(res, 403, { error: 'Bạn không có quyền quản trị.' });
        return;
      }
      const targetUserId = pathname.replace('/api/admin/users/', '').trim();
      const body = await readJsonBody(req);
      try {
        const updated = adminUpdateUser(targetUserId, body);
        const onlineUids = Array.from(sseClientsByUser.keys());
        broadcastCallSignalToUsers(onlineUids, { type: 'db-updated', ts: Date.now() });
        sendJson(res, 200, { ok: true, user: updated });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 10. Admin: Delete user
    if (req.method === 'DELETE' && pathname.startsWith('/api/admin/users/')) {
      const user = getAuthUser(req);
      if (!user || user.role !== 'admin') {
        sendJson(res, 403, { error: 'Bạn không có quyền quản trị.' });
        return;
      }
      const targetUserId = pathname.replace('/api/admin/users/', '').trim();
      if (targetUserId === user.id) {
        sendJson(res, 400, { error: 'Không thể tự xóa tài khoản quản trị của chính mình.' });
        return;
      }
      try {
        adminDeleteUser(targetUserId);
        const onlineUids = Array.from(sseClientsByUser.keys());
        broadcastCallSignalToUsers(onlineUids, { type: 'db-updated', ts: Date.now() });
        sendJson(res, 200, { ok: true });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // 11. SSE Event Stream for Calls & Messages
    if (req.method === 'GET' && pathname === '/api/calls/stream') {
      const userId = url.searchParams.get('userId') || '';
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(`: connected ${userId}\n\n`);
      addSseClient(userId, res);

      const keepAlive = setInterval(() => {
        try {
          res.write(': keepalive\n\n');
        } catch {
          clearInterval(keepAlive);
        }
      }, 20000);

      req.on('close', () => {
        clearInterval(keepAlive);
        removeSseClient(userId, res);
      });
      return;
    }

    // 12. Call Signal & Chat messaging (Requires Authentication & Integrity checks)
    if (req.method === 'POST' && pathname === '/api/calls/signal') {
      const authUser = getAuthUser(req);
      if (!authUser) {
        sendJson(res, 401, { error: 'Chưa xác thực để gửi tín hiệu hoặc tin nhắn.' });
        return;
      }
      const body = await readJsonBody(req);

      // Verify and sanitize chat messages
      if (body.type === 'chat-message' && body.message?.id) {
        // Enforce sender is the authenticated user to prevent impersonation
        body.message.senderId = authUser.id;
        if (typeof body.message.text === 'string' && body.message.text.length > 5000) {
          body.message.text = body.message.text.slice(0, 5000);
        }
        appendChatMessageInDb(body.message, body.channel);
      }

      // Enforce caller identity
      if (body.from) {
        body.from = authUser.id;
      }

      if (body.type === 'user-joined' && body.user?.id) {
        // Only allow updating current user's profile
        if (body.user.id === authUser.id) {
          upsertUserInDb(body.user);
          const onlineUids = Array.from(sseClientsByUser.keys());
          broadcastCallSignalToUsers(onlineUids, body);
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      const targetUserIds = Array.isArray(body.targetUserIds) ? body.targetUserIds : [];
      if (targetUserIds.length > 0) {
        broadcastCallSignalToUsers(targetUserIds, body);
      } else if (body.call?.participantIds) {
        const recipients = body.call.participantIds.filter((id) => id !== authUser.id);
        broadcastCallSignalToUsers(recipients, body);
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // 13. State Sync (Requires Authentication)
    if (req.method === 'GET' && pathname === '/api/state') {
      sendJson(res, 200, loadFullStateFromDb(), req);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/state') {
      const authUser = getAuthUser(req);
      if (!authUser) {
        sendJson(res, 401, { error: 'Chưa xác thực để đồng bộ trạng thái hệ thống.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body || !Array.isArray(body.users)) {
        sendJson(res, 400, { error: 'Dữ liệu không hợp lệ' });
        return;
      }
      saveFullStateToDb(body);
      const onlineUids = Array.from(sseClientsByUser.keys());
      if (onlineUids.length > 0) {
        broadcastCallSignalToUsers(onlineUids, {
          type: 'db-updated',
          ts: Date.now(),
        });
      }
      sendJson(res, 200, { ok: true, stats: getDatabaseStats() });
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'API not found' });
      return;
    }

    tryServeStatic(req, res, pathname);
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
});

// WebSocket Relay fallback
const relayRoomsByCall = new Map();
const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeWsFrame(opcode, payloadBuffer) {
  const len = payloadBuffer.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuffer]);
}

server.on('upgrade', (req, socket) => {
  socket.on('error', () => {
    // Avoid unhandled socket error crashes
  });

  try {
    const url = parseSafeUrl(req);
    if (url.pathname !== '/api/calls/relay') {
      socket.destroy();
      return;
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }

    const accept = crypto.createHash('sha1').update(key + WS_MAGIC_GUID).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    const callId = url.searchParams.get('callId') || 'global';
    const clientId = url.searchParams.get('clientId') || Math.random().toString(36).slice(2);

    if (!relayRoomsByCall.has(callId)) {
      relayRoomsByCall.set(callId, new Map());
    }
    const room = relayRoomsByCall.get(callId);
    room.set(clientId, socket);

    socket.on('data', (buf) => {
      try {
        if (buf.length < 2) return;
        const opcode = buf[0] & 0x0f;
        if (opcode === 8) {
          socket.end();
          return;
        }
        const isMasked = Boolean(buf[1] & 0x80);
        let payloadLen = buf[1] & 0x7f;
        let offset = 2;
        if (payloadLen === 126) {
          payloadLen = buf.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          payloadLen = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        let payload;
        if (isMasked) {
          const maskKey = buf.slice(offset, offset + 4);
          offset += 4;
          const maskedData = buf.slice(offset, offset + payloadLen);
          payload = Buffer.alloc(payloadLen);
          for (let i = 0; i < payloadLen; i++) {
            payload[i] = maskedData[i] ^ maskKey[i % 4];
          }
        } else {
          payload = buf.slice(offset, offset + payloadLen);
        }

        const frame = encodeWsFrame(1, payload);
        for (const [peerId, peerSock] of room.entries()) {
          if (peerId !== clientId && !peerSock.destroyed) {
            try {
              peerSock.write(frame);
            } catch {}
          }
        }
      } catch (wsDataErr) {
        console.error('[WS Data Error]', wsDataErr);
      }
    });

    socket.on('close', () => {
      room.delete(clientId);
      if (room.size === 0) relayRoomsByCall.delete(callId);
    });
  } catch (upgradeErr) {
    console.error('[WS Upgrade Error]', upgradeErr);
    try { socket.destroy(); } catch {}
  }
});

server.on('error', (err) => {
  logServer('[HTTP Server Error]', err?.stack || err);
});

server.listen(PORT, () => {
  logServer(`[Simple Chat Server] Running at port ${PORT}`);
});

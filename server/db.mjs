import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'simplechat.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Password hashing with PBKDF2 (SHA-512 + Salt)
export function hashPassword(password) {
  if (!password) return null;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  try {
    const keyBuf = Buffer.from(key, 'hex');
    const hashBuf = crypto.pbkdf2Sync(password, salt, 10000, keyBuf.length, 'sha512');
    if (keyBuf.length !== hashBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, hashBuf);
  } catch {
    return false;
  }
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL,
      status TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_blocked INTEGER NOT NULL DEFAULT 0,
      password_hash TEXT,
      created_at TEXT NOT NULL,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_channels (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      department_tag TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS call_history (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_seconds INTEGER DEFAULT 0,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      val TEXT NOT NULL
    );
  `);

  // Migrate older tables to have the new columns if missing
  const cols = db.prepare("PRAGMA table_info('users')").all().map((c) => c.name);
  if (!cols.includes('role')) {
    try { db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"); } catch {}
  }
  if (!cols.includes('is_blocked')) {
    try { db.exec("ALTER TABLE users ADD COLUMN is_blocked INTEGER NOT NULL DEFAULT 0"); } catch {}
  }
  if (!cols.includes('password_hash')) {
    try { db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT"); } catch {}
  }
  if (!cols.includes('created_at')) {
    try { db.exec("ALTER TABLE users ADD COLUMN created_at TEXT NOT NULL DEFAULT ''"); } catch {}
  }

  // Ensure truongqphong@gmail.com or admin is Admin
  try {
    db.exec(`
      UPDATE users SET role = 'admin' WHERE email LIKE '%truongqphong%' OR email LIKE '%admin%';
    `);
  } catch {}
}

initSchema();

export function getDatabaseStats() {
  const countRow = (tbl) => {
    try {
      const row = db.prepare(`SELECT COUNT(*) as c FROM ${tbl}`).get();
      return row ? Number(row.c) : 0;
    } catch {
      return 0;
    }
  };
  return {
    dbPath: DB_PATH,
    usersCount: countRow('users'),
    channelsCount: countRow('chat_channels'),
    messagesCount: countRow('chat_messages'),
    callHistoryCount: countRow('call_history'),
  };
}

// Session Token Management
export function createSessionToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000; // 30 days
  db.prepare('INSERT INTO auth_tokens (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(token, userId, now, expiresAt);
  return token;
}

export function getUserByToken(token) {
  if (!token) return null;
  const row = db.prepare('SELECT user_id, expires_at FROM auth_tokens WHERE token = ?').get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM auth_tokens WHERE token = ?').run(token);
    return null;
  }
  const userRow = db.prepare('SELECT id, code, name, email, department, status, role, is_blocked, data_json FROM users WHERE id = ?').get(row.user_id);
  if (!userRow || userRow.is_blocked) return null;
  const u = JSON.parse(userRow.data_json);
  u.role = userRow.role || 'user';
  u.isBlocked = Boolean(userRow.is_blocked);
  delete u.password;
  delete u.password_hash;
  return u;
}

export function revokeToken(token) {
  if (!token) return;
  try {
    db.prepare('DELETE FROM auth_tokens WHERE token = ?').run(token);
  } catch {}
}

export function revokeAllTokensForUser(userId) {
  if (!userId) return;
  try {
    db.prepare('DELETE FROM auth_tokens WHERE user_id = ?').run(userId);
  } catch {}
}

// Clean safe user object without sensitive fields
function toSafeUser(row) {
  if (!row) return null;
  const u = typeof row.data_json === 'string' ? JSON.parse(row.data_json) : { ...row };
  u.id = row.id;
  u.code = row.code || u.code || '';
  u.name = row.name || u.name;
  u.email = row.email || u.email;
  u.department = row.department || u.department || 'Chung';
  u.status = row.status || u.status || 'online';
  u.role = row.role || u.role || 'user';
  u.isBlocked = Boolean(row.is_blocked);
  u.createdAt = row.created_at || u.createdAt || '';
  delete u.password;
  delete u.password_hash;
  return u;
}

export function findUserByEmail(email) {
  const clean = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(clean);
  return row || null;
}

export function registerUserInDb({ email, password, name, department, avatarUrl }) {
  const clean = email.trim().toLowerCase();
  const existing = findUserByEmail(clean);
  if (existing) {
    throw new Error('Email này đã được sử dụng.');
  }

  const userCount = Number(db.prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0);
  const role = userCount === 0 || clean.includes('admin') || clean.includes('truongqphong') ? 'admin' : 'user';
  const id = `user-${clean.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const code = clean.split('@')[0].slice(0, 8).toUpperCase();
  const nowStr = new Date().toISOString();
  const pHash = password ? hashPassword(password) : null;

  const dataObj = {
    id,
    code,
    name: name.trim(),
    email: clean,
    phone: '',
    role: role === 'admin' ? 'Quản trị viên' : 'Thành viên',
    department: department?.trim() || 'Chung',
    avatarColor: '#2563EB',
    avatarUrl: avatarUrl || undefined,
    initials: name.slice(0, 2).toUpperCase(),
    status: 'online',
    bio: `Tài khoản: ${clean}`,
    createdAt: nowStr,
  };

  db.prepare(`
    INSERT INTO users (id, code, name, email, department, status, role, is_blocked, password_hash, created_at, data_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    id,
    code,
    name.trim(),
    clean,
    dataObj.department,
    'online',
    role,
    pHash,
    nowStr,
    JSON.stringify(dataObj)
  );

  return toSafeUser({ ...dataObj, role, is_blocked: 0, created_at: nowStr });
}

export function loginWithPassword(email, password) {
  const clean = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(clean);
  if (!row) {
    throw new Error('Tài khoản hoặc mật khẩu không chính xác.');
  }
  if (row.is_blocked) {
    throw new Error('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.');
  }
  if (!row.password_hash) {
    throw new Error('Tài khoản này được đăng ký bằng Google. Vui lòng chọn "Tiếp tục với Google".');
  }
  if (!verifyPassword(password, row.password_hash)) {
    throw new Error('Tài khoản hoặc mật khẩu không chính xác.');
  }
  return toSafeUser(row);
}

export function upsertGoogleUserInDb({ email, name, picture }) {
  const clean = email.trim().toLowerCase();
  const row = findUserByEmail(clean);
  const nowStr = new Date().toISOString();

  if (row) {
    if (row.is_blocked) {
      throw new Error('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên.');
    }
    const currentObj = JSON.parse(row.data_json);
    currentObj.name = name || currentObj.name;
    currentObj.avatarUrl = picture || currentObj.avatarUrl;
    db.prepare('UPDATE users SET name = ?, data_json = ? WHERE id = ?').run(
      currentObj.name,
      JSON.stringify(currentObj),
      row.id
    );
    return toSafeUser({ ...row, name: currentObj.name, data_json: JSON.stringify(currentObj) });
  }

  // Register new Google user
  const userCount = Number(db.prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0);
  const role = userCount === 0 || clean.includes('admin') || clean.includes('truongqphong') ? 'admin' : 'user';
  const id = `user-${clean.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const code = clean.split('@')[0].slice(0, 8).toUpperCase();

  const dataObj = {
    id,
    code,
    name: name?.trim() || clean.split('@')[0],
    email: clean,
    phone: '',
    role: role === 'admin' ? 'Quản trị viên' : 'Thành viên',
    department: 'Chung',
    avatarColor: '#2563EB',
    avatarUrl: picture || undefined,
    initials: (name || clean).slice(0, 2).toUpperCase(),
    status: 'online',
    bio: `Tài khoản Google: ${clean}`,
    createdAt: nowStr,
  };

  db.prepare(`
    INSERT INTO users (id, code, name, email, department, status, role, is_blocked, password_hash, created_at, data_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)
  `).run(
    id,
    code,
    dataObj.name,
    clean,
    dataObj.department,
    'online',
    role,
    nowStr,
    JSON.stringify(dataObj)
  );

  return toSafeUser({ ...dataObj, role, is_blocked: 0, created_at: nowStr });
}

export function loadFullStateFromDb() {
  const users = db.prepare('SELECT id, code, name, email, department, status, role, is_blocked, created_at, data_json FROM users WHERE is_blocked = 0').all().map(toSafeUser);
  const channels = db.prepare('SELECT data_json FROM chat_channels').all().map((r) => JSON.parse(r.data_json));
  const messages = db.prepare('SELECT data_json FROM chat_messages ORDER BY rowid ASC').all().map((r) => JSON.parse(r.data_json));
  const callHistory = db.prepare('SELECT data_json FROM call_history ORDER BY rowid DESC').all().map((r) => JSON.parse(r.data_json));

  const initialized = users.length > 0;
  return {
    initialized,
    state: initialized ? { users, channels, messages, callHistory } : null,
  };
}

export function saveFullStateToDb(st) {
  if (!st) return;

  const runTx = db.exec.bind(db);
  runTx('BEGIN TRANSACTION;');
  try {
    if (Array.isArray(st.channels) && st.channels.length > 0) {
      db.exec('DELETE FROM chat_channels;');
      const stmt = db.prepare('INSERT INTO chat_channels (id, type, name, department_tag, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const ch of st.channels) {
        stmt.run(ch.id, ch.type, ch.name, ch.departmentTag || null, JSON.stringify(ch));
      }
    }

    if (Array.isArray(st.messages) && st.messages.length > 0) {
      db.exec('DELETE FROM chat_messages;');
      const stmt = db.prepare('INSERT INTO chat_messages (id, channel_id, sender_id, created_at, data_json) VALUES (?, ?, ?, ?, ?)');
      for (const m of st.messages) {
        stmt.run(m.id, m.channelId, m.senderId, m.createdAt, JSON.stringify(m));
      }
    }

    if (Array.isArray(st.callHistory) && st.callHistory.length > 0) {
      db.exec('DELETE FROM call_history;');
      const stmt = db.prepare('INSERT INTO call_history (id, channel_id, mode, status, duration_seconds, data_json) VALUES (?, ?, ?, ?, ?, ?)');
      for (const c of st.callHistory) {
        stmt.run(c.id, c.channelId, c.mode, c.status, c.durationSeconds || 0, JSON.stringify(c));
      }
    }

    runTx('COMMIT;');
  } catch (err) {
    runTx('ROLLBACK;');
    throw err;
  }
}

export function upsertUserInDb(u) {
  if (!u || !u.id) return;
  try {
    const existing = db.prepare('SELECT id, password_hash, role, is_blocked, created_at FROM users WHERE id = ?').get(u.id);
    const role = existing?.role || u.role || 'user';
    const isBlocked = existing ? existing.is_blocked : 0;
    const pHash = existing?.password_hash || null;
    const createdAt = existing?.created_at || new Date().toISOString();

    const stmt = db.prepare(`
      INSERT OR REPLACE INTO users (id, code, name, email, department, status, role, is_blocked, password_hash, created_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      u.id,
      u.code || '',
      u.name,
      u.email,
      u.department || 'Chung',
      u.status || 'online',
      role,
      isBlocked,
      pHash,
      createdAt,
      JSON.stringify(u)
    );
  } catch {}
}

export function appendChatMessageInDb(msg, newChannel) {
  if (!msg || !msg.id) return;
  try {
    if (newChannel && newChannel.id) {
      const exists = db.prepare('SELECT 1 FROM chat_channels WHERE id = ?').get(newChannel.id);
      if (!exists) {
        db.prepare('INSERT INTO chat_channels (id, type, name, department_tag, data_json) VALUES (?, ?, ?, ?, ?)').run(
          newChannel.id,
          newChannel.type,
          newChannel.name,
          newChannel.departmentTag || null,
          JSON.stringify(newChannel)
        );
      }
    }
    const stmt = db.prepare('INSERT OR REPLACE INTO chat_messages (id, channel_id, sender_id, created_at, data_json) VALUES (?, ?, ?, ?, ?)');
    stmt.run(msg.id, msg.channelId, msg.senderId, msg.createdAt, JSON.stringify(msg));
  } catch {}
}

// Admin APIs
export function adminGetAllUsers() {
  const rows = db.prepare('SELECT id, code, name, email, department, status, role, is_blocked, created_at, data_json FROM users ORDER BY rowid DESC').all();
  return rows.map(toSafeUser);
}

export function adminCreateUser({ email, password, name, department, role }) {
  const clean = email.trim().toLowerCase();
  const existing = findUserByEmail(clean);
  if (existing) {
    throw new Error('Email này đã tồn tại trong hệ thống.');
  }

  const id = `user-${clean.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const code = clean.split('@')[0].slice(0, 8).toUpperCase();
  const nowStr = new Date().toISOString();
  const pHash = password ? hashPassword(password) : null;
  const userRole = role === 'admin' ? 'admin' : 'user';

  const dataObj = {
    id,
    code,
    name: name.trim(),
    email: clean,
    phone: '',
    role: userRole === 'admin' ? 'Quản trị viên' : 'Thành viên',
    department: department?.trim() || 'Chung',
    avatarColor: '#2563EB',
    initials: name.slice(0, 2).toUpperCase(),
    status: 'offline',
    bio: `Tài khoản: ${clean}`,
    createdAt: nowStr,
  };

  db.prepare(`
    INSERT INTO users (id, code, name, email, department, status, role, is_blocked, password_hash, created_at, data_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    id,
    code,
    name.trim(),
    clean,
    dataObj.department,
    'offline',
    userRole,
    pHash,
    nowStr,
    JSON.stringify(dataObj)
  );

  return toSafeUser({ ...dataObj, role: userRole, is_blocked: 0, created_at: nowStr });
}

export function adminUpdateUser(userId, { name, role, isBlocked, department, newPassword }) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('Không tìm thấy người dùng.');

  const currentObj = JSON.parse(row.data_json);
  if (name) currentObj.name = name.trim();
  if (department) currentObj.department = department.trim();

  let nextRole = row.role;
  if (role) {
    nextRole = role === 'admin' ? 'admin' : 'user';
    currentObj.role = nextRole === 'admin' ? 'Quản trị viên' : 'Thành viên';
  }

  let nextBlocked = row.is_blocked;
  if (typeof isBlocked === 'boolean') {
    nextBlocked = isBlocked ? 1 : 0;
    if (isBlocked) {
      revokeAllTokensForUser(userId);
    }
  }

  let nextPassHash = row.password_hash;
  if (newPassword && newPassword.trim().length >= 6) {
    nextPassHash = hashPassword(newPassword.trim());
    revokeAllTokensForUser(userId);
  }

  db.prepare(`
    UPDATE users SET name = ?, department = ?, role = ?, is_blocked = ?, password_hash = ?, data_json = ?
    WHERE id = ?
  `).run(
    currentObj.name,
    currentObj.department,
    nextRole,
    nextBlocked,
    nextPassHash,
    JSON.stringify(currentObj),
    userId
  );

  return toSafeUser({ ...row, ...currentObj, role: nextRole, is_blocked: nextBlocked });
}

export function adminDeleteUser(userId) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('Không tìm thấy người dùng.');

  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  revokeAllTokensForUser(userId);
  // Clean channels
  try {
    db.prepare("DELETE FROM chat_messages WHERE sender_id = ?").run(userId);
  } catch {}
  return true;
}

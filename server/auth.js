'use strict';

const crypto = require('node:crypto');

const COOKIE_NAME = 'sy_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/**
 * Hashes a password with SHA-1 per explicit application requirement.
 * Note: SHA-1 is legacy cryptography; for high-security production deployments
 * consider migrating to scrypt, bcrypt, or Argon2id with per-user salts.
 */
function hashPasswordSha1(password) {
  return crypto.createHash('sha1').update(String(password), 'utf8').digest('hex');
}

function verifyPasswordSha1(password, expectedHash) {
  const actual = Buffer.from(hashPasswordSha1(password), 'hex');
  const expected = Buffer.from(String(expectedHash || ''), 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function createSessionCookie(token, isSecure = false) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie(isSecure = false) {
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function createSession(db, userId) {
  const token = generateSessionToken();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

function getAuthenticatedUser(db, req) {
  const token = extractToken(req);
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.address, u.role, u.created_at, s.expires_at, s.token
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    role: row.role,
    created_at: row.created_at,
    token: row.token
  };
}

function revokeSession(db, req) {
  const token = extractToken(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
}

module.exports = {
  COOKIE_NAME,
  hashPasswordSha1,
  verifyPasswordSha1,
  extractToken,
  createSession,
  createSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  revokeSession
};

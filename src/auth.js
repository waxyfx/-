const jwt = require('jsonwebtoken');

const COOKIE = 'np_session';
const TTL_DAYS = 7;

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) {
    throw new Error('JWT_SECRET не задан или слишком короткий. Задайте длинную случайную строку в переменных окружения.');
  }
  return s;
}

function issueSession(res, admin) {
  const token = jwt.sign(
    { sub: admin.id, login: admin.login, name: admin.name, role: admin.role },
    secret(),
    { expiresIn: `${TTL_DAYS}d` }
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TTL_DAYS * 24 * 60 * 60 * 1000
  });
}

function clearSession(res) {
  res.clearCookie(COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  });
}

function readSession(req) {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return null;
  try {
    return jwt.verify(token, secret());
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: 'Требуется вход в CRM' });
  req.admin = session;
  next();
}

module.exports = { issueSession, clearSession, readSession, requireAdmin, COOKIE };

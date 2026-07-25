/* Мелкие помощники: валидация ввода и простой лимит запросов. */

const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);

const normPhone = (v) => {
  const digits = clean(v, 40).replace(/[^\d+]/g, '');
  return digits.startsWith('+') ? '+' + digits.slice(1).replace(/\+/g, '') : digits;
};

const isPhone = (v) => normPhone(v).replace(/\D/g, '').length >= 10;

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

const isTime = (v) => /^\d{2}:\d{2}$/.test(String(v || ''));

const toInt = (v, def = 0) => {
  const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : def;
};

/* Разрешённые статусы — чтобы в базу не попало произвольное значение */
const ORDER_STATUSES = ['new', 'progress', 'ready', 'done', 'cancelled'];
const RES_STATUSES = ['pending', 'confirmed', 'cancelled', 'done'];
const REVIEW_STATUSES = ['pending', 'approved', 'hidden'];

/* Лимит обращений к публичным формам: N запросов за окно на IP.
   Хранится в памяти процесса — этого достаточно для одного инстанса. */
function rateLimit({ windowMs = 60 * 60 * 1000, max = 20 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ error: 'Слишком много запросов. Попробуйте позже.' });
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    next();
  };
}

module.exports = {
  clean, normPhone, isPhone, isDate, isTime, toInt,
  ORDER_STATUSES, RES_STATUSES, REVIEW_STATUSES, rateLimit
};
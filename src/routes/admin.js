/* CRM API. Всё, кроме /login, требует активной сессии администратора. */

const express = require('express');
const bcrypt = require('bcryptjs');
const { query, one, many } = require('../db');
const { issueSession, clearSession, readSession, requireAdmin } = require('../auth');
const {
  clean, normPhone, toInt, rateLimit,
  ORDER_STATUSES, RES_STATUSES, REVIEW_STATUSES
} = require('../utils');

const router = express.Router();

/* ================= Вход ================= */

const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

router.post('/login', loginLimit, async (req, res, next) => {
  try {
    const login = clean(req.body.login, 60);
    const password = String(req.body.password || '');
    if (!login || !password) return res.status(400).json({ error: 'Введите логин и пароль' });

    const admin = await one('SELECT * FROM admins WHERE login = $1', [login]);
    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      return res.status(401).json({ error: 'Неверный логин или пароль' });
    }
    issueSession(res, admin);
    res.json({ ok: true, admin: { login: admin.login, name: admin.name, role: admin.role } });
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: 'Не авторизован' });
  res.json({ admin: { login: session.login, name: session.name, role: session.role } });
});

router.use(requireAdmin); // ↓ дальше только для вошедших

router.post('/password', async (req, res, next) => {
  try {
    const current = String(req.body.current || '');
    const next_ = String(req.body.password || '');
    if (next_.length < 6) return res.status(400).json({ error: 'Новый пароль — минимум 6 символов' });

    const admin = await one('SELECT * FROM admins WHERE id = $1', [req.admin.sub]);
    if (!admin || !(await bcrypt.compare(current, admin.password_hash))) {
      return res.status(401).json({ error: 'Текущий пароль неверен' });
    }
    await query('UPDATE admins SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(next_, 10), admin.id]);
    res.json({ ok: true, message: 'Пароль обновлён' });
  } catch (e) { next(e); }
});

/* ================= Dashboard ================= */

router.get('/stats', async (req, res, next) => {
  try {
    const [kpi, popular, recent, week] = await Promise.all([
      one(`SELECT
             (SELECT count(*)::int FROM orders WHERE created_at::date = current_date) AS orders_today,
             (SELECT count(*)::int FROM orders) AS orders_total,
             (SELECT count(*)::int FROM reservations WHERE res_date = current_date AND status <> 'cancelled') AS res_today,
             (SELECT count(*)::int FROM reservations WHERE status = 'pending') AS res_pending,
             (SELECT COALESCE(sum(total),0)::int FROM orders WHERE created_at::date = current_date AND status <> 'cancelled') AS revenue_today,
             (SELECT COALESCE(sum(total),0)::int FROM orders WHERE created_at >= current_date - interval '30 days' AND status <> 'cancelled') AS revenue_month,
             (SELECT count(*)::int FROM clients) AS clients_total,
             (SELECT count(*)::int FROM reviews WHERE status = 'pending') AS reviews_pending`),
      many(`SELECT oi.name, mi.category, sum(oi.qty)::int AS qty, sum(oi.qty * oi.price)::int AS revenue
              FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
              LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
             WHERE o.status <> 'cancelled' AND o.created_at >= current_date - interval '30 days'
             GROUP BY oi.name, mi.category
             ORDER BY qty DESC LIMIT 8`),
      many(`SELECT c.name, c.phone, c.last_visit,
                   (SELECT count(*)::int FROM orders o WHERE o.client_id = c.id) AS orders
              FROM clients c ORDER BY c.last_visit DESC LIMIT 8`),
      many(`SELECT d::date AS day,
                   COALESCE((SELECT count(*)::int FROM orders o WHERE o.created_at::date = d::date), 0) AS orders,
                   COALESCE((SELECT sum(o.total)::int FROM orders o WHERE o.created_at::date = d::date AND o.status <> 'cancelled'), 0) AS revenue
              FROM generate_series(current_date - interval '6 days', current_date, interval '1 day') d
             ORDER BY day`)
    ]);

    const avg = kpi.orders_today ? Math.round(kpi.revenue_today / kpi.orders_today) : 0;
    res.json({ kpi: { ...kpi, avg_today: avg }, popular, recentClients: recent, week });
  } catch (e) { next(e); }
});

/* ================= Меню ================= */

router.get('/menu', async (req, res, next) => {
  try {
    res.json(await many('SELECT * FROM menu_items ORDER BY sort_order, id'));
  } catch (e) { next(e); }
});

router.post('/menu', async (req, res, next) => {
  try {
    const name = clean(req.body.name, 120);
    if (!name) return res.status(400).json({ error: 'Укажите название блюда' });
    const row = await one(
      `INSERT INTO menu_items (name, category, description, price, img, tag, in_stock, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7, COALESCE((SELECT max(sort_order)+1 FROM menu_items), 0))
       RETURNING *`,
      [
        name,
        clean(req.body.category, 60) || 'Пицца',
        clean(req.body.description, 400),
        Math.max(toInt(req.body.price, 0), 0),
        clean(req.body.img, 600),
        clean(req.body.tag, 40),
        req.body.in_stock !== false
      ]
    );
    res.status(201).json(row);
  } catch (e) { next(e); }
});

router.put('/menu/:id', async (req, res, next) => {
  try {
    const id = toInt(req.params.id, 0);
    const current = await one('SELECT * FROM menu_items WHERE id = $1', [id]);
    if (!current) return res.status(404).json({ error: 'Блюдо не найдено' });

    const row = await one(
      `UPDATE menu_items SET name=$1, category=$2, description=$3, price=$4, img=$5, tag=$6, in_stock=$7
        WHERE id=$8 RETURNING *`,
      [
        clean(req.body.name, 120) || current.name,
        clean(req.body.category, 60) || current.category,
        req.body.description === undefined ? current.description : clean(req.body.description, 400),
        req.body.price === undefined ? current.price : Math.max(toInt(req.body.price, current.price), 0),
        req.body.img === undefined ? current.img : clean(req.body.img, 600),
        req.body.tag === undefined ? current.tag : clean(req.body.tag, 40),
        req.body.in_stock === undefined ? current.in_stock : !!req.body.in_stock,
        id
      ]
    );
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/menu/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM menu_items WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Бронирования ================= */

router.get('/reservations', async (req, res, next) => {
  try {
    const q = clean(req.query.q, 80);
    const status = RES_STATUSES.includes(req.query.status) ? req.query.status : null;
    res.json(await many(
      `SELECT r.*, b.name AS branch_name
         FROM reservations r LEFT JOIN branches b ON b.id = r.branch_id
        WHERE ($1 = '' OR r.guest_name ILIKE '%' || $1 || '%' OR r.phone ILIKE '%' || $1 || '%')
          AND ($2::text IS NULL OR r.status = $2)
        ORDER BY r.res_date DESC, r.res_time DESC, r.id DESC
        LIMIT 300`,
      [q, status]
    ));
  } catch (e) { next(e); }
});

router.patch('/reservations/:id', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!RES_STATUSES.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });
    const row = await one('UPDATE reservations SET status = $1 WHERE id = $2 RETURNING *', [status, toInt(req.params.id, 0)]);
    if (!row) return res.status(404).json({ error: 'Бронь не найдена' });
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/reservations/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM reservations WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Заказы ================= */

router.get('/orders', async (req, res, next) => {
  try {
    const q = clean(req.query.q, 80);
    const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : null;
    res.json(await many(
      `SELECT o.*, b.name AS branch_name,
              COALESCE((SELECT string_agg(oi.name || ' ×' || oi.qty, ', ' ORDER BY oi.id)
                          FROM order_items oi WHERE oi.order_id = o.id), '—') AS items
         FROM orders o LEFT JOIN branches b ON b.id = o.branch_id
        WHERE ($1 = '' OR o.client_name ILIKE '%' || $1 || '%' OR o.phone ILIKE '%' || $1 || '%')
          AND ($2::text IS NULL OR o.status = $2)
        ORDER BY o.created_at DESC LIMIT 300`,
      [q, status]
    ));
  } catch (e) { next(e); }
});

router.patch('/orders/:id', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });
    const row = await one('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [status, toInt(req.params.id, 0)]);
    if (!row) return res.status(404).json({ error: 'Заказ не найден' });
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/orders/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM orders WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Клиенты ================= */

router.get('/clients', async (req, res, next) => {
  try {
    const q = clean(req.query.q, 80);
    res.json(await many(
      `SELECT c.*,
              (SELECT count(*)::int FROM orders o WHERE o.client_id = c.id) AS orders,
              (SELECT COALESCE(sum(o.total),0)::int FROM orders o WHERE o.client_id = c.id AND o.status <> 'cancelled') AS spent,
              (SELECT count(*)::int FROM reservations r WHERE r.client_id = c.id) AS reservations
         FROM clients c
        WHERE ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR c.phone ILIKE '%' || $1 || '%')
        ORDER BY c.last_visit DESC LIMIT 300`,
      [q]
    ));
  } catch (e) { next(e); }
});

router.put('/clients/:id', async (req, res, next) => {
  try {
    const id = toInt(req.params.id, 0);
    const current = await one('SELECT * FROM clients WHERE id = $1', [id]);
    if (!current) return res.status(404).json({ error: 'Клиент не найден' });
    const row = await one(
      'UPDATE clients SET name=$1, phone=$2, email=$3, note=$4 WHERE id=$5 RETURNING *',
      [
        clean(req.body.name, 120) || current.name,
        normPhone(req.body.phone) || current.phone,
        req.body.email === undefined ? current.email : clean(req.body.email, 160),
        req.body.note === undefined ? current.note : clean(req.body.note, 500),
        id
      ]
    );
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/clients/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM clients WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Отзывы ================= */

router.get('/reviews', async (req, res, next) => {
  try {
    res.json(await many('SELECT * FROM reviews ORDER BY created_at DESC LIMIT 300'));
  } catch (e) { next(e); }
});

router.patch('/reviews/:id', async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!REVIEW_STATUSES.includes(status)) return res.status(400).json({ error: 'Недопустимый статус' });
    const row = await one('UPDATE reviews SET status = $1 WHERE id = $2 RETURNING *', [status, toInt(req.params.id, 0)]);
    if (!row) return res.status(404).json({ error: 'Отзыв не найден' });
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/reviews/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM reviews WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Филиалы ================= */

router.get('/branches', async (req, res, next) => {
  try {
    res.json(await many('SELECT * FROM branches ORDER BY sort_order, id'));
  } catch (e) { next(e); }
});

router.post('/branches', async (req, res, next) => {
  try {
    const name = clean(req.body.name, 120);
    if (!name) return res.status(400).json({ error: 'Укажите название филиала' });
    const row = await one(
      `INSERT INTO branches (name, address, hours, phone, img, map_x, map_y, tables_count, visible, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, COALESCE((SELECT max(sort_order)+1 FROM branches), 0))
       RETURNING *`,
      [
        name,
        clean(req.body.address, 300),
        clean(req.body.hours, 60) || '10:00 – 23:00',
        clean(req.body.phone, 40),
        clean(req.body.img, 600),
        Math.min(Math.max(toInt(req.body.map_x, 50), 2), 96),
        Math.min(Math.max(toInt(req.body.map_y, 50), 2), 96),
        Math.max(toInt(req.body.tables_count, 20), 1),
        req.body.visible !== false
      ]
    );
    res.status(201).json(row);
  } catch (e) { next(e); }
});

router.put('/branches/:id', async (req, res, next) => {
  try {
    const id = toInt(req.params.id, 0);
    const current = await one('SELECT * FROM branches WHERE id = $1', [id]);
    if (!current) return res.status(404).json({ error: 'Филиал не найден' });
    const row = await one(
      `UPDATE branches SET name=$1, address=$2, hours=$3, phone=$4, img=$5, map_x=$6, map_y=$7, tables_count=$8, visible=$9
        WHERE id=$10 RETURNING *`,
      [
        clean(req.body.name, 120) || current.name,
        req.body.address === undefined ? current.address : clean(req.body.address, 300),
        clean(req.body.hours, 60) || current.hours,
        req.body.phone === undefined ? current.phone : clean(req.body.phone, 40),
        req.body.img === undefined ? current.img : clean(req.body.img, 600),
        req.body.map_x === undefined ? current.map_x : Math.min(Math.max(toInt(req.body.map_x, 50), 2), 96),
        req.body.map_y === undefined ? current.map_y : Math.min(Math.max(toInt(req.body.map_y, 50), 2), 96),
        req.body.tables_count === undefined ? current.tables_count : Math.max(toInt(req.body.tables_count, 20), 1),
        req.body.visible === undefined ? current.visible : !!req.body.visible,
        id
      ]
    );
    res.json(row);
  } catch (e) { next(e); }
});

router.delete('/branches/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM branches WHERE id = $1', [toInt(req.params.id, 0)]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ================= Настройки ================= */

const ALLOWED_SETTINGS = [
  'cafe_name', 'phone', 'whatsapp', 'email', 'address', 'instagram', 'hours',
  'delivery_minutes', 'delivery_price', 'min_order', 'reservation_times', 'categories'
];

router.get('/settings', async (req, res, next) => {
  try {
    const rows = await many('SELECT key, value FROM settings');
    res.json(rows.reduce((acc, r) => ((acc[r.key] = r.value), acc), {}));
  } catch (e) { next(e); }
});

router.put('/settings', async (req, res, next) => {
  try {
    const entries = Object.entries(req.body || {}).filter(([k]) => ALLOWED_SETTINGS.includes(k));
    for (const [key, value] of entries) {
      await query(
        `INSERT INTO settings (key, value) VALUES ($1,$2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, clean(value, 500)]
      );
    }
    res.json({ ok: true, saved: entries.length });
  } catch (e) { next(e); }
});

module.exports = router;

/* Публичный API сайта: меню, филиалы, отзывы, бронь, заказы. */

const express = require('express');
const { query, one, many, upsertClient, pool } = require('../db');
const { clean, normPhone, isPhone, isDate, isTime, toInt, rateLimit } = require('../utils');

const router = express.Router();

/* Формы гостей: не более 15 отправок в час с одного IP */
const formLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 15 });

async function getSettings() {
  const rows = await many('SELECT key, value FROM settings');
  return rows.reduce((acc, r) => ((acc[r.key] = r.value), acc), {});
}

/* ---------- Данные для сайта одним запросом ---------- */
router.get('/site', async (req, res, next) => {
  try {
    const settings = await getSettings();
    const [menu, branches, reviews] = await Promise.all([
      many(`SELECT id, name, category, description, price, img, tag
              FROM menu_items WHERE in_stock = true
             ORDER BY sort_order, id`),
      many(`SELECT id, name, address, hours, phone, img, map_x, map_y, tables_count
              FROM branches WHERE visible = true
             ORDER BY sort_order, id`),
      many(`SELECT id, author, role, stars, text, img
              FROM reviews WHERE status = 'approved'
             ORDER BY created_at DESC LIMIT 12`)
    ]);

    const categories = clean(settings.categories, 500)
      .split(',').map((c) => c.trim()).filter(Boolean);

    res.json({
      settings,
      categories: categories.length ? categories : [...new Set(menu.map((m) => m.category))],
      reservationTimes: clean(settings.reservation_times, 300).split(',').map((t) => t.trim()).filter(Boolean),
      menu,
      branches,
      reviews
    });
  } catch (e) { next(e); }
});

/* ---------- Занятые слоты брони ---------- */
router.get('/availability', async (req, res, next) => {
  try {
    const branchId = toInt(req.query.branch_id, 0);
    const date = clean(req.query.date, 10);
    if (!branchId || !isDate(date)) return res.status(400).json({ error: 'Нужны branch_id и date' });

    const branch = await one('SELECT tables_count FROM branches WHERE id = $1', [branchId]);
    if (!branch) return res.status(404).json({ error: 'Филиал не найден' });

    const rows = await many(
      `SELECT res_time, count(*)::int AS taken
         FROM reservations
        WHERE branch_id = $1 AND res_date = $2 AND status <> 'cancelled'
        GROUP BY res_time`,
      [branchId, date]
    );

    const capacity = branch.tables_count || 24;
    res.json({
      capacity,
      taken: rows.filter((r) => r.taken >= capacity).map((r) => r.res_time),
      load: rows.reduce((acc, r) => ((acc[r.res_time] = r.taken), acc), {})
    });
  } catch (e) { next(e); }
});

/* ---------- Бронирование столика ---------- */
router.post('/reservations', formLimit, async (req, res, next) => {
  try {
    const name = clean(req.body.name, 120);
    const phone = normPhone(req.body.phone);
    const branchId = toInt(req.body.branch_id, 0);
    const date = clean(req.body.date, 10);
    const time = clean(req.body.time, 5);
    const guests = Math.min(Math.max(toInt(req.body.guests, 2), 1), 50);
    const comment = clean(req.body.comment, 600);

    if (!name) return res.status(400).json({ error: 'Укажите имя' });
    if (!isPhone(phone)) return res.status(400).json({ error: 'Укажите корректный телефон' });
    if (!isDate(date)) return res.status(400).json({ error: 'Выберите дату' });
    if (!isTime(time)) return res.status(400).json({ error: 'Выберите время' });

    const today = new Date().toISOString().slice(0, 10);
    if (date < today) return res.status(400).json({ error: 'Дата уже прошла' });

    const branch = await one('SELECT id, name, tables_count FROM branches WHERE id = $1 AND visible = true', [branchId]);
    if (!branch) return res.status(400).json({ error: 'Выберите филиал' });

    const busy = await one(
      `SELECT count(*)::int AS n FROM reservations
        WHERE branch_id = $1 AND res_date = $2 AND res_time = $3 AND status <> 'cancelled'`,
      [branch.id, date, time]
    );
    if (busy.n >= (branch.tables_count || 24)) {
      return res.status(409).json({
        error: 'На выбранное время свободных столиков нет. Пожалуйста, выберите другое время.'
      });
    }

    const duplicate = await one(
      `SELECT id FROM reservations
        WHERE phone = $1 AND res_date = $2 AND res_time = $3 AND status <> 'cancelled'`,
      [phone, date, time]
    );
    if (duplicate) return res.status(409).json({ error: 'Бронь на это время с вашего номера уже есть' });

    const client = await upsertClient({ name, phone });
    const row = await one(
      `INSERT INTO reservations (client_id, guest_name, phone, branch_id, res_date, res_time, guests, comment, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')
       RETURNING id`,
      [client && client.id, name, phone, branch.id, date, time, guests, comment]
    );

    res.status(201).json({
      ok: true,
      id: row.id,
      message: 'Спасибо! Заявка принята — мы подтвердим бронь в течение 15 минут.'
    });
  } catch (e) { next(e); }
});

/* ---------- Оформление заказа ---------- */
router.post('/orders', formLimit, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const name = clean(req.body.name, 120);
    const phone = normPhone(req.body.phone);
    const delivery = req.body.delivery === 'pickup' ? 'pickup' : 'delivery';
    const address = clean(req.body.address, 300);
    const comment = clean(req.body.comment, 600);
    const branchId = toInt(req.body.branch_id, 0);
    const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];

    if (!name) return res.status(400).json({ error: 'Укажите имя' });
    if (!isPhone(phone)) return res.status(400).json({ error: 'Укажите корректный телефон' });
    if (!items.length) return res.status(400).json({ error: 'Корзина пуста' });
    if (delivery === 'delivery' && address.length < 5) {
      return res.status(400).json({ error: 'Укажите адрес доставки' });
    }

    /* Цены берём из базы, а не из браузера */
    const ids = [...new Set(items.map((i) => toInt(i.id, 0)).filter(Boolean))];
    if (!ids.length) return res.status(400).json({ error: 'Некорректный состав заказа' });

    const dishes = await many(
      'SELECT id, name, price FROM menu_items WHERE id = ANY($1::int[]) AND in_stock = true',
      [ids]
    );
    const byId = new Map(dishes.map((d) => [d.id, d]));

    const lines = [];
    for (const item of items) {
      const dish = byId.get(toInt(item.id, 0));
      if (!dish) continue;
      const qty = Math.min(Math.max(toInt(item.qty, 1), 1), 30);
      lines.push({ ...dish, qty });
    }
    if (!lines.length) return res.status(400).json({ error: 'Блюда недоступны для заказа' });

    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

    await client.query('BEGIN');
    const cl = await client.query(
      `INSERT INTO clients (name, phone, last_visit) VALUES ($1,$2, now())
       ON CONFLICT (phone) DO UPDATE SET name = COALESCE(NULLIF(EXCLUDED.name,''), clients.name), last_visit = now()
       RETURNING id`,
      [name, phone]
    );
    const order = await client.query(
      `INSERT INTO orders (client_id, client_name, phone, branch_id, delivery, address, comment, total, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'new') RETURNING id, created_at`,
      [cl.rows[0].id, name, phone, branchId || null, delivery, address, comment, total]
    );
    for (const l of lines) {
      await client.query(
        'INSERT INTO order_items (order_id, menu_item_id, name, price, qty) VALUES ($1,$2,$3,$4,$5)',
        [order.rows[0].id, l.id, l.name, l.price, l.qty]
      );
    }
    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      id: order.rows[0].id,
      number: '#' + (1000 + order.rows[0].id),
      total,
      message: 'Заказ принят! Менеджер позвонит для подтверждения.'
    });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally {
    client.release();
  }
});

/* ---------- Отзыв от гостя (попадает в CRM на модерацию) ---------- */
router.post('/reviews', formLimit, async (req, res, next) => {
  try {
    const author = clean(req.body.author, 80);
    const text = clean(req.body.text, 1000);
    const stars = Math.min(Math.max(toInt(req.body.stars, 5), 1), 5);
    const role = clean(req.body.role, 80) || 'Гость';

    if (!author) return res.status(400).json({ error: 'Укажите имя' });
    if (text.length < 10) return res.status(400).json({ error: 'Напишите отзыв подробнее (минимум 10 символов)' });

    await query(
      `INSERT INTO reviews (author, role, stars, text, img, status)
       VALUES ($1,$2,$3,$4,$5,'pending')`,
      [author, role, stars, text, '']
    );
    res.status(201).json({ ok: true, message: 'Спасибо за отзыв! Он появится на сайте после модерации.' });
  } catch (e) { next(e); }
});

module.exports = router;

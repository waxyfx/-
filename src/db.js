const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const { MENU, BRANCHES, REVIEWS, SETTINGS } = require('./seed-data');

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error(
    '\n[Наша Пицца] Не задана переменная DATABASE_URL.\n' +
    'На Railway: добавьте в проект плагин Postgres и переменную\n' +
    '  DATABASE_URL = ${{ Postgres.DATABASE_URL }}\n' +
    'Локально: скопируйте .env.example в .env и укажите строку подключения.\n'
  );
  process.exit(1);
}

/* Внутри сети Railway и на localhost SSL не нужен, при подключении
   через внешний прокси-хост — нужен. */
function sslConfig(url) {
  if (/sslmode=disable/i.test(url)) return false;
  let host = '';
  try { host = new URL(url).hostname; } catch { return { rejectUnauthorized: false }; }
  if (host.endsWith('.railway.internal') || host === 'localhost' || host === '127.0.0.1') return false;
  return { rejectUnauthorized: false };
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: sslConfig(DATABASE_URL),
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000
});

pool.on('error', (err) => console.error('[pg] ошибка простаивающего клиента:', err.message));

const query = (text, params) => pool.query(text, params);

async function one(text, params) {
  const { rows } = await pool.query(text, params);
  return rows[0] || null;
}

async function many(text, params) {
  const { rows } = await pool.query(text, params);
  return rows;
}

/* ---------- Инициализация ---------- */

async function init() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  await seedIfEmpty();
  await ensureAdmin();
}

async function seedIfEmpty() {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM menu_items');
  if (rows[0].n === 0) {
    for (let i = 0; i < MENU.length; i++) {
      const m = MENU[i];
      await pool.query(
        `INSERT INTO menu_items (name, category, description, price, img, tag, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [m.name, m.category, m.description, m.price, m.img, m.tag || '', i]
      );
    }
    console.log(`[db] меню заполнено: ${MENU.length} позиций`);
  }

  const br = await pool.query('SELECT count(*)::int AS n FROM branches');
  if (br.rows[0].n === 0) {
    for (let i = 0; i < BRANCHES.length; i++) {
      const b = BRANCHES[i];
      await pool.query(
        `INSERT INTO branches (name, address, hours, img, map_x, map_y, tables_count, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [b.name, b.address, b.hours, b.img, b.map_x, b.map_y, b.tables_count, i]
      );
    }
    console.log(`[db] филиалы заполнены: ${BRANCHES.length}`);
  }

  const rv = await pool.query('SELECT count(*)::int AS n FROM reviews');
  if (rv.rows[0].n === 0) {
    for (const r of REVIEWS) {
      await pool.query(
        `INSERT INTO reviews (author, role, stars, text, img, status)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [r.author, r.role, r.stars, r.text, r.img, r.status]
      );
    }
    console.log(`[db] отзывы заполнены: ${REVIEWS.length}`);
  }

  for (const [key, value] of Object.entries(SETTINGS)) {
    await pool.query(
      'INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING',
      [key, value]
    );
  }
}

/* Первый администратор из переменных окружения. Пароль существующего
   аккаунта не перезаписывается — менять его можно только через CRM. */
async function ensureAdmin() {
  const login = (process.env.ADMIN_LOGIN || 'admin').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = process.env.ADMIN_NAME || 'Администратор';

  const existing = await one('SELECT id FROM admins WHERE login = $1', [login]);
  if (existing) return;

  const { rows } = await pool.query('SELECT count(*)::int AS n FROM admins');
  if (rows[0].n > 0) return; // администраторы уже созданы, новый не нужен

  if (!password) {
    console.warn(
      '[db] ADMIN_PASSWORD не задан — создан аккаунт с паролем "admin". ' +
      'Обязательно смените его в CRM → Настройки.'
    );
  }
  const hash = await bcrypt.hash(password || 'admin', 10);
  await pool.query(
    'INSERT INTO admins (login, password_hash, name) VALUES ($1,$2,$3)',
    [login, hash, name]
  );
  console.log(`[db] создан администратор: ${login}`);
}

/* ---------- Клиенты (upsert по телефону) ---------- */

async function upsertClient({ name, phone, email }) {
  if (!phone) return null;
  const row = await one(
    `INSERT INTO clients (name, phone, email, last_visit)
       VALUES ($1,$2,$3, now())
     ON CONFLICT (phone) DO UPDATE
       SET name = COALESCE(NULLIF(EXCLUDED.name, ''), clients.name),
           email = COALESCE(NULLIF(EXCLUDED.email, ''), clients.email),
           last_visit = now()
     RETURNING *`,
    [name || 'Гость', phone, email || '']
  );
  return row;
}

module.exports = { pool, query, one, many, init, upsertClient };

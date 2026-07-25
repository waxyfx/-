-- ============ Схема базы «Наша Пицца» ============
-- Выполняется при каждом старте сервера (всё через IF NOT EXISTS, данные не теряются).

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  login         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name          TEXT DEFAULT 'Администратор',
  role          TEXT NOT NULL DEFAULT 'admin',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS branches (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  address      TEXT NOT NULL DEFAULT '',
  hours        TEXT NOT NULL DEFAULT '10:00 – 23:00',
  phone        TEXT DEFAULT '',
  img          TEXT DEFAULT '',
  map_x        NUMERIC NOT NULL DEFAULT 50,
  map_y        NUMERIC NOT NULL DEFAULT 50,
  tables_count INTEGER NOT NULL DEFAULT 24,
  visible      BOOLEAN NOT NULL DEFAULT true,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'Пицца',
  description TEXT NOT NULL DEFAULT '',
  price       INTEGER NOT NULL DEFAULT 0,
  img         TEXT DEFAULT '',
  tag         TEXT DEFAULT '',
  in_stock    BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clients (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL DEFAULT 'Гость',
  phone      TEXT UNIQUE NOT NULL,
  email      TEXT DEFAULT '',
  note       TEXT DEFAULT '',
  last_visit TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reservations (
  id         SERIAL PRIMARY KEY,
  client_id  INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  phone      TEXT NOT NULL DEFAULT '',
  branch_id  INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  res_date   DATE NOT NULL,
  res_time   TEXT NOT NULL,
  guests     INTEGER NOT NULL DEFAULT 2,
  comment    TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reservations_slot_idx ON reservations (branch_id, res_date, res_time);

CREATE TABLE IF NOT EXISTS orders (
  id          SERIAL PRIMARY KEY,
  client_id   INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL DEFAULT 'Гость',
  phone       TEXT NOT NULL DEFAULT '',
  branch_id   INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  delivery    TEXT NOT NULL DEFAULT 'delivery',
  address     TEXT NOT NULL DEFAULT '',
  comment     TEXT NOT NULL DEFAULT '',
  total       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'new',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  price        INTEGER NOT NULL DEFAULT 0,
  qty          INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

CREATE TABLE IF NOT EXISTS reviews (
  id         SERIAL PRIMARY KEY,
  author     TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'Гость',
  stars      INTEGER NOT NULL DEFAULT 5,
  text       TEXT NOT NULL,
  img        TEXT DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

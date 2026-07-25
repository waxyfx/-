require('dotenv').config();

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const db = require('./db');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

app.set('trust proxy', 1); // за прокси Railway — чтобы req.ip был реальным
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ ok: true, db: 'up', time: new Date().toISOString() });
  } catch (e) {
    res.status(503).json({ ok: false, db: 'down', error: e.message });
  }
});

app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

app.use(express.static(PUBLIC_DIR, { maxAge: '1h', extensions: ['html'] }));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((req, res) => res.status(404).json({ error: 'Не найдено' }));

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('[api]', err.stack || err.message);
  const isJwt = /JWT_SECRET/.test(err.message || '');
  res.status(500).json({
    error: isJwt ? 'Сервер не настроен: отсутствует JWT_SECRET' : 'Внутренняя ошибка сервера'
  });
});

(async () => {
  try {
    await db.init();
    console.log('[db] схема готова');
  } catch (e) {
    console.error('[db] не удалось подготовить базу:', e.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`[server] «Наша Пицца» слушает порт ${PORT}`);
    console.log(`[server] сайт: /   •   CRM: /#admin`);
  });

  const shutdown = (signal) => {
    console.log(`[server] получен ${signal}, останавливаюсь…`);
    server.close(() => db.pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})();

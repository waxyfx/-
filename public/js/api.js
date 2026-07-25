/* Общий слой запросов к API + мелкие помощники форматирования. */

const API = {
  async req(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin'
    });
    let data = null;
    try { data = await res.json(); } catch { /* тело может быть пустым */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Ошибка запроса (' + res.status + ')');
      err.status = res.status;
      throw err;
    }
    return data;
  },
  get(url) { return API.req('GET', url); },
  post(url, body) { return API.req('POST', url, body || {}); },
  put(url, body) { return API.req('PUT', url, body || {}); },
  patch(url, body) { return API.req('PATCH', url, body || {}); },
  del(url) { return API.req('DELETE', url); }
};

/* Цена хранится в базе целым числом тенге */
const fmtKzt = (n) => (Number(n) || 0).toLocaleString('ru-RU') + ' ₸';
const fmtNum = (n) => (Number(n) || 0).toLocaleString('ru-RU');

/* Данные приходят из базы (в том числе введённые гостями) — экранируем всегда */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v).slice(0, 10);
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const fmtDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

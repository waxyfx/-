/* CRM «Наша Пицца»: вход, справочники, заказы, брони, отзывы, настройки. */

const CRM = { menu: [], reservations: [], orders: [], clients: [], reviews: [], branches: [], settings: {} };
let crmView = 'dashboard';
let crmTimer = null;

const $ = (id) => document.getElementById(id);

const RES_LABEL = { pending: 'Ожидает', confirmed: 'Подтверждено', cancelled: 'Отменено', done: 'Завершено' };
const ORDER_LABEL = { new: 'Новый', progress: 'Готовится', ready: 'Готов', done: 'Выдан', cancelled: 'Отменён' };
const REVIEW_LABEL = { pending: 'На проверке', approved: 'Одобрен', hidden: 'Скрыт' };
const ORDER_FLOW = ['new', 'progress', 'ready', 'done', 'cancelled'];
const BADGE = {
  pending: 'pending', confirmed: 'confirmed', cancelled: 'cancelled', done: 'done',
  new: 'new', progress: 'progress', ready: 'ready', approved: 'ready', hidden: 'done'
};

function toast(text, isError) {
  const el = $('crmToast');
  if (!el) return;
  el.textContent = text;
  el.className = 'crm-toast show' + (isError ? ' err' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = 'crm-toast'; }, 3200);
}

async function guard(fn) {
  try { return await fn(); }
  catch (err) {
    if (err.status === 401) { showLogin(); toast('Сессия истекла, войдите снова', true); return; }
    toast(err.message, true);
    throw err;
  }
}

/* ================= Вход ================= */

function showLogin() {
  $('adminLoginScreen').style.display = 'flex';
  $('adminShell').style.display = 'none';
  clearInterval(crmTimer);
}
function showShell(admin) {
  $('adminLoginScreen').style.display = 'none';
  $('adminShell').style.display = 'grid';
  if (admin && $('crmUserName')) $('crmUserName').textContent = admin.name || admin.login;
  loadView(crmView);
  clearInterval(crmTimer);
  crmTimer = setInterval(() => { if (!document.hidden) loadView(crmView, true); }, 30000);
}

$('adminLoginForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const msg = $('adminLoginMsg');
  msg.className = 'reserve-msg';
  try {
    const data = await API.post('/api/admin/login', {
      login: $('adminUser').value,
      password: $('adminPass').value
    });
    this.reset();
    showShell(data.admin);
  } catch (err) {
    msg.classList.add('err');
    msg.textContent = err.message;
  }
});

$('adminLogout').onclick = async () => {
  try { await API.post('/api/admin/logout'); } catch { /* всё равно выходим */ }
  showLogin();
};

/* ================= Навигация ================= */

document.querySelectorAll('.admin-nav-item[data-view]').forEach(item => {
  item.onclick = () => {
    document.querySelectorAll('.admin-nav-item[data-view]').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    crmView = item.dataset.view;
    document.querySelectorAll('.admin-view').forEach(p => p.classList.toggle('active', p.dataset.view === crmView));
    $('adminViewTitle').textContent = item.textContent.trim().replace(/^\S+\s/, '');
    loadView(crmView);
  };
});

async function loadView(view, silent) {
  const loaders = {
    dashboard: loadDashboard,
    menu: loadMenu,
    reservations: loadReservations,
    orders: loadOrders,
    clients: loadClients,
    reviews: loadReviews,
    branches: loadBranches,
    settings: loadSettings
  };
  const fn = loaders[view];
  if (!fn) return;
  try { await fn(); }
  catch (err) {
    if (err.status === 401) return showLogin();
    if (!silent) toast(err.message, true);
  }
}

/* ================= Dashboard ================= */

async function loadDashboard() {
  const data = await API.get('/api/admin/stats');
  const k = data.kpi;
  $('kpiOrders').textContent = k.orders_today;
  $('kpiReservations').textContent = k.res_today;
  $('kpiRevenue').textContent = fmtKzt(k.revenue_today);
  $('kpiAvg').textContent = fmtKzt(k.avg_today);
  if ($('kpiHintOrders')) $('kpiHintOrders').textContent = `всего заказов: ${fmtNum(k.orders_total)}`;
  if ($('kpiHintRes')) $('kpiHintRes').textContent = `ждут подтверждения: ${k.res_pending}`;
  if ($('kpiHintRevenue')) $('kpiHintRevenue').textContent = `за 30 дней: ${fmtKzt(k.revenue_month)}`;
  if ($('kpiHintAvg')) $('kpiHintAvg').textContent = `клиентов в базе: ${fmtNum(k.clients_total)}`;

  const nav = document.querySelector('.admin-nav-item[data-view="reviews"]');
  if (nav) nav.dataset.badge = k.reviews_pending ? String(k.reviews_pending) : '';

  $('popularDishesBody').innerHTML = data.popular.length
    ? data.popular.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.category || '—')}</td><td>${p.qty}</td><td>${fmtKzt(p.revenue)}</td></tr>`).join('')
    : '<tr><td colspan="4">Пока нет заказов за последние 30 дней.</td></tr>';

  $('recentClientsBody').innerHTML = data.recentClients.length
    ? data.recentClients.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${fmtDateTime(c.last_visit)}</td><td>${c.orders}</td></tr>`).join('')
    : '<tr><td colspan="4">Клиентов пока нет.</td></tr>';

  const chart = $('weekChart');
  if (chart) {
    const max = Math.max(1, ...data.week.map(d => d.revenue));
    chart.innerHTML = data.week.map(d => `
      <div class="wc-col" title="${fmtDate(d.day)}: ${fmtKzt(d.revenue)} / ${d.orders} зак.">
        <div class="wc-bar" style="height:${Math.round((d.revenue / max) * 100)}%"></div>
        <span>${new Date(d.day).toLocaleDateString('ru-RU', { weekday: 'short' })}</span>
      </div>`).join('');
  }
}

/* ================= Меню ================= */

async function loadMenu() {
  CRM.menu = await API.get('/api/admin/menu');
  renderMenuTable();
}
function renderMenuTable() {
  const q = ($('menuSearch').value || '').toLowerCase();
  const rows = CRM.menu.filter(m => m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q));
  $('adminMenuBody').innerHTML = rows.length ? rows.map(m => `
    <tr class="${m.in_stock ? '' : 'stock-off'}">
      <td><img class="tiny-thumb" src="${esc(m.img)}" onerror="this.src='${FALLBACK_DISH}'" alt=""></td>
      <td>${esc(m.name)}<div class="cell-sub">${esc(m.description)}</div></td>
      <td>${esc(m.category)}</td>
      <td>${fmtKzt(m.price)}</td>
      <td><span class="badge ${m.in_stock ? 'ready' : 'done'}">${m.in_stock ? 'В наличии' : 'Нет в наличии'}</span></td>
      <td class="row-actions">
        <button data-act="stock" data-id="${m.id}">${m.in_stock ? 'Скрыть' : 'Показать'}</button>
        <button data-act="edit" data-id="${m.id}">Изменить</button>
        <button data-act="del" data-id="${m.id}">Удалить</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="6">Ничего не найдено.</td></tr>';

  $('adminMenuBody').querySelectorAll('button[data-act]').forEach(b => {
    const id = Number(b.dataset.id);
    const dish = CRM.menu.find(m => m.id === id);
    if (b.dataset.act === 'stock') b.onclick = () => guard(async () => {
      await API.put(`/api/admin/menu/${id}`, { in_stock: !dish.in_stock });
      await loadMenu(); toast('Статус обновлён');
    });
    if (b.dataset.act === 'edit') b.onclick = () => openDishModal(dish);
    if (b.dataset.act === 'del') b.onclick = () => guard(async () => {
      if (!confirm(`Удалить «${dish.name}»?`)) return;
      await API.del(`/api/admin/menu/${id}`);
      await loadMenu(); toast('Блюдо удалено');
    });
  });
}
$('menuSearch').addEventListener('input', renderMenuTable);
$('addDishBtn').onclick = () => openDishModal(null);

function openDishModal(dish) {
  $('dishModalTitle').textContent = dish ? 'Изменить блюдо' : 'Новое блюдо';
  $('dishId').value = dish ? dish.id : '';
  $('dishName').value = dish ? dish.name : '';
  $('dishCat').value = dish ? dish.category : 'Пицца';
  $('dishDesc').value = dish ? dish.description : '';
  $('dishPrice').value = dish ? dish.price : '';
  $('dishImg').value = dish ? dish.img : '';
  $('dishTag').value = dish ? dish.tag : '';
  $('dishStock').checked = dish ? dish.in_stock : true;
  $('dishModal').classList.add('open');
}
$('dishModalClose').onclick = () => $('dishModal').classList.remove('open');
$('dishForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const id = $('dishId').value;
  const body = {
    name: $('dishName').value,
    category: $('dishCat').value,
    description: $('dishDesc').value,
    price: $('dishPrice').value,
    img: $('dishImg').value,
    tag: $('dishTag').value,
    in_stock: $('dishStock').checked
  };
  guard(async () => {
    if (id) await API.put(`/api/admin/menu/${id}`, body);
    else await API.post('/api/admin/menu', body);
    $('dishModal').classList.remove('open');
    await loadMenu();
    toast(id ? 'Блюдо обновлено' : 'Блюдо добавлено');
  });
});

/* ================= Бронирования ================= */

async function loadReservations() {
  const q = encodeURIComponent($('resSearch').value || '');
  const status = $('resStatusFilter') ? $('resStatusFilter').value : '';
  CRM.reservations = await API.get(`/api/admin/reservations?q=${q}${status ? '&status=' + status : ''}`);
  renderReservations();
}
function renderReservations() {
  $('adminResBody').innerHTML = CRM.reservations.length ? CRM.reservations.map(r => `
    <tr>
      <td>${esc(r.guest_name)}<div class="cell-sub">${esc(r.phone)}</div></td>
      <td>${esc(r.branch_name || '—')}</td>
      <td>${fmtDate(r.res_date)} · ${esc(r.res_time)}</td>
      <td>${r.guests}</td>
      <td><span class="badge ${BADGE[r.status]}">${RES_LABEL[r.status] || r.status}</span>
        ${r.comment ? `<div class="cell-sub">${esc(r.comment)}</div>` : ''}</td>
      <td class="row-actions">
        <button data-act="confirmed" data-id="${r.id}">Подтвердить</button>
        <button data-act="done" data-id="${r.id}">Завершить</button>
        <button data-act="cancelled" data-id="${r.id}">Отменить</button>
        <button data-act="del" data-id="${r.id}">Удалить</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="6">Броней нет.</td></tr>';

  $('adminResBody').querySelectorAll('button[data-act]').forEach(b => {
    const id = Number(b.dataset.id);
    b.onclick = () => guard(async () => {
      if (b.dataset.act === 'del') {
        if (!confirm('Удалить бронь?')) return;
        await API.del(`/api/admin/reservations/${id}`);
      } else {
        await API.patch(`/api/admin/reservations/${id}`, { status: b.dataset.act });
      }
      await loadReservations();
      toast('Готово');
    });
  });
}
$('resSearch').addEventListener('input', () => loadReservations());
if ($('resStatusFilter')) $('resStatusFilter').addEventListener('change', () => loadReservations());

/* ================= Заказы ================= */

async function loadOrders() {
  const q = encodeURIComponent($('ordersSearch') ? $('ordersSearch').value : '');
  const status = $('ordersStatusFilter') ? $('ordersStatusFilter').value : '';
  CRM.orders = await API.get(`/api/admin/orders?q=${q}${status ? '&status=' + status : ''}`);
  renderOrders();
}
function renderOrders() {
  $('adminOrdersBody').innerHTML = CRM.orders.length ? CRM.orders.map(o => `
    <tr>
      <td>#${1000 + o.id}<div class="cell-sub">${fmtDateTime(o.created_at)}</div></td>
      <td>${esc(o.client_name)}<div class="cell-sub">${esc(o.phone)}</div></td>
      <td>${esc(o.items)}
        <div class="cell-sub">${o.delivery === 'pickup' ? 'Самовывоз' : 'Доставка'}${o.address ? ' · ' + esc(o.address) : ''}${o.branch_name ? ' · ' + esc(o.branch_name) : ''}</div>
        ${o.comment ? `<div class="cell-sub">💬 ${esc(o.comment)}</div>` : ''}</td>
      <td>${fmtKzt(o.total)}</td>
      <td>
        <select class="status-select" data-id="${o.id}">
          ${ORDER_FLOW.map(s => `<option value="${s}"${s === o.status ? ' selected' : ''}>${ORDER_LABEL[s]}</option>`).join('')}
        </select>
        <div class="row-actions" style="margin-top:6px;"><button data-del="${o.id}">Удалить</button></div>
      </td>
    </tr>`).join('') : '<tr><td colspan="5">Заказов нет.</td></tr>';

  $('adminOrdersBody').querySelectorAll('select[data-id]').forEach(sel => {
    sel.onchange = () => guard(async () => {
      await API.patch(`/api/admin/orders/${sel.dataset.id}`, { status: sel.value });
      await loadOrders(); toast('Статус заказа обновлён');
    });
  });
  $('adminOrdersBody').querySelectorAll('button[data-del]').forEach(b => {
    b.onclick = () => guard(async () => {
      if (!confirm('Удалить заказ?')) return;
      await API.del(`/api/admin/orders/${b.dataset.del}`);
      await loadOrders(); toast('Заказ удалён');
    });
  });
}
if ($('ordersSearch')) $('ordersSearch').addEventListener('input', () => loadOrders());
if ($('ordersStatusFilter')) $('ordersStatusFilter').addEventListener('change', () => loadOrders());

/* ================= Клиенты ================= */

async function loadClients() {
  const q = encodeURIComponent($('clientsSearch') ? $('clientsSearch').value : '');
  CRM.clients = await API.get(`/api/admin/clients?q=${q}`);
  renderClients();
}
function renderClients() {
  $('adminClientsBody').innerHTML = CRM.clients.length ? CRM.clients.map(c => `
    <tr>
      <td>${esc(c.name)}${c.note ? `<div class="cell-sub">${esc(c.note)}</div>` : ''}</td>
      <td>${esc(c.phone)}</td>
      <td>${esc(c.email || '—')}</td>
      <td>${c.orders}</td>
      <td>${c.reservations}</td>
      <td>${fmtKzt(c.spent)}</td>
      <td class="row-actions">
        <button data-act="edit" data-id="${c.id}">Изменить</button>
        <button data-act="del" data-id="${c.id}">Удалить</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="7">Клиентов нет.</td></tr>';

  $('adminClientsBody').querySelectorAll('button[data-act]').forEach(b => {
    const id = Number(b.dataset.id);
    const client = CRM.clients.find(c => c.id === id);
    if (b.dataset.act === 'edit') b.onclick = () => openClientModal(client);
    if (b.dataset.act === 'del') b.onclick = () => guard(async () => {
      if (!confirm(`Удалить клиента «${client.name}»? Заказы и брони останутся.`)) return;
      await API.del(`/api/admin/clients/${id}`);
      await loadClients(); toast('Клиент удалён');
    });
  });
}
if ($('clientsSearch')) $('clientsSearch').addEventListener('input', () => loadClients());

function openClientModal(c) {
  $('clientId').value = c.id;
  $('clientName').value = c.name;
  $('clientPhone').value = c.phone;
  $('clientEmail').value = c.email || '';
  $('clientNote').value = c.note || '';
  $('clientModal').classList.add('open');
}
$('clientModalClose').onclick = () => $('clientModal').classList.remove('open');
$('clientForm').addEventListener('submit', function (e) {
  e.preventDefault();
  guard(async () => {
    await API.put(`/api/admin/clients/${$('clientId').value}`, {
      name: $('clientName').value,
      phone: $('clientPhone').value,
      email: $('clientEmail').value,
      note: $('clientNote').value
    });
    $('clientModal').classList.remove('open');
    await loadClients(); toast('Клиент обновлён');
  });
});

/* ================= Отзывы ================= */

async function loadReviews() {
  CRM.reviews = await API.get('/api/admin/reviews');
  renderReviewsTable();
}
function renderReviewsTable() {
  $('adminReviewsBody').innerHTML = CRM.reviews.length ? CRM.reviews.map(r => `
    <tr>
      <td>${esc(r.author)}<div class="cell-sub">${fmtDateTime(r.created_at)}</div></td>
      <td>${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</td>
      <td style="max-width:340px;">${esc(r.text)}</td>
      <td><span class="badge ${BADGE[r.status]}">${REVIEW_LABEL[r.status] || r.status}</span></td>
      <td class="row-actions">
        <button data-act="approved" data-id="${r.id}">Одобрить</button>
        <button data-act="hidden" data-id="${r.id}">Скрыть</button>
        <button data-act="del" data-id="${r.id}">Удалить</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="5">Отзывов нет.</td></tr>';

  $('adminReviewsBody').querySelectorAll('button[data-act]').forEach(b => {
    const id = Number(b.dataset.id);
    b.onclick = () => guard(async () => {
      if (b.dataset.act === 'del') {
        if (!confirm('Удалить отзыв?')) return;
        await API.del(`/api/admin/reviews/${id}`);
      } else {
        await API.patch(`/api/admin/reviews/${id}`, { status: b.dataset.act });
      }
      await loadReviews(); toast('Готово');
    });
  });
}

/* ================= Филиалы ================= */

async function loadBranches() {
  CRM.branches = await API.get('/api/admin/branches');
  renderBranchesTable();
}
function renderBranchesTable() {
  $('adminBranchesBody').innerHTML = CRM.branches.length ? CRM.branches.map(b => `
    <tr>
      <td><img class="tiny-thumb" src="${esc(b.img)}" onerror="this.src='${FALLBACK_DISH}'" alt=""></td>
      <td>${esc(b.name)}${b.phone ? `<div class="cell-sub">${esc(b.phone)}</div>` : ''}</td>
      <td>${esc(b.address)}</td>
      <td>${esc(b.hours)}</td>
      <td>${b.tables_count}</td>
      <td><span class="badge ${b.visible ? 'ready' : 'done'}">${b.visible ? 'Показан' : 'Скрыт'}</span></td>
      <td class="row-actions">
        <button data-act="vis" data-id="${b.id}">${b.visible ? 'Скрыть' : 'Показать'}</button>
        <button data-act="edit" data-id="${b.id}">Изменить</button>
        <button data-act="del" data-id="${b.id}">Удалить</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="7">Филиалов нет.</td></tr>';

  $('adminBranchesBody').querySelectorAll('button[data-act]').forEach(btn => {
    const id = Number(btn.dataset.id);
    const branch = CRM.branches.find(b => b.id === id);
    if (btn.dataset.act === 'vis') btn.onclick = () => guard(async () => {
      await API.put(`/api/admin/branches/${id}`, { visible: !branch.visible });
      await loadBranches(); toast('Обновлено');
    });
    if (btn.dataset.act === 'edit') btn.onclick = () => openBranchModal(branch);
    if (btn.dataset.act === 'del') btn.onclick = () => guard(async () => {
      if (!confirm(`Удалить филиал «${branch.name}»?`)) return;
      await API.del(`/api/admin/branches/${id}`);
      await loadBranches(); toast('Филиал удалён');
    });
  });
}
$('addBranchBtn').onclick = () => openBranchModal(null);
function openBranchModal(b) {
  $('branchModalTitle').textContent = b ? 'Изменить филиал' : 'Новый филиал';
  $('branchId').value = b ? b.id : '';
  $('branchName').value = b ? b.name : '';
  $('branchAddress').value = b ? b.address : '';
  $('branchHours').value = b ? b.hours : '10:00 – 23:00';
  $('branchPhone').value = b ? b.phone : '';
  $('branchImg').value = b ? b.img : '';
  $('branchTables').value = b ? b.tables_count : 20;
  $('branchMapX').value = b ? Math.round(Number(b.map_x)) : 50;
  $('branchMapY').value = b ? Math.round(Number(b.map_y)) : 50;
  $('branchVisible').checked = b ? b.visible : true;
  $('branchModal').classList.add('open');
}
$('branchModalClose').onclick = () => $('branchModal').classList.remove('open');
$('branchForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const id = $('branchId').value;
  const body = {
    name: $('branchName').value,
    address: $('branchAddress').value,
    hours: $('branchHours').value,
    phone: $('branchPhone').value,
    img: $('branchImg').value,
    tables_count: $('branchTables').value,
    map_x: $('branchMapX').value,
    map_y: $('branchMapY').value,
    visible: $('branchVisible').checked
  };
  guard(async () => {
    if (id) await API.put(`/api/admin/branches/${id}`, body);
    else await API.post('/api/admin/branches', body);
    $('branchModal').classList.remove('open');
    await loadBranches();
    toast(id ? 'Филиал обновлён' : 'Филиал добавлен');
  });
});

/* ================= Настройки ================= */

const SETTING_FIELDS = ['cafe_name', 'phone', 'whatsapp', 'email', 'address', 'instagram', 'hours',
  'delivery_minutes', 'min_order', 'reservation_times', 'categories'];

async function loadSettings() {
  CRM.settings = await API.get('/api/admin/settings');
  SETTING_FIELDS.forEach(k => { if ($('set_' + k)) $('set_' + k).value = CRM.settings[k] || ''; });
}
$('settingsForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const body = {};
  SETTING_FIELDS.forEach(k => { if ($('set_' + k)) body[k] = $('set_' + k).value; });
  guard(async () => {
    await API.put('/api/admin/settings', body);
    toast('Настройки сохранены — обновите сайт, чтобы увидеть изменения');
  });
});

$('passwordForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const msg = $('passwordMsg');
  msg.className = 'reserve-msg';
  guard(async () => {
    try {
      const data = await API.post('/api/admin/password', {
        current: $('pwCurrent').value,
        password: $('pwNew').value
      });
      msg.classList.add('ok'); msg.textContent = data.message;
      this.reset();
    } catch (err) {
      msg.classList.add('err'); msg.textContent = err.message;
    }
  });
});

/* ================= Роутинг сайт / CRM ================= */

function checkAdminRoute() {
  const isAdmin = window.location.hash === '#admin';
  $('site-app').style.display = isAdmin ? 'none' : '';
  $('admin-app').classList.toggle('show', isAdmin);
  if (isAdmin) {
    API.get('/api/admin/me').then(d => showShell(d.admin)).catch(showLogin);
  } else {
    clearInterval(crmTimer);
  }
}
window.addEventListener('hashchange', checkAdminRoute);
checkAdminRoute();

/* закрытие модалок */
document.querySelectorAll('.crm-modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.crm-modal.open').forEach(m => m.classList.remove('open'));
});

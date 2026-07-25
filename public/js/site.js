/* Публичная часть сайта «Наша Пицца». Все данные — из API (/api/site). */

const IMG = {
  hero: [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=80',
    'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=1800&q=80',
    'https://images.unsplash.com/photo-1590846406792-0adc7f938f1d?auto=format&fit=crop&w=1800&q=80',
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1800&q=80'
  ],
  gallery: [
    'https://images.unsplash.com/photo-1548365328-9f547fb0953b?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1544982503-9f984c14501a?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1552539618-7eec9b4d1796?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1517244683847-7456b63c5969?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80'
  ]
};
const FALLBACK_DISH = 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80';

const SITE = { settings: {}, categories: [], reservationTimes: [], menu: [], branches: [], reviews: [] };
let activeCat = 'Все';

/* ================= HEADER / SCROLL ================= */
const header = document.getElementById('siteHeader');
window.addEventListener('scroll', () => { header.classList.toggle('scrolled', window.scrollY > 40); });
document.getElementById('burgerBtn').onclick = () => document.getElementById('mobileNav').classList.add('open');
document.getElementById('closeMobileNav').onclick = () => document.getElementById('mobileNav').classList.remove('open');
document.querySelectorAll('.mobile-nav a').forEach(a => a.onclick = () => document.getElementById('mobileNav').classList.remove('open'));

/* появление блоков при скролле */
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: .15 });
document.querySelectorAll('.reveal, .reveal-scale').forEach(el => io.observe(el));

/* ================= HERO ================= */
const heroSlidesEl = document.getElementById('heroSlides');
const heroDotsEl = document.getElementById('heroDots');
let heroIndex = 0, heroTimer;
IMG.hero.forEach((src, i) => {
  const d = document.createElement('div');
  d.className = 'hero-slide' + (i === 0 ? ' active' : '');
  d.innerHTML = `<img src="${src}" alt="Наша Пицца">`;
  heroSlidesEl.appendChild(d);
  const dot = document.createElement('button');
  if (i === 0) dot.classList.add('active');
  dot.onclick = () => goHero(i);
  heroDotsEl.appendChild(dot);
});
function goHero(i) {
  document.querySelectorAll('.hero-slide')[heroIndex].classList.remove('active');
  document.querySelectorAll('.hero-dots button')[heroIndex].classList.remove('active');
  heroIndex = (i + IMG.hero.length) % IMG.hero.length;
  document.querySelectorAll('.hero-slide')[heroIndex].classList.add('active');
  document.querySelectorAll('.hero-dots button')[heroIndex].classList.add('active');
  resetHeroTimer();
}
function resetHeroTimer() { clearInterval(heroTimer); heroTimer = setInterval(() => goHero(heroIndex + 1), 5500); }
document.getElementById('heroPrev').onclick = () => goHero(heroIndex - 1);
document.getElementById('heroNext').onclick = () => goHero(heroIndex + 1);
resetHeroTimer();
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (y < window.innerHeight) heroSlidesEl.style.transform = `translateY(${y * 0.25}px)`;
});

/* ================= ГАЛЕРЕЯ ================= */
const galleryGridEl = document.getElementById('galleryGrid');
IMG.gallery.forEach((src, i) => {
  const item = document.createElement('div');
  item.className = 'gallery-item reveal';
  item.innerHTML = `<img src="${src}" alt="Галерея ${i + 1}"><div class="g-overlay">Наша Пицца</div>`;
  item.onclick = () => openLightbox(i);
  galleryGridEl.appendChild(item);
  io.observe(item);
});
const lightbox = document.getElementById('lightbox'), lbImg = document.getElementById('lbImg');
let lbIndex = 0;
function openLightbox(i) { lbIndex = i; lbImg.src = IMG.gallery[i]; lightbox.classList.add('open'); }
document.getElementById('lbClose').onclick = () => lightbox.classList.remove('open');
lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.classList.remove('open'); });
document.getElementById('lbPrev').onclick = () => { lbIndex = (lbIndex - 1 + IMG.gallery.length) % IMG.gallery.length; lbImg.src = IMG.gallery[lbIndex]; };
document.getElementById('lbNext').onclick = () => { lbIndex = (lbIndex + 1) % IMG.gallery.length; lbImg.src = IMG.gallery[lbIndex]; };

/* ================= СЧЁТЧИКИ ================= */
const statIo = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = +el.dataset.count, suffix = el.dataset.suffix || '';
    let cur = 0; const step = Math.max(1, Math.round(target / 60));
    const t = setInterval(() => { cur += step; if (cur >= target) { cur = target; clearInterval(t); } el.textContent = cur + suffix; }, 24);
    statIo.unobserve(el);
  });
}, { threshold: .4 });
document.querySelectorAll('.stat-item b').forEach(el => statIo.observe(el));

/* ================= КОРЗИНА ================= */
const CART_KEY = 'np_cart';
let cart = [];
try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { cart = []; }

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  const count = cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById('cartCount').textContent = count;
  document.getElementById('cartPill').classList.toggle('show', count > 0);
  renderCheckoutItems();
}
function addToCart(dish) {
  const line = cart.find(i => i.id === dish.id);
  if (line) line.qty = Math.min(line.qty + 1, 30);
  else cart.push({ id: dish.id, name: dish.name, price: dish.price, qty: 1 });
  saveCart();
}
function setQty(id, delta) {
  const line = cart.find(i => i.id === id);
  if (!line) return;
  line.qty += delta;
  if (line.qty < 1) cart = cart.filter(i => i.id !== id);
  saveCart();
}
const cartTotal = () => cart.reduce((s, i) => s + i.price * i.qty, 0);

/* ================= МЕНЮ ================= */
function renderTabs() {
  const el = document.getElementById('menuTabs');
  el.innerHTML = '';
  ['Все', ...SITE.categories].forEach(cat => {
    const b = document.createElement('button');
    b.className = 'menu-tab' + (cat === activeCat ? ' active' : '');
    b.textContent = cat;
    b.onclick = () => { activeCat = cat; renderTabs(); renderMenu(); };
    el.appendChild(b);
  });
}
function renderMenu() {
  const grid = document.getElementById('menuGrid');
  grid.innerHTML = '';
  const items = SITE.menu.filter(m => activeCat === 'Все' || m.category === activeCat);
  if (!items.length) {
    grid.innerHTML = `<p style="color:rgba(255,253,246,.55);">В этой категории пока нет блюд.</p>`;
    return;
  }
  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'dish-card reveal';
    card.innerHTML = `
      <div class="dish-media"><img src="${esc(item.img || FALLBACK_DISH)}" onerror="this.src='${FALLBACK_DISH}'" alt="${esc(item.name)}">${item.tag ? `<span class="dish-tag">${esc(item.tag)}</span>` : ''}</div>
      <div class="dish-body">
        <div class="dish-top"><h4>${esc(item.name)}</h4><span class="dish-price">${fmtKzt(item.price)}</span></div>
        <p>${esc(item.description)}</p>
        <button class="dish-add">+ Добавить</button>
      </div>`;
    const addBtn = card.querySelector('.dish-add');
    addBtn.onclick = () => {
      addToCart(item);
      addBtn.textContent = 'Добавлено ✓'; addBtn.classList.add('added');
      setTimeout(() => { addBtn.textContent = '+ Добавить'; addBtn.classList.remove('added'); }, 1400);
    };
    grid.appendChild(card);
    io.observe(card);
  });
}

/* ================= ФИЛИАЛЫ ================= */
let branchIndex = 0, branchTimer;
function renderBranches() {
  const carousel = document.getElementById('branchCarousel');
  const thumbs = document.getElementById('branchThumbs');
  const map = document.getElementById('branchMap');
  carousel.innerHTML = ''; thumbs.innerHTML = ''; map.innerHTML = '';
  branchIndex = 0;

  const count = SITE.branches.length;
  const countEl = document.getElementById('branchesCount');
  if (countEl) countEl.textContent = `📍 ${count} ${count === 1 ? 'филиал' : count < 5 ? 'филиала' : 'филиалов'} по городу`;

  SITE.branches.forEach((b, i) => {
    const route = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address + ' Астана')}`;
    const slide = document.createElement('div');
    slide.className = 'branch-slide' + (i === 0 ? ' active' : '');
    slide.innerHTML = `
      <img src="${esc(b.img)}" alt="${esc(b.name)}">
      <div class="branch-scrim"></div>
      <div class="branch-info">
        <div class="b-eyebrow">📍 Филиал ${i + 1} из ${count}</div>
        <h3>${esc(b.name)}</h3>
        <div class="branch-meta">
          <div>🏠 ${esc(b.address)}</div>
          <div>🕒 ${esc(b.hours)}</div>
          ${b.phone ? `<div>📞 ${esc(b.phone)}</div>` : ''}
        </div>
        <div class="branch-btns">
          <a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="${esc(route)}">Построить маршрут</a>
          <a class="btn btn-ghost-light btn-sm" href="#reserve" data-branch="${b.id}">Забронировать столик</a>
          <a class="btn btn-ghost-light btn-sm" href="#about">Подробнее</a>
        </div>
      </div>`;
    slide.querySelector('[data-branch]').onclick = () => prefillBranch(b.id);
    carousel.appendChild(slide);

    const thumb = document.createElement('div');
    thumb.className = 'branch-thumb' + (i === 0 ? ' active' : '');
    thumb.innerHTML = `<img src="${esc(b.img)}" alt="${esc(b.name)}"><span>${esc(b.name)}</span>`;
    thumb.onclick = () => goBranch(i);
    thumbs.appendChild(thumb);

    const pin = document.createElement('div');
    pin.className = 'map-pin';
    pin.style.left = Number(b.map_x) + '%';
    pin.style.top = Number(b.map_y) + '%';
    pin.innerHTML = `
      <svg viewBox="0 0 24 30" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.9 0 1 4.9 1 11c0 8 11 19 11 19s11-11 11-19c0-6.1-4.9-11-11-11z" fill="#151515"/><circle cx="12" cy="11" r="6" fill="#FFD400"/></svg>
      <div class="map-popup"><b>${esc(b.name)}</b><span>${esc(b.address)}</span><br><a target="_blank" rel="noopener" href="${esc(route)}">Построить маршрут →</a></div>`;
    pin.onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll('.map-pin').forEach(p => p !== pin && p.classList.remove('active'));
      pin.classList.toggle('active');
    };
    map.appendChild(pin);
  });

  if (count) {
    carousel.insertAdjacentHTML('beforeend', `
      <div class="branch-arrows"><button class="branch-arrow" id="branchPrev">&#8592;</button><button class="branch-arrow" id="branchNext">&#8594;</button></div>`);
    document.getElementById('branchPrev').onclick = () => goBranch(branchIndex - 1);
    document.getElementById('branchNext').onclick = () => goBranch(branchIndex + 1);
    resetBranchTimer();
  }
}
function goBranch(i) {
  const slides = document.querySelectorAll('.branch-slide');
  const thumbs = document.querySelectorAll('.branch-thumb');
  if (!slides.length) return;
  slides[branchIndex].classList.remove('active');
  thumbs[branchIndex].classList.remove('active');
  branchIndex = (i + slides.length) % slides.length;
  slides[branchIndex].classList.add('active');
  thumbs[branchIndex].classList.add('active');
  resetBranchTimer();
}
function resetBranchTimer() { clearInterval(branchTimer); branchTimer = setInterval(() => goBranch(branchIndex + 1), 6500); }
document.addEventListener('click', () => document.querySelectorAll('.map-pin').forEach(p => p.classList.remove('active')));

/* ================= ОТЗЫВЫ ================= */
let testIndex = 0, testTimer;
function renderReviews() {
  const track = document.getElementById('testTrack');
  const dots = document.getElementById('testDots');
  track.innerHTML = ''; dots.innerHTML = '';
  testIndex = 0;
  if (!SITE.reviews.length) {
    track.innerHTML = `<div class="test-card"><p>Отзывов пока нет — станьте первым!</p></div>`;
    return;
  }
  SITE.reviews.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = 'test-card';
    const avatar = r.img
      ? `<img src="${esc(r.img)}" alt="${esc(r.author)}">`
      : `<div class="test-avatar">${esc((r.author || '?').trim().charAt(0).toUpperCase())}</div>`;
    card.innerHTML = `<div class="test-stars">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}</div>
      <p>«${esc(r.text)}»</p>
      <div class="test-person">${avatar}<div><b>${esc(r.author)}</b><span>${esc(r.role)}</span></div></div>`;
    track.appendChild(card);
    const dot = document.createElement('button');
    if (i === 0) dot.classList.add('active');
    dot.onclick = () => goTest(i);
    dots.appendChild(dot);
  });
  resetTestTimer();
}
function goTest(i) {
  const track = document.getElementById('testTrack');
  if (!track.children.length) return;
  testIndex = (i + track.children.length) % track.children.length;
  const cardWidth = track.children[0].offsetWidth + 26;
  track.style.transform = `translateX(-${cardWidth * testIndex}px)`;
  document.querySelectorAll('.test-dots button').forEach((d, idx) => d.classList.toggle('active', idx === testIndex));
  resetTestTimer();
}
function resetTestTimer() { clearInterval(testTimer); testTimer = setInterval(() => goTest(testIndex + 1), 4500); }

/* форма отзыва */
const reviewForm = document.getElementById('reviewForm');
if (reviewForm) {
  reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('reviewMsg');
    msg.className = 'reserve-msg';
    try {
      const data = await API.post('/api/reviews', {
        author: document.getElementById('rvName').value,
        stars: document.getElementById('rvStars').value,
        text: document.getElementById('rvText').value
      });
      msg.classList.add('ok'); msg.textContent = data.message;
      reviewForm.reset();
    } catch (err) {
      msg.classList.add('err'); msg.textContent = err.message;
    }
  });
}

/* ================= БРОНИРОВАНИЕ ================= */
function fillBranchSelect(sel, withEmpty) {
  if (!sel) return;
  sel.innerHTML = (withEmpty ? '<option value="">Выберите филиал</option>' : '') +
    SITE.branches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
}
function fillTimeSelect(taken) {
  const sel = document.getElementById('resTime');
  const prev = sel.value;
  const times = SITE.reservationTimes.length ? SITE.reservationTimes : ['12:00', '13:00', '14:00', '18:00', '19:00', '20:00', '21:00'];
  sel.innerHTML = '<option value="">Выберите время</option>' + times.map(t => {
    const busy = (taken || []).includes(t);
    return `<option value="${t}"${busy ? ' disabled' : ''}>${t}${busy ? ' — занято' : ''}</option>`;
  }).join('');
  if (prev && !(taken || []).includes(prev)) sel.value = prev;
}
async function refreshAvailability() {
  const branchId = document.getElementById('resBranch').value;
  const date = document.getElementById('resDate').value;
  if (!branchId || !date) return fillTimeSelect([]);
  try {
    const data = await API.get(`/api/availability?branch_id=${encodeURIComponent(branchId)}&date=${encodeURIComponent(date)}`);
    fillTimeSelect(data.taken);
  } catch { fillTimeSelect([]); }
}
function prefillBranch(branchId) {
  const sel = document.getElementById('resBranch');
  sel.value = String(branchId);
  refreshAvailability();
}

document.getElementById('reserveForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const msg = document.getElementById('reserveMsg');
  const btn = this.querySelector('.reserve-submit');
  msg.className = 'reserve-msg';
  btn.disabled = true;
  try {
    const data = await API.post('/api/reservations', {
      name: document.getElementById('resName').value,
      phone: document.getElementById('resPhone').value,
      branch_id: document.getElementById('resBranch').value,
      guests: document.getElementById('resGuests').value,
      date: document.getElementById('resDate').value,
      time: document.getElementById('resTime').value,
      comment: document.getElementById('resComment').value
    });
    msg.classList.add('ok'); msg.textContent = data.message;
    this.reset();
    document.getElementById('resDate').value = todayISO();
    refreshAvailability();
  } catch (err) {
    msg.classList.add('err'); msg.textContent = err.message;
    refreshAvailability();
  } finally {
    btn.disabled = false;
  }
});

/* ================= ОФОРМЛЕНИЕ ЗАКАЗА ================= */
const checkout = document.getElementById('checkoutModal');
function openCheckout() {
  renderCheckoutItems();
  checkout.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeCheckout() {
  checkout.classList.remove('open');
  document.body.style.overflow = '';
  document.getElementById('checkoutMsg').className = 'reserve-msg';
}
function renderCheckoutItems() {
  const box = document.getElementById('checkoutItems');
  if (!box) return;
  if (!cart.length) {
    box.innerHTML = '<p class="co-empty">Корзина пуста. Добавьте блюда из меню.</p>';
  } else {
    box.innerHTML = cart.map(l => `
      <div class="co-line">
        <div class="co-line-name">${esc(l.name)}<span>${fmtKzt(l.price)}</span></div>
        <div class="co-qty">
          <button type="button" data-id="${l.id}" data-d="-1">−</button>
          <b>${l.qty}</b>
          <button type="button" data-id="${l.id}" data-d="1">+</button>
        </div>
        <div class="co-line-sum">${fmtKzt(l.price * l.qty)}</div>
      </div>`).join('');
    box.querySelectorAll('button[data-id]').forEach(b => {
      b.onclick = () => setQty(Number(b.dataset.id), Number(b.dataset.d));
    });
  }
  const min = Number(SITE.settings.min_order || 0);
  const total = cartTotal();
  document.getElementById('checkoutTotal').textContent = fmtKzt(total);
  const hint = document.getElementById('checkoutHint');
  if (hint) {
    hint.textContent = min && total < min
      ? `Минимальная сумма заказа — ${fmtKzt(min)}`
      : `Доставка ~${SITE.settings.delivery_minutes || 30} минут`;
  }
  document.getElementById('checkoutSubmit').disabled = !cart.length;
}
if (checkout) {
  document.getElementById('cartPill').onclick = openCheckout;
  document.getElementById('checkoutClose').onclick = closeCheckout;
  checkout.addEventListener('click', e => { if (e.target === checkout) closeCheckout(); });
  document.getElementById('coType').addEventListener('change', function () {
    document.getElementById('coAddressField').style.display = this.value === 'pickup' ? 'none' : '';
  });
  document.getElementById('checkoutForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const msg = document.getElementById('checkoutMsg');
    const btn = document.getElementById('checkoutSubmit');
    msg.className = 'reserve-msg';
    btn.disabled = true;
    try {
      const data = await API.post('/api/orders', {
        name: document.getElementById('coName').value,
        phone: document.getElementById('coPhone').value,
        delivery: document.getElementById('coType').value,
        branch_id: document.getElementById('coBranch').value,
        address: document.getElementById('coAddress').value,
        comment: document.getElementById('coComment').value,
        items: cart.map(l => ({ id: l.id, qty: l.qty }))
      });
      cart = []; saveCart();
      msg.classList.add('ok');
      msg.textContent = `${data.message} Номер заказа ${data.number}, сумма ${fmtKzt(data.total)}.`;
      this.reset();
      document.getElementById('coAddressField').style.display = '';
    } catch (err) {
      msg.classList.add('err'); msg.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (checkout && checkout.classList.contains('open')) closeCheckout();
  lightbox.classList.remove('open');
});

/* ================= НАСТРОЙКИ КАФЕ В РАЗМЕТКЕ ================= */
function applySettings() {
  const s = SITE.settings;
  document.querySelectorAll('[data-s]').forEach(el => {
    const v = s[el.dataset.s];
    if (v) el.textContent = v;
  });
  document.querySelectorAll('[data-s-branches]').forEach(el => {
    el.textContent = `📍 ${SITE.branches.length} филиалов по городу`;
  });
  if (s.cafe_name) document.title = `${s.cafe_name} — Настоящая итальянская пицца`;
}

/* ================= ЗАГРУЗКА ================= */
(async function boot() {
  const dateEl = document.getElementById('resDate');
  dateEl.min = todayISO();
  dateEl.value = todayISO();
  dateEl.addEventListener('change', refreshAvailability);
  document.getElementById('resBranch').addEventListener('change', refreshAvailability);

  try {
    const data = await API.get('/api/site');
    Object.assign(SITE, data);
  } catch (err) {
    document.getElementById('menuGrid').innerHTML =
      `<p style="color:#FFD400;">Не удалось загрузить данные: ${esc(err.message)}</p>`;
    return;
  }

  applySettings();
  renderTabs();
  renderMenu();
  renderBranches();
  renderReviews();
  fillBranchSelect(document.getElementById('resBranch'), false);
  fillBranchSelect(document.getElementById('coBranch'), true);
  refreshAvailability();
  saveCart();
})();

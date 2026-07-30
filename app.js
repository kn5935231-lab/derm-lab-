// ─────────────────────────────────────────────────────────────
//  app.js  —  DermLab · логіка головної сторінки
//  Додано: пошук товарів, фільтрація по ?category=
// ─────────────────────────────────────────────────────────────

const ADMIN_EMAIL = 'kn5935231@gmail.com';

document.addEventListener('DOMContentLoaded', async () => {
  initCart();
  checkAdminLink();
  loadCategoryNav();   // ← підвантажуємо категорії з БД і рендеримо меню
  await loadProducts();
  initSearch();        // ← пошук
  loadIngredients();   // ← секція "Наш підхід"

  // Якщо прийшли з іншої сторінки з пошуковим запитом (?q=...) — ФІКС:
  // раніше цей параметр ніде не читався і пошук з cart.html/profile.html не працював
  const q = new URLSearchParams(window.location.search).get('q');
  if (q) {
    const input = document.getElementById('search-input');
    if (input) input.value = q;
    filterAndRender(q);
  }
});

/* ══ КОШИК (localStorage) ════════════════════════════════════ */
function getCart()   { return JSON.parse(localStorage.getItem('dl_cart') || '[]'); }
function saveCart(c) { localStorage.setItem('dl_cart', JSON.stringify(c)); updateBadge(); }
function updateBadge() {
  const total = getCart().reduce((s, i) => s + i.qty, 0);
  const el = document.getElementById('cart-count');
  if (el) el.textContent = total;
}
function initCart() { updateBadge(); }

function addToCart(product) {
  const cart = getCart();
  const idx  = cart.findIndex(i => i.id === product.id);
  idx >= 0 ? cart[idx].qty++ : cart.push({ ...product, qty: 1 });
  saveCart(cart);
  showToast(`Додано: ${product.title}`);
}

/* ══ АДМІН-ПОСИЛАННЯ ═══════════════════════════════════════ */
async function checkAdminLink() {
  try {
    const { data: { session } } = await db.auth.getSession();
    if (session?.user?.email === ADMIN_EMAIL) {
      const link = document.getElementById('admin-link');
      if (link) link.style.display = 'inline-block';
    }
  } catch (e) {
    console.error('[DermLab Admin Check Error]:', e);
  }
}

/* ══ КАТЕГОРІЇ — динамічне меню з таблиці categories ═══════ */
let siteCategories = [];  // кеш категорій { name, slug }

async function loadCategoryNav() {
  const nav = document.querySelector('.cat-nav__inner');
  if (!nav) return;

  const { data, error } = await db
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('[DermLab] Помилка завантаження категорій:', error.message);
    // якщо не вдалось — залишаємо тільки "Всі засоби"
    siteCategories = [];
  } else {
    siteCategories = data || [];
  }

  const params      = new URLSearchParams(window.location.search);
  const activeCat   = params.get('category') || '';

  // Розбиваємо на головні категорії та їх дочірні (підкатегорії)
  const roots = siteCategories.filter(c => !c.parent_id);

  const linksHtml = [
    `<a href="index.html" class="cat-nav__link${!activeCat ? ' cat-nav__link--active' : ''}">Всі засоби</a>`,
    ...roots.map(c => {
      const children = siteCategories.filter(ch => ch.parent_id === c.id);
      const isActive = activeCat === c.slug;

      if (!children.length) {
        return `<a href="index.html?category=${encodeURIComponent(c.slug)}" class="cat-nav__link${isActive ? ' cat-nav__link--active' : ''}">${escapeHtml(c.name)}</a>`;
      }

      // Категорія має підкатегорії — рендеримо з дропдауном
      const childActive = children.some(ch => ch.slug === activeCat);
      const dropdownLinks = children.map(ch => {
        const chActive = activeCat === ch.slug;
        return `<a href="index.html?category=${encodeURIComponent(ch.slug)}" class="cat-nav__dropdown-link${chActive ? ' cat-nav__dropdown-link--active' : ''}">${escapeHtml(ch.name)}</a>`;
      }).join('');

      return `
        <div class="cat-nav__item" data-cat-item>
          <button type="button" class="cat-nav__link${(isActive || childActive) ? ' cat-nav__link--active' : ''}" data-cat-toggle>
            ${escapeHtml(c.name)}
            <svg class="cat-nav__caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="cat-nav__dropdown">
            <a href="index.html?category=${encodeURIComponent(c.slug)}" class="cat-nav__dropdown-link cat-nav__dropdown-link--all${isActive ? ' cat-nav__dropdown-link--active' : ''}">Всі — ${escapeHtml(c.name)}</a>
            ${dropdownLinks}
          </div>
        </div>`;
    })
  ].join('');

  nav.innerHTML = linksHtml;
  initCatNavToggle(nav);

  // Оновлюємо заголовок каталогу тепер, коли категорії відомі
  const titleEl = document.getElementById('catalog-title');
  if (titleEl) titleEl.textContent = getCategoryTitle();
}

/* Клік на категорію з підкатегоріями — відкриває/закриває дропдаун */
function initCatNavToggle(nav) {
  const items = nav.querySelectorAll('[data-cat-item]');

  items.forEach(item => {
    const toggle = item.querySelector('[data-cat-toggle]');
    if (!toggle) return;

    toggle.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const isOpen = item.classList.contains('cat-nav__item--open');

      // закриваємо всі інші відкриті пункти
      items.forEach(i => i.classList.remove('cat-nav__item--open'));

      if (!isOpen) item.classList.add('cat-nav__item--open');
    });
  });

  // Клік поза меню — закриває всі відкриті дропдауни
  document.addEventListener('click', () => {
    items.forEach(i => i.classList.remove('cat-nav__item--open'));
  });
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ══ ПОШУК ═══════════════════════════════════════════════════ */
let allProducts = [];  // зберігаємо всі завантажені товари для пошуку

function initSearch() {
  const input = document.getElementById('search-input');
  if (!input) return;

  let debounceTimer;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      filterAndRender(input.value.trim());
    }, 250);
  });

  // Escape — очищуємо пошук
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      input.value = '';
      filterAndRender('');
      input.blur();
    }
  });
}

function filterAndRender(query) {
  const grid  = document.getElementById('products-grid');
  const meta  = document.getElementById('catalog-meta');
  const title = document.getElementById('catalog-title');

  if (!grid) return;

  const q = query.toLowerCase();

  const filtered = q
    ? allProducts.filter(p =>
        (p.title       || '').toLowerCase().includes(q) ||
        (p.sku         || '').toLowerCase().includes(q) ||
        (p.brand       || '').toLowerCase().includes(q) ||
        (p.category    || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      )
    : allProducts;

  // Оновлюємо заголовок
  if (title) title.textContent = q ? `Результати пошуку: «${query}»` : getCategoryTitle();
  if (meta)  meta.textContent  = `${filtered.length} товар${ending(filtered.length)}`;

  grid.innerHTML = '';
  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;padding:64px 0;text-align:center;">
        <p style="font-size:32px;margin-bottom:12px;">🔍</p>
        <p style="font-size:16px;font-weight:600;color:var(--c-text-primary);margin-bottom:8px;">
          Нічого не знайдено
        </p>
        <p style="font-size:14px;color:var(--c-text-muted);">
          За запитом «${query}» товарів не знайдено. Спробуйте інший запит.
        </p>
      </div>`;
    return;
  }

  filtered.forEach(p => grid.appendChild(createCard(p)));
}

function getCategoryTitle() {
  const params = new URLSearchParams(window.location.search);
  const cat    = params.get('category') || '';
  if (!cat) return 'Всі засоби';
  const found = siteCategories.find(c => c.slug === cat);
  return found ? found.name : 'Всі засоби';
}

/* ══ ТОВАРИ ══════════════════════════════════════════════════ */
async function loadProducts() {
  const grid   = document.getElementById('products-grid');
  const loader = document.getElementById('loader');
  const errEl  = document.getElementById('error-msg');
  const meta   = document.getElementById('catalog-meta');
  const titleEl = document.getElementById('catalog-title');

  try {
    const params   = new URLSearchParams(window.location.search);
    const category = params.get('category');

    // Оновлюємо заголовок розділу
    if (titleEl) titleEl.textContent = getCategoryTitle();

    let query = db
      .from('products')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(60);

    // Фільтр по категорії якщо є
    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) throw error;

    if (loader) loader.hidden = true;

    allProducts = data || [];

    if (allProducts.length === 0) {
      if (grid) {
        grid.innerHTML = `
          <div style="grid-column:1/-1;padding:64px 0;text-align:center;">
            <p style="font-size:32px;margin-bottom:12px;">📦</p>
            <p style="font-size:16px;font-weight:600;color:var(--c-text-primary);margin-bottom:8px;">
              Товари ще не додано
            </p>
            <p style="font-size:14px;color:var(--c-text-muted);">
              У цій категорії поки немає товарів.
            </p>
          </div>`;
      }
      if (meta) meta.textContent = '0 товарів';
      return;
    }

    if (meta) meta.textContent = `${allProducts.length} товар${ending(allProducts.length)}`;
    if (grid) {
      grid.innerHTML = '';
      allProducts.forEach(p => grid.appendChild(createCard(p)));
    }

  } catch (err) {
    if (loader) loader.hidden = true;
    if (errEl)  errEl.hidden  = false;
    console.error('[DermLab] Помилка завантаження:', err.message);
  }
}

/* Відмінювання */
function ending(n) {
  const m = n % 100;
  if (m >= 11 && m <= 19) return 'ів';
  const d = n % 10;
  if (d === 1) return '';
  if (d >= 2 && d <= 4) return 'и';
  return 'ів';
}

/* ── Рендер картки ─────────────────────────────────────────── */
function createCard(p) {
  const card = document.createElement('div');
  const inStock = p.in_stock !== false;
  card.className = 'product-card' + (!inStock ? ' product-card--out' : '');

  const price    = formatPrice(p.price);
  const oldPrice = p.discount ? formatPrice(p.price / (1 - p.discount / 100)) : null;
  const tag      = !inStock    ? `<span class="product-card__tag product-card__tag--out">Немає в наявності</span>`
                 : p.discount ? `<span class="product-card__tag product-card__tag--sale">-${p.discount}%</span>`
                 : p.is_new   ? `<span class="product-card__tag product-card__tag--new">Новинка</span>`
                 : '';
  const stars = renderStars(p.rating || 0);

  card.innerHTML = `
    <div class="product-card__image-wrap">
      ${p.image_url
        ? `<img class="product-card__img" src="${p.image_url}" alt="${p.title}" loading="lazy" />`
        : `<div class="product-card__img-placeholder">
             <svg width="40" height="40" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1"><rect x="3" y="3"
               width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
               <polyline points="21 15 16 10 5 21"/></svg>
             <span>Фото скоро</span>
           </div>`
      }
      ${tag}
    </div>
    <div class="product-card__body">
      ${p.brand  ? `<p class="product-card__brand">${p.brand}</p>` : ''}
      <h3 class="product-card__name">${p.title}</h3>
      ${p.volume ? `<p class="product-card__volume">${p.volume} мл</p>` : ''}
      ${p.rating ? `
        <div class="product-card__rating">
          <div class="product-card__stars">${stars}</div>
          <span class="product-card__rating-count">(${p.rating_count || 0})</span>
        </div>` : ''}
    </div>
    <div class="product-card__footer">
      <div class="product-card__price-wrap">
        <span class="product-card__price">${price}</span>
        ${oldPrice ? `<span class="product-card__price-old">${oldPrice}</span>` : ''}
      </div>
      ${inStock
        ? `<button class="btn btn--buy" data-id="${p.id}">Купити</button>`
        : `<button class="btn btn--buy btn--buy--disabled" disabled>Немає в наявності</button>`
      }
    </div>
  `;

  if (inStock) {
    card.querySelector('.btn--buy').addEventListener('click', e => {
      e.stopPropagation();

      // Анімація "польоту" зображення товару в кошик
      const imgEl = card.querySelector('.product-card__img, .product-card__img-placeholder');
      if (typeof flyToCart === 'function') flyToCart(imgEl);

      addToCart({ id: p.id, title: p.title, price: p.price, image_url: p.image_url });
    });
  }

  card.addEventListener('click', () => {
    window.location.href = `product.html?id=${p.id}`;
  });

  return card;
}

function renderStars(rating) {
  return Array.from({ length: 5 }, (_, i) =>
    `<span class="product-card__star${i < Math.round(rating) ? ' product-card__star--on' : ''}">★</span>`
  ).join('');
}

function formatPrice(n) {
  return Number(n).toLocaleString('uk-UA', { minimumFractionDigits: 0 }) + ' ₴';
}

/* ══ ІНГРЕДІЄНТИ (секція "Наш підхід") ══════════════════════ */
async function loadIngredients() {
  const grid = document.getElementById('ingredients-grid');
  if (!grid) return;

  const { data, error } = await db
    .from('ingredients')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('[DermLab] Помилка завантаження інгредієнтів:', error.message);
    return;
  }

  if (!data || data.length === 0) {
    grid.closest('.ingredients')?.style.setProperty('display', 'none');
    return;
  }

  grid.innerHTML = data.map(i => `
    <div class="ingr-card">
      <span class="ingr-card__symbol">${escapeHtml(i.symbol)}</span>
      <h3 class="ingr-card__name">${escapeHtml(i.name)}</h3>
      <p class="ingr-card__desc">${escapeHtml(i.description)}</p>
    </div>
  `).join('');
}

function showToast(msg) {
  document.querySelectorAll('.dl-toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'dl-toast';
  t.textContent = msg;
  Object.assign(t.style, {
    position: 'fixed', bottom: '28px', right: '28px',
    background: '#1E2025', color: '#F4EFE4', border: '1px solid rgba(233,224,204,0.16)',
    padding: '12px 20px', borderRadius: '8px',
    fontFamily: 'var(--f-sans)', fontSize: '13.5px', fontWeight: '500',
    boxShadow: '0 8px 24px rgba(0,0,0,.18)',
    zIndex: '9999', opacity: '0',
    transition: 'opacity .22s ease',
    maxWidth: '320px', lineHeight: '1.4',
  });
  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; });
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 250);
  }, 2800);
}
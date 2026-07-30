// ─────────────────────────────────────────────────────────────
//  product.js  —  DermLab · сторінка окремого товару
//  Використовує: db (з supabase.js), localStorage 'dl_cart'
// ─────────────────────────────────────────────────────────────

(async function () {
  const container = document.getElementById('product-container');
  const loader    = document.getElementById('product-loader');

  // 1. ID з URL
  const productId = new URLSearchParams(window.location.search).get('id');
  if (!productId) {
    loader.textContent = 'Товар не знайдено (відсутній ID у адресному рядку).';
    return;
  }

  try {
    // 2. Запит до Supabase через db
    const { data: product, error } = await db
      .from('products')
      .select('*')
      .eq('id', productId)
      .single();

    if (error) throw error;
    if (!product) {
      loader.textContent = 'Товар не знайдено в базі даних.';
      return;
    }

    // 3. Заголовок вкладки
    document.title = `${product.title} — DermLab`;

    // 4. Ціна зі знижкою
    const price    = Number(product.price);
    const oldPrice = product.discount
      ? Math.round(price / (1 - product.discount / 100))
      : null;

    const oldPriceHtml = oldPrice
      ? `<span class="product-view__price-old">${oldPrice.toLocaleString('uk-UA')} ₴</span>`
      : '';

    const inStock = product.in_stock !== false;
    const stockBadgeHtml = inStock
      ? ''
      : `<span class="product-view__stock-badge product-view__stock-badge--out">Немає в наявності</span>`;

    // 5. Рендер
    loader.remove();
    container.innerHTML = `
      <div class="product-view">
        <div class="product-view__gallery">
          ${product.image_url
            ? `<img class="product-view__img" src="${product.image_url}" alt="${product.title}" />`
            : `<div style="height:300px;display:flex;align-items:center;justify-content:center;color:#ccc;">
                 <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                   <rect x="3" y="3" width="18" height="18" rx="2"/>
                   <circle cx="8.5" cy="8.5" r="1.5"/>
                   <polyline points="21 15 16 10 5 21"/>
                 </svg>
               </div>`
          }
        </div>

        <div class="product-view__info">
          ${product.brand    ? `<p class="product-view__brand">${product.brand}</p>` : ''}
          ${product.category ? `<p class="product-view__category">${product.category}</p>` : ''}
          <h1 class="product-view__title">${product.title}</h1>

          ${stockBadgeHtml}

          <p class="product-view__price">
            ${price.toLocaleString('uk-UA')} ₴
            ${oldPriceHtml}
          </p>

          <div class="product-view__actions">
            ${inStock ? `
            <button class="btn-buy-main" id="buy-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
              Додати до кошика
            </button>` : `
            <button class="btn-buy-main btn-buy-main--disabled" disabled>
              Немає в наявності
            </button>`}
            <a href="index.html" class="btn-back">← Каталог</a>
          </div>

          ${product.description ? `
            <div class="product-view__description">
              <p>${product.description}</p>
            </div>` : ''}
        </div>
      </div>

      <section class="reviews-section" id="reviews-section">
        <div class="reviews-header">
          <h2 class="reviews-title">Відгуки покупців</h2>
          <div class="reviews-summary" id="reviews-summary">Завантаження…</div>
        </div>

        <div class="review-form-wrap" id="review-form-wrap">
          <!-- форма або запрошення увійти — підставляється JS -->
        </div>

        <div class="reviews-list" id="reviews-list">
          <!-- відгуки підставляються JS -->
        </div>
      </section>`;

    // 6. Кнопка «Додати до кошика»
    document.getElementById('buy-btn')?.addEventListener('click', () => {

      // Анімація "польоту" зображення товару в кошик
      const imgEl = document.querySelector('.product-view__img')
                 || document.querySelector('.product-view__gallery > div');
      if (typeof flyToCart === 'function') flyToCart(imgEl);

      // Використовуємо спільні функції з cart.js (getCart/saveCart),
      // щоб бейдж кошика у шапці оновлювався одразу ← ФІКС
      const cart    = typeof getCart === 'function' ? getCart() : JSON.parse(localStorage.getItem('dl_cart') || '[]');
      const existing = cart.find(i => i.id === product.id);

      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({
          id:        product.id,
          title:     product.title,
          price:     product.price,
          image_url: product.image_url || null,
          brand:     product.brand || null,
          qty:       1,
        });
      }

      if (typeof saveCart === 'function') {
        saveCart(cart);
      } else {
        localStorage.setItem('dl_cart', JSON.stringify(cart));
      }

      // Візуальний фідбек
      const btn = document.getElementById('buy-btn');
      btn.classList.add('added');
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        Додано!`;
      setTimeout(() => {
        btn.classList.remove('added');
        btn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
          Додати до кошика`;
      }, 2000);

      showToast(`«${product.title}» додано до кошика`);
    });

    // 7. Відгуки
    initReviews(product.id);

  } catch (err) {
    console.error('[DermLab Product Error]:', err.message);
    if (loader) {
      loader.innerHTML = `<span style="color:#DC2626">Помилка завантаження: ${err.message}</span>`;
    }
  }
})();

/* ── Toast ── */
function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'dl-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; });
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 250);
  }, 2800);
}

/* ══════════════════════════════════════════════════════════
   ВІДГУКИ
══════════════════════════════════════════════════════════ */

function escReview(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function starsHtml(rating, interactive = false) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    const on = i <= Math.round(rating);
    html += interactive
      ? `<button type="button" class="review-star-btn${on ? ' on' : ''}" data-value="${i}">★</button>`
      : `<span class="review-star${on ? ' on' : ''}">★</span>`;
  }
  return html;
}

async function initReviews(productId) {
  const listEl    = document.getElementById('reviews-list');
  const summaryEl = document.getElementById('reviews-summary');
  const formWrap  = document.getElementById('review-form-wrap');

  // Хто зараз залогінений (для форми і для кнопки видалення "своїх" відгуків)
  let currentUser = null;
  try {
    const { data: { user } } = await db.auth.getUser();
    currentUser = user || null;
  } catch { /* ігноруємо — просто без форми */ }

  await loadAndRenderReviews(productId, currentUser);
  renderReviewForm(productId, currentUser);
}

async function loadAndRenderReviews(productId, currentUser) {
  const listEl    = document.getElementById('reviews-list');
  const summaryEl = document.getElementById('reviews-summary');

  const { data: reviews, error } = await db
    .from('reviews')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[DermLab Reviews] Помилка завантаження:', error.message);
    summaryEl.textContent = '';
    listEl.innerHTML = `<p style="color:#DC2626;font-size:14px;">Не вдалося завантажити відгуки.</p>`;
    return;
  }

  if (!reviews || reviews.length === 0) {
    summaryEl.textContent = 'Ще немає жодного відгуку — будьте першим!';
    listEl.innerHTML = '';
    return;
  }

  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  summaryEl.innerHTML = `
    <span class="reviews-summary__stars">${starsHtml(avg)}</span>
    <span class="reviews-summary__avg">${avg.toFixed(1)}</span>
    <span class="reviews-summary__count">· ${reviews.length} відгук${reviewEnding(reviews.length)}</span>
  `;

  listEl.innerHTML = reviews.map(r => {
    const date = new Date(r.created_at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
    const isOwn = currentUser && r.user_id === currentUser.id;
    return `
      <div class="review-card" data-id="${r.id}">
        <div class="review-card__head">
          <span class="review-card__author">${escReview(r.author_name)}</span>
          <span class="review-card__date">${date}</span>
        </div>
        <div class="review-card__stars">${starsHtml(r.rating)}</div>
        <p class="review-card__text">${escReview(r.comment)}</p>
        ${isOwn ? `<button type="button" class="review-card__delete" data-id="${r.id}">Видалити</button>` : ''}
      </div>`;
  }).join('');

  listEl.querySelectorAll('.review-card__delete').forEach(btn => {
    btn.addEventListener('click', () => deleteReview(btn.dataset.id, productId, currentUser));
  });
}

function reviewEnding(n) {
  const m = n % 100;
  if (m >= 11 && m <= 19) return 'ів';
  const d = n % 10;
  if (d === 1) return '';
  if (d >= 2 && d <= 4) return 'и';
  return 'ів';
}

function renderReviewForm(productId, currentUser) {
  const wrap = document.getElementById('review-form-wrap');

  if (!currentUser) {
    wrap.innerHTML = `
      <div class="review-login-prompt">
        <a href="login.html">Увійдіть</a>, щоб залишити відгук про цей товар.
      </div>`;
    return;
  }

  wrap.innerHTML = `
    <form class="review-form" id="review-form">
      <p class="review-form__label">Ваша оцінка</p>
      <div class="review-star-input" id="review-star-input">${starsHtml(0, true)}</div>
      <textarea class="review-form__textarea" id="review-comment" placeholder="Напишіть, що вам сподобалось або не сподобалось у цьому засобі…" rows="3" maxlength="1000"></textarea>
      <button type="submit" class="btn-buy-main review-form__submit" id="review-submit-btn">Залишити відгук</button>
    </form>`;

  let selectedRating = 0;
  const starInput = document.getElementById('review-star-input');
  starInput.querySelectorAll('.review-star-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedRating = Number(btn.dataset.value);
      starInput.querySelectorAll('.review-star-btn').forEach(b => {
        b.classList.toggle('on', Number(b.dataset.value) <= selectedRating);
      });
    });
  });

  document.getElementById('review-form').addEventListener('submit', async e => {
    e.preventDefault();

    const comment = document.getElementById('review-comment').value.trim();
    if (selectedRating === 0) {
      showToast('Оберіть оцінку від 1 до 5 зірок');
      return;
    }
    if (!comment) {
      showToast('Напишіть текст відгуку');
      return;
    }

    const submitBtn = document.getElementById('review-submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Надсилання…';

    try {
      // Ім'я автора — з профілю, або з email якщо ім'я не вказане
      let authorName = currentUser.email || 'Покупець';
      try {
        const { data: profile } = await db
          .from('profiles')
          .select('full_name')
          .eq('id', currentUser.id)
          .maybeSingle();
        if (profile?.full_name) authorName = profile.full_name;
      } catch { /* лишаємо email як запасний варіант */ }

      const { error } = await db.from('reviews').insert([{
        product_id:  productId,
        user_id:     currentUser.id,
        author_name: authorName,
        rating:      selectedRating,
        comment,
      }]);

      if (error) throw error;

      showToast('Дякуємо за відгук!');
      await loadAndRenderReviews(productId, currentUser);
      renderReviewForm(productId, currentUser);

    } catch (err) {
      console.error('[DermLab Reviews] Помилка збереження:', err.message);
      showToast('Не вдалося зберегти відгук. Спробуйте ще раз.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Залишити відгук';
    }
  });
}

async function deleteReview(id, productId, currentUser) {
  if (!confirm('Видалити ваш відгук?')) return;
  const { error } = await db.from('reviews').delete().eq('id', id);
  if (error) {
    showToast('Не вдалося видалити відгук.');
    return;
  }
  showToast('Відгук видалено');
  await loadAndRenderReviews(productId, currentUser);
}
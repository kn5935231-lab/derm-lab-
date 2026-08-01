// ─────────────────────────────────────────────────────────────
//  cart.js  —  DermLab · спільна логіка кошика
//  Підключається на ВСІХ сторінках де потрібен кошик:
//  index.html, product.html, cart.html, checkout.html
// ─────────────────────────────────────────────────────────────

const CART_KEY      = 'dl_cart';
const FREE_SHIPPING = 1500;
const SHIPPING_COST = 99;

/* ══ БАЗОВІ ОПЕРАЦІЇ ══════════════════════════════════════════ */

/** Повертає масив товарів з localStorage */
function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

/** Зберігає масив товарів і оновлює бейдж */
function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

/** Очищує кошик повністю */
function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadge();
}

/* ══ ОПЕРАЦІЇ З ТОВАРАМИ ══════════════════════════════════════ */

/**
 * Додає товар до кошика або збільшує кількість на 1
 * @param {{ id, title, price, image_url?, brand? }} product
 */
function addToCart(product) {
  const cart = getCart();
  const idx  = cart.findIndex(i => i.id === product.id);

  if (idx >= 0) {
    cart[idx].qty += 1;
  } else {
    cart.push({
      id:        product.id,
      title:     product.title,
      price:     Number(product.price),
      image_url: product.image_url || null,
      brand:     product.brand     || null,
      qty:       1,
    });
  }

  saveCart(cart);
  showCartToast(`Додано: ${product.title}`);
}

/**
 * Змінює кількість товару (+1 / -1)
 * При qty < 1 — видаляє товар
 * @param {string|number} id
 * @param {number} delta — +1 або -1
 */
function changeCartQty(id, delta) {
  const cart = getCart();
  const idx  = cart.findIndex(i => i.id === id);
  if (idx < 0) return;

  cart[idx].qty = cart[idx].qty + delta;

  if (cart[idx].qty < 1) {
    cart.splice(idx, 1);
  }

  saveCart(cart);
}

/**
 * Видаляє товар з кошика за id
 * @param {string|number} id
 */
function removeFromCart(id) {
  saveCart(getCart().filter(i => i.id !== id));
}

/* ══ ПІДРАХУНКИ ═══════════════════════════════════════════════ */

/** Загальна кількість одиниць товарів у кошику */
function getCartCount() {
  return getCart().reduce((sum, i) => sum + i.qty, 0);
}

/** Сума товарів без доставки */
function getCartSubtotal() {
  return getCart().reduce((sum, i) => sum + i.price * i.qty, 0);
}

/** Вартість доставки (0 якщо >= FREE_SHIPPING) */
function getShippingCost() {
  return getCartSubtotal() >= FREE_SHIPPING ? 0 : SHIPPING_COST;
}

/** Фінальна сума замовлення */
function getCartTotal() {
  return getCartSubtotal() + getShippingCost();
}

/** Скільки залишилось до безкоштовної доставки */
function getShippingLeft() {
  return Math.max(FREE_SHIPPING - getCartSubtotal(), 0);
}

/* ══ UI — БЕЙДЖ ══════════════════════════════════════════════ */

/** Оновлює лічильник кошика у шапці (id="cart-count") */
function updateCartBadge() {
  const count = getCartCount();
  const el    = document.getElementById('cart-count');
  if (!el) return;

  el.textContent = count;

  // Показуємо бейдж тільки якщо є товари
  el.style.display = count > 0 ? '' : 'none';
}

/* ══ UI — TOAST ═══════════════════════════════════════════════ */

/**
 * Показує спливне повідомлення знизу праворуч
 * @param {string} msg
 * @param {'default'|'success'|'error'} [type]
 */
function showCartToast(msg, type = 'default') {
  // Видаляємо попередній тост якщо ще є
  document.querySelectorAll('.dl-toast').forEach(t => t.remove());

  const t = document.createElement('div');
  t.className = 'dl-toast';
  t.textContent = msg;

  const colors = {
    default: '#1a1a1a',
    success: '#15803d',
    error:   '#dc2626',
  };

  Object.assign(t.style, {
    position:   'fixed',
    bottom:     '28px',
    right:      '28px',
    background: colors[type] || colors.default,
    color:      '#fff',
    padding:    '12px 20px',
    borderRadius: '8px',
    fontFamily: 'var(--f-sans, "DM Sans", sans-serif)',
    fontSize:   '13.5px',
    fontWeight: '500',
    boxShadow:  '0 8px 24px rgba(0,0,0,.18)',
    zIndex:     '9999',
    opacity:    '0',
    transition: 'opacity .22s ease',
    maxWidth:   '320px',
    lineHeight: '1.4',
  });

  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; });

  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 250);
  }, 2800);
}

/* ══ АНІМАЦІЯ "ПОЛІТ ТОВАРУ В КОШИК" ═══════════════════════════ */

/** Одноразово інʼєктуємо стилі для анімації та бампу іконки кошика */
(function injectFlyCartStyles() {
  if (document.getElementById('dl-fly-cart-style')) return;
  const s = document.createElement('style');
  s.id = 'dl-fly-cart-style';
  s.textContent = `
    @keyframes dlCartBounce {
      0%   { transform: scale(1); }
      35%  { transform: scale(1.28); }
      60%  { transform: scale(0.9); }
      100% { transform: scale(1); }
    }
    .dl-cart-bounce { animation: dlCartBounce .4s ease; }
    .dl-fly-cart-item {
      position: fixed;
      z-index: 9998;
      pointer-events: none;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,.28);
      transition:
        left   .6s cubic-bezier(.5,-0.35,.4,1.4),
        top    .6s cubic-bezier(.5,-0.35,.4,1.4),
        width  .55s ease,
        height .55s ease,
        opacity .5s ease .15s,
        transform .6s cubic-bezier(.5,-0.35,.4,1.4);
    }
  `;
  document.head.appendChild(s);
})();

/**
 * Плавно "перелітає" клон елемента (картинки товару) до іконки кошика.
 * @param {HTMLElement} sourceEl — елемент-зображення (або плейсхолдер), з якого летимо
 */
function flyToCart(sourceEl) {
  const cartBtn = document.getElementById('cart-btn');
  if (!cartBtn) return;

  // Якщо немає з чого летіти (нема картинки) — просто "бампаємо" іконку кошика
  if (!sourceEl) { bounceCartIcon(); return; }

  const startRect = sourceEl.getBoundingClientRect();
  const endRect   = cartBtn.getBoundingClientRect();

  // Не літаємо, якщо елемент невидимий (0×0) — просто бампаємо
  if (startRect.width === 0 || startRect.height === 0) { bounceCartIcon(); return; }

  const clone = sourceEl.cloneNode(true);
  clone.className = (clone.className || '') + ' dl-fly-cart-item';
  Object.assign(clone.style, {
    left:   startRect.left + 'px',
    top:    startRect.top  + 'px',
    width:  startRect.width  + 'px',
    height: startRect.height + 'px',
    margin: '0',
    opacity: '1',
    transform: 'rotate(0deg)',
  });
  document.body.appendChild(clone);

  // Запускаємо перехід у наступному кадрі (щоб transition спрацював)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      clone.style.left   = (endRect.left + endRect.width  / 2 - 12) + 'px';
      clone.style.top    = (endRect.top  + endRect.height / 2 - 12) + 'px';
      clone.style.width  = '24px';
      clone.style.height = '24px';
      clone.style.opacity = '0.15';
      clone.style.transform = 'rotate(25deg)';
    });
  });

  setTimeout(() => {
    clone.remove();
    bounceCartIcon();
  }, 620);
}

/** Короткий "бамп" іконки кошика (коли товар "долітає") */
function bounceCartIcon() {
  const cartBtn = document.getElementById('cart-btn');
  if (!cartBtn) return;
  cartBtn.classList.remove('dl-cart-bounce');
  // force reflow, щоб анімація перезапустилась навіть при швидких кліках
  void cartBtn.offsetWidth;
  cartBtn.classList.add('dl-cart-bounce');
  setTimeout(() => cartBtn.classList.remove('dl-cart-bounce'), 420);
}

/* ══ ФОРМАТУВАННЯ ═════════════════════════════════════════════ */

/**
 * Форматує число як ціну у гривнях
 * @param {number} n
 * @returns {string} напр. "1 250 ₴"
 */
function formatCartPrice(n) {
  return Number(n).toLocaleString('uk-UA', { minimumFractionDigits: 0 }) + ' ₴';
}

/* ══ ІНІЦІАЛІЗАЦІЯ ════════════════════════════════════════════ */

/**
 * Викликати на кожній сторінці де є шапка з бейджем.
 * app.js і product.js вже мають свій initCart/updateBadge —
 * цей файл уніфікує логіку, але не ламає старий код.
 */
function initCartBadge() {
  updateCartBadge();
}

// Автоматично оновлюємо бейдж при завантаженні сторінки
document.addEventListener('DOMContentLoaded', initCartBadge);

// ─────────────────────────────────────────────────────────────
//  Експортуємо глобально (без модулів, бо проєкт без bundler)
// ─────────────────────────────────────────────────────────────
window.DermCart = {
  // Дані
  getCart,
  saveCart,
  clearCart,

  // Операції
  addToCart,
  changeCartQty,
  removeFromCart,

  // Підрахунки
  getCartCount,
  getCartSubtotal,
  getShippingCost,
  getCartTotal,
  getShippingLeft,

  // UI
  updateCartBadge,
  showCartToast,
  formatCartPrice,

  // Константи
  FREE_SHIPPING,
  SHIPPING_COST,
};
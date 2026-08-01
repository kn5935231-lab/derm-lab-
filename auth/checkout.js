// ─────────────────────────────────────────────────────────────
//  checkout.js  —  DermLab · оформлення замовлення
//  Фікси: user_id у замовленні, редірект на order-success,
//         валідація телефону, блокування подвійного сабміту
// ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {

  const totalEl   = document.getElementById('checkout-total');
  const submitBtn = document.getElementById('submit-order-btn');

  /* ── 1. Перевірка авторизації ─────────────────────────────── */
  const { data: { user }, error: authError } = await db.auth.getUser();

  if (!user || authError) {
    // Не залогінений — кидаємо на логін, повернемось після входу
    window.location.href = 'login.html';
    return;
  }

  /* ── 2. Перевірка кошика ──────────────────────────────────── */
  let cart;
  try {
    cart = JSON.parse(localStorage.getItem('dl_cart') || '[]');
  } catch {
    cart = [];
  }

  if (cart.length === 0) {
    showToast('Ваш кошик порожній!', 'error');
    setTimeout(() => { window.location.href = 'index.html'; }, 1500);
    return;
  }

  /* ── 3. Підрахунок суми ───────────────────────────────────── */
  const FREE_SHIPPING = 1500;
  const SHIPPING_COST = 99;

  const subtotal    = cart.reduce((sum, item) => sum + (Number(item.price) * item.qty), 0);
  const shipping    = subtotal >= FREE_SHIPPING ? 0 : SHIPPING_COST;
  const finalPrice  = subtotal + shipping;

  if (totalEl) {
    totalEl.textContent = finalPrice.toLocaleString('uk-UA') + ' ₴';
  }

  /* ── 4. Оновлюємо рядок доставки якщо є ─────────────────── */
  const shippingEl = document.getElementById('checkout-shipping');
  if (shippingEl) {
    shippingEl.textContent = shipping === 0 ? 'Безкоштовно' : SHIPPING_COST + ' ₴';
  }

  const subtotalEl = document.getElementById('checkout-subtotal');
  if (subtotalEl) {
    subtotalEl.textContent = subtotal.toLocaleString('uk-UA') + ' ₴';
  }

  /* ── 5. Підставляємо email користувача якщо є поле ───────── */
  const emailField = document.getElementById('client-email');
  if (emailField && user.email) {
    emailField.value = user.email;
  }

  /* ── 6. Обробник кнопки "Підтвердити замовлення" ─────────── */
  if (!submitBtn) return;

  submitBtn.addEventListener('click', async () => {

    /* Валідація полів */
    const name    = document.getElementById('client-name')?.value.trim();
    const phone   = document.getElementById('client-phone')?.value.trim();
    const address = document.getElementById('client-address')?.value.trim();

    if (!name) {
      showFieldError('client-name', "Введіть ваше ім'я");
      return;
    }
    if (!phone || phone.length < 10) {
      showFieldError('client-phone', 'Введіть коректний номер телефону');
      return;
    }
    if (!address) {
      showFieldError('client-address', 'Вкажіть адресу доставки');
      return;
    }

    /* Блокуємо кнопку від повторного натискання */
    submitBtn.disabled     = true;
    submitBtn.textContent  = 'Обробка замовлення…';

    try {

      /* ── Фінальна перевірка наявності товарів перед оформленням ── */
      const cartIds = cart.map(i => i.id);
      const { data: freshProducts, error: stockError } = await db
        .from('products')
        .select('id, title, in_stock')
        .in('id', cartIds);

      if (stockError) throw stockError;

      const outOfStock = (freshProducts || []).filter(p => p.in_stock === false);
      if (outOfStock.length > 0) {
        const names = outOfStock.map(p => p.title).join(', ');
        showToast(`Немає в наявності: ${names}. Видаліть товар з кошика.`, 'error');
        submitBtn.disabled    = false;
        submitBtn.textContent = 'Підтвердити замовлення';
        return;
      }

      /* ── Записуємо замовлення в Supabase ── */
      const orderPayload = {
        user_id:          user.id,           // ← ФІКС: прив'язуємо до юзера
        customer_name:    name,
        customer_phone:   phone,
        customer_email:   user.email || null,
        delivery_address: address,
        items:            cart,              // масив { id, title, price, qty, ... }
        subtotal:         subtotal,
        shipping_cost:    shipping,
        total_price:      finalPrice,
        status:           'Новий',
        payment_method:   'Накладений платіж',
      };

      const { data: order, error } = await db
        .from('orders')
        .insert([orderPayload])
        .select()           // повертаємо створений запис (щоб мати order.id)
        .single();

      if (error) throw error;

      /* ── Успіх: очищуємо кошик і переходимо на success-сторінку ── */
      localStorage.removeItem('dl_cart');

      // Передаємо номер замовлення на сторінку підтвердження
      const orderId = order?.id || '';
      window.location.href = `order-success.html?order=${orderId}`;

    } catch (err) {
      console.error('[DermLab Order Error]:', err.message);

      // Розрізняємо типи помилок
      let msg = 'Помилка при оформленні замовлення. Спробуйте ще раз.';

      if (err.message?.includes('network') || err.message?.includes('fetch')) {
        msg = 'Немає з\'єднання з інтернетом. Перевірте мережу і спробуйте ще раз.';
      } else if (err.message?.includes('JWT')) {
        msg = 'Сесія закінчилась. Будь ласка, увійдіть знову.';
        setTimeout(() => { window.location.href = 'login.html'; }, 2000);
      }

      showToast(msg, 'error');

      submitBtn.disabled    = false;
      submitBtn.textContent = 'Підтвердити замовлення';
    }
  });

  /* ── Знімаємо помилку при фокусі на полі ─────────────────── */
  ['client-name', 'client-phone', 'client-address'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => clearFieldError(id));
  });

});

/* ══ ДОПОМІЖНІ ФУНКЦІЇ ════════════════════════════════════════ */

/**
 * Підсвічує поле червоним і показує текст помилки під ним
 * Потребує наявності елемента #${id}-error поряд з полем (або створює його)
 */
function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (!field) return;

  field.style.borderColor = '#dc2626';
  field.style.boxShadow   = '0 0 0 3px rgba(220,38,38,.1)';

  let errEl = document.getElementById(fieldId + '-error');
  if (!errEl) {
    errEl = document.createElement('p');
    errEl.id = fieldId + '-error';
    Object.assign(errEl.style, {
      color:     '#dc2626',
      fontSize:  '12px',
      marginTop: '4px',
      fontFamily: 'var(--f-sans, "DM Sans", sans-serif)',
    });
    field.parentNode.insertBefore(errEl, field.nextSibling);
  }

  errEl.textContent = message;
  field.focus();
}

/** Знімає підсвічування помилки з поля */
function clearFieldError(fieldId) {
  const field = document.getElementById(fieldId);
  if (field) {
    field.style.borderColor = '';
    field.style.boxShadow   = '';
  }
  const errEl = document.getElementById(fieldId + '-error');
  if (errEl) errEl.remove();
}

/** Toast-повідомлення */
function showToast(msg, type = 'default') {
  document.querySelectorAll('.dl-toast').forEach(t => t.remove());

  const colors = { default: '#1a1a1a', success: '#15803d', error: '#dc2626' };

  const t = document.createElement('div');
  t.className = 'dl-toast';
  t.textContent = msg;

  Object.assign(t.style, {
    position:     'fixed',
    bottom:       '28px',
    right:        '28px',
    background:   colors[type] || colors.default,
    color:        '#fff',
    padding:      '12px 20px',
    borderRadius: '8px',
    fontFamily:   'var(--f-sans, "DM Sans", sans-serif)',
    fontSize:     '13.5px',
    fontWeight:   '500',
    boxShadow:    '0 8px 24px rgba(0,0,0,.18)',
    zIndex:       '9999',
    opacity:      '0',
    transition:   'opacity .22s ease',
    maxWidth:     '320px',
    lineHeight:   '1.4',
  });

  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; });
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 250);
  }, 2800);
}
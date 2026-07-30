// ─────────────────────────────────────────────────────────────
//  auth.js  —  DermLab · логіка авторизації
//  Підключається до register.html і login.html
//  Використовує клієнт `db` з supabase.js
// ─────────────────────────────────────────────────────────────

// Якщо юзер вже залогінений на login.html — кидаємо на профіль
(async () => {
  if (document.getElementById('login-form')) {
    const { data: { user } } = await db.auth.getUser();
    if (user) window.location.replace('profile.html');
  }
})();

document.addEventListener('DOMContentLoaded', () => {

  // Визначаємо на якій сторінці знаходимось
  const isRegister = !!document.getElementById('register-form');
  const isLogin    = !!document.getElementById('login-form');

  if (isRegister) initRegister();
  if (isLogin)    initLogin();

  // Кнопка показу/приховання пароля (є на обох сторінках)
  initPasswordToggle();
});

/* ══ РЕЄСТРАЦІЯ ══════════════════════════════════════════════ */
function initRegister() {

  const btn        = document.getElementById('register-btn');
  const btnText    = document.getElementById('register-btn-text');
  const spinner    = document.getElementById('register-spinner');
  const passInput  = document.getElementById('password');

  // Індикатор сили пароля при введенні
  passInput?.addEventListener('input', () => {
    checkPasswordStrength(passInput.value);
  });

  btn.addEventListener('click', async () => {
    const name     = document.getElementById('full-name')?.value.trim();
    const phone    = document.getElementById('phone')?.value.trim();
    const email    = document.getElementById('email')?.value.trim();
    const password = document.getElementById('password')?.value;
    const agreed   = document.getElementById('agree')?.checked;

    // ── Валідація ──────────────────────────────────────────
    if (!name) {
      showError("Будь ласка, вкажіть ваше ім'я.");
      document.getElementById('full-name').focus();
      return;
    }
    if (!email || !email.includes('@')) {
      showError('Введіть коректний email.');
      document.getElementById('email').focus();
      return;
    }
    if (!password || password.length < 6) {
      showError('Пароль має бути не менше 6 символів.');
      document.getElementById('password').focus();
      return;
    }
    if (!agreed) {
      showError('Погодьтесь з умовами використання, щоб продовжити.');
      return;
    }

    // ── Лоадер ────────────────────────────────────────────
    setLoading(btn, btnText, spinner, true);
    hideAlerts();

    try {
      // ── 1. Реєстрація через Supabase Auth ────────────────
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            phone:     phone || null,
          }
        }
      });

      if (error) throw error;

      // ── 2. Записуємо профіль у таблицю profiles ──────────
      if (data.user) {
        const { error: profileError } = await db
          .from('profiles')
          .upsert({
            id:         data.user.id,
            full_name:  name,
            phone:      phone || null,
            role:       'buyer',
          });

        if (profileError) {
          console.warn('[DermLab] Профіль не збережено:', profileError.message);
        }
      }

      // ── 3. Успіх ─────────────────────────────────────────
      showSuccess(
        data.user?.identities?.length === 0
          ? 'Цей email вже зареєстровано. Перевірте папку вхідних.'
          : 'Акаунт створено! Перевірте email для підтвердження.'
      );

      // Очищуємо форму
      ['full-name','phone','email','password'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.getElementById('agree').checked = false;
      resetPasswordStrength();

    } catch (err) {
      showError(translateAuthError(err.message));
      console.error('[DermLab] Помилка реєстрації:', err.message);
    } finally {
      setLoading(btn, btnText, spinner, false);
    }
  });
}

/* ══ ВХІД ════════════════════════════════════════════════════ */
function initLogin() {

  const btn     = document.getElementById('login-btn');
  const btnText = document.getElementById('login-btn-text');
  const spinner = document.getElementById('login-spinner');

  // Enter у полях — запускає вхід
  ['email','password'].forEach(id => {
    document.getElementById(id)?.addEventListener('keydown', e => {
      if (e.key === 'Enter') btn.click();
    });
  });

  btn.addEventListener('click', async () => {
    const email    = document.getElementById('email')?.value.trim();
    const password = document.getElementById('password')?.value;

    // ── Валідація ──────────────────────────────────────────
    if (!email || !email.includes('@')) {
      showError('Введіть коректний email.');
      document.getElementById('email').focus();
      return;
    }
    if (!password) {
      showError('Введіть пароль.');
      document.getElementById('password').focus();
      return;
    }

    // ── Лоадер ────────────────────────────────────────────
    setLoading(btn, btnText, spinner, true);
    hideAlerts();

    try {
      // ── Вхід через Supabase Auth ──────────────────────────
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // ── Успіх → редірект на профіль ──────────────────────
      showSuccess('Вхід успішний! Перенаправляємо…');

      setTimeout(() => {
        window.location.href = 'profile.html'; // ← змінено з index.html
      }, 1200);

    } catch (err) {
      showError(translateAuthError(err.message));
      console.error('[DermLab] Помилка входу:', err.message);
      setLoading(btn, btnText, spinner, false);
    }
  });
}

/* ══ ДОПОМІЖНІ ФУНКЦІЇ ═══════════════════════════════════════ */

/* Показати/приховати пароль */
function initPasswordToggle() {
  const toggle = document.getElementById('toggle-pass');
  const input  = document.getElementById('password');
  const icon   = document.getElementById('eye-icon');
  if (!toggle || !input) return;

  const eyeOpen   = `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`;
  const eyeClosed = `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`;

  toggle.addEventListener('click', () => {
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    icon.innerHTML = isHidden ? eyeClosed : eyeOpen;
  });
}

/* Лоадер у кнопці */
function setLoading(btn, textEl, spinnerEl, isLoading) {
  btn.disabled             = isLoading;
  textEl.style.opacity     = isLoading ? '0.5' : '1';
  spinnerEl.hidden         = !isLoading;
  btn.style.pointerEvents  = isLoading ? 'none' : '';
}

/* Сповіщення */
function showSuccess(msg) {
  const el   = document.getElementById('success-msg');
  const text = document.getElementById('success-text');
  if (!el) return;
  el.hidden  = false;
  if (text) text.textContent = msg;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function showError(msg) {
  const el   = document.getElementById('error-msg');
  const text = document.getElementById('error-text');
  if (!el) return;
  el.hidden  = false;
  if (text) text.textContent = msg;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function hideAlerts() {
  ['success-msg','error-msg'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  });
}

/* Індикатор сили пароля */
function checkPasswordStrength(val) {
  const wrap = document.getElementById('pass-strength');
  const label = document.getElementById('pass-label');
  if (!wrap || !label) return;

  if (!val) {
    wrap.className = 'password-strength';
    label.textContent = '';
    return;
  }

  let score = 0;
  if (val.length >= 8)               score++;
  if (/[A-Z]/.test(val))             score++;
  if (/[0-9]/.test(val))             score++;
  if (/[^A-Za-z0-9]/.test(val))      score++;

  if (val.length < 6) {
    wrap.className = 'password-strength pass-weak';
    label.textContent = 'Слабкий';
  } else if (score <= 2) {
    wrap.className = 'password-strength pass-medium';
    label.textContent = 'Середній';
  } else {
    wrap.className = 'password-strength pass-strong';
    label.textContent = 'Надійний';
  }
}

function resetPasswordStrength() {
  const wrap  = document.getElementById('pass-strength');
  const label = document.getElementById('pass-label');
  if (wrap)  wrap.className = 'password-strength';
  if (label) label.textContent = '';
}

/* Переклад помилок Supabase → українська */
function translateAuthError(msg) {
  if (!msg) return 'Невідома помилка. Спробуйте ще раз.';
  const m = msg.toLowerCase();

  if (m.includes('invalid login credentials') || m.includes('invalid credentials'))
    return 'Невірний email або пароль. Перевірте дані та спробуйте ще раз.';
  if (m.includes('email not confirmed'))
    return 'Email не підтверджений. Перевірте вашу пошту.';
  if (m.includes('user already registered'))
    return 'Цей email вже зареєстровано. Спробуйте увійти.';
  if (m.includes('password should be at least'))
    return 'Пароль має бути не менше 6 символів.';
  if (m.includes('unable to validate email'))
    return 'Невірний формат email.';
  if (m.includes('email rate limit exceeded'))
    return 'Забагато спроб. Зачекайте кілька хвилин і спробуйте ще раз.';
  if (m.includes('network') || m.includes('fetch'))
    return 'Помилка мережі. Перевірте інтернет-з\'єднання.';

  return 'Сталась помилка: ' + msg;
}
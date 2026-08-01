// ─────────────────────────────────────────────────────────────
//  chat-widget.js  —  DermLab · чат підтримки (клієнтський)
//  Підключати на ВСІХ сторінках перед </body>
//  Потрібен: supabase.js (змінна db) підключений раніше
// ─────────────────────────────────────────────────────────────

(function () {
  'use strict';

  /* ── Генерація session_id для анонімних користувачів ──────── */
  function getSessionId() {
    let sid = sessionStorage.getItem('dl_chat_sid');
    if (!sid) {
      sid = 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
      sessionStorage.setItem('dl_chat_sid', sid);
    }
    return sid;
  }

  /* ── Стилі ─────────────────────────────────────────────────── */
  const CSS = `
    #dl-chat-btn {
      position: fixed;
      bottom: 28px;
      right: 28px;
      width: 56px;
      height: 56px;
      background: #2563EB;
      color: #fff;
      border: none;
      border-radius: 50%;
      box-shadow: 0 4px 20px rgba(37,99,235,.45);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 8000;
      transition: transform .2s ease, box-shadow .2s ease;
    }
    #dl-chat-btn:hover {
      transform: scale(1.08);
      box-shadow: 0 6px 28px rgba(37,99,235,.55);
    }
    #dl-chat-btn svg { pointer-events: none; }

    /* Бейдж непрочитаних */
    #dl-chat-badge {
      position: absolute;
      top: 0; right: 0;
      min-width: 18px; height: 18px;
      background: #DC2626;
      color: #fff;
      font-size: 10px; font-weight: 700;
      border-radius: 99px;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 0 4px;
      border: 2px solid #fff;
      font-family: 'DM Sans', sans-serif;
    }
    #dl-chat-badge.visible { display: flex; }

    /* Вікно чату */
    #dl-chat-window {
      position: fixed;
      bottom: 96px;
      right: 28px;
      width: 360px;
      max-height: 520px;
      background: #fff;
      border: 1px solid #E8EAED;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(26,29,35,.18);
      display: flex;
      flex-direction: column;
      z-index: 8001;
      overflow: hidden;
      opacity: 0;
      transform: translateY(12px) scale(.97);
      pointer-events: none;
      transition: opacity .22s ease, transform .22s ease;
      font-family: 'DM Sans', sans-serif;
    }
    #dl-chat-window.open {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: all;
    }

    /* Шапка вікна */
    .dl-chat-header {
      padding: 16px 18px;
      background: #2563EB;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .dl-chat-header__avatar {
      width: 36px; height: 36px;
      background: rgba(255,255,255,.2);
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .dl-chat-header__info { flex: 1; }
    .dl-chat-header__name {
      font-size: 14px; font-weight: 600;
      color: #fff; margin-bottom: 1px;
    }
    .dl-chat-header__status {
      font-size: 11.5px; color: rgba(255,255,255,.75);
      display: flex; align-items: center; gap: 4px;
    }
    .dl-chat-header__status::before {
      content: '';
      width: 7px; height: 7px;
      background: #34D399;
      border-radius: 50%;
      display: inline-block;
    }
    .dl-chat-close {
      width: 32px; height: 32px;
      background: rgba(255,255,255,.15);
      border: none; border-radius: 50%;
      color: #fff; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background .18s;
      flex-shrink: 0;
    }
    .dl-chat-close:hover { background: rgba(255,255,255,.3); }

    /* Список повідомлень */
    .dl-chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #F8F9FB;
    }
    .dl-chat-messages::-webkit-scrollbar { width: 4px; }
    .dl-chat-messages::-webkit-scrollbar-track { background: transparent; }
    .dl-chat-messages::-webkit-scrollbar-thumb { background: #D0D4DA; border-radius: 4px; }

    /* Вітальне повідомлення */
    .dl-chat-welcome {
      text-align: center;
      padding: 20px 12px;
      color: #9BA3AF;
      font-size: 13px;
      line-height: 1.6;
    }
    .dl-chat-welcome strong { display: block; font-size: 14px; color: #5C6370; margin-bottom: 4px; }

    /* Бульбашки */
    .dl-msg {
      max-width: 82%;
      padding: 9px 13px;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.55;
      word-break: break-word;
    }
    .dl-msg--user {
      align-self: flex-end;
      background: #2563EB;
      color: #fff;
      border-bottom-right-radius: 4px;
    }
    .dl-msg--admin {
      align-self: flex-start;
      background: #fff;
      color: #1A1D23;
      border: 1px solid #E8EAED;
      border-bottom-left-radius: 4px;
    }
    .dl-msg__time {
      font-size: 10.5px;
      opacity: .6;
      margin-top: 3px;
      text-align: right;
    }
    .dl-msg--admin .dl-msg__time { text-align: left; }

    /* Завантажувач */
    .dl-chat-loading {
      text-align: center;
      padding: 20px;
      color: #9BA3AF;
      font-size: 13px;
    }

    /* Форма введення */
    .dl-chat-form {
      display: flex;
      gap: 8px;
      padding: 12px 14px;
      border-top: 1px solid #E8EAED;
      background: #fff;
      flex-shrink: 0;
    }
    .dl-chat-input {
      flex: 1;
      padding: 9px 12px;
      border: 1px solid #E8EAED;
      border-radius: 8px;
      font-family: 'DM Sans', sans-serif;
      font-size: 13.5px;
      color: #1A1D23;
      background: #F8F9FB;
      outline: none;
      resize: none;
      height: 38px;
      transition: border-color .18s, box-shadow .18s;
      line-height: 1.4;
    }
    .dl-chat-input::placeholder { color: #9BA3AF; }
    .dl-chat-input:focus {
      border-color: #2563EB;
      box-shadow: 0 0 0 3px rgba(37,99,235,.1);
      background: #fff;
    }
    .dl-chat-send {
      width: 38px; height: 38px;
      background: #2563EB; color: #fff;
      border: none; border-radius: 8px;
      cursor: pointer; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      transition: background .18s;
    }
    .dl-chat-send:hover { background: #1A4DC0; }
    .dl-chat-send:disabled { background: #D0D4DA; cursor: not-allowed; }

    @media (max-width: 420px) {
      #dl-chat-window {
        width: calc(100vw - 32px);
        right: 16px;
        bottom: 88px;
      }
    }
  `;

  /* ── HTML ──────────────────────────────────────────────────── */
  const HTML = `
    <button id="dl-chat-btn" title="Служба підтримки" aria-label="Відкрити чат">
      <svg id="dl-chat-icon-open" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <svg id="dl-chat-icon-close" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:none">
        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
      <span id="dl-chat-badge"></span>
    </button>

    <div id="dl-chat-window" role="dialog" aria-label="Чат підтримки">
      <div class="dl-chat-header">
        <div class="dl-chat-header__avatar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
        </div>
        <div class="dl-chat-header__info">
          <div class="dl-chat-header__name">DermLab Support</div>
          <div class="dl-chat-header__status">Онлайн</div>
        </div>
        <button class="dl-chat-close" id="dl-chat-close" aria-label="Закрити чат">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <div class="dl-chat-messages" id="dl-chat-messages">
        <div class="dl-chat-loading" id="dl-chat-loading">Завантаження…</div>
      </div>

      <div class="dl-chat-form">
        <input
          class="dl-chat-input"
          id="dl-chat-input"
          type="text"
          placeholder="Напишіть повідомлення…"
          autocomplete="off"
          maxlength="500"
        />
        <button class="dl-chat-send" id="dl-chat-send" disabled>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>
    </div>
  `;

  /* ── Ін'єкція стилів і розмітки ──────────────────────────── */
  const styleEl = document.createElement('style');
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  const wrap = document.createElement('div');
  wrap.innerHTML = HTML;
  document.body.appendChild(wrap);

  /* ── Змінні стану ─────────────────────────────────────────── */
  let isOpen         = false;
  let currentUser    = null;
  let sessionId      = getSessionId();
  let realtimeSub    = null;
  let lastReadCount  = 0;
  let initialized    = false;

  /* ── DOM-посилання ────────────────────────────────────────── */
  const btn      = document.getElementById('dl-chat-btn');
  const window_  = document.getElementById('dl-chat-window');
  const closeBtn = document.getElementById('dl-chat-close');
  const messages = document.getElementById('dl-chat-messages');
  const input    = document.getElementById('dl-chat-input');
  const sendBtn  = document.getElementById('dl-chat-send');
  const badge    = document.getElementById('dl-chat-badge');
  const iconOpen  = document.getElementById('dl-chat-icon-open');
  const iconClose = document.getElementById('dl-chat-icon-close');

  /* ── Відкрити / закрити ────────────────────────────────────── */
  function openChat() {
    isOpen = true;
    window_.classList.add('open');
    iconOpen.style.display  = 'none';
    iconClose.style.display = '';
    badge.classList.remove('visible');
    badge.textContent = '';
    lastReadCount = 0;

    if (!initialized) {
      initialized = true;
      initChat();
    } else {
      scrollBottom();
      markAdminMessagesRead();
    }
  }

  function closeChat() {
    isOpen = false;
    window_.classList.remove('open');
    iconOpen.style.display  = '';
    iconClose.style.display = 'none';
  }

  btn.addEventListener('click', () => { isOpen ? closeChat() : openChat(); });
  closeBtn.addEventListener('click', closeChat);

  /* Закриття по Escape */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen) closeChat();
  });

  /* ── Активація кнопки "надіслати" ─────────────────────────── */
  input.addEventListener('input', () => {
    sendBtn.disabled = input.value.trim().length === 0;
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) sendMessage();
    }
  });
  sendBtn.addEventListener('click', sendMessage);

  /* ── Ініціалізація чату ────────────────────────────────────── */
  async function initChat() {
    try {
      const { data: { user } } = await db.auth.getUser();
      currentUser = user;
      if (user) sessionId = user.id; // для авторизованих — user_id як session_id

      await loadMessages();
      subscribeRealtime();
      scrollBottom();
      markAdminMessagesRead();
      input.focus();
    } catch (e) {
      console.error('[DermLab Chat]:', e);
      showWelcome();
    }
  }

  /* ── Завантаження повідомлень ─────────────────────────────── */
  async function loadMessages() {
    const { data, error } = await db
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
      .limit(100);

    messages.innerHTML = '';

    if (error || !data || data.length === 0) {
      showWelcome();
      return;
    }

    data.forEach(m => appendMessage(m, false));
  }

  /* ── Відображення вітання ─────────────────────────────────── */
  function showWelcome() {
    const w = document.createElement('div');
    w.className = 'dl-chat-welcome';
    w.innerHTML = `<strong>Привіт! 👋</strong>Ми — команда DermLab.<br/>Задайте своє питання і ми відповімо якнайшвидше.`;
    messages.appendChild(w);
  }

  /* ── Рендер повідомлення ─────────────────────────────────────*/
  function appendMessage(msg, doScroll = true) {
    // Видаляємо вітання якщо є
    const welcome = messages.querySelector('.dl-chat-welcome');
    if (welcome) welcome.remove();

    const div = document.createElement('div');
    div.className = `dl-msg dl-msg--${msg.sender}`;
    div.dataset.id = msg.id;

    const time = new Date(msg.created_at).toLocaleTimeString('uk-UA', {
      hour: '2-digit', minute: '2-digit'
    });

    div.innerHTML = `
      <div class="dl-msg__text">${escHtml(msg.message)}</div>
      <div class="dl-msg__time">${time}</div>
    `;

    messages.appendChild(div);
    if (doScroll) scrollBottom();
  }

  /* ── Надсилання повідомлення ─────────────────────────────────*/
  async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    input.value   = '';
    sendBtn.disabled = true;

    const payload = {
      session_id: sessionId,
      user_id:    currentUser?.id || null,
      sender:     'user',
      message:    text,
      is_read:    false,
    };

    const { data, error } = await db
      .from('chat_messages')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error('[DermLab Chat] Помилка відправки:', error.message);
      // Показуємо повідомлення локально якщо запис провалився
      appendMessage({ ...payload, id: Date.now(), created_at: new Date().toISOString() });
    }
    // Якщо успіх — realtime підхопить і відобразить
  }

  /* ── Realtime підписка ─────────────────────────────────────── */
  function subscribeRealtime() {
    if (realtimeSub) realtimeSub.unsubscribe();

    realtimeSub = db
      .channel(`chat_${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `session_id=eq.${sessionId}`,
      }, payload => {
        const msg = payload.new;

        // Не дублюємо власне повідомлення якщо вже відображене
        if (msg.sender === 'user' && messages.querySelector(`[data-id="${msg.id}"]`)) return;

        appendMessage(msg, true);

        // Якщо вікно закрите і це відповідь адміна — показуємо бейдж
        if (!isOpen && msg.sender === 'admin') {
          lastReadCount++;
          badge.textContent = lastReadCount > 9 ? '9+' : lastReadCount;
          badge.classList.add('visible');
        }

        if (isOpen && msg.sender === 'admin') {
          markAdminMessagesRead();
        }
      })
      .subscribe();
  }

  /* ── Позначити повідомлення адміна як прочитані ───────────── */
  async function markAdminMessagesRead() {
    await db
      .from('chat_messages')
      .update({ is_read: true })
      .eq('session_id', sessionId)
      .eq('sender', 'admin')
      .eq('is_read', false);
  }

  /* ── Прокрутка вниз ────────────────────────────────────────── */
  function scrollBottom() {
    requestAnimationFrame(() => {
      messages.scrollTop = messages.scrollHeight;
    });
  }

  /* ── Екранування HTML ──────────────────────────────────────── */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

})();
// ─────────────────────────────────────────────────────────────
//  supabase.js  —  DermLab · підключення до бази даних
// ─────────────────────────────────────────────────────────────
//
//  Як отримати ключі:
//  1. Зайдіть у ваш проєкт на supabase.com
//  2. Settings → API
//  3. Скопіюйте "Project URL" та "anon public" ключ
//  4. Вставте їх нижче замість плейсхолдерів
//
// ─────────────────────────────────────────────────────────────

// ← Замініть на ваш Project URL (вигляд: https://xxxx.supabase.co)
const SUPABASE_URL = 'https://ajqhjbmrgcppjpboazql.supabase.co';

// ← Замініть на ваш anon public ключ (починається з "eyJ...")
const SUPABASE_KEY = 'sb_publishable_h9Xva5axnK0sMU8k_Ge68g_PY9AOQpG';

// ─────────────────────────────────────────────────────────────
//  Ініціалізація клієнта
//  Бібліотека підключається через CDN у кожній HTML-сторінці
//  перед цим файлом — тому supabase глобально доступна
// ─────────────────────────────────────────────────────────────
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// Перевірка у консолі браузера (F12 → Console)
console.log('%c DermLab · Supabase підключено', 'color:#2563EB;font-weight:600');
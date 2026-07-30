// ─────────────────────────────────────────────────────────────
//  avatar.js  —  DermLab · спільна логіка аватарів
//  Показує фото користувача (avatar_url з таблиці profiles),
//  або авто-згенеровану іконку з ініціалами, якщо фото немає.
//  Підключати ПІСЛЯ supabase.js.
// ─────────────────────────────────────────────────────────────

const AVATAR_BUCKET = 'avatars';

/* ── Палітра кольорів для авто-аватарів (детерміновано за email/ім'ям) ── */
const AVATAR_PALETTE = [
  '#C6A05C', '#8C6A2F', '#5C7A6E', '#4A6FA5',
  '#A0555C', '#6B5C9E', '#7A8C4A', '#B0784A',
];

function avatarHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function avatarColor(seed) {
  return AVATAR_PALETTE[avatarHash(seed || 'x') % AVATAR_PALETTE.length];
}

function avatarInitials(nameOrEmail) {
  const s = (nameOrEmail || '').trim();
  if (!s) return '?';
  // Якщо це email — беремо першу літеру до @
  if (s.includes('@') && !s.includes(' ')) {
    return s[0].toUpperCase();
  }
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function escAvatar(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/**
 * Повертає HTML-розмітку аватара (фото або ініціали).
 * @param {{avatar_url?: string, full_name?: string, email?: string}} profile
 * @param {'sm'|'md'|'lg'} size
 */
function avatarHTML(profile, size = 'md') {
  const label = profile?.full_name || profile?.email || '';
  const initials = avatarInitials(label);
  const color = avatarColor(profile?.email || label);

  if (profile?.avatar_url) {
    return `<span class="dl-avatar dl-avatar--${size}">
      <img src="${escAvatar(profile.avatar_url)}" alt="${escAvatar(label)}" />
    </span>`;
  }

  return `<span class="dl-avatar dl-avatar--${size}" style="background:${color}">
    <span class="dl-avatar__initials">${escAvatar(initials)}</span>
  </span>`;
}

/**
 * Підвантажує профіль поточного користувача (full_name, avatar_url).
 * Повертає null, якщо не залогінений.
 */
async function fetchOwnProfile() {
  try {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return null;

    const { data: profile } = await db
      .from('profiles')
      .select('full_name, avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    return {
      id: user.id,
      email: user.email,
      full_name: profile?.full_name || '',
      avatar_url: profile?.avatar_url || null,
    };
  } catch (e) {
    console.error('[DermLab Avatar] Помилка завантаження профілю:', e.message);
    return null;
  }
}

/**
 * Монтує аватар у шапку сайту замість кнопки "Увійти",
 * якщо користувач залогінений. Шукає елемент #header-auth-slot.
 */
async function mountHeaderAvatar() {
  const slot = document.getElementById('header-auth-slot');
  if (!slot) return;

  const profile = await fetchOwnProfile();
  if (!profile) return; // не залогінений — лишаємо кнопку "Увійти"

  slot.innerHTML = `
    <a href="profile.html" class="header-avatar-link" aria-label="Особистий кабінет">
      ${avatarHTML(profile, 'sm')}
    </a>`;
}

/**
 * Завантажує нове фото аватара у Supabase Storage і оновлює profiles.avatar_url.
 * @param {File} file
 * @returns {Promise<string>} публічний URL нового фото
 */
async function uploadAvatar(file) {
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error('Потрібно увійти в акаунт.');

  const MAX_SIZE = 5 * 1024 * 1024; // 5 МБ
  if (file.size > MAX_SIZE) throw new Error('Файл завеликий (максимум 5 МБ).');
  if (!file.type.startsWith('image/')) throw new Error('Можна завантажувати лише зображення.');

  const ext      = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const filePath = `${user.id}/avatar.${ext}`;

  const { error: uploadError } = await db.storage
    .from(AVATAR_BUCKET)
    .upload(filePath, file, { upsert: true, cacheControl: '3600' });

  if (uploadError) throw uploadError;

  const { data: pub } = db.storage.from(AVATAR_BUCKET).getPublicUrl(filePath);
  // Додаємо мітку часу, щоб уникнути кешування старого фото браузером
  const publicUrl = `${pub.publicUrl}?t=${Date.now()}`;

  const { error: profileError } = await db
    .from('profiles')
    .upsert({ id: user.id, avatar_url: publicUrl });

  if (profileError) throw profileError;

  return publicUrl;
}

// Автоматично монтуємо аватар у шапку при завантаженні сторінки
document.addEventListener('DOMContentLoaded', mountHeaderAvatar);
import { nameFromEmail } from '../context/context';

/*
  Локальные настройки профиля. Сервер хранит только почту, пароль и персонажей,
  поэтому ник и демо-смена адреса сохраняются в localStorage этого браузера.
  Ключ — почта учётной записи на сервере.
*/

const LS_PROFILES = 'cg.profiles';

function readProfiles() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_PROFILES) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function getProfile(email) {
  const key = String(email || '').trim().toLowerCase();
  const stored = readProfiles()[key] || {};
  return {
    nickname: stored.nickname || nameFromEmail(key),
    nicknameChanged: Boolean(stored.nicknameChanged),
    email: stored.email || null,
    pendingEmail: stored.pendingEmail || null,
    pendingCode: stored.pendingCode || null,
  };
}

export function saveProfile(email, patch) {
  const key = String(email || '').trim().toLowerCase();
  if (!key) return getProfile(key);
  const profiles = readProfiles();
  profiles[key] = { ...(profiles[key] || {}), ...patch };
  try {
    localStorage.setItem(LS_PROFILES, JSON.stringify(profiles));
  } catch {
    // localStorage может быть недоступен в приватном режиме
  }
  return getProfile(key);
}

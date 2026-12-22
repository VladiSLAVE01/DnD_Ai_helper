import { createContext, useContext } from 'react';

export const AppContext = createContext(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp должен использоваться внутри AppProvider');
  return ctx;
}

export function nameFromEmail(email) {
  const local = String(email || '').split('@')[0].replace(/[^a-zA-Z]/g, '');
  if (!local) return 'Hero';
  return local[0].toUpperCase() + local.slice(1, 29);
}

export function readStoredUser() {
  try {
    const raw = localStorage.getItem('cg.user');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

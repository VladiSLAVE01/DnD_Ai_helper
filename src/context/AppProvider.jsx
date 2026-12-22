import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, removeToken } from '../utils/api';
import { AppContext, nameFromEmail, readStoredUser } from './context';

export default function AppProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem('cg.theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [user, setUserState] = useState(readStoredUser);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-theme', theme);
    try {
      localStorage.setItem('cg.theme', theme);
    } catch {
      // localStorage может быть недоступен в приватном режиме
    }
  }, [theme]);

  const setTheme = useCallback((value) => setThemeState(value), []);

  const setUser = useCallback((next) => {
    if (next) localStorage.setItem('cg.user', JSON.stringify(next));
    else localStorage.removeItem('cg.user');
    setUserState(next);
  }, []);

  const updateUser = useCallback((patch) => {
    setUserState((prev) => {
      const next = { ...(prev || {}), ...patch };
      localStorage.setItem('cg.user', JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    removeToken();
    localStorage.removeItem('cg.user');
    setUserState(null);
  }, []);

  // Если токен есть, а данные пользователя потеряны — восстановим их через /auth/me
  useEffect(() => {
    if (!getToken() || user) return undefined;
    let cancelled = false;
    api
      .me()
      .then((me) => {
        if (cancelled) return;
        const next = { name: nameFromEmail(me.email), email: me.email, nicknameChanged: false };
        localStorage.setItem('cg.user', JSON.stringify(next));
        setUserState(next);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error && (error.status === 401 || error.status === 403)) {
          removeToken();
          localStorage.removeItem('cg.user');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const value = useMemo(
    () => ({ theme, setTheme, user, setUser, updateUser, logout, showToast }),
    [theme, setTheme, user, setUser, updateUser, logout, showToast],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toast" role="status" aria-live="polite" hidden={!toast}>
        {toast}
      </div>
    </AppContext.Provider>
  );
}

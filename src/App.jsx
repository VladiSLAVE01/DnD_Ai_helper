import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icons from './components/Icons';
import AppProvider from './context/AppProvider';
import { useApp } from './context/context';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import MyCharacters from './pages/MyCharacters';
import CharacterPage from './pages/CharacterPage';
import ProfilePage from './pages/ProfilePage';
import ComparePage from './pages/ComparePage';
import CompareSavedPage from './pages/CompareSavedPage';

const THEME_OPTIONS = [
  { value: 'dark', label: 'Тёмная', icon: 'i-moon' },
  { value: 'light', label: 'Светлая', icon: 'i-sun' },
  { value: 'system', label: 'Как в системе', icon: 'i-monitor' },
];

const THEME_NAMES = { dark: 'тёмная', light: 'светлая', system: 'системная' };

function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme, user, logout, showToast } = useApp();

  const [isThemeMenuOpen, setThemeMenuOpen] = useState(false);
  const [isUserMenuOpen, setUserMenuOpen] = useState(false);

  const themeRef = useRef(null);
  const userRef = useRef(null);

  const isAuthPage = location.pathname === '/auth';

  useEffect(() => {
    function handleClickOutside(event) {
      if (themeRef.current && !themeRef.current.contains(event.target)) setThemeMenuOpen(false);
      if (userRef.current && !userRef.current.contains(event.target)) setUserMenuOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setThemeMenuOpen(false);
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setUserMenuOpen(false);
    showToast('Вы вышли из аккаунта.');
    navigate('/auth');
  };

  const themeIcon = theme === 'light' ? 'i-sun' : theme === 'system' ? 'i-monitor' : 'i-moon';
  const isGenerator = location.pathname === '/';
  const isCharacters =
    location.pathname.startsWith('/characters') || location.pathname === '/compare/saved';

  return (
    <header className="topbar">
      <div className="topbar__in">
        <Link
          className="brand"
          to="/"
          aria-label="Генератор персонажей D&D 5e, на главную"
          onClick={() => {
            setThemeMenuOpen(false);
            setUserMenuOpen(false);
          }}
        >
          <svg className="brand__die" aria-hidden="true"><use href="#i-d20" /></svg>
          <span className="brand__text">Генератор персонажей <small>D&amp;D 5e</small></span>
        </Link>

        {!isAuthPage && (
          <nav className="nav" aria-label="Основные разделы">
            <Link
              className="nav__link"
              to="/"
              aria-current={isGenerator ? 'page' : undefined}
              onClick={() => {
                setThemeMenuOpen(false);
                setUserMenuOpen(false);
              }}
            >
              Генератор
            </Link>
            <Link
              className="nav__link"
              to="/characters"
              aria-current={isCharacters ? 'page' : undefined}
              onClick={() => {
                setThemeMenuOpen(false);
                setUserMenuOpen(false);
              }}
            >
              Мои персонажи
            </Link>
          </nav>
        )}

        <div className="tools">
          <div className="dropdown" ref={themeRef}>
            <button
              type="button"
              className="iconbtn"
              aria-haspopup="menu"
              aria-expanded={isThemeMenuOpen}
              aria-controls="theme-menu"
              aria-label={`Тема оформления, ${THEME_NAMES[theme] || THEME_NAMES.dark}`}
              onClick={() => {
                setThemeMenuOpen((open) => !open);
                setUserMenuOpen(false);
              }}
            >
              <svg aria-hidden="true"><use href={`#${themeIcon}`} /></svg>
            </button>

            <div className="menu" hidden={!isThemeMenuOpen}>
              <div id="theme-menu" role="menu" aria-label={`Тема оформления, ${THEME_NAMES[theme] || THEME_NAMES.dark}`}>
                {THEME_OPTIONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className="menu__item"
                    role="menuitemradio"
                    aria-checked={theme === item.value}
                    tabIndex={isThemeMenuOpen ? 0 : -1}
                    onClick={() => {
                      setTheme(item.value);
                      setThemeMenuOpen(false);
                    }}
                  >
                    <svg aria-hidden="true"><use href={`#${item.icon}`} /></svg>
                    {item.label}
                    <svg className="menu__tick" aria-hidden="true"><use href="#i-check" /></svg>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {user ? (
            <div className="dropdown" ref={userRef}>
              <button
                type="button"
                className="user"
                aria-haspopup="menu"
                aria-expanded={isUserMenuOpen}
                aria-controls="user-menu"
                onClick={() => {
                  setUserMenuOpen((open) => !open);
                  setThemeMenuOpen(false);
                }}
              >
                <span className="user__avatar" aria-hidden="true">
                  {String(user.name || 'И').charAt(0).toUpperCase()}
                </span>
                <span className="user__name" aria-hidden="true">{user.name || 'Искатель'}</span>
                <svg className="user__chev" aria-hidden="true"><use href="#i-chevron" /></svg>
                <span className="sr-only">{user.name || 'Искатель'}, меню профиля</span>
              </button>

              <div className="menu" hidden={!isUserMenuOpen}>
                <p className="menu__who">{user.email || ''}</p>
                <div id="user-menu" role="menu" aria-label={`${user.name || 'Искатель'}, меню профиля`}>
                  <button
                    type="button"
                    className="menu__item"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setThemeMenuOpen(false);
                      navigate('/profile');
                    }}
                  >
                    <svg aria-hidden="true"><use href="#i-user" /></svg>Профиль
                  </button>
                  <button type="button" className="menu__item" role="menuitem" onClick={handleLogout}>
                    <svg aria-hidden="true"><use href="#i-logout" /></svg>Выйти
                  </button>
                </div>
              </div>
            </div>
          ) : (
            !isAuthPage && (
              <Link className="btn btn--secondary btn--sm" to="/auth">
                Войти / Регистрация
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  );
}

function AppRoutes() {
  return (
    <>
      <Icons />
      <a className="skip" href="#main">Перейти к содержимому</a>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/characters" element={<MyCharacters />} />
        <Route path="/my-characters" element={<Navigate to="/characters" replace />} />
        <Route path="/characters/:id" element={<CharacterPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/compare/saved" element={<CompareSavedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

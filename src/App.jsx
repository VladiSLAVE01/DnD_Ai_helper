import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import Icons from './components/Icons';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import MyCharacters from './pages/MyCharacters';
import { removeToken } from './utils/api';


function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthPage = location.pathname === '/auth';

  const [theme, setTheme] = useState(localStorage.getItem('cg.theme') || 'dark');
  const [isThemeMenuOpen, setThemeMenuOpen] = useState(false);
  const [isUserMenuOpen, setUserMenuOpen] = useState(false);

  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('cg.user');
    return saved ? JSON.parse(saved) : null;
  });

  const themeRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-theme', theme);
    localStorage.setItem('cg.theme', theme);
  }, [theme]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (themeRef.current && !themeRef.current.contains(event.target)) setThemeMenuOpen(false);
      if (userRef.current && !userRef.current.contains(event.target)) setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

const handleLogout = () => {
  removeToken(); 
  localStorage.removeItem('cg.user');
  setUser(null);
  setUserMenuOpen(false);
  navigate('/auth');
};

  return (
    <header className="topbar">
      <div className="topbar__in">
        <Link className="brand" to="/">
          <svg className="brand__die" aria-hidden="true"><use href="#i-d20"/></svg>
          <span className="brand__text">Генератор персонажей <small>D&amp;D 5e</small></span>
        </Link>

        {!isAuthPage && (
          <nav className="nav" aria-label="Основные разделы">
            <Link className="nav__link" to="/" aria-current={location.pathname === '/' ? 'page' : undefined}>Генератор</Link>
            <Link className="nav__link" to="/my-characters" aria-current={location.pathname === '/my-characters' ? 'page' : undefined}>Мои персонажи</Link>
          </nav>
        )}

        <div className="tools">
          <div className="dropdown" ref={themeRef}>
            <button 
              type="button" 
              className="iconbtn" 
              aria-haspopup="menu" 
              aria-expanded={isThemeMenuOpen}
              onClick={() => setThemeMenuOpen(!isThemeMenuOpen)}
            >
              <svg aria-hidden="true"><use href={theme === 'dark' ? '#i-moon' : '#i-sun'}/></svg>
              <span className="sr-only">Тема</span>
            </button>
            
            <div className="menu" role="menu" style={{ display: isThemeMenuOpen ? 'block' : 'none' }}>
              <button type="button" className="menu__item" role="menuitemradio" aria-checked={theme === 'dark'} onClick={() => { setTheme('dark'); setThemeMenuOpen(false); }}>
                <svg aria-hidden="true"><use href="#i-moon"/></svg>Тёмная
                {theme === 'dark' && <svg className="menu__tick" aria-hidden="true"><use href="#i-check"/></svg>}
              </button>
              <button type="button" className="menu__item" role="menuitemradio" aria-checked={theme === 'light'} onClick={() => { setTheme('light'); setThemeMenuOpen(false); }}>
                <svg aria-hidden="true"><use href="#i-sun"/></svg>Светлая
                {theme === 'light' && <svg className="menu__tick" aria-hidden="true"><use href="#i-check"/></svg>}
              </button>
              <button type="button" className="menu__item" role="menuitemradio" aria-checked={theme === 'system'} onClick={() => { setTheme('system'); setThemeMenuOpen(false); }}>
                <svg aria-hidden="true"><use href="#i-monitor"/></svg>Как в системе
                {theme === 'system' && <svg className="menu__tick" aria-hidden="true"><use href="#i-check"/></svg>}
              </button>
            </div>
          </div>

          {user ? (
            <div className="dropdown" ref={userRef}>
              <button 
                type="button" 
                className="user" 
                aria-haspopup="menu" 
                aria-expanded={isUserMenuOpen}
                onClick={() => setUserMenuOpen(!isUserMenuOpen)}
              >
                <span className="user__avatar" aria-hidden="true">{user.name ? user.name[0] : 'И'}</span>
                <span className="user__name">{user.name || 'Искатель'}</span>
                <svg className="user__chev" aria-hidden="true"><use href="#i-chevron"/></svg>
              </button>

              <div className="menu" style={{ display: isUserMenuOpen ? 'block' : 'none' }}>
                <p className="menu__who">{user.email || 'demo@example.com'}</p>
                <div role="menu">
                  <button type="button" className="menu__item" role="menuitem">
                    <svg aria-hidden="true"><use href="#i-user"/></svg>Профиль
                  </button>
                  <button type="button" className="menu__item" role="menuitem" onClick={handleLogout}>
                    <svg aria-hidden="true"><use href="#i-logout"/></svg>Выйти
                  </button>
                </div>
              </div>
            </div>
          ) : (
            !isAuthPage && (
              <button className="btn btn--secondary btn--sm" onClick={() => navigate('/auth')}>
                Войти / Регистрация
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Icons />
      <Header />
      <Routes>
  <Route path="/" element={<HomePage />} />
  <Route path="/auth" element={<AuthPage />} />
  <Route path="/my-characters" element={<MyCharacters />} />
</Routes>
    </BrowserRouter>
  );
}

export default App;
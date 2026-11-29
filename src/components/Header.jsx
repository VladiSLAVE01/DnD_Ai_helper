
import { NavLink, useNavigate } from "react-router-dom";

function Header({ isDark, setIsDark, isLoggedIn, onLogout }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    onLogout();
    navigate("/login");
  };

  return (
    <header className="header">
      <div className="logo">
        <span className="logo-icon">⬡</span>
        <span>Генератор персонажей</span>
        <small>D&D 5e</small>
      </div>

      {isLoggedIn && (
        <nav className="navigation">
          <NavLink
            to="/generator"
            className={({ isActive }) =>
              isActive ? "active" : ""
            }
          >
            Генератор
          </NavLink>

          <NavLink
            to="/characters"
            className={({ isActive }) =>
              isActive ? "active" : ""
            }
          >
            Мои персонажи
          </NavLink>

         <button type="button" onClick={handleLogout}>
  Выйти
</button>
        </nav>
      )}

      <button
        type="button"
        className="theme-button"
        onClick={() => setIsDark(!isDark)}
        aria-label="Переключить тему"
      >
        {isDark ? "☀" : "☾"}
      </button>
    </header>
  );
}

export default Header;

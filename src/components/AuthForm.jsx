
import { useState } from "react";

function AuthForm({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Введите почту.");
      return;
    }

    if (password.length < 6) {
      setError("Пароль должен содержать минимум 6 символов.");
      return;
    }

    if (!isLogin && !username.trim()) {
      setError("Введите имя пользователя.");
      return;
    }

    if (isLogin) {
      onLogin();
    } else {
      setError("Регистрация пока не подключена.");
    }
  };

  return (
    <section className="auth-card">
      <div className="tabs">
        <button
          type="button"
          className={isLogin ? "active" : ""}
          onClick={() => {
            setIsLogin(true);
            setError("");
          }}
        >
          Вход
        </button>

        <button
          type="button"
          className={!isLogin ? "active" : ""}
          onClick={() => {
            setIsLogin(false);
            setError("");
          }}
        >
          Регистрация
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {!isLogin && (
          <div className="form-group">
            <label htmlFor="username">Имя пользователя</label>
            <input
              id="username"
              type="text"
              placeholder="Введите имя"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="email">Почта</label>
          <input
            id="email"
            type="email"
            placeholder="example@mail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div className="password-heading">
          <label htmlFor="password">Пароль</label>
        </div>

        <div className="password-input">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Введите пароль"
            required
          />

          <button
            type="button"
            aria-label="Показать или скрыть пароль"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "◉" : "◎"}
          </button>
        </div>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button className="submit-button" type="submit">
          {isLogin ? "Войти" : "Зарегистрироваться"}
        </button>
      </form>
    </section>
  );
}

export default AuthForm;

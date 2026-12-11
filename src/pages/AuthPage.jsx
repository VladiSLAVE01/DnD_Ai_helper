import { useState } from 'react';
import { useNavigate } from 'react-router-dom'; 
import { api } from '../utils/api'; // Импортируем наш новый API

export default function AuthPage() {
  const [view, setView] = useState('login'); // 'login' | 'register' | 'reset' | 'verify'
  const [resetSent, setResetSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Состояния для ошибок и загрузки
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // Состояние для верификации
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');

  const navigate = useNavigate(); 

  // Обработка входа
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    const email = e.target.elements.email.value;
    const password = e.target.elements.password.value;

    try {
      await api.login(email, password);
      navigate('/');
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Неверная почта или пароль');
    } finally {
      setIsLoading(false);
    }
  };

  // Обработка регистрации
  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    const email = e.target.elements.email.value;
    const password = e.target.elements.password.value;

    try {
      await api.register(email, password);
      // После успешной регистрации переходим на экран ввода кода
      setVerifyEmail(email);
      setView('verify');
    } catch (err) {
      setError(err.message || 'Ошибка регистрации');
    } finally {
      setIsLoading(false);
    }
  };

  // Обработка ввода кода подтверждения
  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await api.verifyEmail(verifyEmail, verificationCode);
      navigate('/');
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Неверный код подтверждения');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="auth" id="main">
      <div className="authcard" id="authCard" data-view={view}>

        {/* Панель регистрации (слева) */}
        {view === 'register' && (
          <div className="authside">
            <svg className="authside__die" aria-hidden="true"><use href="#i-d20"/></svg>
            <h2 className="authside__title">Персонаж за минуту</h2>
            <p className="authside__text">Выберите расу и класс, а нейросеть подберёт характеристики по правилам D&amp;D 5e. Готового персонажа можно сохранить и скачать.</p>
          </div>
        )}

        {/* Предпросмотр персонажа (слева) */}
        {view === 'register' && (
          <figure className="sample">
             <figcaption className="sample__cap">Так выглядит готовый персонаж</figcaption>
             <div className="sample__who">
                <p className="sample__name">Тора</p>
                <p className="sample__sub">Дварф, воин, 1 уровень</p>
             </div>
             <p className="sample__vit"><span>Класс доспеха <b>16</b></span><span>Хиты <b>13</b></span></p>
          </figure>
        )}

        <div className="authmain">
          {/* Вкладки (скрываем на экране сброса пароля и верификации) */}
          {view !== 'reset' && view !== 'verify' && (
            <div className="tabs" role="tablist" aria-label="Вход или регистрация">
              <button 
                type="button" 
                className="tabs__tab" 
                role="tab" 
                aria-selected={view === 'login'} 
                onClick={() => { setView('login'); setError(''); }}
              >
                Вход
              </button>
              <button 
                type="button" 
                className="tabs__tab" 
                role="tab" 
                aria-selected={view === 'register'} 
                onClick={() => { setView('register'); setError(''); }}
              >
                Регистрация
              </button>
            </div>
          )}

          {/* ФОРМА ВХОДА */}
          {view === 'login' && (
            <section className="tabpanel" role="tabpanel">
              <form className="authform" onSubmit={handleLogin}>
                <div className="field">
                  <label className="field__label" htmlFor="loginEmail">Почта</label>
                  <div className="input">
                    <input id="loginEmail" name="email" type="email" required />
                  </div>
                </div>
                <div className="field">
                  <div className="field__top">
                    <label className="field__label" htmlFor="loginPassword">Пароль</label>
                    <button type="button" className="link" onClick={() => setView('reset')}>
                      Забыли пароль?
                    </button>
                  </div>
                  <div className="input input--pass">
                    <input 
                      id="loginPassword" 
                      name="password" 
                      type={showPassword ? "text" : "password"} 
                      required 
                    />
                    <button 
                      type="button" 
                      className="input__eye" 
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      <svg aria-hidden="true">
                        <use href={showPassword ? "#i-eye-off" : "#i-eye"}/>
                      </svg>
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="alert alert--err" role="alert" style={{marginBottom: '10px'}}>
                    <svg aria-hidden="true"><use href="#i-alert"/></svg>
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" className="btn btn--primary btn--wide" disabled={isLoading}>
                  <span>{isLoading ? 'Входим...' : 'Войти'}</span>
                </button>
              </form>
            </section>
          )}

          {/* ФОРМА РЕГИСТРАЦИИ */}
          {view === 'register' && (
            <section className="tabpanel" role="tabpanel">
              <form className="authform" onSubmit={handleRegister}>
                {/* Убрали поле "Имя", так как в бэкенде его нет */}
                <div className="field">
                  <label className="field__label" htmlFor="regEmail">Почта</label>
                  <div className="input">
                    <input id="regEmail" name="email" type="email" required />
                  </div>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="regPassword">Пароль</label>
                  <div className="input input--pass">
                    <input 
                      id="regPassword" 
                      name="password" 
                      type={showPassword ? "text" : "password"} 
                      required 
                    />
                    <button 
                      type="button" 
                      className="input__eye" 
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      <svg aria-hidden="true">
                        <use href={showPassword ? "#i-eye-off" : "#i-eye"}/>
                      </svg>
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="alert alert--err" role="alert" style={{marginBottom: '10px'}}>
                    <svg aria-hidden="true"><use href="#i-alert"/></svg>
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" className="btn btn--primary btn--wide" disabled={isLoading}>
                  <span>{isLoading ? 'Создаём...' : 'Создать аккаунт'}</span>
                </button>
              </form>
            </section>
          )}

          {/* ЭКРАН ПОДТВЕРЖДЕНИЯ ПОЧТЫ (НОВЫЙ) */}
          {view === 'verify' && (
            <section className="tabpanel" role="tabpanel">
              <h2 className="authreset__title" style={{marginBottom: '10px'}}>Подтверждение почты</h2>
              <p className="authreset__text" style={{marginBottom: '20px'}}>
                Мы отправили 6-значный код на <b>{verifyEmail}</b>.
                <br/><i style={{fontSize: '12px', opacity: 0.7}}>(Проверь консоль бэкенда, там будет код)</i>
              </p>
              
              <form className="authform" onSubmit={handleVerify}>
                <div className="field">
                  <label className="field__label" htmlFor="verifyCode">Код подтверждения</label>
                  <div className="input">
                    <input 
                      id="verifyCode" 
                      name="code" 
                      type="text" 
                      maxLength="6" 
                      required 
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                    />
                  </div>
                </div>

                {error && (
                  <div className="alert alert--err" role="alert" style={{marginBottom: '10px'}}>
                    <svg aria-hidden="true"><use href="#i-alert"/></svg>
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" className="btn btn--primary btn--wide" disabled={isLoading}>
                  <span>{isLoading ? 'Проверяем...' : 'Подтвердить'}</span>
                </button>
              </form>
              <button type="button" className="link authreset__back" onClick={() => setView('login')}>
                Назад ко входу
              </button>
            </section>
          )}

          {/* ВОССТАНОВЛЕНИЕ ПАРОЛЯ (без изменений) */}
          {view === 'reset' && (
            <section className="authreset">
              {!resetSent ? (
                <div className="authreset__form">
                  <h1 className="authreset__title">Восстановление пароля</h1>
                  <p className="authreset__text">Укажите почту, с которой регистрировались. Пришлём на неё ссылку, по которой можно задать новый пароль.</p>
                  <form className="authform" onSubmit={(e) => {
                    e.preventDefault();
                    setResetSent(true);
                  }}>
                    <div className="field">
                      <label className="field__label" htmlFor="resetEmail">Почта</label>
                      <div className="input">
                        <input id="resetEmail" name="email" type="email" required />
                      </div>
                    </div>
                    <button type="submit" className="btn btn--primary btn--wide">
                      <span>Отправить ссылку</span>
                    </button>
                  </form>
                  <button type="button" className="link authreset__back" onClick={() => setView('login')}>
                    Вернуться ко входу
                  </button>
                </div>
              ) : (
                <div className="authdone">
                  <svg className="authdone__icon" aria-hidden="true"><use href="#i-mail"/></svg>
                  <h1 className="authreset__title">Проверьте почту</h1>
                  <p className="authreset__text">Если аккаунт с этим адресом есть, мы отправили на него ссылку. Письмо может прийти не сразу, загляните и в папку «Спам».</p>
                  <button type="button" className="link authreset__back" onClick={() => { setView('login'); setResetSent(false); }}>
                    Вернуться ко входу
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
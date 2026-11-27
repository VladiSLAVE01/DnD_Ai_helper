import { useState } from 'react';
import { useNavigate } from 'react-router-dom'; 

export default function AuthPage() {
  const [view, setView] = useState('login'); 
  const [resetSent, setResetSent] = useState(false); 
    const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate(); 

  return (
    <main className="auth" id="main">
      <div className="authcard" id="authCard" data-view={view}>

        {view === 'register' && (
          <div className="authside">
            <svg className="authside__die" aria-hidden="true"><use href="#i-d20"/></svg>
            <h2 className="authside__title">Персонаж за минуту</h2>
            <p className="authside__text">Выберите расу и класс, а нейросеть подберёт характеристики по правилам D&amp;D 5e. Готового персонажа можно сохранить и скачать.</p>
          </div>
        )}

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
          {view !== 'reset' && (
            <div className="tabs" role="tablist" aria-label="Вход или регистрация">
              <button 
                type="button" 
                className="tabs__tab" 
                role="tab" 
                aria-selected={view === 'login'} 
                onClick={() => setView('login')}
              >
                Вход
              </button>
              <button 
                type="button" 
                className="tabs__tab" 
                role="tab" 
                aria-selected={view === 'register'} 
                onClick={() => setView('register')}
              >
                Регистрация
              </button>
            </div>
          )}

          {view === 'login' && (
            <section className="tabpanel" role="tabpanel">
              <form className="authform" onSubmit={(e) => {
                e.preventDefault();
                localStorage.setItem('cg.user', JSON.stringify({ name: 'Гарда', email: 'demo@example.com' }));
                navigate('/');
                window.location.reload();
              }}>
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
                      aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                    >
                      <svg aria-hidden="true">
                        <use href={showPassword ? "#i-eye-off" : "#i-eye"}/>
                      </svg>
                    </button>
                  </div>
                </div>
                <button type="submit" className="btn btn--primary btn--wide">
                  <svg className="btn__spin" aria-hidden="true"><use href="#i-d20"/></svg>
                  <span>Войти</span>
                </button>
              </form>
            </section>
          )}

          {view === 'register' && (
            <section className="tabpanel" role="tabpanel">
              <form className="authform" onSubmit={(e) => {
                e.preventDefault();
                const name = e.target.elements.name.value || 'Искатель';
                localStorage.setItem('cg.user', JSON.stringify({ name: name, email: 'demo@example.com' }));
                navigate('/');
                window.location.reload();
              }}>
                <div className="field">
                  <label className="field__label" htmlFor="regName">Имя искателя приключений</label>
                  <div className="input">
                    <input id="regName" name="name" type="text" required />
                  </div>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="regEmail">Почта</label>
                  <div className="input">
                    <input id="regEmail" name="email" type="email" required />
                  </div>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="regPassword">Пароль</label>
                  <div className="input input--pass">
                    <input id="regPassword" name="password" type="password" required />
                  </div>
                </div>
                <button type="submit" className="btn btn--primary btn--wide">
                  <span>Создать аккаунт</span>
                </button>
              </form>
            </section>
          )}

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
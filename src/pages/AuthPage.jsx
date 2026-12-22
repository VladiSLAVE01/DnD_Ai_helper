import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PasswordField from '../components/PasswordField';
import TextField from '../components/TextField';
import { ABILITIES } from '../utils/catalog';
import { findClass, findRace, generate, mod, signed } from '../utils/rules';
import { api } from '../utils/api';
import { nameFromEmail, useApp } from '../context/context';
import { getProfile, saveProfile } from '../utils/profile';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NICK_RE = /^[A-Za-z]+$/;
const RESEND_SECONDS = 30;

const NICK_HELP = 'Только латинские буквы A–Z. После регистрации ник можно изменить только один раз.';
const EMAIL_HELP = 'Подтвердите этот адрес на следующем шаге.';
const PASSWORD_HELP = 'Не короче 8 символов.';
const CODE_HELP = 'Код действует 10 минут.';

function makeSample() {
  const c = generate({ race: 'random', cls: 'random' });
  const race = findRace(c.raceId);
  const cls = findClass(c.classId);
  return {
    name: c.name,
    sub: `${race.name}, ${cls.name.toLowerCase()}, ${c.level} уровень`,
    scores: c.scores,
    bonus: c.bonus,
    ac: c.ac,
    hp: c.hp,
  };
}

function validateLogin(values) {
  const errors = {};
  const email = values.email.trim();
  if (!email) errors.email = 'Введите почту.';
  else if (!EMAIL_RE.test(email)) errors.email = 'Почта указана с ошибкой. Пример: name@example.com';
  if (!values.password) errors.password = 'Введите пароль.';
  return errors;
}

function validateRegister(values) {
  const errors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  if (!name) errors.name = 'Введите ник.';
  else if (!NICK_RE.test(name)) errors.name = 'Ник может содержать только латинские буквы A–Z.';
  if (!email) errors.email = 'Введите почту.';
  else if (!EMAIL_RE.test(email)) errors.email = 'Почта указана с ошибкой. Пример: name@example.com';
  if (!values.password) errors.password = 'Введите пароль.';
  else if (values.password.length < 8) errors.password = 'Пароль должен быть не короче 8 символов.';
  if (!values.confirmation) errors.confirmation = 'Повторите пароль.';
  else if (values.confirmation !== values.password) errors.confirmation = 'Пароли должны совпадать.';
  return errors;
}

function validateNewPassword(values) {
  const errors = {};
  if (!values.password) errors.password = 'Введите пароль.';
  else if (values.password.length < 8) errors.password = 'Пароль должен быть не короче 8 символов.';
  if (!values.confirmation) errors.confirmation = 'Повторите пароль.';
  else if (values.confirmation !== values.password) errors.confirmation = 'Пароли должны совпадать.';
  return errors;
}

export default function AuthPage() {
  const navigate = useNavigate();
  const { setUser, showToast } = useApp();

  const [view, setView] = useState('login'); // login | register | verify | reset | reset-sent | reset-new
  const [busy, setBusy] = useState(false);

  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginErrors, setLoginErrors] = useState({});
  const [loginError, setLoginError] = useState('');

  const [reg, setReg] = useState({ name: '', email: '', password: '', confirmation: '' });
  const [regErrors, setRegErrors] = useState({});
  const [regError, setRegError] = useState(null);

  const [verify, setVerify] = useState({ email: '', name: '', code: '', devCode: '', error: '' });
  const [resendLeft, setResendLeft] = useState(0);

  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [newPass, setNewPass] = useState({ password: '', confirmation: '' });
  const [newPassErrors, setNewPassErrors] = useState({});
  const [newPassDone, setNewPassDone] = useState(false);

  const [sample, setSample] = useState(makeSample);

  const tabLoginRef = useRef(null);
  const tabRegisterRef = useRef(null);

  useEffect(() => {
    if (resendLeft <= 0) return undefined;
    const timer = setTimeout(() => setResendLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendLeft]);

  const isRegisterView = view === 'register' || view === 'verify';
  const isResetView = view === 'reset' || view === 'reset-sent' || view === 'reset-new';
  const cardView =
    view === 'login' ? 'login' : isRegisterView ? 'register' : view === 'reset-new' ? 'reset-new' : 'reset';

  const switchView = (next) => {
    if (next === view) return;
    setLoginError('');
    setRegError(null);
    setResetError('');
    if (next === 'register') {
      if (!isRegisterView) setSample(makeSample());
      setReg((prev) => ({ ...prev, email: prev.email || login.email }));
      setRegErrors({});
    } else if (next === 'login') {
      setLogin((prev) => ({ ...prev, email: prev.email || reg.email || verify.email }));
      setLoginErrors({});
    } else if (next === 'reset') {
      setResetEmail((prev) => prev || login.email || reg.email);
    }
    setView(next);
  };

  const handleTabsKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let next;
    if (event.key === 'Home') next = 'login';
    else if (event.key === 'End') next = 'register';
    else next = view === 'login' ? 'register' : 'login';
    switchView(next);
    const target = next === 'login' ? tabLoginRef.current : tabRegisterRef.current;
    if (target) target.focus();
  };

  const startVerification = (email, name, devCode) => {
    setVerify({ email, name, code: '', devCode: devCode || '', error: '' });
    setResendLeft(RESEND_SECONDS);
    setView('verify');
  };

  /* ---------- Вход ---------- */

  const handleLogin = async (event) => {
    event.preventDefault();
    if (busy) return;
    const errors = validateLogin(login);
    setLoginErrors(errors);
    setLoginError('');
    if (Object.keys(errors).length) return;

    const email = login.email.trim().toLowerCase();
    setBusy(true);
    try {
      await api.login(email, login.password);
      const profile = getProfile(email);
      const name = profile.nickname || nameFromEmail(email);
      setUser({ name, email, nicknameChanged: profile.nicknameChanged });
      showToast(`С возвращением, ${name}!`);
      navigate('/');
    } catch (err) {
      if (err?.status === 403) {
        const profile = getProfile(email);
        startVerification(email, profile.nickname || nameFromEmail(email), '');
        api
          .resendCode(email)
          .then((data) => {
            if (data?.dev_verification_code) {
              setVerify((prev) => (prev.email === email ? { ...prev, devCode: data.dev_verification_code } : prev));
            }
          })
          .catch(() => {});
      } else if (err?.status === 401) {
        setLoginError('Неверная почта или пароль. Проверьте раскладку клавиатуры и Caps Lock.');
      } else {
        setLoginError(err?.message || 'Сервер не ответил. Проверьте подключение к интернету и попробуйте ещё раз.');
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Регистрация ---------- */

  const handleRegister = async (event) => {
    event.preventDefault();
    if (busy) return;
    const errors = validateRegister(reg);
    setRegErrors(errors);
    setRegError(null);
    if (Object.keys(errors).length) return;

    const name = reg.name.trim();
    const email = reg.email.trim().toLowerCase();
    setBusy(true);
    try {
      const data = await api.register(email, reg.password);
      saveProfile(email, { nickname: name, nicknameChanged: false });
      startVerification(email, name, data?.dev_verification_code || '');
      showToast('Код подтверждения отправлен на почту.');
    } catch (err) {
      if (err?.status === 409) {
        setRegError({ text: 'Аккаунт с этой почтой уже есть.', action: 'login', actionText: 'Войдите' });
      } else {
        setRegError({
          text: err?.message || 'Сервер не ответил. Проверьте подключение к интернету и попробуйте ещё раз.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Код подтверждения ---------- */

  const handleVerify = async (event) => {
    event.preventDefault();
    if (busy) return;
    const code = verify.code.trim();
    if (!/^\d{6}$/.test(code)) {
      setVerify((prev) => ({ ...prev, error: 'Введите шестизначный код из письма.' }));
      return;
    }
    setBusy(true);
    setVerify((prev) => ({ ...prev, error: '' }));
    try {
      await api.verifyEmail(verify.email, code);
      const profile = getProfile(verify.email);
      const name = verify.name || profile.nickname || nameFromEmail(verify.email);
      setUser({ name, email: verify.email, nicknameChanged: profile.nicknameChanged });
      showToast(`Добро пожаловать, ${name}!`);
      navigate('/');
    } catch (err) {
      let message;
      if (err?.status === 400) {
        message = String(err.message || '').toLowerCase().includes('срок')
          ? 'Срок действия кода истёк. Запросите новый код и попробуйте ещё раз.'
          : 'Код не совпадает. Проверьте цифры и попробуйте ещё раз.';
      } else if (err?.status === 404) {
        message = 'Пользователь с такой почтой не найден. Измените адрес и зарегистрируйтесь ещё раз.';
      } else {
        message = err?.message || 'Сервер не ответил. Проверьте подключение к интернету и попробуйте ещё раз.';
      }
      setVerify((prev) => ({ ...prev, error: message }));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (resendLeft > 0 || busy) return;
    setBusy(true);
    try {
      const data = await api.resendCode(verify.email);
      setVerify((prev) => ({
        ...prev,
        code: '',
        error: '',
        devCode: data?.dev_verification_code || prev.devCode,
      }));
      setResendLeft(RESEND_SECONDS);
      showToast('Новый код отправлен на почту.');
    } catch (err) {
      setVerify((prev) => ({
        ...prev,
        error: err?.message || 'Не удалось отправить код. Попробуйте ещё раз.',
      }));
    } finally {
      setBusy(false);
    }
  };

  const handleChangeEmail = () => {
    setReg((prev) => ({ ...prev, name: verify.name || prev.name, email: verify.email }));
    setRegErrors({});
    setRegError(null);
    setVerify({ email: '', name: '', code: '', devCode: '', error: '' });
    setResendLeft(0);
    setView('register');
  };

  /* ---------- Восстановление пароля ---------- */

  const handleResetStart = (event) => {
    event.preventDefault();
    const email = resetEmail.trim();
    if (!email) {
      setResetError('Введите почту.');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setResetError('Почта указана с ошибкой. Пример: name@example.com');
      return;
    }
    setResetError('');
    setView('reset-sent');
  };

  const handleNewPassword = (event) => {
    event.preventDefault();
    const errors = validateNewPassword(newPass);
    setNewPassErrors(errors);
    setNewPassDone(false);
    if (Object.keys(errors).length) return;
    setNewPassDone(true);
  };

  return (
    <main className="auth" id="main" tabIndex={-1}>
      <div className="authcard" data-view={cardView}>
        {isRegisterView && (
          <>
            <div className="authside">
              <svg className="authside__die" aria-hidden="true"><use href="#i-d20" /></svg>
              <h2 className="authside__title">Персонаж за минуту</h2>
              <p className="authside__text">
                Выберите расу и класс, а генератор подберёт характеристики по правилам D&amp;D 5e. Готового
                персонажа можно сохранить и скачать.
              </p>
            </div>

            <figure className="sample">
              <figcaption className="sample__cap">Так выглядит готовый персонаж</figcaption>
              <div className="sample__who" aria-live="polite">
                <p className="sample__name">{sample.name}</p>
                <p className="sample__sub">{sample.sub}</p>
              </div>
              <dl className="sample__abil">
                {ABILITIES.map((ab) => (
                  <div key={ab.key} className={`sample__cell${sample.bonus[ab.key] ? ' has-bonus' : ''}`}>
                    <dt><abbr title={ab.name}>{ab.short}</abbr></dt>
                    <dd>
                      <b>{signed(mod(sample.scores[ab.key]))}</b>
                      <span>{sample.scores[ab.key]}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="sample__vit">
                <span>Класс доспеха <b>{sample.ac}</b></span>
                <span>Хиты <b>{sample.hp}</b></span>
              </p>
              <button
                type="button"
                className="btn btn--ghost btn--sm sample__roll"
                onClick={() => setSample(makeSample())}
              >
                <svg aria-hidden="true"><use href="#i-d20" /></svg>
                Другой пример
              </button>
            </figure>
          </>
        )}

        {(view === 'login' || isRegisterView) && (
          <div className="authmain">
            <div className="tabs" role="tablist" aria-label="Вход или регистрация" onKeyDown={handleTabsKeyDown}>
              <button
                ref={tabLoginRef}
                type="button"
                className="tabs__tab"
                role="tab"
                id="tab-login"
                aria-controls="panel-login"
                aria-selected={view === 'login'}
                tabIndex={view === 'login' ? 0 : -1}
                onClick={() => switchView('login')}
              >
                Вход
              </button>
              <button
                ref={tabRegisterRef}
                type="button"
                className="tabs__tab"
                role="tab"
                id="tab-register"
                aria-controls="panel-register"
                aria-selected={isRegisterView}
                tabIndex={isRegisterView ? 0 : -1}
                onClick={() => switchView('register')}
              >
                Регистрация
              </button>
            </div>

            <section
              className="tabpanel"
              role="tabpanel"
              id="panel-login"
              aria-labelledby="tab-login"
              hidden={view !== 'login'}
            >
              {view === 'login' && (
                <form className="authform" onSubmit={handleLogin} noValidate>
                  <TextField
                    id="loginEmail"
                    name="email"
                    label="Почта"
                    type="email"
                    value={login.email}
                    onChange={(event) => {
                      const value = event.target.value;
                      setLogin((prev) => ({ ...prev, email: value }));
                      setLoginErrors((prev) => ({ ...prev, email: '' }));
                      setLoginError('');
                    }}
                    message={loginErrors.email || ''}
                    isError={Boolean(loginErrors.email)}
                    autoComplete="username"
                    inputMode="email"
                    maxLength={254}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <PasswordField
                    id="loginPassword"
                    name="password"
                    label="Пароль"
                    value={login.password}
                    onChange={(event) => {
                      const value = event.target.value;
                      setLogin((prev) => ({ ...prev, password: value }));
                      setLoginErrors((prev) => ({ ...prev, password: '' }));
                      setLoginError('');
                    }}
                    message={loginErrors.password || ''}
                    isError={Boolean(loginErrors.password)}
                    autoComplete="current-password"
                    labelExtra={(
                      <button type="button" className="link" onClick={() => switchView('reset')}>
                        Забыли пароль?
                      </button>
                    )}
                  />
                  {loginError && (
                    <div className="alert alert--err" role="alert">
                      <svg aria-hidden="true"><use href="#i-alert" /></svg>
                      <span>{loginError}</span>
                    </div>
                  )}
                  <button type="submit" className="btn btn--primary btn--wide" disabled={busy} aria-busy={busy}>
                    {busy && <svg className="btn__spin" aria-hidden="true"><use href="#i-d20" /></svg>}
                    <span>{busy ? 'Входим…' : 'Войти'}</span>
                  </button>
                </form>
              )}
            </section>

            <section
              className="tabpanel"
              role="tabpanel"
              id="panel-register"
              aria-labelledby="tab-register"
              hidden={!isRegisterView}
            >
              {view === 'register' && (
                <form className="authform" onSubmit={handleRegister} noValidate>
                  <TextField
                    id="regName"
                    name="name"
                    label="Ник"
                    value={reg.name}
                    onChange={(event) => {
                      const value = event.target.value;
                      setReg((prev) => ({ ...prev, name: value }));
                      setRegErrors((prev) => ({ ...prev, name: '' }));
                      setRegError(null);
                    }}
                    message={regErrors.name || NICK_HELP}
                    isError={Boolean(regErrors.name)}
                    autoComplete="nickname"
                    maxLength={30}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <TextField
                    id="regEmail"
                    name="email"
                    label="Почта"
                    type="email"
                    value={reg.email}
                    onChange={(event) => {
                      const value = event.target.value;
                      setReg((prev) => ({ ...prev, email: value }));
                      setRegErrors((prev) => ({ ...prev, email: '' }));
                      setRegError(null);
                    }}
                    message={regErrors.email || EMAIL_HELP}
                    isError={Boolean(regErrors.email)}
                    autoComplete="email"
                    inputMode="email"
                    maxLength={254}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <PasswordField
                    id="regPassword"
                    name="password"
                    label="Пароль"
                    value={reg.password}
                    onChange={(event) => {
                      const value = event.target.value;
                      setReg((prev) => ({ ...prev, password: value }));
                      setRegErrors((prev) => ({ ...prev, password: '' }));
                      setRegError(null);
                    }}
                    message={regErrors.password || PASSWORD_HELP}
                    isError={Boolean(regErrors.password)}
                    autoComplete="new-password"
                  />
                  <PasswordField
                    id="regConfirmation"
                    name="confirmation"
                    label="Повторите пароль"
                    value={reg.confirmation}
                    onChange={(event) => {
                      const value = event.target.value;
                      setReg((prev) => ({ ...prev, confirmation: value }));
                      setRegErrors((prev) => ({ ...prev, confirmation: '' }));
                      setRegError(null);
                    }}
                    message={regErrors.confirmation || ''}
                    isError={Boolean(regErrors.confirmation)}
                    autoComplete="new-password"
                  />
                  {regError && (
                    <div className="alert alert--err" role="alert">
                      <svg aria-hidden="true"><use href="#i-alert" /></svg>
                      <div>
                        {regError.text}{' '}
                        {regError.action === 'login' && (
                          <a
                            href="#login"
                            onClick={(event) => {
                              event.preventDefault();
                              setRegError(null);
                              switchView('login');
                            }}
                          >
                            {regError.actionText}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  <button type="submit" className="btn btn--primary btn--wide" disabled={busy} aria-busy={busy}>
                    {busy && <svg className="btn__spin" aria-hidden="true"><use href="#i-d20" /></svg>}
                    <span>{busy ? 'Отправляем код…' : 'Получить код'}</span>
                  </button>
                </form>
              )}

              {view === 'verify' && (
                <section className="register-confirmation" aria-labelledby="registration-confirmation-title">
                  <h2 id="registration-confirmation-title">Подтвердите почту</h2>
                  <div className="verification">
                    <p className="verification__address">
                      Введите шестизначный код для адреса <strong>{verify.email}</strong>.
                    </p>
                    {verify.devCode && (
                      <p className="verification__demo">
                        <strong>{verify.devCode}</strong>
                        <span>Демо-режим: письма не отправляются, код взят из ответа сервера.</span>
                      </p>
                    )}
                    <form className="authform" onSubmit={handleVerify} noValidate>
                      <div className="verification__field">
                        <div className="field">
                          <div className="field__caption">
                            <label className="field__label" htmlFor="verifyCode">Код подтверждения</label>
                          </div>
                          <div className="input">
                            <input
                              id="verifyCode"
                              name="code"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              required
                              value={verify.code}
                              aria-describedby="verifyCode-message"
                              aria-invalid={verify.error ? true : undefined}
                              onChange={(event) => {
                                const value = event.target.value.replace(/\D/g, '').slice(0, 6);
                                setVerify((prev) => ({ ...prev, code: value, error: '' }));
                              }}
                            />
                          </div>
                          <p id="verifyCode-message" className="field__msg">{CODE_HELP}</p>
                        </div>
                      </div>
                      {verify.error && (
                        <div className="alert alert--err" role="alert">
                          <svg aria-hidden="true"><use href="#i-alert" /></svg>
                          <div>{verify.error}</div>
                        </div>
                      )}
                      <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy}>
                        {busy && <svg className="btn__spin" aria-hidden="true"><use href="#i-d20" /></svg>}
                        <span>{busy ? 'Проверяем…' : 'Подтвердить почту'}</span>
                      </button>
                    </form>
                    <div className="verification__actions">
                      <button
                        className="link"
                        type="button"
                        disabled={resendLeft > 0 || busy}
                        onClick={handleResend}
                      >
                        {resendLeft > 0 ? `Новый код через ${resendLeft} с` : 'Отправить код ещё раз'}
                      </button>
                      <button className="link" type="button" onClick={handleChangeEmail}>
                        Изменить адрес
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </section>
          </div>
        )}

        {view === 'reset' && (
          <section className="authreset" aria-labelledby="reset-title">
            <div className="authreset__form">
              <h1 className="authreset__title" id="reset-title">Восстановление пароля</h1>
              <p className="authreset__text">
                Укажите почту, с которой регистрировались. Пришлём на неё ссылку, по которой можно задать новый
                пароль.
              </p>
              <form className="authform" onSubmit={handleResetStart} noValidate>
                <TextField
                  id="resetEmail"
                  name="email"
                  label="Почта"
                  type="email"
                  value={resetEmail}
                  onChange={(event) => {
                    setResetEmail(event.target.value);
                    setResetError('');
                  }}
                  message={resetError}
                  isError={Boolean(resetError)}
                  autoComplete="email"
                  inputMode="email"
                  maxLength={254}
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button type="submit" className="btn btn--primary btn--wide">
                  <span>Отправить ссылку</span>
                </button>
              </form>
            </div>
            <button type="button" className="link authreset__back" onClick={() => switchView('login')}>
              Вернуться ко входу
            </button>
          </section>
        )}

        {view === 'reset-sent' && (
          <section className="authreset" aria-labelledby="reset-sent-title">
            <div className="authdone">
              <svg className="authdone__icon" aria-hidden="true"><use href="#i-mail" /></svg>
              <h1 className="authreset__title" id="reset-sent-title">Проверьте почту</h1>
              <p className="authreset__text">
                Если аккаунт с адресом <b>{resetEmail.trim()}</b> есть, мы отправили на него ссылку. Письмо может
                прийти не сразу, загляните и в папку «Спам».
              </p>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  setNewPass({ password: '', confirmation: '' });
                  setNewPassErrors({});
                  setNewPassDone(false);
                  setView('reset-new');
                }}
              >
                Открыть ссылку из письма
              </button>
            </div>
            <button type="button" className="link authreset__back" onClick={() => switchView('login')}>
              Вернуться ко входу
            </button>
          </section>
        )}

        {view === 'reset-new' && (
          <section className="authreset" aria-labelledby="reset-title">
            <div className="authreset__form">
              <h1 className="authreset__title" id="reset-title">Новый пароль</h1>
              <p className="authreset__text">Придумайте пароль из восьми или более символов.</p>
              <form className="authform" onSubmit={handleNewPassword} noValidate>
                <PasswordField
                  id="newPassword"
                  name="password"
                  label="Новый пароль"
                  value={newPass.password}
                  onChange={(event) => {
                    const value = event.target.value;
                    setNewPass((prev) => ({ ...prev, password: value }));
                    setNewPassErrors((prev) => ({ ...prev, password: '' }));
                    setNewPassDone(false);
                  }}
                  message={newPassErrors.password || ''}
                  isError={Boolean(newPassErrors.password)}
                  autoComplete="new-password"
                />
                <PasswordField
                  id="newPasswordConfirm"
                  name="confirmation"
                  label="Повторите пароль"
                  value={newPass.confirmation}
                  onChange={(event) => {
                    const value = event.target.value;
                    setNewPass((prev) => ({ ...prev, confirmation: value }));
                    setNewPassErrors((prev) => ({ ...prev, confirmation: '' }));
                    setNewPassDone(false);
                  }}
                  message={newPassErrors.confirmation || ''}
                  isError={Boolean(newPassErrors.confirmation)}
                  autoComplete="new-password"
                />
                {newPassDone && (
                  <div className="alert alert--ok" role="status">
                    <svg aria-hidden="true"><use href="#i-check" /></svg>
                    <span>
                      Форма заполнена верно. Сервер пока не поддерживает смену пароля, поэтому в демо-режиме он не
                      изменился.
                    </span>
                  </div>
                )}
                <button type="submit" className="btn btn--primary btn--wide">
                  <span>Сохранить пароль</span>
                </button>
              </form>
            </div>
            <button type="button" className="link authreset__back" onClick={() => switchView('login')}>
              Вернуться ко входу
            </button>
          </section>
        )}
      </div>

      {isResetView && (
        <p className="authnote">
          Восстановление пароля пока работает в демонстрационном режиме: сервер не отправляет письма и не меняет
          пароль.
        </p>
      )}
    </main>
  );
}

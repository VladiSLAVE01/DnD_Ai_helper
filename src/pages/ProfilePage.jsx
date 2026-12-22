import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import PasswordField from '../components/PasswordField';
import TextField from '../components/TextField';
import { getProfile, saveProfile } from '../utils/profile';
import { useApp } from '../context/context';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NICK_RE = /^[A-Za-z]+$/;
const CODE_HELP = 'Код действует 10 минут.';
const RESEND_SECONDS = 30;

const THEMES = [
  { value: 'dark', label: 'Тёмная', icon: 'i-moon' },
  { value: 'light', label: 'Светлая', icon: 'i-sun' },
  { value: 'system', label: 'Как в системе', icon: 'i-monitor' },
];

function makeCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateUser, theme, setTheme, logout, showToast } = useApp();

  const [profile, setProfile] = useState(() => (user ? getProfile(user.email) : null));
  const [openSection, setOpenSection] = useState(null); // 'nick' | 'email' | 'password' | null

  const [nick, setNick] = useState({ value: '', error: '' });
  const [emailForm, setEmailForm] = useState({ email: '', current: '', errors: {} });
  const [emailCode, setEmailCode] = useState({ value: '', error: '' });
  const [resendLeft, setResendLeft] = useState(0);
  const [pass, setPass] = useState({ current: '', password: '', confirmation: '', errors: {}, notice: '' });

  useEffect(() => {
    if (resendLeft <= 0) return undefined;
    const timer = setTimeout(() => setResendLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendLeft]);

  if (!user) return <Navigate to="/auth" replace />;

  const accountEmail = user.email;
  const currentEmail = profile?.email || accountEmail;
  const pendingEmail = profile?.pendingEmail || null;
  const pendingCode = profile?.pendingCode || null;
  const nicknameLocked = Boolean(profile?.nicknameChanged || user.nicknameChanged);
  const nickname = user.name || 'Hero';

  const nickOpen = openSection === 'nick';
  const emailOpen = openSection === 'email';
  const passOpen = openSection === 'password';

  const toggle = (key) => {
    if (openSection === key) {
      setOpenSection(null);
      return;
    }
    setOpenSection(key);
    if (key === 'nick') setNick({ value: nickname, error: '' });
    if (key === 'email') {
      setEmailForm({ email: '', current: '', errors: {} });
      setEmailCode({ value: '', error: '' });
      setResendLeft(pendingEmail ? RESEND_SECONDS : 0);
    }
    if (key === 'password') {
      setPass({ current: '', password: '', confirmation: '', errors: {}, notice: '' });
    }
  };

  /* ---------- Ник ---------- */

  const handleNickSubmit = (event) => {
    event.preventDefault();
    const value = nick.value.trim();
    if (!value) {
      setNick({ value: nick.value, error: 'Введите ник.' });
      return;
    }
    if (!NICK_RE.test(value)) {
      setNick({ value: nick.value, error: 'Ник может содержать только латинские буквы A–Z.' });
      return;
    }
    if (value === nickname) {
      setNick({ value: nick.value, error: 'Это ваш текущий ник.' });
      return;
    }
    updateUser({ name: value, nicknameChanged: true });
    saveProfile(accountEmail, { nickname: value, nicknameChanged: true });
    setProfile(getProfile(accountEmail));
    setOpenSection(null);
    showToast('Ник изменён. Повторно изменить его уже не получится.');
  };

  /* ---------- Почта ---------- */

  const handleEmailSubmit = (event) => {
    event.preventDefault();
    const nextEmail = emailForm.email.trim().toLowerCase();
    const errors = {};
    if (!nextEmail) errors.email = 'Введите почту.';
    else if (!EMAIL_RE.test(nextEmail)) errors.email = 'Почта указана с ошибкой. Пример: name@example.com';
    else if (nextEmail === String(currentEmail).toLowerCase()) errors.email = 'Это уже ваш текущий адрес.';
    if (!emailForm.current) errors.current = 'Введите текущий пароль.';
    setEmailForm((prev) => ({ ...prev, errors }));
    if (Object.keys(errors).length) return;

    const code = makeCode();
    saveProfile(accountEmail, { pendingEmail: nextEmail, pendingCode: code });
    setProfile(getProfile(accountEmail));
    setEmailCode({ value: '', error: '' });
    setResendLeft(RESEND_SECONDS);
    showToast('Код подтверждения отправлен на новый адрес.');
  };

  const handleEmailVerify = (event) => {
    event.preventDefault();
    if (!pendingEmail) return;
    const value = emailCode.value.trim();
    if (!/^\d{6}$/.test(value) || value !== pendingCode) {
      setEmailCode((prev) => ({
        ...prev,
        error: 'Код не совпадает. Проверьте цифры и попробуйте ещё раз.',
      }));
      return;
    }
    saveProfile(accountEmail, { email: pendingEmail, pendingEmail: null, pendingCode: null });
    setProfile(getProfile(accountEmail));
    setEmailCode({ value: '', error: '' });
    setResendLeft(0);
    setOpenSection(null);
    showToast('Почта изменена в демо-режиме: сервер пока не поддерживает смену адреса.');
  };

  const handleEmailResend = () => {
    if (resendLeft > 0 || !pendingEmail) return;
    const code = makeCode();
    saveProfile(accountEmail, { pendingCode: code });
    setProfile(getProfile(accountEmail));
    setEmailCode({ value: '', error: '' });
    setResendLeft(RESEND_SECONDS);
    showToast('Новый код отправлен на новый адрес.');
  };

  const handleEmailCancel = () => {
    saveProfile(accountEmail, { pendingEmail: null, pendingCode: null });
    setProfile(getProfile(accountEmail));
    setEmailCode({ value: '', error: '' });
    setResendLeft(0);
    setEmailForm({ email: '', current: '', errors: {} });
    showToast('Смена почты отменена.');
  };

  /* ---------- Пароль ---------- */

  const handlePasswordSubmit = (event) => {
    event.preventDefault();
    const errors = {};
    if (!pass.current) errors.current = 'Введите текущий пароль.';
    if (!pass.password) errors.password = 'Введите пароль.';
    else if (pass.password.length < 8) errors.password = 'Пароль должен быть не короче 8 символов.';
    if (!pass.confirmation) errors.confirmation = 'Повторите пароль.';
    else if (pass.confirmation !== pass.password) errors.confirmation = 'Пароли должны совпадать.';
    if (Object.keys(errors).length) {
      setPass((prev) => ({ ...prev, errors, notice: '' }));
      return;
    }
    setPass((prev) => ({
      ...prev,
      errors: {},
      notice:
        'Форма заполнена верно. Сервер пока не поддерживает смену пароля, поэтому в демо-режиме пароль не изменён.',
    }));
  };

  const handleLogout = () => {
    logout();
    showToast('Вы вышли из аккаунта.');
    navigate('/auth', { replace: true });
  };

  return (
    <main id="main" className="page profile-page" tabIndex={-1}>
      <div className="page__head">
        <h1>Профиль и настройки</h1>
      </div>

      <div className="profile-grid">
        <section className="panel profile-account" aria-labelledby="account-title">
          <h2 className="panel__title" id="account-title">Учётная запись</h2>

          <div className="profile-setting">
            <div className="profile-setting__row">
              <div className="profile-setting__summary">
                <h3 id="profile-nick-title">Ник</h3>
                <p className="profile-setting__value">{nickname}</p>
                <p className="profile-setting__note">
                  {nicknameLocked
                    ? 'Ник уже изменён один раз.'
                    : 'После регистрации ник можно изменить только один раз.'}
                </p>
              </div>
              {!nicknameLocked && (
                <button
                  className="btn btn--secondary profile-setting__action"
                  type="button"
                  aria-label={nickOpen ? 'Закрыть раздел «Ник»' : 'Изменить ник'}
                  aria-expanded={nickOpen}
                  aria-controls="profile-nick-form"
                  onClick={() => toggle('nick')}
                >
                  {nickOpen ? 'Закрыть' : 'Изменить'}
                </button>
              )}
            </div>
            <div className="profile-setting__body" id="profile-nick-form" hidden={!nickOpen}>
              {nickOpen && (
                <form className="authform" aria-labelledby="profile-nick-title" noValidate onSubmit={handleNickSubmit}>
                  <TextField
                    id="profileNick"
                    name="name"
                    label="Новый ник"
                    value={nick.value}
                    onChange={(event) => setNick({ value: event.target.value, error: '' })}
                    message={nick.error || 'Только латинские буквы A–Z.'}
                    isError={Boolean(nick.error)}
                    autoComplete="nickname"
                    maxLength={30}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <button className="btn btn--primary" type="submit">
                    <span>Сохранить ник</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="profile-setting">
            <div className="profile-setting__row">
              <div className="profile-setting__summary">
                <h3 id="profile-email-title">Почта</h3>
                <p className="profile-setting__value">{currentEmail}</p>
                {pendingEmail && <p className="profile-setting__note">Новый адрес ожидает подтверждения.</p>}
              </div>
              <button
                className="btn btn--secondary profile-setting__action"
                type="button"
                aria-label={emailOpen ? 'Закрыть раздел «Почта»' : 'Сменить почту'}
                aria-expanded={emailOpen}
                aria-controls="profile-email-form"
                onClick={() => toggle('email')}
              >
                {emailOpen ? 'Закрыть' : 'Изменить'}
              </button>
            </div>
            <div className="profile-setting__body" id="profile-email-form" hidden={!emailOpen}>
              {emailOpen && pendingEmail && (
                <div className="verification">
                  <p className="verification__address">
                    Введите шестизначный код для адреса <strong>{pendingEmail}</strong>.
                  </p>
                  {pendingCode && (
                    <p className="verification__demo">
                      <strong>{pendingCode}</strong>
                      <span>Демо-режим: письма не отправляются, код хранится только в этом браузере.</span>
                    </p>
                  )}
                  <form className="authform" noValidate onSubmit={handleEmailVerify}>
                    <div className="verification__field">
                      <div className="field">
                        <div className="field__caption">
                          <label className="field__label" htmlFor="profileEmailCode">Код подтверждения</label>
                        </div>
                        <div className="input">
                          <input
                            id="profileEmailCode"
                            name="code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            required
                            value={emailCode.value}
                            aria-describedby="profileEmailCode-message"
                            aria-invalid={emailCode.error ? true : undefined}
                            onChange={(event) => {
                              const value = event.target.value.replace(/\D/g, '').slice(0, 6);
                              setEmailCode({ value, error: '' });
                            }}
                          />
                        </div>
                        <p id="profileEmailCode-message" className="field__msg">{CODE_HELP}</p>
                      </div>
                    </div>
                    {emailCode.error && (
                      <div className="alert alert--err" role="alert">
                        <svg aria-hidden="true"><use href="#i-alert" /></svg>
                        <div>{emailCode.error}</div>
                      </div>
                    )}
                    <button className="btn btn--primary" type="submit">
                      <span>Подтвердить почту</span>
                    </button>
                  </form>
                  <div className="verification__actions">
                    <button
                      className="link"
                      type="button"
                      disabled={resendLeft > 0}
                      onClick={handleEmailResend}
                    >
                      {resendLeft > 0 ? `Новый код через ${resendLeft} с` : 'Отправить код ещё раз'}
                    </button>
                    <button className="link" type="button" onClick={handleEmailCancel}>
                      Отменить смену почты
                    </button>
                  </div>
                </div>
              )}

              {emailOpen && !pendingEmail && (
                <form className="authform" aria-labelledby="profile-email-title" noValidate onSubmit={handleEmailSubmit}>
                  <TextField
                    id="profileEmail"
                    name="email"
                    label="Новая почта"
                    type="email"
                    value={emailForm.email}
                    onChange={(event) => {
                      const value = event.target.value;
                      setEmailForm((prev) => ({ ...prev, email: value, errors: { ...prev.errors, email: '' } }));
                    }}
                    message={emailForm.errors.email || ''}
                    isError={Boolean(emailForm.errors.email)}
                    autoComplete="email"
                    inputMode="email"
                    maxLength={254}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <PasswordField
                    id="profileCurrentPassword"
                    name="current"
                    label="Текущий пароль"
                    value={emailForm.current}
                    onChange={(event) => {
                      const value = event.target.value;
                      setEmailForm((prev) => ({ ...prev, current: value, errors: { ...prev.errors, current: '' } }));
                    }}
                    message={emailForm.errors.current || ''}
                    isError={Boolean(emailForm.errors.current)}
                    autoComplete="current-password"
                  />
                  <p className="field__msg">
                    Сервер пока не поддерживает смену почты: в демо-режиме адрес меняется только в этом браузере.
                  </p>
                  <button className="btn btn--primary" type="submit">
                    <span>Получить код</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="profile-setting">
            <div className="profile-setting__row">
              <div className="profile-setting__summary">
                <h3 id="profile-password-title">Пароль</h3>
              </div>
              <button
                className="btn btn--secondary profile-setting__action"
                type="button"
                aria-label={passOpen ? 'Закрыть раздел «Пароль»' : 'Изменить пароль'}
                aria-expanded={passOpen}
                aria-controls="profile-password-form"
                onClick={() => toggle('password')}
              >
                {passOpen ? 'Закрыть' : 'Изменить'}
              </button>
            </div>
            <div className="profile-setting__body" id="profile-password-form" hidden={!passOpen}>
              {passOpen && (
                <form
                  className="authform"
                  aria-labelledby="profile-password-title"
                  noValidate
                  onSubmit={handlePasswordSubmit}
                >
                  <PasswordField
                    id="profilePassCurrent"
                    name="current"
                    label="Текущий пароль"
                    value={pass.current}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPass((prev) => ({
                        ...prev,
                        current: value,
                        errors: { ...prev.errors, current: '' },
                        notice: '',
                      }));
                    }}
                    message={pass.errors.current || ''}
                    isError={Boolean(pass.errors.current)}
                    autoComplete="current-password"
                  />
                  <PasswordField
                    id="profilePassNew"
                    name="password"
                    label="Новый пароль"
                    value={pass.password}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPass((prev) => ({
                        ...prev,
                        password: value,
                        errors: { ...prev.errors, password: '' },
                        notice: '',
                      }));
                    }}
                    message={pass.errors.password || 'Не короче 8 символов.'}
                    isError={Boolean(pass.errors.password)}
                    autoComplete="new-password"
                  />
                  <PasswordField
                    id="profilePassConfirm"
                    name="confirmation"
                    label="Повторите пароль"
                    value={pass.confirmation}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPass((prev) => ({
                        ...prev,
                        confirmation: value,
                        errors: { ...prev.errors, confirmation: '' },
                        notice: '',
                      }));
                    }}
                    message={pass.errors.confirmation || ''}
                    isError={Boolean(pass.errors.confirmation)}
                    autoComplete="new-password"
                  />
                  {pass.notice && (
                    <div className="alert alert--ok" role="status">
                      <svg aria-hidden="true"><use href="#i-check" /></svg>
                      <span>{pass.notice}</span>
                    </div>
                  )}
                  <button className="btn btn--primary" type="submit">
                    <span>Обновить пароль</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        <div className="profile-aside">
          <section className="panel profile-appearance" aria-labelledby="appearance-title">
            <h2 className="panel__title" id="appearance-title">Оформление</h2>
            <fieldset className="theme-options">
              <legend className="sr-only">Тема оформления</legend>
              {THEMES.map((item) => (
                <label key={item.value}>
                  <input
                    type="radio"
                    name="theme-choice"
                    value={item.value}
                    checked={theme === item.value}
                    onChange={() => setTheme(item.value)}
                  />
                  <svg aria-hidden="true"><use href={`#${item.icon}`} /></svg>
                  {item.label}
                </label>
              ))}
            </fieldset>
          </section>
          <button className="btn btn--secondary profile-signout" type="button" onClick={handleLogout}>
            <svg aria-hidden="true"><use href="#i-logout" /></svg>
            Выйти из аккаунта
          </button>
        </div>
      </div>
    </main>
  );
}

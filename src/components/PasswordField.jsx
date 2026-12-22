import { useState } from 'react';

export default function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  message,
  isError = false,
  autoComplete = 'current-password',
  disabled = false,
  maxLength = 128,
  labelExtra = null,
}) {
  const [visible, setVisible] = useState(false);
  const messageId = `${id}-message`;
  const hasMessage = message !== undefined;

  return (
    <div className="field">
      {labelExtra ? (
        <div className="field__top">
          <label className="field__label" htmlFor={id}>{label}</label>
          {labelExtra}
        </div>
      ) : (
        <div className="field__caption">
          <label className="field__label" htmlFor={id}>{label}</label>
        </div>
      )}
      <div className="input input--pass">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          maxLength={maxLength}
          required
          disabled={disabled}
          aria-invalid={isError || undefined}
          aria-describedby={hasMessage ? messageId : undefined}
        />
        <button
          type="button"
          className="input__eye"
          aria-controls={id}
          aria-pressed={visible}
          aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
          disabled={disabled}
          onClick={() => setVisible((prev) => !prev)}
        >
          <svg aria-hidden="true">
            <use href={visible ? '#i-eye-off' : '#i-eye'} />
          </svg>
        </button>
      </div>
      {hasMessage && (
        <p id={messageId} className={`field__msg${isError ? ' is-error' : ''}`}>
          {message}
        </p>
      )}
    </div>
  );
}

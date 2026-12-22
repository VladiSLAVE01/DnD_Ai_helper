export default function TextField({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  message = '',
  isError = false,
  autoComplete,
  inputMode,
  maxLength,
  placeholder,
  disabled = false,
  required = true,
  autoCapitalize,
  spellCheck,
  labelExtra = null,
  inputRef,
  onKeyDown,
  onBlur,
}) {
  const messageId = `${id}-message`;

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
      <div className="input">
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          autoCapitalize={autoCapitalize}
          spellCheck={spellCheck}
          ref={inputRef}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          aria-invalid={isError || undefined}
          aria-describedby={messageId}
        />
      </div>
      <p id={messageId} className={`field__msg${isError ? ' is-error' : ''}`}>
        {message}
      </p>
    </div>
  );
}

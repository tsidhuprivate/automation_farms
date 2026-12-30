import { useId, useState } from 'react';

export function Field({ label, hint, ...input }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} required aria-describedby={hint && `${id}-hint`} {...input} />
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export const UsernameField = (props) => (
  <Field label="Username" name="username" autoComplete="username" autoCapitalize="none"
    spellCheck="false" minLength={3} maxLength={30}
    hint="3 to 30 letters, numbers or underscores." {...props} />
);

export const EmailField = (props) => (
  <Field label="Email" name="email" type="email" autoComplete="email" maxLength={254} {...props} />
);

export const CurrentPasswordField = (props) => (
  <Field label="Current password" name="password" type="password"
    autoComplete="current-password" {...props} />
);

export function NewPasswordFields({ label = 'New password' }) {
  return (
    <>
      <Field label={label} name="newPassword" type="password" autoComplete="new-password"
        minLength={12} maxLength={128} hint="At least 12 characters. A few random words work well." />
      <Field label={`Repeat ${label.toLowerCase()}`} name="repeated" type="password"
        autoComplete="new-password" />
    </>
  );
}

export function checkRepeated({ newPassword, repeated }) {
  if (newPassword !== repeated) throw new Error('The two passwords do not match.');
}

// Calls onSubmit with the field values. Shows any error it throws, or `done` if it
// succeeds.
export function Form({ onSubmit, button, done, className, children }) {
  const [status, setStatus] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus({ busy: true });
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      form.reset();
      setStatus({ done });
    } catch (error) {
      setStatus({ error: error.message });
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {children}
      {status.error && <p className="error" role="alert">{status.error}</p>}
      {status.done && <p role="status">{status.done}</p>}
      <button className={className} disabled={status.busy}>
        {status.busy ? 'Please wait…' : button}
      </button>
    </form>
  );
}

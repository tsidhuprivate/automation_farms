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

// Calls onSubmit with the field values, and shows any error it throws.
export function Form({ onSubmit, button, danger, children }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    setBusy(true);
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      form.reset();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button className={danger ? 'danger' : undefined} disabled={busy}>
        {busy ? 'Please wait…' : button}
      </button>
    </form>
  );
}

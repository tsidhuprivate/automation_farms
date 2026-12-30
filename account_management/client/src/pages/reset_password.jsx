import { useState } from 'react';
import { Link } from 'react-router';
import { request } from '../api.js';
import { checkRepeated, Form, NewPasswordFields } from '../form.jsx';

export function ResetPassword({ onUser }) {
  const [done, setDone] = useState(false);

  async function reset(values) {
    checkRepeated(values);
    const token = window.location.hash.slice(1);
    await request('PUT', '/password_reset', { token, newPassword: values.newPassword });
    // A reset signs out every device, including this one.
    onUser(null);
    setDone(true);
  }

  if (done) {
    return (
      <>
        <h2>Password changed</h2>
        <p role="status">You can now <Link to="/sign_in">sign in</Link> with your new password.</p>
      </>
    );
  }
  return (
    <>
      <h2>Choose a new password</h2>
      <Form button="Save password" onSubmit={reset}>
        <NewPasswordFields />
      </Form>
      <p><Link to="/forgot_password">Ask for a new link</Link></p>
    </>
  );
}

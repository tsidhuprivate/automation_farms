import { useState } from 'react';
import { request } from '../api.js';
import { Field, Form } from '../form.jsx';

export function Account({ user, onUser }) {
  const [message, setMessage] = useState('');

  // If the session has ended, go back to the sign-in page.
  async function send(...args) {
    try {
      return await request(...args);
    } catch (error) {
      if (error.status === 401) onUser(null);
      throw error;
    }
  }

  async function changePassword({ currentPassword, newPassword, repeated }) {
    setMessage('');
    if (newPassword !== repeated) throw new Error('The two new passwords do not match.');
    await send('PUT', '/account/password', { currentPassword, newPassword });
    setMessage('Your password has been changed. Other devices have been signed out.');
  }

  async function signOut() {
    await send('DELETE', '/session');
    onUser(null);
  }

  async function deleteAccount({ password }) {
    await send('DELETE', '/account', { password });
    onUser(null);
  }

  return (
    <>
      <h2>Your account</h2>
      <p>Signed in as <strong>{user.username}</strong></p>
      <Form button="Sign out" onSubmit={signOut} />

      <h3>Change password</h3>
      <Form button="Change password" onSubmit={changePassword}>
        <input type="hidden" autoComplete="username" value={user.username} readOnly />
        <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" />
        <Field label="New password" name="newPassword" type="password" autoComplete="new-password"
          minLength={10} maxLength={128} hint="At least 10 characters." />
        <Field label="Repeat new password" name="repeated" type="password" autoComplete="new-password" />
      </Form>
      {message && <p role="status">{message}</p>}

      <details>
        <summary>Delete account</summary>
        <p>This permanently deletes your account. It cannot be undone.</p>
        <Form button="Delete my account" danger onSubmit={deleteAccount}>
          <Field label="Password" name="password" type="password" autoComplete="current-password" />
        </Form>
      </details>
    </>
  );
}

import { request } from '../api.js';
import {
  checkRepeated, CurrentPasswordField, EmailField, Form, NewPasswordFields, UsernameField,
} from '../form.jsx';
import { GoogleLink, GoogleProblem } from '../google.jsx';

export function Account({ user, options, onUser }) {
  // Sends a change, then shows the account as it is now. If the session has ended,
  // that leads back to the sign-in page.
  async function change(method, path, body) {
    try {
      return await request(method, path, body);
    } finally {
      const current = await request('GET', '/account').catch((error) =>
        (error.status === 401 ? null : user));
      onUser(current);
    }
  }

  const confirm = user.needsPassword && <CurrentPasswordField />;

  return (
    <>
      <h2>Your account</h2>
      <GoogleProblem />
      <p>
        Signed in as <strong>{user.username}</strong><br />
        {user.email}
      </p>
      <Form button="Sign out" className="outline" onSubmit={() => change('DELETE', '/session')} />

      <details>
        <summary>Change username</summary>
        <Form
          button="Save username"
          done="Your username has been changed."
          onSubmit={(values) => change('PUT', '/account/username', values)}
        >
          <UsernameField label="New username" autoComplete="off" />
        </Form>
      </details>

      <details>
        <summary>Change email</summary>
        <Form
          button="Save email"
          done="Your email has been changed."
          onSubmit={(values) => change('PUT', '/account/email', values)}
        >
          <EmailField label="New email" />
          {confirm}
        </Form>
      </details>

      <details>
        <summary>{user.hasPassword ? 'Change password' : 'Set a password'}</summary>
        <Form
          button="Save password"
          done="Your password has been saved. Other devices have been signed out."
          onSubmit={(values) => {
            checkRepeated(values);
            const { password: currentPassword, newPassword } = values;
            return change('PUT', '/account/password', { currentPassword, newPassword });
          }}
        >
          <input type="hidden" autoComplete="username" value={user.username} readOnly />
          {confirm}
          <NewPasswordFields />
        </Form>
      </details>

      {options.google && !user.hasGoogle && (
        <details>
          <summary>Connect Google</summary>
          <Form
            button="Continue to Google"
            onSubmit={async (values) => {
              const { url } = await change('POST', '/google/connect', values);
              window.location.assign(url);
            }}
          >
            {confirm}
          </Form>
        </details>
      )}

      {options.google && user.hasGoogle && user.hasPassword && (
        <details>
          <summary>Disconnect Google</summary>
          <Form
            button="Disconnect Google"
            onSubmit={(values) => change('DELETE', '/google', values)}
          >
            {confirm}
          </Form>
        </details>
      )}

      <details>
        <summary>Delete account</summary>
        <p>This permanently deletes your account. It cannot be undone.</p>
        <Form
          button="Delete my account"
          className="danger"
          onSubmit={(values) => change('DELETE', '/account', values)}
        >
          {confirm}
        </Form>
      </details>

      {options.google && !user.hasPassword && (
        <>
          <p className="hint">
            You have no password, so some changes need a Google sign-in from the last 10 minutes.
          </p>
          <GoogleLink>Sign in with Google again</GoogleLink>
        </>
      )}
    </>
  );
}

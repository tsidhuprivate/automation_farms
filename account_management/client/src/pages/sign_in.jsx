import { Link } from 'react-router';
import { request } from '../api.js';
import { CurrentPasswordField, Form, UsernameField } from '../form.jsx';
import { GoogleLink, GoogleProblem } from '../google.jsx';

export function SignIn({ options, onUser }) {
  return (
    <>
      <h2>Sign in</h2>
      <GoogleProblem />
      <Form
        button="Sign in"
        onSubmit={async (values) => onUser(await request('POST', '/session', values))}
      >
        <UsernameField label="Username or email" hint={null} minLength={null} maxLength={254} />
        <CurrentPasswordField label="Password" />
      </Form>
      {options.google && <GoogleLink />}
      {options.passwordReset && <p><Link to="/forgot_password">Forgot your password?</Link></p>}
      <p>New here? <Link to="/create_account">Create an account</Link></p>
    </>
  );
}

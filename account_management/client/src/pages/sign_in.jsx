import { Link } from 'react-router';
import { request } from '../api.js';
import { Field, Form } from '../form.jsx';

export function SignIn({ onUser }) {
  return (
    <>
      <h2>Sign in</h2>
      <Form button="Sign in" onSubmit={async (values) => onUser(await request('POST', '/session', values))}>
        <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
      </Form>
      <p>New here? <Link to="/create_account">Create an account</Link></p>
    </>
  );
}

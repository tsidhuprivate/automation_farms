import { Link } from 'react-router';
import { request } from '../api.js';
import { Field, Form } from '../form.jsx';

export function CreateAccount({ onUser }) {
  async function create({ username, password, repeated }) {
    if (password !== repeated) throw new Error('The two passwords do not match.');
    onUser(await request('POST', '/account', { username, password }));
  }

  return (
    <>
      <h2>Create an account</h2>
      <Form button="Create account" onSubmit={create}>
        <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false"
          minLength={3} maxLength={30} hint="3 to 30 letters, numbers or underscores." />
        <Field label="Password" name="password" type="password" autoComplete="new-password"
          minLength={10} maxLength={128} hint="At least 10 characters." />
        <Field label="Repeat password" name="repeated" type="password" autoComplete="new-password" />
      </Form>
      <p>Already have an account? <Link to="/sign_in">Sign in</Link></p>
    </>
  );
}

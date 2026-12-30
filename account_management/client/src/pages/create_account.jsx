import { Link } from 'react-router';
import { request } from '../api.js';
import { checkRepeated, EmailField, Form, NewPasswordFields, UsernameField } from '../form.jsx';
import { GoogleLink } from '../google.jsx';

export function CreateAccount({ options, onUser }) {
  async function create(values) {
    checkRepeated(values);
    const { username, email, newPassword: password } = values;
    onUser(await request('POST', '/account', { username, email, password }));
  }

  return (
    <>
      <h2>Create an account</h2>
      <Form button="Create account" onSubmit={create}>
        <UsernameField />
        <EmailField hint="Used to reset your password if you forget it." />
        <NewPasswordFields label="Password" />
      </Form>
      {options.google && <GoogleLink />}
      <p>Already have an account? <Link to="/sign_in">Sign in</Link></p>
    </>
  );
}

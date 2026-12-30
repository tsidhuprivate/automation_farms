import { Link } from 'react-router';
import { request } from '../api.js';
import { EmailField, Form } from '../form.jsx';

export function ForgotPassword() {
  return (
    <>
      <h2>Reset your password</h2>
      <p>Enter your email and we will send you a link to choose a new password.</p>
      <Form
        button="Send link"
        done="If an account uses that email, a link is on its way. It works for 30 minutes."
        onSubmit={(values) => request('POST', '/password_reset', values)}
      >
        <EmailField />
      </Form>
      <p><Link to="/sign_in">Back to sign in</Link></p>
    </>
  );
}

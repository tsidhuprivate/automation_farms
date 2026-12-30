import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { request } from './api.js';
import carrotLogo from './carrot_logo.png';
import { Account } from './pages/account.jsx';
import { CreateAccount } from './pages/create_account.jsx';
import { ForgotPassword } from './pages/forgot_password.jsx';
import { ResetPassword } from './pages/reset_password.jsx';
import { SignIn } from './pages/sign_in.jsx';
import './style.css';

const loadUser = () =>
  request('GET', '/account').catch((error) => {
    if (error.status === 401) return null;
    throw error;
  });

function App() {
  const [options, setOptions] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([request('GET', '/options'), loadUser()]).then(
      ([loadedOptions, loadedUser]) => {
        setUser(loadedUser);
        setOptions(loadedOptions);
      },
      (problem) => setError(problem.message),
    );
  }, []);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!options) return <p>Loading…</p>;

  const signedOut = (page) => (user ? <Navigate to="/account" replace /> : page);
  return (
    <Routes>
      <Route path="/sign_in" element={signedOut(<SignIn options={options} onUser={setUser} />)} />
      <Route
        path="/create_account"
        element={signedOut(<CreateAccount options={options} onUser={setUser} />)}
      />
      <Route path="/forgot_password" element={<ForgotPassword />} />
      <Route path="/reset_password" element={<ResetPassword onUser={setUser} />} />
      <Route
        path="/account"
        element={
          user
            ? <Account user={user} options={options} onUser={setUser} />
            : <Navigate to="/sign_in" replace />
        }
      />
      <Route path="*" element={<Navigate to={user ? '/account' : '/sign_in'} replace />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main>
      <h1><img src={carrotLogo} alt="" />automation farms</h1>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </main>
  </StrictMode>,
);

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { request } from './api.js';
import { Account } from './pages/account.jsx';
import { CreateAccount } from './pages/create_account.jsx';
import { SignIn } from './pages/sign_in.jsx';
import './style.css';

function App() {
  // undefined while loading, null when signed out
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    request('GET', '/account').then(setUser, (problem) => {
      if (problem.status === 401) setUser(null);
      else setError(problem.message);
    });
  }, []);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (user === undefined) return <p>Loading…</p>;

  const signedOut = (page) => (user ? <Navigate to="/account" replace /> : page);
  return (
    <Routes>
      <Route path="/sign_in" element={signedOut(<SignIn onUser={setUser} />)} />
      <Route path="/create_account" element={signedOut(<CreateAccount onUser={setUser} />)} />
      <Route
        path="/account"
        element={user ? <Account user={user} onUser={setUser} /> : <Navigate to="/sign_in" replace />}
      />
      <Route path="*" element={<Navigate to={user ? '/account' : '/sign_in'} replace />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main>
      <h1>🥕 automation farms</h1>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </main>
  </StrictMode>,
);

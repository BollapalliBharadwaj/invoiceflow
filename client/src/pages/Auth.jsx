import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Cable, Eye, EyeOff } from 'lucide-react';
import { Brand, Field } from '../components/UI';
import { useAuth } from '../context/Auth';
import { api, errorText } from '../services/api';
export default function Auth({ register = false }) {
  const { user, accept } = useAuth(),
    loc = useLocation(),
    navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [show, setShow] = useState(false);
  const target = loc.state?.from || '/dashboard';
  if (user) return <Navigate to={target} replace />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      accept((await api.post('/auth/' + (register ? 'register' : 'login'), data)).data);
      navigate(target, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-intro">
        <Brand />
        <div>
          <Cable size={34} />
          <h2>
            From conversation
            <br />
            to invoice <em>in seconds.</em>
          </h2>
          <p>A workspace for your clients, invoices, and payments.</p>
        </div>
      </div>
      <section className="auth-panel">
        <div className="auth-box">
          <div className="kicker">InvoiceFlow workspace</div>
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Start your invoicing workspace.' : 'Sign in to manage your invoices.'}</p>
          <form onSubmit={submit}>
            {register && (
              <Field label="Your name">
                <input name="name" autoComplete="name" required maxLength="120" />
              </Field>
            )}
            <Field label="Email address">
              <input name="email" autoComplete="email" type="email" required maxLength="254" />
            </Field>
            <Field label="Password">
              <span className="password">
                <input
                  type={show ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={register ? 10 : 1}
                  maxLength={register ? 72 : 128}
                  autoComplete={register ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  aria-label={show ? 'Hide password' : 'Show password'}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </Field>
            {register && <small>Use at least 10 characters.</small>}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary full" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}
            </button>
          </form>
          <p className="auth-switch">
            {register ? 'Already have an account?' : 'New to InvoiceFlow?'}{' '}
            <Link to={register ? '/login' : '/register'} state={loc.state}>
              {register ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Droplets } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password);
      navigate(loggedIn.role === 'doctor' ? '/doctor' : '/');
    } catch (err) {
      setError(err.message || 'Unable to log in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount(demoEmail = 'demo@sweety.app') {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-slate-50 to-sky-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm">
            <Droplets className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to Sweety to track your readings</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <div className="mt-5 space-y-2 rounded-xl border border-teal-100 bg-teal-50/70 p-3.5 text-xs text-teal-900">
          <p className="font-semibold">Demo accounts (after running seed)</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-teal-700">Patient: demo@sweety.app / Password123!</span>
            <button
              type="button"
              onClick={() => fillDemoAccount('demo@sweety.app')}
              className="rounded-lg bg-white px-2.5 py-1 font-medium text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100"
            >
              Fill
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-teal-700">Doctor: doctor@sweety.app / Password123!</span>
            <button
              type="button"
              onClick={() => fillDemoAccount('doctor@sweety.app')}
              className="rounded-lg bg-white px-2.5 py-1 font-medium text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100"
            >
              Fill
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to Sweety?{' '}
          <Link to="/register" className="font-semibold text-teal-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

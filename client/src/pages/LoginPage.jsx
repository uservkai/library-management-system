import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const API_URL = import.meta.env.VITE_API_URL;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // If ProtectedRoute sent the user here, go back to where they were headed
  const redirectTo = location.state?.from?.pathname ?? '/';

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);

      if (res.status === 429) {
        throw new Error('Too many login attempts. Please wait a minute and try again.');
      }
      if (!res.ok) {
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(message ?? 'Login failed. Please try again.');
      }

      login(data.access_token); // saves the JWT to localStorage via AuthContext
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof TypeError ? 'Could not reach the server. Is the API running?' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="form-card">
      <h1>Log in</h1>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Email</span>
          <input
            className="control"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            className="control"
            type="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            required
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="button" disabled={submitting}>
          {submitting ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="form-footer">
        No account yet? <Link to="/register">Register</Link>
      </p>
    </section>
  );
}

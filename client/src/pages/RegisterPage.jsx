import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const API_URL = import.meta.env.VITE_API_URL;

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    // Client-side checks (the API validates again)
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const registerRes = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, email: form.email, password: form.password }),
      });
      const registered = await registerRes.json().catch(() => null);

      if (!registerRes.ok) {
        const message = Array.isArray(registered?.message) ? registered.message[0] : registered?.message;
        throw new Error(message ?? 'Registration failed. Please try again.');
      }

      // The register endpoint returns the new user, not a token, so sign in right away
      const loginRes = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, password: form.password }),
      });
      const session = await loginRes.json().catch(() => null);

      if (!loginRes.ok) {
        navigate('/login', { replace: true }); // account exists, so let them log in manually
        return;
      }

      login(session.access_token); // saves the JWT to localStorage via AuthContext
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof TypeError ? 'Could not reach the server. Is the API running?' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="form-card">
      <h1>Create an account</h1>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Name</span>
          <input
            className="control"
            type="text"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            required
          />
        </label>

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
          <span>Password (at least 8 characters)</span>
          <input
            className="control"
            type="password"
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            required
          />
        </label>

        <label className="field">
          <span>Confirm password</span>
          <input
            className="control"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            value={form.confirmPassword}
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
          {submitting ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <p className="form-footer">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}

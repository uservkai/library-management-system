import { useEffect, useMemo, useState } from 'react';
import StatusPill from '../components/StatusPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';

const formatDateTime = (iso) =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function AdminBookingsPage() {
  const { token, logout } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'success'
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('CONFIRMED');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    apiFetch('/bookings', { token, signal: controller.signal })
      .then((data) => {
        setBookings(data);
        setStatus('success');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 401) logout();
        setLoadError(err.message);
        setStatus('error');
      });

    return () => controller.abort();
  }, [attempt, token, logout]);

  const visible = useMemo(
    () => (filter ? bookings.filter((b) => b.status === filter) : bookings),
    [bookings, filter],
  );

  async function handleCancel(booking) {
    const label = `${booking.space.name}, ${formatDateTime(booking.startTime)}`;
    if (!window.confirm(`Cancel the booking for ${label} (${booking.user.name})?`)) return;

    setActionError('');
    setBusyId(booking.id);
    try {
      const updated = await apiFetch(`/bookings/${booking.id}/cancel`, { method: 'PATCH', token });
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? updated : b)));
    } catch (err) {
      if (err.status === 401) logout();
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Space bookings</h1>
        <label className="inline-field">
          <span>Show</span>
          <select className="control" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="">All</option>
          </select>
        </label>
      </div>

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {status === 'loading' && <p aria-busy="true">Loading bookings...</p>}

      {status === 'error' && (
        <div className="state-box" role="alert">
          <h2>Something went wrong</h2>
          <p>{loadError}</p>
          <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && visible.length === 0 && (
        <div className="state-box">
          <h2>No bookings here</h2>
          <p>Nothing matches this filter right now.</p>
        </div>
      )}

      {status === 'success' && visible.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Space</th>
                <th>Booked by</th>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => (
                <tr key={b.id}>
                  <td>{b.space.name}</td>
                  <td>
                    {b.user.name}
                    <div className="muted small">{b.user.email}</div>
                  </td>
                  <td>{formatDateTime(b.startTime)}</td>
                  <td>{formatDateTime(b.endTime)}</td>
                  <td>
                    <StatusPill status={b.status} />
                  </td>
                  <td>
                    {b.status === 'CONFIRMED' ? (
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        disabled={busyId === b.id}
                        onClick={() => handleCancel(b)}
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

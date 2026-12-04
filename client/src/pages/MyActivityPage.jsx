import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusPill from '../components/StatusPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';

const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : '—');
const formatDateTime = (iso) =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function MyActivityPage() {
  const { token, logout } = useAuth();
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'success'
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    Promise.all([
      apiFetch('/borrow-requests/mine', { token, signal: controller.signal }),
      apiFetch('/bookings/mine', { token, signal: controller.signal }),
    ])
      .then(([borrowData, bookingData]) => {
        setRequests(borrowData);
        setBookings(bookingData);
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

  async function handleCancel(booking) {
    if (!window.confirm(`Cancel your booking for ${booking.space.name} on ${formatDateTime(booking.startTime)}?`)) {
      return;
    }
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

  if (status === 'loading') {
    return <p aria-busy="true">Loading your activity...</p>;
  }

  if (status === 'error') {
    return (
      <div className="state-box" role="alert">
        <h2>Something went wrong</h2>
        <p>{loadError}</p>
        <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <section>
      <h1>My activity</h1>

      <h2>Borrow requests</h2>
      {requests.length === 0 ? (
        <p className="muted">
          No requests yet. Add books to your <Link to="/reading-list">reading list</Link> and request them.
        </p>
      ) : (
        <ul className="list">
          {requests.map((r) => {
            const overdue = r.status === 'APPROVED' && r.dueDate && new Date(r.dueDate) < new Date();
            return (
              <li key={r.id} className="list-item">
                <div>
                  <Link to={`/books/${r.book.id}`}>
                    <strong>{r.book.title}</strong>
                  </Link>
                  <div className="muted">
                    {r.book.author} · requested {formatDate(r.requestedAt)}
                  </div>
                  {r.status === 'APPROVED' && (
                    <div className={overdue ? 'overdue' : 'muted'}>
                      Due {formatDate(r.dueDate)}
                      {overdue ? ' (overdue, a late fee applies)' : ''}
                    </div>
                  )}
                  {r.status === 'RETURNED' && (
                    <div className="muted">
                      Returned {formatDate(r.returnedAt)}
                      {Number(r.fineAmount) > 0 ? ` · fine ${Number(r.fineAmount).toFixed(2)}` : ''}
                    </div>
                  )}
                </div>
                <StatusPill status={r.status} />
              </li>
            );
          })}
        </ul>
      )}

      <h2>Space bookings</h2>
      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}
      {bookings.length === 0 ? (
        <p className="muted">
          No bookings yet. <Link to="/book-space">Book a space</Link>.
        </p>
      ) : (
        <ul className="list">
          {bookings.map((b) => (
            <li key={b.id} className="list-item">
              <div>
                <strong>{b.space.name}</strong>
                <div className="muted">
                  {formatDateTime(b.startTime)} to {formatDateTime(b.endTime)}
                </div>
              </div>
              <div className="row-actions">
                <StatusPill status={b.status} />
                {b.status === 'CONFIRMED' && new Date(b.endTime) > new Date() && (
                  <button
                    type="button"
                    className="button button-small button-secondary"
                    disabled={busyId === b.id}
                    onClick={() => handleCancel(b)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

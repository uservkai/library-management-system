import { useEffect, useState } from 'react';
import StatusPill from '../components/StatusPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';

const FILTERS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved (checked out)' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];

const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : '—');

export default function AdminBorrowRequestsPage() {
  const { token, logout } = useAuth();
  const [filter, setFilter] = useState('PENDING');
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'success'
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    apiFetch(`/borrow-requests${filter ? `?status=${filter}` : ''}`, {
      token,
      signal: controller.signal,
    })
      .then((data) => {
        setRequests(data);
        setStatus('success');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 401) logout(); // expired token: ProtectedRoute logic sends them to log in
        setLoadError(err.message);
        setStatus('error');
      });

    return () => controller.abort();
  }, [filter, attempt, token, logout]);

  async function updateStatus(request, newStatus) {
    setActionError('');
    setNotice('');
    setBusyId(request.id);

    try {
      const updated = await apiFetch(`/borrow-requests/${request.id}`, {
        method: 'PATCH',
        token,
        body: { status: newStatus },
      });

      // If a status filter is on, the row no longer matches it, so drop it from the view
      setRequests((prev) =>
        filter && updated.status !== filter
          ? prev.filter((r) => r.id !== request.id)
          : prev.map((r) => (r.id === request.id ? updated : r)),
      );

      let message = `"${updated.book.title}" for ${updated.user.name} is now ${updated.status.toLowerCase()}`;
      if (updated.status === 'RETURNED') {
        const fine = Number(updated.fineAmount);
        message += fine > 0 ? `. Late fine: ${fine.toFixed(2)}` : '. No fine.';
      }
      setNotice(message);
    } catch (err) {
      if (err.status === 401) logout();
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleReject(request) {
    if (window.confirm(`Reject the request for "${request.book.title}" from ${request.user.name}?`)) {
      updateStatus(request, 'REJECTED');
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Borrow requests</h1>
        <label className="inline-field">
          <span>Show</span>
          <select className="control" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {FILTERS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {status === 'loading' && <p aria-busy="true">Loading requests...</p>}

      {status === 'error' && (
        <div className="state-box" role="alert">
          <h2>Something went wrong</h2>
          <p>{loadError}</p>
          <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && requests.length === 0 && (
        <div className="state-box">
          <h2>No requests here</h2>
          <p>Nothing matches this filter right now.</p>
        </div>
      )}

      {status === 'success' && requests.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Patron</th>
                <th>Book</th>
                <th>Requested</th>
                <th>Status</th>
                <th>Due</th>
                <th>Returned</th>
                <th>Fine</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => {
                const overdue = r.status === 'APPROVED' && r.dueDate && new Date(r.dueDate) < new Date();
                return (
                  <tr key={r.id}>
                    <td>
                      {r.user.name}
                      <div className="muted small">{r.user.email}</div>
                    </td>
                    <td>
                      {r.book.title}
                      <div className="muted small">{r.book.author}</div>
                    </td>
                    <td>{formatDate(r.requestedAt)}</td>
                    <td>
                      <StatusPill status={r.status} />
                    </td>
                    <td>
                      {formatDate(r.dueDate)}
                      {overdue && <div className="overdue small">Overdue</div>}
                    </td>
                    <td>{formatDate(r.returnedAt)}</td>
                    <td>{r.status === 'RETURNED' ? Number(r.fineAmount).toFixed(2) : '—'}</td>
                    <td>
                      <div className="row-actions">
                        {r.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="button button-small"
                              disabled={busyId === r.id}
                              onClick={() => updateStatus(r, 'APPROVED')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="button button-small button-secondary"
                              disabled={busyId === r.id}
                              onClick={() => handleReject(r)}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {r.status === 'APPROVED' && (
                          <button
                            type="button"
                            className="button button-small"
                            disabled={busyId === r.id}
                            onClick={() => updateStatus(r, 'RETURNED')}
                          >
                            Mark returned
                          </button>
                        )}
                        {(r.status === 'REJECTED' || r.status === 'RETURNED') && <span className="muted">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

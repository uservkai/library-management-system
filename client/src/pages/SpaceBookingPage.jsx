import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';

const EMPTY_FORM = { spaceId: '', date: '', startTime: '', endTime: '' };

// Local YYYY-MM-DD, used as the earliest bookable date
const today = () => new Date().toLocaleDateString('en-CA');

// The date and time inputs are local time; the API wants an exact moment in time
const toIso = (date, time) => new Date(`${date}T${time}`).toISOString();

function validate(form) {
  const errors = {};
  if (!form.spaceId) errors.spaceId = 'Choose a space.';
  if (!form.date) errors.date = 'Choose a date.';
  else if (form.date < today()) errors.date = 'The date cannot be in the past.';
  if (!form.startTime) errors.startTime = 'Choose a start time.';
  else if (form.date && new Date(`${form.date}T${form.startTime}`) < new Date()) {
    errors.startTime = 'That time has already passed.';
  }
  if (!form.endTime) errors.endTime = 'Choose an end time.';
  else if (form.startTime && form.endTime <= form.startTime) {
    errors.endTime = 'End time must be after the start time.';
  }
  return errors;
}

export default function SpaceBookingPage() {
  const { user, token, logout } = useAuth();
  const [spaces, setSpaces] = useState([]);
  const [spacesStatus, setSpacesStatus] = useState('loading'); // 'loading' | 'error' | 'success'
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch('/spaces', { signal: controller.signal })
      .then((data) => {
        setSpaces(data);
        setSpacesStatus('success');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setSpacesStatus('error');
      });

    return () => controller.abort();
  }, []);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setConfirmation(null);
    setSubmitError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitError('');
    setSubmitting(true);
    try {
      const booking = await apiFetch('/bookings', {
        method: 'POST',
        token,
        body: {
          spaceId: Number(form.spaceId),
          startTime: toIso(form.date, form.startTime),
          endTime: toIso(form.date, form.endTime),
        },
      });
      setConfirmation(booking);
      setForm(EMPTY_FORM);
    } catch (err) {
      if (err.status === 401) logout(); // session expired: sends the user back to log in
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const formatDateTime = (iso) =>
    new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <section className="form-card">
      <h1>Book a space</h1>
      <p className="muted">Booking as {user?.email}</p>

      {spacesStatus === 'error' && (
        <p className="form-error" role="alert">
          We couldn&rsquo;t load the spaces. Check that the API is running and refresh the page.
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Space</span>
          <select
            className="control"
            name="spaceId"
            value={form.spaceId}
            onChange={handleChange}
            disabled={spacesStatus !== 'success'}
          >
            <option value="">{spacesStatus === 'loading' ? 'Loading spaces...' : 'Select a space...'}</option>
            {spaces.map((space) => (
              <option key={space.id} value={space.id}>
                {space.name} (up to {space.capacity})
              </option>
            ))}
          </select>
          {errors.spaceId && <small className="field-error">{errors.spaceId}</small>}
        </label>

        <label className="field">
          <span>Date</span>
          <input
            className="control"
            type="date"
            name="date"
            min={today()}
            value={form.date}
            onChange={handleChange}
          />
          {errors.date && <small className="field-error">{errors.date}</small>}
        </label>

        <div className="field-row">
          <label className="field">
            <span>Start time</span>
            <input
              className="control"
              type="time"
              name="startTime"
              value={form.startTime}
              onChange={handleChange}
            />
            {errors.startTime && <small className="field-error">{errors.startTime}</small>}
          </label>

          <label className="field">
            <span>End time</span>
            <input
              className="control"
              type="time"
              name="endTime"
              value={form.endTime}
              onChange={handleChange}
            />
            {errors.endTime && <small className="field-error">{errors.endTime}</small>}
          </label>
        </div>

        {submitError && (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        )}

        <button type="submit" className="button" disabled={submitting || spacesStatus !== 'success'}>
          {submitting ? 'Booking...' : 'Book this space'}
        </button>
      </form>

      {confirmation && (
        <div className="notice" role="status">
          <strong>Booking confirmed</strong>
          <p>
            {confirmation.space.name}: {formatDateTime(confirmation.startTime)} to{' '}
            {formatDateTime(confirmation.endTime)}.
          </p>
          <p className="muted">
            See all your bookings in <Link to="/my-activity">My activity</Link>.
          </p>
        </div>
      )}
    </section>
  );
}
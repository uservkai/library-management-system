import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const SPACES = [
  { id: 'study-a', name: 'Quiet Study Room A' },
  { id: 'study-b', name: 'Group Study Room B' },
  { id: 'computer-lab', name: 'Computer Lab' },
  { id: 'meeting', name: 'Meeting Room' },
  { id: 'reading-lounge', name: 'Reading Lounge' },
];

const EMPTY_FORM = { spaceId: '', date: '', startTime: '', endTime: '' };

// Local YYYY-MM-DD, used as the earliest bookable date
const today = () => new Date().toLocaleDateString('en-CA');

function validate(form) {
  const errors = {};
  if (!form.spaceId) errors.spaceId = 'Choose a space.';
  if (!form.date) errors.date = 'Choose a date.';
  else if (form.date < today()) errors.date = 'The date cannot be in the past.';
  if (!form.startTime) errors.startTime = 'Choose a start time.';
  if (!form.endTime) errors.endTime = 'Choose an end time.';
  else if (form.startTime && form.endTime <= form.startTime) {
    errors.endTime = 'End time must be after the start time.';
  }
  return errors;
}

export default function SpaceBookingPage() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setConfirmation(null);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // The booking API does not exist yet, so for now this only records the request in the UI.
    const space = SPACES.find((s) => s.id === form.spaceId);
    setConfirmation({ ...form, spaceName: space.name });
    setForm(EMPTY_FORM);
  }

  return (
    <section className="form-card">
      <h1>Book a space</h1>
      <p className="muted">Booking as {user?.email}</p>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Space</span>
          <select className="control" name="spaceId" value={form.spaceId} onChange={handleChange}>
            <option value="">Select a space...</option>
            {SPACES.map((space) => (
              <option key={space.id} value={space.id}>
                {space.name}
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

        <button type="submit" className="button">
          Request booking
        </button>
      </form>

      {confirmation && (
        <div className="notice" role="status">
          <strong>Booking request prepared</strong>
          <p>
            {confirmation.spaceName} on {confirmation.date}, {confirmation.startTime} to{' '}
            {confirmation.endTime}.
          </p>
          <p className="muted">
            Sending requests to the library system will be enabled once the booking API is available.
          </p>
        </div>
      )}
    </section>
  );
}

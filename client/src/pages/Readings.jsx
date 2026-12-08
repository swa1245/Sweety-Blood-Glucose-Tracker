import { useEffect, useState } from 'react';
import { api, SLOTS, today } from '../api';

function Readings() {
  const [readings, setReadings] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // form
  const [date, setDate] = useState(today());
  const [slot, setSlot] = useState(SLOTS[0]);
  const [value, setValue] = useState('');
  const [editId, setEditId] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api.getReadings();
      setReadings(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function resetForm() {
    setDate(today());
    setSlot(SLOTS[0]);
    setValue('');
    setEditId(null);
    setFormError('');
  }

  function startEdit(r) {
    setEditId(r.id);
    setDate(String(r.reading_date).slice(0, 10));
    setSlot(r.time_slot);
    setValue(String(r.value));
    setFormError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (value === '') {
      setFormError('Please enter a glucose value.');
      return;
    }

    const num = Number(value);
    if (!Number.isInteger(num) || num < 40 || num > 600) {
      setFormError('Value must be between 40 and 600 mg/dl.');
      return;
    }

    if (date > today()) {
      setFormError('Date cannot be in the future.');
      return;
    }

    setSaving(true);
    try {
      const body = {
        reading_date: date,
        time_slot: slot,
        value: num,
      };

      if (editId) {
        await api.updateReading(editId, body);
      } else {
        await api.addReading(body);
      }

      resetForm();
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this reading?')) return;
    try {
      await api.deleteReading(id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function formatDate(d) {
    return String(d).slice(0, 10);
  }

  return (
    <div className="page">
      <h2>My Readings</h2>
      <p className="sub">Add up to 4 readings per day</p>

      <form className="card form" onSubmit={handleSubmit}>
        <h3>{editId ? 'Edit reading' : 'Add reading'}</h3>

        <label>Date</label>
        <input
          type="date"
          max={today()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />

        <label>Time slot</label>
        <select value={slot} onChange={(e) => setSlot(e.target.value)}>
          {SLOTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <label>Glucose (mg/dl)</label>
        <input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. 120"
        />

        {formError && <p className="error">{formError}</p>}

        <div className="row">
          <button type="submit" disabled={saving}>
            {saving ? 'Saving...' : editId ? 'Update' : 'Add'}
          </button>
          {editId && (
            <button type="button" className="secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p>Loading...</p>
      ) : readings.length === 0 ? (
        <div className="empty">
          <p>No readings yet.</p>
          <p className="sub">Add your first reading above.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Slot</th>
              <th>Value</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {readings.map((r) => (
              <tr key={r.id}>
                <td>{formatDate(r.reading_date)}</td>
                <td>{r.time_slot}</td>
                <td>{r.value} mg/dl</td>
                <td className="actions">
                  <button type="button" className="linkish" onClick={() => startEdit(r)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="linkish danger"
                    onClick={() => handleDelete(r.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default Readings;

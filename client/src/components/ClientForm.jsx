import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorText } from '../services/api';
import { Field } from './UI';
export default function ClientForm({ initial, onSave }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const response = initial
        ? await api.patch('/clients/' + initial.id, data)
        : await api.post('/clients', data);
      toast.success('Client saved');
      onSave(response.data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="form-body">
      <div className="form-grid">
        {[
          ['name', 'Client name', 160],
          ['company_name', 'Company name', 160],
          ['email', 'Email address', 254],
          ['phone', 'Phone', 50],
          ['tax_number', 'Tax number', 60],
        ].map(([key, label, max]) => (
          <Field label={label} key={key}>
            <input
              defaultValue={initial?.[key] || ''}
              name={key}
              required={key === 'name'}
              type={key === 'email' ? 'email' : 'text'}
              maxLength={max}
            />
          </Field>
        ))}
      </div>
      <Field label="Billing address">
        <textarea
          defaultValue={initial?.billing_address || ''}
          name="billing_address"
          rows="3"
          maxLength="800"
        />
      </Field>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn primary">
        {busy ? 'Saving…' : 'Save client'}
      </button>
    </form>
  );
}

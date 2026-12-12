import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Head, Field } from '../components/UI';
import { useAuth } from '../context/Auth';
import { currencies } from '../utils/format';
import { api, errorText } from '../services/api';
export default function Settings() {
  const { user, setUser } = useAuth(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setUser((await api.patch('/me', Object.fromEntries(new FormData(e.currentTarget)))).data);
      toast.success('Business settings saved');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Head eyebrow="Workspace" title="Settings" sub="Business details are captured on each new invoice." />
      <form className="panel form-body settings" onSubmit={save}>
        <h2>Business profile</h2>
        <div className="form-grid">
          {[
            ['business_name', 'Business name', 160],
            ['business_email', 'Business email', 254],
            ['business_phone', 'Phone number', 50],
            ['tax_number', 'Tax identification number', 60],
          ].map(([key, label, max]) => (
            <Field label={label} key={key}>
              <input
                defaultValue={user[key]}
                name={key}
                maxLength={max}
                type={key === 'business_email' ? 'email' : 'text'}
              />
            </Field>
          ))}
        </div>
        <Field label="Business address">
          <textarea name="business_address" defaultValue={user.business_address} rows="3" maxLength="800" />
        </Field>
        <Field label="Default currency">
          <select name="currency" defaultValue={user.currency}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="btn primary">
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </>
  );
}

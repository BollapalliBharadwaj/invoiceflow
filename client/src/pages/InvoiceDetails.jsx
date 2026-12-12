import React, { useState, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Download, Link2, Pencil, Send, Wallet, Trash2, CircleSlash } from 'lucide-react';
import toast from 'react-hot-toast';
import { Head, Load, Field, Brand } from '../components/UI';
import InvoicePaper from '../components/InvoicePaper';
import Modal from '../components/Modal';
import { useData } from '../hooks/useData';
import { api, copy, errorText } from '../services/api';
import { day, money, today } from '../utils/format';
export async function pdf(i) {
  try {
    await (await import('../utils/pdf')).downloadInvoice(i);
  } catch (e) {
    toast.error(errorText(e));
  }
}
export function PublicInvoice() {
  const { token } = useParams(),
    state = useData('/public/' + token),
    i = state.data;
  return (
    <div className="public-page">
      <header>
        <Brand />
        {i && (
          <button className="btn" onClick={() => pdf(i)}>
            <Download size={16} />
            Download PDF
          </button>
        )}
      </header>
      <Load state={state}>{i && <InvoicePaper i={i} />}</Load>
    </div>
  );
}
export default function InvoiceDetails() {
  const { id } = useParams(),
    state = useData('/invoices/' + id),
    [pay, setPay] = useState(false),
    [busy, setBusy] = useState(false),
    nav = useNavigate(),
    i = state.data;
  async function action(kind) {
    if (
      ['delete', 'cancel'].includes(kind) &&
      !confirm(
        kind === 'delete'
          ? 'Delete this draft permanently?'
          : 'Cancel this invoice and disable its public link?',
      )
    )
      return;
    setBusy(true);
    try {
      if (kind === 'delete') {
        await api.delete('/invoices/' + id);
        nav('/invoices');
      } else {
        await api.post('/invoices/' + id + '/' + kind);
        state.reload();
      }
      toast.success(
        { delete: 'Draft deleted', cancel: 'Invoice cancelled', publish: 'Invoice published' }[kind],
      );
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Load state={state}>
      {i && (
        <>
          <Link className="crumb" to="/invoices">
            Invoices /
          </Link>
          <Head
            title={i.invoice_number}
            sub={(i.source === 'mcp' ? 'Created via Claude MCP' : 'Created manually') + ' · ' + i.client_name}
          >
            <button className="btn" onClick={() => pdf(i)}>
              <Download size={16} />
              Download PDF
            </button>
            {i.status === 'draft' && (
              <>
                <Link className="btn" to={'/invoices/' + id + '/edit'}>
                  <Pencil size={16} />
                  Edit draft
                </Link>
                <button className="btn primary" disabled={busy} onClick={() => action('publish')}>
                  <Send size={16} />
                  Publish invoice
                </button>
              </>
            )}
            {i.status === 'sent' && (
              <button className="btn primary" onClick={() => setPay(true)}>
                <Wallet size={16} />
                Record payment
              </button>
            )}
          </Head>
          <div className="invoice-detail-grid">
            <InvoicePaper i={i} />
            <aside>
              <section className="panel padded">
                <h2>Sharing</h2>
                {i.public_token ? (
                  <>
                    <p className="muted">Anyone with this link can view the published invoice.</p>
                    <input
                      aria-label="Public invoice URL"
                      readOnly
                      value={location.origin + '/p/' + i.public_token}
                    />
                    <div className="actions">
                      <button
                        className="btn small"
                        onClick={() => copy(location.origin + '/p/' + i.public_token, 'Public link copied')}
                      >
                        <Link2 size={15} />
                        Copy link
                      </button>
                      <Link
                        className="text-link"
                        to={'/p/' + i.public_token}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="muted">
                    {i.status === 'draft'
                      ? 'Publish this draft to create a read-only client link.'
                      : 'Sharing is disabled for this invoice.'}
                  </p>
                )}
              </section>
              <section className="panel padded">
                <h2>Payment history</h2>
                {i.payments.length ? (
                  i.payments.map((p) => (
                    <div className="payment-row" key={p.id}>
                      <strong>{money(p.amount, i.currency)}</strong>
                      <span>
                        {p.payment_method} · {day(p.payment_date)}
                      </span>
                      {p.reference_number && <small>Reference · {p.reference_number}</small>}
                      {p.notes && <small>{p.notes}</small>}
                    </div>
                  ))
                ) : (
                  <p className="muted">No payments recorded.</p>
                )}
              </section>
              {['draft', 'sent'].includes(i.status) && !i.payments.length && (
                <div className="secondary-actions">
                  <button className="text-link" disabled={busy} onClick={() => action('cancel')}>
                    <CircleSlash size={15} />
                    Cancel invoice
                  </button>
                  {i.status === 'draft' && (
                    <button className="text-link danger" disabled={busy} onClick={() => action('delete')}>
                      <Trash2 size={15} />
                      Delete draft
                    </button>
                  )}
                </div>
              )}
            </aside>
          </div>
          {pay && (
            <Modal title="Record payment" onClose={() => setPay(false)}>
              <PaymentForm
                i={i}
                onSave={() => {
                  setPay(false);
                  state.reload();
                }}
              />
            </Modal>
          )}
        </>
      )}
    </Load>
  );
}
export function PaymentForm({ i, onSave }) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    ref = useRef(crypto.randomUUID());
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api.post('/invoices/' + i.id + '/payments', { ...data, request_key: ref.current });
      toast.success('Payment recorded');
      onSave();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-body" onSubmit={save}>
      <p>
        Outstanding balance <strong>{money(i.balance, i.currency)}</strong>
      </p>
      <div className="form-grid">
        <Field label={'Amount (' + i.currency + ')'}>
          <input
            type="number"
            required
            min=".01"
            max={i.balance}
            step=".01"
            defaultValue={i.balance}
            name="amount"
          />
        </Field>
        <Field label="Payment date">
          <input required type="date" defaultValue={today()} max={today()} name="payment_date" />
        </Field>
      </div>
      <Field label="Payment method">
        <select name="payment_method">
          {['Bank transfer', 'UPI', 'Cash', 'Card', 'Cheque', 'Other'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Reference number">
        <input name="reference_number" maxLength="120" />
      </Field>
      <Field label="Internal notes">
        <textarea name="notes" maxLength="1000" />
      </Field>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy}>
        {busy ? 'Recording…' : 'Save payment'}
      </button>
    </form>
  );
}

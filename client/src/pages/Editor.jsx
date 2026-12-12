import React, { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, FilePenLine } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/Auth';
import { Head, Load, Field, SearchBox } from '../components/UI';
import ClientForm from '../components/ClientForm';
import Modal from '../components/Modal';
import { useData, useDebounced } from '../hooks/useData';
import { api, errorText } from '../services/api';
import { currencies, today, dateAfter, preview, money } from '../utils/format';
const blank = () => ({ key: crypto.randomUUID(), description: '', quantity: '1', unit_price: '' });
export default function Editor() {
  const { id } = useParams(),
    state = useData(id ? '/invoices/' + id : null),
    [query] = useSearchParams(),
    preset = useData(!id && query.get('client') ? '/clients/' + query.get('client') : null);
  if (id)
    return (
      <Load state={state}>
        {state.data &&
          (state.data.status === 'draft' ? (
            <Form key={id} invoice={state.data} />
          ) : (
            <Navigate to={'/invoices/' + id} replace />
          ))}
      </Load>
    );
  if (query.get('client'))
    return (
      <Load state={preset}>{preset.data && <Form key={preset.data.id} initialClient={preset.data} />}</Load>
    );
  return <Form key="new" />;
}
function Form({ invoice, initialClient }) {
  const { user } = useAuth(),
    nav = useNavigate(),
    [add, setAdd] = useState(false),
    [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const [client, setClient] = useState(invoice?.client_snapshot || initialClient || null),
    [search, setSearch] = useState(''),
    [choosing, setChoosing] = useState(!client);
  const settledSearch = useDebounced(search);
  const candidates = useData(choosing ? '/clients?limit=20&q=' + encodeURIComponent(settledSearch) : null);
  const [form, setForm] = useState({
    issue_date: invoice?.issue_date || today(),
    due_date: invoice?.due_date || dateAfter(15),
    currency: invoice?.currency || user.currency,
    tax_rate: invoice?.tax_rate || '0',
    discount: invoice?.discount || '0',
    notes: invoice?.notes || '',
  });
  const [items, setItems] = useState(
      invoice?.items.map((i) => ({ ...i, key: crypto.randomUUID() })) || [blank()],
    ),
    requestKey = useRef(crypto.randomUUID());
  const totals = preview(items, form.tax_rate, form.discount),
    amount = (n) => money(n, form.currency);
  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });
  function line(key, field, value) {
    setItems((lines) => lines.map((i) => (i.key === key ? { ...i, [field]: value } : i)));
  }
  function choose(c) {
    setClient(c);
    setChoosing(false);
    setSearch('');
  }
  async function save(e) {
    e.preventDefault();
    if (!client) {
      setError('Select a client for this invoice.');
      return;
    }
    const publish = e.nativeEvent.submitter?.value === 'publish';
    setBusy(publish ? 'publish' : 'save');
    setError('');
    let saved;
    try {
      const payload = {
        ...form,
        tax_rate: form.tax_rate || '0',
        discount: form.discount || '0',
        client_id: client.id,
        items: items.map(({ description, quantity, unit_price }) => ({ description, quantity, unit_price })),
      };
      saved = invoice
        ? (await api.patch('/invoices/' + invoice.id, { ...payload, version: invoice.version })).data
        : (await api.post('/invoices', { ...payload, request_key: requestKey.current })).data;
      if (publish) await api.post('/invoices/' + saved.id + '/publish');
      toast.success(publish ? 'Invoice published' : 'Draft saved');
      nav('/invoices/' + saved.id);
    } catch (err) {
      if (saved) {
        toast.error('Draft saved. ' + errorText(err));
        nav('/invoices/' + saved.id);
      } else setError(errorText(err));
    } finally {
      setBusy('');
    }
  }
  return (
    <>
      <Link to="/invoices" className="crumb">
        Invoices /
      </Link>
      <Head
        title={invoice ? 'Edit ' + invoice.invoice_number : 'New invoice'}
        sub="Set the billing details and review your totals."
      />
      <form onSubmit={save} className="editor-layout">
        <div>
          <section className="panel padded">
            <div className="section-toolbar">
              <h2>Bill to</h2>
              <button type="button" className="text-link" onClick={() => setAdd(true)}>
                <Plus size={15} />
                Add client
              </button>
            </div>
            {client && (
              <div className="selected-client">
                <div>
                  <strong>{client.name}</strong>
                  <small>{client.company_name || client.email}</small>
                </div>
                <button className="text-link" type="button" onClick={() => setChoosing(!choosing)}>
                  {choosing ? 'Close' : 'Change'}
                </button>
              </div>
            )}
            {choosing && (
              <div className="client-picker">
                <SearchBox value={search} onChange={setSearch} placeholder="Find a client by name or email" />
                <Load state={candidates}>
                  <div className="client-options">
                    {candidates.data?.rows.map((c) => (
                      <button key={c.id} type="button" onClick={() => choose(c)}>
                        <strong>{c.name}</strong>
                        <small>{c.email || c.company_name}</small>
                      </button>
                    ))}
                    {!candidates.data?.rows.length && <p>No matching clients. Add a client to continue.</p>}
                  </div>
                </Load>
              </div>
            )}
            <div className="form-grid three">
              <Field label="Issue date">
                <input type="date" required {...field('issue_date')} />
              </Field>
              <Field label="Due date">
                <input type="date" required min={form.issue_date} {...field('due_date')} />
              </Field>
              <Field label="Currency">
                <select {...field('currency')}>
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>
          <section className="panel padded">
            <div className="section-toolbar">
              <h2>Line items</h2>
            </div>
            {items.map((i, n) => (
              <div className="line-inputs" key={i.key}>
                <Field label={'Description ' + (n + 1)}>
                  <input
                    required
                    maxLength="500"
                    placeholder="Service or product"
                    value={i.description}
                    onChange={(e) => line(i.key, 'description', e.target.value)}
                  />
                </Field>
                <Field label="Quantity">
                  <input
                    type="number"
                    min=".001"
                    step=".001"
                    max="9999999.999"
                    required
                    value={i.quantity}
                    onChange={(e) => line(i.key, 'quantity', e.target.value)}
                  />
                </Field>
                <Field label="Unit price">
                  <input
                    required
                    type="number"
                    min="0"
                    step=".01"
                    max="999999999999.99"
                    placeholder="0.00"
                    value={i.unit_price}
                    onChange={(e) => line(i.key, 'unit_price', e.target.value)}
                  />
                </Field>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={'Remove item ' + (n + 1)}
                  disabled={items.length === 1}
                  onClick={() => setItems(items.filter((x) => x.key !== i.key))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn small"
              disabled={items.length >= 100}
              onClick={() => setItems([...items, blank()])}
            >
              <Plus size={15} />
              Add line item
            </button>
          </section>
          <section className="panel padded">
            <div className="form-grid">
              <Field label="Tax rate (%)">
                <input type="number" min="0" max="100" step=".01" {...field('tax_rate')} />
              </Field>
              <Field label={'Discount (' + form.currency + ')'}>
                <input type="number" min="0" step=".01" {...field('discount')} />
              </Field>
            </div>
            <Field label="Invoice notes">
              <textarea
                rows="3"
                maxLength="4000"
                placeholder="Payment instructions or a note for your client"
                {...field('notes')}
              />
            </Field>
          </section>
        </div>
        <aside className="panel padded summary-box">
          <div className="section-toolbar">
            <h2>Invoice summary</h2>
            <FilePenLine size={20} />
          </div>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{amount(totals.subtotal)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>{amount(form.discount || 0)}</dd>
            </div>
            <div>
              <dt>Tax ({form.tax_rate || 0}%)</dt>
              <dd>{amount(totals.tax)}</dd>
            </div>
            <div className="total-line">
              <dt>Total</dt>
              <dd>{amount(totals.total)}</dd>
            </div>
          </dl>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary full" disabled={!!busy} value="save">
            {busy === 'save' ? 'Saving…' : 'Save as draft'}
          </button>
          <button className="btn full" disabled={!!busy} value="publish">
            {busy === 'publish' ? 'Publishing…' : 'Publish invoice'}
          </button>
        </aside>
      </form>
      {add && (
        <Modal title="Add client" onClose={() => setAdd(false)}>
          <ClientForm
            onSave={(c) => {
              choose(c);
              setAdd(false);
            }}
          />
        </Modal>
      )}
    </>
  );
}

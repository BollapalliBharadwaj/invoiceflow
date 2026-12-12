import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import InvoiceMenu from '../components/InvoiceMenu';
import { Head, SearchBox, Load, InvoiceTable, Pager, Field } from '../components/UI';
import { useData, useDebounced } from '../hooks/useData';
export default function Invoices() {
  const [q, setQ] = useState(''),
    [status, setStatus] = useState(''),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const query = new URLSearchParams({ page, limit: 15, q: useDebounced(q) });
  if (status) query.set('status', status);
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  const state = useData('/invoices?' + query);
  return (
    <>
      <Head eyebrow="Workspace" title="Invoices" sub="Review drafts, share invoices, and record payments.">
        <Link className="btn primary" to="/invoices/new">
          <Plus size={17} />
          New invoice
        </Link>
      </Head>
      <section className="panel">
        <div className="filters">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Search invoice or client"
          />
          <Field label="Status">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {['draft', 'sent', 'paid', 'overdue', 'cancelled'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Issued from">
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </Field>
          <Field label="Issued through">
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </Field>
        </div>
        <Load state={state}>
          {state.data && (
            <>
              <InvoiceTable rows={state.data.rows} onAction={setSelected} />
              <Pager data={state.data} onPage={setPage} />
            </>
          )}
        </Load>
      </section>
      {selected && (
        <InvoiceMenu
          record={selected}
          onClose={() => setSelected(null)}
          onChanged={() => {
            setSelected(null);
            state.reload();
          }}
        />
      )}
    </>
  );
}

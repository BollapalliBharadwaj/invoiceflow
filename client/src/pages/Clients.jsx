import React, { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Head, SearchBox, Load, Pager, Empty, InvoiceTable } from '../components/UI';
import { useData, useDebounced } from '../hooks/useData';
import { api, errorText } from '../services/api';
import ClientForm from '../components/ClientForm';
import Modal from '../components/Modal';
export default function Clients() {
  const [q, setQ] = useState(''),
    [page, setPage] = useState(1),
    [open, setOpen] = useState(false);
  const state = useData('/clients?' + new URLSearchParams({ q: useDebounced(q), page, limit: 15 })),
    nav = useNavigate();
  return (
    <>
      <Head eyebrow="Workspace" title="Clients" sub="Billing contacts and their invoice history.">
        <button className="btn primary" onClick={() => setOpen(true)}>
          <Plus size={17} />
          Add client
        </button>
      </Head>
      <section className="panel">
        <div className="filters">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Search name, company or email"
          />
        </div>
        <Load state={state}>
          {state.data && (
            <>
              {state.data.rows.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {['Client', 'Company', 'Email', 'Phone'].map((x) => (
                          <th key={x}>{x}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.data.rows.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <Link className="table-link" to={'/clients/' + c.id}>
                              {c.name}
                            </Link>
                          </td>
                          <td>{c.company_name || '—'}</td>
                          <td>{c.email || '—'}</td>
                          <td>{c.phone || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="No clients found">Add a billing contact or try another search.</Empty>
              )}
              <Pager data={state.data} onPage={setPage} />
            </>
          )}
        </Load>
      </section>
      {open && (
        <Modal title="Add client" onClose={() => setOpen(false)}>
          <ClientForm onSave={(c) => nav('/clients/' + c.id)} />
        </Modal>
      )}
    </>
  );
}
export function ClientDetails() {
  const { id } = useParams(),
    [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    nav = useNavigate(),
    state = useData('/clients/' + id),
    history = useData('/invoices?' + new URLSearchParams({ client_id: id, page, limit: 10 })),
    c = state.data;
  async function remove() {
    if (!confirm('Delete this client? Clients with invoice history are retained.')) return;
    try {
      await api.delete('/clients/' + id);
      toast.success('Client deleted');
      nav('/clients');
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  return (
    <Load state={state}>
      {c && (
        <>
          <Link className="crumb" to="/clients">
            Clients /
          </Link>
          <Head title={c.name} sub={c.company_name}>
            <button className="btn" onClick={() => setOpen(true)}>
              <Pencil size={16} />
              Edit client
            </button>
            <button className="icon-btn danger" aria-label="Delete client" onClick={remove}>
              <Trash2 size={17} />
            </button>
          </Head>
          <section className="panel padded contact-info">
            {[
              ['Email', c.email],
              ['Phone', c.phone],
              ['Billing address', c.billing_address],
              ['Tax number', c.tax_number],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <p>{v || '—'}</p>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>Invoice history</h2>
              <Link className="text-link" to={'/invoices/new?client=' + id}>
                New invoice
              </Link>
            </div>
            <Load state={history}>
              {history.data && (
                <>
                  <InvoiceTable rows={history.data.rows} />
                  <Pager data={history.data} onPage={setPage} />
                </>
              )}
            </Load>
          </section>
          {open && (
            <Modal title="Edit client" onClose={() => setOpen(false)}>
              <ClientForm
                initial={c}
                onSave={() => {
                  setOpen(false);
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

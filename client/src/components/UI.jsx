import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Inbox,
  Cable,
  Ellipsis,
} from 'lucide-react';
import { money, day } from '../utils/format';
export function Brand({ to = '/' }) {
  return (
    <Link className="brand" to={to} aria-label="InvoiceFlow home">
      <img src="/mark.svg" alt="" />
      InvoiceFlow
    </Link>
  );
}
export function Status({ status }) {
  return (
    <span className={'status ' + status}>
      <i />
      {status}
    </span>
  );
}
export function Head({ eyebrow, title, sub, children }) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <div className="kicker">{eyebrow}</div>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="actions">{children}</div>
    </header>
  );
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        aria-label={placeholder}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Load({ state, children }) {
  if (state.loading)
    return (
      <div className="notice" role="status">
        <LoaderCircle size={19} className="spin" /> Loading…
      </div>
    );
  if (state.error)
    return (
      <div className="notice" role="alert">
        {state.error}
        <button className="btn" onClick={state.reload}>
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    );
  return children;
}
export function Empty({ title, children, icon: Icon = Inbox }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={24} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Pager({ data, onPage }) {
  const last = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <div className="pager">
      <span>
        {data.total
          ? (data.page - 1) * data.limit +
            1 +
            '–' +
            Math.min(data.page * data.limit, data.total) +
            ' of ' +
            data.total
          : '0 results'}
      </span>
      <div>
        <button aria-label="Previous page" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
          <ChevronLeft size={16} />
        </button>
        <span>
          Page {data.page} of {last}
        </span>
        <button aria-label="Next page" disabled={data.page >= last} onClick={() => onPage(data.page + 1)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
export function InvoiceTable({ rows, compact = false, onAction }) {
  if (!rows.length)
    return (
      <Empty title="No invoices to display" icon={FileText}>
        Create a draft or adjust your filters.
      </Empty>
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Client</th>
            {!compact && <th>Issued</th>}
            <th>Due date</th>
            <th>Status</th>
            <th className="right">Amount</th>
            {onAction && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id}>
              <td>
                <Link className="table-link" to={'/invoices/' + i.id}>
                  {i.invoice_number}
                </Link>
                {i.source === 'mcp' && (
                  <span className="source">
                    <Cable size={12} />
                    Claude MCP
                  </span>
                )}
              </td>
              <td>{i.client_name}</td>
              {!compact && <td>{day(i.issue_date)}</td>}
              <td>{day(i.due_date)}</td>
              <td>
                <Status status={i.display_status} />
              </td>
              <td className="right amount">{money(i.total, i.currency)}</td>
              {onAction && (
                <td>
                  <button
                    className="icon-btn"
                    aria-label={'Actions for ' + i.invoice_number}
                    onClick={() => onAction(i)}
                  >
                    <Ellipsis size={18} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

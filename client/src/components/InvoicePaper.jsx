import React from 'react';
import { money, day } from '../utils/format';
import { Status } from './UI';
export default function InvoicePaper({ i }) {
  const b = i.business_snapshot,
    c = i.client_snapshot,
    amt = (n) => money(n, i.currency);
  return (
    <article className="invoice-paper">
      <div className="invoice-mast">
        <div>
          <div className="kicker">Invoice</div>
          <h2>{i.invoice_number}</h2>
        </div>
        <Status status={i.display_status} />
      </div>
      <div className="addresses">
        {[
          ['From', b.name, b.email, b.address, b.phone, b.tax_number],
          [
            'Bill to',
            c.name,
            [c.company_name, c.email].filter(Boolean).join('\n'),
            c.billing_address,
            c.phone,
            c.tax_number,
          ],
        ].map(([label, name, ...lines]) => (
          <section key={label}>
            <small>{label}</small>
            <strong>{name}</strong>
            {lines.map(
              (s, n) =>
                s && (
                  <p key={n}>
                    {n === 3 ? 'Tax ID · ' : ''}
                    {s}
                  </p>
                ),
            )}
          </section>
        ))}
      </div>
      <div className="invoice-dates">
        {[
          ['Issue date', day(i.issue_date)],
          ['Due date', day(i.due_date)],
          ['Currency', i.currency],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="table-wrap">
        <table className="paper-table">
          <thead>
            <tr>
              <th>Description</th>
              <th className="right">Qty</th>
              <th className="right">Unit price</th>
              <th className="right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {i.items.map((item, n) => (
              <tr key={n}>
                <td>{item.description}</td>
                <td className="right">{Number(item.quantity)}</td>
                <td className="right">{amt(item.unit_price)}</td>
                <td className="right amount">{amt(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="paper-sums">
        {[
          ['Subtotal', i.subtotal],
          ['Discount', i.discount],
          ['Tax (' + Number(i.tax_rate) + '%)', i.tax_amount],
          ['Total', i.total],
          ['Received', i.received],
          ['Balance due', i.balance],
        ].map(([k, v]) => (
          <div key={k} className={k === 'Balance due' ? 'total-line' : ''}>
            <dt>{k}</dt>
            <dd>{amt(v)}</dd>
          </div>
        ))}
      </dl>
      {i.notes && (
        <div className="invoice-notes">
          <small>Notes</small>
          <p>{i.notes}</p>
        </div>
      )}
    </article>
  );
}

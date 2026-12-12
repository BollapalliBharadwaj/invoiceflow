import { rows, db } from '../config/db.js';
import { fail } from '../middleware/errors.js';
export const ledger = ` FROM invoices i LEFT JOIN (
  SELECT invoice_id,SUM(amount) AS received FROM payments GROUP BY invoice_id
) p ON p.invoice_id=i.id `;
export const received = 'COALESCE(p.received,0.00)';
export const balance = '(i.total-' + received + ')';
export const state =
  "CASE WHEN i.status='sent' AND i.due_date<UTC_DATE() AND " +
  balance +
  ">0 THEN 'overdue' ELSE i.status END";
const clientName = "JSON_UNQUOTE(JSON_EXTRACT(i.client_snapshot,'$.name'))";
const columns = `i.id,i.client_id,i.invoice_number,i.issue_date,i.due_date,i.currency,i.total,i.status,i.source,i.version,
  ${clientName} AS client_name,${received} AS received,${balance} AS balance,${state} AS display_status`;
export async function findInvoice(owner, id, connection = db) {
  const [invoice] = await rows(
    'SELECT ' +
      columns +
      ',i.subtotal,i.discount,i.tax_rate,i.tax_amount,i.notes,i.payment_date,i.public_token,i.client_snapshot,i.business_snapshot' +
      ledger +
      ' WHERE i.id=? AND i.user_id=?',
    [id, owner],
    connection,
  );
  if (!invoice) fail(404, 'Invoice not found.');
  invoice.items = await rows(
    'SELECT description,quantity,unit_price,amount FROM invoice_items WHERE invoice_id=? ORDER BY id',
    [id],
    connection,
  );
  invoice.payments = await rows(
    'SELECT id,amount,payment_method,payment_date,reference_number,notes FROM payments WHERE invoice_id=? ORDER BY payment_date DESC,id DESC',
    [id],
    connection,
  );
  return invoice;
}
export async function listInvoices(owner, filters, connection = db) {
  const { q, client, client_id, status, from, to, currency, page, limit } = filters;
  const conditions = ['i.user_id=?'],
    params = [owner];
  function filter(sql, ...values) {
    conditions.push(sql);
    params.push(...values);
  }
  if (q) filter('(i.invoice_number LIKE ? OR ' + clientName + ' LIKE ?)', '%' + q + '%', '%' + q + '%');
  if (client) filter(clientName + ' LIKE ?', '%' + client + '%');
  if (client_id) filter('i.client_id=?', client_id);
  if (status) filter((status === 'overdue' ? state : 'i.status') + '=?', status);
  if (from) filter('i.issue_date>=?', from);
  if (to) filter('i.issue_date<=?', to);
  if (currency) filter('i.currency=?', currency);
  const query = ledger + ' WHERE ' + conditions.join(' AND ');
  const [count] = await rows('SELECT COUNT(*) AS total' + query, params, connection);
  const records = await rows(
    'SELECT ' + columns + query + ' ORDER BY i.id DESC LIMIT ? OFFSET ?',
    [...params, String(limit), String((page - 1) * limit)],
    connection,
  );
  return { rows: records, total: count.total, page, limit };
}
export async function lockInvoice(owner, id, c) {
  const [invoice] = await rows(
    'SELECT id,status,total,version FROM invoices WHERE user_id=? AND id=? FOR UPDATE',
    [owner, id],
    c,
  );
  return invoice || fail(404, 'Invoice not found.');
}

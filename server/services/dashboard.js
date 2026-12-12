import { rows, transaction } from '../config/db.js';
import { ledger, state, balance, received, listInvoices } from '../repositories/invoices.js';
export async function summary(owner) {
  return transaction(async (c) => {
    const totals = await rows(
      `SELECT i.currency,COUNT(*) AS invoice_count,
      SUM(IF(i.status IN ('sent','paid'),i.total,0.00)) AS invoiced,
      SUM(${received}) AS received,SUM(IF(i.status='sent',${balance},0.00)) AS outstanding,
      SUM(IF(${state}='overdue',${balance},0.00)) AS overdue
      ${ledger} WHERE i.user_id=? GROUP BY i.currency ORDER BY i.currency`,
      [owner],
      c,
    );
    const revenue = await rows(
      `SELECT i.currency,DATE_FORMAT(p.payment_date,'%Y-%m') AS month,SUM(p.amount) AS amount
      FROM payments p JOIN invoices i ON p.invoice_id=i.id WHERE i.user_id=? AND p.payment_date>=DATE_FORMAT(UTC_DATE() - INTERVAL 5 MONTH,'%Y-%m-01')
      GROUP BY i.currency,month ORDER BY month`,
      [owner],
      c,
    );
    const distribution = await rows(
      'SELECT i.currency,' +
        state +
        ' AS label,COUNT(*) AS count' +
        ledger +
        ' WHERE i.user_id=? GROUP BY i.currency,label',
      [owner],
      c,
    );
    const [clients] = await rows('SELECT COUNT(*) AS client_count FROM clients WHERE user_id=?', [owner], c);
    const recent = await listInvoices(owner, { page: 1, limit: 5 }, c);
    return {
      totals,
      revenue,
      distribution,
      recent: recent.rows,
      invoice_count: recent.total,
      client_count: clients.client_count,
    };
  });
}

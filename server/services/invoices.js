import { randomBytes, createHash } from 'node:crypto';
import { rows, transaction } from '../config/db.js';
import { config } from '../config/env.js';
import { profileFields } from '../repositories/accounts.js';
import { findInvoice, listInvoices, lockInvoice } from '../repositories/invoices.js';
import { getClient, resolveClient } from './clients.js';
import { calculate, D } from './money.js';
import { fail } from '../middleware/errors.js';
export { listInvoices };
export const getInvoice = (owner, id) => transaction((c) => findInvoice(owner, id, c));
function dates(issue, due) {
  if (due < issue) fail(400, 'Due date must be on or after the issue date.');
}
async function saveItems(id, items, c) {
  for (const item of items)
    await rows(
      'INSERT INTO invoice_items (invoice_id,description,quantity,unit_price,amount) VALUES (?,?,?,?,?)',
      [id, item.description, item.quantity, item.unit_price, item.amount],
      c,
    );
}
export async function createInvoice(owner, input, source = 'manual') {
  dates(input.issue_date, input.due_date);
  const totals = calculate(input.items, input.tax_rate, input.discount);
  return transaction(async (c) => {
    const [u] = await rows(
      'SELECT ' + profileFields + ',next_invoice FROM users WHERE id=? FOR UPDATE',
      [owner],
      c,
    );
    if (!u) fail(404, 'Workspace not found.');
    const hash = createHash('sha256').update(JSON.stringify({ input, source })).digest('hex');
    if (input.request_key) {
      const [prior] = await rows(
        'SELECT id,request_hash FROM invoices WHERE user_id=? AND request_key=?',
        [owner, input.request_key],
        c,
      );
      if (prior) {
        if (prior.request_hash !== hash) fail(409, 'Request key was used for a different invoice.');
        return findInvoice(owner, prior.id, c);
      }
    }
    const client = input.client_id
      ? await getClient(owner, input.client_id, c)
      : await resolveClient(owner, input, c);
    const business = {
      name: u.business_name || u.name,
      email: u.business_email || u.email,
      address: u.business_address,
      phone: u.business_phone,
      tax_number: u.tax_number,
    };
    const number = 'INV-' + String(u.next_invoice).padStart(5, '0');
    await rows('UPDATE users SET next_invoice=next_invoice+1 WHERE id=?', [owner], c);
    const result = await rows(
      `INSERT INTO invoices (user_id,client_id,invoice_number,issue_date,due_date,currency,subtotal,tax_rate,tax_amount,discount,total,notes,source,business_snapshot,client_snapshot,request_key,request_hash)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        owner,
        client.id,
        number,
        input.issue_date,
        input.due_date,
        input.currency,
        totals.subtotal,
        totals.tax_rate,
        totals.tax_amount,
        totals.discount,
        totals.total,
        input.notes,
        source,
        JSON.stringify(business),
        JSON.stringify(client),
        input.request_key || null,
        hash,
      ],
      c,
    );
    await saveItems(result.insertId, totals.items, c);
    return findInvoice(owner, result.insertId, c);
  });
}
export async function editInvoice(owner, id, input) {
  return transaction(async (c) => {
    const locked = await lockInvoice(owner, id, c);
    if (locked.status !== 'draft') fail(409, 'Only draft invoices can be edited.');
    if (input.version && locked.version !== input.version)
      fail(409, 'This draft has changed. Reload it before saving.');
    const old = await findInvoice(owner, id, c);
    const data = { ...old, ...input };
    dates(data.issue_date, data.due_date);
    const totals = calculate(data.items, data.tax_rate, data.discount);
    const client =
      data.client_id === old.client_id ? old.client_snapshot : await getClient(owner, data.client_id, c);
    await rows(
      `UPDATE invoices SET client_id=?,client_snapshot=?,issue_date=?,due_date=?,currency=?,subtotal=?,tax_rate=?,tax_amount=?,discount=?,total=?,notes=?,version=version+1 WHERE user_id=? AND id=?`,
      [
        data.client_id,
        JSON.stringify(client),
        data.issue_date,
        data.due_date,
        data.currency,
        totals.subtotal,
        totals.tax_rate,
        totals.tax_amount,
        totals.discount,
        totals.total,
        data.notes,
        owner,
        id,
      ],
      c,
    );
    if (input.items) {
      await rows('DELETE FROM invoice_items WHERE invoice_id=?', [id], c);
      await saveItems(id, totals.items, c);
    }
    return findInvoice(owner, id, c);
  });
}
export async function changeState(owner, id, action) {
  return transaction(async (c) => {
    const invoice = await lockInvoice(owner, id, c);
    if (action === 'publish') {
      if (invoice.status === 'sent') return findInvoice(owner, id, c);
      if (invoice.status !== 'draft') fail(409, 'Only a draft can be published.');
      await rows(
        "UPDATE invoices SET status='sent',public_token=?,version=version+1 WHERE user_id=? AND id=?",
        [randomBytes(32).toString('hex'), owner, id],
        c,
      );
    } else if (action === 'cancel') {
      if (!['draft', 'sent', 'cancelled'].includes(invoice.status))
        fail(409, 'Paid invoices cannot be cancelled.');
      const [paid] = await rows('SELECT id FROM payments WHERE invoice_id=? LIMIT 1', [id], c);
      if (paid) fail(409, 'Invoices with payments cannot be cancelled.');
      await rows(
        "UPDATE invoices SET status='cancelled',public_token=NULL,version=version+1 WHERE user_id=? AND id=?",
        [owner, id],
        c,
      );
    } else if (action === 'delete') {
      if (invoice.status !== 'draft') fail(409, 'Only drafts can be deleted.');
      await rows('DELETE FROM invoices WHERE id=? AND user_id=?', [id, owner], c);
      return { deleted: true };
    } else fail(400, 'Unknown invoice action.');
    return findInvoice(owner, id, c);
  });
}
export async function publicInvoice(token) {
  if (!/^[a-f0-9]{64}$/.test(token)) fail(404, 'Invoice unavailable.');
  return transaction(async (c) => {
    const [match] = await rows(
      "SELECT id,user_id FROM invoices WHERE public_token=? AND status IN ('sent','paid')",
      [token],
      c,
    );
    if (!match) fail(404, 'Invoice unavailable.');
    const i = await findInvoice(match.user_id, match.id, c);
    const {
      invoice_number,
      issue_date,
      due_date,
      currency,
      items,
      subtotal,
      discount,
      tax_rate,
      tax_amount,
      total,
      received,
      balance,
      notes,
      status,
      display_status,
      business_snapshot,
    } = i;
    const { name, email, company_name, billing_address, phone, tax_number } = i.client_snapshot;
    return {
      invoice_number,
      issue_date,
      due_date,
      currency,
      items,
      subtotal,
      discount,
      tax_rate,
      tax_amount,
      total,
      received,
      balance,
      notes,
      status,
      display_status,
      business_snapshot,
      client_snapshot: { name, email, company_name, billing_address, phone, tax_number },
    };
  });
}
export const overview = (i) => ({
  id: i.id,
  invoice_number: i.invoice_number,
  client_name: i.client_name,
  total: i.total,
  currency: i.currency,
  status: i.status,
  dashboard_url: config.client + '/invoices/' + i.id,
});
export async function recordPayment(owner, id, input, settle = false) {
  return transaction(async (c) => {
    const invoice = await lockInvoice(owner, id, c);
    const [prior] = await rows(
      'SELECT * FROM payments WHERE invoice_id=? AND request_key=?',
      [id, input.request_key],
      c,
    );
    if (prior) {
      if (
        (!settle && !new D(prior.amount).eq(input.amount)) ||
        prior.payment_date !== input.payment_date ||
        prior.payment_method !== input.payment_method ||
        prior.reference_number !== input.reference_number ||
        prior.notes !== input.notes
      )
        fail(409, 'Request key was used for a different payment.');
      return findInvoice(owner, id, c);
    }
    if (invoice.status !== 'sent')
      fail(409, 'Payments require a published invoice with an outstanding balance.');
    const detail = await findInvoice(owner, id, c);
    const amount = new D(settle ? detail.balance : input.amount);
    if (amount.lte(0) || amount.gt(detail.balance))
      fail(400, 'Payment must be positive and within the outstanding balance.');
    if (input.payment_date > new Date().toISOString().slice(0, 10))
      fail(400, 'Payment date cannot be in the future.');
    await rows(
      'INSERT INTO payments (invoice_id,amount,payment_method,payment_date,reference_number,notes,request_key) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        amount.toFixed(2),
        input.payment_method,
        input.payment_date,
        input.reference_number,
        input.notes,
        input.request_key,
      ],
      c,
    );
    if (amount.eq(detail.balance)) {
      await rows(
        "UPDATE invoices SET status='paid',payment_date=(SELECT MAX(payment_date) FROM payments WHERE invoice_id=?),version=version+1 WHERE id=? AND user_id=?",
        [id, id, owner],
        c,
      );
    } else await rows('UPDATE invoices SET version=version+1 WHERE id=? AND user_id=?', [id, owner], c);
    return findInvoice(owner, id, c);
  });
}

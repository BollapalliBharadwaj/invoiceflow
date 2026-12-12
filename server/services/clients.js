import { rows, transaction, db } from '../config/db.js';
import { fail } from '../middleware/errors.js';
import { updateFields } from '../repositories/accounts.js';
import { clientInput, clientPatch } from '../validators/index.js';
export async function getClient(owner, id, connection = db) {
  const [record] = await rows(
    'SELECT id,name,company_name,email,phone,billing_address,tax_number,created_at FROM clients WHERE user_id=? AND id=?',
    [owner, id],
    connection,
  );
  return record || fail(404, 'Client not found.');
}
export async function addClient(owner, input, connection = db) {
  const c = { company_name: '', phone: '', billing_address: '', tax_number: '', ...clientInput.parse(input) };
  const result = await rows(
    'INSERT INTO clients (user_id,name,company_name,email,phone,billing_address,tax_number) VALUES (?,?,?,?,?,?,?)',
    [owner, c.name, c.company_name, c.email || null, c.phone, c.billing_address, c.tax_number],
    connection,
  );
  return getClient(owner, result.insertId, connection);
}
export async function resolveClient(owner, data, connection) {
  const email = data.client_email;
  const matches = await rows(
    'SELECT id FROM clients WHERE user_id=? AND ' + (email ? 'email=?' : 'name=?') + ' ORDER BY id LIMIT 2',
    [owner, email || data.client_name],
    connection,
  );
  if (matches.length > 1) fail(409, 'Multiple clients match. Supply a client email.');
  if (matches.length) return getClient(owner, matches[0].id, connection);
  return addClient(
    owner,
    { name: data.client_name, email: email || '', company_name: data.company_name || '' },
    connection,
  );
}
export async function editClient(owner, id, input) {
  const fields = clientPatch.parse(input);
  if (fields.email === '') fields.email = null;
  return transaction(async (c) => {
    await updateFields('clients', fields, 'user_id=? AND id=?', [owner, id], c);
    return getClient(owner, id, c);
  });
}
export async function deleteClient(owner, id) {
  const result = await rows('DELETE FROM clients WHERE user_id=? AND id=?', [owner, id]);
  if (!result.affectedRows) fail(404, 'Client not found.');
}
export async function listClients(owner, { q, page, limit }) {
  const where = ' FROM clients WHERE user_id=? AND (name LIKE ? OR company_name LIKE ? OR email LIKE ?)';
  const pattern = '%' + q + '%',
    params = [owner, pattern, pattern, pattern];
  const [count] = await rows('SELECT COUNT(*) AS total' + where, params);
  const result = await rows(
    'SELECT id,name,company_name,email,phone' + where + ' ORDER BY name,id LIMIT ? OFFSET ?',
    [...params, String(limit), String((page - 1) * limit)],
  );
  return { rows: result, total: count.total, page, limit };
}

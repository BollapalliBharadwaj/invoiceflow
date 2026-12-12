import { rows } from '../config/db.js';
import { fail } from '../middleware/errors.js';
export const profileFields =
  'id,name,email,business_name,business_email,business_address,business_phone,tax_number,currency';
export async function profile(userId) {
  const [user] = await rows('SELECT ' + profileFields + ' FROM users WHERE id=?', [userId]);
  return user || fail(404, 'Account not found.');
}
export async function updateFields(table, fields, where, params, connection) {
  // Callers supply strict, allowlisted Zod objects and static table / predicate names.
  const keys = Object.keys(fields);
  if (!keys.length) return;
  await rows(
    'UPDATE ' + table + ' SET ' + keys.map((key) => key + '=?').join(', ') + ' WHERE ' + where,
    [...Object.values(fields), ...params],
    connection,
  );
}

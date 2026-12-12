import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { rows } from '../config/db.js';
import { config } from '../config/env.js';
import { profile, updateFields } from '../repositories/accounts.js';
import { fail } from '../middleware/errors.js';
import { profileInput } from '../validators/index.js';
function session(user) {
  return {
    user,
    token: jwt.sign({}, config.secret, {
      subject: String(user.id),
      issuer: 'invoiceflow',
      audience: 'invoiceflow-web',
      expiresIn: config.expiry,
      algorithm: 'HS256',
    }),
  };
}
export async function register({ name, email, password }) {
  const hash = await bcrypt.hash(password, 12);
  const result = await rows(
    'INSERT INTO users (name,email,password_hash,business_name,business_email) VALUES (?,?,?,?,?)',
    [name, email, hash, name, email],
  );
  return session(await profile(result.insertId));
}
const dummyHash = '$2b$12$4qjsJbiP3nlos7Fv6L/.gOY4nyhCyL7e.OoFYU3QpQShVXFXtn4ji';
export async function login({ email, password }) {
  const [record] = await rows('SELECT id,password_hash FROM users WHERE email=?', [email]);
  const matches = await bcrypt.compare(password, record?.password_hash || dummyHash);
  if (!record || !matches) fail(401, 'Incorrect email or password.');
  return session(await profile(record.id));
}
export async function updateProfile(owner, input) {
  await updateFields('users', profileInput.parse(input), 'id=?', [owner]);
  return profile(owner);
}
const digest = (value) => createHash('sha256').update(value).digest();
export async function issueKey(owner) {
  const key = 'iflow_' + randomBytes(32).toString('hex');
  await rows('UPDATE users SET mcp_key_hash=?,mcp_last_used=NULL WHERE id=?', [digest(key), owner]);
  return { key };
}
export async function keyStatus(owner) {
  const [row] = await rows(
    'SELECT mcp_key_hash IS NOT NULL AS active,mcp_last_used AS last_used FROM users WHERE id=?',
    [owner],
  );
  return { active: Boolean(row.active), last_used: row.last_used };
}
export async function revokeKey(owner) {
  await rows('UPDATE users SET mcp_key_hash=NULL,mcp_last_used=NULL WHERE id=?', [owner]);
}
export async function connectorOwner(value) {
  if (!/^iflow_[a-f0-9]{64}$/.test(value || '')) fail(401, 'Provide a valid InvoiceFlow connector key.');
  const hash = digest(value);
  const [user] = await rows('SELECT id FROM users WHERE mcp_key_hash=?', [hash]);
  if (!user) fail(401, 'Invalid or revoked connector key.');
  await rows('UPDATE users SET mcp_last_used=UTC_TIMESTAMP() WHERE id=? AND mcp_key_hash=?', [user.id, hash]);
  return user.id;
}

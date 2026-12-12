import 'dotenv/config';
import mysql from 'mysql2/promise';
const env = process.env;
const localHost = ['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST || 'localhost');
if (env.NODE_ENV === 'production' && env.DB_SSL !== 'true')
  throw new Error('Set DB_SSL=true for production.');
export const db = mysql.createPool({
  host: env.DB_HOST || 'localhost',
  port: Number(env.DB_PORT || 3306),
  database: env.DB_NAME || 'invoiceflow',
  user: env.DB_USER || 'invoiceflow_user',
  password: env.DB_PASSWORD || '',
  allowPublicKeyRetrieval: localHost && env.NODE_ENV !== 'production',
  ssl:
    env.DB_SSL === 'true'
      ? {
          verifyIdentity: true,
          rejectUnauthorized: true,
          minVersion: 'TLSv1.2',
          ...(env.DB_SSL_CA && { ca: env.DB_SSL_CA.replace(/\\n/g, '\n') }),
        }
      : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 100,
  timezone: 'Z',
  dateStrings: true,
  charset: 'utf8mb4',
});
export async function rows(sql, params = [], connection = db) {
  const [result] = await connection.execute(sql, params);
  return result;
}
export async function transaction(work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

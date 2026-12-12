import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { db } from '../config/db.js';
const directory = new URL('./migrations/', import.meta.url);
const connection = await db.getConnection();
try {
  const [[lock]] = await connection.query(
    "SELECT GET_LOCK(CONCAT('iflow:',LEFT(SHA2(DATABASE(),256),50)),30) AS acquired",
  );
  if (!lock.acquired) throw new Error('A migration is already running.');
  await connection.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, checksum CHAR(64) NOT NULL, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB',
  );
  for (const name of (await readdir(directory)).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = await readFile(new URL(name, directory), 'utf8');
    const hash = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
    const [[prior]] = await connection.execute('SELECT checksum FROM schema_migrations WHERE name=?', [name]);
    if (prior && prior.checksum !== hash) throw new Error('Applied migration changed: ' + name);
    if (prior) continue;
    for (const statement of sql.split(/;\s*(?:\r?\n|$)/).filter((x) => x.trim()))
      await connection.query(statement);
    await connection.execute('INSERT INTO schema_migrations (name,checksum) VALUES (?,?)', [name, hash]);
    console.log('Applied', name);
  }
} finally {
  await connection.query("SELECT RELEASE_LOCK(CONCAT('iflow:',LEFT(SHA2(DATABASE(),256),50)))");
  connection.release();
  await db.end();
}

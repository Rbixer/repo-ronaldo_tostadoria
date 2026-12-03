import pg from 'pg';
import { getConfig } from './config.js';

const { Pool, types } = pg;

types.setTypeParser(1700, (value) => (value == null ? null : Number(value)));
types.setTypeParser(1082, (value) => value);

let pool;

export function getPool() {
  if (!pool) {
    pool = new Pool({ connectionString: getConfig().databaseUrl });
  }
  return pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTx(work) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* la conexión ya puede estar cerrada */
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool } from './db.js';
import { seedDatabase } from './seed.js';

export async function prepareDatabase({ reset = false } = {}) {
  const db = getPool();
  if (reset) {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('El reinicio de la base solo está habilitado para las pruebas.');
    }
    await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');
  await db.query(readFileSync(schemaPath, 'utf8'));
  await db.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT;
    UPDATE users
    SET username = lower(split_part(email, '@', 1))
    WHERE (username IS NULL OR btrim(username) = '')
      AND email IS NOT NULL;
    ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
  `);
  await db.query(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM users WHERE username IS NULL OR btrim(username) = '') THEN
        RAISE EXCEPTION 'Hay usuarios sin nombre de acceso.';
      END IF;
      ALTER TABLE users ALTER COLUMN username SET NOT NULL;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_username_key') THEN
        ALTER TABLE users ADD CONSTRAINT users_username_key UNIQUE (username);
      END IF;
    END $$;
  `);
  await db.query(`
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS scale_mode TEXT NOT NULL DEFAULT 'simulator';
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS scale_port TEXT;
    ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS scale_baud INTEGER NOT NULL DEFAULT 9600;
    UPDATE app_settings SET scale_mode = 'simulator' WHERE scale_mode IS NULL OR scale_mode NOT IN ('simulator', 'agent', 'webserial');
    UPDATE app_settings SET scale_baud = 9600 WHERE scale_baud IS NULL OR scale_baud < 300 OR scale_baud > 256000;
  `);
  await seedDatabase(db, { demo: process.env.NODE_ENV !== 'test' });
}

// Crea las tablas y carga los datos iniciales: npm run db:setup
// Si las tablas ya existen no cambia nada, así que se puede correr en cada publicación.
import '../src/env.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../../db');
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT !== 'false' } : undefined,
});

try {
  await client.connect();
  const { rows } = await client.query("SELECT to_regclass('public.reservations') AS existing");
  if (rows[0].existing) {
    console.log('La base ya tiene las tablas de Tribu. No se cambió nada.');
  } else {
    for (const file of ['schema.sql', 'seed.sql']) {
      await client.query(await readFile(path.join(dbDir, file), 'utf8'));
      console.log(`✓ ${file}`);
    }
    console.log('Base de datos lista.');
  }
} catch (error) {
  console.error('No se pudo preparar la base de datos:', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}

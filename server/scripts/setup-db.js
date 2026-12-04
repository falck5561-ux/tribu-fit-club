// Crea las tablas y carga los datos iniciales: npm run db:setup
// Si las tablas ya existen no cambia nada, así que se puede correr en cada publicación.
import '../src/env.js';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../../db');

function fail(message) {
  console.error(`No se pudo preparar la base de datos: ${message}`);
  process.exit(1);
}

// Explica el error aunque venga sin mensaje (por ejemplo, cuando no hay a dónde conectarse)
function describe(error) {
  const parts = [error?.message, error?.code].filter(Boolean);
  if (Array.isArray(error?.errors)) {
    for (const inner of error.errors) parts.push(`${inner.code || ''} ${inner.address || ''}:${inner.port || ''}`.trim());
  }
  return parts.join(' | ') || String(error);
}

const url = (process.env.DATABASE_URL || '').trim();
if (!url) {
  fail('la variable DATABASE_URL está vacía o no existe en este servicio. Pega ahí la cadena de conexión de Neon.');
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  fail('DATABASE_URL debe empezar con postgresql:// (revisa que no tenga «psql», comillas ni espacios).');
}

let host = 'desconocido';
try {
  host = new URL(url).hostname;
} catch {
  fail('DATABASE_URL no tiene un formato válido. Cópiala de nuevo desde Neon (Conectar → Connection string).');
}
console.log(`Conectando a la base de datos en ${host}…`);

const client = new pg.Client({
  connectionString: url,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT !== 'false' } : undefined,
  connectionTimeoutMillis: 20_000,
});

try {
  await client.connect();
  const { rows } = await client.query("SELECT to_regclass('public.reservations') AS existing");
  // Todo o nada: si algo falla, no quedan tablas ni cambios a medias
  await client.query('BEGIN');
  if (rows[0].existing) {
    console.log('La base ya tiene las tablas de Tribu.');
  } else {
    for (const file of ['schema.sql', 'seed.sql']) {
      await client.query(await readFile(path.join(dbDir, file), 'utf8'));
      console.log(`✓ ${file}`);
    }
  }
  // Actualizaciones (db/migrations): cada una se puede correr muchas veces sin cambiar lo que ya está
  const migrations = (await readdir(path.join(dbDir, 'migrations')).catch(() => []))
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const name of migrations) {
    await client.query(await readFile(path.join(dbDir, 'migrations', name), 'utf8'));
    console.log(`✓ ${name}`);
  }
  await client.query('COMMIT');
  console.log('Base de datos lista.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(`No se pudo preparar la base de datos (${host}): ${describe(error)}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}

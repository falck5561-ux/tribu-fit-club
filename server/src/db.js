import pg from 'pg';

const { Pool, types } = pg;

// Las columnas DATE llegan como texto 'YYYY-MM-DD' para evitar saltos de zona horaria.
types.setTypeParser(1082, (value) => value);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  // Ninguna consulta ni transacción se queda colgada
  statement_timeout: 8000,
  idle_in_transaction_session_timeout: 10000,
  connectionTimeoutMillis: 5000,
  // DATABASE_SSL=true cuando la base vive en la nube (Neon, Supabase, Render…)
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT !== 'false' } : undefined,
});

// Un error de una conexión inactiva no debe tumbar el servidor
pool.on('error', (error) => {
  console.error('Error en una conexión de la base de datos:', error.message);
});

export function query(text, params) {
  return pool.query(text, params);
}

export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

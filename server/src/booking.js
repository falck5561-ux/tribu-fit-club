// Ajustes de reservas (se cambian desde el panel), lugares sin pagar y reinicio de cupos
import { query } from './db.js';
import { BOOKING_WINDOW_DAYS, todayIn } from './utils.js';

export const RELEASE_HOUR_OPTIONS = [0, 3, 6, 12, 24, 48, 72];
const DAY_MS = 24 * 60 * 60 * 1000;
// En el reinicio automático no se suelta a quien acaba de reservar: tiene al menos 2 horas para pagar
const RESET_GRACE_HOURS = 2;

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback;
}

/**
 * windowDays: con cuántos días de anticipación se reserva (1-30)
 * releaseHours: horas para liberar un lugar sin pagar (0 = nunca)
 * resetEnabled / resetEveryDays: reinicio automático de cupos cada N días (1-30)
 * lastResetAt: cuándo fue el último reinicio (automático o con el botón)
 */
export async function bookingSettings(db = { query }) {
  const {
    rows: [row],
  } = await db.query("SELECT value FROM settings WHERE key = 'booking'");
  const value = row?.value ?? {};
  const lastResetAt = typeof value.lastResetAt === 'string' && !Number.isNaN(Date.parse(value.lastResetAt)) ? value.lastResetAt : null;
  const resetEveryDays = clampInt(value.resetEveryDays, 1, 30, 7);
  // Encendido de fábrica (cada 7 días); la administradora lo puede apagar
  const resetEnabled = value.resetEnabled !== false;
  return {
    windowDays: clampInt(value.windowDays, 1, 30, BOOKING_WINDOW_DAYS),
    releaseHours: RELEASE_HOUR_OPTIONS.includes(Number(value.releaseHours)) ? Number(value.releaseHours) : 12,
    resetEnabled,
    resetEveryDays,
    lastResetAt,
    nextResetAt: resetEnabled && lastResetAt ? new Date(Date.parse(lastResetAt) + resetEveryDays * DAY_MS).toISOString() : null,
  };
}

export async function saveBookingSettings(value, db = { query }) {
  const { nextResetAt, ...stored } = value;
  await db.query(
    `INSERT INTO settings (key, value) VALUES ('booking', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(stored)],
  );
}

/**
 * Cancela las reservas que siguen "pendientes" (no han pagado ni tocado «Ya pagué») de clases que aún no pasan.
 * Con olderThanHours solo las que llevan más de esas horas sin cambios (si la administradora reactiva una,
 * el tiempo vuelve a empezar); sin él, todas.
 * Nunca toca a quien ya llegó a la clase ni a quien ya pagó o avisó que pagó.
 */
export async function releaseUnpaid(db = { query }, { olderThanHours = null } = {}) {
  const { rows } = await db.query(
    `UPDATE reservations
        SET status = 'cancelada', cancel_reason = 'sin_pago'
      WHERE status = 'pendiente'
        AND checked_in_at IS NULL
        AND class_date >= $1::date
        AND ($2::int IS NULL OR updated_at < now() - make_interval(hours => $2::int))
      RETURNING id`,
    [todayIn(), olderThanHours],
  );
  return rows.length;
}

/** «Reiniciar cupos ahora»: suelta todos los lugares sin pagar y vuelve a empezar la cuenta de días */
export async function resetNow(db = { query }) {
  const released = await releaseUnpaid(db);
  const settings = await bookingSettings(db);
  await saveBookingSettings({ ...settings, lastResetAt: new Date().toISOString() }, db);
  return released;
}

/** Reinicio automático cada N días, si está encendido */
async function periodicReset() {
  const settings = await bookingSettings();
  if (!settings.resetEnabled) return 0;
  if (!settings.lastResetAt) {
    // Recién encendido sin fecha: la cuenta empieza ahora
    await saveBookingSettings({ ...settings, lastResetAt: new Date().toISOString() });
    return 0;
  }
  if (Date.now() < Date.parse(settings.nextResetAt)) return 0;
  // Solo un proceso hace el reinicio: el que logra mover la fecha
  const { rowCount } = await query(
    `UPDATE settings SET value = value || jsonb_build_object('lastResetAt', $1::text)
      WHERE key = 'booking' AND value->>'lastResetAt' = $2`,
    [new Date().toISOString(), settings.lastResetAt],
  );
  if (!rowCount) return 0;
  return releaseUnpaid(undefined, { olderThanHours: RESET_GRACE_HOURS });
}

// Revisa como máximo una vez por minuto, antes de mostrar lugares o reservas
let lastCheck = 0;
export async function releaseExpiredSoon() {
  if (Date.now() - lastCheck < 60_000) return;
  lastCheck = Date.now();
  try {
    const { releaseHours } = await bookingSettings();
    let released = releaseHours > 0 ? await releaseUnpaid(undefined, { olderThanHours: releaseHours }) : 0;
    released += await periodicReset();
    if (released) console.log(`Se liberaron ${released} lugares sin pagar.`);
  } catch (error) {
    console.error('No se pudieron liberar los lugares sin pagar:', error.message);
  }
}

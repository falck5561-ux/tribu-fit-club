// Ajustes de reservas (se cambian desde el panel) y liberación de lugares sin pagar
import { query } from './db.js';
import { BOOKING_WINDOW_DAYS, todayIn } from './utils.js';

export const RELEASE_HOUR_OPTIONS = [0, 3, 6, 12, 24, 48, 72];

const DEFAULTS = { windowDays: BOOKING_WINDOW_DAYS, releaseHours: 12 };

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback;
}

/** { windowDays: 1-30, releaseHours: 0 (nunca) o las horas para liberar un lugar sin pagar } */
export async function bookingSettings(db = { query }) {
  const {
    rows: [row],
  } = await db.query("SELECT value FROM settings WHERE key = 'booking'");
  const value = row?.value ?? {};
  return {
    windowDays: clampInt(value.windowDays, 1, 30, DEFAULTS.windowDays),
    releaseHours: RELEASE_HOUR_OPTIONS.includes(Number(value.releaseHours)) ? Number(value.releaseHours) : DEFAULTS.releaseHours,
  };
}

/**
 * Cancela las reservas que siguen "pendientes" (no han pagado ni tocado «Ya pagué») de clases que aún no pasan.
 * Con olderThanHours solo las que llevan más de esas horas sin cambios (si la administradora reactiva una,
 * el tiempo vuelve a empezar); sin él, todas (botón «Liberar ahora»).
 * Nunca toca a quien ya llegó a la clase.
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

// Revisa como máximo una vez por minuto, antes de mostrar lugares o reservas
let lastCheck = 0;
export async function releaseExpiredSoon() {
  if (Date.now() - lastCheck < 60_000) return;
  lastCheck = Date.now();
  try {
    const { releaseHours } = await bookingSettings();
    if (releaseHours > 0) {
      const released = await releaseUnpaid(undefined, { olderThanHours: releaseHours });
      if (released) console.log(`Se liberaron ${released} lugares sin pagar.`);
    }
  } catch (error) {
    console.error('No se pudieron liberar los lugares sin pagar:', error.message);
  }
}

import { randomInt } from 'node:crypto';

/** Error con código HTTP. message puede ser texto en español o { es, en } (ver i18n.js). */
export class HttpError extends Error {
  constructor(status, message) {
    super(typeof message === 'object' ? message.es : message);
    this.status = status;
    this.messages = typeof message === 'object' ? message : null;
  }
}

export const STUDIO_TZ = process.env.STUDIO_TZ || 'America/Denver';
export const BOOKING_WINDOW_DAYS = Number(process.env.BOOKING_WINDOW_DAYS || 21);
// Reservas sin pagar que puede tener un mismo teléfono al mismo tiempo
export const MAX_PENDING_PER_PHONE = Number(process.env.MAX_PENDING_PER_PHONE || 3);

/** Fecha de hoy ('YYYY-MM-DD') en la zona horaria del estudio */
export function todayIn(timeZone = STUDIO_TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Hora actual ('HH:MM', 24 h) en la zona horaria del estudio */
export function nowTimeIn(timeZone = STUDIO_TZ) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado */
export function weekdayOf(isoDate) {
  return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}

// Sin 0/O ni 1/I para que el código se pueda dictar sin confusiones
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeReservationCode() {
  let code = '';
  for (let i = 0; i < 5; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `TRB-${code}`;
}

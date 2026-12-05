// Fechas como texto 'YYYY-MM-DD'. "Hoy" y "ahora" son siempre los del estudio (Denver, con su horario
// de verano), aunque quien abre la página tenga el teléfono en otra zona horaria.
import { getLang, locale, localized } from './i18n.js';

let STUDIO_TZ = 'America/Denver';
let studioFormatter = null;

/** La zona horaria del estudio llega del servidor (STUDIO_TZ); si no, Denver */
export function setStudioTimeZone(timeZone) {
  if (!timeZone || timeZone === STUDIO_TZ) return;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone });
    STUDIO_TZ = timeZone;
    studioFormatter = null;
  } catch {
    // Zona desconocida: se queda Denver
  }
}

export function studioTimeZone() {
  return STUDIO_TZ;
}

export const DAY_NAMES = localized(
  ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
);

// La semana del estudio empieza en lunes
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return studioNow().date;
}

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysISO(iso, days) {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function nowHHMM() {
  const { minutes } = studioNow();
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** '19:00' → { time: '7:00', period: 'PM' } (en español 'p.m.') */
export function splitTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const en = getLang() === 'en';
  return { time: `${h % 12 || 12}:${String(m).padStart(2, '0')}`, period: h < 12 ? (en ? 'AM' : 'a.m.') : en ? 'PM' : 'p.m.' };
}

export function formatTime(hhmm) {
  const { time, period } = splitTime(hhmm);
  return `${time} ${period}`;
}

const formats = new Map();
function format(options) {
  const key = `${locale()}|${JSON.stringify(options)}`;
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale(), options));
  return formats.get(key);
}

/** 'Thursday, December 11' / 'jueves 11 de diciembre' */
export function formatDateLong(iso) {
  const text = format({ weekday: 'long', day: 'numeric', month: 'long' }).format(parseISO(iso));
  return getLang() === 'en' ? text : text.replace(',', '');
}

/** 'Thu, Dec 11' / 'jue 11 dic' */
export function formatDateShort(iso) {
  const text = format({ weekday: 'short', day: 'numeric', month: 'short' }).format(parseISO(iso));
  return getLang() === 'en' ? text : text.replace(/\./g, '').replace(/,/g, '').replace(/ de /g, ' ');
}

/** 'Dec 11' / '11 dic' */
export function formatDayMonth(iso) {
  return format({ day: 'numeric', month: 'short' }).format(parseISO(iso)).replace(/\./g, '');
}

/** Fecha y hora de un momento (por ejemplo, cuándo se hizo una reserva) */
export function formatDateTime(value, options = { dateStyle: 'medium', timeStyle: 'short' }) {
  return format(options).format(value instanceof Date ? value : new Date(value));
}

/** '19:00' + 50 → '19:50' (minutos desde medianoche, sin pasar de 23:59) */
export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

/** Partes de fecha y hora de un instante, vistas en la zona del estudio */
function studioParts(date, timeZone) {
  let formatter = timeZone === STUDIO_TZ ? studioFormatter : null;
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    if (timeZone === STUDIO_TZ) studioFormatter = formatter;
  }
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return { ...parts, hour: parts.hour === '24' ? '00' : parts.hour };
}

/** Fecha y minuto actuales en la zona horaria del estudio (Denver), aunque el teléfono esté en otra */
export function studioNow(timeZone = STUDIO_TZ) {
  try {
    const parts = studioParts(new Date(), timeZone);
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
  } catch {
    const now = new Date();
    return { date: toISODate(now), minutes: now.getHours() * 60 + now.getMinutes() };
  }
}

/** El instante real en que empieza una clase ('2026-12-08', '19:00') en Denver, con horario de verano */
export function studioInstant(iso, hhmm, timeZone = STUDIO_TZ) {
  const [y, m, d] = iso.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  try {
    const offsetAt = (ts) => {
      const p = studioParts(new Date(ts), timeZone);
      const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
      return asUtc - ts;
    };
    let ts = guess - offsetAt(guess);
    const second = offsetAt(ts);
    if (guess - second !== ts) ts = guess - second;
    return new Date(ts);
  } catch {
    return new Date(y, m - 1, d, h, min);
  }
}

/** Próximas fechas de un horario semanal dentro de la ventana de reserva */
export function upcomingDates(slot, windowDays = 21, max = 3) {
  const today = todayISO();
  const now = nowHHMM();
  const dates = [];
  for (let i = 0; i <= windowDays && dates.length < max; i += 1) {
    const iso = addDaysISO(today, i);
    if (parseISO(iso).getDay() !== slot.weekday) continue;
    if (i === 0 && slot.time <= now) continue;
    dates.push(iso);
  }
  return dates;
}

export function sortByWeek(slots) {
  return [...slots].sort(
    (a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || a.time.localeCompare(b.time),
  );
}

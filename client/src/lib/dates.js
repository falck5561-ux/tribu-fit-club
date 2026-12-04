// Fechas como texto 'YYYY-MM-DD' en la hora local del navegador
import { getLang, locale, localized } from './i18n.js';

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
  return toISODate(new Date());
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
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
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

/** Fecha y minuto actuales en la zona horaria del estudio (Denver), aunque el teléfono esté en otra */
export function studioNow(timeZone = 'America/Denver') {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(new Date())
        .map((part) => [part.type, part.value]),
    );
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
  } catch {
    const now = new Date();
    return { date: todayISO(), minutes: now.getHours() * 60 + now.getMinutes() };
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

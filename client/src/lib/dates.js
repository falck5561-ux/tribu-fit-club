// Fechas como texto 'YYYY-MM-DD' en la hora local del navegador

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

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

/** '19:00' → { time: '7:00', period: 'p.m.' } */
export function splitTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return { time: `${h % 12 || 12}:${String(m).padStart(2, '0')}`, period: h < 12 ? 'a.m.' : 'p.m.' };
}

export function formatTime(hhmm) {
  const { time, period } = splitTime(hhmm);
  return `${time} ${period}`;
}

const longFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const shortFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });

/** 'jueves 11 de diciembre' */
export function formatDateLong(iso) {
  return longFormat.format(parseISO(iso)).replace(',', '');
}

/** 'jue 11 dic' */
export function formatDateShort(iso) {
  return shortFormat.format(parseISO(iso)).replace(/\./g, '').replace(/,/g, '').replace(/ de /g, ' ');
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

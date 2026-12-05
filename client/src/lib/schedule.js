// Próximas clases reales: fechas dentro de la ventana de reserva y lugares según lo ya reservado
import { addDaysISO, formatDateShort, studioInstant, todayISO, upcomingDates } from './dates.js';
import { t } from './i18n.js';
import { spotsLeft } from './hooks.js';

/** Todas las fechas próximas (hasta `perSlot` por horario), de la más cercana a la más lejana */
export function upcomingClasses(slots, windowDays, taken, perSlot = 3) {
  return slots
    .flatMap((slot) =>
      upcomingDates(slot, windowDays, perSlot).map((date) => ({
        slot,
        date,
        start: studioInstant(date, slot.time),
        left: spotsLeft(slot, date, taken),
      })),
    )
    .sort((a, b) => a.start - b.start);
}

/** La próxima clase con lugar (si todo está lleno, la próxima aunque esté llena) */
export function nextOpenClass(slots, windowDays, taken) {
  const list = upcomingClasses(slots, windowDays, taken);
  return list.find((item) => item.left > 0) ?? list[0] ?? null;
}

/** 'Hoy', 'Mañana' o 'mar 8 dic' ('hoy'/'mañana' en minúscula para ir a media frase) */
export function relativeDay(iso, { lower = false } = {}) {
  const today = todayISO();
  const word = iso === today ? t('Hoy', 'Today') : iso === addDaysISO(today, 1) ? t('Mañana', 'Tomorrow') : null;
  if (!word) return formatDateShort(iso);
  return lower ? word.toLowerCase() : word;
}

/** Texto de lugares, solo con datos reales */
export function spotsText(left) {
  if (left === 0) return t('Clase llena', 'Class full');
  if (left === 1) return t('Queda 1 lugar', '1 spot left');
  if (left <= 3) return t(`Quedan ${left} lugares`, `${left} spots left`);
  return t(`${left} lugares libres`, `${left} spots open`);
}

// Estadísticas del panel: se calculan con la lista de reservas, igual en la demo y en el sitio real.
import { addDaysISO, formatTime, parseISO, todayISO } from './dates.js';

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const isActive = (row) => row.status !== 'cancelada';
const pct = (value) => Math.round(value * 100);
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function slotLabel(row) {
  return `${row.discipline} ${WEEKDAYS[row.weekday ?? parseISO(row.date).getDay()]} ${formatTime(row.time)}`;
}

export function shortDate(iso) {
  const date = parseISO(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** Lunes de la semana de esa fecha */
function weekStart(iso) {
  const day = parseISO(iso).getDay();
  return addDaysISO(iso, -((day + 6) % 7));
}

function countBy(rows, keyOf) {
  const map = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

/**
 * rows: reservas del panel. range: { from, to } en AAAA-MM-DD. price: precio por clase.
 * Devuelve totales, listas para las gráficas y sugerencias en español.
 */
export function computeStats(rows, { from, to, price = 20 } = {}) {
  const today = todayISO();
  const inRange = rows.filter((row) => (!from || row.date >= from) && (!to || row.date <= to));
  const active = inRange.filter(isActive);
  const paid = active.filter((row) => row.status === 'pagada');
  const unpaid = active.filter((row) => row.status === 'pendiente' || row.status === 'reportada');

  // Cada clase (horario + fecha) para calcular qué tan llena estuvo
  const classes = new Map();
  for (const row of inRange) {
    const key = `${row.slotId}|${row.date}`;
    if (!classes.has(key)) {
      classes.set(key, { slotId: row.slotId, date: row.date, label: slotLabel(row), discipline: row.discipline, capacity: row.capacity, active: 0, checkedIn: 0 });
    }
    const item = classes.get(key);
    if (isActive(row)) item.active += 1;
    if (isActive(row) && row.checkedInAt) item.checkedIn += 1;
  }
  const pastClasses = [...classes.values()].filter((item) => item.date <= today);

  // Asistencia: solo cuenta en clases donde sí se pasó lista
  const withAttendance = pastClasses.filter((item) => item.checkedIn > 0);
  const expected = withAttendance.reduce((sum, item) => sum + item.active, 0);
  const attended = withAttendance.reduce((sum, item) => sum + item.checkedIn, 0);

  // Por disciplina
  const disciplineMap = new Map();
  for (const row of active) {
    const item = disciplineMap.get(row.discipline) ?? { name: row.discipline, slug: row.disciplineSlug, count: 0, paid: 0 };
    item.count += 1;
    if (row.status === 'pagada') item.paid += 1;
    disciplineMap.set(row.discipline, item);
  }
  const byDiscipline = [...disciplineMap.values()]
    .map((item) => ({ ...item, revenue: item.paid * price }))
    .sort((a, b) => b.count - a.count);

  // Por horario: ocupación promedio de las clases que ya pasaron
  const slotMap = new Map();
  for (const item of pastClasses) {
    const entry = slotMap.get(item.slotId) ?? { label: item.label, discipline: item.discipline, classes: 0, fillSum: 0, people: 0 };
    entry.classes += 1;
    entry.fillSum += item.capacity ? item.active / item.capacity : 0;
    entry.people += item.active;
    slotMap.set(item.slotId, entry);
  }
  const bySlot = [...slotMap.values()]
    .map((entry) => ({ ...entry, fill: entry.classes ? entry.fillSum / entry.classes : 0, avgPeople: entry.classes ? entry.people / entry.classes : 0 }))
    .sort((a, b) => b.fill - a.fill);

  // Por semana (tendencia)
  const weekMap = new Map();
  for (const row of active) {
    const start = weekStart(row.date);
    // Semana incompleta: empieza antes del rango o todavía no termina
    const partial = (from && start < from) || addDaysISO(start, 6) > today;
    const entry = weekMap.get(start) ?? { start, label: shortDate(start), count: 0, revenue: 0, partial };
    entry.count += 1;
    if (row.status === 'pagada') entry.revenue += price;
    weekMap.set(start, entry);
  }
  const byWeek = [...weekMap.values()].sort((a, b) => a.start.localeCompare(b.start));

  // Batidos y té
  const flavorCounts = countBy(active, (row) => row.flavor);
  const flavors = [...flavorCounts]
    .map(([name, count]) => ({ name, count, share: active.length ? count / active.length : 0 }))
    .sort((a, b) => b.count - a.count);
  const cold = active.filter((row) => row.tea === 'frio').length;

  // Clientas más constantes (por asistencia; si no hay lista, por reservas)
  const loyalSource = active.filter((row) => row.checkedInAt).length ? active.filter((row) => row.checkedInAt) : active;
  const people = new Map();
  for (const row of loyalSource) {
    const key = row.phone || row.fullName;
    const entry = people.get(key) ?? { name: row.fullName, count: 0 };
    entry.count += 1;
    people.set(key, entry);
  }
  const topClients = [...people.values()].sort((a, b) => b.count - a.count).slice(0, 5);

  const totals = {
    reservations: active.length,
    paid: paid.length,
    revenue: paid.length * price,
    unpaid: unpaid.length,
    unpaidAmount: unpaid.length * price,
    toReview: active.filter((row) => row.status === 'reportada').length,
    cancelled: inRange.length - active.length,
    attendance: expected ? attended / expected : null,
    noShows: expected - attended,
    classes: pastClasses.length,
    avgPerClass: pastClasses.length ? pastClasses.reduce((sum, item) => sum + item.active, 0) / pastClasses.length : 0,
  };

  return {
    totals,
    byDiscipline,
    bySlot,
    byWeek,
    flavors,
    tea: { cold, hot: active.length - cold, coldShare: active.length ? cold / active.length : 0 },
    topClients,
    insights: buildInsights({ totals, bySlot, flavors, byWeek, coldShare: active.length ? cold / active.length : 0 }),
  };
}

/** Sugerencias en palabras sencillas para decidir qué vender más */
function buildInsights({ totals, bySlot, flavors, byWeek, coldShare }) {
  const tips = [];
  const best = bySlot[0];
  const worst = bySlot[bySlot.length - 1];

  if (best) {
    tips.push(
      best.fill >= 0.85
        ? `${capitalize(best.label)} se llena casi siempre (${pct(best.fill)}% del cupo). Abre otro horario de ${best.discipline} para no perder clientas.`
        : `Tu clase más llena es ${best.label}, con ${pct(best.fill)}% del cupo en promedio.`,
    );
  }
  if (worst && worst !== best && worst.fill < 0.5) {
    tips.push(
      `${capitalize(worst.label)} va a ${pct(worst.fill)}% del cupo. Promuévela en redes, ofrece traer a una amiga o prueba otro horario.`,
    );
  }
  if (flavors[0]) {
    tips.push(`El batido favorito es ${flavors[0].name} (${pct(flavors[0].share)}% de los pedidos). Que nunca falte.`);
  }
  const last = flavors[flavors.length - 1];
  if (last && flavors.length > 3 && last.share < 0.04) {
    tips.push(`${last.name} casi no se pide (${pct(last.share)}%). Puedes comprar menos o cambiarlo por otro sabor.`);
  }
  if (coldShare) {
    tips.push(`${pct(coldShare)}% pide el té frío y ${100 - pct(coldShare)}% caliente.`);
  }
  // Tendencia con semanas completas: las dos últimas contra las dos anteriores
  const fullWeeks = byWeek.filter((week) => !week.partial);
  if (fullWeeks.length >= 4) {
    const recent = fullWeeks.slice(-2).reduce((sum, week) => sum + week.count, 0);
    const before = fullWeeks.slice(-4, -2).reduce((sum, week) => sum + week.count, 0);
    if (before) {
      const change = (recent - before) / before;
      if (Math.abs(change) >= 0.05) {
        tips.push(
          change > 0
            ? `Las reservas subieron ${pct(change)}% en las últimas dos semanas. ¡Vas muy bien!`
            : `Las reservas bajaron ${pct(-change)}% en las últimas dos semanas. Buen momento para una promoción.`,
        );
      }
    }
  }
  if (totals.attendance !== null && totals.attendance < 0.9) {
    tips.push(
      `${100 - pct(totals.attendance)}% de las personas que reservan no llegan. Mándales un recordatorio por WhatsApp un día antes.`,
    );
  }
  if (totals.toReview) {
    tips.push(`Tienes ${totals.toReview} ${totals.toReview === 1 ? 'pago' : 'pagos'} por revisar en la pestaña Pagos.`);
  }
  return tips;
}

export const RANGE_OPTIONS = [
  { id: '7', label: '7 días', days: 7 },
  { id: '30', label: '30 días', days: 30 },
  { id: '90', label: '3 meses', days: 90 },
];

export function rangeFor(days) {
  const to = todayISO();
  return { from: addDaysISO(to, -(days - 1)), to };
}

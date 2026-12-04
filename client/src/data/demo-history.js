// Historial inventado SOLO para la vista previa: 8 semanas de clases para que las estadísticas
// y los PDF tengan algo que mostrar. En el sitio real todo sale de la base de datos.
import { addDaysISO, parseISO, todayISO } from '../lib/dates.js';
import { DEMO_CONFIG } from './demo.js';

// Generador de números al azar con semilla: la demo se ve igual cada vez
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  'María', 'Daniela', 'Karen', 'Sofía', 'Andrea', 'Lucía', 'Valeria', 'Fernanda', 'Paola', 'Gabriela', 'Alejandra',
  'Mariana', 'Ximena', 'Jessica', 'Brenda', 'Yesenia', 'Rosa', 'Claudia', 'Diana', 'Ana', 'Leticia', 'Mónica',
  'Natalia', 'Elena', 'Carla', 'Isabel', 'Patricia', 'Adriana', 'Vanessa', 'Liliana', 'Jorge', 'Luis', 'Carlos',
];
const LAST_INITIALS = 'ABCDEFGHJLMNOPRSTVZ';

// Qué tan llena suele estar cada clase (proporción del cupo) y sabores favoritos
const SLOT_FILL = { 1: [0.5, 0.78], 2: [0.75, 0.98], 3: [0.3, 0.55], 4: [0.55, 0.85], 5: [0.6, 0.82], 6: [0.94, 1.05] };
const FLAVOR_WEIGHTS = { 1: 16, 2: 12, 3: 7, 4: 6, 5: 11, 6: 8, 7: 5, 8: 4, 9: 9, 10: 6, 11: 5, 12: 10 };

function pick(random, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return Number(key);
  }
  return Number(entries[0][0]);
}

/** Reservas de las últimas 8 semanas, ya pagadas y con asistencia */
export function demoHistory(weeks = 8) {
  const random = seeded(20261204);
  const today = todayISO();
  const people = Array.from({ length: 90 }, (_, index) => ({
    fullName: `${FIRST_NAMES[index % FIRST_NAMES.length]} ${LAST_INITIALS[Math.floor(random() * LAST_INITIALS.length)]}.`,
    phone: `+1720555${String(1000 + index).slice(-4)}`,
  }));
  const rows = [];
  let counter = 0;

  for (let back = weeks * 7; back >= 1; back -= 1) {
    const date = addDaysISO(today, -back);
    const weekday = parseISO(date).getDay();
    for (const slot of DEMO_CONFIG.slots.filter((item) => item.weekday === weekday)) {
      const [low, high] = SLOT_FILL[slot.id] ?? [0.5, 0.8];
      // Las clases van creciendo un poco cada semana
      const growth = 0.86 + 0.14 * (1 - back / (weeks * 7));
      const count = Math.min(slot.capacity, Math.round(slot.capacity * (low + random() * (high - low)) * growth));
      const used = new Set();
      for (let seat = 0; seat < count; seat += 1) {
        let person;
        do person = people[Math.floor(random() * people.length)];
        while (used.has(person.phone));
        used.add(person.phone);
        counter += 1;
        const roll = random();
        const status = roll < 0.05 ? 'cancelada' : roll < 0.08 ? 'pendiente' : 'pagada';
        const created = `${addDaysISO(date, -Math.ceil(random() * 5))}T15:00:00.000Z`;
        rows.push({
          id: `demo-h${counter}`,
          code: `TRB-H${String(counter).padStart(4, '0')}`,
          status,
          fullName: person.fullName,
          phone: person.phone,
          email: null,
          tea: random() < 0.66 ? 'frio' : 'caliente',
          flavorId: pick(random, FLAVOR_WEIGHTS),
          slotId: slot.id,
          date,
          createdAt: created,
          paidReportedAt: status === 'pagada' ? created : null,
          paidConfirmedAt: status === 'pagada' ? created : null,
          checkedInAt: status !== 'cancelada' && random() < 0.88 ? `${date}T18:00:00.000Z` : null,
        });
      }
    }
  }
  return rows;
}

/** Reservas de los próximos días (algunas pagadas, otras esperando pago o por revisar) */
export function demoUpcoming(days = 10) {
  const random = seeded(77001);
  const today = todayISO();
  const rows = [];
  let counter = 0;
  for (let ahead = 0; ahead <= days; ahead += 1) {
    const date = addDaysISO(today, ahead);
    const weekday = parseISO(date).getDay();
    for (const slot of DEMO_CONFIG.slots.filter((item) => item.weekday === weekday)) {
      const [low, high] = SLOT_FILL[slot.id] ?? [0.5, 0.8];
      // Mientras más lejos la clase, menos reservas lleva
      const soon = 1 - ahead / (days + 4);
      const count = Math.min(slot.capacity - 2, Math.round(slot.capacity * (low + random() * (high - low)) * soon));
      for (let seat = 0; seat < count; seat += 1) {
        counter += 1;
        const roll = random();
        const status = roll < 0.7 ? 'pagada' : roll < 0.9 ? 'pendiente' : 'reportada';
        // Las que esperan pago son recientes: las viejas ya se habrían liberado solas
        const hoursAgo = status === 'pendiente' ? 1 + Math.floor(random() * 9) : 2 + Math.floor(random() * 60);
        const created = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
        const reported = new Date(Date.now() - Math.floor(hoursAgo * random()) * 3600 * 1000 - 600000).toISOString();
        rows.push({
          id: `demo-p${counter}`,
          code: `TRB-P${String(counter).padStart(4, '0')}`,
          status,
          fullName: `${FIRST_NAMES[Math.floor(random() * FIRST_NAMES.length)]} ${LAST_INITIALS[Math.floor(random() * LAST_INITIALS.length)]}.`,
          phone: `+1720555${String(2000 + counter).slice(-4)}`,
          email: null,
          tea: random() < 0.66 ? 'frio' : 'caliente',
          flavorId: pick(random, FLAVOR_WEIGHTS),
          slotId: slot.id,
          date,
          createdAt: created,
          paidReportedAt: status === 'pendiente' ? null : reported,
          paidConfirmedAt: status === 'pagada' ? reported : null,
          checkedInAt: null,
        });
      }
    }
  }
  return rows;
}

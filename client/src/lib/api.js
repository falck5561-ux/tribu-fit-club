import { publicCatalog } from '../../../shared/page.mjs';
import { makePageApi, upgradeDemoCatalog } from './pageApi.js';
import { demoHistory, demoUpcoming } from '../data/demo-history.js';
import { DEMO_CONFIG, DEMO_SAMPLE_PEOPLE } from '../data/demo.js';
import { addDaysISO, nowHHMM, parseISO, todayISO, upcomingDates } from './dates.js';
import { getLang, t } from './i18n.js';
import { cleanName, isEmail, normalizePhone } from './validation.js';

const MAX_PENDING_PER_PHONE = 3;
const REQUEST_TIMEOUT_MS = 15000;

// window.TRIBU_CONFIG lo define main.jsx (o la vista previa): { apiUrl, demo }
function settings() {
  return (typeof window !== 'undefined' && window.TRIBU_CONFIG) || {};
}

export function isDemo() {
  return Boolean(settings().demo);
}

async function request(path, { method = 'GET', body, token } = {}) {
  // El servidor contesta los errores en el idioma de la página
  const headers = { Accept: 'application/json', 'X-Lang': getLang() };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  // Si el servidor no contesta en 15 segundos, avisamos en lugar de dejar a la persona esperando
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${settings().apiUrl || ''}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (fetchError) {
    throw new Error(
      fetchError.name === 'AbortError'
        ? t('El servidor tardó demasiado en responder. Intenta de nuevo en un momento.', 'The server took too long to respond. Try again in a moment.')
        : t('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.', "We can't reach the server. Check your internet and try again."),
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || t('Algo falló. Intenta de nuevo en un momento.', 'Something went wrong. Try again in a moment.'));
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------- Modo demo: todo vive en este navegador ---------- */

const DEMO_KEY = 'tribu-demo-reservas-v5';
const DEMO_CATALOG_KEY = 'tribu-demo-horario-v1';
const DEMO_STAFF_KEY = 'tribu-demo-equipo-v1';
const DEMO_PROOFS_KEY = 'tribu-demo-comprobantes-v1';
let demoMemory = null;
let catalogMemory = null;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // sin espacio o sin almacenamiento: la demo sigue en memoria
  }
}

function demoSeed() {
  // Próximas clases: algunas pagadas, otras esperando pago y otras "por revisar"
  const upcoming = DEMO_SAMPLE_PEOPLE.map(([fullName, phone, tea, flavorId, slotId], index) => {
    const slot = DEMO_CONFIG.slots.find((s) => s.id === slotId);
    const [date] = upcomingDates(slot, 21, 1);
    const status = ['pagada', 'reportada', 'pendiente'][index % 3];
    const now = new Date(Date.now() - (index + 1) * 47 * 60 * 1000).toISOString();
    return {
      id: `demo-${index + 1}`,
      code: `TRB-DEMO${index + 1}`,
      status,
      fullName,
      phone: normalizePhone(phone),
      email: null,
      tea,
      flavorId,
      slotId,
      date,
      createdAt: now,
      paidReportedAt: status === 'pendiente' ? null : now,
      paidConfirmedAt: status === 'pagada' ? now : null,
      checkedInAt: null,
    };
  }).filter((reservation) => reservation.date);
  // Quien ya reservó (ejemplo) no se repite en la misma clase
  const taken = new Set(upcoming.map((row) => `${row.slotId}|${row.date}|${row.phone}`));
  const more = demoUpcoming().filter((row) => !taken.has(`${row.slotId}|${row.date}|${row.phone}`));
  return [...demoHistory(), ...upcoming, ...more];
}

/* Horarios, clases y ajustes de la demo: empiezan como DEMO_CONFIG y se pueden editar desde el panel */
const RELEASE_HOUR_OPTIONS = [0, 3, 6, 12, 24, 48, 72];

function demoCatalog() {
  const saved = catalogMemory ? structuredClone(catalogMemory) : readJson(DEMO_CATALOG_KEY, null);
  if (saved?.slots && saved?.disciplines && saved?.booking) return upgradeDemoCatalog(saved);
  return upgradeDemoCatalog({
    slots: DEMO_CONFIG.slots.map((slot) => {
      const discipline = DEMO_CONFIG.disciplines.find((item) => item.slug === slot.discipline);
      return {
        id: slot.id,
        discipline: slot.discipline,
        weekday: slot.weekday,
        time: slot.time,
        duration: slot.duration ?? 50,
        coach: slot.coach ?? null,
        capacity: slot.capacity === discipline?.capacity ? null : slot.capacity,
        active: true,
        archived: false,
      };
    }),
    disciplines: DEMO_CONFIG.disciplines.map(({ slug, coaches, capacity }) => ({ slug, coaches: [...coaches], capacity })),
    booking: { windowDays: DEMO_CONFIG.bookingWindowDays, releaseHours: 12, resetEnabled: true, resetEveryDays: 7, lastResetAt: null },
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ajustes de reservas con valores de fábrica y la fecha del próximo reinicio */
function demoBooking(catalog = demoCatalog()) {
  const booking = {
    windowDays: 21,
    releaseHours: 12,
    resetEnabled: true,
    resetEveryDays: 7,
    lastResetAt: null,
    ...catalog.booking,
  };
  return {
    ...booking,
    nextResetAt:
      booking.resetEnabled && booking.lastResetAt
        ? new Date(Date.parse(booking.lastResetAt) + booking.resetEveryDays * DAY_MS).toISOString()
        : null,
  };
}

function demoSaveBooking(booking) {
  const { nextResetAt, ...stored } = booking;
  const catalog = demoCatalog();
  demoSaveCatalog({ ...catalog, booking: stored });
}

function demoSaveCatalog(catalog, requirePersistence = false) {
  if (writeJson(DEMO_CATALOG_KEY, catalog)) catalogMemory = null;
  else if (requirePersistence) throw new Error(t(
    'No se pudo guardar en este navegador. Revisa el espacio disponible.',
    'Could not save in this browser. Check the available storage.',
  ));
  else catalogMemory = catalog;
}

function demoDiscipline(slug, catalog = demoCatalog()) {
  return catalog.disciplines.find((item) => item.slug === slug) ?? null;
}

/** Horario con su cupo real (el suyo o el de la clase); incluye pausados y archivados */
function demoSlot(id, catalog = demoCatalog()) {
  const slot = catalog.slots.find((item) => item.id === id);
  if (!slot) return null;
  return { ...slot, capacity: slot.capacity ?? demoDiscipline(slot.discipline, catalog)?.capacity ?? 20 };
}

function demoPublicConfig() {
  const catalog = demoCatalog();
  const slots = catalog.slots
    .filter((slot) => slot.active && !slot.archived)
    .map((slot) => {
      const { active, archived, ...rest } = demoSlot(slot.id, catalog);
      return rest;
    })
    .sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));
  return {
    ...structuredClone(DEMO_CONFIG),
    bookingWindowDays: demoBooking(catalog).windowDays,
    releaseHours: demoBooking(catalog).releaseHours,
    ...publicCatalog(catalog.disciplines, slots, catalog.profiles),
    studio: catalog.studio,
    slots,
  };
}

/** Libera los lugares sin pagar: los que pasaron el tiempo límite, o todos con olderThanHours = null */
function demoRelease(olderThanHours) {
  const today = todayISO();
  const limit = olderThanHours == null ? Infinity : Date.now() - olderThanHours * 3600 * 1000;
  let released = 0;
  const list = demoRead().map((row) => {
    if (row.status !== 'pendiente' || row.checkedInAt || row.date < today) return row;
    // El tiempo cuenta desde el último cambio: si la administradora la reactiva, vuelve a empezar
    if (olderThanHours != null && new Date(row.updatedAt ?? row.createdAt).getTime() >= limit) return row;
    released += 1;
    return { ...row, status: 'cancelada', cancelReason: 'sin_pago' };
  });
  if (released) demoWrite(list);
  return released;
}

function demoReleaseExpired() {
  const booking = demoBooking();
  if (booking.releaseHours > 0) demoRelease(booking.releaseHours);
  // Reinicio automático de cupos cada N días (a quien reservó hace menos de 2 horas no se le quita)
  if (booking.resetEnabled) {
    if (!booking.lastResetAt) demoSaveBooking({ ...booking, lastResetAt: new Date(Date.now()).toISOString() });
    else if (Date.now() >= Date.parse(booking.nextResetAt)) {
      demoSaveBooking({ ...booking, lastResetAt: new Date(Date.now()).toISOString() });
      demoRelease(2);
    }
  }
}

function demoScheduleData() {
  const catalog = demoCatalog();
  const today = todayISO();
  const list = demoRead();
  return {
    slots: catalog.slots
      .filter((slot) => !slot.archived)
      .map((slot) => {
        const mine = list.filter((row) => row.slotId === slot.id);
        return {
          ...slot,
          upcoming: mine.filter((row) => row.date >= today && row.status !== 'cancelada').length,
          total: mine.length,
        };
      })
      .sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)),
    disciplines: catalog.disciplines.map((item) => {
      const { slug, name, coaches, capacity } = demoDiscipline(item.slug, catalog);
      return { slug, name, coaches, capacity };
    }),
    booking: demoBooking(catalog),
    pendingUpcoming: list.filter((row) => row.status === 'pendiente' && !row.checkedInAt && row.date >= today).length,
    releaseHourOptions: RELEASE_HOUR_OPTIONS,
  };
}

const DAY_NAMES_LOWER = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function demoCheckSlotTime(catalog, { weekday, time, active }, ignoreId) {
  if (!active) return;
  const clash = catalog.slots.find(
    (slot) => slot.id !== ignoreId && slot.active && !slot.archived && slot.weekday === weekday && slot.time === time,
  );
  if (clash) {
    throw demoError(
      t(
        `Ya hay otra clase el ${DAY_NAMES_LOWER[weekday]} a las ${time}. Cambia la hora o pausa esa clase.`,
        `There's already a class on ${DAY_NAMES_EN[weekday]} at ${time}. Change the time or pause that class.`,
      ),
      409,
    );
  }
}

function demoSlotCounts(id) {
  const today = todayISO();
  const mine = demoRead().filter((row) => row.slotId === id);
  return { upcoming: mine.filter((row) => row.date >= today && row.status !== 'cancelada').length, total: mine.length };
}

function upcomingText(count) {
  return t(
    `${count} ${count === 1 ? 'reserva próxima' : 'reservas próximas'}`,
    `${count} upcoming ${count === 1 ? 'booking' : 'bookings'}`,
  );
}

function demoRead() {
  if (demoMemory) return demoMemory;
  const list = readJson(DEMO_KEY, null);
  demoMemory = Array.isArray(list) ? list : demoSeed();
  return demoMemory;
}

function demoWrite(list) {
  demoMemory = list;
  writeJson(DEMO_KEY, list);
}

function demoCode() {
  let code = '';
  for (let i = 0; i < 5; i += 1) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return `TRB-${code}`;
}

function demoTaken(slotId, date, list = demoRead()) {
  return list.filter((r) => r.slotId === slotId && r.date === date && r.status !== 'cancelada').length;
}

function demoError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function demoReserve(rawInput) {
  await wait(650);
  // Mismas reglas que el servidor
  if (rawInput.website) throw new Error(t('No pudimos procesar tu reserva. Intenta de nuevo.', "We couldn't process your booking. Please try again."));
  const fullName = cleanName(rawInput.fullName);
  if (!fullName) throw new Error(t('Escribe tu nombre solo con letras, por ejemplo Ana López.', 'Use letters only for your name, for example Ana Lopez.'));
  const phone = normalizePhone(rawInput.phone);
  if (!phone) throw new Error(t('Revisa tu WhatsApp: 10 dígitos si es de EE. UU., o con lada (por ejemplo +52) si es de otro país.', 'Check your WhatsApp: 10 digits for a US number, or include the country code (for example +52) for other countries.'));
  const email = (rawInput.email || '').trim().toLowerCase() || null;
  if (email && !isEmail(email)) throw new Error(t('Revisa tu correo.', 'Check your email.'));
  const input = { ...rawInput, fullName, phone, email };
  demoReleaseExpired();
  const catalog = demoCatalog();
  const slot = demoSlot(input.slotId, catalog);
  const flavor = DEMO_CONFIG.flavors.find((f) => f.id === input.flavorId);
  const discipline = slot && demoDiscipline(slot.discipline, catalog);
  const today = todayISO();
  if (!slot || !slot.active || slot.archived || !flavor) throw new Error(t('Esa clase ya no está disponible.', 'That class is no longer available.'));
  if (parseISO(input.date).getDay() !== slot.weekday) throw new Error(t('La fecha no coincide con el día de esa clase.', "That date doesn't match the day of that class."));
  const { windowDays } = demoBooking(catalog);
  if (input.date < today || input.date > addDaysISO(today, windowDays)) {
    throw new Error(t(`Solo se puede reservar dentro de los próximos ${windowDays} días.`, `You can only book within the next ${windowDays} days.`));
  }
  if (input.date === today && slot.time <= nowHHMM()) throw new Error(t('Esa clase ya empezó. Elige otra fecha.', 'That class already started. Pick another date.'));

  const list = demoRead();
  const taken = demoTaken(slot.id, input.date, list);
  if (taken >= slot.capacity) {
    throw demoError(t('¡Esa clase se llenó! Elige otra fecha u horario, hay más lugares esperándote.', 'That class just filled up! Pick another date or time, there are more spots waiting for you.'), 409);
  }
  const samePhone = (r) => normalizePhone(r.phone) === input.phone;
  const duplicate = list.some((r) => r.slotId === slot.id && r.date === input.date && r.status !== 'cancelada' && samePhone(r));
  if (duplicate) throw demoError(t('Ya tienes un lugar apartado en esa clase con este teléfono. ¡Te esperamos!', 'You already have a spot in that class with this phone number. See you there!'), 409);
  const pending = list.filter((r) => samePhone(r) && r.status === 'pendiente' && r.date >= today).length;
  if (pending >= MAX_PENDING_PER_PHONE) {
    throw demoError(
      t(
        `Ya tienes ${pending} reservas esperando pago. Paga las que tienes y toca «Ya pagué» para apartar más.`,
        `You already have ${pending} bookings waiting for payment. Pay for those and tap "I've paid" to book more.`,
      ),
      409,
    );
  }

  const reservation = {
    id: `demo-${Date.now()}`,
    code: demoCode(),
    status: 'pendiente',
    fullName: input.fullName,
    phone: input.phone,
    email: input.email,
    tea: input.tea,
    flavorId: flavor.id,
    slotId: slot.id,
    date: input.date,
    lang: getLang(),
    createdAt: new Date().toISOString(),
    paidReportedAt: null,
    paidConfirmedAt: null,
    checkedInAt: null,
  };
  demoWrite([...list, reservation]);
  return {
    id: reservation.id,
    code: reservation.code,
    status: reservation.status,
    fullName: reservation.fullName,
    phone: reservation.phone,
    date: reservation.date,
    time: slot.time,
    duration: slot.duration ?? 50,
    discipline: discipline.name,
    slug: discipline.slug,
    flavorId: flavor.id,
    flavor: flavor.name,
    tea: reservation.tea,
    spotsLeft: slot.capacity - taken - 1,
    priceUsd: catalog.studio.priceUsd,
    zelle: catalog.studio.zelle,
    whatsapp: catalog.studio.whatsapp,
  };
}

function demoFindOwn(code, phone) {
  const normalized = normalizePhone(phone);
  const wanted = String(code).trim().toUpperCase();
  const reservation = demoRead().find((r) => r.code === wanted && r.phone === normalized);
  if (!reservation) throw demoError(t('No encontramos esa reserva.', "We couldn't find that booking."), 404);
  return reservation;
}

function demoPassView(reservation) {
  const catalog = demoCatalog();
  const slot = demoSlot(reservation.slotId, catalog);
  const discipline = demoDiscipline(slot.discipline, catalog);
  const flavor = DEMO_CONFIG.flavors.find((f) => f.id === reservation.flavorId);
  return {
    code: reservation.code,
    status: reservation.status,
    cancelReason: reservation.cancelReason ?? null,
    date: reservation.date,
    time: slot.time,
    duration: slot.duration ?? 50,
    discipline: discipline.name,
    slug: discipline.slug,
    fullName: reservation.fullName,
    phone: reservation.phone,
    tea: reservation.tea,
    flavorId: reservation.flavorId,
    flavor: flavor?.name ?? '',
    priceUsd: catalog.studio.priceUsd,
    zelle: catalog.studio.zelle,
    whatsapp: catalog.studio.whatsapp,
    paidReportedAt: reservation.paidReportedAt ?? null,
    paidConfirmedAt: reservation.paidConfirmedAt ?? null,
    hasProof: Boolean(readJson(DEMO_PROOFS_KEY, {})[reservation.id]),
  };
}

/* Equipo de ejemplo. En la vista previa todas las contraseñas son demo1234. */
const DEMO_STAFF = [
  { id: 1, name: 'Katia', username: 'admin', role: 'admin', coachName: 'Katia', active: true },
  { id: 2, name: 'Karina', username: 'karina', role: 'coach', coachName: 'Karina', active: true },
  { id: 3, name: 'Leo', username: 'leo', role: 'coach', coachName: 'Leo', active: true },
  { id: 4, name: 'Lina', username: 'lina', role: 'coach', coachName: 'Lina', active: true },
];
const DEMO_PASSWORD = 'demo1234';

function demoStaffList() {
  const saved = demoCatalog().staff ?? readJson(DEMO_STAFF_KEY, null);
  return Array.isArray(saved) ? saved : DEMO_STAFF.map((person) => ({ ...person, password: DEMO_PASSWORD }));
}

function demoStaffPublic({ password, ...person }) {
  return person;
}

function demoSession(token) {
  const id = Number(String(token || '').split('.')[1]);
  const person = demoStaffList().find((item) => item.id === id && item.active);
  if (!token?.startsWith('demo.') || !person) throw demoError(t('Tu sesión terminó. Vuelve a entrar.', 'Your session ended. Please sign in again.'), 401);
  return demoStaffPublic(person);
}

function demoRequireAdmin(staff) {
  if (staff.role !== 'admin') throw demoError(t('Solo la administradora puede hacer esto.', 'Only the admin can do this.'), 403);
}

function demoTeaches(staff, slot, discipline) {
  if (staff.role === 'admin') return true;
  return slot.coach ? slot.coach === staff.coachName : discipline.coaches.includes(staff.coachName);
}

function demoAdminRows(staff, filters = {}) {
  const proofs = readJson(DEMO_PROOFS_KEY, {});
  const catalog = demoCatalog();
  return demoRead()
    .filter((r) => (!filters.from || r.date >= filters.from) && (!filters.to || r.date <= filters.to))
    .filter((r) => !filters.status || r.status === filters.status)
    .map((r) => {
      const slot = demoSlot(r.slotId, catalog);
      const discipline = demoDiscipline(slot.discipline, catalog);
      const flavor = DEMO_CONFIG.flavors.find((f) => f.id === r.flavorId);
      return { r, slot, discipline, flavor };
    })
    .filter(({ slot, discipline }) => demoTeaches(staff, slot, discipline))
    .map(({ r, slot, discipline, flavor }) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      fullName: r.fullName,
      phone: staff.role === 'admin' ? r.phone : null,
      email: staff.role === 'admin' ? r.email : null,
      tea: r.tea,
      date: r.date,
      time: slot.time,
      slotId: slot.id,
      weekday: slot.weekday,
      capacity: slot.capacity,
      coach: slot.coach || discipline.coaches.join(', '),
      discipline: discipline.name,
      disciplineSlug: discipline.slug,
      flavor: flavor.name,
      flavorEn: flavor.nameEn ?? null,
      lang: r.lang ?? 'es',
      createdAt: r.createdAt,
      paidReportedAt: r.paidReportedAt ?? null,
      paidConfirmedAt: r.paidConfirmedAt ?? null,
      checkedInAt: r.checkedInAt ?? null,
      cancelReason: r.cancelReason ?? null,
      updatedAt: r.updatedAt ?? r.createdAt,
      hasProof: Boolean(proofs[r.id]),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt));
}

function demoUpdateReservation(id, changes) {
  const list = demoRead();
  const target = list.find((r) => r.id === id);
  if (!target) throw demoError(t('No encontramos esa reserva.', "We couldn't find that booking."), 404);
  const updated = { ...target, ...changes, updatedAt: new Date(Date.now()).toISOString() };
  demoWrite(list.map((r) => (r.id === id ? updated : r)));
  return updated;
}

/** Convierte un archivo de imagen en base64 sin el prefijo data: */
function splitDataUrl(dataUrl) {
  const [head, data] = dataUrl.split(',');
  return { mime: head.slice(5, head.indexOf(';')), data };
}

/* ---------- API pública ---------- */

export const api = {
  async config() {
    if (isDemo()) return demoPublicConfig();
    return request('/api/config');
  },

  async availability(from, to) {
    if (isDemo()) {
      demoReleaseExpired();
      const counts = new Map();
      for (const r of demoRead()) {
        if (r.status === 'cancelada' || r.date < from || r.date > to) continue;
        const key = `${r.slotId}|${r.date}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      return [...counts].map(([key, taken]) => {
        const [slotId, date] = key.split('|');
        return { slotId: Number(slotId), date, taken };
      });
    }
    return request(`/api/availability?from=${from}&to=${to}`);
  },

  async reserve(input) {
    if (isDemo()) return demoReserve(input);
    return request('/api/reservations', { method: 'POST', body: { ...input, lang: getLang() } });
  },

  /** Pase completo y su estado actual, con el código y el WhatsApp de la reserva (para "Mi pase" o para recuperarlo) */
  async passStatus(code, phone) {
    if (isDemo()) {
      await wait(200);
      return demoPassView(demoFindOwn(code, phone));
    }
    return request(`/api/reservations/${encodeURIComponent(code)}?phone=${encodeURIComponent(phone)}`);
  },

  /** "Ya pagué", con la captura opcional como data URL (image/jpeg) */
  async reportPayment(code, phone, proofDataUrl) {
    const proof = proofDataUrl ? splitDataUrl(proofDataUrl) : undefined;
    if (isDemo()) {
      await wait(700);
      const reservation = demoFindOwn(code, phone);
      if (reservation.status === 'cancelada') {
        throw demoError(
          reservation.cancelReason === 'sin_pago'
            ? t('Tu lugar se liberó porque no nos llegó el pago a tiempo. Si ya pagaste, escríbenos por WhatsApp y te lo apartamos de nuevo.', "Your spot was released because we didn't get your payment in time. If you already paid, message us on WhatsApp and we'll hold it again.")
            : t('Esa reserva está cancelada. Escríbenos por WhatsApp.', 'That booking is canceled. Message us on WhatsApp.'),
          409,
        );
      }
      if (proofDataUrl) {
        const proofs = readJson(DEMO_PROOFS_KEY, {});
        writeJson(DEMO_PROOFS_KEY, { ...proofs, [reservation.id]: proofDataUrl });
      }
      const updated = demoUpdateReservation(reservation.id, {
        status: reservation.status === 'pagada' ? 'pagada' : 'reportada',
        paidReportedAt: reservation.paidReportedAt ?? new Date().toISOString(),
      });
      return demoPassView(updated);
    }
    return request(`/api/reservations/${encodeURIComponent(code)}/payment-report`, {
      method: 'POST',
      body: { phone, proof },
    });
  },

  admin: {
    page: makePageApi({
      isDemo, request, authorize: (token) => demoRequireAdmin(demoSession(token)),
      read: demoCatalog, save: demoSaveCatalog, readStaff: demoStaffList,
    }),
    async setupStatus() {
      if (isDemo()) return { needsSetup: false };
      return request('/api/admin/setup-status');
    },

    async setup(input) {
      if (isDemo()) throw demoError(t('En la vista previa ya hay cuentas de ejemplo: usuario admin, contraseña demo1234.', 'The preview already has sample accounts: username admin, password demo1234.'), 400);
      return request('/api/admin/setup', { method: 'POST', body: input });
    },

    async login(username, password) {
      if (isDemo()) {
        await wait(400);
        const person = demoStaffList().find(
          (item) => item.active && item.username === String(username).trim().toLowerCase(),
        );
        if (!person || person.password !== password) {
          throw demoError(t('Usuario o contraseña incorrectos. En la vista previa usa admin / demo1234.', 'Wrong username or password. In the preview use admin / demo1234.'), 401);
        }
        return { token: `demo.${person.id}.${Date.now()}`, staff: demoStaffPublic(person) };
      }
      return request('/api/admin/login', { method: 'POST', body: { username, password } });
    },

    /** Solo en la vista previa: entra con una cuenta de ejemplo */
    async demoLogin(username) {
      if (!isDemo()) throw demoError(t('Esto solo funciona en la vista previa.', 'This only works in the preview.'), 400);
      return this.login(username, DEMO_PASSWORD);
    },

    async logout(token) {
      if (isDemo()) return null;
      return request('/api/admin/logout', { method: 'POST', token }).catch(() => null);
    },

    async me(token) {
      if (isDemo()) return demoSession(token);
      return request('/api/admin/me', { token });
    },

    async list(token, filters = {}) {
      if (isDemo()) {
        await wait(250);
        demoReleaseExpired();
        return demoAdminRows(demoSession(token), filters);
      }
      const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
      return request(`/api/admin/reservations?${params}`, { token });
    },

    async setStatus(token, id, status) {
      if (isDemo()) {
        const staff = demoSession(token);
        demoRequireAdmin(staff);
        const current = demoRead().find((r) => r.id === id);
        if (current?.status === 'cancelada' && status !== 'cancelada') {
          const slot = demoSlot(current.slotId);
          if (demoTaken(current.slotId, current.date) >= slot.capacity) {
            throw demoError(t('Esa clase ya está llena. Libera un lugar antes de reactivar esta reserva.', 'That class is full. Free up a spot before reactivating this booking.'), 409);
          }
        }
        const updated = demoUpdateReservation(id, {
          status,
          cancelReason: null,
          paidConfirmedAt: status === 'pagada' ? new Date().toISOString() : null,
        });
        return { id, code: updated.code, status, paidConfirmedAt: updated.paidConfirmedAt };
      }
      return request(`/api/admin/reservations/${id}`, { method: 'PATCH', body: { status }, token });
    },

    async checkIn(token, id, present) {
      if (isDemo()) {
        const staff = demoSession(token);
        const row = demoAdminRows(staff).find((item) => item.id === id);
        if (!row) throw demoError(t('No encontramos esa reserva en tus clases.', "We couldn't find that booking in your classes."), 404);
        const updated = demoUpdateReservation(id, { checkedInAt: present ? new Date().toISOString() : null });
        return { id, checkedInAt: updated.checkedInAt };
      }
      return request(`/api/admin/reservations/${id}/check-in`, { method: 'POST', body: { present }, token });
    },

    /** Dirección local de la captura de pago (se pide con la sesión, nunca es pública) */
    async proofUrl(token, id) {
      if (isDemo()) {
        demoRequireAdmin(demoSession(token));
        const proof = readJson(DEMO_PROOFS_KEY, {})[id];
        if (!proof) throw demoError(t('Esta reserva no tiene captura de pago.', 'This booking has no payment screenshot.'), 404);
        return proof;
      }
      const response = await fetch(`${settings().apiUrl || ''}/api/admin/reservations/${id}/proof`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!response.ok) throw demoError(t('No pudimos abrir la captura.', "We couldn't open the screenshot."), response.status);
      return URL.createObjectURL(await response.blob());
    },

    /** Agregar a alguien a una clase desde el panel (llegó sin reservar o paga en persona) */
    async addReservation(token, input) {
      if (isDemo()) {
        await wait(400);
        demoRequireAdmin(demoSession(token));
        const fullName = cleanName(input.fullName);
        if (!fullName) throw demoError(t('Escribe el nombre solo con letras, por ejemplo Ana López.', 'Use letters only for the name, for example Ana Lopez.'), 400);
        const phone = normalizePhone(input.phone);
        if (!phone) throw demoError(t('Revisa el WhatsApp: 10 dígitos si es de EE. UU., o con lada si es de otro país.', 'Check the WhatsApp number: 10 digits for the US, or include the country code for other countries.'), 400);
        const slot = demoSlot(input.slotId);
        if (!slot || slot.archived) throw demoError(t('Esa clase ya no existe en el horario.', 'That class is no longer on the schedule.'), 404);
        const list = demoRead();
        if (demoTaken(slot.id, input.date, list) >= slot.capacity) throw demoError(t('Esa clase ya está llena.', 'That class is full.'), 409);
        if (list.some((r) => r.slotId === slot.id && r.date === input.date && r.status !== 'cancelada' && r.phone === phone)) {
          throw demoError(t('Esa persona ya tiene un lugar en esa clase.', 'That person already has a spot in that class.'), 409);
        }
        const now = new Date().toISOString();
        const reservation = {
          id: `demo-${Date.now()}`,
          code: demoCode(),
          status: input.paid ? 'pagada' : 'pendiente',
          fullName,
          phone,
          email: null,
          tea: input.tea,
          flavorId: input.flavorId,
          slotId: slot.id,
          date: input.date,
          lang: getLang(),
          createdAt: now,
          paidReportedAt: null,
          paidConfirmedAt: input.paid ? now : null,
          checkedInAt: null,
        };
        demoWrite([...list, reservation]);
        return demoAdminRows(demoSession(token)).find((row) => row.id === reservation.id);
      }
      return request('/api/admin/reservations', { method: 'POST', body: { ...input, lang: getLang() }, token });
    },

    /** Horarios, clases y ajustes de reservas */
    async schedule(token) {
      if (isDemo()) {
        await wait(200);
        demoRequireAdmin(demoSession(token));
        demoReleaseExpired();
        return demoScheduleData();
      }
      return request('/api/admin/schedule', { token });
    },

    async createSlot(token, input) {
      if (isDemo()) {
        await wait(300);
        demoRequireAdmin(demoSession(token));
        const catalog = demoCatalog();
        const slot = {
          id: Math.max(0, ...catalog.slots.map((item) => item.id)) + 1,
          discipline: input.discipline,
          weekday: input.weekday,
          time: input.time,
          duration: 50,
          coach: input.coach || null,
          capacity: input.capacity ?? null,
          active: true,
          archived: false,
        };
        demoCheckSlotTime(catalog, slot);
        demoSaveCatalog({ ...catalog, slots: [...catalog.slots, slot] });
        return demoScheduleData();
      }
      return request('/api/admin/slots', { method: 'POST', body: input, token });
    },

    async updateSlot(token, id, changes) {
      if (isDemo()) {
        await wait(300);
        demoRequireAdmin(demoSession(token));
        const catalog = demoCatalog();
        const slot = catalog.slots.find((item) => item.id === id && !item.archived);
        if (!slot) throw demoError(t('Ese horario ya no existe.', 'That time slot no longer exists.'), 404);
        const wanted = { ...slot, ...changes, coach: 'coach' in changes ? changes.coach || null : slot.coach };
        const moved = wanted.discipline !== slot.discipline || wanted.weekday !== slot.weekday || wanted.time !== slot.time;
        const counts = demoSlotCounts(id);
        if (moved && counts.upcoming > 0) {
          throw demoError(
            t(
              `Este horario tiene ${upcomingText(counts.upcoming)}. Para no confundir a nadie, crea el horario nuevo y pausa este; cuando pasen esas clases lo puedes quitar.`,
              `This time slot has ${upcomingText(counts.upcoming)}. To avoid confusion, create the new slot and pause this one; once those classes pass you can remove it.`,
            ),
            409,
          );
        }
        demoCheckSlotTime(catalog, wanted, id);
        let slots;
        if (moved && counts.total > 0) {
          const fresh = { ...wanted, id: Math.max(0, ...catalog.slots.map((item) => item.id)) + 1 };
          slots = [...catalog.slots.map((item) => (item.id === id ? { ...item, archived: true, active: false } : item)), fresh];
        } else {
          slots = catalog.slots.map((item) => (item.id === id ? wanted : item));
        }
        demoSaveCatalog({ ...catalog, slots });
        return demoScheduleData();
      }
      return request(`/api/admin/slots/${id}`, { method: 'PATCH', body: changes, token });
    },

    async deleteSlot(token, id) {
      if (isDemo()) {
        await wait(300);
        demoRequireAdmin(demoSession(token));
        const catalog = demoCatalog();
        const counts = demoSlotCounts(id);
        if (counts.upcoming > 0) {
          throw demoError(
            t(
              `Este horario tiene ${upcomingText(counts.upcoming)}. Páusalo para que nadie más reserve y quítalo cuando pasen.`,
              `This time slot has ${upcomingText(counts.upcoming)}. Pause it so nobody else books, and remove it once they pass.`,
            ),
            409,
          );
        }
        const slots =
          counts.total > 0
            ? catalog.slots.map((item) => (item.id === id ? { ...item, archived: true, active: false } : item))
            : catalog.slots.filter((item) => item.id !== id);
        demoSaveCatalog({ ...catalog, slots });
        return demoScheduleData();
      }
      return request(`/api/admin/slots/${id}`, { method: 'DELETE', token });
    },

    async updateDiscipline(token, slug, changes) {
      if (isDemo()) {
        await wait(300);
        demoRequireAdmin(demoSession(token));
        const catalog = demoCatalog();
        demoSaveCatalog({
          ...catalog,
          profiles: [...catalog.profiles, ...[...new Set(changes.coaches ?? [])]
            .filter((name) => !catalog.profiles.some((p) => p.name === name)).map((name) => ({ name, photo: null, preset: null }))],
          disciplines: catalog.disciplines.map((item) => item.slug === slug
            ? { ...item, ...changes, photoCoach: (changes.coaches ?? item.coaches).includes(item.photoCoach) ? item.photoCoach : null }
            : item),
        });
        return demoScheduleData();
      }
      return request(`/api/admin/disciplines/${encodeURIComponent(slug)}`, { method: 'PATCH', body: changes, token });
    },

    async saveBookingSettings(token, value) {
      if (isDemo()) {
        await wait(300);
        demoRequireAdmin(demoSession(token));
        const current = demoBooking();
        const wanted = { ...current, ...value };
        const days = (n) => Number.isInteger(n) && n >= 1 && n <= 30;
        if (!days(wanted.windowDays) || !days(wanted.resetEveryDays)) throw demoError(t('Elige de 1 a 30 días.', 'Choose from 1 to 30 days.'), 400);
        if (!RELEASE_HOUR_OPTIONS.includes(wanted.releaseHours)) throw demoError(t('Elige una de las opciones.', 'Choose one of the options.'), 400);
        // Al encender el reinicio automático, la cuenta de días empieza hoy
        if (wanted.resetEnabled && !current.resetEnabled) wanted.lastResetAt = new Date(Date.now()).toISOString();
        demoSaveBooking(wanted);
        return demoScheduleData();
      }
      return request('/api/admin/booking-settings', { method: 'PUT', body: value, token });
    },

    /** Cancela ahora todas las reservas sin pagar de clases que no han pasado */
    async releaseUnpaid(token) {
      if (isDemo()) {
        await wait(400);
        demoRequireAdmin(demoSession(token));
        const released = demoRelease(null);
        demoSaveBooking({ ...demoBooking(), lastResetAt: new Date(Date.now()).toISOString() });
        return { released, ...demoScheduleData() };
      }
      return request('/api/admin/release-unpaid', { method: 'POST', token });
    },

    staff: {
      async list(token) {
        if (isDemo()) {
          demoRequireAdmin(demoSession(token));
          return demoStaffList().map(demoStaffPublic);
        }
        return request('/api/admin/staff', { token });
      },

      async create(token, input) {
        if (isDemo()) {
          demoRequireAdmin(demoSession(token));
          const list = demoStaffList();
          const username = String(input.username || '').trim().toLowerCase();
          if (username.length > 120 || !(/^[a-z0-9._-]{3,30}$/.test(username) || /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(username))) {
            throw demoError(t('Escribe un correo (nombre@ejemplo.com) o un usuario de 3 a 30 letras o números, sin espacios ni acentos.', 'Enter an email (name@example.com) or a username with 3 to 30 letters or numbers, no spaces or accents.'), 400);
          }
          if (String(input.password || '').length < 8) throw demoError(t('La contraseña debe tener al menos 8 caracteres.', 'The password must be at least 8 characters.'), 400);
          if (list.some((item) => item.username === username)) throw demoError(t('Ese usuario ya existe. Elige otro.', 'That username already exists. Choose another one.'), 409);
          const person = {
            id: Math.max(0, ...list.map((item) => item.id)) + 1,
            name: input.name.trim(),
            username,
            role: input.role,
            coachName: input.coachName?.trim() || null,
            active: true,
            password: input.password,
          };
          demoSaveCatalog({ ...demoCatalog(), staff: [...list, person] }, true);
          return demoStaffPublic(person);
        }
        return request('/api/admin/staff', { method: 'POST', body: input, token });
      },

      async update(token, id, changes) {
        if (isDemo()) {
          const me = demoSession(token);
          demoRequireAdmin(me);
          if (id === me.id && (changes.active === false || changes.role === 'coach')) {
            throw demoError(t('No puedes quitarte tu propio acceso de administradora.', "You can't remove your own admin access."), 400);
          }
          if (changes.password !== undefined && String(changes.password).length < 8) {
            throw demoError(t('La contraseña debe tener al menos 8 caracteres.', 'The password must be at least 8 characters.'), 400);
          }
          const list = demoStaffList().map((item) => (item.id === id ? { ...item, ...changes } : item));
          demoSaveCatalog({ ...demoCatalog(), staff: list }, true);
          return demoStaffPublic(list.find((item) => item.id === id));
        }
        return request(`/api/admin/staff/${id}`, { method: 'PATCH', body: changes, token });
      },
    },
  },
};

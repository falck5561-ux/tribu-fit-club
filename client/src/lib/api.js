import { demoHistory, demoUpcoming } from '../data/demo-history.js';
import { DEMO_CONFIG, DEMO_SAMPLE_PEOPLE } from '../data/demo.js';
import { addDaysISO, nowHHMM, parseISO, todayISO, upcomingDates } from './dates.js';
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
  const headers = { Accept: 'application/json' };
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
        ? 'El servidor tardó demasiado en responder. Intenta de nuevo en un momento.'
        : 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.',
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Algo falló. Intenta de nuevo en un momento.');
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------- Modo demo: todo vive en este navegador ---------- */

const DEMO_KEY = 'tribu-demo-reservas-v4';
const DEMO_STAFF_KEY = 'tribu-demo-equipo-v1';
const DEMO_PROOFS_KEY = 'tribu-demo-comprobantes-v1';
let demoMemory = null;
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
  if (rawInput.website) throw new Error('No pudimos procesar tu reserva. Intenta de nuevo.');
  const fullName = cleanName(rawInput.fullName);
  if (!fullName) throw new Error('Escribe tu nombre solo con letras, por ejemplo Ana López.');
  const phone = normalizePhone(rawInput.phone);
  if (!phone) throw new Error('Revisa tu WhatsApp: 10 dígitos si es de EE. UU., o con lada (por ejemplo +52) si es de otro país.');
  const email = (rawInput.email || '').trim().toLowerCase() || null;
  if (email && !isEmail(email)) throw new Error('Revisa tu correo.');
  const input = { ...rawInput, fullName, phone, email };
  const slot = DEMO_CONFIG.slots.find((s) => s.id === input.slotId);
  const flavor = DEMO_CONFIG.flavors.find((f) => f.id === input.flavorId);
  const discipline = DEMO_CONFIG.disciplines.find((d) => d.slug === slot?.discipline);
  const today = todayISO();
  if (!slot || !flavor) throw new Error('Esa clase ya no está disponible.');
  if (parseISO(input.date).getDay() !== slot.weekday) throw new Error('La fecha no coincide con el día de esa clase.');
  if (input.date < today || input.date > addDaysISO(today, DEMO_CONFIG.bookingWindowDays)) {
    throw new Error('Solo se puede reservar dentro de los próximos 21 días.');
  }
  if (input.date === today && slot.time <= nowHHMM()) throw new Error('Esa clase ya empezó. Elige otra fecha.');

  const list = demoRead();
  const taken = demoTaken(slot.id, input.date, list);
  if (taken >= slot.capacity) {
    throw demoError('¡Esa clase se llenó! Elige otra fecha u horario, hay más lugares esperándote.', 409);
  }
  const samePhone = (r) => normalizePhone(r.phone) === input.phone;
  const duplicate = list.some((r) => r.slotId === slot.id && r.date === input.date && r.status !== 'cancelada' && samePhone(r));
  if (duplicate) throw demoError('Ya tienes un lugar apartado en esa clase con este teléfono. ¡Te esperamos!', 409);
  const pending = list.filter((r) => samePhone(r) && r.status === 'pendiente' && r.date >= today).length;
  if (pending >= MAX_PENDING_PER_PHONE) {
    throw demoError(
      `Ya tienes ${pending} reservas esperando pago. Manda tu comprobante de Zelle por WhatsApp y con gusto te apartamos más.`,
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
    discipline: discipline.name,
    flavor: flavor.name,
    tea: reservation.tea,
    spotsLeft: slot.capacity - taken - 1,
    priceUsd: DEMO_CONFIG.studio.priceUsd,
    zelle: DEMO_CONFIG.studio.zelle,
    whatsapp: DEMO_CONFIG.studio.whatsapp,
  };
}

function demoFindOwn(code, phone) {
  const normalized = normalizePhone(phone);
  const reservation = demoRead().find((r) => r.code === String(code).toUpperCase() && r.phone === normalized);
  if (!reservation) throw demoError('No encontramos esa reserva.', 404);
  return reservation;
}

function demoPassView(reservation) {
  const slot = DEMO_CONFIG.slots.find((s) => s.id === reservation.slotId);
  const discipline = DEMO_CONFIG.disciplines.find((d) => d.slug === slot.discipline);
  return {
    code: reservation.code,
    status: reservation.status,
    date: reservation.date,
    time: slot.time,
    discipline: discipline.name,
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
  const saved = readJson(DEMO_STAFF_KEY, null);
  return Array.isArray(saved) ? saved : DEMO_STAFF.map((person) => ({ ...person, password: DEMO_PASSWORD }));
}

function demoStaffPublic({ password, ...person }) {
  return person;
}

function demoSession(token) {
  const id = Number(String(token || '').split('.')[1]);
  const person = demoStaffList().find((item) => item.id === id && item.active);
  if (!token?.startsWith('demo.') || !person) throw demoError('Tu sesión terminó. Vuelve a entrar.', 401);
  return demoStaffPublic(person);
}

function demoRequireAdmin(staff) {
  if (staff.role !== 'admin') throw demoError('Solo la administradora puede hacer esto.', 403);
}

function demoTeaches(staff, slot, discipline) {
  if (staff.role === 'admin') return true;
  return slot.coach ? slot.coach === staff.coachName : discipline.coaches.includes(staff.coachName);
}

function demoAdminRows(staff, filters = {}) {
  const proofs = readJson(DEMO_PROOFS_KEY, {});
  return demoRead()
    .filter((r) => (!filters.from || r.date >= filters.from) && (!filters.to || r.date <= filters.to))
    .filter((r) => !filters.status || r.status === filters.status)
    .map((r) => {
      const slot = DEMO_CONFIG.slots.find((s) => s.id === r.slotId);
      const discipline = DEMO_CONFIG.disciplines.find((d) => d.slug === slot.discipline);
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
      createdAt: r.createdAt,
      paidReportedAt: r.paidReportedAt ?? null,
      paidConfirmedAt: r.paidConfirmedAt ?? null,
      checkedInAt: r.checkedInAt ?? null,
      hasProof: Boolean(proofs[r.id]),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt));
}

function demoUpdateReservation(id, changes) {
  const list = demoRead();
  const target = list.find((r) => r.id === id);
  if (!target) throw demoError('No encontramos esa reserva.', 404);
  const updated = { ...target, ...changes };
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
    if (isDemo()) return structuredClone(DEMO_CONFIG);
    return request('/api/config');
  },

  async availability(from, to) {
    if (isDemo()) {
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
    return request('/api/reservations', { method: 'POST', body: input });
  },

  /** Estado actual de un pase (para "Mi pase") */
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
      if (reservation.status === 'cancelada') throw demoError('Esa reserva está cancelada. Escríbenos por WhatsApp.', 409);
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
    async setupStatus() {
      if (isDemo()) return { needsSetup: false };
      return request('/api/admin/setup-status');
    },

    async setup(input) {
      if (isDemo()) throw demoError('En la vista previa ya hay cuentas de ejemplo: usuario admin, contraseña demo1234.', 400);
      return request('/api/admin/setup', { method: 'POST', body: input });
    },

    async login(username, password) {
      if (isDemo()) {
        await wait(400);
        const person = demoStaffList().find(
          (item) => item.active && item.username === String(username).trim().toLowerCase(),
        );
        if (!person || person.password !== password) {
          throw demoError('Usuario o contraseña incorrectos. En la vista previa usa admin / demo1234.', 401);
        }
        return { token: `demo.${person.id}.${Date.now()}`, staff: demoStaffPublic(person) };
      }
      return request('/api/admin/login', { method: 'POST', body: { username, password } });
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
        return demoAdminRows(demoSession(token), filters);
      }
      const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
      return request(`/api/admin/reservations?${params}`, { token });
    },

    async setStatus(token, id, status) {
      if (isDemo()) {
        const staff = demoSession(token);
        demoRequireAdmin(staff);
        const updated = demoUpdateReservation(id, {
          status,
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
        if (!row) throw demoError('No encontramos esa reserva en tus clases.', 404);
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
        if (!proof) throw demoError('Esta reserva no tiene captura de pago.', 404);
        return proof;
      }
      const response = await fetch(`${settings().apiUrl || ''}/api/admin/reservations/${id}/proof`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!response.ok) throw demoError('No pudimos abrir la captura.', response.status);
      return URL.createObjectURL(await response.blob());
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
            throw demoError('Escribe un correo (nombre@ejemplo.com) o un usuario de 3 a 30 letras o números, sin espacios ni acentos.', 400);
          }
          if (String(input.password || '').length < 8) throw demoError('La contraseña debe tener al menos 8 caracteres.', 400);
          if (list.some((item) => item.username === username)) throw demoError('Ese usuario ya existe. Elige otro.', 409);
          const person = {
            id: Math.max(0, ...list.map((item) => item.id)) + 1,
            name: input.name.trim(),
            username,
            role: input.role,
            coachName: input.coachName?.trim() || null,
            active: true,
            password: input.password,
          };
          writeJson(DEMO_STAFF_KEY, [...list, person]);
          return demoStaffPublic(person);
        }
        return request('/api/admin/staff', { method: 'POST', body: input, token });
      },

      async update(token, id, changes) {
        if (isDemo()) {
          const me = demoSession(token);
          demoRequireAdmin(me);
          if (id === me.id && (changes.active === false || changes.role === 'coach')) {
            throw demoError('No puedes quitarte tu propio acceso de administradora.', 400);
          }
          if (changes.password !== undefined && String(changes.password).length < 8) {
            throw demoError('La contraseña debe tener al menos 8 caracteres.', 400);
          }
          const list = demoStaffList().map((item) => (item.id === id ? { ...item, ...changes } : item));
          writeJson(DEMO_STAFF_KEY, list);
          return demoStaffPublic(list.find((item) => item.id === id));
        }
        return request(`/api/admin/staff/${id}`, { method: 'PATCH', body: changes, token });
      },
    },
  },
};

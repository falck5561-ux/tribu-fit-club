import { Router } from 'express';
import { z } from 'zod';
import {
  authenticate,
  burnTime,
  createSession,
  endSession,
  hashPassword,
  isSetupKey,
  requireAdmin,
  sessionFingerprint,
  verifyPassword,
} from '../auth.js';
import { RELEASE_HOUR_OPTIONS, bookingSettings, releaseExpiredSoon, resetNow, saveBookingSettings } from '../booking.js';
import { query, withTransaction } from '../db.js';
import { bi } from '../i18n.js';
import { HttpError, addDays, makeReservationCode, todayIn, weekdayOf } from '../utils.js';
import { isoDate, reservationInput } from '../validation.js';

import pageRouter from './page.js';

const router = Router();

// Se entra con un correo (admin@tribufitclub.com) o con un usuario corto (karina)
const HANDLE = /^[a-z0-9._-]{3,30}$/;
const EMAIL = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const username = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .refine(
    (value) => HANDLE.test(value) || EMAIL.test(value),
    'Escribe un correo (nombre@ejemplo.com) o un usuario de 3 a 30 letras o números, sin espacios ni acentos.',
  );
const password = z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(100);
const personName = z.string().trim().min(2, 'Escribe el nombre.').max(60);
const coachName = z
  .string()
  .trim()
  .max(40)
  .optional()
  .transform((value) => value || null);

const publicStaff = (row) => ({
  id: row.id,
  name: row.name,
  username: row.username,
  role: row.role,
  coachName: row.coach_name ?? row.coachName ?? null,
});

// ---------- Entrada al panel (sin sesión) ----------

// ¿Ya existe alguna cuenta? Si no, el panel muestra "Crear cuenta de administradora"
router.get('/setup-status', async (req, res, next) => {
  try {
    const {
      rows: [{ count }],
    } = await query("SELECT count(*)::int AS count FROM staff WHERE role = 'admin' AND active");
    res.set('Cache-Control', 'no-store');
    res.json({ needsSetup: count === 0 });
  } catch (error) {
    next(error);
  }
});

// Crea una cuenta de administradora con la clave de instalación (ADMIN_TOKEN).
// Sirve la primera vez y también para recuperar el acceso si se olvida la contraseña.
router.post('/setup', async (req, res, next) => {
  try {
    const input = z
      .object({ setupKey: z.string().max(512), name: personName, username, password })
      .parse(req.body ?? {});
    if (!isSetupKey(input.setupKey)) throw new HttpError(401, 'La clave de instalación no es correcta.');
    const hash = await hashPassword(input.password);
    const {
      rows: [staff],
    } = await query(
      `INSERT INTO staff (name, username, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (username) DO UPDATE
         SET password_hash = EXCLUDED.password_hash, role = 'admin', active = true, name = EXCLUDED.name
       RETURNING id, name, username, role, coach_name`,
      [input.name, input.username, hash],
    );
    const session = await createSession(staff.id);
    res.status(201).json({ ...session, staff: publicStaff(staff) });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const input = z.object({ username: z.string().max(120), password: z.string().max(100) }).parse(req.body ?? {});
    const name = input.username.trim().toLowerCase();
    const {
      rows: [staff],
    } = await query(
      'SELECT id, name, username, role, coach_name, password_hash FROM staff WHERE username = $1 AND active',
      [name],
    );
    const valid = staff ? await verifyPassword(input.password, staff.password_hash) : (await burnTime(input.password), false);
    if (!valid) throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    const session = await createSession(staff.id);
    res.json({ ...session, staff: publicStaff(staff) });
  } catch (error) {
    next(error);
  }
});

// ---------- Todo lo demás pide sesión ----------

router.use(authenticate);
router.use('/page', requireAdmin, pageRouter);

router.post('/logout', async (req, res, next) => {
  try {
    await endSession(req.sessionToken);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.get('/me', (req, res) => {
  res.json(publicStaff(req.staff));
});

// Una coach solo ve las clases que da: las de su horario o, si el horario no dice coach, las de su disciplina
const COACH_FILTER = `($1::text IS NULL OR s.coach = $1 OR (s.coach IS NULL AND $1 = ANY (d.coaches)))`;
const coachFilterFor = (staff) => (staff.role === 'admin' ? null : staff.coachName || '__sin_clases__');

const listFilters = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  status: z.enum(['pendiente', 'reportada', 'pagada', 'cancelada']).optional(),
});

router.get('/reservations', async (req, res, next) => {
  try {
    const { from, to, status } = listFilters.parse(req.query);
    const isAdmin = req.staff.role === 'admin';
    await releaseExpiredSoon();
    const { rows } = await query(
      `SELECT r.id, r.code, r.status, r.full_name AS "fullName", r.tea,
              ${isAdmin ? 'r.phone, r.email,' : 'NULL AS phone, NULL AS email,'}
              to_char(r.class_date, 'YYYY-MM-DD') AS date,
              to_char(s.start_time, 'HH24:MI') AS time,
              s.id AS "slotId", s.weekday, COALESCE(s.capacity, d.capacity) AS capacity,
              COALESCE(s.coach, array_to_string(d.coaches, ', ')) AS coach,
              d.name AS discipline, d.slug AS "disciplineSlug",
              f.name AS flavor, f.name_en AS "flavorEn", r.lang,
              r.created_at AS "createdAt",
              r.paid_reported_at AS "paidReportedAt",
              r.paid_confirmed_at AS "paidConfirmedAt",
              r.checked_in_at AS "checkedInAt",
              r.cancel_reason AS "cancelReason",
              r.updated_at AS "updatedAt",
              (p.reservation_id IS NOT NULL) AS "hasProof"
         FROM reservations r
         JOIN class_slots s ON s.id = r.slot_id
         JOIN disciplines d ON d.slug = s.discipline_slug
         JOIN flavors f ON f.id = r.flavor_id
         LEFT JOIN payment_proofs p ON p.reservation_id = r.id
        WHERE ${COACH_FILTER}
          AND ($2::date IS NULL OR r.class_date >= $2::date)
          AND ($3::date IS NULL OR r.class_date <= $3::date)
          AND ($4::reservation_status IS NULL OR r.status = $4::reservation_status)
        ORDER BY r.class_date, s.start_time, r.created_at
        LIMIT 5000`,
      [coachFilterFor(req.staff), from ?? null, to ?? null, status ?? null],
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// Cambiar el estado del pago (confirmar, regresar a pendiente o cancelar): solo la administradora
router.patch('/reservations/:id', requireAdmin, async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const { status } = z
      .object({ status: z.enum(['pendiente', 'reportada', 'pagada', 'cancelada']) })
      .strict()
      .parse(req.body ?? {});

    const updated = await withTransaction(async (db) => {
      const {
        rows: [current],
      } = await db.query(
        `SELECT r.id, r.status, r.slot_id, r.class_date, COALESCE(s.capacity, d.capacity) AS capacity
           FROM reservations r
           JOIN class_slots s ON s.id = r.slot_id
           JOIN disciplines d ON d.slug = s.discipline_slug
          WHERE r.id = $1
          FOR UPDATE OF r, s`,
        [id],
      );
      if (!current) throw new HttpError(404, 'No encontramos esa reserva.');

      // Reactivar una cancelada no puede pasarse del cupo de la clase
      if (current.status === 'cancelada' && status !== 'cancelada') {
        const {
          rows: [{ taken }],
        } = await db.query(
          `SELECT count(*)::int AS taken FROM reservations
            WHERE slot_id = $1 AND class_date = $2 AND status <> 'cancelada'`,
          [current.slot_id, current.class_date],
        );
        if (taken >= current.capacity) {
          throw new HttpError(409, 'Esa clase ya está llena. Libera un lugar antes de reactivar esta reserva.');
        }
      }

      const { rows } = await db.query(
        `UPDATE reservations
            SET status = $2::reservation_status,
                cancel_reason = NULL,
                paid_confirmed_at = CASE WHEN $2::reservation_status = 'pagada' THEN COALESCE(paid_confirmed_at, now()) ELSE NULL END,
                confirmed_by = CASE WHEN $2::reservation_status = 'pagada' THEN $3::int ELSE NULL END
          WHERE id = $1
          RETURNING id, code, status, paid_confirmed_at AS "paidConfirmedAt"`,
        [id, status, req.staff.id],
      );
      return rows[0];
    });
    res.json(updated);
  } catch (error) {
    if (error.code === '23505') {
      next(new HttpError(409, 'Esa persona ya tiene otra reserva activa en la misma clase.'));
      return;
    }
    next(error);
  }
});

// Pasar lista: la administradora o la coach de esa clase
router.post('/reservations/:id/check-in', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const { present } = z.object({ present: z.boolean() }).strict().parse(req.body ?? {});
    const { rows } = await query(
      `UPDATE reservations r
          SET checked_in_at = CASE WHEN $2::boolean THEN now() ELSE NULL END,
              checked_in_by = CASE WHEN $2::boolean THEN $3::int ELSE NULL END
         FROM class_slots s
         JOIN disciplines d ON d.slug = s.discipline_slug
        WHERE r.id = $4 AND s.id = r.slot_id AND r.status <> 'cancelada'
          AND ${COACH_FILTER}
        RETURNING r.id, r.checked_in_at AS "checkedInAt"`,
      [coachFilterFor(req.staff), present, req.staff.id, id],
    );
    if (!rows.length) throw new HttpError(404, 'No encontramos esa reserva en tus clases.');
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

// Captura del pago: solo la administradora
router.get('/reservations/:id/proof', requireAdmin, async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const {
      rows: [proof],
    } = await query('SELECT mime, data FROM payment_proofs WHERE reservation_id = $1', [id]);
    if (!proof) throw new HttpError(404, 'Esta reserva no tiene captura de pago.');
    res.set({
      'Content-Type': proof.mime,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(proof.data);
  } catch (error) {
    next(error);
  }
});

// ---------- Equipo: solo la administradora ----------

router.get('/staff', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, username, role, coach_name AS "coachName", active, last_login_at AS "lastLoginAt"
         FROM staff ORDER BY role, name`,
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post('/staff', requireAdmin, async (req, res, next) => {
  try {
    const input = z
      .object({ name: personName, username, password, role: z.enum(['admin', 'coach']), coachName })
      .strict()
      .parse(req.body ?? {});
    const {
      rows: [staff],
    } = await query(
      `INSERT INTO staff (name, username, password_hash, role, coach_name)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, username, role, coach_name AS "coachName", active`,
      [input.name, input.username, await hashPassword(input.password), input.role, input.coachName],
    );
    res.status(201).json(staff);
  } catch (error) {
    if (error.code === '23505') {
      next(new HttpError(409, 'Ese usuario ya existe. Elige otro.'));
      return;
    }
    next(error);
  }
});

router.patch('/staff/:id', requireAdmin, async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const input = z
      .object({
        name: personName.optional(),
        role: z.enum(['admin', 'coach']).optional(),
        coachName,
        active: z.boolean().optional(),
        password: password.optional(),
      })
      .strict()
      .parse(req.body ?? {});

    if (id === req.staff.id && (input.active === false || input.role === 'coach')) {
      throw new HttpError(400, 'No puedes quitarte tu propio acceso de administradora.');
    }

    const updated = await withTransaction(async (db) => {
      const {
        rows: [staff],
      } = await db.query(
        `UPDATE staff
            SET name = COALESCE($2, name),
                role = COALESCE($3::staff_role, role),
                coach_name = CASE WHEN $4::boolean THEN $5 ELSE coach_name END,
                active = COALESCE($6, active),
                password_hash = COALESCE($7, password_hash)
          WHERE id = $1
          RETURNING id, name, username, role, coach_name AS "coachName", active`,
        [
          id,
          input.name ?? null,
          input.role ?? null,
          'coachName' in input,
          input.coachName ?? null,
          input.active ?? null,
          input.password ? await hashPassword(input.password) : null,
        ],
      );
      if (!staff) throw new HttpError(404, 'No encontramos a esa persona.');
      // Si se desactiva o se cambia la contraseña, se cierran sus sesiones abiertas
      // (si es tu propia contraseña, sigues dentro en este teléfono y se cierran las demás)
      if (input.active === false || input.password) {
        const keep = id === req.staff.id ? sessionFingerprint(req.sessionToken) : null;
        await db.query('DELETE FROM staff_sessions WHERE staff_id = $1 AND ($2::bytea IS NULL OR token_hash <> $2)', [id, keep]);
      }
      const {
        rows: [{ admins }],
      } = await db.query("SELECT count(*)::int AS admins FROM staff WHERE role = 'admin' AND active");
      if (admins === 0) throw new HttpError(400, 'Debe quedar al menos una administradora activa.');
      return staff;
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// ---------- Agregar una reserva desde el panel (quien llega sin reservar o paga en persona) ----------

const manualInput = reservationInput
  .omit({ acceptedPolicies: true, website: true, email: true })
  .extend({ paid: z.boolean().default(false) })
  .strict();

router.post('/reservations', requireAdmin, async (req, res, next) => {
  try {
    const input = manualInput.parse(req.body ?? {});
    const created = await withTransaction(async (db) => {
      const {
        rows: [slot],
      } = await db.query(
        `SELECT s.id, s.weekday, s.active, s.archived_at, COALESCE(s.capacity, d.capacity) AS capacity,
                to_char(s.start_time, 'HH24:MI') AS time
           FROM class_slots s
           JOIN disciplines d ON d.slug = s.discipline_slug
          WHERE s.id = $1
          FOR UPDATE OF s`,
        [input.slotId],
      );
      if (!slot || slot.archived_at) throw new HttpError(404, 'Esa clase ya no existe en el horario.');
      if (weekdayOf(input.date) !== slot.weekday) throw new HttpError(400, 'La fecha no coincide con el día de esa clase.');
      const today = todayIn();
      if (input.date < today || input.date > addDays(today, 62)) {
        throw new HttpError(400, 'Elige una clase de hoy en adelante (máximo dos meses).');
      }
      const {
        rows: [{ taken }],
      } = await db.query(
        `SELECT count(*)::int AS taken FROM reservations
          WHERE slot_id = $1 AND class_date = $2 AND status <> 'cancelada'`,
        [slot.id, input.date],
      );
      if (taken >= slot.capacity) throw new HttpError(409, 'Esa clase ya está llena.');
      const {
        rows: [flavor],
      } = await db.query('SELECT id FROM flavors WHERE id = $1', [input.flavorId]);
      if (!flavor) throw new HttpError(400, 'Elige un sabor de batido.');

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const { rows } = await db.query(
          `INSERT INTO reservations
             (code, slot_id, class_date, full_name, phone, tea, flavor_id, status, accepted_policies_at,
              paid_confirmed_at, confirmed_by, lang)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(),
                   CASE WHEN $9::boolean THEN now() END, CASE WHEN $9::boolean THEN $10::int END, $11)
           ON CONFLICT (code) DO NOTHING
           RETURNING id`,
          [
            makeReservationCode(),
            slot.id,
            input.date,
            input.fullName,
            input.phone,
            input.tea,
            flavor.id,
            input.paid ? 'pagada' : 'pendiente',
            input.paid,
            req.staff.id,
            input.lang ?? 'es',
          ],
        );
        if (rows.length) return rows[0];
      }
      throw new HttpError(500, 'No pudimos crear la reserva. Intenta de nuevo.');
    });

    const {
      rows: [row],
    } = await query(
      `SELECT r.id, r.code, r.status, r.full_name AS "fullName", r.tea, r.phone, r.email,
              to_char(r.class_date, 'YYYY-MM-DD') AS date, to_char(s.start_time, 'HH24:MI') AS time,
              s.id AS "slotId", s.weekday, COALESCE(s.capacity, d.capacity) AS capacity,
              COALESCE(s.coach, array_to_string(d.coaches, ', ')) AS coach,
              d.name AS discipline, d.slug AS "disciplineSlug", f.name AS flavor, f.name_en AS "flavorEn", r.lang,
              r.created_at AS "createdAt", r.paid_reported_at AS "paidReportedAt",
              r.paid_confirmed_at AS "paidConfirmedAt", r.checked_in_at AS "checkedInAt",
              r.cancel_reason AS "cancelReason", r.updated_at AS "updatedAt", false AS "hasProof"
         FROM reservations r
         JOIN class_slots s ON s.id = r.slot_id
         JOIN disciplines d ON d.slug = s.discipline_slug
         JOIN flavors f ON f.id = r.flavor_id
        WHERE r.id = $1`,
      [created.id],
    );
    res.status(201).json(row);
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'reservations_no_duplicates') {
      next(new HttpError(409, 'Esa persona ya tiene un lugar en esa clase.'));
      return;
    }
    next(error);
  }
});

// ---------- Horarios, clases y ajustes de reservas (solo la administradora) ----------

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const upcomingText = (count) =>
  bi(
    `${count} ${count === 1 ? 'reserva próxima' : 'reservas próximas'}`,
    `${count} upcoming ${count === 1 ? 'booking' : 'bookings'}`,
  );
const hhmm = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribe la hora como 18:30.');
// Sin transformar aquí: si no viene, no debe borrar la coach que ya tenía el horario
const slotCoach = z.string().trim().max(60, 'El nombre de la coach es muy largo.').nullable().optional();
const slotCapacity = z.number().int().min(1, 'El cupo debe ser de al menos 1.').max(200).nullable().optional();

async function scheduleData(db = { query }) {
  const today = todayIn();
  const [slots, disciplines, booking, pending] = await Promise.all([
    db.query(
      `SELECT s.id, s.discipline_slug AS discipline, s.weekday, to_char(s.start_time, 'HH24:MI') AS time,
              s.duration_min AS duration, s.coach, s.capacity, s.active,
              count(r.id) FILTER (WHERE r.class_date >= $1::date AND r.status <> 'cancelada')::int AS upcoming,
              count(r.id)::int AS total
         FROM class_slots s
         LEFT JOIN reservations r ON r.slot_id = s.id
        WHERE s.archived_at IS NULL
        GROUP BY s.id
        ORDER BY s.weekday, s.start_time`,
      [today],
    ),
    db.query('SELECT slug, name, coaches, capacity FROM disciplines ORDER BY sort, name'),
    bookingSettings(db),
    db.query(
      `SELECT count(*)::int AS pending FROM reservations
        WHERE status = 'pendiente' AND checked_in_at IS NULL AND class_date >= $1::date`,
      [today],
    ),
  ]);
  return {
    slots: slots.rows,
    disciplines: disciplines.rows,
    booking,
    pendingUpcoming: pending.rows[0].pending,
    releaseHourOptions: RELEASE_HOUR_OPTIONS,
  };
}

function slotConflict(error, weekday, time) {
  if (error.code === '23505' && error.constraint === 'class_slots_active_time') {
    return new HttpError(
      409,
      bi(
        `Ya hay otra clase el ${DAY_NAMES[weekday]} a las ${time}. Cambia la hora o pausa esa clase.`,
        `There's already a class on ${DAY_NAMES_EN[weekday]} at ${time}. Change the time or pause that class.`,
      ),
    );
  }
  return error;
}

router.get('/schedule', requireAdmin, async (req, res, next) => {
  try {
    // Si el reinicio automático está encendido y nunca ha corrido, la cuenta de días empieza hoy
    const settings = await bookingSettings();
    if (settings.resetEnabled && !settings.lastResetAt) {
      await saveBookingSettings({ ...settings, lastResetAt: new Date().toISOString() });
    }
    res.json(await scheduleData());
  } catch (error) {
    next(error);
  }
});

const newSlot = z
  .object({
    discipline: z.string().max(40),
    weekday: z.number().int().min(0).max(6),
    time: hhmm,
    coach: slotCoach,
    capacity: slotCapacity,
  })
  .strict();

router.post('/slots', requireAdmin, async (req, res, next) => {
  const input = newSlot.safeParse(req.body ?? {});
  try {
    if (!input.success) throw input.error;
    const { discipline, weekday, time, coach, capacity } = input.data;
    const {
      rows: [exists],
    } = await query('SELECT slug FROM disciplines WHERE slug = $1', [discipline]);
    if (!exists) throw new HttpError(400, 'Elige una clase.');
    await query(
      `INSERT INTO class_slots (discipline_slug, weekday, start_time, coach, capacity) VALUES ($1, $2, $3, $4, $5)`,
      [discipline, weekday, time, coach || null, capacity ?? null],
    );
    res.status(201).json(await scheduleData());
  } catch (error) {
    next(input.success ? slotConflict(error, input.data.weekday, input.data.time) : error);
  }
});

const slotChanges = z
  .object({
    discipline: z.string().max(40).optional(),
    weekday: z.number().int().min(0).max(6).optional(),
    time: hhmm.optional(),
    coach: slotCoach,
    capacity: slotCapacity,
    active: z.boolean().optional(),
  })
  .strict();

router.patch('/slots/:id', requireAdmin, async (req, res, next) => {
  let target = null;
  try {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const changes = slotChanges.parse(req.body ?? {});
    await withTransaction(async (db) => {
      const {
        rows: [slot],
      } = await db.query(
        `SELECT s.id, s.discipline_slug AS discipline, s.weekday, to_char(s.start_time, 'HH24:MI') AS time,
                s.duration_min AS duration, s.coach, s.capacity, s.active,
                (SELECT count(*)::int FROM reservations r
                  WHERE r.slot_id = s.id AND r.class_date >= $2::date AND r.status <> 'cancelada') AS upcoming,
                (SELECT count(*)::int FROM reservations r WHERE r.slot_id = s.id) AS total
           FROM class_slots s
          WHERE s.id = $1 AND s.archived_at IS NULL
          FOR UPDATE`,
        [id, todayIn()],
      );
      if (!slot) throw new HttpError(404, 'Ese horario ya no existe.');
      const wanted = {
        discipline: changes.discipline ?? slot.discipline,
        weekday: changes.weekday ?? slot.weekday,
        time: changes.time ?? slot.time,
        coach: 'coach' in changes ? changes.coach || null : slot.coach,
        capacity: 'capacity' in changes ? (changes.capacity ?? null) : slot.capacity,
        active: changes.active ?? slot.active,
      };
      target = wanted;
      if (wanted.discipline !== slot.discipline) {
        const {
          rows: [exists],
        } = await db.query('SELECT slug FROM disciplines WHERE slug = $1', [wanted.discipline]);
        if (!exists) throw new HttpError(400, 'Elige una clase.');
      }

      const moved = wanted.discipline !== slot.discipline || wanted.weekday !== slot.weekday || wanted.time !== slot.time;
      if (moved && slot.upcoming > 0) {
        const count = upcomingText(slot.upcoming);
        throw new HttpError(
          409,
          bi(
            `Este horario tiene ${count.es}. Para no confundir a nadie, crea el horario nuevo y pausa este; cuando pasen esas clases lo puedes quitar.`,
            `This time slot has ${count.en}. To avoid confusion, create the new slot and pause this one; once those classes pass you can remove it.`,
          ),
        );
      }

      if (moved && slot.total > 0) {
        // Ya tiene historial: se guarda como estaba y se crea el horario nuevo
        await db.query('UPDATE class_slots SET archived_at = now(), active = false WHERE id = $1', [slot.id]);
        await db.query(
          `INSERT INTO class_slots (discipline_slug, weekday, start_time, duration_min, coach, capacity, active)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [wanted.discipline, wanted.weekday, wanted.time, slot.duration, wanted.coach, wanted.capacity, wanted.active],
        );
      } else {
        await db.query(
          `UPDATE class_slots
              SET discipline_slug = $2, weekday = $3, start_time = $4, coach = $5, capacity = $6, active = $7
            WHERE id = $1`,
          [slot.id, wanted.discipline, wanted.weekday, wanted.time, wanted.coach, wanted.capacity, wanted.active],
        );
      }
    });
    res.json(await scheduleData());
  } catch (error) {
    next(target ? slotConflict(error, target.weekday, target.time) : error);
  }
});

router.delete('/slots/:id', requireAdmin, async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    await withTransaction(async (db) => {
      const {
        rows: [slot],
      } = await db.query(
        `SELECT s.id,
                (SELECT count(*)::int FROM reservations r
                  WHERE r.slot_id = s.id AND r.class_date >= $2::date AND r.status <> 'cancelada') AS upcoming,
                (SELECT count(*)::int FROM reservations r WHERE r.slot_id = s.id) AS total
           FROM class_slots s
          WHERE s.id = $1 AND s.archived_at IS NULL
          FOR UPDATE`,
        [id, todayIn()],
      );
      if (!slot) throw new HttpError(404, 'Ese horario ya no existe.');
      if (slot.upcoming > 0) {
        const count = upcomingText(slot.upcoming);
        throw new HttpError(
          409,
          bi(
            `Este horario tiene ${count.es}. Páusalo para que nadie más reserve y quítalo cuando pasen.`,
            `This time slot has ${count.en}. Pause it so nobody else books, and remove it once they pass.`,
          ),
        );
      }
      if (slot.total > 0) {
        await db.query('UPDATE class_slots SET archived_at = now(), active = false WHERE id = $1', [slot.id]);
      } else {
        await db.query('DELETE FROM class_slots WHERE id = $1', [slot.id]);
      }
    });
    res.json(await scheduleData());
  } catch (error) {
    next(error);
  }
});

const disciplineChanges = z
  .object({
    coaches: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
    capacity: z.number().int().min(1, 'El cupo debe ser de al menos 1.').max(200).optional(),
  })
  .strict();

router.patch('/disciplines/:slug', requireAdmin, async (req, res, next) => {
  try {
    const slug = z.string().max(40).parse(req.params.slug);
    const changes = disciplineChanges.parse(req.body ?? {});
    await withTransaction(async (db) => {
      await db.query('LOCK TABLE disciplines, coach_profiles IN SHARE ROW EXCLUSIVE MODE');
      const { rowCount } = await db.query(
        `UPDATE disciplines SET coaches=COALESCE($2::text[], coaches), capacity=COALESCE($3::smallint, capacity),
         photo_coach=CASE WHEN $2::text[] IS NULL OR photo_coach=ANY($2) THEN photo_coach END WHERE slug=$1`,
        [slug, changes.coaches ?? null, changes.capacity ?? null],
      );
      if (!rowCount) throw new HttpError(404, 'No encontramos esa clase.');
      if (changes.coaches?.length) {
        await db.query('INSERT INTO coach_profiles(name) SELECT DISTINCT unnest($1::text[]) ON CONFLICT DO NOTHING', [changes.coaches]);
      }
    });
    res.json(await scheduleData());
  } catch (error) {
    next(error);
  }
});

const days1to30 = z.number().int().min(1, 'Elige de 1 a 30 días.').max(30, 'Elige de 1 a 30 días.');

// Se puede mandar solo lo que cambió: lo demás se queda como estaba
router.put('/booking-settings', requireAdmin, async (req, res, next) => {
  try {
    const changes = z
      .object({
        windowDays: days1to30.optional(),
        releaseHours: z
          .number()
          .int()
          .refine((hours) => RELEASE_HOUR_OPTIONS.includes(hours), 'Elige una de las opciones.')
          .optional(),
        resetEnabled: z.boolean().optional(),
        resetEveryDays: days1to30.optional(),
      })
      .strict()
      .parse(req.body ?? {});
    const current = await bookingSettings();
    const wanted = { ...current, ...changes };
    // Al encender el reinicio automático, la cuenta de días empieza hoy
    if (wanted.resetEnabled && !current.resetEnabled) wanted.lastResetAt = new Date().toISOString();
    await saveBookingSettings(wanted);
    res.json(await scheduleData());
  } catch (error) {
    next(error);
  }
});

// «Reiniciar cupos ahora»: cancela todas las reservas sin pagar de clases que aún no pasan
router.post('/release-unpaid', requireAdmin, async (req, res, next) => {
  try {
    const released = await resetNow();
    res.json({ released, ...(await scheduleData()) });
  } catch (error) {
    next(error);
  }
});

export default router;

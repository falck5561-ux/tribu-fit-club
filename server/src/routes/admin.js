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
import { query, withTransaction } from '../db.js';
import { HttpError } from '../utils.js';
import { isoDate } from '../validation.js';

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
    const { rows } = await query(
      `SELECT r.id, r.code, r.status, r.full_name AS "fullName", r.tea,
              ${isAdmin ? 'r.phone, r.email,' : 'NULL AS phone, NULL AS email,'}
              to_char(r.class_date, 'YYYY-MM-DD') AS date,
              to_char(s.start_time, 'HH24:MI') AS time,
              s.id AS "slotId", s.weekday, COALESCE(s.capacity, d.capacity) AS capacity,
              COALESCE(s.coach, array_to_string(d.coaches, ', ')) AS coach,
              d.name AS discipline, d.slug AS "disciplineSlug",
              f.name AS flavor,
              r.created_at AS "createdAt",
              r.paid_reported_at AS "paidReportedAt",
              r.paid_confirmed_at AS "paidConfirmedAt",
              r.checked_in_at AS "checkedInAt",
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
            SET status = $2,
                paid_confirmed_at = CASE WHEN $2 = 'pagada' THEN COALESCE(paid_confirmed_at, now()) ELSE NULL END,
                confirmed_by = CASE WHEN $2 = 'pagada' THEN $3 ELSE NULL END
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
          SET checked_in_at = CASE WHEN $2 THEN now() ELSE NULL END,
              checked_in_by = CASE WHEN $2 THEN $3 ELSE NULL END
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

export default router;

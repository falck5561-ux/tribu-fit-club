import { publicCatalog } from '../../../shared/page.mjs';
import { Router } from 'express';
import { z } from 'zod';
import { bookingSettings, releaseExpiredSoon } from '../booking.js';
import { query, withTransaction } from '../db.js';
import { cardSelect } from '../page.js';
import { bi } from '../i18n.js';
import {
  HttpError,
  MAX_PENDING_PER_PHONE,
  STUDIO_TZ,
  addDays,
  makeReservationCode,
  nowTimeIn,
  todayIn,
  weekdayOf,
} from '../utils.js';
import { isoDate, normalizePhone, reservationInput } from '../validation.js';

const router = Router();

async function loadSettings(db = { query }) {
  const { rows } = await db.query('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

// Todo lo que la página necesita para dibujarse
router.get('/config', async (req, res, next) => {
  try {
    const [settings, booking, disciplines, slots, flavors, profiles] = await Promise.all([
      loadSettings(),
      bookingSettings(),
      query(cardSelect),
      query(`
        SELECT s.id,
               s.discipline_slug AS discipline,
               s.weekday,
               to_char(s.start_time, 'HH24:MI') AS time,
               s.duration_min AS duration,
               s.coach,
               COALESCE(s.capacity, d.capacity) AS capacity
          FROM class_slots s
          JOIN disciplines d ON d.slug = s.discipline_slug
         WHERE s.active AND s.archived_at IS NULL
         ORDER BY s.weekday, s.start_time`),
      query('SELECT id, name, name_en AS "nameEn", color FROM flavors WHERE active ORDER BY sort, id'),
      query('SELECT name, photo FROM coach_profiles WHERE photo IS NOT NULL'),
    ]);

    res.set('Cache-Control', 'no-cache');
    res.json({
      studio: settings.studio,
      policies: settings.policies ?? [],
      policiesEn: settings.policies_en ?? [],
      timeZone: STUDIO_TZ,
      bookingWindowDays: booking.windowDays,
      releaseHours: booking.releaseHours,
      ...publicCatalog(disciplines.rows, slots.rows, profiles.rows),
      slots: slots.rows,
      flavors: flavors.rows,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/page-images/:id', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const { rows: [image] } = await query('SELECT mime, bytes FROM page_images WHERE id=$1', [id]);
    if (!image) return res.sendStatus(404);
    res.set({ 'Cache-Control': 'public, max-age=86400, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin' })
      .type(image.mime).send(image.bytes);
  } catch (error) {
    next(error);
  }
});

// Lugares ocupados por clase y fecha
router.get('/availability', async (req, res, next) => {
  try {
    const { from, to } = z
      .object({ from: isoDate, to: isoDate })
      .refine(({ from: start, to: end }) => start <= end && end <= addDays(start, 62), 'Pide como máximo dos meses.')
      .parse(req.query);
    if (to < from || to > addDays(from, 62)) {
      throw new HttpError(400, 'El rango de fechas no es válido.');
    }
    await releaseExpiredSoon();
    const { rows } = await query(
      `SELECT slot_id AS "slotId",
              to_char(class_date, 'YYYY-MM-DD') AS date,
              count(*)::int AS taken
         FROM reservations
        WHERE status <> 'cancelada'
          AND class_date BETWEEN $1 AND $2
        GROUP BY slot_id, class_date`,
      [from, to],
    );
    res.set('Cache-Control', 'no-store');
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post('/reservations', async (req, res, next) => {
  try {
    const input = reservationInput.parse(req.body ?? {});
    if (input.website) throw new HttpError(400, 'No pudimos procesar tu reserva. Intenta de nuevo.');
    await releaseExpiredSoon();

    const reservation = await withTransaction(async (db) => {
      const { windowDays } = await bookingSettings(db);
      // Bloquea el horario para que dos personas no tomen el último lugar al mismo tiempo
      const {
        rows: [slot],
      } = await db.query(
        `SELECT s.id, s.weekday, COALESCE(s.capacity, d.capacity) AS capacity, s.active,
                (s.archived_at IS NOT NULL) AS archived,
                to_char(s.start_time, 'HH24:MI') AS time,
                s.duration_min AS duration,
                s.discipline_slug AS slug,
                d.name AS discipline
           FROM class_slots s
           JOIN disciplines d ON d.slug = s.discipline_slug
          WHERE s.id = $1
          FOR UPDATE OF s`,
        [input.slotId],
      );
      if (!slot || !slot.active || slot.archived) throw new HttpError(404, 'Esa clase ya no está disponible.');
      if (weekdayOf(input.date) !== slot.weekday) {
        throw new HttpError(400, 'La fecha no coincide con el día de esa clase.');
      }

      const today = todayIn();
      if (input.date < today || input.date > addDays(today, windowDays)) {
        throw new HttpError(
          400,
          bi(`Solo se puede reservar dentro de los próximos ${windowDays} días.`, `You can only book within the next ${windowDays} days.`),
        );
      }
      if (input.date === today && slot.time <= nowTimeIn()) {
        throw new HttpError(400, 'Esa clase ya empezó. Elige otra fecha.');
      }

      const {
        rows: [flavor],
      } = await db.query('SELECT id, name, name_en AS "nameEn" FROM flavors WHERE id = $1 AND active', [input.flavorId]);
      if (!flavor) throw new HttpError(400, 'Ese sabor ya no está disponible.');

      const {
        rows: [{ taken }],
      } = await db.query(
        `SELECT count(*)::int AS taken
           FROM reservations
          WHERE slot_id = $1 AND class_date = $2 AND status <> 'cancelada'`,
        [slot.id, input.date],
      );
      if (taken >= slot.capacity) {
        throw new HttpError(409, '¡Esa clase se llenó! Elige otra fecha u horario, hay más lugares esperándote.');
      }

      // Evita que un mismo número aparte muchas clases sin pagar
      const {
        rows: [{ pending }],
      } = await db.query(
        `SELECT count(*)::int AS pending
           FROM reservations
          WHERE phone = $1 AND status = 'pendiente' AND class_date >= $2`,
        [input.phone, today],
      );
      if (pending >= MAX_PENDING_PER_PHONE) {
        throw new HttpError(
          409,
          bi(
            `Ya tienes ${pending} reservas esperando pago. Paga las que tienes y toca «Ya pagué» para apartar más.`,
            `You already have ${pending} bookings waiting for payment. Pay for those and tap "I've paid" to book more.`,
          ),
        );
      }

      // Reintenta si el código aleatorio ya existe (muy improbable)
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = makeReservationCode();
        const { rows } = await db.query(
          `INSERT INTO reservations
             (code, slot_id, class_date, full_name, phone, email, tea, flavor_id, lang, accepted_policies_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
           ON CONFLICT (code) DO NOTHING
           RETURNING id, code, status`,
          [code, slot.id, input.date, input.fullName, input.phone, input.email ?? null, input.tea, flavor.id, input.lang ?? 'es'],
        );
        if (rows.length) {
          return {
            ...rows[0],
            fullName: input.fullName,
            phone: input.phone,
            date: input.date,
            time: slot.time,
            duration: slot.duration,
            discipline: slot.discipline,
            slug: slot.slug,
            flavorId: flavor.id,
            flavor: flavor.name,
            flavorEn: flavor.nameEn,
            tea: input.tea,
            spotsLeft: slot.capacity - taken - 1,
          };
        }
      }
      throw new HttpError(500, 'No pudimos generar tu código de reserva. Intenta de nuevo.');
    });

    const settings = await loadSettings();
    res.status(201).json({
      ...reservation,
      priceUsd: settings.studio?.priceUsd ?? 20,
      zelle: settings.studio?.zelle ?? null,
      whatsapp: settings.studio?.whatsapp ?? null,
    });
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'reservations_no_duplicates') {
      next(new HttpError(409, 'Ya tienes un lugar apartado en esa clase con este teléfono. ¡Te esperamos!'));
      return;
    }
    next(error);
  }
});

// ---------- Después de reservar: "Ya pagué" y estado del pase ----------

const reservationCode = z.string().trim().toUpperCase().regex(/^TRB-[A-Z0-9]{5}$/, 'Ese código no es válido.');
const ownerPhone = z
  .string()
  .max(40)
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Revisa el teléfono de la reserva.' });
      return z.NEVER;
    }
    return phone;
  });

// Firmas de los formatos de imagen permitidos: no basta con que diga "image/jpeg"
const IMAGE_SIGNATURES = {
  'image/jpeg': (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  'image/png': (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (bytes) => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP',
};
const MAX_PROOF_BYTES = 1.5 * 1024 * 1024;

// Pase completo y su estado, para "Mi pase" o para recuperarlo en otro teléfono.
// Pide el código y el teléfono de la reserva para que nadie pueda ver reservas ajenas.
router.get('/reservations/:code', async (req, res, next) => {
  try {
    const code = reservationCode.parse(req.params.code);
    const phone = ownerPhone.parse(String(req.query.phone ?? ''));
    const {
      rows: [reservation],
    } = await query(
      `SELECT r.code, r.status, to_char(r.class_date, 'YYYY-MM-DD') AS date,
              to_char(s.start_time, 'HH24:MI') AS time, s.duration_min AS duration,
              d.name AS discipline, d.slug,
              r.full_name AS "fullName", r.phone, r.tea,
              f.id AS "flavorId", f.name AS flavor, f.name_en AS "flavorEn",
              r.paid_reported_at AS "paidReportedAt", r.paid_confirmed_at AS "paidConfirmedAt",
              r.cancel_reason AS "cancelReason",
              (p.reservation_id IS NOT NULL) AS "hasProof"
         FROM reservations r
         JOIN class_slots s ON s.id = r.slot_id
         JOIN disciplines d ON d.slug = s.discipline_slug
         JOIN flavors f ON f.id = r.flavor_id
         LEFT JOIN payment_proofs p ON p.reservation_id = r.id
        WHERE r.code = $1 AND r.phone = $2`,
      [code, phone],
    );
    if (!reservation) throw new HttpError(404, 'No encontramos esa reserva.');
    const settings = await loadSettings();
    res.set('Cache-Control', 'no-store');
    res.json({
      ...reservation,
      priceUsd: settings.studio?.priceUsd ?? 20,
      zelle: settings.studio?.zelle ?? null,
      whatsapp: settings.studio?.whatsapp ?? null,
    });
  } catch (error) {
    next(error);
  }
});

// "Ya pagué": la reserva pasa a "pago por revisar", con la captura si la mandó
router.post('/reservations/:code/payment-report', async (req, res, next) => {
  try {
    const code = reservationCode.parse(req.params.code);
    const input = z
      .object({
        phone: ownerPhone,
        proof: z
          .object({
            mime: z.enum(['image/jpeg', 'image/png', 'image/webp']),
            data: z.string().max(Math.ceil((MAX_PROOF_BYTES * 4) / 3) + 8),
          })
          .optional(),
      })
      .strict()
      .parse(req.body ?? {});

    let proofBytes = null;
    if (input.proof) {
      proofBytes = Buffer.from(input.proof.data, 'base64');
      if (!proofBytes.length || proofBytes.length > MAX_PROOF_BYTES || !IMAGE_SIGNATURES[input.proof.mime](proofBytes)) {
        throw new HttpError(400, 'La captura debe ser una imagen (JPG, PNG o WEBP) de menos de 1.5 MB.');
      }
    }

    const result = await withTransaction(async (db) => {
      const {
        rows: [reservation],
      } = await db.query('SELECT id, status, cancel_reason FROM reservations WHERE code = $1 AND phone = $2 FOR UPDATE', [
        code,
        input.phone,
      ]);
      if (!reservation) throw new HttpError(404, 'No encontramos esa reserva.');
      if (reservation.status === 'cancelada') {
        throw new HttpError(
          409,
          reservation.cancel_reason === 'sin_pago'
            ? 'Tu lugar se liberó porque no nos llegó el pago a tiempo. Si ya pagaste, escríbenos por WhatsApp y te lo apartamos de nuevo.'
            : 'Esa reserva está cancelada. Escríbenos por WhatsApp.',
        );
      }

      if (proofBytes) {
        await db.query(
          `INSERT INTO payment_proofs (reservation_id, mime, data) VALUES ($1, $2, $3)
           ON CONFLICT (reservation_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, created_at = now()`,
          [reservation.id, input.proof.mime, proofBytes],
        );
      }
      // Si ya estaba confirmada no se regresa a "por revisar"
      const { rows } = await db.query(
        `UPDATE reservations
            SET status = CASE WHEN status = 'pagada' THEN status ELSE 'reportada' END,
                paid_reported_at = COALESCE(paid_reported_at, now())
          WHERE id = $1
          RETURNING code, status, paid_reported_at AS "paidReportedAt"`,
        [reservation.id],
      );
      return { ...rows[0], hasProof: Boolean(proofBytes) };
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;

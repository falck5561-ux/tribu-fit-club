import { z } from 'zod';

// Validación y limpieza de todo lo que llega del formulario de reserva.
// La página repite estas mismas reglas para avisar antes de enviar, pero aquí es donde cuentan.

/** Quita caracteres invisibles o de control que se pueden colar al copiar y pegar */
function stripInvisible(text) {
  return text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

// Letras de cualquier idioma, espacios, apóstrofo, guion y punto (María José, O'Neil, Ana-Luz, Ma. Elena).
// Sin números, enlaces ni * _ ~ que cambiarían el formato del mensaje de WhatsApp.
const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u;

const LOWERCASE_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'van', 'von', 'der']);

/** "JOSUE PEREZ" o "josue perez" → "Josue Perez"; si ya viene con mayúsculas y minúsculas se respeta */
function tidyCase(name) {
  if (name !== name.toUpperCase() && name !== name.toLowerCase()) return name;
  return name
    .toLowerCase()
    .split(' ')
    .map((word, index) =>
      index > 0 && LOWERCASE_PARTICLES.has(word)
        ? word
        : word.replace(/(^|[-'’])(\p{L})/gu, (match, mark, letter) => mark + letter.toUpperCase()),
    )
    .join(' ');
}

export function cleanName(value) {
  const name = stripInvisible(String(value ?? ''));
  const letters = name.replace(/[^\p{L}]/gu, '').length;
  if (name.length > 60 || letters < 2 || !NAME_PATTERN.test(name)) return null;
  return tidyCase(name);
}

/**
 * Deja el teléfono en formato internacional (+17205550142) para que el mismo número
 * escrito de dos formas cuente como una sola persona.
 * Sin lada de país y con 10 dígitos se toma como número de EE. UU., donde está el estudio.
 */
export function normalizePhone(value) {
  const raw = stripInvisible(String(value ?? ''));
  if (!/^\+?[\d\s().-]{7,24}$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('52')) return `+${digits}`;
  return null;
}

/** 'AAAA-MM-DD' que además sea una fecha real (nada de 2026-02-31) */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD.')
  .refine((value) => {
    const date = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Esa fecha no existe.');

export const reservationInput = z.object({
  slotId: z.number().int().positive().max(1_000_000),
  date: isoDate,
  fullName: z
    .string()
    .max(200)
    .transform((value, ctx) => {
      const name = cleanName(value);
      if (!name) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Escribe tu nombre solo con letras, por ejemplo Ana López.' });
        return z.NEVER;
      }
      return name;
    }),
  phone: z
    .string()
    .max(40)
    .transform((value, ctx) => {
      const phone = normalizePhone(value);
      if (!phone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Revisa tu WhatsApp: 10 dígitos si es de EE. UU., o con lada (por ejemplo +52) si es de otro país.',
        });
        return z.NEVER;
      }
      return phone;
    }),
  email: z
    .string()
    .trim()
    .max(120, 'Tu correo es demasiado largo.')
    .toLowerCase()
    .email('Revisa tu correo.')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  tea: z.enum(['frio', 'caliente']),
  flavorId: z.number().int().positive().max(1_000_000),
  acceptedPolicies: z.literal(true, {
    errorMap: () => ({ message: 'Acepta las políticas para reservar.' }),
  }),
  // Campo trampa: es invisible para las personas; si llega con texto, lo llenó un robot
  website: z.string().max(200).optional(),
  // Idioma de la página al reservar: los recordatorios por WhatsApp salen en ese idioma
  lang: z.enum(['es', 'en']).optional(),
});

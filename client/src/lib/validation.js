import { localized } from './i18n.js';

// Las mismas reglas que server/src/validation.js: si cambias una, cambia la otra.
// Aquí sirven para avisar antes de enviar; el servidor vuelve a revisar todo.

function stripInvisible(text) {
  return text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u;
const LOWERCASE_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'van', 'von', 'der']);

/** "JOSUE PEREZ" o "josue perez" → "Josue Perez"; si ya viene con mayúsculas y minúsculas se respeta */
export function tidyName(value) {
  const name = stripInvisible(String(value ?? ''));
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

/** Devuelve el nombre limpio o null si no parece un nombre (números, enlaces, símbolos…) */
export function cleanName(value) {
  const name = stripInvisible(String(value ?? ''));
  const letters = name.replace(/[^\p{L}]/gu, '').length;
  if (name.length > 60 || letters < 2 || !NAME_PATTERN.test(name)) return null;
  return tidyName(name);
}

/** Formato internacional (+17205550142) o null si el número no es válido */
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

export const PHONE_COUNTRIES = localized(
  [
    { id: 'US', label: 'EE. UU. +1', placeholder: '(720) 555-0123', hint: 'Escribe los 10 dígitos, por ejemplo (720) 555-0123.' },
    { id: 'MX', label: 'México +52', placeholder: '56 1234 5678', hint: 'Escribe los 10 dígitos de tu número de México.' },
    { id: 'OTRO', label: 'Otro país', placeholder: '+34 612 345 678', hint: 'Escribe tu número con la lada de tu país, por ejemplo +34 612 345 678.' },
  ],
  [
    { id: 'US', label: 'US +1', placeholder: '(720) 555-0123', hint: 'Enter all 10 digits, for example (720) 555-0123.' },
    { id: 'MX', label: 'Mexico +52', placeholder: '56 1234 5678', hint: 'Enter the 10 digits of your Mexico number.' },
    { id: 'OTRO', label: 'Other country', placeholder: '+34 612 345 678', hint: 'Enter your number with your country code, for example +34 612 345 678.' },
  ],
);

/** Une el país elegido con lo que escribió la persona. Si escribió un "+", se respeta su lada. */
export function phoneFromParts(country, value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (raw.startsWith('+')) return normalizePhone(raw);
  const digits = raw.replace(/\D/g, '');
  if (/[^\d\s().-]/.test(raw)) return null;
  if (country === 'US') {
    const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    return local.length === 10 ? `+1${local}` : null;
  }
  if (country === 'MX') {
    const local = digits.length === 12 && digits.startsWith('52') ? digits.slice(2) : digits;
    return local.length === 10 ? `+52${local}` : null;
  }
  return normalizePhone(`+${digits}`);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function isEmail(value) {
  return value.length <= 120 && EMAIL_PATTERN.test(value);
}

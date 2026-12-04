import { formatDateLong, formatTime } from './dates.js';
import { formatPhone } from './links.js';
import { tidyName } from './validation.js';

/**
 * Mensaje de WhatsApp con todo lo que eligió la persona.
 * Sin emojis: algunos teléfonos los cambian por "�" al abrir el enlace de WhatsApp.
 * Los *asteriscos* WhatsApp los muestra en negritas.
 */
export function buildReservationMessage(reservation, person) {
  const tea = reservation.tea === 'frio' ? 'frío' : 'caliente';
  return [
    '*Nueva reserva en Tribu Fit Club*',
    '',
    '¡Hola, Tribu! Acabo de reservar mi clase.',
    '',
    `*Código:* ${reservation.code}`,
    `*Clase:* ${reservation.discipline}`,
    `*Día:* ${formatDateLong(reservation.date)}`,
    `*Hora:* ${formatTime(reservation.time)}`,
    `*Té:* ${tea}`,
    `*Batido:* ${reservation.flavor}`,
    `*Nombre:* ${tidyName(person.fullName)}`,
    `*WhatsApp:* ${formatPhone(person.phone)}`,
    `*Total:* $${reservation.priceUsd ?? 20} por Zelle`,
    '',
    'Les mando mi comprobante de pago. ¡Nos vemos en clase!',
  ].join('\n');
}

const stripAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Texto del código QR del pase: se lee con cualquier cámara, sin acentos para que todos los lectores lo muestren bien */
export function buildPassQrText(reservation, person) {
  const tea = reservation.tea === 'frio' ? 'frio' : 'caliente';
  return stripAccents(
    [
      'TRIBU FIT CLUB',
      `Reserva ${reservation.code}`,
      `${reservation.discipline} - ${formatDateLong(reservation.date)} - ${formatTime(reservation.time)}`,
      tidyName(person.fullName),
      `Te ${tea} + batido ${reservation.flavor}`,
    ].join('\n'),
  );
}

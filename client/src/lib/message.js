import { formatDateLong, formatTime } from './dates.js';
import { inLang, t } from './i18n.js';
import { formatPhone, passLink } from './links.js';
import { tidyName } from './validation.js';

const teaName = (tea) => (tea === 'frio' ? t('frío', 'iced') : t('caliente', 'hot'));

/**
 * Mensaje de WhatsApp para Tribu con todo lo que eligió la persona y el enlace a su pase,
 * así el enlace se queda en su chat y lo encuentra aunque cambie de navegador.
 * Sin emojis: algunos teléfonos los cambian por "�" al abrir el enlace de WhatsApp.
 * Los *asteriscos* WhatsApp los muestra en negritas.
 */
export function buildReservationMessage(reservation, person, flavorName = reservation.flavor) {
  return [
    t('*Nueva reserva en Tribu Fit Club*', '*New booking at Tribu Fit Club*'),
    '',
    t('¡Hola, Tribu! Acabo de reservar mi clase.', 'Hi Tribu! I just booked my class.'),
    '',
    `*${t('Código', 'Code')}:* ${reservation.code}`,
    `*${t('Clase', 'Class')}:* ${reservation.discipline}`,
    `*${t('Día', 'Day')}:* ${formatDateLong(reservation.date)}`,
    `*${t('Hora', 'Time')}:* ${formatTime(reservation.time)}`,
    `*${t('Té', 'Tea')}:* ${teaName(reservation.tea)}`,
    `*${t('Batido', 'Shake')}:* ${flavorName}`,
    `*${t('Nombre', 'Name')}:* ${tidyName(person.fullName)}`,
    `*WhatsApp:* ${formatPhone(person.phone)}`,
    `*Total:* $${reservation.priceUsd ?? 20} ${t('por Zelle', 'via Zelle')}`,
    `*${t('Mi pase', 'My pass')}:* ${passLink(reservation.code)}`,
    '',
    t('¡Nos vemos en clase!', 'See you in class!'),
  ].join('\n');
}

/**
 * Recordatorio de pago que manda Tribu desde el panel, en el idioma con el que reservó la clienta.
 * Lleva el enlace a su pase para que toque «Ya pagué» aunque haya cerrado la página.
 */
export function buildPaymentReminder(row, price = 20, zelle = null) {
  return inLang(row.lang, () => {
    const first = tidyName(row.fullName).split(' ')[0];
    const to = zelle?.contact ? t(` al ${zelle.contact} (${zelle.name})`, ` to ${zelle.contact} (${zelle.name})`) : '';
    return [
      t(`¡Hola, ${first}! Te escribimos de Tribu Fit Club.`, `Hi ${first}! This is Tribu Fit Club.`),
      '',
      t(
        `Tu lugar en *${row.discipline}* el ${formatDateLong(row.date)} a las ${formatTime(row.time)} sigue apartado, pero todavía no vemos tu pago.`,
        `Your spot in *${row.discipline}* on ${formatDateLong(row.date)} at ${formatTime(row.time)} is on hold, but we haven't seen your payment yet.`,
      ),
      '',
      t(
        `Paga $${price} por Zelle${to} con tu código *${row.code}* en la nota, y toca «Ya pagué» en tu pase:`,
        `Pay $${price} via Zelle${to} with your code *${row.code}* in the memo, then tap "I've paid" on your pass:`,
      ),
      passLink(row.code),
    ].join('\n');
  });
}

/** Aviso de que el pago ya se confirmó, en el idioma de la clienta */
export function buildPaymentConfirmed(row, price = 20) {
  return inLang(row.lang, () => {
    const first = tidyName(row.fullName).split(' ')[0];
    return [
      t(`¡Hola, ${first}! Ya confirmamos tu pago de $${price}.`, `Hi ${first}! We've confirmed your $${price} payment.`),
      t(
        `Tu clase: *${row.discipline}*, ${formatDateLong(row.date)} a las ${formatTime(row.time)}.`,
        `Your class: *${row.discipline}*, ${formatDateLong(row.date)} at ${formatTime(row.time)}.`,
      ),
      t(`Tu código es ${row.code}. Tu pase:`, `Your code is ${row.code}. Your pass:`),
      passLink(row.code),
      '',
      t('¡Nos vemos en clase!', 'See you in class!'),
    ].join('\n');
  });
}

/**
 * Recordatorio de la clase que manda Tribu desde el panel, en el idioma de la clienta.
 * when: 'today' | 'tomorrow' | null (otro día). Si no ha pagado, le recuerda pagar y tocar «Ya pagué».
 */
export function buildClassReminder(row, { when, address, price = 20 } = {}) {
  return inLang(row.lang, () => {
    const first = tidyName(row.fullName).split(' ')[0];
    const day =
      when === 'today'
        ? t('hoy', 'today')
        : when === 'tomorrow'
          ? t('mañana', 'tomorrow')
          : t(`el ${formatDateLong(row.date)}`, `on ${formatDateLong(row.date)}`);
    const place = address ? ` (${address})` : '';
    const lines = [
      t(
        `¡Hola, ${first}! Te recordamos tu clase de *${row.discipline}* ${day} a las ${formatTime(row.time)} en Tribu Fit Club${place}.`,
        `Hi ${first}! A reminder of your *${row.discipline}* class ${day} at ${formatTime(row.time)} at Tribu Fit Club${place}.`,
      ),
      '',
      row.status === 'pendiente'
        ? t(
            `Para conservar tu lugar, paga $${price} por Zelle y toca «Ya pagué» en tu pase:`,
            `To keep your spot, pay $${price} via Zelle and tap "I've paid" on your pass:`,
          )
        : t('Tu pase:', 'Your pass:'),
      passLink(row.code),
      '',
      t('¡Te esperamos!', 'See you there!'),
    ];
    return lines.join('\n');
  });
}

const stripAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Texto del código QR del pase: se lee con cualquier cámara, sin acentos para que todos los lectores lo muestren bien */
export function buildPassQrText(reservation, person, flavorName = reservation.flavor) {
  return stripAccents(
    [
      'TRIBU FIT CLUB',
      `${t('Reserva', 'Booking')} ${reservation.code}`,
      `${reservation.discipline} - ${formatDateLong(reservation.date)} - ${formatTime(reservation.time)}`,
      tidyName(person.fullName),
      t(`Te ${teaName(reservation.tea)} + batido ${flavorName}`, `${teaName(reservation.tea)} tea + ${flavorName} shake`),
    ].join('\n'),
  );
}

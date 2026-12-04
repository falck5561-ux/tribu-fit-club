import { formatDateLong, formatTime } from './dates.js';
import { inLang, t } from './i18n.js';
import { formatPhone, passLink } from './links.js';
import { tidyName } from './validation.js';

const teaName = (tea) => (tea === 'frio' ? t('frío', 'iced') : t('caliente', 'hot'));

/** Porra al final de cada mensaje, según la clase */
function cheer(row) {
  const slug = row.disciplineSlug ?? row.slug ?? String(row.discipline ?? '').toLowerCase();
  return (
    {
      cycling: t('¡Ya queremos verte pedalear!', "We can't wait to see you ride!"),
      jump: t('¡Ya queremos verte brincar!', "We can't wait to see you jump!"),
      pilates: t('¡Ya queremos verte en el mat!', "We can't wait to see you on the mat!"),
      barre: t('¡Ya queremos verte en la barra!', "We can't wait to see you at the barre!"),
      boxing: t('¡Ya queremos verte soltar golpes!', "We can't wait to see you throw some punches!"),
    }[slug] ?? t('¡Ya queremos verte en clase!', "We can't wait to see you in class!")
  );
}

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
    t('¡Hola, Tribu! Ya aparté mi lugar y voy con todo.', "Hi Tribu! I just saved my spot and I'm all in."),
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
      t(`¡Hola, ${first}! Aquí Tribu Fit Club.`, `Hi ${first}! It's Tribu Fit Club.`),
      '',
      t(
        `Tu lugar en *${row.discipline}* el ${formatDateLong(row.date)} a las ${formatTime(row.time)} te está esperando. Solo nos falta tu pago para dejarlo listo.`,
        `Your spot in *${row.discipline}* on ${formatDateLong(row.date)} at ${formatTime(row.time)} is waiting for you. We just need your payment to lock it in.`,
      ),
      '',
      t(
        `Paga $${price} por Zelle${to} con tu código *${row.code}* en la nota, y toca «Ya pagué» en tu pase:`,
        `Pay $${price} via Zelle${to} with your code *${row.code}* in the memo, then tap "I've paid" on your pass:`,
      ),
      passLink(row.code),
      '',
      cheer(row),
    ].join('\n');
  });
}

/** Aviso de que el pago ya se confirmó, en el idioma de la clienta */
export function buildPaymentConfirmed(row, price = 20) {
  return inLang(row.lang, () => {
    const first = tidyName(row.fullName).split(' ')[0];
    return [
      t(
        `¡Listo, ${first}! Tu pago de $${price} ya está confirmado y el lugar es 100% tuyo.`,
        `You're all set, ${first}! Your $${price} payment is confirmed and the spot is 100% yours.`,
      ),
      '',
      t(
        `*${row.discipline}*, ${formatDateLong(row.date)} a las ${formatTime(row.time)}.`,
        `*${row.discipline}*, ${formatDateLong(row.date)} at ${formatTime(row.time)}.`,
      ),
      t(
        'Llega 10 minutitos antes. Al terminar te esperan tu té y tu batido.',
        'Get there 10 minutes early. Your tea and shake are waiting for you after class.',
      ),
      '',
      t(`Tu pase (código ${row.code}):`, `Your pass (code ${row.code}):`),
      passLink(row.code),
      '',
      cheer(row),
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
        `¡Hola, ${first}! ${capitalize(day)} a las ${formatTime(row.time)} te toca *${row.discipline}* en Tribu Fit Club${place}.`,
        `Hi ${first}! ${capitalize(day)} at ${formatTime(row.time)} it's *${row.discipline}* time at Tribu Fit Club${place}.`,
      ),
      t('Trae agua, ropa cómoda y muchas ganas.', 'Bring water, comfy clothes and lots of energy.'),
      '',
      row.status === 'pendiente'
        ? t(
            `Para que no pierdas tu lugar, paga $${price} por Zelle y toca «Ya pagué» en tu pase:`,
            `So you don't lose your spot, pay $${price} via Zelle and tap "I've paid" on your pass:`,
          )
        : t('Tu pase:', 'Your pass:'),
      passLink(row.code),
      '',
      cheer(row),
    ];
    return lines.join('\n');
  });
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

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

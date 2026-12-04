import { formatDateShort, formatTime } from '../../lib/dates.js';
import { localized, pick, t } from '../../lib/i18n.js';

export const STATUS_LABEL = localized(
  { pendiente: 'Sin pago', reportada: 'Por revisar', pagada: 'Pagada', cancelada: 'Cancelada' },
  { pendiente: 'Unpaid', reportada: 'To review', pagada: 'Paid', cancelada: 'Canceled' },
);

export function StatusBadge({ status, reason }) {
  // Las que se liberaron solas por falta de pago se distinguen de las que canceló alguien
  const label = status === 'cancelada' && reason === 'sin_pago' ? t('Liberada sin pago', 'Released, unpaid') : STATUS_LABEL[status] ?? status;
  return <span className={`status-badge status-badge-${status}`}>{label}</span>;
}

export const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;

export function classLabel(row) {
  return `${row.discipline}, ${formatDateShort(row.date)}, ${formatTime(row.time)}`;
}

/** "hace 5 min" / "5 min ago" */
export function timeAgo(iso) {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return t('hace un momento', 'just now');
  if (minutes < 60) return t(`hace ${minutes} min`, `${minutes} min ago`);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t(`hace ${hours} h`, `${hours} h ago`);
  const days = Math.round(hours / 24);
  return days === 1 ? t('hace 1 día', '1 day ago') : t(`hace ${days} días`, `${days} days ago`);
}

/** Sabor de una reserva del panel en el idioma del panel */
export function flavorName(row) {
  return pick(row, 'flavor');
}

export const fold = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export function firstName(fullName) {
  return String(fullName ?? '').split(' ')[0];
}

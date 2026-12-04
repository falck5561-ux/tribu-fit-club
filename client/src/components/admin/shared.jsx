import { formatDateShort, formatTime } from '../../lib/dates.js';

export const STATUS_LABEL = {
  pendiente: 'Sin pago',
  reportada: 'Por revisar',
  pagada: 'Pagada',
  cancelada: 'Cancelada',
};

export function StatusBadge({ status, reason }) {
  // Las que se liberaron solas por falta de pago se distinguen de las que canceló alguien
  const label = status === 'cancelada' && reason === 'sin_pago' ? 'Liberada sin pago' : STATUS_LABEL[status] ?? status;
  return <span className={`status-badge status-badge-${status}`}>{label}</span>;
}

export const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;

export function classLabel(row) {
  return `${row.discipline}, ${formatDateShort(row.date)}, ${formatTime(row.time)}`;
}

/** "hace 5 min", "hace 3 h", "hace 2 días" */
export function timeAgo(iso) {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

export const fold = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export function firstName(fullName) {
  return String(fullName ?? '').split(' ')[0];
}

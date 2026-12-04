import { getLang } from './i18n.js';

// Enlaces a WhatsApp, Instagram y mapas

export function whatsappLink(number, text = '') {
  const digits = (number || '').replace(/\D/g, '');
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  // Sin número todavía: WhatsApp deja elegir el chat
  return digits ? `https://wa.me/${digits}${query}` : `https://wa.me/${query}`;
}

export function instagramLink(handle) {
  const clean = (handle || '').replace(/^@/, '').trim();
  return clean ? `https://www.instagram.com/${clean}/` : null;
}

export function mapsLink(address, mapsUrl) {
  if (mapsUrl) return mapsUrl;
  return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null;
}

/** Cómo llegar: abre la ruta en Google Maps (en el celular, en su app) */
export function directionsLink(address) {
  return address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}` : null;
}

/** Abre la dirección en Mapas de Apple (iPhone) */
export function appleMapsLink(address) {
  return address ? `https://maps.apple.com/?q=${encodeURIComponent('Tribu Fit Club')}&address=${encodeURIComponent(address)}` : null;
}

/** "12971 E Elgin Dr, Denver, CO 80239" → ["12971 E Elgin Dr", "Denver, CO 80239"] */
export function splitAddress(address) {
  if (!address) return ['', ''];
  const index = address.indexOf(',');
  return index === -1 ? [address, ''] : [address.slice(0, index).trim(), address.slice(index + 1).trim()];
}

export function formatPhone(number) {
  const raw = (number || '').trim();
  const digits = raw.replace(/\D/g, '');
  // Estados Unidos: +1 (720) 877-6988
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  // México: +52 56 4205 0757 (también +52 1 …)
  if (digits.startsWith('52') && (digits.length === 12 || digits.length === 13)) {
    const local = digits.slice(-10);
    return `+52 ${local.slice(0, 2)} ${local.slice(2, 6)} ${local.slice(6)}`;
  }
  // 10 dígitos sin lada de país: se muestra al estilo de EE. UU.
  if (digits.length === 10 && !raw.startsWith('+')) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return raw;
}

/** ['Karina', 'Lina', 'Katia'] → 'Karina, Lina y Katia' / 'Karina, Lina and Katia'. Con 'o': 'or'. */
export function listNames(names = [], word = 'y') {
  if (names.length <= 1) return names[0] || '';
  const conjunction = getLang() === 'en' ? (word === 'o' ? 'or' : 'and') : word;
  return `${names.slice(0, -1).join(', ')} ${conjunction} ${names[names.length - 1]}`;
}

/** Enlace directo al pase: quien lo abre solo escribe su WhatsApp para verlo */
export function passLink(code) {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}#pass/${code}`;
}

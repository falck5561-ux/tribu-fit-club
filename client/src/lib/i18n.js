// Idioma de la página: español si el navegador está en español, inglés en cualquier otro caso.
// La persona puede cambiarlo con el botón EN / ES y se recuerda en este navegador.
import { useEffect, useState } from 'react';

const KEY = 'tribu-lang';
const listeners = new Set();

function detect() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // Sin almacenamiento: se usa el idioma del navegador
  }
  const first = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en';
  return /^es\b/i.test(first) ? 'es' : 'en';
}

let current = detect();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export function getLang() {
  return current;
}

/** t('Texto en español', 'English text'): devuelve el del idioma actual. También sirve con JSX. */
export function t(es, en) {
  return current === 'en' ? en : es;
}

/** Formato de fechas y números del idioma actual */
export function locale() {
  return current === 'en' ? 'en-US' : 'es-MX';
}

export function setLang(next) {
  if (next !== 'es' && next !== 'en') return;
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Se queda solo mientras la página esté abierta
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach((listener) => listener(next));
}

export function useLang() {
  const [lang, setState] = useState(current);
  useEffect(() => {
    listeners.add(setState);
    return () => listeners.delete(setState);
  }, []);
  return [lang, setLang];
}

/** Texto de la base de datos en el idioma actual: pick(clase, 'summary') usa summaryEn en inglés */
export function pick(item, field) {
  if (!item) return '';
  return current === 'en' ? item[`${field}En`] || item[field] : item[field];
}

/** Lista (o tabla) con una versión por idioma; se lee siempre la del idioma actual */
export function localized(es, en) {
  return new Proxy(es, {
    get(target, prop) {
      const list = current === 'en' ? en : es;
      const value = list[prop];
      return typeof value === 'function' ? value.bind(list) : value;
    },
  });
}

/** Arma un texto en otro idioma sin cambiar la página (por ejemplo, un recordatorio en el idioma de la clienta) */
export function inLang(lang, build) {
  if (lang !== 'es' && lang !== 'en') return build();
  const previous = current;
  current = lang;
  try {
    return build();
  } finally {
    current = previous;
  }
}

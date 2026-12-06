// Ruta de fotos y videos. En el sitio real están en la raíz (/media/…);
// la vista previa define window.TRIBU_ASSETS.base para servirlos junto a la página.
const base = (typeof window !== 'undefined' && window.TRIBU_ASSETS?.base) || '/';

export function asset(path) {
  if (!path || /^(https?:|data:|blob:)/.test(path)) return path;
  if (path.startsWith('/api/page-images/')) return `${window.TRIBU_CONFIG?.apiUrl || ''}${path}`;
  return `${base}${path.replace(/^\//, '')}`;
}

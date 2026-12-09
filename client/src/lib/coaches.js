// Fotos de coaches (recortadas, con fondo transparente). Para agregar a otra coach:
// pon su foto en public/media y agrega un bloque aquí con la clase donde debe aparecer.
// Si la foto se separa en dos capas (la coach y lo que pisa), la tarjeta la anima saltando.
export const COACH_PHOTOS = [
  {
    name: 'Katia',
    showOn: 'jump',
    width: 527,
    height: 1000,
    // Capa de arriba: ella. Capa de abajo: el trampolín (con el tapete reconstruido detrás de sus pies)
    person: { src: 'media/coach-katia-salto-1000.webp', small: 'media/coach-katia-salto-640.webp' },
    base: { src: 'media/coach-katia-trampolin-1000.webp', small: 'media/coach-katia-trampolin-640.webp' },
  },
];

/** La coach con foto que va en la tarjeta de esta clase (si hay) */
export function coachFor(slug) {
  return COACH_PHOTOS.find((coach) => coach.showOn === slug) ?? null;
}

/** Clases que da una coach según los datos reales del estudio: ['Jump', 'Pilates'] */
export function classesOf(name, disciplines = []) {
  return disciplines.filter((d) => d.coaches?.includes(name)).map((d) => d.name);
}

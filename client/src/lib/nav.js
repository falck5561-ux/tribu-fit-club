// Navegación dentro de la página sin depender del #hash: algunos visores (como la app de Claude
// o vistas embebidas) bloquean los enlaces #seccion, así que hacemos el desplazamiento nosotros.

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const nav = document.querySelector('.nav');
  const offset = id === 'inicio' ? 0 : (nav?.offsetHeight ?? 72) + 8;
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/** Props para un <a> que lleva a una sección: conserva el href (accesible) y hace el scroll a mano */
export function sectionLink(id, beforeScroll) {
  return {
    href: `#${id}`,
    onClick: (event) => {
      event.preventDefault();
      beforeScroll?.();
      // Espera a que se cierre el menú (y se libere el scroll) antes de moverse
      window.setTimeout(() => scrollToSection(id), beforeScroll ? 60 : 0);
    },
  };
}

export function setHash(value) {
  try {
    if (value) window.location.hash = value;
    else if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      window.dispatchEvent(new Event('hashchange'));
    }
  } catch {
    // Algunos visores no dejan cambiar la URL; la app sigue funcionando con su propio estado
  }
}

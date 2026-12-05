import { useLayoutEffect, useRef } from 'react';

/**
 * Fondo que se desliza hasta la opción elegida, como una pastilla que salta de una opción a otra.
 *
 * Uso:
 *   const glide = useGlide(valorElegido, { target: '.date-chip.is-selected' });
 *   <div ref={glide.trackRef} className="...">{glide.element} ...opciones...</div>
 *
 * Se mide con offsetLeft/offsetTop (no les afectan las animaciones de la hoja) y se mueve con CSS.
 * Si algo no se puede medir, el contenedor no recibe "has-glide" y la opción elegida se pinta sola:
 * nunca se queda una opción sin marcar ni un hueco en blanco.
 */
export function useGlide(selectedKey, { target = ':scope > .is-selected', watch } = {}) {
  const trackRef = useRef(null);
  const glideRef = useRef(null);
  const placedRef = useRef(false);
  const lastGlideRef = useRef(null);
  const spotRef = useRef('');

  useLayoutEffect(() => {
    const track = trackRef.current;
    const glide = glideRef.current;
    if (!track || !glide) return undefined;
    // Si el fondo es nuevo (por ejemplo, al volver a este paso) no viene de ningún lado: aparece en su lugar
    if (lastGlideRef.current !== glide) {
      lastGlideRef.current = glide;
      placedRef.current = false;
    }

    function offsetsTo(element) {
      let x = 0;
      let y = 0;
      let node = element;
      while (node && node !== track) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent;
      }
      return node === track ? { x, y } : null;
    }

    function place(animate) {
      let chosen = null;
      try {
        chosen = track.querySelector(target);
      } catch {
        chosen = null;
      }
      const spot = chosen && chosen.offsetWidth > 0 ? offsetsTo(chosen) : null;
      if (!spot) {
        glide.style.opacity = '0';
        track.classList.remove('has-glide');
        placedRef.current = false;
        spotRef.current = '';
        return;
      }
      const look = window.getComputedStyle(chosen);
      const color = look.getPropertyValue('--glide').trim();
      const wasPlaced = placedRef.current;
      const key = `${spot.x},${spot.y},${chosen.offsetWidth},${chosen.offsetHeight},${color}`;
      // Un aviso de tamaño sin cambios reales no debe cortar el deslizamiento que va en camino
      if (!animate && wasPlaced && key === spotRef.current) return;
      spotRef.current = key;
      glide.classList.toggle('is-instant', !animate || !wasPlaced);
      glide.style.width = `${chosen.offsetWidth}px`;
      glide.style.height = `${chosen.offsetHeight}px`;
      glide.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
      glide.style.borderRadius = look.borderRadius;
      glide.style.backgroundColor = color || '';
      glide.style.opacity = '1';
      if (animate && !wasPlaced) {
        // Primera vez: aparece con un pequeño rebote en su lugar
        glide.classList.remove('is-popping');
        void glide.offsetWidth;
        glide.classList.add('is-popping');
      }
      track.classList.add('has-glide');
      placedRef.current = true;
    }

    place(true);

    // Si cambia el tamaño (letra que termina de cargar, giro del teléfono) se recoloca sin animación
    let frame = 0;
    const replace = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(false));
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(replace) : null;
    observer?.observe(track);
    window.addEventListener('resize', replace);
    // Las fuentes web pueden cambiar el ancho de los botones después del primer dibujo
    document.fonts?.ready?.then(replace).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', replace);
    };
  }, [selectedKey, target, watch]);

  return {
    trackRef,
    element: <span ref={glideRef} className="glide" aria-hidden="true" />,
  };
}

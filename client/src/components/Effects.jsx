import { motion, useReducedMotion } from 'framer-motion';
import { Fragment, useEffect, useRef, useState } from 'react';

/** Título que aparece palabra por palabra la primera vez que entra en pantalla */
export function RevealTitle({ id, children, className = '' }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver !== 'function') {
      setShown(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Espacios de verdad entre palabras: al copiar el título se lee bien ("¿Cómo quieres moverte hoy?")
  const words = String(children).split(' ');
  return (
    <h2 ref={ref} id={id} className={`reveal-title ${shown ? 'is-in' : ''} ${className}`} aria-label={children}>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          {index > 0 && ' '}
          <span className="word-mask" aria-hidden="true">
            <span className="word" style={{ '--i': index }}>
              {word}
            </span>
          </span>
        </Fragment>
      ))}
    </h2>
  );
}

/** Bloque que sube suavemente al aparecer */
export function Reveal({ children, delay = 0, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

function setupCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const size = { width: canvas.clientWidth, height: canvas.clientHeight };
  canvas.width = size.width * ratio;
  canvas.height = size.height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, size };
}

const CONFETTI_COLORS = ['#d9b483', '#efd9b9', '#af9ac9', '#e3c49b', '#a9c4b0', '#c7b5e0', '#cbb79f'];

/** Confeti con los colores de las clases para celebrar la reserva */
export function Confetti() {
  const ref = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduce) return undefined;
    const { ctx, size } = setupCanvas(canvas);
    const pieces = Array.from({ length: 150 }, () => ({
      x: size.width / 2 + (Math.random() - 0.5) * 80,
      y: size.height * 0.2,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 10 - 3,
      w: Math.random() * 8 + 5,
      h: Math.random() * 4 + 3,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    }));
    const start = performance.now();
    let frame = 0;

    function tick(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, size.width, size.height);
      for (const piece of pieces) {
        piece.vy += 0.24;
        piece.vx *= 0.99;
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.angle += piece.spin;
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.angle);
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 2800);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
        ctx.restore();
      }
      if (elapsed < 2900) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, size.width, size.height);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}

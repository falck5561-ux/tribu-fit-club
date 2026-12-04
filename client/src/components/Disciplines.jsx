import { motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import { DAY_NAMES, formatTime, sortByWeek } from '../lib/dates.js';
import { listNames } from '../lib/links.js';
import { prefersReducedMotion } from '../lib/nav.js';
import { RevealTitle } from './Effects.jsx';
import { ArrowIcon, BackIcon, DisciplineIcon } from './Icons.jsx';

function ClassCard({ discipline, slots, index, onBook }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.45 });
  const mySlots = sortByWeek(slots.filter((slot) => slot.discipline === discipline.slug));

  // Un brillo suave sigue al mouse sobre la tarjeta
  function handlePointerMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
  }

  return (
    <motion.article
      ref={ref}
      className={`class-card tone-${discipline.slug}`}
      aria-labelledby={`clase-${discipline.slug}`}
      onPointerMove={handlePointerMove}
      initial={{ opacity: 0, y: 48 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, delay: index * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <span className="class-card-art">
        <DisciplineIcon slug={discipline.slug} size={150} strokeWidth={1.4} draw visible={inView} />
      </span>

      <div className="class-card-body">
        <p className="class-card-kicker">{discipline.summary}</p>
        <h3 className="class-card-name" id={`clase-${discipline.slug}`}>
          {discipline.name}
        </h3>
        <p className="class-card-desc">{discipline.description}</p>

        <ul className="class-card-facts" aria-label={`Datos de ${discipline.name}`}>
          {mySlots.length ? (
            mySlots.map((slot) => (
              <li key={slot.id}>
                {DAY_NAMES[slot.weekday]} {formatTime(slot.time)}
              </li>
            ))
          ) : (
            <li>Horario muy pronto</li>
          )}
          <li>{discipline.coaches?.length ? `Con ${listNames(discipline.coaches)}` : 'Coach por confirmar'}</li>
          <li>{discipline.capacity} lugares</li>
        </ul>

        {mySlots[0] ? (
          <button type="button" className="button button-light" onClick={() => onBook({ slotId: mySlots[0].id })}>
            Quiero mi lugar en {discipline.name}
          </button>
        ) : (
          <p className="class-card-soon">Estamos armando su horario. ¡Muy pronto la abrimos!</p>
        )}
      </div>
    </motion.article>
  );
}

export default function Disciplines({ disciplines, slots, onBook }) {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);

  function cardStep(track) {
    const card = track.querySelector('.class-card');
    if (!card) return 1;
    return card.offsetWidth + parseFloat(getComputedStyle(track).columnGap || '18');
  }

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    setActive(Math.min(disciplines.length - 1, Math.round(track.scrollLeft / cardStep(track))));
  }

  function goTo(index) {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(disciplines.length - 1, index));
    track.scrollTo({ left: next * cardStep(track), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setActive(next);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(active + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(active - 1);
    }
  }

  return (
    <section className="band classes" id="clases" aria-labelledby="clases-titulo">
      <div className="wrap classes-head">
        <div>
          <RevealTitle id="clases-titulo">¿Cómo quieres moverte hoy?</RevealTitle>
          <p className="section-lead">
            Cinco clases, una misma energía. Desliza para conocerlas y encontrar tu favorita, o tus favoritas.
          </p>
        </div>
        <div className="carousel-controls">
          <button
            type="button"
            className="icon-button"
            onClick={() => goTo(active - 1)}
            disabled={active === 0}
            aria-label="Clase anterior"
          >
            <BackIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => goTo(active + 1)}
            disabled={active === disciplines.length - 1}
            aria-label="Siguiente clase"
          >
            <ArrowIcon />
          </button>
        </div>
      </div>

      <div
        className="class-track"
        ref={trackRef}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        aria-label="Clases, usa las flechas para moverte"
      >
        {disciplines.map((discipline, index) => (
          <ClassCard key={discipline.slug} discipline={discipline} slots={slots} index={index} onBook={onBook} />
        ))}
      </div>

      <div className="class-dots" role="group" aria-label="Elegir clase">
        {disciplines.map((discipline, index) => (
          <button
            key={discipline.slug}
            type="button"
            className={`class-dot tone-${discipline.slug} ${index === active ? 'is-active' : ''}`}
            aria-label={discipline.name}
            aria-pressed={index === active}
            onClick={() => goTo(index)}
          >
            {index === active && <motion.span layoutId="class-dot-active" className="class-dot-fill" />}
          </button>
        ))}
      </div>
    </section>
  );
}

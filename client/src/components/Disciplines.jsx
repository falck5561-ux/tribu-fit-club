import { motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import { DAY_NAMES, formatTime, sortByWeek } from '../lib/dates.js';
import { pick, t } from '../lib/i18n.js';
import { listNames } from '../lib/links.js';
import { prefersReducedMotion } from '../lib/nav.js';
import { RevealTitle } from './Effects.jsx';
import { ArrowIcon, BackIcon, DisciplineIcon } from './Icons.jsx';

// En computadora la rejilla tiene 6 columnas: filas de 3 tarjetas y, si sobran, filas de 2 tarjetas anchas
function desktopSpan(index, total) {
  if (total === 1) return 6;
  const leftover = total % 3;
  const wideCount = leftover === 2 ? 2 : leftover === 1 ? 4 : 0;
  return index >= total - wideCount ? 3 : 2;
}

/** "¿Cómo te sientes hoy?": cada respuesta recomienda clases */
const moods = () => [
  { id: 'sudar', label: t('Quiero sudar en serio', 'I want a serious sweat'), classes: ['cycling', 'jump'] },
  { id: 'estres', label: t('Quiero sacar el estrés', 'I need to let off steam'), classes: ['boxing', 'jump'] },
  { id: 'calma', label: t('Algo con más calma', 'Something calmer'), classes: ['pilates', 'barre'] },
];

function ClassCard({ discipline, slots, span = 2, onBook, match }) {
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
    <article
      ref={ref}
      className={`class-card tone-${discipline.slug} ${span >= 3 ? 'is-wide' : ''} ${match === true ? 'is-match' : match === false ? 'is-dim' : ''}`}
      style={{ '--span': span }}
      aria-labelledby={`clase-${discipline.slug}`}
      onPointerMove={handlePointerMove}
    >
      <span className="class-card-art">
        <DisciplineIcon slug={discipline.slug} size={150} strokeWidth={1.4} draw visible={inView} />
      </span>

      <div className="class-card-body">
        <p className="class-card-kicker">{pick(discipline, 'summary')}</p>
        <h3 className="class-card-name" id={`clase-${discipline.slug}`}>
          {discipline.name}
        </h3>
        <p className="class-card-desc">{pick(discipline, 'description')}</p>

        <ul className="class-card-facts" aria-label={t(`Datos de ${discipline.name}`, `${discipline.name} details`)}>
          {mySlots.length ? (
            mySlots.map((slot) => (
              <li key={slot.id}>
                {DAY_NAMES[slot.weekday]} {formatTime(slot.time)}
              </li>
            ))
          ) : (
            <li>{t('Horario muy pronto', 'Schedule coming soon')}</li>
          )}
          {discipline.coaches?.length > 0 && <li>{t(`Con ${listNames(discipline.coaches)}`, `With ${listNames(discipline.coaches)}`)}</li>}
          <li>{t(`${discipline.capacity} lugares`, `${discipline.capacity} spots`)}</li>
        </ul>

        {mySlots[0] ? (
          <button type="button" className="button button-light" onClick={() => onBook({ slotId: mySlots[0].id })}>
            {t(`Quiero mi lugar en ${discipline.name}`, `Save my spot in ${discipline.name}`)}
          </button>
        ) : (
          <p className="class-card-soon">{t('Estamos armando su horario. ¡Muy pronto la abrimos!', "We're putting its schedule together. Opening very soon!")}</p>
        )}
      </div>
    </article>
  );
}

export default function Disciplines({ disciplines, slots, onBook }) {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);
  const [moodId, setMoodId] = useState(null);
  const moodList = moods();
  const mood = moodList.find((item) => item.id === moodId);
  const picks = mood ? disciplines.filter((d) => mood.classes.includes(d.slug)) : [];

  function chooseMood(id) {
    const next = id === moodId ? null : id;
    setMoodId(next);
    const chosen = moodList.find((item) => item.id === next);
    if (!chosen) return;
    const first = disciplines.findIndex((d) => chosen.classes.includes(d.slug));
    if (first >= 0) goTo(first);
  }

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
          <RevealTitle id="clases-titulo">{t('¿Cómo quieres moverte hoy?', 'How do you want to move today?')}</RevealTitle>
          <p className="section-lead">
            {t('Cinco clases, una misma energía. Encuentra tu favorita, o tus favoritas.', 'Five classes, one energy. Find your favorite, or your favorites.')}
          </p>
        </div>
        <div className="carousel-controls">
          <button
            type="button"
            className="icon-button"
            onClick={() => goTo(active - 1)}
            disabled={active === 0}
            aria-label={t('Clase anterior', 'Previous class')}
          >
            <BackIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => goTo(active + 1)}
            disabled={active === disciplines.length - 1}
            aria-label={t('Siguiente clase', 'Next class')}
          >
            <ArrowIcon />
          </button>
        </div>
      </div>

      <div className="wrap mood">
        <p className="mood-question" id="mood-titulo">
          {t('¿Cómo te sientes hoy?', 'How are you feeling today?')}
        </p>
        <div className="mood-options" role="group" aria-labelledby="mood-titulo">
          {moodList.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mood-chip ${moodId === item.id ? 'is-selected' : ''}`}
              aria-pressed={moodId === item.id}
              onClick={() => chooseMood(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="mood-answer" aria-live="polite">
          {picks.length > 0 &&
            t(
              `Te van a encantar ${picks.map((d) => d.name).join(' y ')}. Te las marcamos abajo.`,
              `You'll love ${picks.map((d) => d.name).join(' and ')}. We've highlighted them below.`,
            )}
        </p>
      </div>

      <motion.div
        className="class-track"
        ref={trackRef}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        aria-label={t('Clases, usa las flechas para moverte', 'Classes, use the arrow keys to move')}
        initial={{ opacity: 0, y: prefersReducedMotion() ? 0 : 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
      >
        {disciplines.map((discipline, index) => (
          <ClassCard
            key={discipline.slug}
            discipline={discipline}
            slots={slots}
            span={desktopSpan(index, disciplines.length)}
            onBook={onBook}
            match={mood ? mood.classes.includes(discipline.slug) : null}
          />
        ))}
      </motion.div>

      <div className="class-dots" role="group" aria-label={t('Elegir clase', 'Choose a class')}>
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

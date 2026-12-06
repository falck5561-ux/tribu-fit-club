import { motion, useInView } from 'framer-motion';
import { Fragment, useEffect, useRef, useState } from 'react';
import { formatTime, sortByWeek } from '../lib/dates.js';
import { pick, t } from '../lib/i18n.js';
import { asset } from '../lib/assets.js';
import { classesOf, coachFor } from '../lib/coaches.js';
import { listNames } from '../lib/links.js';
import { relativeDay, spotsText, upcomingClasses, weeklyTimeGroups } from '../lib/schedule.js';
import { prefersReducedMotion } from '../lib/nav.js';
import { RevealTitle } from './Effects.jsx';
import { ArrowIcon, BackIcon, ClockIcon, DisciplineIcon } from './Icons.jsx';

// En computadora la rejilla tiene 6 columnas: filas de 3 tarjetas y, si sobran, filas de 2 tarjetas anchas
function desktopSpan(index, total) {
  if (total === 1) return 6;
  const leftover = total % 3;
  const wideCount = leftover === 2 ? 2 : leftover === 1 ? 4 : 0;
  return index >= total - wideCount ? 3 : 2;
}

/**
 * La coach sobre su trampolín. Al aparecer la tarjeta, cae y rebota como en clase;
 * si la tocas (o pasas el mouse), vuelve a saltar. Todo con CSS: si no anima, igual se ve.
 */
function CoachStage({ coach, classes, inView }) {
  const stageRef = useRef(null);
  const [landed, setLanded] = useState(false);

  // Volver a saltar: se reinicia la animación quitando y poniendo la clase
  function hop() {
    const stage = stageRef.current;
    if (!stage || prefersReducedMotion()) return;
    setLanded(true);
    stage.classList.remove('is-hop');
    void stage.offsetWidth;
    stage.classList.add('is-hop');
  }

  const picture = (layer, className, alt) => (
    <img
      className={className}
      src={asset(layer.src)}
      srcSet={`${asset(layer.small)} 337w, ${asset(layer.src)} ${coach.width}w`}
      sizes="200px"
      width={coach.width}
      height={coach.height}
      loading="lazy"
      alt={alt}
      draggable="false"
    />
  );

  return (
    <div
      ref={stageRef}
      className={`class-card-coach ${landed ? 'is-landed' : inView ? 'is-in' : 'is-waiting'}`}
      onPointerEnter={(event) => event.pointerType === 'mouse' && hop()}
      onAnimationEnd={(event) => {
        if (event.animationName === 'katia-drop') setLanded(true);
        if (event.animationName === 'katia-hop') event.currentTarget.classList.remove('is-hop');
      }}
    >
      <button type="button" className="coach-stage" onClick={hop}
        aria-label={t(`Hacer saltar a ${coach.name}`, `Make ${coach.name} jump`)}>
        <span className="coach-layers">
          {picture(coach.base, 'coach-base', '')}
          {picture(
            coach.person,
            'coach-person',
            t(`${coach.name}, coach de Tribu, sobre un mini trampolín`, `${coach.name}, a Tribu coach, on a mini trampoline`),
          )}
        </span>
        <span className="coach-hint">{t(`Haz saltar a ${coach.name}`, `Make ${coach.name} jump`)}</span>
      </button>
      <p className="class-card-coach-tag">
        <small>Coach</small>
        <strong>{coach.name}</strong>
        {classes.length > 0 && <span>{listNames(classes)}</span>}
      </p>
    </div>
  );
}

function ClassCard({ discipline, slots, span = 2, active, onBook, taken, windowDays, allDisciplines = [] }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.18 });
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { if (!active) setExpanded(false); }, [active]);
  const mySlots = sortByWeek(slots.filter((slot) => slot.discipline === discipline.slug));
  // Próxima fecha real con lugar (y cuántos quedan, según lo ya reservado)
  const upcoming = taken ? upcomingClasses(mySlots, windowDays, taken) : [];
  const next = upcoming.find((item) => item.left > 0) ?? upcoming[0] ?? null;
  const duration = mySlots[0]?.duration;
  const coach = coachFor(discipline.slug);
  const coachClasses = coach ? classesOf(coach.name, allDisciplines) : [];

  // Un brillo suave sigue al mouse sobre la tarjeta
  function handlePointerMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
  }

  return (
    <article
      ref={ref}
      className={`class-card tone-${discipline.slug} ${span >= 3 ? 'is-wide' : ''} ${coach ? 'has-coach' : ''}`}
      style={{ '--span': span }}
      aria-labelledby={`clase-${discipline.slug}`}
      onPointerMove={handlePointerMove}
    >
      {coach ? (
        <CoachStage coach={coach} classes={coachClasses} inView={inView} />
      ) : (
        <span className="class-card-art">
          <DisciplineIcon slug={discipline.slug} size={150} strokeWidth={1.4} draw visible={inView} />
        </span>
      )}

      <div className="class-card-body">
        <p className="class-card-kicker">{pick(discipline, 'summary')}</p>
        <h3 className="class-card-name" id={`clase-${discipline.slug}`}>
          {discipline.name}
        </h3>
        <button type="button" className="class-more" aria-expanded={expanded}
          aria-controls={`detalle-${discipline.slug}`} onClick={() => setExpanded(!expanded)}>
          {expanded ? t('Menos detalles', 'Less detail') : t('Ver detalles', 'View details')}
          <span aria-hidden="true">{expanded ? '−' : '+'}</span>
        </button>
        <p id={`detalle-${discipline.slug}`} className="class-card-desc">{pick(discipline, 'description')}</p>

        {mySlots.length ? (
          <ul className="class-card-meta" aria-label={t(`Datos de ${discipline.name}`, `${discipline.name} details`)}>
            <li>
              <ClockIcon size={17} />
              <span>
                {weeklyTimeGroups(mySlots).map((group, index) => (
                  <Fragment key={group}>
                    {index > 0 && ' · '}
                    <span className="nowrap">{group}</span>
                  </Fragment>
                ))}
              </span>
            </li>
            {(discipline.coaches?.length > 0 || duration > 0) && (
              <li className="is-soft">
                {discipline.coaches?.length > 0 && t(`Con ${listNames(discipline.coaches)}`, `With ${listNames(discipline.coaches)}`)}
                {discipline.coaches?.length > 0 && duration > 0 && ' · '}
                {duration > 0 && `${duration} min`}
              </li>
            )}
          </ul>
        ) : (
          <p className="class-card-badge">{t('Próximamente', 'Coming soon')}</p>
        )}

        {next && (
          <p className={`class-card-next ${next.left === 0 ? 'is-full' : next.left <= 3 ? 'is-low' : ''}`}>
            <span>{t('Próxima', 'Next')}</span>
            <strong>
              {relativeDay(next.date)}, {formatTime(next.slot.time)}
            </strong>
            <em>{spotsText(next.left)}</em>
          </p>
        )}

        {mySlots[0] ? (
          <button
            type="button"
            className="button button-light"
            onClick={() => onBook(next ? { slotId: next.slot.id, date: next.left > 0 ? next.date : undefined } : { slotId: mySlots[0].id })}
          >
            {t(`Quiero mi lugar en ${discipline.name}`, `Save my spot in ${discipline.name}`)}
          </button>
        ) : (
          <p className="class-card-soon">{t('Estamos armando su horario. ¡Muy pronto la abrimos!', "We're putting its schedule together. Opening very soon!")}</p>
        )}
      </div>
    </article>
  );
}

export default function Disciplines({ disciplines, slots, onBook, taken, windowDays = 21 }) {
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
            active={index === active}
            span={desktopSpan(index, disciplines.length)}
            onBook={onBook}
            taken={taken}
            windowDays={windowDays}
            allDisciplines={disciplines}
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

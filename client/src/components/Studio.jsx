import { useInView } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { asset } from '../lib/assets.js';
import { COACH_PHOTOS } from '../lib/coaches.js';
import { formatTime } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { listNames } from '../lib/links.js';
import { relativeDay, upcomingClasses } from '../lib/schedule.js';
import { CoachStage } from './Disciplines.jsx';
import { RevealTitle } from './Effects.jsx';
import { useGlide } from './Glide.jsx';

export const STUDIO_PHOTO =
  (typeof window !== 'undefined' && window.TRIBU_ASSETS?.studioPhoto) || asset('img/estudio.jpg');

const photoOf = (name) => COACH_PHOTOS.find((coach) => coach.name === name) ?? null;

/**
 * "Aquí entrenas en tribu": toca una coach para conocerla. Todo sale de los datos reales:
 * qué clases da y, solo si tiene una clase asignada con su nombre, cuándo es la próxima.
 */
export default function Studio({ disciplines, slots = [], taken, windowDays = 21, onBook }) {
  const coaches = useMemo(() => {
    const map = new Map();
    for (const discipline of disciplines) {
      for (const name of discipline.coaches || []) {
        if (!map.has(name)) map.set(name, []);
        map.get(name).push({ slug: discipline.slug, name: discipline.name });
      }
    }
    return [...map].map(([name, classes]) => ({ name, classes, photo: photoOf(name) }));
  }, [disciplines]);

  const [picked, setPicked] = useState(() => (coaches.find((coach) => coach.photo) ?? coaches[0])?.name);
  const coach = coaches.find((item) => item.name === picked) ?? coaches[0];
  const glide = useGlide(picked, { target: '.coach-pick.is-selected', watch: coaches.length });
  const stageRef = useRef(null);
  const inView = useInView(stageRef, { once: true, amount: 0.4 });

  // Su próxima clase: solo las que tienen su nombre asignado en el horario
  const nextOwn = useMemo(() => {
    if (!coach || !taken) return null;
    const own = slots.filter((slot) => slot.coach === coach.name);
    return upcomingClasses(own, windowDays, taken, 2).find((item) => item.left > 0) ?? null;
  }, [coach, slots, taken, windowDays]);

  if (!coach) return null;
  const firstSlot = slots.find((slot) => coach.classes.some((item) => item.slug === slot.discipline));
  const tone = coach.classes[0]?.slug;
  const ownDiscipline = nextOwn ? disciplines.find((d) => d.slug === nextOwn.slot.discipline) : null;

  return (
    <section className="band studio" id="estudio" aria-labelledby="estudio-titulo">
      <div className="wrap studio-grid">
        <div className="studio-copy">
          <RevealTitle id="estudio-titulo">{t('Aquí entrenas en tribu', 'Here you train as a tribe')}</RevealTitle>
          <p className="section-lead">
            {t(
              'Coaches que te reciben con una sonrisa, música que te prende y un espacio lleno de energía. Nadie se queda atrás: entrenamos en grupo, nos echamos porras y celebramos cada avance, por pequeño que sea.',
              'Coaches who greet you with a smile, music that fires you up and a space full of energy. Nobody gets left behind: we train together, cheer each other on and celebrate every win, no matter how small.',
            )}
          </p>

          <p className="coach-pick-hint">{t('Toca un nombre para conocer a tu coach', 'Tap a name to meet your coach')}</p>
          <div className="coach-picks" role="group" aria-label={t('Coaches', 'Coaches')} ref={glide.trackRef}>
            {glide.element}
            {coaches.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`coach-pick tone-${item.classes[0]?.slug} ${item.name === picked ? 'is-selected' : ''}`}
                aria-pressed={item.name === picked}
                onClick={() => setPicked(item.name)}
              >
                <span className="coach-avatar" aria-hidden="true">
                  {item.photo ? <img src={asset(item.photo.person.small)} alt="" /> : item.name[0]}
                </span>
                <span className="coach-info">
                  <strong>{item.name}</strong>
                  <small>{listNames(item.classes.map((c) => c.name))}</small>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={`coach-stage-wrap tone-${tone}`} ref={stageRef}>
          <div className="coach-circle" aria-hidden="true" />
          <div key={coach.name} className="coach-figure reveal-in">
            {coach.photo ? (
              <CoachStage coach={coach.photo} classes={[]} inView={inView} tag={false} />
            ) : (
              <span className="coach-initial" aria-hidden="true">
                {coach.name[0]}
              </span>
            )}
          </div>
          <div key={`card-${coach.name}`} className="coach-card reveal-in">
            <strong>{coach.name}</strong>
            <span>
              {t(
                `Coach de ${listNames(coach.classes.map((c) => c.name))}`,
                `${listNames(coach.classes.map((c) => c.name))} coach`,
              )}
            </span>
            {nextOwn ? (
              <button type="button" className="coach-next" onClick={() => onBook?.({ slotId: nextOwn.slot.id, date: nextOwn.date })}>
                <small>{t(`Próxima clase con ${coach.name}`, `Next class with ${coach.name}`)}</small>
                {ownDiscipline?.name}, {relativeDay(nextOwn.date, { lower: true })} {formatTime(nextOwn.slot.time)}
              </button>
            ) : (
              firstSlot && (
                <button type="button" className="coach-next" onClick={() => onBook?.({ slotId: firstSlot.id })}>
                  <small>{t(`Reserva con ${coach.name}`, `Book with ${coach.name}`)}</small>
                  {listNames(coach.classes.map((c) => c.name), 'o')}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}


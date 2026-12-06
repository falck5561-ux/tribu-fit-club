import { motion, useScroll, useTransform } from 'framer-motion';
import { useMemo, useRef } from 'react';
import { KATIA_PHOTO } from '../../../shared/page.mjs';
import { cardIcon, portraitSrc } from '../lib/coaches.js';
import { asset } from '../lib/assets.js';
import { t } from '../lib/i18n.js';
import { listNames } from '../lib/links.js';
import { RevealTitle } from './Effects.jsx';

export const STUDIO_PHOTO =
  (typeof window !== 'undefined' && window.TRIBU_ASSETS?.studioPhoto) || asset('img/estudio.jpg');

export default function Studio({ disciplines, profiles = [], photo = STUDIO_PHOTO }) {
  const photoRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: photoRef, offset: ['start end', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  // Cada coach con las clases que da
  const coaches = useMemo(() => {
    const map = new Map();
    for (const discipline of disciplines) {
      for (const name of discipline.coaches || []) {
        if (!map.has(name)) map.set(name, []);
        map.get(name).push({ slug: discipline.slug, name: discipline.name, icon: cardIcon(discipline) });
      }
    }
    return [...map].map(([name, classes]) => ({ name, classes, photo: profiles.find((p) => p.name === name)?.photo }));
  }, [disciplines, profiles]);

  return (
    <section className="band studio" id="estudio" aria-labelledby="estudio-titulo">
      <div className="wrap studio-grid">
        <div className="studio-photo" ref={photoRef}>
          <motion.img
            src={photo}
            alt={t(
              'Dos coaches de Tribu sonriendo frente al espejo del estudio, con los trampolines de jump detrás',
              'Two Tribu coaches smiling in front of the studio mirror, with the jump trampolines behind them',
            )}
            style={{ y: imageY }}
            loading="lazy"
            decoding="async"
          />
          <span className="studio-photo-tag">{t('Tus coaches te esperan', 'Your coaches are waiting')}</span>
        </div>

        <div className="studio-copy">
          <RevealTitle id="estudio-titulo">{t('Aquí entrenas en tribu', 'Here you train as a tribe')}</RevealTitle>
          <p className="section-lead">
            {t(
              'Coaches que te reciben con una sonrisa, música que te prende y un espacio lleno de energía. Nadie se queda atrás: entrenamos en grupo, nos echamos porras y celebramos cada avance, por pequeño que sea.',
              'Coaches who greet you with a smile, music that fires you up and a space full of energy. Nobody gets left behind: we train together, cheer each other on and celebrate every win, no matter how small.',
            )}
          </p>

          <ul className="coach-list">
            {coaches.map((coach, index) => (
              <motion.li
                key={coach.name}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08 }}
              >
                <span className={`coach-avatar tone-${coach.classes[0]?.icon}`} aria-hidden="true">
                  {coach.photo ? <img className={coach.photo === KATIA_PHOTO ? undefined : 'uploaded-avatar'} src={portraitSrc(coach.photo)} loading="lazy" alt="" /> : coach.name[0]}
                </span>
                <span className="coach-info">
                  <strong>{coach.name}</strong>
                  <span className="coach-chips" aria-label={t(`Da ${listNames(coach.classes.map((item) => item.name))}`, `Teaches ${listNames(coach.classes.map((item) => item.name))}`)}>
                    {coach.classes.map((item) => (
                      <span key={item.slug} className={`coach-chip tone-${item.icon}`}>
                        {item.name}
                      </span>
                    ))}
                  </span>
                </span>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

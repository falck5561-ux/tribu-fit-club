import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib/assets.js';
import { t } from '../lib/i18n.js';
import { splitAddress } from '../lib/links.js';
import { scrollToSection } from '../lib/nav.js';
import { DisciplineIcon, PinIcon, TicketIcon } from './Icons.jsx';

const CLASSES = ['cycling', 'jump', 'pilates', 'barre', 'boxing'];

// La entrada (título que sube y fotos que caen en su lugar) solo se ve la primera vez;
// al cambiar de idioma el inicio aparece al instante
let introPlayed = false;

/** Video de una clase llena: corre sin sonido mientras se ve; con movimiento reducido queda la imagen fija */
function HeroVideo({ still }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || still) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [still]);

  return (
    <video
      ref={videoRef}
      className="hero-shot-media"
      src={asset('media/clase-salon.mp4')}
      poster={asset('media/clase-salon.jpg')}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={t(
        'Clase de jump: el salón lleno saltando en sus trampolines, con globos de corazón',
        'Jump class: a packed room bouncing on their trampolines, with heart balloons',
      )}
    />
  );
}

export default function Hero({ price = 20, address, onBook, onOpenPass, hasPass }) {
  const [street, city] = splitAddress(address);
  const [skipIntro] = useState(() => introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);
  const prefersStill = useReducedMotion();
  const still = prefersStill || skipIntro;

  const enter = (delay, from = 24) =>
    still
      ? {}
      : {
          initial: { opacity: 0, y: from },
          animate: { opacity: 1, y: 0 },
          transition: { delay, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] },
        };
  const drop = (delay, rotate) =>
    still
      ? { style: { rotate } }
      : {
          initial: { opacity: 0, y: -40, rotate: rotate * 3 },
          animate: { opacity: 1, y: 0, rotate },
          transition: { delay, type: 'spring', stiffness: 160, damping: 16 },
        };

  return (
    <section className="hero" id="inicio">
      <div className="hero-neon" aria-hidden="true" />
      <div className="hero-inner">
        <div className="hero-copy">
          <motion.ul className="hero-classes" aria-label={t('Clases', 'Classes')} {...enter(0.05, 12)}>
            {CLASSES.map((slug) => (
              <li key={slug} className={`tone-${slug}`}>
                <DisciplineIcon slug={slug} size={18} />
                {slug[0].toUpperCase() + slug.slice(1)}
              </li>
            ))}
          </motion.ul>

          <motion.h1 className="hero-title" {...enter(0.12)}>
            {t('Suda, brinca y sal sonriendo.', 'Sweat, jump and leave smiling.')}
          </motion.h1>

          <motion.p className="hero-lead" {...enter(0.22)}>
            {t(
              `Clases en grupo con la música a todo volumen y coaches que te echan porras hasta el último segundo. Tu clase de $${price} incluye té y batido de proteína.`,
              `Group classes with the music turned all the way up and coaches cheering you on until the very last second. Your $${price} class includes tea and a protein shake.`,
            )}
          </motion.p>

          <motion.div className="hero-actions" {...enter(0.3)}>
            <button type="button" className="button button-primary button-large hero-book" onClick={() => onBook()}>
              {t('Reservar mi clase', 'Book my class')}
            </button>
            <button type="button" className="button button-glass button-large" onClick={() => scrollToSection('horarios')}>
              {t('Ver horarios', 'See schedule')}
            </button>
          </motion.div>

          <motion.div className="hero-links" {...enter(0.38, 8)}>
            <button type="button" className="hero-pass" onClick={onOpenPass}>
              <TicketIcon size={18} />
              <span>
                {hasPass
                  ? t('Ver mi pase y avisar mi pago', 'See my pass and report my payment')
                  : t('¿Ya reservaste? Ver mi pase', 'Already booked? See my pass')}
              </span>
            </button>
            {street && (
              <a
                className="hero-where"
                href="#visitanos"
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection('visitanos');
                }}
              >
                <PinIcon size={18} />
                <span>
                  {street}
                  {city && `, ${city.replace(/\s*\d{5}$/, '').replace(/,\s*[A-Z]{2}$/, '')}`}
                </span>
              </a>
            )}
          </motion.div>
        </div>

        <div className="hero-media">
          <motion.figure className="hero-shot hero-shot-main" {...drop(0.2, 2.5)}>
            <HeroVideo still={prefersStill} />
          </motion.figure>
          <motion.figure className="hero-shot hero-shot-side" {...drop(0.34, -4)}>
            <img
              className="hero-shot-media"
              src={asset('media/tribu-grupo-760.jpg')}
              alt={t(
                'Un grupo grande de Tribu sonriendo en el estudio después de una clase',
                'A big Tribu group smiling in the studio after a class',
              )}
              width="760"
              height="1013"
            />
          </motion.figure>
          <motion.p className="hero-sticker" {...drop(0.5, 8)}>
            <strong>${price}</strong>
            <span>{t('con té y batido', 'tea and shake included')}</span>
          </motion.p>
        </div>
      </div>
    </section>
  );
}

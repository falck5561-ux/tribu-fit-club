import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib/assets.js';
import { formatTime } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { splitAddress } from '../lib/links.js';
import { scrollToSection } from '../lib/nav.js';
import { relativeDay, spotsText } from '../lib/schedule.js';
import { ArrowIcon, DisciplineIcon, PinIcon, TicketIcon } from './Icons.jsx';

import { cardIcon } from '../lib/coaches.js';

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
      preload="none"
      aria-label={t(
        'Clase de jump: el salón lleno saltando en sus trampolines, con globos de corazón',
        'Jump class: a packed room bouncing on their trampolines, with heart balloons',
      )}
    />
  );
}

export default function Hero({ price = 20, address, onBook, onOpenPass, hasPass, next, disciplines = [] }) {
  const [street, city] = splitAddress(address);
  const [skipIntro] = useState(() => introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);
  const prefersStill = useReducedMotion();
  // Retraso de cada pieza en la entrada (todo con CSS: si la animación no corre, igual se ve)
  const step = (seconds) => ({ '--d': `${seconds}s` });
  const cards = disciplines.filter((item) => item.cardVisible !== false);
  const nextDiscipline = next ? disciplines.find((d) => d.slug === next.slot.discipline) : null;

  return (
    <section className={`hero ${skipIntro ? 'is-still' : ''}`} id="inicio">
      <div className="hero-neon" aria-hidden="true" />
      <div className="hero-inner">
        <div className="hero-copy">
          <ul className="hero-classes hero-in" style={step(0.05)} aria-label={t('Clases', 'Classes')}>
            {cards.map((card) => (
              <li key={card.slug} className={`tone-${cardIcon(card)}`}>
                <DisciplineIcon slug={cardIcon(card)} size={18} />
                {card.name}
              </li>
            ))}
          </ul>

          <h1 className="hero-title hero-in" style={step(0.12)}>
            {t('Suda, brinca y sal sonriendo.', 'Sweat, jump and leave smiling.')}
          </h1>

          <p className="hero-lead hero-in" style={step(0.2)}>
            {t(
              'Clases en grupo con la música a todo volumen y coaches que te echan porras hasta el último segundo.',
              'Group classes with the music turned all the way up and coaches cheering you on until the very last second.',
            )}
          </p>

          <div className="hero-offer">
          <p className="hero-price hero-in" style={step(0.26)}>
            <strong>${price}</strong>
            <span>
              {t('la clase', 'per class')}
              <small>{t('Té y batido de proteína incluidos', 'Tea and protein shake included')}</small>
            </span>
          </p>

          {next && (
            <button
              type="button"
              className={`hero-next hero-in tone-${cardIcon(nextDiscipline)}`}
              style={step(0.32)}
              disabled={next.left === 0}
              onClick={() => onBook({ slotId: next.slot.id, date: next.date })}
              aria-label={t(
                `Reservar la próxima clase: ${nextDiscipline?.name ?? ''}, ${relativeDay(next.date)} ${formatTime(next.slot.time)}. ${spotsText(next.left)}`,
                `Book the next class: ${nextDiscipline?.name ?? ''}, ${relativeDay(next.date)} ${formatTime(next.slot.time)}. ${spotsText(next.left)}`,
              )}
            >
              <span className="hero-next-icon" aria-hidden="true">
                <DisciplineIcon slug={cardIcon(nextDiscipline)} size={22} />
              </span>
              <span className="hero-next-text" aria-hidden="true">
                <small>{t('Próxima clase', 'Next class')}</small>
                <strong>
                  {nextDiscipline?.name}, {relativeDay(next.date, { lower: true })} {formatTime(next.slot.time)}
                </strong>
                <span className={next.left <= 3 ? 'is-low' : ''}>{spotsText(next.left)}</span>
              </span>
              <ArrowIcon size={20} className="hero-next-arrow" />
            </button>
          )}
          </div>

          <div className="hero-actions hero-in" style={step(0.38)}>
            <button type="button" className="button button-primary button-large hero-book" onClick={() => onBook()}>
              {t('Reservar mi clase', 'Book my class')}
            </button>
            <button type="button" className="button button-glass button-large" onClick={() => scrollToSection('horarios')}>
              {t('Ver horarios', 'See schedule')}
            </button>
          </div>

          <div className="hero-links hero-in" style={step(0.44)}>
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
          </div>
        </div>

        <div className="hero-media">
          {/* La foto grande es la del grupo (nítida en cualquier pantalla); el video va chico al lado */}
          <figure className="hero-shot hero-shot-main hero-drop" style={step(0.2)}>
            <img
              className="hero-shot-media"
              src={asset('media/tribu-grupo-1200.jpg')}
              srcSet={`${asset('media/tribu-grupo-760.jpg')} 760w, ${asset('media/tribu-grupo-1200.jpg')} 1200w`}
              sizes="(max-width: 760px) 100vw, 40vw"
              alt={t(
                'Un grupo grande de Tribu sonriendo en el estudio, entre los trampolines, después de una clase',
                'A big Tribu group smiling in the studio among the trampolines after a class',
              )}
              width="1200"
              height="1600"
              fetchpriority="high"
            />
            <ul className="hero-photo-classes" aria-hidden="true">
              {cards.map((card) => (
                <li key={card.slug} className={`tone-${cardIcon(card)}`}>
                  <DisciplineIcon slug={cardIcon(card)} size={15} />
                  {card.name}
                </li>
              ))}
            </ul>
          </figure>
          <figure className="hero-shot hero-shot-side hero-drop" style={step(0.34)}>
            <HeroVideo still={prefersStill} />
          </figure>
          <p className="hero-sticker hero-drop" style={step(0.5)} aria-hidden="true">
            <strong>${price}</strong>
            <span>{t('con té y batido', 'tea and shake included')}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

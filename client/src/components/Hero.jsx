import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { localized, t } from '../lib/i18n.js';
import { scrollToSection } from '../lib/nav.js';
import { DisciplineIcon, PinIcon, TicketIcon } from './Icons.jsx';
import { splitAddress } from '../lib/links.js';
import { TribuMark } from './Logo.jsx';

const SIGN_ITEMS = localized(
  [
    { slug: 'cycling', label: 'Cycling' },
    { slug: 'jump', label: 'Jump' },
    { slug: 'pilates', label: 'Pilates' },
    { slug: 'barre', label: 'Barre' },
    { slug: 'boxing', label: 'Boxing' },
    { slug: 'hydration', label: 'Estación de hidratación' },
  ],
  [
    { slug: 'cycling', label: 'Cycling' },
    { slug: 'jump', label: 'Jump' },
    { slug: 'pilates', label: 'Pilates' },
    { slug: 'barre', label: 'Barre' },
    { slug: 'boxing', label: 'Boxing' },
    { slug: 'hydration', label: 'Hydration station' },
  ],
);

// El letrero se "enciende" al cargar, como la luz de fondo del letrero del estudio
let introPlayed = false;
const LIGHT_TIMING = { duration: 1.25, delay: 0.35, times: [0, 0.18, 0.3, 0.52, 0.66, 1], ease: 'linear' };

export default function Hero({ price = 20, address, onBook, onOpenPass, hasPass }) {
  const [street, city] = splitAddress(address);
  // La entrada con luces solo se ve la primera vez; al cambiar de idioma el inicio aparece al instante
  const [skipIntro] = useState(() => introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);
  const reduce = useReducedMotion() || skipIntro;
  const sectionRef = useRef(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const spring = { stiffness: 90, damping: 18, mass: 0.6 };
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-6, 6]), spring);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [5, -5]), spring);

  // Al bajar, el letrero se aleja y se apaga poco a poco
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });
  const innerScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);
  const innerOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const innerY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  // La flecha de "desliza" se va en cuanto empiezas a bajar, para no encimarse con los botones
  const cueOpacity = useTransform(scrollYProgress, [0, 0.08], [1, 0]);

  function handlePointerMove(event) {
    const box = sectionRef.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    // La luz sigue al mouse o al dedo
    sectionRef.current.style.setProperty('--spot-x', `${(x * 100).toFixed(1)}%`);
    sectionRef.current.style.setProperty('--spot-y', `${(y * 100).toFixed(1)}%`);
    if (!reduce && event.pointerType === 'mouse') {
      pointerX.set(x - 0.5);
      pointerY.set(y - 0.5);
    }
  }

  function handlePointerLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <section
      className="hero"
      id="inicio"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="hero-spot" aria-hidden="true" />
      <span className="hero-led hero-led-left" aria-hidden="true" />
      <span className="hero-led hero-led-right" aria-hidden="true" />

      <motion.div
        className="hero-inner"
        style={reduce ? undefined : { scale: innerScale, opacity: innerOpacity, y: innerY }}
      >
        <motion.div className="sign" style={{ rotateX, rotateY, transformPerspective: 1400 }}>
          <motion.div
            className="sign-halo"
            aria-hidden="true"
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={{ opacity: reduce ? 1 : [0, 0.85, 0.15, 1, 0.55, 1] }}
            transition={reduce ? { duration: 0 } : LIGHT_TIMING}
          />

          <motion.div
            className="sign-letters"
            initial={{ filter: reduce ? 'brightness(1)' : 'brightness(0.4)' }}
            animate={{
              filter: reduce
                ? 'brightness(1)'
                : ['brightness(0.4)', 'brightness(1.15)', 'brightness(0.55)', 'brightness(1.1)', 'brightness(0.8)', 'brightness(1)'],
            }}
            transition={reduce ? { duration: 0 } : LIGHT_TIMING}
          >
            <TribuMark className="sign-mark" gap="var(--sign-gap)" />
            <h1 className="sign-title">
              <span className="sign-name">Tribu</span>
              <span className="sign-sub">Fit Club</span>
            </h1>
          </motion.div>

          <motion.ul
            className="sign-icons"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: reduce ? 0 : 1.3 } } }}
          >
            {SIGN_ITEMS.map((item) => (
              <motion.li
                key={item.slug}
                className={`tone-${item.slug}`}
                variants={{ hidden: { opacity: 0, y: reduce ? 0 : 10 }, show: { opacity: 1, y: 0 } }}
              >
                <DisciplineIcon slug={item.slug} size={30} />
                <span>{item.label}</span>
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>

        <motion.div
          className="hero-copy"
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 1.3, duration: 0.7 }}
        >
          <p className="hero-tagline">{t('Tu momento de moverte empieza aquí.', 'Your time to move starts here.')}</p>
          <p className="hero-lead">
            {t(
              `Ven a sudar, reírte y salir sintiéndote increíble. Grupos pequeños, música que te prende y coaches que te echan porras de principio a fin. Por $${price} tu clase incluye té y batido de proteína.`,
              `Come sweat, laugh and leave feeling amazing. Small groups, music that fires you up and coaches cheering you on from start to finish. For $${price}, your class includes tea and a protein shake.`,
            )}
          </p>
          <div className="hero-actions">
            <button type="button" className="button button-light button-large" onClick={() => onBook()}>
              {t('Reservar mi clase', 'Book my class')}
            </button>
            <button type="button" className="button button-glass button-large" onClick={() => scrollToSection('horarios')}>
              {t('Ver horarios', 'See schedule')}
            </button>
          </div>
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
                {city && <span className="hero-where-city">, {city.replace(/\s*\d{5}$/, '').replace(/,\s*[A-Z]{2}$/, '')}</span>}
              </span>
            </a>
          )}
        </motion.div>
      </motion.div>

      <motion.button
        type="button"
        className="hero-scroll"
        onClick={() => scrollToSection('clases')}
        style={{ opacity: cueOpacity }}
      >
        <span className="hero-scroll-text">{t('Desliza y conoce las clases', 'Scroll to see the classes')}</span>
        <span className="hero-scroll-line" aria-hidden="true" />
      </motion.button>
    </section>
  );
}

import { motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '../lib/assets.js';
import { t } from '../lib/i18n.js';
import { prefersReducedMotion } from '../lib/nav.js';
import { RevealTitle } from './Effects.jsx';

// Mosaico: un video alto, dos cuadrados y la foto de grupo. Todo se ve junto, sin deslizar.
const CLIPS = [
  {
    id: 'clase-salon',
    area: 'a',
    caption: ['Al mismo ritmo', 'In sync'],
    label: ['Clase de jump: la coach marca los pasos al frente y el grupo la sigue en sus trampolines, con batidos en primer plano', 'Jump class: the coach leads the steps up front and the group follows on their trampolines, with shakes in the foreground'],
  },
  {
    id: 'clase-energia',
    area: 'b',
    caption: ['Luces y música', 'Lights and music'],
    label: ['Clase de jump con luces moradas: el coach salta al frente y el grupo lo sigue', 'Jump class under purple lights: the coach jumps up front and the group follows'],
  },
  {
    id: 'clase-tribu',
    area: 'c',
    caption: ['Salón lleno', 'Packed room'],
    label: ['Salón lleno con globos de corazón y decenas de personas saltando en sus trampolines', 'A packed room with heart balloons and dozens of people jumping on their trampolines'],
  },
];

const tileMotion = {
  hidden: { opacity: 0, scale: 0.94, y: 24 },
  show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.7, 0.2, 1] } },
};

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
    </svg>
  );
}

/** Video sin sonido que corre solo mientras se ve en pantalla y nadie lo pausó */
function Clip({ clip, paused, onBlocked }) {
  const videoRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (visible && !paused) {
      // Con ahorro de batería algunos teléfonos no dejan reproducir solos: queda la imagen fija
      video.play().catch(onBlocked);
    } else {
      video.pause();
    }
  }, [visible, paused, onBlocked]);

  return (
    <motion.figure className={`tile tile-${clip.area}`} variants={tileMotion}>
      <video
        ref={videoRef}
        className="tile-media"
        src={asset(`media/${clip.id}.mp4`)}
        poster={asset(`media/${clip.id}.jpg`)}
        muted
        loop
        playsInline
        preload="none"
        disablePictureInPicture
        aria-label={t(...clip.label)}
      />
      <figcaption className="tile-caption">{t(...clip.caption)}</figcaption>
    </motion.figure>
  );
}

export default function Vibe() {
  const [paused, setPaused] = useState(() => prefersReducedMotion());
  const onBlocked = useCallback((error) => {
    // Solo cuenta como bloqueo si el navegador no deja reproducir (no cuando se pausa a la mitad)
    if (error?.name === 'NotAllowedError') setPaused(true);
  }, []);

  return (
    <section className="band vibe" id="tribu" aria-labelledby="tribu-titulo">
      <div className="wrap">
        <div className="section-head section-head-row vibe-head">
          <div>
            <RevealTitle id="tribu-titulo">{t('Así se vive una clase', 'What a class feels like')}</RevealTitle>
            <p className="section-lead">
              {t(
                'Música a todo volumen, coaches que te contagian su energía y un salón entero saltando contigo. Llegas por el ejercicio y te quedas por la gente.',
                'Music turned all the way up, coaches whose energy is contagious and a whole room jumping with you. You come for the workout and stay for the people.',
              )}
            </p>
          </div>
          <button
            type="button"
            className="button button-ghost button-small vibe-toggle"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
            {paused ? t('Reproducir videos', 'Play videos') : t('Pausar videos', 'Pause videos')}
          </button>
        </div>

        <motion.div
          className="mosaic"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          variants={{ show: { transition: { staggerChildren: 0.09 } } }}
        >
          {CLIPS.map((clip) => (
            <Clip key={clip.id} clip={clip} paused={paused} onBlocked={onBlocked} />
          ))}

          <motion.figure className="tile tile-p" variants={tileMotion}>
            <img
              className="tile-media"
              src={asset('media/tribu-grupo-1200.jpg')}
              srcSet={`${asset('media/tribu-grupo-760.jpg')} 760w, ${asset('media/tribu-grupo-1200.jpg')} 1200w`}
              sizes="(max-width: 760px) 100vw, 760px"
              alt={t(
                'Un grupo grande de Tribu sonriendo en el estudio, entre los trampolines, al terminar una clase de jump',
                'A big Tribu group smiling in the studio among the trampolines after a jump class',
              )}
              loading="lazy"
              decoding="async"
            />
            <figcaption className="tile-caption tile-caption-photo">
              <strong>{t('Así terminamos cada clase', 'How every class ends')}</strong>
              <span>{t('Sudando, sonriendo y con ganas de volver.', 'Sweaty, smiling and ready to come back.')}</span>
            </figcaption>
          </motion.figure>
        </motion.div>
      </div>
    </section>
  );
}

import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { t } from '../lib/i18n.js';
import { TribuMark } from './Logo.jsx';

const phrases = () =>
  t(
    ['Suda', 'Sonríe', 'Respira', 'Brinca', 'Pedalea', 'Suelta el estrés', 'Vuelve por más', 'Muévete con tu tribu'],
    ['Sweat', 'Smile', 'Breathe', 'Jump', 'Ride', 'Let go of stress', 'Come back for more', 'Move with your tribe'],
  );

// Franja que corre despacio con frases para animarte a venir
export default function Motivation() {
  const PHRASES = phrases();
  const loop = [...PHRASES, ...PHRASES];
  const ref = useRef(null);
  const visible = useInView(ref, { amount: 0 });
  return (
    <div className={`marquee ${visible ? '' : 'is-paused'}`} ref={ref}>
      <p className="visually-hidden">{PHRASES.join(', ')}.</p>
      <div className="marquee-track" aria-hidden="true">
        {loop.map((phrase, index) => (
          <span key={`${phrase}-${index}`} className={`marquee-item ${index % 2 ? 'is-outline' : ''}`}>
            {phrase}
            <TribuMark className="marquee-mark" />
          </span>
        ))}
      </div>
    </div>
  );
}

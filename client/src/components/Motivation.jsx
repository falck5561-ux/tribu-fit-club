import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { TribuMark } from './Logo.jsx';

const PHRASES = ['Suda', 'Sonríe', 'Respira', 'Brinca', 'Pedalea', 'Suelta el estrés', 'Vuelve por más', 'Muévete con tu tribu'];

// Franja que corre despacio con frases para animarte a venir
export default function Motivation() {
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

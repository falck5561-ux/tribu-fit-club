import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { formatDateShort } from '../lib/dates.js';
import { TicketIcon } from './Icons.jsx';

// Botón fijo abajo en el teléfono para reservar desde cualquier parte de la página
export default function StickyCta({ price = 20, hidden, onBook, myPass, onOpenPass }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const hero = document.getElementById('inicio');
      const final = document.getElementById('final');
      const pastHero = hero ? window.scrollY > hero.offsetHeight * 0.75 : window.scrollY > 400;
      const atFinal = final ? final.getBoundingClientRect().top < window.innerHeight * 0.9 : false;
      setShow(pastHero && !atFinal);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.div
          className="sticky-cta"
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        >
          {myPass ? (
            <button type="button" className="sticky-pass" onClick={onOpenPass}>
              <TicketIcon size={20} />
              <span>
                <strong>Mi pase</strong>
                <span>
                  {myPass.result.discipline}, {formatDateShort(myPass.result.date)}
                </span>
              </span>
            </button>
          ) : (
            <p>
              <strong>${price} por clase</strong>
              <span>con té y batido incluidos</span>
            </p>
          )}
          <button type="button" className="button button-light" onClick={() => onBook()}>
            Reservar
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

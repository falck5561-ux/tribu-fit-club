import { useEffect, useState } from 'react';
import { formatDateShort, formatTime } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { passMoment } from '../lib/passes.js';
import { TicketIcon } from './Icons.jsx';

/** Qué dice el botón del pase según el momento de la clase y el pago */
function passLine(pass, now) {
  const moment = passMoment(pass, now);
  if (moment === 'live') return t('Tu clase está en curso', 'Your class is on now');
  if (pass.result.status === 'pendiente') return t('Falta tu pago: toca aquí', 'Payment due: tap here');
  if (moment === 'today') return t(`Hoy a las ${formatTime(pass.result.time)}`, `Today at ${formatTime(pass.result.time)}`);
  return `${pass.result.discipline}, ${formatDateShort(pass.result.date)}`;
}

// Botón fijo abajo en el teléfono para reservar desde cualquier parte de la página
export default function StickyCta({ price = 20, hidden, onBook, passes = [], now, onOpenPass }) {
  const [show, setShow] = useState(false);
  const next = passes[0];

  useEffect(() => {
    const onScroll = () => {
      // Aparece cuando el botón grande de "Reservar" del inicio ya no se ve
      const heroButton = document.querySelector('.hero-book');
      const final = document.getElementById('final');
      const pastHero = heroButton ? heroButton.getBoundingClientRect().bottom < 0 : window.scrollY > 400;
      const atFinal = final ? final.getBoundingClientRect().top < window.innerHeight * 0.9 : false;
      // El carrusel ya tiene su propio botón. Dejar libres las tarjetas y sus controles.
      const cards = document.getElementById('clases')?.getBoundingClientRect();
      const browsingClasses = cards && cards.top < window.innerHeight && cards.bottom > 72;
      setShow(pastHero && !atFinal && !browsingClasses);
    };
    onScroll();
    const observer = new ResizeObserver(onScroll);
    observer.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const due = next?.result.status === 'pendiente';
  const visible = show && !hidden;
  // Siempre está en la página; entra y sale deslizándose con CSS (sin que nada se quede a medias)
  return (
    <div className={`sticky-cta ${visible ? 'is-shown' : ''}`} aria-hidden={!visible} inert={visible ? undefined : ''}>
          {next ? (
            <button type="button" className={`sticky-pass ${due ? 'is-due' : ''}`} onClick={onOpenPass}>
              <TicketIcon size={20} />
              <span>
                <strong>{passes.length > 1 ? t(`Mis pases (${passes.length})`, `My passes (${passes.length})`) : t('Mi pase', 'My pass')}</strong>
                <span>{passLine(next, now)}</span>
              </span>
            </button>
          ) : (
            <p>
              <strong>{t(`$${price} por clase`, `$${price} per class`)}</strong>
              <span>{t('con té y batido incluidos', 'tea and shake included')}</span>
            </p>
          )}
          <button type="button" className="button button-light" onClick={() => onBook()}>
            {t('Reservar', 'Book')}
          </button>
    </div>
  );
}

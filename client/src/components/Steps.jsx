import { motion } from 'framer-motion';
import { t } from '../lib/i18n.js';
import { RevealTitle } from './Effects.jsx';
import { TicketIcon } from './Icons.jsx';

const STEP_TONES = ['cycling', 'jump', 'pilates', 'barre'];

export default function Steps({ price = 20, onBook, onOpenPass }) {
  const steps = t(
    [
      { title: 'Elige tu clase', text: 'Escoge el día y la hora que mejor te acomoden.' },
      { title: 'Escoge tus bebidas', text: 'Té frío o caliente y tu sabor favorito de batido.' },
      { title: `Paga $${price} por Zelle`, text: 'Al reservar te damos el código QR y el número para pagar en ese momento.' },
      { title: 'Toca «Ya pagué»', text: 'En tu pase, con la captura si quieres. En cuanto lo confirmamos, tu lugar es tuyo.' },
    ],
    [
      { title: 'Pick your class', text: 'Choose the day and time that work best for you.' },
      { title: 'Choose your drinks', text: 'Iced or hot tea and your favorite shake flavor.' },
      { title: `Pay $${price} via Zelle`, text: "When you book, we show you the QR code and number so you can pay right away." },
      { title: 'Tap "I\'ve paid"', text: 'On your pass, with the screenshot if you like. Once we confirm it, the spot is yours.' },
    ],
  );

  return (
    <section className="band band-alt" id="como-reservar" aria-labelledby="pasos-titulo">
      <div className="wrap">
        <div className="section-head section-head-row">
          <RevealTitle id="pasos-titulo">{t('Reservar es facilísimo', 'Booking is super easy')}</RevealTitle>
          <button type="button" className="button button-primary button-large" onClick={() => onBook()}>
            {t('Reservar mi clase', 'Book my class')}
          </button>
        </div>
        <motion.ol
          className="steps"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.35 }}
          variants={{ show: { transition: { staggerChildren: 0.15 } } }}
        >
          <motion.span
            className="steps-line"
            aria-hidden="true"
            variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 1.2, ease: [0.2, 0.7, 0.2, 1] } } }}
          />
          {steps.map((step, index) => (
            <motion.li
              key={step.title}
              className={`step tone-${STEP_TONES[index]}`}
              variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6 } } }}
            >
              <span className="step-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="step-text">
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </motion.li>
          ))}
        </motion.ol>
        <div className="steps-pass">
          <TicketIcon size={22} />
          <p>
            <strong>{t('¿Ya pagaste y cerraste la página?', 'Paid and closed the page?')}</strong>{' '}
            {t(
              'Abre «Mi pase» arriba, o búscalo con tu código y tu WhatsApp, y toca «Ya pagué» desde ahí.',
              'Open "My pass" at the top, or find it with your code and WhatsApp, and tap "I\'ve paid" from there.',
            )}
          </p>
          <button type="button" className="button button-ghost" onClick={onOpenPass}>
            {t('Ir a mi pase', 'Go to my pass')}
          </button>
        </div>
      </div>
    </section>
  );
}

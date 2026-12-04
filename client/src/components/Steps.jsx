import { motion } from 'framer-motion';
import { RevealTitle } from './Effects.jsx';

const STEP_TONES = ['cycling', 'jump', 'pilates', 'barre'];

export default function Steps({ price = 20, onBook }) {
  const steps = [
    { title: 'Elige tu clase', text: 'Escoge el día y la hora que mejor te acomoden.' },
    { title: 'Escoge tus bebidas', text: 'Té frío o caliente y tu sabor favorito de batido.' },
    { title: `Paga $${price} por Zelle`, text: 'Al reservar te damos el código QR y el número para pagar en ese momento.' },
    { title: 'Toca «Ya pagué»', text: 'En tu pase, con la captura si quieres. En cuanto lo confirmamos, tu lugar es tuyo.' },
  ];

  return (
    <section className="band band-alt" id="como-reservar" aria-labelledby="pasos-titulo">
      <div className="wrap">
        <div className="section-head section-head-row">
          <RevealTitle id="pasos-titulo">Reservar es facilísimo</RevealTitle>
          <button type="button" className="button button-primary button-large" onClick={() => onBook()}>
            Reservar mi clase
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
      </div>
    </section>
  );
}

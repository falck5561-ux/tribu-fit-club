import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { RevealTitle } from './Effects.jsx';

export default function Policies({ policies }) {
  const [open, setOpen] = useState(0);
  const pending = policies.filter((policy) => policy.confirmed === false).map((policy) => policy.q.replace(/[¿?]/g, ''));

  return (
    <section className="band" id="politicas" aria-labelledby="politicas-titulo">
      <div className="wrap policies">
        <div className="section-head">
          <RevealTitle id="politicas-titulo">Antes de tu primera clase</RevealTitle>
          <p className="section-lead">Todo lo que necesitas saber para llegar con confianza.</p>
          {pending.length > 0 && (
            <p className="sample-note">Respuestas propuestas, por confirmar con Tribu: {pending.join(', ').toLowerCase()}.</p>
          )}
        </div>

        <ul className="accordion">
          {policies.map((policy, index) => {
            const isOpen = open === index;
            return (
              <li key={policy.q} className={`accordion-item ${isOpen ? 'is-open' : ''}`}>
                <h3>
                  <button
                    type="button"
                    id={`politica-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={`politica-texto-${index}`}
                    onClick={() => setOpen(isOpen ? -1 : index)}
                  >
                    {policy.q}
                    <span className="accordion-sign" aria-hidden="true" />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`politica-texto-${index}`}
                      role="region"
                      aria-labelledby={`politica-${index}`}
                      className="accordion-body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
                    >
                      <p>{policy.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

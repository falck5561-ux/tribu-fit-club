import { useState } from 'react';
import { t } from '../lib/i18n.js';
import { RevealTitle } from './Effects.jsx';

export default function Policies({ policies }) {
  const [open, setOpen] = useState(0);

  return (
    <section className="band" id="politicas" aria-labelledby="politicas-titulo">
      <div className="wrap policies">
        <div className="section-head">
          <RevealTitle id="politicas-titulo">{t('Antes de tu primera clase', 'Before your first class')}</RevealTitle>
          <p className="section-lead">{t('Todo lo que necesitas saber para llegar con confianza.', 'Everything you need to know to walk in with confidence.')}</p>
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
                {/* Siempre está en la página; se abre con CSS (sin animación que pueda trabarse) */}
                <div
                  id={`politica-texto-${index}`}
                  role="region"
                  aria-labelledby={`politica-${index}`}
                  className="accordion-body"
                  hidden={!isOpen}
                >
                  <p>{policy.a}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

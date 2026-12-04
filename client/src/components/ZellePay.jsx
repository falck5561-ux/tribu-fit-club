import { useState } from 'react';
import { asset } from '../lib/assets.js';
import { CheckIcon, CopyIcon } from './Icons.jsx';

/** Paso Pago: código QR de Zelle, a nombre de quién va y el número con botón para copiar */
export default function ZellePay({ zelle = {}, amount = 20, code, headingLevel = 3, className = '' }) {
  const [copied, setCopied] = useState(false);
  const Heading = `h${headingLevel}`;
  const name = zelle.name || 'Tribu Fit Club';

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(zelle.contact.replace(/\D/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className={`zelle ${className}`} aria-label={`Paga $${amount} por Zelle`}>
      <Heading className="zelle-title">Paga ${amount} por Zelle</Heading>

      {zelle.qr && (
        <figure className="zelle-qr">
          <img src={asset(zelle.qr)} alt={`Código QR de Zelle para pagarle a ${name}`} width="184" height="184" />
          <figcaption>Escanéalo con la app de tu banco, en Zelle</figcaption>
        </figure>
      )}

      <dl className="zelle-data">
        <div>
          <dt>A nombre de</dt>
          <dd>{name}</dd>
        </div>
        {zelle.contact && (
          <div>
            <dt>Número de Zelle</dt>
            <dd className="zelle-number">
              <span>{zelle.contact}</span>
              <button type="button" className="zelle-copy" onClick={copyNumber}>
                {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
              </button>
            </dd>
          </div>
        )}
      </dl>

      <p className="zelle-note">
        {code ? (
          <>
            En la nota del pago escribe tu código <strong>{code}</strong>. Así sabemos que es tuyo.
          </>
        ) : (
          <>En la nota del pago escribe el código de tu reserva. Así sabemos que es tuyo.</>
        )}
      </p>
      {zelle.qr && zelle.contact && (
        <p className="zelle-tip">¿Pagas desde este mismo celular? Copia el número y pégalo en Zelle.</p>
      )}
      {!zelle.contact && <p className="sample-note">Teléfono de Zelle por confirmar.</p>}
    </section>
  );
}

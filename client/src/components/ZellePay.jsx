import { useState } from 'react';
import { asset } from '../lib/assets.js';
import { t } from '../lib/i18n.js';
import { CheckIcon, CopyIcon } from './Icons.jsx';

/** Paso Pago: código QR de Zelle, a nombre de quién va y el número con botón para copiar */
export default function ZellePay({ zelle = {}, amount = 20, code, headingLevel = 3, className = '' }) {
  const [copied, setCopied] = useState(false);
  const Heading = `h${headingLevel}`;
  const name = zelle.name || 'Tribu Fit Club';

  const isEmail = zelle.contact?.includes('@');

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(isEmail ? zelle.contact : zelle.contact.replace(/\D/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className={`zelle ${className}`} aria-label={t(`Paga $${amount} por Zelle`, `Pay $${amount} via Zelle`)}>
      <Heading className="zelle-title">{t(`Paga $${amount} por Zelle`, `Pay $${amount} via Zelle`)}</Heading>

      {zelle.qr && (
        <figure className="zelle-qr">
          <img
            src={asset(zelle.qr)}
            alt={t(`Código QR de Zelle para pagarle a ${name}`, `Zelle QR code to pay ${name}`)}
            width="184"
            height="184"
          />
          <figcaption>{t('Escanéalo con la app de tu banco, en Zelle', "Scan it in Zelle, in your bank's app")}</figcaption>
        </figure>
      )}

      <dl className="zelle-data">
        <div>
          <dt>{t('A nombre de', 'Send to')}</dt>
          <dd>{name}</dd>
        </div>
        {zelle.contact && (
          <div>
            <dt>{isEmail ? t('Correo de Zelle', 'Zelle email') : t('Número de Zelle', 'Zelle number')}</dt>
            <dd className="zelle-number">
              <span>{zelle.contact}</span>
              <button type="button" className="zelle-copy" onClick={copyNumber}>
                {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                <span aria-live="polite">{copied ? t('Copiado', 'Copied') : t('Copiar', 'Copy')}</span>
              </button>
            </dd>
          </div>
        )}
      </dl>

      <p className="zelle-note">
        {code ? (
          t(
            <>
              En la nota del pago escribe tu código <strong>{code}</strong>. Así sabemos que es tuyo.
            </>,
            <>
              Write your code <strong>{code}</strong> in the payment memo so we know it's yours.
            </>,
          )
        ) : (
          t(
            'En la nota del pago escribe el código de tu reserva. Así sabemos que es tuyo.',
            "Write your booking code in the payment memo so we know it's yours.",
          )
        )}
      </p>
      {zelle.qr && zelle.contact && (
        <p className="zelle-tip">
          {t('¿Pagas desde este celular? Copia el contacto y pégalo en Zelle.', 'Paying from this phone? Copy the contact and paste it into Zelle.')}
        </p>
      )}
    </section>
  );
}

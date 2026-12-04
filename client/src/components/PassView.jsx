import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { formatTime } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { passLink } from '../lib/links.js';
import { buildPassQrText } from '../lib/message.js';
import { flavorLabel, minutesUntil, passFromServer, passMoment } from '../lib/passes.js';
import { CheckIcon, ClockIcon, CopyIcon } from './Icons.jsx';
import PaymentReport from './PaymentReport.jsx';
import ReservationPass from './ReservationPass.jsx';
import ZellePay from './ZellePay.jsx';

export const passStatusLabel = (status) =>
  ({
    pendiente: t('Pago pendiente', 'Payment pending'),
    reportada: t('Pago por revisar', 'Payment in review'),
    pagada: t('Pagado', 'Paid'),
    cancelada: t('Cancelada', 'Canceled'),
    liberada: t('Lugar liberado', 'Spot released'),
  })[status] ?? t('Reservada', 'Booked');

function countdown(minutes) {
  if (minutes >= 90) return null;
  if (minutes <= 1) return t('Empieza en un momento.', 'Starts any minute.');
  return t(`Empieza en ${minutes} minutos.`, `Starts in ${minutes} minutes.`);
}

/** Aviso de arriba: hoy es la clase o está en curso */
function MomentBanner({ pass, now }) {
  const moment = passMoment(pass, now);
  if (moment === 'live') {
    return (
      <div className="pass-moment is-live" role="status">
        <span className="pass-moment-dot" aria-hidden="true" />
        <p>
          <strong>{t('Tu clase está en curso', 'Your class is happening now')}</strong>
          <span>{t('Muestra este pase al llegar.', 'Show this pass when you arrive.')}</span>
        </p>
      </div>
    );
  }
  if (moment === 'today') {
    const soon = countdown(minutesUntil(pass, now));
    return (
      <div className="pass-moment" role="status">
        <ClockIcon size={20} />
        <p>
          <strong>{t(`Hoy es tu clase, a las ${formatTime(pass.result.time)}`, `Your class is today at ${formatTime(pass.result.time)}`)}</strong>
          <span>{soon ?? t('Llega unos 10 minutos antes.', 'Try to arrive about 10 minutes early.')}</span>
        </p>
      </div>
    );
  }
  return null;
}

/** Enlace del pase para abrirlo en otro navegador o teléfono */
function SavePass({ code }) {
  const [copied, setCopied] = useState(false);
  const link = passLink(code);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    try {
      await navigator.share({ title: t('Mi pase de Tribu Fit Club', 'My Tribu Fit Club pass'), url: link });
    } catch {
      // La persona cerró el menú de compartir
    }
  }

  return (
    <section className="pass-save" aria-labelledby={`guardar-${code}`}>
      <h3 id={`guardar-${code}`}>{t('Guarda tu pase', 'Save your pass')}</h3>
      <p>
        {t(
          'Si cierras la página o cambias de navegador, este enlace te regresa a tu pase. Solo te pedirá tu WhatsApp.',
          "If you close the page or switch browsers, this link brings you back to your pass. It'll only ask for your WhatsApp.",
        )}
      </p>
      <div className="pass-save-actions">
        <button type="button" className="button button-ghost button-small" onClick={copy}>
          {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
          <span aria-live="polite">{copied ? t('Enlace copiado', 'Link copied') : t('Copiar enlace', 'Copy link')}</span>
        </button>
        {canShare && (
          <button type="button" className="button button-ghost button-small" onClick={share}>
            {t('Compartir', 'Share')}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Pase de una reserva con su pago. Si falta pagar, lo primero que se ve es cómo pagar y «Ya pagué»;
 * si ya pagó, lo primero es el pase. Al abrirlo pregunta al servidor el estado real.
 */
export default function PassView({ pass, config, now, fresh = false, onUpdate }) {
  const { result, person } = pass;
  const [status, setStatus] = useState(result.status ?? 'pendiente');
  const flavor = flavorLabel(config.flavors, result);
  const studio = config.studio ?? {};

  useEffect(() => setStatus(result.status ?? 'pendiente'), [result.code, result.status]);

  // El estado puede haber cambiado (pago confirmado, lugar liberado): se pregunta cada vez que se abre
  useEffect(() => {
    if (fresh || !person?.phone) return undefined;
    let alive = true;
    api
      .passStatus(result.code, person.phone)
      .then((data) => {
        if (!alive) return;
        const latest = passFromServer(data).result;
        setStatus(latest.status);
        onUpdate?.(result.code, { status: latest.status, duration: latest.duration, flavorId: latest.flavorId });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.code]);

  function handleStatus(next) {
    setStatus(next);
    onUpdate?.(result.code, { status: next });
  }

  const needsPayment = status === 'pendiente';
  const isOff = status === 'cancelada' || status === 'liberada';
  const payment = needsPayment ? (
    <section className="pay-first" aria-label={t('Pago', 'Payment')}>
      {!fresh && (
        <p className="pay-first-lead">
          <strong>{t('Te falta pagar para asegurar tu lugar.', 'Your spot is on hold until you pay.')}</strong>{' '}
          {t('Paga por Zelle y luego toca «Ya pagué».', 'Pay via Zelle, then tap "I\'ve paid".')}
        </p>
      )}
      <ZellePay className="pay-box" zelle={result.zelle ?? studio.zelle ?? {}} amount={result.priceUsd ?? studio.priceUsd ?? 20} code={result.code} />
      <PaymentReport
        code={result.code}
        phone={person.phone}
        status={status}
        onStatus={handleStatus}
        releaseHours={config.releaseHours ?? 0}
      />
    </section>
  ) : (
    <PaymentReport
      code={result.code}
      phone={person.phone}
      status={status}
      onStatus={handleStatus}
      whatsapp={result.whatsapp ?? studio.whatsapp}
    />
  );

  return (
    <div className="pass-view">
      {!fresh && <MomentBanner pass={pass} now={now} />}
      {(needsPayment || isOff) && payment}
      <ReservationPass
        reservation={result}
        person={person}
        qrText={buildPassQrText(result, person, flavor)}
        slug={pass.slug ?? 'jump'}
        place={studio.address}
        status={passStatusLabel(status)}
        flavor={flavor}
      />
      <p className="pass-hint">
        {t('Toma captura y muéstralo al llegar al estudio.', 'Take a screenshot and show it when you arrive.')}
      </p>
      {!needsPayment && !isOff && payment}
      <SavePass code={result.code} />
    </div>
  );
}

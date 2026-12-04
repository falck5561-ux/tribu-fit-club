import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { compressImage } from '../lib/image.js';
import { whatsappLink } from '../lib/links.js';
import { CheckIcon, ImageIcon } from './Icons.jsx';

/**
 * "Ya pagué": la clienta avisa que ya mandó el Zelle (con captura opcional).
 * La reserva queda "por revisar" hasta que la administradora la confirme en el panel.
 */
export default function PaymentReport({ code, phone, status, onStatus, releaseHours = 0, whatsapp }) {
  const fileRef = useRef(null);
  const [proof, setProof] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function pickFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setPreparing(true);
    try {
      setProof(await compressImage(file));
    } catch (imageError) {
      setError(imageError.message);
    } finally {
      setPreparing(false);
    }
  }

  async function send() {
    setSending(true);
    setError('');
    try {
      const result = await api.reportPayment(code, phone, proof);
      onStatus?.(result.status);
      setProof(null);
    } catch (requestError) {
      // Si el lugar ya se había liberado, el pase lo muestra
      if (requestError.status === 409 && /liberó|released/.test(requestError.message)) onStatus?.('liberada');
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  if (status === 'pagada') {
    return (
      <div className="report report-done" role="status">
        <span className="report-icon">
          <CheckIcon size={20} />
        </span>
        <p>
          {t(
            <>
              <strong>¡Pago confirmado!</strong> El lugar ya es tuyo. Prepárate para sudar y pasarla increíble.
            </>,
            <>
              <strong>Payment confirmed!</strong> The spot is yours. Get ready to sweat and have a blast.
            </>,
          )}
        </p>
      </div>
    );
  }

  if (status === 'cancelada' || status === 'liberada') {
    return (
      <div className="report report-off" role="status">
        <p>
          <strong>
            {status === 'liberada'
              ? t('Tu lugar se liberó.', 'Your spot was released.')
              : t('Esta reserva está cancelada.', 'This booking is canceled.')}
          </strong>{' '}
          {status === 'liberada'
            ? t(
                'No nos llegó el pago a tiempo. Si ya pagaste, escríbenos y te lo apartamos de nuevo.',
                "We didn't get your payment in time. If you already paid, message us and we'll hold it again.",
              )
            : t('Si fue un error, escríbenos y lo arreglamos.', "If that's a mistake, message us and we'll fix it.")}
        </p>
        {whatsapp && (
          <a
            className="button button-ghost button-small"
            href={whatsappLink(
              whatsapp,
              status === 'liberada'
                ? t(`¡Hola, Tribu! Mi reserva ${code} aparece como liberada.`, `Hi Tribu! My booking ${code} shows as released.`)
                : t(`¡Hola, Tribu! Mi reserva ${code} aparece como cancelada.`, `Hi Tribu! My booking ${code} shows as canceled.`),
            )}
            target="_blank"
            rel="noreferrer"
          >
            {t('Escribir por WhatsApp', 'Message us on WhatsApp')}
          </a>
        )}
      </div>
    );
  }

  const reported = status === 'reportada';
  return (
    <section className={`report ${reported ? 'is-reported' : ''}`} aria-labelledby="report-title">
      <h3 id="report-title">
        {reported ? t('¡Listo, recibimos tu aviso!', 'Got it, we received your notice!') : t('¿Ya pagaste?', 'Already paid?')}
      </h3>
      <p className="report-text">
        {reported
          ? t(
              'En cuanto veamos tu Zelle en el banco, tu pase cambia a «Pagado». Si nos mandas la captura, lo confirmamos más rápido.',
              'As soon as we see your Zelle in the bank, your pass changes to "Paid". Send us the screenshot and we\'ll confirm it faster.',
            )
          : t(
              `Toca «Ya pagué» para avisarnos. Si agregas la captura de tu Zelle, lo confirmamos más rápido.${
                releaseHours > 0 ? ` Si en ${releaseHours} horas no nos avisas, tu lugar se libera para alguien más.` : ''
              }`,
              `Tap "I've paid" to let us know. If you add your Zelle screenshot, we confirm it faster.${
                releaseHours > 0 ? ` If we don't hear from you within ${releaseHours} hours, your spot goes to someone else.` : ''
              }`,
            )}
      </p>

      <AnimatePresence>
        {proof && (
          <motion.figure className="report-proof" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <img src={proof} alt={t('Tu captura de pago', 'Your payment screenshot')} />
            <button type="button" className="text-button" onClick={() => setProof(null)}>
              {t('Quitar captura', 'Remove screenshot')}
            </button>
          </motion.figure>
        )}
      </AnimatePresence>

      <div className="report-actions">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        <button type="button" className="button button-ghost" disabled={preparing || sending} onClick={() => fileRef.current?.click()}>
          <ImageIcon size={18} />
          {preparing
            ? t('Preparando…', 'Preparing…')
            : proof
              ? t('Cambiar captura', 'Change screenshot')
              : t('Agregar captura', 'Add screenshot')}
        </button>
        {(!reported || proof) && (
          <button type="button" className="button button-primary" disabled={sending || preparing} onClick={send}>
            {sending ? t('Enviando…', 'Sending…') : reported ? t('Enviar captura', 'Send screenshot') : t('Ya pagué', "I've paid")}
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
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
      if (requestError.status === 409 && /liberó/.test(requestError.message)) onStatus?.('liberada');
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
          <strong>Pago confirmado.</strong> Tu lugar es oficialmente tuyo. ¡Nos vemos en clase!
        </p>
      </div>
    );
  }

  if (status === 'cancelada' || status === 'liberada') {
    return (
      <div className="report report-off" role="status">
        <p>
          <strong>{status === 'liberada' ? 'Tu lugar se liberó.' : 'Esta reserva está cancelada.'}</strong>{' '}
          {status === 'liberada'
            ? 'No nos llegó el pago a tiempo. Si ya pagaste, escríbenos y te lo apartamos de nuevo.'
            : 'Si fue un error, escríbenos y lo arreglamos.'}
        </p>
        {whatsapp && (
          <a
            className="button button-ghost button-small"
            href={whatsappLink(whatsapp, `¡Hola, Tribu! Mi reserva ${code} aparece como ${status === 'liberada' ? 'liberada' : 'cancelada'}.`)}
            target="_blank"
            rel="noreferrer"
          >
            Escribir por WhatsApp
          </a>
        )}
      </div>
    );
  }

  const reported = status === 'reportada';
  return (
    <section className={`report ${reported ? 'is-reported' : ''}`} aria-labelledby="report-title">
      <h3 id="report-title">{reported ? 'Recibimos tu aviso de pago' : '¿Ya pagaste?'}</h3>
      <p className="report-text">
        {reported
          ? 'En cuanto veamos tu Zelle en el banco, tu pase cambia a «Pagado». Si quieres, agrega la captura para revisarlo más rápido.'
          : `Avísanos aquí. Si agregas la captura de tu Zelle, lo confirmamos más rápido.${
              releaseHours > 0 ? ` Si en ${releaseHours} horas no nos avisas, tu lugar se libera para alguien más.` : ''
            }`}
      </p>

      <AnimatePresence>
        {proof && (
          <motion.figure className="report-proof" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <img src={proof} alt="Tu captura de pago" />
            <button type="button" className="text-button" onClick={() => setProof(null)}>
              Quitar captura
            </button>
          </motion.figure>
        )}
      </AnimatePresence>

      <div className="report-actions">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        <button type="button" className="button button-ghost" disabled={preparing || sending} onClick={() => fileRef.current?.click()}>
          <ImageIcon size={18} />
          {preparing ? 'Preparando…' : proof ? 'Cambiar captura' : 'Agregar captura'}
        </button>
        {(!reported || proof) && (
          <button type="button" className="button button-primary" disabled={sending || preparing} onClick={send}>
            {sending ? 'Enviando…' : reported ? 'Enviar captura' : 'Ya pagué'}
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

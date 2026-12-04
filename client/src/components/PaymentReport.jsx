import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { compressImage } from '../lib/image.js';
import { CheckIcon, ImageIcon } from './Icons.jsx';

/**
 * "Ya pagué": la clienta avisa que ya mandó el Zelle (con captura opcional).
 * La reserva queda "por revisar" hasta que la administradora la confirme en el panel.
 */
export default function PaymentReport({ code, phone, status, onStatus }) {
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

  const reported = status === 'reportada';
  return (
    <section className={`report ${reported ? 'is-reported' : ''}`} aria-labelledby="report-title">
      <h3 id="report-title">{reported ? 'Recibimos tu aviso de pago' : '¿Ya pagaste?'}</h3>
      <p className="report-text">
        {reported
          ? 'En cuanto veamos tu Zelle en el banco, tu pase cambia a «Pagado». Si quieres, agrega la captura para revisarlo más rápido.'
          : 'Avísanos aquí. Si agregas la captura de tu Zelle, lo confirmamos más rápido.'}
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

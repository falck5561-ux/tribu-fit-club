import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { formatDateLong, formatTime, todayISO } from '../../lib/dates.js';
import { whatsappLink } from '../../lib/links.js';
import { ChatIcon, CloseIcon, ImageIcon } from '../Icons.jsx';
import { classLabel, firstName, money, timeAgo } from './shared.jsx';

function confirmedMessage(row, price) {
  return [
    `¡Hola, ${firstName(row.fullName)}! Ya confirmamos tu pago de $${price}.`,
    `Tu clase: ${row.discipline}, ${formatDateLong(row.date)} a las ${formatTime(row.time)}.`,
    `Tu código es ${row.code}. ¡Nos vemos en clase!`,
  ].join('\n');
}

function reminderMessage(row, price, zelle) {
  return [
    `¡Hola, ${firstName(row.fullName)}! Te apartamos tu lugar en ${row.discipline}, ${formatDateLong(row.date)} a las ${formatTime(row.time)}.`,
    `Para confirmarlo, paga $${price} por Zelle${zelle?.contact ? ` al ${zelle.contact} (${zelle.name})` : ''} con tu código ${row.code} en la nota.`,
    '¡Te esperamos!',
  ].join('\n');
}

function ProofViewer({ token, row, onClose, onError }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let objectUrl = null;
    api.admin
      .proofUrl(token, row.id)
      .then((value) => {
        objectUrl = value;
        setUrl(value);
      })
      .catch((requestError) => {
        onError(requestError);
        onClose();
      });
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (objectUrl?.startsWith('blob:')) URL.revokeObjectURL(objectUrl);
    };
  }, [token, row.id, onClose, onError]);

  return (
    <motion.div className="proof-viewer" role="dialog" aria-modal="true" aria-label={`Captura de pago de ${row.fullName}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.figure initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(event) => event.stopPropagation()}>
        {url ? <img src={url} alt={`Captura del pago de ${row.fullName}`} /> : <p className="muted">Abriendo captura…</p>}
        <figcaption>
          {row.fullName}, {row.code}
        </figcaption>
        <button type="button" className="icon-button proof-close" onClick={onClose} aria-label="Cerrar captura">
          <CloseIcon size={20} />
        </button>
      </motion.figure>
    </motion.div>
  );
}

/** "en 5 h", "en 40 min" o "en cualquier momento" */
function releaseAt(createdAt, hours) {
  const minutes = Math.round((new Date(createdAt).getTime() + hours * 3600 * 1000 - Date.now()) / 60000);
  if (minutes <= 1) return 'en cualquier momento';
  if (minutes < 60) return `en ${minutes} min`;
  return `en ${Math.round(minutes / 60)} h`;
}

export default function PaymentsTab({ rows, token, patchRow, onError, config }) {
  const releaseHours = config?.releaseHours ?? 0;
  const [busyId, setBusyId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [justConfirmed, setJustConfirmed] = useState([]);
  const closeViewer = useCallback(() => setViewing(null), []);
  const price = config?.studio?.priceUsd ?? 20;
  const zelle = config?.studio?.zelle;
  const today = todayISO();

  const toReview = rows
    .filter((row) => row.status === 'reportada')
    .sort((a, b) => String(a.paidReportedAt).localeCompare(String(b.paidReportedAt)));
  const waiting = rows
    .filter((row) => row.status === 'pendiente' && row.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const confirmed = justConfirmed.map((id) => rows.find((row) => row.id === id)).filter(Boolean);

  async function setStatus(row, status) {
    setBusyId(row.id);
    try {
      const result = await api.admin.setStatus(token, row.id, status);
      patchRow(row.id, { status: result.status, paidConfirmedAt: result.paidConfirmedAt ?? null });
      if (status === 'pagada') setJustConfirmed((list) => [row.id, ...list.filter((id) => id !== row.id)]);
    } catch (requestError) {
      onError(requestError);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="payments" aria-label="Pagos">
      <div className="pay-summary">
        <p>
          <strong>{toReview.length}</strong> por revisar
        </p>
        <p>
          <strong>{waiting.length}</strong> esperando pago
        </p>
        <p>
          <strong>{money((toReview.length + waiting.length) * price)}</strong> por cobrar
        </p>
      </div>

      <h2 className="admin-h2">Por revisar</h2>
      <p className="muted admin-help">
        Dijeron «Ya pagué». Busca en tu banco el Zelle de {money(price)} con el código en la nota y confírmalo.
      </p>
      {toReview.length === 0 && <p className="admin-empty">No hay pagos por revisar. Cuando alguien toque «Ya pagué», aparece aquí.</p>}
      <ul className="pay-list">
        <AnimatePresence initial={false}>
          {toReview.map((row) => (
            <motion.li key={row.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="pay-card">
              <div className="pay-card-main">
                <strong>{row.fullName}</strong>
                <span>{classLabel(row)}</span>
                <span className="pay-meta">
                  <code>{row.code}</code>, dijo que pagó {timeAgo(row.paidReportedAt)}
                </span>
              </div>
              <div className="pay-card-actions">
                {row.hasProof ? (
                  <button type="button" className="button button-ghost button-small" onClick={() => setViewing(row)}>
                    <ImageIcon size={18} />
                    Ver captura
                  </button>
                ) : (
                  <span className="pay-noproof">Sin captura</span>
                )}
                <button type="button" className="button button-ghost button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pendiente')}>
                  No ha llegado
                </button>
                <button type="button" className="button button-primary button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pagada')}>
                  Confirmar pago
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {confirmed.length > 0 && (
        <>
          <h2 className="admin-h2">Confirmados ahora</h2>
          <ul className="pay-list">
            {confirmed.map((row) => (
              <li key={row.id} className="pay-card is-done">
                <div className="pay-card-main">
                  <strong>{row.fullName}</strong>
                  <span>{classLabel(row)}</span>
                </div>
                <div className="pay-card-actions">
                  {row.phone && (
                    <a className="button button-small button-whatsapp" href={whatsappLink(row.phone, confirmedMessage(row, price))} target="_blank" rel="noreferrer">
                      <ChatIcon size={18} />
                      Avisarle por WhatsApp
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="admin-h2">Esperando pago</h2>
      <p className="muted admin-help">
        Apartaron su lugar pero todavía no avisan que pagaron.
        {releaseHours > 0
          ? ` Si no pagan, su lugar se libera solo ${releaseHours} horas después de reservar (se cambia en Horarios).`
          : ' Los lugares sin pago no se liberan solos; puedes activarlo en Horarios.'}
      </p>
      {waiting.length === 0 && <p className="admin-empty">Nadie tiene pagos pendientes en las próximas clases.</p>}
      <ul className="pay-list">
        {waiting.map((row) => (
          <li key={row.id} className="pay-card">
            <div className="pay-card-main">
              <strong>{row.fullName}</strong>
              <span>{classLabel(row)}</span>
              <span className="pay-meta">
                <code>{row.code}</code>, reservó {timeAgo(row.createdAt)}
                {releaseHours > 0 && `, se libera ${releaseAt(row.updatedAt ?? row.createdAt, releaseHours)}`}
              </span>
            </div>
            <div className="pay-card-actions">
              {row.phone && (
                <a className="button button-ghost button-small" href={whatsappLink(row.phone, reminderMessage(row, price, zelle))} target="_blank" rel="noreferrer">
                  <ChatIcon size={18} />
                  Recordarle
                </a>
              )}
              <button type="button" className="button button-ghost button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'cancelada')}>
                Cancelar
              </button>
              <button type="button" className="button button-primary button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pagada')}>
                Marcar pagada
              </button>
            </div>
          </li>
        ))}
      </ul>

      <AnimatePresence>
        {viewing && <ProofViewer token={token} row={viewing} onClose={closeViewer} onError={onError} />}
      </AnimatePresence>
    </section>
  );
}

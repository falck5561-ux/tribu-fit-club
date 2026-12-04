import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { todayISO } from '../../lib/dates.js';
import { t } from '../../lib/i18n.js';
import { whatsappLink } from '../../lib/links.js';
import { buildPaymentConfirmed, buildPaymentReminder } from '../../lib/message.js';
import { ChatIcon, CloseIcon, ImageIcon } from '../Icons.jsx';
import { classLabel, money, timeAgo } from './shared.jsx';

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
    <motion.div
      className="proof-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={t(`Captura de pago de ${row.fullName}`, `Payment screenshot from ${row.fullName}`)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.figure initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(event) => event.stopPropagation()}>
        {url ? (
          <img src={url} alt={t(`Captura del pago de ${row.fullName}`, `Payment screenshot from ${row.fullName}`)} />
        ) : (
          <p className="muted">{t('Abriendo captura…', 'Opening screenshot…')}</p>
        )}
        <figcaption>
          {row.fullName}, {row.code}
        </figcaption>
        <button type="button" className="icon-button proof-close" onClick={onClose} aria-label={t('Cerrar captura', 'Close screenshot')}>
          <CloseIcon size={20} />
        </button>
      </motion.figure>
    </motion.div>
  );
}

/** "en 5 h", "en 40 min" o "en cualquier momento" */
function releaseAt(createdAt, hours) {
  const minutes = Math.round((new Date(createdAt).getTime() + hours * 3600 * 1000 - Date.now()) / 60000);
  if (minutes <= 1) return t('en cualquier momento', 'any minute now');
  if (minutes < 60) return t(`en ${minutes} min`, `in ${minutes} min`);
  return t(`en ${Math.round(minutes / 60)} h`, `in ${Math.round(minutes / 60)} h`);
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
    <section className="payments" aria-label={t('Pagos', 'Payments')}>
      <div className="pay-summary">
        <p>
          <strong>{toReview.length}</strong> {t('por revisar', 'to review')}
        </p>
        <p>
          <strong>{waiting.length}</strong> {t('esperando pago', 'awaiting payment')}
        </p>
        <p>
          <strong>{money((toReview.length + waiting.length) * price)}</strong> {t('por cobrar', 'to collect')}
        </p>
      </div>

      <h2 className="admin-h2">{t('Por revisar', 'To review')}</h2>
      <p className="muted admin-help">
        {t(
          `Dijeron «Ya pagué». Busca en tu banco el Zelle de ${money(price)} con el código en la nota y confírmalo.`,
          `They tapped "I've paid". Look for the ${money(price)} Zelle with the code in the memo in your bank and confirm it.`,
        )}
      </p>
      {toReview.length === 0 && (
        <p className="admin-empty">
          {t('No hay pagos por revisar. Cuando alguien toque «Ya pagué», aparece aquí.', 'No payments to review. When someone taps "I\'ve paid", it shows up here.')}
        </p>
      )}
      <ul className="pay-list">
        <AnimatePresence initial={false}>
          {toReview.map((row) => (
            <motion.li key={row.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="pay-card">
              <div className="pay-card-main">
                <strong>{row.fullName}</strong>
                <span>{classLabel(row)}</span>
                <span className="pay-meta">
                  <code>{row.code}</code>, {t('dijo que pagó', 'said they paid')} {timeAgo(row.paidReportedAt)}
                </span>
              </div>
              <div className="pay-card-actions">
                {row.hasProof ? (
                  <button type="button" className="button button-ghost button-small" onClick={() => setViewing(row)}>
                    <ImageIcon size={18} />
                    {t('Ver captura', 'See screenshot')}
                  </button>
                ) : (
                  <span className="pay-noproof">{t('Sin captura', 'No screenshot')}</span>
                )}
                <button type="button" className="button button-ghost button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pendiente')}>
                  {t('No ha llegado', 'Not received')}
                </button>
                <button type="button" className="button button-primary button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pagada')}>
                  {t('Confirmar pago', 'Confirm payment')}
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {confirmed.length > 0 && (
        <>
          <h2 className="admin-h2">{t('Confirmados ahora', 'Just confirmed')}</h2>
          <ul className="pay-list">
            {confirmed.map((row) => (
              <li key={row.id} className="pay-card is-done">
                <div className="pay-card-main">
                  <strong>{row.fullName}</strong>
                  <span>{classLabel(row)}</span>
                </div>
                <div className="pay-card-actions">
                  {row.phone && (
                    <a className="button button-small button-whatsapp" href={whatsappLink(row.phone, buildPaymentConfirmed(row, price))} target="_blank" rel="noreferrer">
                      <ChatIcon size={18} />
                      {t('Avisarle por WhatsApp', 'Tell them on WhatsApp')}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="admin-h2">{t('Esperando pago', 'Awaiting payment')}</h2>
      <p className="muted admin-help">
        {t('Apartaron su lugar pero todavía no avisan que pagaron.', "They're holding a spot but haven't told us they paid yet.")}
        {releaseHours > 0
          ? t(
              ` Si no pagan, su lugar se libera solo ${releaseHours} horas después de reservar (se cambia en Horarios).`,
              ` If they don't pay, the spot is released automatically ${releaseHours} hours after booking (change it in Schedule).`,
            )
          : t(' Los lugares sin pago no se liberan solos; puedes activarlo en Horarios.', " Unpaid spots aren't released automatically; you can turn that on in Schedule.")}
        {t(' «Recordarle» le manda el enlace a su pase para que toque «Ya pagué».', ' "Remind" sends them the link to their pass so they can tap "I\'ve paid".')}
      </p>
      {waiting.length === 0 && <p className="admin-empty">{t('Nadie tiene pagos pendientes en las próximas clases.', 'Nobody has pending payments for upcoming classes.')}</p>}
      <ul className="pay-list">
        {waiting.map((row) => (
          <li key={row.id} className="pay-card">
            <div className="pay-card-main">
              <strong>{row.fullName}</strong>
              <span>{classLabel(row)}</span>
              <span className="pay-meta">
                <code>{row.code}</code>, {t('reservó', 'booked')} {timeAgo(row.createdAt)}
                {releaseHours > 0 && t(`, se libera ${releaseAt(row.updatedAt ?? row.createdAt, releaseHours)}`, `, released ${releaseAt(row.updatedAt ?? row.createdAt, releaseHours)}`)}
                {row.lang === 'en' ? ', EN' : ''}
              </span>
            </div>
            <div className="pay-card-actions">
              {row.phone && (
                <a className="button button-ghost button-small" href={whatsappLink(row.phone, buildPaymentReminder(row, price, zelle))} target="_blank" rel="noreferrer">
                  <ChatIcon size={18} />
                  {t('Recordarle', 'Remind')}
                </a>
              )}
              <button type="button" className="button button-ghost button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'cancelada')}>
                {t('Cancelar', 'Cancel')}
              </button>
              <button type="button" className="button button-primary button-small" disabled={busyId === row.id} onClick={() => setStatus(row, 'pagada')}>
                {t('Marcar pagada', 'Mark paid')}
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

import { useState } from 'react';
import { t } from '../../lib/i18n.js';
import { contactValues } from '../../../../shared/page.mjs';
import { FormActions, ImageField, TextField, changedFields } from './PageFields.jsx';

function contactDraft(studio) {
  return {
    whatsapp: studio.whatsapp ? '+' + studio.whatsapp.replace(/\D/g, '') : '',
    address: studio.address ?? '',
    instagram: studio.instagram ?? '',
    hours: studio.hours ?? '',
    hoursEn: studio.hoursEn ?? '',
    zelleName: studio.zelle?.name ?? '',
    zelleContact: studio.zelle?.contact ?? '',
  };
}

export default function ContactEditor({ studio, saving, onSave }) {
  const [initial, setInitial] = useState(() => contactDraft(studio));
  const [form, setForm] = useState(initial);
  const [qr, setQr] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changes = changedFields(initial, form);
  const recipientChanged = 'zelleName' in changes || 'zelleContact' in changes;
  const currentQr = qr !== undefined ? qr : recipientChanged ? null : studio.zelle?.qr;
  const field = (key) => ({
    value: form[key],
    onChange: (e) => {
      setForm({ ...form, [key]: e.target.value });
      setError('');
    },
  });

  async function submit(event) {
    event.preventDefault();
    const values = qr === undefined ? changes : { ...changes, qr };
    try {
      contactValues(studio, values);
    } catch (err) {
      setError(err.messages ? t(err.messages.es, err.messages.en) : err.message);
      return;
    }
    const result = await onSave(values);
    if (result) {
      const next = contactDraft(result.studio);
      setInitial(next);
      setForm(next);
      setQr(undefined);
    }
  }

  return (
    <form className="page-form contact-editor" onSubmit={submit}>
      <h3>{t('Contacto del estudio', 'Studio contact')}</h3>
      <div className="contact-fields">
        <TextField
          label={t('WhatsApp del estudio', 'Studio WhatsApp')}
          type="tel"
          maxLength={32}
          placeholder="+1 720 555 0123"
          {...field('whatsapp')}
        />
        <TextField
          label={t('Usuario de Instagram', 'Instagram handle')}
          placeholder="@tribufitclub"
          maxLength={31}
          {...field('instagram')}
        />
        <TextField label={t('Dirección', 'Address')} maxLength={180} {...field('address')} />
        <TextField label={t('Horario del club', 'Club hours')} maxLength={180} {...field('hours')} />
        <TextField
          label={t('Horario en inglés', 'Hours in English')}
          maxLength={180}
          lang="en"
          {...field('hoursEn')}
        />
      </div>
      <h3>{t('Pagos por Zelle', 'Zelle payments')}</h3>
      <div className="contact-fields">
        <TextField
          label={t('Nombre de quien recibe el pago', 'Payment recipient name')}
          maxLength={100}
          {...field('zelleName')}
        />
        <TextField
          label={t('Teléfono o correo de Zelle', 'Zelle phone or email')}
          maxLength={120}
          {...field('zelleContact')}
        />
      </div>
      {recipientChanged && !currentQr && (
        <p className="muted" role="status">
          {t(
            'La página retirará el QR anterior al guardar. Puedes subir el del nuevo destinatario.',
            'Saving will remove the previous QR code. You can upload one for the new recipient.',
          )}
        </p>
      )}
      <ImageField
        qr
        label={t('Código QR de Zelle', 'Zelle QR code')}
        value={currentQr}
        onChange={setQr}
        onBusy={setBusy}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <FormActions
        saving={saving}
        disabled={busy || (!Object.keys(changes).length && qr === undefined)}
        label={t('Guardar contacto', 'Save contact')}
      />
    </form>
  );
}

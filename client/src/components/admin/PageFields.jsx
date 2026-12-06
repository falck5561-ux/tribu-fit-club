import { useId, useState } from 'react';
import { portraitSrc } from '../../lib/coaches.js';
import { t } from '../../lib/i18n.js';
import { compressPageImage } from '../../lib/image.js';

export function changedFields(previous, next) {
  if (!previous) return next;
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => JSON.stringify(previous[key]) !== JSON.stringify(value)),
  );
}

export function TextField({ label, area = false, ...props }) {
  const id = useId();
  const Input = area ? 'textarea' : 'input';
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} {...props} />
    </div>
  );
}

export function ImageField({ label, value, onChange, onBusy, qr = false, preset }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setError('');
    setBusy(true);
    onBusy(true);
    try {
      onChange(await compressPageImage(file, qr));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <div className="page-image-field">
      {value && <img className={qr ? 'qr-preview' : ''} src={portraitSrc(value)} alt={label} />}
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} disabled={busy} />
        {busy && <small role="status">{t('Preparando imagen…', 'Preparing image…')}</small>}
        {error && (
          <small className="form-error" role="alert">
            {error}
          </small>
        )}
        <div className="page-inline">
          {value && (
            <button type="button" className="text-button" disabled={busy} onClick={() => onChange(null)}>
              {t('Quitar imagen', 'Remove image')}
            </button>
          )}
          {preset && value !== preset && (
            <button type="button" className="text-button" disabled={busy} onClick={() => onChange(preset)}>
              {t('Recuperar foto con trampolín', 'Restore trampoline photo')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function FormActions({ saving, disabled, onCancel, label }) {
  return (
    <div className="slot-form-actions">
      <button type="submit" className="button button-primary" disabled={saving || disabled}>
        {saving ? t('Guardando…', 'Saving…') : label}
      </button>
      {onCancel && (
        <button type="button" className="button button-ghost" disabled={saving} onClick={onCancel}>
          {t('Cancelar', 'Cancel')}
        </button>
      )}
    </div>
  );
}

export function CoachForm({ profile, onSave, onCancel, saving }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [photo, setPhoto] = useState(profile?.photo ?? null);
  const [busy, setBusy] = useState(false);
  function submit(event) {
    event.preventDefault();
    const changes = changedFields(profile && { name: profile.name, image: profile.photo }, {
      name: name.trim(),
      image: photo,
    });
    onSave(profile?.name ?? null, changes, name.trim());
  }
  return (
    <form className="page-form" onSubmit={submit}>
      <h3>{profile ? t('Editar maestro', 'Edit coach') : t('Nuevo maestro', 'New coach')}</h3>
      <TextField
        label={t('Nombre del maestro', 'Coach name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        maxLength={40}
      />
      <ImageField
        label={t('Foto del maestro', 'Coach photo')}
        value={photo}
        onChange={setPhoto}
        onBusy={setBusy}
        preset={profile?.preset}
      />
      {profile?.photo && !photo && (
        <p className="muted">
          {t(
            'Las tarjetas que usaban esta foto mostrarán su dibujo.',
            'Cards using this photo will show their illustration.',
          )}
        </p>
      )}
      <FormActions
        saving={saving}
        disabled={busy || !name.trim()}
        onCancel={onCancel}
        label={t('Guardar maestro', 'Save coach')}
      />
    </form>
  );
}

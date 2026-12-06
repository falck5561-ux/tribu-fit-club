import { useState } from 'react';
import { CARD_ICONS } from '../../../../shared/page.mjs';
import { pick, t } from '../../lib/i18n.js';
import { listNames } from '../../lib/links.js';
import CardArtwork from '../CardArtwork.jsx';
import { DisciplineIcon } from '../Icons.jsx';
import { CoachForm, FormActions, TextField, changedFields } from './PageFields.jsx';

const empty = {
  name: '',
  summary: '',
  description: '',
  summaryEn: '',
  descriptionEn: '',
  capacity: 20,
  coaches: [],
  cardIcon: 'jump',
  photoCoach: null,
};

export function iconLabel(icon) {
  const names = {
    cycling: t('Bicicleta', 'Bicycle'),
    jump: t('Trampolín', 'Trampoline'),
    pilates: 'Pilates',
    barre: t('Bailarina', 'Dancer'),
    boxing: t('Guante', 'Glove'),
  };
  return names[icon];
}

function cardDraft(card) {
  return Object.fromEntries(Object.entries(empty).map(([field, fallback]) => [field, card?.[field] ?? fallback]));
}

export default function CardEditor({ original, profiles, saving, onSave, onCoach, onCancel }) {
  const [form, setForm] = useState(() => cardDraft(original));
  const [visual, setVisual] = useState(original?.photoCoach ? 'photo' : 'drawing');
  const [coachEditor, setCoachEditor] = useState(null);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const assigned = form.coaches.map((name) => profiles.find((item) => item.name === name)).filter(Boolean);
  const featured =
    assigned.find((item) => item.name === form.photoCoach) || assigned.find((item) => item.photo) || assigned[0];
  const photoCoach = visual === 'photo' && featured?.photo ? featured.name : null;
  const draft = { ...form, capacity: Number(form.capacity), photoCoach };
  const field = (key) => ({ value: form[key], onChange: (event) => update({ [key]: event.target.value }) });

  function toggle(name) {
    update({
      coaches: form.coaches.includes(name)
        ? form.coaches.filter((value) => value !== name)
        : [...form.coaches, name],
    });
  }

  if (coachEditor) {
    return (
      <CoachForm
        profile={coachEditor.profile}
        saving={saving}
        onCancel={() => setCoachEditor(null)}
        onSave={async (oldName, values, name) => {
          if (!(await onCoach(oldName, values))) return;
          setForm((current) => {
            const names = current.coaches.map((value) => (value === oldName ? name : value));
            return { ...current, coaches: names.includes(name) ? names : [...names, name], photoCoach: name };
          });
          setCoachEditor(null);
        }}
      />
    );
  }

  function submit(event) {
    event.preventDefault();
    if (visual === 'photo' && !photoCoach) return;
    const changes = changedFields(original && cardDraft(original), draft);
    onSave(original?.slug, changes);
  }

  return (
    <div className="card-workspace">
      <form className="page-form" onSubmit={submit}>
        <h3>{original ? t('Editar tarjeta', 'Edit card') : t('Nueva tarjeta', 'New card')}</h3>
        <TextField label={t('Nombre de la clase', 'Class name')} {...field('name')} maxLength={60} required />
        <TextField label={t('Frase corta', 'Short headline')} {...field('summary')} maxLength={180} required />
        <TextField
          label={t('Descripción', 'Description')}
          area
          rows={3}
          {...field('description')}
          maxLength={1600}
          required
        />
        <details className="page-details">
          <summary>{t('Textos en inglés', 'English text')}</summary>
          <p className="muted">
            {t('Si los dejas vacíos, se usa el texto en español.', 'Empty fields use the Spanish text.')}
          </p>
          <TextField
            label={t('Frase corta en inglés', 'English headline')}
            lang="en"
            {...field('summaryEn')}
            maxLength={180}
          />
          <TextField
            label={t('Descripción en inglés', 'English description')}
            lang="en"
            area
            rows={3}
            {...field('descriptionEn')}
            maxLength={1600}
          />
        </details>
        <TextField
          label={t('Cupo por clase', 'Spots per class')}
          type="number"
          min={1}
          max={200}
          step={1}
          required
          {...field('capacity')}
        />
        <fieldset className="editor-choices">
          <legend>{t('Maestros de la clase', 'Class coaches')}</legend>
          <div className="page-chips">
            {profiles.map(({ name }) => (
              <label key={name} className="choice-chip">
                <input
                  type="checkbox"
                  checked={form.coaches.includes(name)}
                  onChange={() => toggle(name)}
                  disabled={!form.coaches.includes(name) && form.coaches.length >= 10}
                />{' '}
                {name}
              </label>
            ))}
          </div>
          <button
            type="button"
            className="text-button"
            disabled={form.coaches.length >= 10}
            onClick={() => setCoachEditor({ profile: null })}
          >
            {t('Agregar maestro', 'Add coach')}
          </button>
        </fieldset>
        <p className="muted">
          {t(
            'Los horarios con un maestro o cupo propio usan los datos de ese horario.',
            'Time slots with a specific coach or capacity use their own settings.',
          )}
        </p>
        <fieldset className="editor-choices">
          <legend>{t('Qué mostrar en la tarjeta', 'Card artwork')}</legend>
          <div className="page-chips">
            <label className="choice-chip">
              <input
                type="radio"
                name="card-visual"
                checked={visual === 'drawing'}
                onChange={() => setVisual('drawing')}
              />{' '}
              {t('Dibujo animado', 'Animated drawing')}
            </label>
            <label className="choice-chip">
              <input
                type="radio"
                name="card-visual"
                checked={visual === 'photo'}
                onChange={() => setVisual('photo')}
              />{' '}
              {t('Foto del maestro', 'Coach photo')}
            </label>
          </div>
          {visual === 'photo' &&
            (assigned.length ? (
              <div className="field featured-picker">
                <label htmlFor="featured-coach">{t('Maestro en la foto', 'Featured coach')}</label>
                <select
                  id="featured-coach"
                  value={featured?.name ?? ''}
                  onChange={(e) => update({ photoCoach: e.target.value })}
                >
                  {assigned.map((profile) => (
                    <option key={profile.name}>{profile.name}</option>
                  ))}
                </select>
                <button type="button" className="text-button" onClick={() => setCoachEditor({ profile: featured })}>
                  {featured?.photo
                    ? t('Cambiar foto', 'Change photo')
                    : t('Subir foto del maestro', 'Upload coach photo')}
                </button>
              </div>
            ) : (
              <p className="muted">
                {t(
                  'Selecciona o agrega un maestro arriba para mostrar su foto.',
                  'Choose or add a coach above to show their photo.',
                )}
              </p>
            ))}
        </fieldset>
        <fieldset className="editor-choices">
          <legend>
            {visual === 'photo'
              ? t('Color e ícono de la clase', 'Class color and icon')
              : t('Elige el dibujo', 'Choose a drawing')}
          </legend>
          <div className="art-options">
            {CARD_ICONS.map((icon) => (
              <label key={icon} className={`art-option tone-${icon}`}>
                <input
                  type="radio"
                  name="card-icon"
                  checked={form.cardIcon === icon}
                  onChange={() => update({ cardIcon: icon })}
                />
                <DisciplineIcon slug={icon} size={30} />
                <span>{iconLabel(icon)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <FormActions
          saving={saving}
          disabled={visual === 'photo' && !photoCoach}
          onCancel={onCancel}
          label={original ? t('Guardar tarjeta', 'Save card') : t('Publicar tarjeta', 'Publish card')}
        />
      </form>

      <aside className="page-preview" aria-label={t('Vista previa', 'Preview')}>
        <h3>{t('Vista previa', 'Preview')}</h3>
        <article className={`preview-card tone-${form.cardIcon}`}>
          <CardArtwork discipline={draft} profiles={profiles} />
          <p className="class-card-kicker">{pick(draft, 'summary')}</p>
          <h4>{form.name || t('Nombre de la clase', 'Class name')}</h4>
          <p className="class-card-desc">{pick(draft, 'description')}</p>
          {form.coaches.length > 0 && (
            <p>
              {t('Con', 'With')} {listNames(form.coaches)}
            </p>
          )}
        </article>
      </aside>
    </div>
  );
}

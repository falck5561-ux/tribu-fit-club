import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { cardIcon, portraitSrc } from '../../lib/coaches.js';
import { t } from '../../lib/i18n.js';
import { listNames } from '../../lib/links.js';
import { DisciplineIcon } from '../Icons.jsx';
import CardEditor, { iconLabel } from './CardEditor.jsx';
import ContactEditor from './ContactEditor.jsx';
import { CoachForm } from './PageFields.jsx';

function Thumb({ icon, photo, name }) {
  return (
    <span className={`editor-thumb tone-${icon ?? 'jump'}`} aria-hidden="true">
      {photo ? (
        <img src={portraitSrc(photo)} alt="" loading="lazy" />
      ) : icon ? (
        <DisciplineIcon slug={icon} size={30} />
      ) : (
        name?.slice(0, 1)
      )}
    </span>
  );
}

function CardList({ data, saving, edit, move, visibility }) {
  const [confirm, setConfirm] = useState(null);
  const cards = data.cards.filter((card) => card.cardVisible);
  const removed = data.cards.filter((card) => !card.cardVisible);
  return (
    <>
      <div className="schedule-admin-head">
        <h2 className="admin-h2">{t('Tarjetas de clases', 'Class cards')}</h2>
        <button type="button" className="button button-primary" disabled={saving} onClick={() => edit({})}>
          {t('Nueva tarjeta', 'New card')}
        </button>
      </div>
      <p className="admin-help muted">
        {t('La portada muestra las tarjetas en este orden.', 'The homepage shows cards in this order.')}
      </p>
      <ol className="editor-list">
        {cards.map((card, index) => {
          const photo = data.profiles.find((p) => p.name === card.photoCoach)?.photo;
          return (
            <li key={card.slug} className="editor-row">
              <div className="editor-row-info">
                <Thumb icon={cardIcon(card)} photo={photo} />
                <div>
                  <strong>{card.name}</strong>
                  <small>
                    {photo
                      ? t(`Foto de ${card.photoCoach}`, `Photo of ${card.photoCoach}`)
                      : iconLabel(card.cardIcon)}
                    {card.coaches.length > 0 && ' · ' + listNames(card.coaches)}
                  </small>
                </div>
              </div>
              <div className="editor-row-actions">
                <button
                  type="button"
                  className="order-button"
                  aria-label={t(`Subir ${card.name}`, `Move ${card.name} up`)}
                  disabled={saving || !index}
                  onClick={() => move(card.slug, -1, cards[index - 1].slug)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="order-button"
                  aria-label={t(`Bajar ${card.name}`, `Move ${card.name} down`)}
                  disabled={saving || index === cards.length - 1}
                  onClick={() => move(card.slug, 1, cards[index + 1].slug)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  disabled={saving}
                  onClick={() => edit({ original: card })}
                >
                  {t('Editar', 'Edit')}
                </button>
                <button
                  type="button"
                  className="text-button"
                  disabled={saving}
                  onClick={() => setConfirm(card.slug)}
                >
                  {t('Eliminar', 'Remove')}
                </button>
              </div>
              {confirm === card.slug && (
                <div className="remove-card-note">
                  <p>
                    {t(
                      `¿Eliminar la tarjeta de ${card.name} de la portada? Los horarios y las reservas de esta clase siguen activos.`,
                      `Remove the ${card.name} card from the homepage? Its schedule and bookings stay active.`,
                    )}
                  </p>
                  <div className="page-inline">
                    <button
                      type="button"
                      className="button button-danger button-small"
                      disabled={saving}
                      onClick={async () => {
                        if (await visibility(card.slug, false)) setConfirm(null);
                      }}
                    >
                      {t('Eliminar tarjeta', 'Remove card')}
                    </button>
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      disabled={saving}
                      onClick={() => setConfirm(null)}
                    >
                      {t('Cancelar', 'Cancel')}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!cards.length && (
        <p className="admin-empty">
          {t('Todavía no hay tarjetas en la portada.', 'There are no cards on the homepage yet.')}
        </p>
      )}
      {removed.length > 0 && (
        <details className="page-details retired-cards">
          <summary>
            {t('Tarjetas retiradas', 'Removed cards')} ({removed.length})
          </summary>
          <ul className="editor-list">
            {removed.map((card) => (
              <li key={card.slug} className="editor-row">
                <strong>{card.name}</strong>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  disabled={saving}
                  onClick={() => visibility(card.slug, true)}
                >
                  {t('Restaurar tarjeta', 'Restore card')}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

export default function PageTab({ token, onError, onConfigChange, reload }) {
  const [data, setData] = useState(null);
  const [section, setSection] = useState('cards');
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const page = api.admin.page;

  const handleError = useCallback(
    (err) => {
      if (err.status === 401) onError(err);
      else setError(err.message);
    },
    [onError],
  );

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await page.load(token));
    } catch (err) {
      handleError(err);
    }
  }, [page, token, handleError]);
  useEffect(() => {
    load();
  }, [load]);

  async function run(work, success) {
    if (busy.current) return null;
    busy.current = true;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await work();
      setData(result);
      setMessage(success);
      await onConfigChange?.();
      return result;
    } catch (err) {
      handleError(err);
      return null;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function openEditor(value) {
    setEditor(value);
    setError('');
    setMessage('');
  }
  async function saveCoach(original, changes) {
    const result = await run(
      () => page.saveCoach(token, original, changes),
      t('Maestro guardado.', 'Coach saved.'),
    );
    if (result && original && changes.name) reload?.();
    return result;
  }

  return (
    <section className="site-editor" aria-label={t('Página web', 'Website')}>
      <nav className="page-sections" aria-label={t('Contenido de la página', 'Website content')}>
        {[
          ['cards', t('Tarjetas', 'Cards')],
          ['coaches', t('Maestros', 'Coaches')],
          ['contact', t('Contacto y pagos', 'Contact and payments')],
        ].map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-current={section === key ? 'page' : undefined}
            disabled={saving}
            onClick={() => {
              if (section !== key) {
                setSection(key);
                openEditor(null);
              }
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {message && (
        <p className="team-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <div className="page-feedback">
          <p className="form-error" role="alert">
            {error}
          </p>
          <button type="button" className="text-button" onClick={load}>
            {t('Actualizar lista', 'Refresh list')}
          </button>
        </div>
      )}
      {!data && !error && <p className="muted">{t('Cargando contenido…', 'Loading content…')}</p>}
      {data &&
        section === 'cards' &&
        (editor ? (
          <CardEditor
            original={editor.original}
            profiles={data.profiles}
            saving={saving}
            onCancel={() => openEditor(null)}
            onCoach={saveCoach}
            onSave={async (slug, changes) => {
              const result = await run(
                () => page.saveCard(token, slug, changes),
                slug
                  ? t('Tarjeta guardada.', 'Card saved.')
                  : t(
                      'Tarjeta publicada. Agrega un horario en Horarios para abrir las reservas.',
                      'Card published. Add a time slot under Schedule to open bookings.',
                    ),
              );
              if (result) {
                setEditor(null);
                reload?.();
              }
            }}
          />
        ) : (
          <CardList
            data={data}
            saving={saving}
            edit={openEditor}
            move={(slug, direction, neighbor) =>
              run(() => page.move(token, slug, direction, neighbor), t('Orden guardado.', 'Order saved.'))
            }
            visibility={(slug, visible) =>
              run(
                () => page.setVisible(token, slug, visible),
                visible
                  ? t('Tarjeta restaurada.', 'Card restored.')
                  : t('Tarjeta retirada de la portada.', 'Card removed from the homepage.'),
              )
            }
          />
        ))}
      {data &&
        section === 'coaches' &&
        (editor ? (
          <CoachForm
            profile={editor.profile}
            saving={saving}
            onCancel={() => openEditor(null)}
            onSave={async (original, changes) => {
              if (await saveCoach(original, changes)) setEditor(null);
            }}
          />
        ) : (
          <>
            <div className="schedule-admin-head">
              <h2 className="admin-h2">{t('Maestros', 'Coaches')}</h2>
              <button type="button" className="button button-primary" onClick={() => openEditor({})}>
                {t('Nuevo maestro', 'New coach')}
              </button>
            </div>
            <p className="admin-help muted">
              {t(
                'Estos nombres y fotos se pueden usar en varias clases. Los accesos al panel se gestionan en Equipo.',
                'Use these names and photos across classes. Manage panel accounts under Team.',
              )}
            </p>
            <ul className="editor-list">
              {data.profiles.map((profile) => (
                <li key={profile.name} className="editor-row">
                  <div className="editor-row-info">
                    <Thumb photo={profile.photo} name={profile.name} />
                    <div>
                      <strong>{profile.name}</strong>
                      <small>
                        {listNames(
                          data.cards.filter((card) => card.coaches.includes(profile.name)).map((card) => card.name),
                        ) || t('Sin clases asignadas', 'No classes assigned')}
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    onClick={() => openEditor({ profile })}
                  >
                    {t('Editar', 'Edit')}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ))}
      {data && section === 'contact' && (
        <ContactEditor
          studio={data.studio}
          saving={saving}
          onSave={(changes) =>
            run(() => page.saveContact(token, changes), t('Datos de contacto guardados.', 'Contact details saved.'))
          }
        />
      )}
    </section>
  );
}

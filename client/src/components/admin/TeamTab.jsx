import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { t } from '../../lib/i18n.js';

const EMPTY = { name: '', username: '', password: '', role: 'coach', coachName: '' };

export default function TeamTab({ token, staff: me, config, onError }) {
  const [team, setTeam] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Nombres de coach tal como aparecen en las clases
  const coachNames = useMemo(() => {
    const names = new Set();
    for (const discipline of config?.disciplines ?? []) discipline.coaches.forEach((name) => names.add(name));
    for (const slot of config?.slots ?? []) if (slot.coach) names.add(slot.coach);
    return [...names].sort((a, b) => a.localeCompare(b, 'es'));
  }, [config]);

  const load = useCallback(async () => {
    try {
      setTeam(await api.admin.staff.list(token));
    } catch (requestError) {
      onError(requestError);
    }
  }, [token, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const person = await api.admin.staff.create(token, { ...form, coachName: form.coachName || undefined });
      setTeam((list) => [...(list || []), person]);
      setMessage(
        t(
          `Listo: ${person.name} ya puede entrar con «${person.username}». Pásale su contraseña en persona o por WhatsApp.`,
          `Done: ${person.name} can now sign in as "${person.username}". Give them their password in person or on WhatsApp.`,
        ),
      );
      setForm(EMPTY);
    } catch (requestError) {
      onError(requestError);
    } finally {
      setSaving(false);
    }
  }

  async function change(person, changes, done) {
    try {
      const updated = await api.admin.staff.update(token, person.id, changes);
      setTeam((list) => list.map((item) => (item.id === person.id ? { ...item, ...updated } : item)));
      if (done) setMessage(done);
    } catch (requestError) {
      onError(requestError);
    }
  }

  return (
    <section className="team" aria-label={t('Equipo', 'Team')}>
      <p className="muted admin-help">
        {t(
          'Cada coach entra con su usuario y solo ve sus clases y su lista. Si alguien deja el estudio, desactívalo y pierde el acceso al momento.',
          'Each coach signs in with their own username and only sees their classes and lists. If someone leaves the studio, turn off their access and it stops right away.',
        )}
      </p>
      {message && (
        <p className="team-message" role="status">
          {message}
        </p>
      )}

      <ul className="team-list">
        {(team || []).map((person) => (
          <li key={person.id} className={person.active ? '' : 'is-off'}>
            <div className="team-person">
              <strong>{person.name}</strong>
              <span>
                {person.username.includes('@') ? person.username : `@${person.username}`},{' '}
                {person.role === 'admin' ? t('administradora', 'admin') : `coach${person.coachName ? ` (${person.coachName})` : ''}`}
                {!person.active && t(', sin acceso', ', no access')}
              </span>
            </div>
            <div className="team-actions">
              {resetFor === person.id ? (
                <form
                  className="team-reset"
                  onSubmit={(event) => {
                    event.preventDefault();
                    change(
                      person,
                      { password: newPassword },
                      t(`Nueva contraseña guardada para ${person.name}.`, `New password saved for ${person.name}.`),
                    ).then(() => {
                      setResetFor(null);
                      setNewPassword('');
                    });
                  }}
                >
                  <input
                    type="text"
                    aria-label={t(`Nueva contraseña para ${person.name}`, `New password for ${person.name}`)}
                    placeholder={t('Nueva contraseña', 'New password')}
                    autoComplete="new-password"
                    minLength={8}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                  <button type="submit" className="button button-primary button-small" disabled={newPassword.length < 8}>
                    {t('Guardar', 'Save')}
                  </button>
                  <button type="button" className="button button-ghost button-small" onClick={() => setResetFor(null)}>
                    {t('Cancelar', 'Cancel')}
                  </button>
                </form>
              ) : (
                <>
                  <button type="button" className="button button-ghost button-small" onClick={() => setResetFor(person.id)}>
                    {t('Cambiar contraseña', 'Change password')}
                  </button>
                  {person.id !== me.id && (
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() =>
                        change(
                          person,
                          { active: !person.active },
                          person.active
                            ? t(`${person.name} ya no puede entrar.`, `${person.name} can no longer sign in.`)
                            : t(`${person.name} puede entrar de nuevo.`, `${person.name} can sign in again.`),
                        )
                      }
                    >
                      {person.active ? t('Quitar acceso', 'Remove access') : t('Dar acceso', 'Give access')}
                    </button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form className="team-form" onSubmit={create}>
        <h2 className="admin-h2">{t('Agregar a alguien', 'Add someone')}</h2>
        <div className="team-grid">
          <div className="field">
            <label htmlFor="equipo-nombre">{t('Nombre', 'Name')}</label>
            <input id="equipo-nombre" value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="equipo-usuario">{t('Correo o usuario', 'Email or username')}</label>
            <input
              id="equipo-usuario"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="karina"
              value={form.username}
              onChange={(event) => update({ username: event.target.value.toLowerCase().replace(/\s/g, '') })}
            />
          </div>
          <div className="field">
            <label htmlFor="equipo-contrasena">{t('Contraseña (mínimo 8)', 'Password (at least 8)')}</label>
            <input
              id="equipo-contrasena"
              type="text"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update({ password: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="equipo-rol">{t('Rol', 'Role')}</label>
            <select id="equipo-rol" value={form.role} onChange={(event) => update({ role: event.target.value })}>
              <option value="coach">{t('Coach: ve sus clases y pasa lista', 'Coach: sees their classes and takes attendance')}</option>
              <option value="admin">{t('Administradora: ve todo y confirma pagos', 'Admin: sees everything and confirms payments')}</option>
            </select>
          </div>
          {form.role === 'coach' && (
            <div className="field">
              <label htmlFor="equipo-coach">{t('Nombre en las clases', 'Name on the classes')}</label>
              <select id="equipo-coach" value={form.coachName} onChange={(event) => update({ coachName: event.target.value })}>
                <option value="">{t('Elige uno', 'Choose one')}</option>
                {coachNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <button
          type="submit"
          className="button button-primary"
          disabled={saving || !form.name.trim() || form.username.length < 3 || form.password.length < 8 || (form.role === 'coach' && !form.coachName)}
        >
          {saving ? t('Guardando…', 'Saving…') : t('Agregar al equipo', 'Add to team')}
        </button>
      </form>
    </section>
  );
}

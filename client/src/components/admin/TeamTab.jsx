import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';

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
      setMessage(`Listo: ${person.name} ya puede entrar con «${person.username}». Pásale su contraseña en persona o por WhatsApp.`);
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
    <section className="team" aria-label="Equipo">
      <p className="muted admin-help">
        Cada coach entra con su usuario y solo ve sus clases y su lista. Si alguien deja el estudio, desactívalo y pierde el acceso al
        momento.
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
                {person.username.includes('@') ? person.username : `@${person.username}`}, {person.role === 'admin' ? 'administradora' : `coach${person.coachName ? ` (${person.coachName})` : ''}`}
                {!person.active && ', sin acceso'}
              </span>
            </div>
            <div className="team-actions">
              {resetFor === person.id ? (
                <form
                  className="team-reset"
                  onSubmit={(event) => {
                    event.preventDefault();
                    change(person, { password: newPassword }, `Nueva contraseña guardada para ${person.name}.`).then(() => {
                      setResetFor(null);
                      setNewPassword('');
                    });
                  }}
                >
                  <input
                    type="text"
                    aria-label={`Nueva contraseña para ${person.name}`}
                    placeholder="Nueva contraseña"
                    autoComplete="new-password"
                    minLength={8}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                  <button type="submit" className="button button-primary button-small" disabled={newPassword.length < 8}>
                    Guardar
                  </button>
                  <button type="button" className="button button-ghost button-small" onClick={() => setResetFor(null)}>
                    Cancelar
                  </button>
                </form>
              ) : (
                <>
                  <button type="button" className="button button-ghost button-small" onClick={() => setResetFor(person.id)}>
                    Cambiar contraseña
                  </button>
                  {person.id !== me.id && (
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() =>
                        change(person, { active: !person.active }, person.active ? `${person.name} ya no puede entrar.` : `${person.name} puede entrar de nuevo.`)
                      }
                    >
                      {person.active ? 'Quitar acceso' : 'Dar acceso'}
                    </button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form className="team-form" onSubmit={create}>
        <h2 className="admin-h2">Agregar a alguien</h2>
        <div className="team-grid">
          <div className="field">
            <label htmlFor="equipo-nombre">Nombre</label>
            <input id="equipo-nombre" value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="equipo-usuario">Correo o usuario</label>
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
            <label htmlFor="equipo-contrasena">Contraseña (mínimo 8)</label>
            <input
              id="equipo-contrasena"
              type="text"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update({ password: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="equipo-rol">Rol</label>
            <select id="equipo-rol" value={form.role} onChange={(event) => update({ role: event.target.value })}>
              <option value="coach">Coach: ve sus clases y pasa lista</option>
              <option value="admin">Administradora: ve todo y confirma pagos</option>
            </select>
          </div>
          {form.role === 'coach' && (
            <div className="field">
              <label htmlFor="equipo-coach">Nombre en las clases</label>
              <select id="equipo-coach" value={form.coachName} onChange={(event) => update({ coachName: event.target.value })}>
                <option value="">Elige uno</option>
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
          {saving ? 'Guardando…' : 'Agregar al equipo'}
        </button>
      </form>
    </section>
  );
}

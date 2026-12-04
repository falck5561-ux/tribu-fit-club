import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { DAY_NAMES, WEEK_ORDER, formatDateLong, formatTime, toISODate } from '../../lib/dates.js';
import { listNames } from '../../lib/links.js';

const WINDOW_OPTIONS = Array.from({ length: 30 }, (_, index) => index + 1);
const windowLabel = (days) =>
  days === 7 ? '7 días (1 semana)' : days === 14 ? '14 días (2 semanas)' : days === 21 ? '21 días (3 semanas)' : `${days} ${days === 1 ? 'día' : 'días'}`;
const releaseLabel = (hours) =>
  hours === 0 ? 'Nunca, los libero yo' : hours === 48 ? '48 horas (2 días)' : hours === 72 ? '72 horas (3 días)' : `${hours} horas`;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function SlotForm({ slot, disciplines, coachNames, saving, onSave, onCancel }) {
  const [form, setForm] = useState(() => ({
    weekday: slot?.weekday ?? 1,
    time: slot?.time ?? '18:00',
    discipline: slot?.discipline ?? disciplines[0]?.slug ?? '',
    coach: slot?.coach ?? '',
    capacity: slot?.capacity ?? '',
  }));
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const discipline = disciplines.find((item) => item.slug === form.discipline);
  const id = slot ? `horario-${slot.id}` : 'horario-nuevo';

  function submit(event) {
    event.preventDefault();
    onSave({
      weekday: Number(form.weekday),
      time: form.time,
      discipline: form.discipline,
      coach: form.coach.trim() || null,
      capacity: form.capacity === '' ? null : Number(form.capacity),
    });
  }

  return (
    <form className="slot-form" onSubmit={submit}>
      <div className="slot-form-grid">
        <div className="field">
          <label htmlFor={`${id}-dia`}>Día</label>
          <select id={`${id}-dia`} value={form.weekday} onChange={(event) => update({ weekday: event.target.value })}>
            {WEEK_ORDER.map((day) => (
              <option key={day} value={day}>
                {DAY_NAMES[day]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-hora`}>Hora</label>
          <input
            id={`${id}-hora`}
            type="time"
            step="300"
            required
            value={form.time}
            onChange={(event) => update({ time: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-clase`}>Clase</label>
          <select id={`${id}-clase`} value={form.discipline} onChange={(event) => update({ discipline: event.target.value })}>
            {disciplines.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-coach`}>Coach (opcional)</label>
          <input
            id={`${id}-coach`}
            list="coach-names"
            maxLength={60}
            placeholder={discipline?.coaches?.length ? `Si lo dejas vacío: ${listNames(discipline.coaches, 'o')}` : 'Nombre de la coach'}
            value={form.coach}
            onChange={(event) => update({ coach: event.target.value })}
          />
          <datalist id="coach-names">
            {coachNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor={`${id}-cupo`}>Cupo (opcional)</label>
          <input
            id={`${id}-cupo`}
            type="number"
            inputMode="numeric"
            min="1"
            max="200"
            placeholder={discipline ? `Si lo dejas vacío: ${discipline.capacity}` : ''}
            value={form.capacity}
            onChange={(event) => update({ capacity: event.target.value })}
          />
        </div>
      </div>
      <div className="slot-form-actions">
        <button type="submit" className="button button-primary" disabled={saving || !form.time || !form.discipline}>
          {saving ? 'Guardando…' : slot ? 'Guardar cambios' : 'Agregar horario'}
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function DisciplineRow({ discipline, saving, onSave }) {
  const [editing, setEditing] = useState(false);
  const [coaches, setCoaches] = useState(discipline.coaches.join(', '));
  const [capacity, setCapacity] = useState(String(discipline.capacity));

  useEffect(() => {
    setCoaches(discipline.coaches.join(', '));
    setCapacity(String(discipline.capacity));
  }, [discipline]);

  async function submit(event) {
    event.preventDefault();
    const names = coaches
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    const ok = await onSave(discipline.slug, { coaches: names, capacity: Number(capacity) });
    if (ok) setEditing(false);
  }

  return (
    <li className={`discipline-row tone-${discipline.slug}`}>
      {editing ? (
        <form className="discipline-form" onSubmit={submit}>
          <strong className="discipline-name">
            <span className="dot" aria-hidden="true" />
            {discipline.name}
          </strong>
          <div className="field">
            <label htmlFor={`coaches-${discipline.slug}`}>Coaches (separadas por coma)</label>
            <input
              id={`coaches-${discipline.slug}`}
              maxLength={200}
              placeholder="Karina, Katia"
              value={coaches}
              onChange={(event) => setCoaches(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`cupo-${discipline.slug}`}>Cupo por clase</label>
            <input
              id={`cupo-${discipline.slug}`}
              type="number"
              inputMode="numeric"
              min="1"
              max="200"
              required
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
            />
          </div>
          <div className="slot-form-actions">
            <button type="submit" className="button button-primary button-small" disabled={saving || !(Number(capacity) >= 1)}>
              Guardar
            </button>
            <button type="button" className="button button-ghost button-small" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <>
          <span className="discipline-info">
            <strong className="discipline-name">
              <span className="dot" aria-hidden="true" />
              {discipline.name}
            </strong>
            <span>
              {discipline.coaches.length ? `Con ${listNames(discipline.coaches)}` : 'Sin coach todavía'}, {discipline.capacity} lugares
            </span>
          </span>
          <button type="button" className="button button-ghost button-small" onClick={() => setEditing(true)}>
            Editar
          </button>
        </>
      )}
    </li>
  );
}

export default function ScheduleTab({ token, onError, onConfigChange, reload }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [booking, setBooking] = useState(null);

  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const result = await api.admin.schedule(token);
      setData(result);
      setBooking(result.booking);
    } catch (requestError) {
      if (requestError.status === 401) onError(requestError);
      else setLoadError(requestError.message);
    }
  }, [token, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const disciplines = data?.disciplines ?? [];
  const bySlug = useMemo(() => Object.fromEntries(disciplines.map((item) => [item.slug, item])), [disciplines]);
  const coachNames = useMemo(() => {
    const names = new Set();
    disciplines.forEach((item) => item.coaches.forEach((name) => names.add(name)));
    (data?.slots ?? []).forEach((slot) => slot.coach && names.add(slot.coach));
    return [...names].sort((a, b) => a.localeCompare(b, 'es'));
  }, [data, disciplines]);

  /** Corre un cambio, guarda la respuesta y avisa a la página para que muestre el horario nuevo */
  async function run(work, done) {
    setSaving(true);
    setMessage('');
    try {
      const result = await work();
      setData(result);
      setBooking(result.booking);
      setMessage(typeof done === 'function' ? done(result) : done);
      onConfigChange?.();
      return true;
    } catch (requestError) {
      onError(requestError);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveSlot(slot, values) {
    const ok = await run(
      () => (slot ? api.admin.updateSlot(token, slot.id, values) : api.admin.createSlot(token, values)),
      slot ? 'Horario actualizado. La página ya muestra el cambio.' : 'Horario agregado. Ya se puede reservar.',
    );
    if (ok) setEditing(null);
  }

  if (loadError) {
    return (
      <div className="admin-empty">
        <p>No se pudo abrir el horario: {loadError}</p>
        <p className="muted">
          Si acabas de subir una versión nueva, espera a que termine de publicarse y vuelve a intentar.
        </p>
        <button type="button" className="button button-ghost button-small" onClick={load}>
          Intentar otra vez
        </button>
      </div>
    );
  }
  if (!data) return <p className="muted">Cargando horario…</p>;

  const settingsChanged =
    booking && (booking.windowDays !== data.booking.windowDays || booking.releaseHours !== data.booking.releaseHours);
  const resetChanged =
    booking && (booking.resetEnabled !== data.booking.resetEnabled || booking.resetEveryDays !== data.booking.resetEveryDays);

  return (
    <section className="schedule-admin" aria-label="Horarios">
      {message && (
        <p className="team-message" role="status">
          {message}
        </p>
      )}

      <div className="schedule-admin-head">
        <h2 className="admin-h2">Horario de la semana</h2>
        {editing !== 'nuevo' && (
          <button type="button" className="button button-primary" onClick={() => setEditing('nuevo')}>
            Agregar clase al horario
          </button>
        )}
      </div>
      <p className="muted admin-help">
        Los cupos se reinician solos: cada fecha tiene sus propios lugares. Cuando pasa la clase del martes, el martes siguiente
        empieza con todos los lugares libres.
      </p>

      <AnimatePresence initial={false}>
        {editing === 'nuevo' && (
          <motion.div
            className="slot-card is-editing"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <SlotForm
              disciplines={disciplines}
              coachNames={coachNames}
              saving={saving}
              onSave={(values) => saveSlot(null, values)}
              onCancel={() => setEditing(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="week-list">
        {WEEK_ORDER.map((day) => {
          const slots = data.slots.filter((slot) => slot.weekday === day);
          if (!slots.length) return null;
          return (
            <div key={day} className="week-day">
              <h3>{DAY_NAMES[day]}</h3>
              <ul>
                {slots.map((slot) => {
                  const discipline = bySlug[slot.discipline];
                  const coach = slot.coach || (discipline?.coaches?.length ? listNames(discipline.coaches, 'o') : null);
                  const capacity = slot.capacity ?? discipline?.capacity;
                  return (
                    <li key={slot.id} className={`slot-card tone-${slot.discipline} ${slot.active ? '' : 'is-paused'}`}>
                      {editing === slot.id ? (
                        <SlotForm
                          slot={slot}
                          disciplines={disciplines}
                          coachNames={coachNames}
                          saving={saving}
                          onSave={(values) => saveSlot(slot, values)}
                          onCancel={() => setEditing(null)}
                        />
                      ) : (
                        <>
                          <div className="slot-main">
                            <span className="sched-time">{formatTime(slot.time)}</span>
                            <span className="sched-info">
                              <strong>
                                <span className="dot" aria-hidden="true" />
                                {discipline?.name ?? slot.discipline}
                                {!slot.active && <span className="slot-paused">Pausado</span>}
                              </strong>
                              <span>
                                {coach ? `Con ${coach}` : 'Sin coach'}, {capacity} lugares
                                {slot.upcoming > 0 && `, ${plural(slot.upcoming, 'reserva próxima', 'reservas próximas')}`}
                              </span>
                            </span>
                          </div>
                          {confirmDelete === slot.id ? (
                            <div className="slot-confirm" role="group" aria-label="Confirmar">
                              <span>
                                {slot.total > 0 ? '¿Quitar este horario? Su historial se guarda.' : '¿Quitar este horario?'}
                              </span>
                              <button
                                type="button"
                                className="button button-danger button-small"
                                disabled={saving}
                                onClick={async () => {
                                  const ok = await run(() => api.admin.deleteSlot(token, slot.id), 'Horario quitado.');
                                  if (ok) setConfirmDelete(null);
                                }}
                              >
                                Sí, quitar
                              </button>
                              <button type="button" className="button button-ghost button-small" onClick={() => setConfirmDelete(null)}>
                                No
                              </button>
                            </div>
                          ) : (
                            <div className="slot-actions">
                              <button type="button" className="button button-ghost button-small" onClick={() => setEditing(slot.id)}>
                                Editar
                              </button>
                              <button
                                type="button"
                                className="button button-ghost button-small"
                                disabled={saving}
                                onClick={() =>
                                  run(
                                    () => api.admin.updateSlot(token, slot.id, { active: !slot.active }),
                                    slot.active
                                      ? 'Horario pausado: ya no se puede reservar. Las reservas que ya había siguen en pie.'
                                      : 'Horario activo de nuevo.',
                                  )
                                }
                              >
                                {slot.active ? 'Pausar' : 'Activar'}
                              </button>
                              {slot.upcoming === 0 && (
                                <button type="button" className="button button-ghost button-small" onClick={() => setConfirmDelete(slot.id)}>
                                  Quitar
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        {data.slots.length === 0 && <p className="admin-empty">No hay horarios. Agrega el primero.</p>}
      </div>

      <h2 className="admin-h2">Clases</h2>
      <p className="muted admin-help">Las coaches y el cupo que se usan cuando un horario no dice otra cosa.</p>
      <ul className="discipline-list">
        {disciplines.map((discipline) => (
          <DisciplineRow
            key={discipline.slug}
            discipline={discipline}
            saving={saving}
            onSave={(slug, changes) => run(() => api.admin.updateDiscipline(token, slug, changes), `${discipline.name} actualizada.`)}
          />
        ))}
      </ul>

      <h2 className="admin-h2">Reinicio de cupos</h2>
      <div className="reset-card">
        <p className="muted reset-help">
          Cada fecha ya empieza con todos sus lugares. El reinicio, además, suelta los lugares de quienes reservaron y no
          pagaron. A quien ya pagó o tocó «Ya pagué» nunca se le quita su lugar.
        </p>

        <form
          className="reset-auto"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => api.admin.saveBookingSettings(token, { resetEnabled: booking.resetEnabled, resetEveryDays: booking.resetEveryDays }),
              booking.resetEnabled ? `Listo: los cupos se reinician solos cada ${plural(booking.resetEveryDays, 'día', 'días')}.` : 'Listo: el reinicio automático está apagado.',
            );
          }}
        >
          <label className="switch-row">
            <input
              type="checkbox"
              role="switch"
              checked={booking.resetEnabled}
              onChange={(event) => setBooking({ ...booking, resetEnabled: event.target.checked })}
            />
            <span className="switch" aria-hidden="true" />
            <span className="switch-text">
              <strong>Reiniciar automáticamente</strong>
              <small>{booking.resetEnabled ? `Encendido, cada ${plural(booking.resetEveryDays, 'día', 'días')}` : 'Apagado'}</small>
            </span>
          </label>
          <div className="field">
            <label htmlFor="ajuste-reinicio">Cada cuántos días</label>
            <select
              id="ajuste-reinicio"
              disabled={!booking.resetEnabled}
              value={booking.resetEveryDays}
              onChange={(event) => setBooking({ ...booking, resetEveryDays: Number(event.target.value) })}
            >
              {WINDOW_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  {windowLabel(days)}
                </option>
              ))}
            </select>
          </div>
          {data.booking.resetEnabled && data.booking.nextResetAt && !resetChanged && (
            <p className="reset-next">Próximo reinicio: {formatDateLong(toISODate(new Date(data.booking.nextResetAt)))}</p>
          )}
          <button type="submit" className="button button-primary" disabled={saving || !resetChanged}>
            Guardar
          </button>
        </form>

        <div className={`reset-now ${confirmRelease ? 'is-confirming' : ''}`}>
          {confirmRelease ? (
            <div role="alertdialog" aria-labelledby="reset-pregunta" aria-describedby="reset-detalle">
              <p id="reset-pregunta" className="reset-question">¿Segura que quieres reiniciar los cupos ahora?</p>
              <p id="reset-detalle" className="muted">
                Se liberan {plural(data.pendingUpcoming, 'lugar', 'lugares')} de personas que no han pagado ni avisado. Esto no
                se puede deshacer.
              </p>
              <div className="reset-buttons">
                <button
                  type="button"
                  className="button button-danger"
                  disabled={saving}
                  onClick={async () => {
                    const ok = await run(
                      () => api.admin.releaseUnpaid(token),
                      (result) =>
                        result.released === 0
                          ? 'Listo: no había lugares sin pagar.'
                          : `Listo: se ${result.released === 1 ? 'liberó 1 lugar' : `liberaron ${result.released} lugares`}.`,
                    );
                    if (ok) {
                      setConfirmRelease(false);
                      reload?.();
                    }
                  }}
                >
                  Sí, reiniciar cupos
                </button>
                <button type="button" className="button button-ghost" onClick={() => setConfirmRelease(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="muted">
                {data.pendingUpcoming > 0
                  ? `Ahora mismo hay ${plural(data.pendingUpcoming, 'lugar apartado', 'lugares apartados')} sin pago en las próximas clases.`
                  : 'Ahora mismo no hay lugares apartados sin pago.'}
              </p>
              <button type="button" className="button button-primary button-wide" disabled={saving} onClick={() => setConfirmRelease(true)}>
                Reiniciar cupos ahora
              </button>
            </>
          )}
        </div>
      </div>

      <h2 className="admin-h2">Reservas</h2>
      <form
        className="booking-settings"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => api.admin.saveBookingSettings(token, { windowDays: booking.windowDays, releaseHours: booking.releaseHours }),
            'Ajustes guardados.',
          );
        }}
      >
        <div className="field">
          <label htmlFor="ajuste-anticipacion">Se puede reservar con anticipación de</label>
          <select
            id="ajuste-anticipacion"
            value={booking.windowDays}
            onChange={(event) => setBooking({ ...booking, windowDays: Number(event.target.value) })}
          >
            {WINDOW_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {windowLabel(days)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ajuste-liberar">Si no pagan, liberar su lugar después de</label>
          <select
            id="ajuste-liberar"
            value={booking.releaseHours}
            onChange={(event) => setBooking({ ...booking, releaseHours: Number(event.target.value) })}
          >
            {data.releaseHourOptions.map((hours) => (
              <option key={hours} value={hours}>
                {releaseLabel(hours)}
              </option>
            ))}
          </select>
        </div>
        <p className="muted booking-settings-note">
          Las horas cuentan desde que la persona reserva. A quien ya avisó que pagó nunca se le quita su lugar.
        </p>
        <button type="submit" className="button button-primary" disabled={saving || !settingsChanged}>
          Guardar
        </button>
      </form>
    </section>
  );
}

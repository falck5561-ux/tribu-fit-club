import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { DAY_NAMES, WEEK_ORDER, formatDateLong, formatTime, toISODate } from '../../lib/dates.js';
import { t } from '../../lib/i18n.js';
import { listNames } from '../../lib/links.js';

const WINDOW_OPTIONS = Array.from({ length: 30 }, (_, index) => index + 1);
const windowLabel = (days) =>
  days === 7
    ? t('7 días (1 semana)', '7 days (1 week)')
    : days === 14
      ? t('14 días (2 semanas)', '14 days (2 weeks)')
      : days === 21
        ? t('21 días (3 semanas)', '21 days (3 weeks)')
        : days === 1
          ? t('1 día', '1 day')
          : t(`${days} días`, `${days} days`);
const releaseLabel = (hours) =>
  hours === 0
    ? t('Nunca, los libero yo', "Never, I'll release them myself")
    : hours === 48
      ? t('48 horas (2 días)', '48 hours (2 days)')
      : hours === 72
        ? t('72 horas (3 días)', '72 hours (3 days)')
        : t(`${hours} horas`, `${hours} hours`);

/** plural(3, ['lugar', 'lugares'], ['spot', 'spots']) → '3 lugares' / '3 spots' */
const plural = (count, es, en) => {
  const [one, many] = t(es, en);
  return `${count} ${count === 1 ? one : many}`;
};
const DAYS = [
  ['día', 'días'],
  ['day', 'days'],
];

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
          <label htmlFor={`${id}-dia`}>{t('Día', 'Day')}</label>
          <select id={`${id}-dia`} value={form.weekday} onChange={(event) => update({ weekday: event.target.value })}>
            {WEEK_ORDER.map((day) => (
              <option key={day} value={day}>
                {DAY_NAMES[day]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-hora`}>{t('Hora', 'Time')}</label>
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
          <label htmlFor={`${id}-clase`}>{t('Clase', 'Class')}</label>
          <select id={`${id}-clase`} value={form.discipline} onChange={(event) => update({ discipline: event.target.value })}>
            {disciplines.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-coach`}>{t('Coach (opcional)', 'Coach (optional)')}</label>
          <input
            id={`${id}-coach`}
            list="coach-names"
            maxLength={60}
            placeholder={
              discipline?.coaches?.length
                ? t(`Si lo dejas vacío: ${listNames(discipline.coaches, 'o')}`, `If left empty: ${listNames(discipline.coaches, 'o')}`)
                : t('Nombre de la coach', "Coach's name")
            }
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
          <label htmlFor={`${id}-cupo`}>{t('Cupo (opcional)', 'Spots (optional)')}</label>
          <input
            id={`${id}-cupo`}
            type="number"
            inputMode="numeric"
            min="1"
            max="200"
            placeholder={discipline ? t(`Si lo dejas vacío: ${discipline.capacity}`, `If left empty: ${discipline.capacity}`) : ''}
            value={form.capacity}
            onChange={(event) => update({ capacity: event.target.value })}
          />
        </div>
      </div>
      <div className="slot-form-actions">
        <button type="submit" className="button button-primary" disabled={saving || !form.time || !form.discipline}>
          {saving ? t('Guardando…', 'Saving…') : slot ? t('Guardar cambios', 'Save changes') : t('Agregar horario', 'Add time slot')}
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel} disabled={saving}>
          {t('Cancelar', 'Cancel')}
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
            <label htmlFor={`coaches-${discipline.slug}`}>{t('Coaches (separadas por coma)', 'Coaches (separated by commas)')}</label>
            <input
              id={`coaches-${discipline.slug}`}
              maxLength={200}
              placeholder="Karina, Katia"
              value={coaches}
              onChange={(event) => setCoaches(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`cupo-${discipline.slug}`}>{t('Cupo por clase', 'Spots per class')}</label>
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
              {t('Guardar', 'Save')}
            </button>
            <button type="button" className="button button-ghost button-small" onClick={() => setEditing(false)}>
              {t('Cancelar', 'Cancel')}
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
              {discipline.coaches.length
                ? t(`Con ${listNames(discipline.coaches)}`, `With ${listNames(discipline.coaches)}`)
                : t('Sin coach todavía', 'No coach yet')}
              , {plural(discipline.capacity, ['lugar', 'lugares'], ['spot', 'spots'])}
            </span>
          </span>
          <button type="button" className="button button-ghost button-small" onClick={() => setEditing(true)}>
            {t('Editar', 'Edit')}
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
      slot
        ? t('Horario actualizado. La página ya muestra el cambio.', 'Time slot updated. The website already shows the change.')
        : t('Horario agregado. Ya se puede reservar.', 'Time slot added. People can book it now.'),
    );
    if (ok) setEditing(null);
  }

  if (loadError) {
    return (
      <div className="admin-empty">
        <p>
          {t('No se pudo abrir el horario:', "Couldn't open the schedule:")} {loadError}
        </p>
        <p className="muted">
          {t(
            'Si acabas de subir una versión nueva, espera a que termine de publicarse y vuelve a intentar.',
            'If you just uploaded a new version, wait for it to finish publishing and try again.',
          )}
        </p>
        <button type="button" className="button button-ghost button-small" onClick={load}>
          {t('Intentar otra vez', 'Try again')}
        </button>
      </div>
    );
  }
  if (!data) return <p className="muted">{t('Cargando horario…', 'Loading schedule…')}</p>;

  const settingsChanged =
    booking && (booking.windowDays !== data.booking.windowDays || booking.releaseHours !== data.booking.releaseHours);
  const resetChanged =
    booking && (booking.resetEnabled !== data.booking.resetEnabled || booking.resetEveryDays !== data.booking.resetEveryDays);

  return (
    <section className="schedule-admin" aria-label={t('Horarios', 'Schedule')}>
      {message && (
        <p className="team-message" role="status">
          {message}
        </p>
      )}

      <div className="schedule-admin-head">
        <h2 className="admin-h2">{t('Horario de la semana', 'Weekly schedule')}</h2>
        {editing !== 'nuevo' && (
          <button type="button" className="button button-primary" onClick={() => setEditing('nuevo')}>
            {t('Agregar clase al horario', 'Add a class to the schedule')}
          </button>
        )}
      </div>
      <p className="muted admin-help">
        {t(
          'Los cupos se reinician solos: cada fecha tiene sus propios lugares. Cuando pasa la clase del martes, el martes siguiente empieza con todos los lugares libres.',
          "Spots reset on their own: every date has its own spots. Once Tuesday's class is over, next Tuesday starts with every spot open.",
        )}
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
                                {!slot.active && <span className="slot-paused">{t('Pausado', 'Paused')}</span>}
                              </strong>
                              <span>
                                {coach ? t(`Con ${coach}`, `With ${coach}`) : t('Sin coach', 'No coach')}, {plural(capacity, ['lugar', 'lugares'], ['spot', 'spots'])}
                                {slot.upcoming > 0 &&
                                  `, ${plural(slot.upcoming, ['reserva próxima', 'reservas próximas'], ['upcoming booking', 'upcoming bookings'])}`}
                              </span>
                            </span>
                          </div>
                          {confirmDelete === slot.id ? (
                            <div className="slot-confirm" role="group" aria-label={t('Confirmar', 'Confirm')}>
                              <span>
                                {slot.total > 0
                                  ? t('¿Quitar este horario? Su historial se guarda.', 'Remove this time slot? Its history is kept.')
                                  : t('¿Quitar este horario?', 'Remove this time slot?')}
                              </span>
                              <button
                                type="button"
                                className="button button-danger button-small"
                                disabled={saving}
                                onClick={async () => {
                                  const ok = await run(() => api.admin.deleteSlot(token, slot.id), t('Horario quitado.', 'Time slot removed.'));
                                  if (ok) setConfirmDelete(null);
                                }}
                              >
                                {t('Sí, quitar', 'Yes, remove')}
                              </button>
                              <button type="button" className="button button-ghost button-small" onClick={() => setConfirmDelete(null)}>
                                No
                              </button>
                            </div>
                          ) : (
                            <div className="slot-actions">
                              <button type="button" className="button button-ghost button-small" onClick={() => setEditing(slot.id)}>
                                {t('Editar', 'Edit')}
                              </button>
                              <button
                                type="button"
                                className="button button-ghost button-small"
                                disabled={saving}
                                onClick={() =>
                                  run(
                                    () => api.admin.updateSlot(token, slot.id, { active: !slot.active }),
                                    slot.active
                                      ? t(
                                          'Horario pausado: ya no se puede reservar. Las reservas que ya había siguen en pie.',
                                          'Time slot paused: nobody can book it now. Existing bookings stay as they are.',
                                        )
                                      : t('Horario activo de nuevo.', 'Time slot active again.'),
                                  )
                                }
                              >
                                {slot.active ? t('Pausar', 'Pause') : t('Activar', 'Activate')}
                              </button>
                              {slot.upcoming === 0 && (
                                <button type="button" className="button button-ghost button-small" onClick={() => setConfirmDelete(slot.id)}>
                                  {t('Quitar', 'Remove')}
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
        {data.slots.length === 0 && <p className="admin-empty">{t('No hay horarios. Agrega el primero.', 'No time slots yet. Add the first one.')}</p>}
      </div>

      <h2 className="admin-h2">{t('Clases', 'Classes')}</h2>
      <p className="muted admin-help">
        {t('Las coaches y el cupo que se usan cuando un horario no dice otra cosa.', "The coaches and spots used when a time slot doesn't say otherwise.")}
      </p>
      <ul className="discipline-list">
        {disciplines.map((discipline) => (
          <DisciplineRow
            key={discipline.slug}
            discipline={discipline}
            saving={saving}
            onSave={(slug, changes) =>
              run(() => api.admin.updateDiscipline(token, slug, changes), t(`${discipline.name} actualizada.`, `${discipline.name} updated.`))
            }
          />
        ))}
      </ul>

      <h2 className="admin-h2">{t('Reinicio de cupos', 'Spot reset')}</h2>
      <div className="reset-card">
        <p className="muted reset-help">
          {t(
            'Cada fecha ya empieza con todos sus lugares. El reinicio, además, suelta los lugares de quienes reservaron y no pagaron. A quien ya pagó o tocó «Ya pagué» nunca se le quita su lugar.',
            'Every date already starts with all its spots. The reset also frees the spots of people who booked and didn\'t pay. Anyone who paid or tapped "I\'ve paid" never loses their spot.',
          )}
        </p>

        <form
          className="reset-auto"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => api.admin.saveBookingSettings(token, { resetEnabled: booking.resetEnabled, resetEveryDays: booking.resetEveryDays }),
              booking.resetEnabled
                ? t(
                    `Listo: los cupos se reinician solos cada ${plural(booking.resetEveryDays, ...DAYS)}.`,
                    `Done: spots reset automatically every ${plural(booking.resetEveryDays, ...DAYS)}.`,
                  )
                : t('Listo: el reinicio automático está apagado.', 'Done: the automatic reset is off.'),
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
              <strong>{t('Reiniciar automáticamente', 'Reset automatically')}</strong>
              <small>
                {booking.resetEnabled
                  ? t(`Encendido, cada ${plural(booking.resetEveryDays, ...DAYS)}`, `On, every ${plural(booking.resetEveryDays, ...DAYS)}`)
                  : t('Apagado', 'Off')}
              </small>
            </span>
          </label>
          <div className="field">
            <label htmlFor="ajuste-reinicio">{t('Cada cuántos días', 'How often')}</label>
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
            <p className="reset-next">
              {t('Próximo reinicio:', 'Next reset:')} {formatDateLong(toISODate(new Date(data.booking.nextResetAt)))}
            </p>
          )}
          <button type="submit" className="button button-primary" disabled={saving || !resetChanged}>
            {t('Guardar', 'Save')}
          </button>
        </form>

        <div className={`reset-now ${confirmRelease ? 'is-confirming' : ''}`}>
          {confirmRelease ? (
            <div role="alertdialog" aria-labelledby="reset-pregunta" aria-describedby="reset-detalle">
              <p id="reset-pregunta" className="reset-question">
                {t('¿Segura que quieres reiniciar los cupos ahora?', 'Are you sure you want to reset the spots now?')}
              </p>
              <p id="reset-detalle" className="muted">
                {t(
                  `Se liberan ${plural(data.pendingUpcoming, ['lugar', 'lugares'], ['spot', 'spots'])} de personas que no han pagado ni avisado. Esto no se puede deshacer.`,
                  `This frees ${plural(data.pendingUpcoming, ['lugar', 'lugares'], ['spot', 'spots'])} held by people who haven't paid or told us they paid. It can't be undone.`,
                )}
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
                          ? t('Listo: no había lugares sin pagar.', 'Done: there were no unpaid spots.')
                          : result.released === 1
                            ? t('Listo: se liberó 1 lugar.', 'Done: 1 spot was freed.')
                            : t(`Listo: se liberaron ${result.released} lugares.`, `Done: ${result.released} spots were freed.`),
                    );
                    if (ok) {
                      setConfirmRelease(false);
                      reload?.();
                    }
                  }}
                >
                  {t('Sí, reiniciar cupos', 'Yes, reset spots')}
                </button>
                <button type="button" className="button button-ghost" onClick={() => setConfirmRelease(false)}>
                  {t('Cancelar', 'Cancel')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="muted">
                {data.pendingUpcoming > 0
                  ? t(
                      `Ahora mismo hay ${plural(data.pendingUpcoming, ['lugar apartado', 'lugares apartados'], ['held spot', 'held spots'])} sin pago en las próximas clases.`,
                      `Right now there ${data.pendingUpcoming === 1 ? 'is' : 'are'} ${plural(data.pendingUpcoming, ['lugar apartado', 'lugares apartados'], ['held spot', 'held spots'])} without payment in upcoming classes.`,
                    )
                  : t('Ahora mismo no hay lugares apartados sin pago.', 'Right now there are no unpaid held spots.')}
              </p>
              <button type="button" className="button button-primary button-wide" disabled={saving} onClick={() => setConfirmRelease(true)}>
                {t('Reiniciar cupos ahora', 'Reset spots now')}
              </button>
            </>
          )}
        </div>
      </div>

      <h2 className="admin-h2">{t('Reservas', 'Bookings')}</h2>
      <form
        className="booking-settings"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => api.admin.saveBookingSettings(token, { windowDays: booking.windowDays, releaseHours: booking.releaseHours }),
            t('Ajustes guardados.', 'Settings saved.'),
          );
        }}
      >
        <div className="field">
          <label htmlFor="ajuste-anticipacion">{t('Se puede reservar con anticipación de', 'People can book up to')}</label>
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
          <label htmlFor="ajuste-liberar">{t('Si no pagan, liberar su lugar después de', "If they don't pay, release the spot after")}</label>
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
          {t(
            'Las horas cuentan desde que la persona reserva. A quien ya avisó que pagó nunca se le quita su lugar.',
            'Hours count from when the person books. Anyone who told us they paid never loses their spot.',
          )}
        </p>
        <button type="submit" className="button button-primary" disabled={saving || !settingsChanged}>
          {t('Guardar', 'Save')}
        </button>
      </form>
    </section>
  );
}

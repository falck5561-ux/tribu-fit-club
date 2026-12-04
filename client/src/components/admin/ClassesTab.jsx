import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { addDaysISO, formatDateShort, formatTime, parseISO, todayISO } from '../../lib/dates.js';
import { pick, t } from '../../lib/i18n.js';
import { listNames, whatsappLink } from '../../lib/links.js';
import { buildClassReminder } from '../../lib/message.js';
import { downloadPdf } from '../../lib/pdf.js';
import { attendancePdf, pdfName } from '../../lib/reports.js';
import { ChatIcon, CheckIcon, DownloadIcon } from '../Icons.jsx';
import { StatusBadge, flavorName, fold } from './shared.jsx';

// Cuántos días hacia adelante se ven las clases aunque todavía no tengan reservas
const CLASS_HORIZON_DAYS = 14;

function teaches(staff, slot, discipline) {
  if (staff.role === 'admin') return true;
  return slot.coach ? slot.coach === staff.coachName : (discipline?.coaches ?? []).includes(staff.coachName);
}

function groupClasses(rows, config, staff) {
  const map = new Map();
  for (const row of rows) {
    const key = `${row.date}|${row.slotId}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        slotId: row.slotId,
        date: row.date,
        time: row.time,
        discipline: row.discipline,
        slug: row.disciplineSlug,
        coach: row.coach,
        capacity: row.capacity,
        people: [],
      });
    }
    map.get(key).people.push(row);
  }
  // Las próximas clases del horario aparecen aunque nadie haya reservado, para pasar lista o agregar a alguien
  const today = todayISO();
  for (const slot of config?.slots ?? []) {
    const discipline = config.disciplines.find((item) => item.slug === slot.discipline);
    if (!teaches(staff, slot, discipline)) continue;
    for (let ahead = 0; ahead <= CLASS_HORIZON_DAYS; ahead += 1) {
      const date = addDaysISO(today, ahead);
      if (parseISO(date).getDay() !== slot.weekday) continue;
      const key = `${date}|${slot.id}`;
      if (map.has(key)) continue;
      map.set(key, {
        key,
        slotId: slot.id,
        date,
        time: slot.time,
        discipline: discipline?.name ?? slot.discipline,
        slug: slot.discipline,
        coach: slot.coach || listNames(discipline?.coaches ?? [], 'o'),
        capacity: slot.capacity,
        people: [],
      });
    }
  }
  return [...map.values()].map((group) => {
    const active = group.people.filter((row) => row.status !== 'cancelada');
    return {
      ...group,
      active,
      paid: active.filter((row) => row.status === 'pagada').length,
      arrived: active.filter((row) => row.checkedInAt).length,
    };
  });
}

function reminderText(row, group, address, price) {
  const today = todayISO();
  const when = group.date === today ? 'today' : group.date === addDaysISO(today, 1) ? 'tomorrow' : null;
  return buildClassReminder({ ...row, date: group.date, time: group.time, discipline: group.discipline }, { when, address, price });
}

const EMPTY_PERSON = { fullName: '', phone: '', tea: 'frio', flavorId: '', paid: true };

function AddPerson({ group, token, flavors, addRow, onError, onDone }) {
  const [form, setForm] = useState(EMPTY_PERSON);
  const [saving, setSaving] = useState(false);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const id = `agregar-${group.key.replace('|', '-')}`;

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const row = await api.admin.addReservation(token, {
        slotId: group.slotId,
        date: group.date,
        fullName: form.fullName,
        phone: form.phone,
        tea: form.tea,
        flavorId: Number(form.flavorId),
        paid: form.paid,
      });
      addRow(row);
      setForm(EMPTY_PERSON);
      onDone(
        row.status === 'pagada'
          ? t(`${row.fullName} quedó en la lista como pagada.`, `${row.fullName} was added to the list as paid.`)
          : t(`${row.fullName} quedó en la lista.`, `${row.fullName} was added to the list.`),
      );
    } catch (requestError) {
      onError(requestError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="add-person" onSubmit={submit}>
      <div className="add-person-grid">
        <div className="field">
          <label htmlFor={`${id}-nombre`}>{t('Nombre', 'Name')}</label>
          <input
            id={`${id}-nombre`}
            autoComplete="off"
            maxLength={60}
            required
            value={form.fullName}
            onChange={(event) => update({ fullName: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-tel`}>WhatsApp</label>
          <input
            id={`${id}-tel`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="720 555 0142"
            required
            value={form.phone}
            onChange={(event) => update({ phone: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-te`}>{t('Té', 'Tea')}</label>
          <select id={`${id}-te`} value={form.tea} onChange={(event) => update({ tea: event.target.value })}>
            <option value="frio">{t('Frío', 'Iced')}</option>
            <option value="caliente">{t('Caliente', 'Hot')}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-sabor`}>{t('Batido', 'Shake')}</label>
          <select id={`${id}-sabor`} required value={form.flavorId} onChange={(event) => update({ flavorId: event.target.value })}>
            <option value="">{t('Elige un sabor', 'Choose a flavor')}</option>
            {flavors.map((flavor) => (
              <option key={flavor.id} value={flavor.id}>
                {pick(flavor, 'name')}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="add-person-paid">
        <input type="checkbox" checked={form.paid} onChange={(event) => update({ paid: event.target.checked })} />
        {t('Ya pagó', 'Already paid')}
      </label>
      <button type="submit" className="button button-primary button-small" disabled={saving || !form.fullName.trim() || !form.phone || !form.flavorId}>
        {saving ? t('Agregando…', 'Adding…') : t('Agregar a la clase', 'Add to class')}
      </button>
    </form>
  );
}

function Roster({ group, token, staff, patchRow, addRow, onError, config }) {
  const address = config?.studio?.address;
  const price = config?.studio?.priceUsd ?? 20;
  const isAdmin = staff.role === 'admin';
  const isUpcoming = group.date >= todayISO();
  const full = group.active.length >= group.capacity;
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const term = fold(search.trim());
  const people = [...group.active]
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
    .filter((row) => !term || fold(row.fullName).includes(term) || row.code.toLowerCase().includes(term));

  async function toggle(row) {
    setBusyId(row.id);
    try {
      const result = await api.admin.checkIn(token, row.id, !row.checkedInAt);
      patchRow(row.id, { checkedInAt: result.checkedInAt });
    } catch (requestError) {
      onError(requestError);
    } finally {
      setBusyId(null);
    }
  }

  function download() {
    const doc = attendancePdf(
      { discipline: group.discipline, date: group.date, time: group.time, coach: group.coach, capacity: group.capacity },
      group.active,
      { address },
    );
    downloadPdf(doc, pdfName(t(`Lista ${group.discipline}`, `${group.discipline} list`), group.date), {
      title: t(`Lista de asistencia ${group.discipline}`, `${group.discipline} attendance list`),
    });
  }

  return (
    <div className="roster">
      {note && (
        <p className="team-message" role="status">
          {note}
        </p>
      )}
      <div className="roster-tools">
        {group.active.length > 6 && (
          <input
            type="search"
            className="roster-search"
            placeholder={t('Buscar nombre o código', 'Search name or code')}
            aria-label={t('Buscar en la lista', 'Search the list')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
        <button type="button" className="button button-ghost button-small" onClick={download} disabled={group.active.length === 0}>
          <DownloadIcon size={18} />
          {t('Lista en PDF', 'List as PDF')}
        </button>
        {isAdmin && isUpcoming && !full && (
          <button type="button" className="button button-ghost button-small" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {adding ? t('Cerrar', 'Close') : t('Agregar persona', 'Add person')}
          </button>
        )}
      </div>
      {adding && (
        <AddPerson
          group={group}
          token={token}
          flavors={config?.flavors ?? []}
          addRow={addRow}
          onError={onError}
          onDone={(message) => {
            setNote(message);
            setAdding(false);
          }}
        />
      )}

      {group.active.length === 0 ? (
        <p className="muted">
          {isUpcoming ? t('Todavía no hay reservas para esta clase.', 'No bookings for this class yet.') : t('Nadie reservó esta clase.', 'Nobody booked this class.')}
        </p>
      ) : (
        <ul className="roster-list">
          {people.map((row) => (
            <li key={row.id} className={row.checkedInAt ? 'is-here' : ''}>
              <span className="roster-person">
                <strong>{row.fullName}</strong>
                <span>
                  {t(`Té ${row.tea === 'frio' ? 'frío' : 'caliente'}, ${flavorName(row)}`, `${row.tea === 'frio' ? 'Iced' : 'Hot'} tea, ${flavorName(row)}`)}
                </span>
              </span>
              <StatusBadge status={row.status} />
              {isAdmin && isUpcoming && row.phone && (
                <a
                  className="roster-remind"
                  href={whatsappLink(row.phone, reminderText(row, group, address, price))}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={t(`Mandar recordatorio por WhatsApp a ${row.fullName}`, `Send a WhatsApp reminder to ${row.fullName}`)}
                  title={t('Mandar recordatorio por WhatsApp', 'Send a WhatsApp reminder')}
                >
                  <ChatIcon size={18} />
                </a>
              )}
              <button
                type="button"
                className="roster-check"
                aria-pressed={Boolean(row.checkedInAt)}
                aria-label={`${row.fullName}: ${row.checkedInAt ? t('llegó', 'arrived') : t('marcar que llegó', 'mark as arrived')}`}
                disabled={busyId === row.id}
                onClick={() => toggle(row)}
              >
                <CheckIcon size={18} />
                <span>{t('Llegó', 'Here')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ClassesTab({ rows, token, patchRow, addRow, onError, config, staff }) {
  const [view, setView] = useState('proximas');
  const today = todayISO();
  const classes = useMemo(() => groupClasses(rows, config, staff), [rows, config, staff]);
  const upcoming = classes.filter((group) => group.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const past = classes
    .filter((group) => group.date < today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    .slice(0, 24);
  const list = view === 'proximas' ? upcoming : past;
  const [open, setOpen] = useState(() => upcoming[0]?.key ?? null);

  return (
    <section aria-label={t('Clases', 'Classes')}>
      <div className="admin-filters" role="group" aria-label={t('Qué clases ver', 'Which classes to show')}>
        {[
          { id: 'proximas', label: t('Próximas', 'Upcoming') },
          { id: 'anteriores', label: t('Anteriores', 'Past') },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            className={view === item.id ? 'is-selected' : ''}
            onClick={() => setView(item.id)}
          >
            {view === item.id && <motion.span layoutId="classes-view-bg" className="chip-bg" />}
            {item.label}
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <p className="admin-empty">
          {view === 'proximas'
            ? staff.role === 'admin'
              ? t('No hay reservas para las próximas clases. En cuanto alguien reserve, aparece aquí.', 'No bookings for upcoming classes. As soon as someone books, it shows up here.')
              : t(
                  'Todavía no hay reservas en tus próximas clases. Si no ves ninguna clase, pide a la administradora que revise tu nombre de coach.',
                  "No bookings in your upcoming classes yet. If you don't see any class, ask the admin to check your coach name.",
                )
            : t('No hay clases anteriores con reservas.', 'No past classes with bookings.')}
        </p>
      )}

      <ul className="class-list">
        {list.map((group) => {
          const isOpen = open === group.key;
          const full = group.active.length >= group.capacity;
          return (
            <li key={group.key} className={`class-item tone-${group.slug} ${isOpen ? 'is-open' : ''}`}>
              <button type="button" className="class-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : group.key)}>
                <span className="dot" aria-hidden="true" />
                <span className="class-name">
                  <strong>{group.discipline}</strong>
                  <span>
                    {group.date === today ? t('Hoy', 'Today') : formatDateShort(group.date)}
                    {t(', ', ' at ')}
                    {formatTime(group.time)}
                  </span>
                </span>
                <span className="class-meter" aria-label={t(`${group.active.length} de ${group.capacity} lugares`, `${group.active.length} of ${group.capacity} spots`)}>
                  <span className="class-meter-bar">
                    <span style={{ width: `${Math.min(100, (group.active.length / group.capacity) * 100)}%` }} />
                  </span>
                  <span className={full ? 'is-full' : ''}>
                    {group.active.length}/{group.capacity}
                  </span>
                </span>
                <span className="class-sub">
                  {t(`${group.paid} ${group.paid === 1 ? 'pagada' : 'pagadas'}`, `${group.paid} paid`)}
                  {group.arrived > 0 && t(`, ${group.arrived} ${group.arrived === 1 ? 'llegó' : 'llegaron'}`, `, ${group.arrived} here`)}
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    className="class-body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
                  >
                    <Roster
                      group={group}
                      token={token}
                      staff={staff}
                      patchRow={patchRow}
                      addRow={addRow}
                      onError={onError}
                      config={config}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

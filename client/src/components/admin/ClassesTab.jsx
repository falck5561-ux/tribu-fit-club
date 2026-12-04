import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { addDaysISO, formatDateLong, formatDateShort, formatTime, parseISO, todayISO } from '../../lib/dates.js';
import { listNames, whatsappLink } from '../../lib/links.js';
import { downloadPdf } from '../../lib/pdf.js';
import { attendancePdf, pdfName } from '../../lib/reports.js';
import { ChatIcon, CheckIcon, DownloadIcon } from '../Icons.jsx';
import { StatusBadge, firstName, fold } from './shared.jsx';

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

function reminderText(row, group, address) {
  const today = todayISO();
  const when =
    group.date === today ? 'hoy' : group.date === addDaysISO(today, 1) ? 'mañana' : `el ${formatDateLong(group.date)}`;
  const parts = [
    `¡Hola, ${firstName(row.fullName)}! Te recordamos tu clase de ${group.discipline} ${when} a las ${formatTime(group.time)} en Tribu Fit Club${address ? ` (${address})` : ''}.`,
  ];
  if (row.status === 'pendiente') parts.push('Recuerda mandar tu pago por Zelle para conservar tu lugar.');
  parts.push('¡Te esperamos!');
  return parts.join(' ');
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
      onDone(`${row.fullName} quedó en la lista${row.status === 'pagada' ? ' como pagada' : ''}.`);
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
          <label htmlFor={`${id}-nombre`}>Nombre</label>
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
          <label htmlFor={`${id}-te`}>Té</label>
          <select id={`${id}-te`} value={form.tea} onChange={(event) => update({ tea: event.target.value })}>
            <option value="frio">Frío</option>
            <option value="caliente">Caliente</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-sabor`}>Batido</label>
          <select id={`${id}-sabor`} required value={form.flavorId} onChange={(event) => update({ flavorId: event.target.value })}>
            <option value="">Elige un sabor</option>
            {flavors.map((flavor) => (
              <option key={flavor.id} value={flavor.id}>
                {flavor.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="add-person-paid">
        <input type="checkbox" checked={form.paid} onChange={(event) => update({ paid: event.target.checked })} />
        Ya pagó
      </label>
      <button type="submit" className="button button-primary button-small" disabled={saving || !form.fullName.trim() || !form.phone || !form.flavorId}>
        {saving ? 'Agregando…' : 'Agregar a la clase'}
      </button>
    </form>
  );
}

function Roster({ group, token, staff, patchRow, addRow, onError, config }) {
  const address = config?.studio?.address;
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
    downloadPdf(doc, pdfName(`Lista ${group.discipline}`, group.date), { title: `Lista de asistencia ${group.discipline}` });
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
            placeholder="Buscar nombre o código"
            aria-label="Buscar en la lista"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
        <button type="button" className="button button-ghost button-small" onClick={download} disabled={group.active.length === 0}>
          <DownloadIcon size={18} />
          Lista en PDF
        </button>
        {isAdmin && isUpcoming && !full && (
          <button type="button" className="button button-ghost button-small" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {adding ? 'Cerrar' : 'Agregar persona'}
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
        <p className="muted">{isUpcoming ? 'Todavía no hay reservas para esta clase.' : 'Nadie reservó esta clase.'}</p>
      ) : (
        <ul className="roster-list">
          {people.map((row) => (
            <li key={row.id} className={row.checkedInAt ? 'is-here' : ''}>
              <span className="roster-person">
                <strong>{row.fullName}</strong>
                <span>
                  Té {row.tea === 'frio' ? 'frío' : 'caliente'}, {row.flavor}
                </span>
              </span>
              <StatusBadge status={row.status} />
              {isAdmin && isUpcoming && row.phone && (
                <a
                  className="roster-remind"
                  href={whatsappLink(row.phone, reminderText(row, group, address))}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Mandar recordatorio por WhatsApp a ${row.fullName}`}
                  title="Mandar recordatorio por WhatsApp"
                >
                  <ChatIcon size={18} />
                </a>
              )}
              <button
                type="button"
                className="roster-check"
                aria-pressed={Boolean(row.checkedInAt)}
                aria-label={`${row.fullName}: ${row.checkedInAt ? 'llegó' : 'marcar que llegó'}`}
                disabled={busyId === row.id}
                onClick={() => toggle(row)}
              >
                <CheckIcon size={18} />
                <span>Llegó</span>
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
    <section aria-label="Clases">
      <div className="admin-filters" role="group" aria-label="Qué clases ver">
        {[
          { id: 'proximas', label: 'Próximas' },
          { id: 'anteriores', label: 'Anteriores' },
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
              ? 'No hay reservas para las próximas clases. En cuanto alguien reserve, aparece aquí.'
              : 'Todavía no hay reservas en tus próximas clases. Si no ves ninguna clase, pide a la administradora que revise tu nombre de coach.'
            : 'No hay clases anteriores con reservas.'}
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
                    {group.date === today ? 'Hoy' : formatDateShort(group.date)}, {formatTime(group.time)}
                  </span>
                </span>
                <span className="class-meter" aria-label={`${group.active.length} de ${group.capacity} lugares`}>
                  <span className="class-meter-bar">
                    <span style={{ width: `${Math.min(100, (group.active.length / group.capacity) * 100)}%` }} />
                  </span>
                  <span className={full ? 'is-full' : ''}>
                    {group.active.length}/{group.capacity}
                  </span>
                </span>
                <span className="class-sub">
                  {group.paid} {group.paid === 1 ? 'pagada' : 'pagadas'}
                  {group.arrived > 0 && `, ${group.arrived} ${group.arrived === 1 ? 'llegó' : 'llegaron'}`}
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

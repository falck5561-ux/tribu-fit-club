import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { formatDateShort, formatTime, todayISO } from '../../lib/dates.js';
import { downloadPdf } from '../../lib/pdf.js';
import { attendancePdf, pdfName } from '../../lib/reports.js';
import { CheckIcon, DownloadIcon } from '../Icons.jsx';
import { StatusBadge, fold } from './shared.jsx';

function groupClasses(rows) {
  const map = new Map();
  for (const row of rows) {
    const key = `${row.date}|${row.slotId}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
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

function Roster({ group, token, patchRow, onError, address }) {
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState('');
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
        <button type="button" className="button button-ghost button-small" onClick={download}>
          <DownloadIcon size={18} />
          Lista en PDF
        </button>
      </div>

      {group.active.length === 0 ? (
        <p className="muted">Todavía no hay reservas para esta clase.</p>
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

export default function ClassesTab({ rows, token, patchRow, onError, config, staff }) {
  const [view, setView] = useState('proximas');
  const today = todayISO();
  const classes = useMemo(() => groupClasses(rows), [rows]);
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
                    <Roster group={group} token={token} patchRow={patchRow} onError={onError} address={config?.studio?.address} />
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

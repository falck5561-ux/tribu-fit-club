import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { formatDateShort, formatTime, todayISO } from '../../lib/dates.js';
import { formatPhone, whatsappLink } from '../../lib/links.js';
import { downloadFile } from '../../lib/pdf.js';
import { DownloadIcon } from '../Icons.jsx';
import { STATUS_LABEL, StatusBadge, fold } from './shared.jsx';

// Archivo para Excel: separado por comas, con BOM para que se vean bien los acentos
function csvFor(rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = ['Código', 'Clase', 'Fecha', 'Hora', 'Nombre', 'Teléfono', 'Correo', 'Té', 'Batido', 'Estado', 'Llegó', 'Reservó'];
  const lines = rows.map((row) =>
    [
      row.code,
      row.discipline,
      row.date,
      formatTime(row.time),
      row.fullName,
      row.phone ? formatPhone(row.phone) : '',
      row.email ?? '',
      row.tea === 'frio' ? 'Frío' : 'Caliente',
      row.flavor,
      row.status === 'cancelada' && row.cancelReason === 'sin_pago' ? 'Liberada sin pago' : STATUS_LABEL[row.status],
      row.checkedInAt ? 'Sí' : '',
      row.createdAt ? new Date(row.createdAt).toLocaleString('es-MX') : '',
    ]
      .map(cell)
      .join(','),
  );
  return `\uFEFF${[header.join(','), ...lines].join('\r\n')}`;
}

const FILTERS = [
  { id: 'proximas', label: 'Próximas' },
  { id: 'reportada', label: 'Por revisar' },
  { id: 'pendiente', label: 'Sin pago' },
  { id: 'pagada', label: 'Pagadas' },
  { id: 'cancelada', label: 'Canceladas' },
  { id: 'todas', label: 'Todas' },
];

export default function ReservationsTab({ rows, token, patchRow, onError }) {
  const [filter, setFilter] = useState('proximas');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const today = todayISO();

  // Búsqueda por código, nombre o teléfono (también sirve pegar el texto del QR del pase)
  const visible = useMemo(() => {
    const term = fold(search.trim());
    const codeInText = term.match(/trb-[a-z0-9]{4,}/);
    const digits = term.replace(/\D/g, '');
    return rows
      .filter((row) => {
        if (filter === 'proximas') return row.date >= today && row.status !== 'cancelada';
        if (filter === 'todas') return true;
        return row.status === filter;
      })
      .filter((row) => {
        if (!term) return true;
        if (codeInText) return row.code.toLowerCase() === codeInText[0];
        return (
          row.code.toLowerCase().includes(term) ||
          fold(row.fullName).includes(term) ||
          (digits.length >= 3 && String(row.phone || '').replace(/\D/g, '').includes(digits))
        );
      })
      .sort((a, b) =>
        filter === 'proximas' ? a.date.localeCompare(b.date) || a.time.localeCompare(b.time) : b.date.localeCompare(a.date),
      );
  }, [rows, filter, search, today]);
  const shown = visible.slice(0, 300);

  function exportCsv() {
    const label = FILTERS.find((item) => item.id === filter)?.label ?? 'Reservas';
    downloadFile(new Blob([csvFor(visible)], { type: 'text/csv;charset=utf-8' }), `Reservas ${label} ${today}.csv`);
  }

  async function changeStatus(row, status) {
    setBusyId(row.id);
    try {
      const result = await api.admin.setStatus(token, row.id, status);
      patchRow(row.id, {
        status: result.status,
        paidConfirmedAt: result.paidConfirmedAt ?? null,
        cancelReason: null,
        updatedAt: new Date().toISOString(),
      });
    } catch (requestError) {
      onError(requestError);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-label="Reservas">
      <div className="field admin-search">
        <label htmlFor="admin-buscar">Buscar por código, nombre o teléfono</label>
        <input id="admin-buscar" type="search" placeholder="TRB-…" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>

      <div className="admin-filters" role="group" aria-label="Filtrar reservas">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            className={filter === item.id ? 'is-selected' : ''}
            onClick={() => setFilter(item.id)}
          >
            {filter === item.id && <motion.span layoutId="admin-filter-bg" className="chip-bg" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
            {item.label}
          </button>
        ))}
      </div>

      {visible.length > 0 && (
        <div className="admin-export">
          <span className="muted">
            {visible.length} {visible.length === 1 ? 'reserva' : 'reservas'}
            {visible.length > shown.length && `, se muestran las primeras ${shown.length}`}
          </span>
          <button type="button" className="button button-ghost button-small" onClick={exportCsv}>
            <DownloadIcon size={18} />
            Descargar para Excel
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="admin-empty">
          {search.trim()
            ? 'No encontramos ninguna reserva con esa búsqueda. Revisa el código o prueba con el nombre.'
            : 'No hay reservas con este filtro.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table stack">
            <thead>
              <tr>
                <th>Código</th>
                <th>Clase</th>
                <th>Nombre</th>
                <th>Teléfono</th>
                <th>Bebidas</th>
                <th>Estado</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className={`status-${row.status}`}>
                  <td data-l="Código">
                    <code>{row.code}</code>
                  </td>
                  <td data-l="Clase">
                    {row.discipline}, {formatDateShort(row.date)}, {formatTime(row.time)}
                  </td>
                  <td data-l="Nombre">
                    {row.fullName}
                    {row.checkedInAt && <span className="arrived-tag">Llegó</span>}
                  </td>
                  <td data-l="Teléfono">
                    {row.phone && (
                      <a href={whatsappLink(row.phone)} target="_blank" rel="noreferrer">
                        {formatPhone(row.phone)}
                      </a>
                    )}
                  </td>
                  <td data-l="Bebidas">
                    Té {row.tea === 'frio' ? 'frío' : 'caliente'}, {row.flavor}
                  </td>
                  <td data-l="Estado">
                    <StatusBadge status={row.status} reason={row.cancelReason} />
                  </td>
                  <td data-l="Acciones">
                    <div className="admin-actions">
                      {(row.status === 'pendiente' || row.status === 'reportada') && (
                        <button type="button" className="button button-small button-primary" disabled={busyId === row.id} onClick={() => changeStatus(row, 'pagada')}>
                          Marcar pagada
                        </button>
                      )}
                      {row.status !== 'cancelada' ? (
                        <button type="button" className="button button-small button-ghost" disabled={busyId === row.id} onClick={() => changeStatus(row, 'cancelada')}>
                          Cancelar
                        </button>
                      ) : (
                        <button type="button" className="button button-small button-ghost" disabled={busyId === row.id} onClick={() => changeStatus(row, 'pendiente')}>
                          Reactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

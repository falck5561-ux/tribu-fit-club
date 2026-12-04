import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { formatDateShort, formatDateTime, formatTime, todayISO } from '../../lib/dates.js';
import { localized, t } from '../../lib/i18n.js';
import { formatPhone, whatsappLink } from '../../lib/links.js';
import { downloadFile } from '../../lib/pdf.js';
import { DownloadIcon } from '../Icons.jsx';
import { STATUS_LABEL, StatusBadge, flavorName, fold } from './shared.jsx';

// Archivo para Excel: separado por comas, con BOM para que se vean bien los acentos
function csvFor(rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = t(
    ['Código', 'Clase', 'Fecha', 'Hora', 'Nombre', 'Teléfono', 'Correo', 'Té', 'Batido', 'Estado', 'Llegó', 'Reservó', 'Idioma'],
    ['Code', 'Class', 'Date', 'Time', 'Name', 'Phone', 'Email', 'Tea', 'Shake', 'Status', 'Arrived', 'Booked', 'Language'],
  );
  const lines = rows.map((row) =>
    [
      row.code,
      row.discipline,
      row.date,
      formatTime(row.time),
      row.fullName,
      row.phone ? formatPhone(row.phone) : '',
      row.email ?? '',
      row.tea === 'frio' ? t('Frío', 'Iced') : t('Caliente', 'Hot'),
      flavorName(row),
      row.status === 'cancelada' && row.cancelReason === 'sin_pago' ? t('Liberada sin pago', 'Released, unpaid') : STATUS_LABEL[row.status],
      row.checkedInAt ? t('Sí', 'Yes') : '',
      row.createdAt ? formatDateTime(row.createdAt) : '',
      row.lang === 'en' ? 'English' : t('Español', 'Spanish'),
    ]
      .map(cell)
      .join(','),
  );
  return `\uFEFF${[header.join(','), ...lines].join('\r\n')}`;
}

const FILTERS = localized(
  [
    { id: 'proximas', label: 'Próximas' },
    { id: 'reportada', label: 'Por revisar' },
    { id: 'pendiente', label: 'Sin pago' },
    { id: 'pagada', label: 'Pagadas' },
    { id: 'cancelada', label: 'Canceladas' },
    { id: 'todas', label: 'Todas' },
  ],
  [
    { id: 'proximas', label: 'Upcoming' },
    { id: 'reportada', label: 'To review' },
    { id: 'pendiente', label: 'Unpaid' },
    { id: 'pagada', label: 'Paid' },
    { id: 'cancelada', label: 'Canceled' },
    { id: 'todas', label: 'All' },
  ],
);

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
    const label = FILTERS.find((item) => item.id === filter)?.label ?? '';
    downloadFile(new Blob([csvFor(visible)], { type: 'text/csv;charset=utf-8' }), `${t('Reservas', 'Bookings')} ${label} ${today}.csv`);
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
    <section aria-label={t('Reservas', 'Bookings')}>
      <div className="field admin-search">
        <label htmlFor="admin-buscar">{t('Buscar por código, nombre o teléfono', 'Search by code, name or phone')}</label>
        <input id="admin-buscar" type="search" placeholder="TRB-…" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>

      <div className="admin-filters" role="group" aria-label={t('Filtrar reservas', 'Filter bookings')}>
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
            {visible.length === 1 ? t('1 reserva', '1 booking') : t(`${visible.length} reservas`, `${visible.length} bookings`)}
            {visible.length > shown.length && t(`, se muestran las primeras ${shown.length}`, `, showing the first ${shown.length}`)}
          </span>
          <button type="button" className="button button-ghost button-small" onClick={exportCsv}>
            <DownloadIcon size={18} />
            {t('Descargar para Excel', 'Download for Excel')}
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="admin-empty">
          {search.trim()
            ? t(
                'No encontramos ninguna reserva con esa búsqueda. Revisa el código o prueba con el nombre.',
                "We couldn't find any booking with that search. Check the code or try the name.",
              )
            : t('No hay reservas con este filtro.', 'No bookings with this filter.')}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table stack">
            <thead>
              <tr>
                <th>{t('Código', 'Code')}</th>
                <th>{t('Clase', 'Class')}</th>
                <th>{t('Nombre', 'Name')}</th>
                <th>{t('Teléfono', 'Phone')}</th>
                <th>{t('Bebidas', 'Drinks')}</th>
                <th>{t('Estado', 'Status')}</th>
                <th>
                  <span className="visually-hidden">{t('Acciones', 'Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className={`status-${row.status}`}>
                  <td data-l={t('Código', 'Code')}>
                    <code>{row.code}</code>
                  </td>
                  <td data-l={t('Clase', 'Class')}>
                    {row.discipline}, {formatDateShort(row.date)}
                    {t(', ', ' at ')}
                    {formatTime(row.time)}
                  </td>
                  <td data-l={t('Nombre', 'Name')}>
                    {row.fullName}
                    {row.checkedInAt && <span className="arrived-tag">{t('Llegó', 'Arrived')}</span>}
                  </td>
                  <td data-l={t('Teléfono', 'Phone')}>
                    {row.phone && (
                      <a href={whatsappLink(row.phone)} target="_blank" rel="noreferrer">
                        {formatPhone(row.phone)}
                      </a>
                    )}
                  </td>
                  <td data-l={t('Bebidas', 'Drinks')}>
                    {t(`Té ${row.tea === 'frio' ? 'frío' : 'caliente'}, ${flavorName(row)}`, `${row.tea === 'frio' ? 'Iced' : 'Hot'} tea, ${flavorName(row)}`)}
                  </td>
                  <td data-l={t('Estado', 'Status')}>
                    <StatusBadge status={row.status} reason={row.cancelReason} />
                  </td>
                  <td data-l={t('Acciones', 'Actions')}>
                    <div className="admin-actions">
                      {(row.status === 'pendiente' || row.status === 'reportada') && (
                        <button type="button" className="button button-small button-primary" disabled={busyId === row.id} onClick={() => changeStatus(row, 'pagada')}>
                          {t('Marcar pagada', 'Mark paid')}
                        </button>
                      )}
                      {row.status !== 'cancelada' ? (
                        <button type="button" className="button button-small button-ghost" disabled={busyId === row.id} onClick={() => changeStatus(row, 'cancelada')}>
                          {t('Cancelar', 'Cancel')}
                        </button>
                      ) : (
                        <button type="button" className="button button-small button-ghost" disabled={busyId === row.id} onClick={() => changeStatus(row, 'pendiente')}>
                          {t('Reactivar', 'Reactivate')}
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

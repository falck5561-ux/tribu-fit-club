import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { downloadPdf } from '../../lib/pdf.js';
import { salesPdf } from '../../lib/reports.js';
import { RANGE_OPTIONS, computeStats, rangeFor } from '../../lib/stats.js';
import { DownloadIcon } from '../Icons.jsx';
import { money } from './shared.jsx';

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const grow = { duration: 0.7, ease: [0.2, 0.7, 0.2, 1] };

/** Barras horizontales con el valor al final (una sola serie: sin leyenda) */
function HBars({ items, label, value, max, format, describe }) {
  const top = max ?? Math.max(1, ...items.map(value));
  return (
    <ol className="hbars">
      {items.map((item, index) => {
        const share = Math.max(0.012, value(item) / top);
        return (
          <li key={label(item)} title={describe ? describe(item) : `${label(item)}: ${format(item)}`}>
            <span className="hbar-label">{label(item)}</span>
            <span className="hbar-track">
              <motion.span
                className="hbar-fill"
                initial={{ width: 0 }}
                animate={{ width: `${share * 100}%` }}
                transition={{ ...grow, delay: index * 0.04 }}
              />
            </span>
            <span className="hbar-value">{format(item)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Columnas por semana; las semanas incompletas van más claras */
function WeekColumns({ weeks }) {
  const max = Math.max(1, ...weeks.map((week) => week.count));
  return (
    <div className="cols" role="list">
      {weeks.map((week, index) => (
        <div
          key={week.start}
          className={`col ${week.partial ? 'is-partial' : ''}`}
          role="listitem"
          title={`Semana del ${week.label}: ${week.count} reservas, ${money(week.revenue)} confirmados${week.partial ? ' (semana incompleta)' : ''}`}
        >
          <span className="col-value">{week.count}</span>
          <span className="col-track">
            <motion.span
              className="col-fill"
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(2, (week.count / max) * 100)}%` }}
              transition={{ ...grow, delay: index * 0.04 }}
            />
          </span>
          <span className="col-label">{week.label}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, note, children, wide }) {
  return (
    <article className={`stat-panel ${wide ? 'is-wide' : ''}`}>
      <header>
        <h3>{title}</h3>
        {note && <span>{note}</span>}
      </header>
      {children}
    </article>
  );
}

export default function StatsTab({ rows, config }) {
  const [rangeId, setRangeId] = useState('30');
  const price = config?.studio?.priceUsd ?? 20;
  const range = useMemo(() => rangeFor(RANGE_OPTIONS.find((item) => item.id === rangeId).days), [rangeId]);
  const stats = useMemo(() => computeStats(rows, { ...range, price }), [rows, range, price]);
  const { totals } = stats;

  function download() {
    const doc = salesPdf(stats, range, { address: config?.studio?.address });
    downloadPdf(doc, `Reporte de ventas ${range.from} a ${range.to}.pdf`, { title: 'Reporte de ventas de Tribu Fit Club' });
  }

  const tiles = [
    { label: 'Reservas', value: totals.reservations, note: `${totals.avgPerClass.toFixed(1)} por clase en promedio` },
    { label: 'Ingresos confirmados', value: money(totals.revenue), note: `${totals.paid} clases pagadas` },
    { label: 'Por cobrar', value: money(totals.unpaidAmount), note: `${totals.unpaid} sin confirmar` },
    {
      label: 'Asistencia',
      value: totals.attendance === null ? 'Sin datos' : `${Math.round(totals.attendance * 100)}%`,
      note: totals.attendance === null ? 'Pasa lista en Clases para verla' : `${totals.noShows} no llegaron`,
    },
  ];

  return (
    <section className="stats" aria-label="Estadísticas">
      <div className="stats-bar">
        <div className="admin-filters" role="group" aria-label="Periodo">
          {RANGE_OPTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={rangeId === item.id}
              className={rangeId === item.id ? 'is-selected' : ''}
              onClick={() => setRangeId(item.id)}
            >
              {rangeId === item.id && <motion.span layoutId="stats-range-bg" className="chip-bg" />}
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="button button-primary" onClick={download}>
          <DownloadIcon size={18} />
          Reporte en PDF
        </button>
      </div>

      <div className="stat-tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="stat-tile">
            <span>{tile.label}</span>
            <strong>{tile.value}</strong>
            <small>{tile.note}</small>
          </div>
        ))}
      </div>

      {stats.insights.length > 0 && (
        <article className="insights">
          <h3>Qué vender más</h3>
          <ul>
            {stats.insights.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </article>
      )}

      {totals.reservations === 0 ? (
        <p className="admin-empty">Todavía no hay reservas en este periodo. Las gráficas aparecen en cuanto empiecen a reservar.</p>
      ) : (
        <div className="stat-grid">
          <Panel title="Reservas por clase" note="Cantidad en el periodo">
            <HBars
              items={stats.byDiscipline}
              label={(item) => item.name}
              value={(item) => item.count}
              format={(item) => String(item.count)}
              describe={(item) => `${item.name}: ${item.count} reservas, ${money(item.revenue)} confirmados`}
            />
          </Panel>
          <Panel title="Qué tan llena va cada clase" note="Promedio del cupo">
            {stats.bySlot.length ? (
              <HBars
                items={stats.bySlot}
                label={(item) => capitalize(item.label)}
                value={(item) => item.fill}
                max={1}
                format={(item) => `${Math.round(item.fill * 100)}%`}
                describe={(item) => `${capitalize(item.label)}: ${item.avgPeople.toFixed(1)} personas por clase en ${item.classes} clases`}
              />
            ) : (
              <p className="muted">Aparece cuando pasen las primeras clases del periodo.</p>
            )}
          </Panel>
          <Panel title="Reservas por semana" note="Las barras tenues son semanas incompletas" wide>
            <WeekColumns weeks={stats.byWeek} />
          </Panel>
          <Panel title="Batidos más pedidos" note="Porcentaje de las reservas">
            <HBars
              items={stats.flavors.slice(0, 8)}
              label={(item) => item.name}
              value={(item) => item.share}
              max={Math.max(0.01, ...stats.flavors.map((item) => item.share))}
              format={(item) => `${Math.round(item.share * 100)}%`}
              describe={(item) => `${item.name}: ${item.count} batidos`}
            />
          </Panel>
          <Panel title="Té y clientas constantes">
            <div className="tea-split" title={`Frío: ${stats.tea.cold}, caliente: ${stats.tea.hot}`}>
              <span style={{ flexGrow: stats.tea.cold || 0.0001 }} className="tea-cold" />
              <span style={{ flexGrow: stats.tea.hot || 0.0001 }} className="tea-hot" />
            </div>
            <p className="tea-legend">
              <span>Frío {Math.round(stats.tea.coldShare * 100)}%</span>
              <span>Caliente {100 - Math.round(stats.tea.coldShare * 100)}%</span>
            </p>
            <ol className="loyal">
              {stats.topClients.map((client) => (
                <li key={client.name}>
                  <span>{client.name}</span>
                  <strong>
                    {client.count} {client.count === 1 ? 'clase' : 'clases'}
                  </strong>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      )}
    </section>
  );
}

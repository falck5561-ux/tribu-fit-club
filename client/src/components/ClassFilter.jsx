import { t } from '../lib/i18n.js';

/** Chips para ver solo una clase: "Todas", "Cycling", "Jump"... (solo las que tienen horario) */
export default function ClassFilter({ disciplines, slots, value, onChange, label }) {
  const withSlots = disciplines.filter((d) => slots.some((slot) => slot.discipline === d.slug));
  if (withSlots.length < 2) return null;
  return (
    <div className="class-filter" role="group" aria-label={label}>
      <button type="button" className={`class-filter-chip ${value ? '' : 'is-selected'}`} aria-pressed={!value} onClick={() => onChange(null)}>
        {t('Todas', 'All')}
      </button>
      {withSlots.map((d) => (
        <button
          key={d.slug}
          type="button"
          className={`class-filter-chip tone-${d.slug} ${value === d.slug ? 'is-selected' : ''}`}
          aria-pressed={value === d.slug}
          onClick={() => onChange(value === d.slug ? null : d.slug)}
        >
          <span className="dot" aria-hidden="true" />
          {d.name}
        </button>
      ))}
    </div>
  );
}

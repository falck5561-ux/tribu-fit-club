import { cardIcon } from '../lib/coaches.js';
import { t } from '../lib/i18n.js';
import { useGlide } from './Glide.jsx';

/** Chips para ver solo una clase: "Todas", "Cycling", "Jump"... (solo las que tienen horario) */
export default function ClassFilter({ disciplines, slots, value, onChange, label }) {
  const withSlots = disciplines.filter((d) => slots.some((slot) => slot.discipline === d.slug));
  const glide = useGlide(value ?? 'todas', { watch: withSlots.length });
  if (withSlots.length < 2) return null;
  return (
    <div className="class-filter" role="group" aria-label={label} ref={glide.trackRef}>
      {glide.element}
      <button type="button" className={`class-filter-chip ${value ? '' : 'is-selected'}`} aria-pressed={!value} onClick={() => onChange(null)}>
        {t('Todas', 'All')}
      </button>
      {withSlots.map((d) => (
        <button
          key={d.slug}
          type="button"
          className={`class-filter-chip tone-${cardIcon(d)} ${value === d.slug ? 'is-selected' : ''}`}
          aria-pressed={value === d.slug}
          onClick={(event) => {
            onChange(value === d.slug ? null : d.slug);
            event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
          }}
        >
          <span className="dot" aria-hidden="true" />
          {d.name}
        </button>
      ))}
    </div>
  );
}

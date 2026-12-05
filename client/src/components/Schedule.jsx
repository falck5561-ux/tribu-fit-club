import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { DAY_NAMES, WEEK_ORDER, formatDateLong, formatDayMonth, splitTime, studioInstant, todayISO, upcomingDates } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { spotsLeft } from '../lib/hooks.js';
import { listNames } from '../lib/links.js';
import ClassFilter from './ClassFilter.jsx';
import { RevealTitle } from './Effects.jsx';
import { DisciplineIcon } from './Icons.jsx';

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// La hora de inicio en Denver: la cuenta regresiva es la misma desde cualquier teléfono
const startOf = (date, time) => studioInstant(date, time);

function spotsLabel(left) {
  if (left === 0) return t('Clase llena', 'Class full');
  if (left === 1) return t('¡Solo queda 1 lugar!', 'Only 1 spot left!');
  if (left <= 3) return t(`¡Solo quedan ${left}!`, `Only ${left} left!`);
  return t(`${left} lugares libres`, `${left} spots open`);
}

function CountUnit({ value, label }) {
  return (
    <span className="count-unit">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className="count-value"
          initial={{ y: '-60%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '60%', opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          {String(value).padStart(2, '0')}
        </motion.span>
      </AnimatePresence>
      <span className="count-label">{label}</span>
    </span>
  );
}

function NextClass({ next, discipline, taken, onBook }) {
  const now = useNow();
  const diff = Math.max(0, next.start - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const left = spotsLeft(next.slot, next.date, taken);
  const { time, period } = splitTime(next.slot.time);

  return (
    <motion.div
      className={`next-class tone-${next.slot.discipline}`}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <span className="next-class-art">
        <DisciplineIcon slug={next.slot.discipline} size={180} strokeWidth={1.2} />
      </span>
      <div className="next-class-info">
        <p className="next-class-kicker">{t('Tu próxima clase', 'Your next class')}</p>
        <p className="next-class-name">{discipline?.name}</p>
        <p className="next-class-when">
          {formatDateLong(next.date)}
          {t(', ', ' at ')}
          {time} {period}
        </p>
        <p className="next-class-spots">{spotsLabel(left)}</p>
      </div>
      <div className="next-class-count">
        <p className="next-class-kicker">{t('Empieza en', 'Starts in')}</p>
        <div
          className="count"
          aria-label={t(`Empieza en ${days} días, ${hours} horas y ${minutes} minutos`, `Starts in ${days} days, ${hours} hours and ${minutes} minutes`)}
        >
          <CountUnit value={days} label={days === 1 ? t('día', 'day') : t('días', 'days')} />
          <CountUnit value={hours} label={t('horas', 'hours')} />
          <CountUnit value={minutes} label="min" />
        </div>
        <button
          type="button"
          className="button button-light button-large"
          disabled={left === 0}
          onClick={() => onBook({ slotId: next.slot.id, date: next.date })}
        >
          {left === 0 ? t('Clase llena', 'Class full') : t('Apartar mi lugar', 'Save my spot')}
        </button>
      </div>
    </motion.div>
  );
}

/** "Puedes reservar hasta con 3 semanas de anticipación" o "con 10 días" */
function windowText(days) {
  if (days % 7 === 0) {
    const weeks = days / 7;
    return weeks === 1 ? t('1 semana', '1 week') : t(`${weeks} semanas`, `${weeks} weeks`);
  }
  return days === 1 ? t('1 día', '1 day') : t(`${days} días`, `${days} days`);
}

function AgendaCard({ slot, discipline, taken, windowDays, onBook }) {
  const [date] = upcomingDates(slot, windowDays, 1);
  const left = date ? spotsLeft(slot, date, taken) : 0;
  const { time, period } = splitTime(slot.time);
  const coaches = slot.coach ? [slot.coach] : discipline?.coaches ?? [];
  const tone = left === 0 ? 'is-full' : left <= 3 ? 'is-low' : '';

  return (
    <li className={`agenda-card tone-${slot.discipline} ${left === 0 ? 'is-closed' : ''}`}>
      <p className="agenda-time">
        {time}
        <span>{period}</span>
      </p>
      <div className="agenda-info">
        <p className="agenda-class">
          <span className="slot-badge">
            <DisciplineIcon slug={slot.discipline} size={18} strokeWidth={3.2} />
            {discipline?.name}
          </span>
        </p>
        {(coaches.length > 0 || slot.duration > 0) && (
          <p className="agenda-coach">
            {coaches.length > 0 && t(`con ${listNames(coaches, 'o')}`, `with ${listNames(coaches, 'o')}`)}
            {coaches.length > 0 && slot.duration > 0 && ', '}
            {slot.duration > 0 && `${slot.duration} min`}
          </p>
        )}
        <p className={`agenda-spots ${tone}`}>{date ? spotsLabel(left) : t('Sin fechas abiertas', 'No open dates')}</p>
      </div>
      <button
        type="button"
        className="button button-outline button-small agenda-book"
        disabled={!date || left === 0}
        onClick={() => onBook({ slotId: slot.id, date })}
        aria-label={t(
          `Reservar ${discipline?.name} del ${DAY_NAMES[slot.weekday].toLowerCase()} ${time} ${period}`,
          `Book ${discipline?.name} on ${DAY_NAMES[slot.weekday]} at ${time} ${period}`,
        )}
      >
        {left === 0 && date ? t('Llena', 'Full') : t('Reservar', 'Book')}
      </button>
    </li>
  );
}

export default function Schedule({ slots: allSlots, disciplines, taken, windowDays, onBook }) {
  const [only, setOnly] = useState(null);
  const slots = useMemo(() => (only ? allSlots.filter((slot) => slot.discipline === only) : allSlots), [allSlots, only]);
  // Próxima clase con lugares (si todas las próximas están llenas, la primera)
  const next = useMemo(() => {
    const options = slots
      .map((slot) => {
        const [date] = upcomingDates(slot, windowDays, 1);
        return date ? { slot, date, start: startOf(date, slot.time) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.start - b.start);
    return options.find((option) => spotsLeft(option.slot, option.date, taken) > 0) ?? options[0] ?? null;
  }, [slots, windowDays, taken]);

  const today = todayISO();
  // Semana de lunes a domingo; en computadora cada día es una columna
  const week = useMemo(
    () =>
      WEEK_ORDER.map((day) => {
        const daySlots = slots.filter((slot) => slot.weekday === day).sort((a, b) => a.time.localeCompare(b.time));
        const [firstDate] = daySlots.length ? upcomingDates(daySlots[0], windowDays, 1) : [];
        return { day, slots: daySlots, date: firstDate };
      }),
    [slots, windowDays],
  );

  return (
    <section className="band" id="horarios" aria-labelledby="horarios-titulo">
      <div className="wrap">
        <div className="section-head">
          <RevealTitle id="horarios-titulo">{t('Hay un lugar esperándote', "There's a spot waiting for you")}</RevealTitle>
          <p className="section-lead">
            {t(
              `Elige tu horario y asegura tu clase favorita. Puedes reservar hasta con ${windowText(windowDays)} de anticipación.`,
              `Pick your time and lock in your favorite class. You can book up to ${windowText(windowDays)} ahead.`,
            )}
          </p>
        </div>

        {next && (
          <NextClass next={next} discipline={disciplines.find((d) => d.slug === next.slot.discipline)} taken={taken} onBook={onBook} />
        )}

        <ClassFilter
          disciplines={disciplines}
          slots={allSlots}
          value={only}
          onChange={setOnly}
          label={t('Ver el horario de una clase', 'Show the schedule for one class')}
        />

        <motion.div
          className="agenda"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
        >
          {week.map(({ day, slots: daySlots, date }) => (
            <section
              key={day}
              className={`agenda-day ${daySlots.length ? '' : 'is-empty'} ${date && date === today ? 'is-today' : ''}`}
              aria-label={DAY_NAMES[day]}
            >
              <h3 className="agenda-day-head">
                <span>{DAY_NAMES[day]}</span>
                {date && date === today ? <small className="agenda-today">{t('Hoy', 'Today')}</small> : date && <small>{formatDayMonth(date)}</small>}
              </h3>
              {daySlots.length ? (
                <ul>
                  {daySlots.map((slot) => (
                    <AgendaCard
                      key={slot.id}
                      slot={slot}
                      discipline={disciplines.find((d) => d.slug === slot.discipline)}
                      taken={taken}
                      windowDays={windowDays}
                      onBook={onBook}
                    />
                  ))}
                </ul>
              ) : (
                <p className="agenda-rest">
                  {only
                    ? t(`Sin ${disciplines.find((d) => d.slug === only)?.name ?? 'esta clase'} este día`, `No ${disciplines.find((d) => d.slug === only)?.name ?? 'class'} this day`)
                    : t('Día de descanso', 'Rest day')}
                </p>
              )}
            </section>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

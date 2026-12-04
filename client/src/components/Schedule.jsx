import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { DAY_NAMES, WEEK_ORDER, formatDateLong, formatDateShort, parseISO, splitTime, upcomingDates } from '../lib/dates.js';
import { spotsLeft } from '../lib/hooks.js';
import { listNames } from '../lib/links.js';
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

function startOf(date, time) {
  const day = parseISO(date);
  const [h, m] = time.split(':').map(Number);
  day.setHours(h, m, 0, 0);
  return day;
}

function spotsLabel(left) {
  if (left === 0) return 'Clase llena';
  if (left === 1) return '¡Solo queda 1 lugar!';
  if (left <= 3) return `¡Solo quedan ${left}!`;
  return `${left} lugares libres`;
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
        <p className="next-class-kicker">Tu próxima clase</p>
        <p className="next-class-name">{discipline?.name}</p>
        <p className="next-class-when">
          {formatDateLong(next.date)}, {time} {period}
        </p>
        <p className="next-class-spots">{spotsLabel(left)}</p>
      </div>
      <div className="next-class-count">
        <p className="next-class-kicker">Empieza en</p>
        <div className="count" aria-label={`Empieza en ${days} días, ${hours} horas y ${minutes} minutos`}>
          <CountUnit value={days} label={days === 1 ? 'día' : 'días'} />
          <CountUnit value={hours} label="horas" />
          <CountUnit value={minutes} label="min" />
        </div>
        <button
          type="button"
          className="button button-light button-large"
          disabled={left === 0}
          onClick={() => onBook({ slotId: next.slot.id, date: next.date })}
        >
          {left === 0 ? 'Clase llena' : 'Apartar mi lugar'}
        </button>
      </div>
    </motion.div>
  );
}

/** "Puedes reservar hasta con 3 semanas de anticipación" o "con 10 días" */
function windowText(days) {
  if (days % 7 === 0) {
    const weeks = days / 7;
    return `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`;
  }
  return `${days} ${days === 1 ? 'día' : 'días'}`;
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
        {coaches.length > 0 && <p className="agenda-coach">con {listNames(coaches, 'o')}</p>}
        <p className={`agenda-spots ${tone}`}>{date ? spotsLabel(left) : 'Sin fechas abiertas'}</p>
      </div>
      <button
        type="button"
        className="button button-outline button-small agenda-book"
        disabled={!date || left === 0}
        onClick={() => onBook({ slotId: slot.id, date })}
        aria-label={`Reservar ${discipline?.name} del ${DAY_NAMES[slot.weekday].toLowerCase()} ${time} ${period}`}
      >
        {left === 0 && date ? 'Llena' : 'Reservar'}
      </button>
    </li>
  );
}

export default function Schedule({ slots, disciplines, taken, windowDays, onBook }) {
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
          <RevealTitle id="horarios-titulo">Hay un lugar esperándote</RevealTitle>
          <p className="section-lead">
            Elige tu horario y asegura tu clase favorita. Puedes reservar hasta con {windowText(windowDays)} de anticipación.
          </p>
        </div>

        {next && (
          <NextClass next={next} discipline={disciplines.find((d) => d.slug === next.slot.discipline)} taken={taken} onBook={onBook} />
        )}

        <motion.div
          className="agenda"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
        >
          {week.map(({ day, slots: daySlots, date }) => (
            <section key={day} className={`agenda-day ${daySlots.length ? '' : 'is-empty'}`} aria-label={DAY_NAMES[day]}>
              <h3 className="agenda-day-head">
                <span>{DAY_NAMES[day]}</span>
                {date && <small>{formatDateShort(date)}</small>}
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
                <p className="agenda-rest">Día de descanso</p>
              )}
            </section>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

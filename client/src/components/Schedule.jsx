import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { DAY_NAMES, formatDateLong, formatDateShort, parseISO, sortByWeek, splitTime, upcomingDates } from '../lib/dates.js';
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

export default function Schedule({ slots, disciplines, taken, windowDays, onBook }) {
  const ordered = sortByWeek(slots);

  const next = useMemo(() => {
    const options = slots
      .map((slot) => {
        const [date] = upcomingDates(slot, windowDays, 1);
        return date ? { slot, date, start: startOf(date, slot.time) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.start - b.start);
    return options[0] ?? null;
  }, [slots, windowDays]);

  return (
    <section className="band" id="horarios" aria-labelledby="horarios-titulo">
      <div className="wrap">
        <div className="section-head">
          <RevealTitle id="horarios-titulo">Hay un lugar esperándote</RevealTitle>
          <p className="section-lead">
            Elige tu horario y asegura tu clase favorita. Puedes reservar hasta con {Math.round(windowDays / 7)} semanas de
            anticipación.
          </p>
        </div>

        {next && (
          <NextClass next={next} discipline={disciplines.find((d) => d.slug === next.slot.discipline)} taken={taken} onBook={onBook} />
        )}

        <ul className="slot-list">
          {ordered.map((slot, index) => {
            const discipline = disciplines.find((d) => d.slug === slot.discipline);
            const [date] = upcomingDates(slot, windowDays, 1);
            const left = date ? spotsLeft(slot, date, taken) : 0;
            const { time, period } = splitTime(slot.time);
            const coaches = slot.coach ? [slot.coach] : discipline?.coaches ?? [];
            return (
              <motion.li
                key={slot.id}
                className={`slot tone-${slot.discipline}`}
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
              >
                <p className="slot-time">
                  <span className="slot-clock">{time}</span>
                  <span className="slot-period">{period}</span>
                </p>
                <div className="slot-info">
                  <p className="slot-day">{DAY_NAMES[slot.weekday]}</p>
                  <p className="slot-class">
                    <span className="slot-badge">
                      <DisciplineIcon slug={slot.discipline} size={20} strokeWidth={3.2} />
                      {discipline?.name}
                    </span>
                    <span className="slot-coach">{coaches.length ? `con ${listNames(coaches, 'o')}` : 'Coach por confirmar'}</span>
                  </p>
                </div>
                <p className={`slot-spots ${left === 0 ? 'is-full' : left <= 3 ? 'is-low' : ''}`}>
                  {date ? (
                    <>
                      <span>{formatDateShort(date)}</span>
                      <strong>{spotsLabel(left)}</strong>
                    </>
                  ) : (
                    <strong>Sin fechas abiertas</strong>
                  )}
                </p>
                <button
                  type="button"
                  className="button button-outline"
                  disabled={!date || left === 0}
                  onClick={() => onBook({ slotId: slot.id })}
                  aria-label={`Reservar ${discipline?.name} del ${DAY_NAMES[slot.weekday].toLowerCase()}`}
                >
                  Reservar
                </button>
              </motion.li>
            );
          })}
        </ul>
        <p className="sample-note">Por confirmar con Tribu: el día de pilates de las 10:00 a.m. y el horario de barre.</p>
      </div>
    </section>
  );
}

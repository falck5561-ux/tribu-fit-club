import { cardIcon } from '../lib/coaches.js';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import {
  DAY_NAMES,
  WEEK_ORDER,
  addDaysISO,
  formatDateLong,
  formatDayMonth,
  nowHHMM,
  parseISO,
  splitTime,
  studioInstant,
  todayISO,
  upcomingDates,
} from '../lib/dates.js';
import { localized, t } from '../lib/i18n.js';
import { spotsLeft } from '../lib/hooks.js';
import { listNames } from '../lib/links.js';
import ClassFilter from './ClassFilter.jsx';
import { useGlide } from './Glide.jsx';
import { relativeDay } from '../lib/schedule.js';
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
      className={`next-class tone-${cardIcon(discipline)}`}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <span className="next-class-art">
        <DisciplineIcon slug={cardIcon(discipline)} size={180} strokeWidth={1.2} />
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

function AgendaCard({ slot, discipline, taken, windowDays, onBook, date: fixedDate, finished = false }) {
  const [nextDate] = fixedDate ? [fixedDate] : upcomingDates(slot, windowDays, 1);
  const date = finished ? null : nextDate;
  const left = date ? spotsLeft(slot, date, taken) : 0;
  const { time, period } = splitTime(slot.time);
  const coaches = slot.coach ? [slot.coach] : discipline?.coaches ?? [];
  const tone = finished ? 'is-done' : left === 0 ? 'is-full' : left <= 3 ? 'is-low' : '';

  return (
    <li className={`agenda-card tone-${cardIcon(discipline)} ${left === 0 || finished ? 'is-closed' : ''}`}>
      <p className="agenda-time">
        {time}
        <span>{period}</span>
      </p>
      <div className="agenda-info">
        <p className="agenda-class">
          <span className="slot-badge">
            <DisciplineIcon slug={cardIcon(discipline)} size={18} strokeWidth={3.2} />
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
        <p className={`agenda-spots ${tone}`}>
          {finished ? t('Esta clase ya terminó', 'This class is over') : date ? spotsLabel(left) : t('Sin fechas abiertas', 'No open dates')}
        </p>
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
        {finished ? t('Terminó', 'Over') : left === 0 && date ? t('Llena', 'Full') : t('Reservar', 'Book')}
      </button>
    </li>
  );
}

const SHORT_DAYS = localized(['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * En el teléfono: una tira con las fechas que se pueden reservar ("Hoy", "Sáb 5"…) y,
 * abajo, las clases de ese día con sus lugares reales (o si ya terminaron).
 */
function DayView({ slots, disciplines, taken, windowDays, onBook, filterName }) {
  const today = todayISO();
  const now = nowHHMM();
  const days = useMemo(
    () =>
      Array.from({ length: windowDays + 1 }, (_, index) => {
        const date = addDaysISO(today, index);
        const weekday = parseISO(date).getDay();
        const classes = slots
          .filter((slot) => slot.weekday === weekday)
          .sort((a, b) => a.time.localeCompare(b.time))
          .map((slot) => ({ slot, finished: index === 0 && slot.time <= now }));
        return { date, weekday, index, classes, open: classes.some((item) => !item.finished) };
      }),
    [slots, windowDays, today, now],
  );
  const firstOpen = days.find((day) => day.open)?.date ?? today;
  const [picked, setPicked] = useState(firstOpen);
  // Si cambia el filtro y el día elegido se queda sin clases, salta al primero que sí tenga
  useEffect(() => {
    setPicked((current) => (days.some((day) => day.date === current && day.classes.length) ? current : firstOpen));
  }, [days, firstOpen]);

  const day = days.find((item) => item.date === picked) ?? days[0];
  const nextWithClasses = days.find((item) => item.index > day.index && item.open);
  const glide = useGlide(picked, { target: '.day-chip.is-selected', watch: days.length });

  function choose(date, element) {
    setPicked(date);
    element?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }

  return (
    <div className="day-view">
      <div className="day-strip" ref={glide.trackRef} role="group" aria-label={t('Elegir día', 'Choose a day')}>
        {glide.element}
        {days.map((item) => (
          <button
            key={item.date}
            type="button"
            className={`day-chip ${item.date === picked ? 'is-selected' : ''} ${item.classes.length ? '' : 'is-rest'}`}
            aria-pressed={item.date === picked}
            aria-label={`${capitalize(formatDateLong(item.date))}: ${
              item.classes.length
                ? t(`${item.classes.length} ${item.classes.length === 1 ? 'clase' : 'clases'}`, `${item.classes.length} ${item.classes.length === 1 ? 'class' : 'classes'}`)
                : t('sin clases', 'no classes')
            }`}
            onClick={(event) => choose(item.date, event.currentTarget)}
          >
            <span className="day-chip-name">{item.index === 0 ? t('Hoy', 'Today') : SHORT_DAYS[item.weekday]}</span>
            <span className="day-chip-num">{Number(item.date.slice(8))}</span>
            <span className="day-chip-dots" aria-hidden="true">
              {item.classes.slice(0, 3).map(({ slot }) => (
                <i key={slot.id} className={`tone-${cardIcon(disciplines.find((d) => d.slug === slot.discipline))}`} />
              ))}
            </span>
          </button>
        ))}
      </div>

      <section key={`${day.date}|${filterName ?? ''}`} className="day-panel reveal-in" aria-live="polite">
        <h3 className="day-panel-head">
          {day.index === 0 && <span className="agenda-today">{t('Hoy', 'Today')}</span>}
          {capitalize(formatDateLong(day.date))}
        </h3>
        {day.classes.length ? (
          <ul className="day-list">
            {day.classes.map(({ slot, finished }) => (
              <AgendaCard
                key={slot.id}
                slot={slot}
                discipline={disciplines.find((d) => d.slug === slot.discipline)}
                taken={taken}
                windowDays={windowDays}
                onBook={onBook}
                date={day.date}
                finished={finished}
              />
            ))}
          </ul>
        ) : (
          <div className="day-empty">
            <p>
              {filterName
                ? t(`Este día no hay ${filterName}.`, `No ${filterName} this day.`)
                : t('Este día descansamos.', "We're resting this day.")}
            </p>
            {nextWithClasses && (
              <button type="button" className="button button-outline button-small" onClick={() => choose(nextWithClasses.date)}>
                {t(`Ver ${relativeDay(nextWithClasses.date, { lower: true })}`, `See ${relativeDay(nextWithClasses.date, { lower: true })}`)}
              </button>
            )}
          </div>
        )}
        {day.classes.length > 0 && !day.open && nextWithClasses && (
          <button type="button" className="day-next-link" onClick={() => choose(nextWithClasses.date)}>
            {t(`Las clases de hoy ya terminaron. Ver ${relativeDay(nextWithClasses.date, { lower: true })}`, `Today's classes are over. See ${relativeDay(nextWithClasses.date, { lower: true })}`)}
          </button>
        )}
      </section>
    </div>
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

        <DayView
          slots={slots}
          disciplines={disciplines}
          taken={taken}
          windowDays={windowDays}
          onBook={onBook}
          filterName={only ? disciplines.find((d) => d.slug === only)?.name : null}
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

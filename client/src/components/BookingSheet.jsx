import { cardIcon } from '../lib/coaches.js';
import { useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { DAY_NAMES, formatDateLong, formatDateShort, formatTime, sortByWeek, upcomingDates } from '../lib/dates.js';
import { pick, t } from '../lib/i18n.js';
import { spotsLeft } from '../lib/hooks.js';
import { formatPhone, listNames, whatsappLink } from '../lib/links.js';
import { buildReservationMessage } from '../lib/message.js';
import { flavorLabel, passFromServer } from '../lib/passes.js';
import { PHONE_COUNTRIES, cleanName, isEmail, phoneFromParts } from '../lib/validation.js';
import ClassFilter from './ClassFilter.jsx';
import { useGlide } from './Glide.jsx';
import { Confetti } from './Effects.jsx';
import { BackIcon, ChatIcon, CheckIcon, ColdIcon, CopyIcon, HotIcon } from './Icons.jsx';
import PassView from './PassView.jsx';
import Sheet from './Sheet.jsx';

const stepLabels = () => [t('Clase', 'Class'), t('Bebidas', 'Drinks'), t('Datos', 'Details'), t('Pago', 'Payment')];
const teaOptions = () => [
  { value: 'frio', label: t('Frío', 'Iced'), Icon: ColdIcon },
  { value: 'caliente', label: t('Caliente', 'Hot'), Icon: HotIcon },
];

/** Muestra el texto como lo verá WhatsApp: *asteriscos* en negritas */
function WhatsAppText({ text }) {
  return text.split('\n').map((line, lineIndex) => (
    <span key={lineIndex} className="wa-line">
      {line.split(/(\*[^*]+\*)/g).map((part, partIndex) =>
        part.startsWith('*') && part.endsWith('*') && part.length > 2 ? <strong key={partIndex}>{part.slice(1, -1)}</strong> : part,
      )}
      {line === '' ? ' ' : null}
    </span>
  ));
}

export default function BookingSheet({ config, taken, now, initial, onClose, onBooked, onRefresh, onPassUpdate }) {
  const { studio, slots, disciplines, flavors } = config;
  const policies = t(config.policies ?? [], config.policiesEn?.length ? config.policiesEn : config.policies ?? []);
  const price = studio.priceUsd ?? 20;
  const windowDays = config.bookingWindowDays ?? 21;
  const bodyRef = useRef(null);
  const STEP_LABELS = stepLabels();

  const options = useMemo(
    () =>
      sortByWeek(slots).map((slot) => ({
        slot,
        discipline: disciplines.find((d) => d.slug === slot.discipline),
        dates: upcomingDates(slot, windowDays, 3),
      })),
    [slots, disciplines, windowDays],
  );

  const [form, setForm] = useState(() => {
    const option = options.find((o) => o.slot.id === initial?.slotId);
    const wanted = option?.dates.includes(initial?.date) && spotsLeft(option.slot, initial.date, taken) > 0 ? initial.date : null;
    const date = wanted ?? option?.dates.find((d) => spotsLeft(option.slot, d, taken) > 0) ?? null;
    return {
      slotId: date ? option.slot.id : null,
      date,
      tea: initial?.tea ?? null,
      flavorId: initial?.flavorId ?? null,
      fullName: '',
      country: 'US',
      phone: '',
      email: '',
      website: '',
      accepted: false,
    };
  });
  const [step, setStep] = useState(0);
  // 0 = recién abierta (sin animación); 1 = avanzó; -1 = regresó
  const [direction, setDirection] = useState(0);
  const [touched, setTouched] = useState({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState(null);
  const [copied, setCopied] = useState(false);

  const selected = options.find((o) => o.slot.id === form.slotId);
  // Si llegó desde una clase ("Quiero mi lugar en Jump"), primero ve solo esa clase
  const [only, setOnly] = useState(() => slots.find((slot) => slot.id === initial?.slotId)?.discipline ?? null);
  const shownOptions = only ? options.filter((o) => o.slot.discipline === only) : options;
  // La pastilla naranja que salta a la fecha y al té elegidos
  const dateGlide = useGlide(`${form.slotId}|${form.date}`, { target: '.date-chip.is-selected', watch: `${step}|${only}` });
  const teaGlide = useGlide(form.tea, { watch: step });
  const flavor = flavors.find((f) => f.id === form.flavorId);

  const country = PHONE_COUNTRIES.find((item) => item.id === form.country) ?? PHONE_COUNTRIES[0];
  const cleanFullName = cleanName(form.fullName);
  const cleanPhone = phoneFromParts(form.country, form.phone);
  const cleanEmail = form.email.trim().toLowerCase();

  const fieldErrors = {
    fullName: !form.fullName.trim()
      ? t('Escribe tu nombre para apartarte el lugar.', 'Enter your name so we can hold your spot.')
      : !cleanFullName
        ? t('Escribe tu nombre solo con letras, por ejemplo Ana López.', 'Use letters only, for example Ana Lopez.')
        : '',
    phone: !form.phone.trim() ? t('Necesitamos tu WhatsApp para confirmarte la clase.', 'We need your WhatsApp to confirm your class.') : !cleanPhone ? country.hint : '',
    email: cleanEmail && !isEmail(cleanEmail) ? t('A tu correo le falta algo, ¿lo revisas?', 'Something is missing in your email. Can you check it?') : '',
    accepted: form.accepted ? '' : t('Acepta las políticas para terminar tu reserva.', 'Accept the policies to finish your booking.'),
  };
  const canContinue = [
    Boolean(form.slotId && form.date),
    Boolean(form.tea && form.flavorId),
    !Object.values(fieldErrors).some(Boolean),
    true,
  ][step];

  function update(patch) {
    setForm((current) => ({ ...current, ...patch }));
    setError('');
  }

  // Si filtra a otra clase, la que tenía elegida queda oculta: se la quitamos para no reservar algo que no ve
  function chooseOnly(slug) {
    setOnly(slug);
    if (slug && selected && selected.slot.discipline !== slug) update({ slotId: null, date: null });
  }

  function goTo(next) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }

  async function submit() {
    setTouched({ fullName: true, phone: true, email: true, accepted: true });
    if (!canContinue || sending) return;
    setSending(true);
    setError('');
    try {
      const reservation = await api.reserve({
        slotId: form.slotId,
        date: form.date,
        fullName: cleanFullName,
        phone: cleanPhone,
        email: cleanEmail,
        tea: form.tea,
        flavorId: form.flavorId,
        acceptedPolicies: true,
        website: form.website,
      });
      const pass = passFromServer({
        ...reservation,
        fullName: reservation.fullName ?? cleanFullName,
        phone: reservation.phone ?? cleanPhone,
        flavorId: reservation.flavorId ?? form.flavorId,
        duration: reservation.duration ?? selected?.slot.duration,
        slug: reservation.slug ?? selected?.slot.discipline,
      });
      setBooked(pass);
      goTo(3);
      onBooked?.(pass);
    } catch (requestError) {
      setError(requestError.message);
      // Si la clase se llenó mientras llenaba sus datos, actualiza los lugares libres
      if (requestError.status === 409) onRefresh?.();
    } finally {
      setSending(false);
    }
  }

  // Enter pasa al siguiente campo; en el último, reserva
  function onFieldEnter(event) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const order = ['reserva-nombre', 'reserva-telefono', 'reserva-correo'];
    const next = order[order.indexOf(event.currentTarget.id) + 1];
    if (next) document.getElementById(next)?.focus();
    else event.currentTarget.blur();
  }

  function handleNext() {
    if (step === 2) {
      submit();
      return;
    }
    if (canContinue) goTo(step + 1);
  }

  const studioWhatsapp = booked?.result.whatsapp ?? studio.whatsapp;
  const whatsappMessage = booked ? buildReservationMessage(booked.result, booked.person, flavorLabel(flavors, booked.result)) : '';

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const head =
    step < 3 ? (
      <>
        <ol className="stepper" aria-label={t('Pasos de la reserva', 'Booking steps')}>
          {STEP_LABELS.map((label, index) => (
            <li key={label} className={index < step ? 'is-done' : index === step ? 'is-current' : ''} aria-current={index === step ? 'step' : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <div className="stepper-track" aria-hidden="true">
          <span className="stepper-fill" style={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%` }} />
        </div>
      </>
    ) : null;

  const foot = (
    <>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {step < 3 ? (
        <div className="sheet-actions">
          {step > 0 && (
            <button type="button" className="button button-ghost" onClick={() => goTo(step - 1)}>
              <BackIcon size={18} />
              {t('Atrás', 'Back')}
            </button>
          )}
          <button type="button" className="button button-primary sheet-next" onClick={handleNext} disabled={sending || (step < 2 && !canContinue)}>
            {step === 2
              ? sending
                ? t('Reservando…', 'Booking…')
                : t(`Reservar mi clase por $${price}`, `Book my class for $${price}`)
              : t('Siguiente', 'Next')}
          </button>
        </div>
      ) : (
        <div className="sheet-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            {t('Cerrar', 'Close')}
          </button>
          <a className="button button-whatsapp sheet-next" href={whatsappLink(studioWhatsapp, whatsappMessage)} target="_blank" rel="noreferrer">
            <ChatIcon size={18} />
            {t('Enviar por WhatsApp', 'Send on WhatsApp')}
          </a>
        </div>
      )}
    </>
  );

  return (
    <Sheet
      ref={bodyRef}
      title={
        step === 3 && booked
          ? t(`¡Te esperamos, ${booked.person.fullName.split(' ')[0]}!`, `See you there, ${booked.person.fullName.split(' ')[0]}!`)
          : t('Reserva tu clase', 'Book your class')
      }
      titleId="reserva-titulo"
      onClose={onClose}
      head={head}
      foot={foot}
    >
      {/* Cada paso entra con una animación de CSS: si el teléfono no la corre, el paso igual se ve */}
      <div key={step} className={`step-pane ${direction > 0 ? 'enter-next' : direction < 0 ? 'enter-back' : ''}`}>
          {step === 0 && (
            <div className="pick-list" ref={dateGlide.trackRef}>
              {dateGlide.element}
              <p className="step-intro">
                {t('¿Qué se te antoja sudar hoy? Elige tu clase y el día que mejor te quede.', 'What do you feel like sweating today? Pick your class and the day that works best.')}
              </p>
              <ClassFilter
                disciplines={disciplines}
                slots={slots}
                value={only}
                onChange={chooseOnly}
                label={t('Ver solo una clase', 'Show only one class')}
              />
              {shownOptions.map(({ slot, discipline, dates }) => (
                <fieldset key={slot.id} className={`pick-group tone-${cardIcon(discipline)}`}>
                  <legend>
                    <span className="dot" aria-hidden="true" />
                    <strong>{discipline?.name}</strong>
                    <span>
                      {DAY_NAMES[slot.weekday]}
                      {t(', ', ' at ')}
                      {formatTime(slot.time)}
                    </span>
                  </legend>
                  <div className="date-chips">
                    {dates.length === 0 && <p className="muted">{t('Sin fechas abiertas por ahora.', 'No open dates right now.')}</p>}
                    {dates.map((date) => {
                      const left = spotsLeft(slot, date, taken);
                      const isSelected = form.slotId === slot.id && form.date === date;
                      return (
                        <button
                          key={date}
                          type="button"
                          className={`date-chip ${isSelected ? 'is-selected' : ''}`}
                          disabled={left === 0}
                          aria-pressed={isSelected}
                          onClick={() => update({ slotId: slot.id, date })}
                        >
                          <span className="date-chip-date">{formatDateShort(date)}</span>
                          <span className="date-chip-left">
                            {left === 0
                              ? t('Llena', 'Full')
                              : left <= 3
                                ? t(`¡Solo ${left}!`, `Only ${left} left!`)
                                : t(`${left} libres`, `${left} open`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="drinks-pick">
              <p className="drinks-included">
                <CheckIcon size={16} />
                {t(`Incluidas en tu clase de $${price}: no pagas nada extra`, `Included in your $${price} class: nothing extra to pay`)}
              </p>
              <div className="field-group">
                <p className="field-label" id="te-label">
                  {t('¿Cómo quieres tu té?', 'How would you like your tea?')}
                </p>
                <div className="segmented" role="group" aria-labelledby="te-label" ref={teaGlide.trackRef}>
                  {teaGlide.element}
                  {teaOptions().map(({ value, label, Icon }) => {
                    const isSelected = form.tea === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={isSelected}
                        className={isSelected ? 'is-selected' : ''}
                        onClick={() => update({ tea: value })}
                      >
                        <Icon size={20} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <p className="field-label" id="sabor-label">
                  {t('¿De qué sabor quieres tu batido de proteína al terminar?', 'Which protein shake flavor do you want after class?')}
                </p>
                <div className="flavor-grid" role="group" aria-labelledby="sabor-label">
                  {flavors.map((item) => {
                    const isSelected = form.flavorId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isSelected}
                        className={`flavor-chip ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => update({ flavorId: item.id })}
                      >
                        <span className="swatch" style={{ '--swatch': item.color }} aria-hidden="true" />
                        <span className="flavor-chip-name">{pick(item, 'name')}</span>
                        {isSelected && <CheckIcon size={16} className="flavor-chip-check" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="details-step">
              <div className="field">
                <label htmlFor="reserva-nombre">{t('Tu nombre completo', 'Your full name')}</label>
                <input
                  id="reserva-nombre"
                  autoComplete="name"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  maxLength={60}
                  value={form.fullName}
                  onKeyDown={onFieldEnter}
                  onChange={(event) => update({ fullName: event.target.value })}
                  onBlur={() => setTouched((current) => ({ ...current, fullName: true }))}
                  aria-invalid={Boolean(touched.fullName && fieldErrors.fullName)}
                  aria-describedby="reserva-nombre-error"
                />
                <p className="field-error" id="reserva-nombre-error">
                  {touched.fullName && fieldErrors.fullName}
                </p>
              </div>
              <div className="field">
                <label htmlFor="reserva-telefono">{t('Tu WhatsApp', 'Your WhatsApp')}</label>
                <div className={`phone-field ${touched.phone && fieldErrors.phone ? 'is-invalid' : ''}`}>
                  <span className="phone-country">
                    <select
                      aria-label={t('País de tu número', 'Country of your number')}
                      value={form.country}
                      onChange={(event) => update({ country: event.target.value })}
                    >
                      {PHONE_COUNTRIES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </span>
                  <input
                    id="reserva-telefono"
                    type="tel"
                    inputMode="tel"
                    autoComplete={form.country === 'OTRO' ? 'tel' : 'tel-national'}
                    enterKeyHint="next"
                    maxLength={24}
                    placeholder={country.placeholder}
                    value={form.phone}
                    onKeyDown={onFieldEnter}
                    onChange={(event) => update({ phone: event.target.value })}
                    onBlur={() => setTouched((current) => ({ ...current, phone: true }))}
                    aria-invalid={Boolean(touched.phone && fieldErrors.phone)}
                    aria-describedby="reserva-telefono-error"
                  />
                </div>
                <p className="field-error" id="reserva-telefono-error">
                  {touched.phone && fieldErrors.phone}
                </p>
              </div>
              <div className="field">
                <label htmlFor="reserva-correo">{t('Tu correo (opcional)', 'Your email (optional)')}</label>
                <input
                  id="reserva-correo"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  maxLength={120}
                  value={form.email}
                  onKeyDown={onFieldEnter}
                  onChange={(event) => update({ email: event.target.value })}
                  onBlur={() => setTouched((current) => ({ ...current, email: true }))}
                  aria-invalid={Boolean(touched.email && fieldErrors.email)}
                  aria-describedby="reserva-correo-error"
                />
                <p className="field-error" id="reserva-correo-error">
                  {touched.email && fieldErrors.email}
                </p>
              </div>

              {/* Campo trampa contra robots: las personas no lo ven ni lo llenan */}
              <div className="trap" aria-hidden="true">
                <label htmlFor="reserva-web">Leave this field empty</label>
                <input id="reserva-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => update({ website: event.target.value })} />
              </div>

              <label className="check">
                <input type="checkbox" checked={form.accepted} onChange={(event) => update({ accepted: event.target.checked })} />
                <span>{t('Leí y acepto las políticas de reserva y cancelación.', 'I have read and accept the booking and cancellation policies.')}</span>
              </label>
              <p className="field-error">{touched.accepted && fieldErrors.accepted}</p>
              <details className="policy-details">
                <summary>{t('Leer las políticas', 'Read the policies')}</summary>
                <ul>
                  {policies.map((policy) => (
                    <li key={policy.q}>
                      <strong>{policy.q}</strong> {policy.a}
                    </li>
                  ))}
                </ul>
              </details>

              {selected && flavor && (
                <dl className="summary">
                  <div>
                    <dt>{t('Clase', 'Class')}</dt>
                    <dd>
                      {selected.discipline?.name}, {formatDateLong(form.date)}
                      {t(', ', ' at ')}
                      {formatTime(selected.slot.time)}
                    </dd>
                  </div>
                  {(selected.slot.coach || selected.discipline?.coaches?.length > 0) && (
                    <div>
                      <dt>Coach</dt>
                      <dd>{selected.slot.coach ?? listNames(selected.discipline.coaches, 'o')}</dd>
                    </div>
                  )}
                  <div>
                    <dt>{t('Bebidas', 'Drinks')}</dt>
                    <dd>
                      {t(
                        `Té ${form.tea === 'frio' ? 'frío' : 'caliente'} y batido de ${pick(flavor, 'name')}`,
                        `${form.tea === 'frio' ? 'Iced' : 'Hot'} tea and a ${pick(flavor, 'name')} shake`,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Total</dt>
                    <dd>{t(`$${price}, se paga por Zelle`, `$${price}, paid via Zelle`)}</dd>
                  </div>
                </dl>
              )}
            </div>
          )}

          {step === 3 && booked && (
            <div className="success">
              <Confetti />
              <p className="success-lead">
                {t(
                  `¡Ya tienes lugar en ${booked.result.discipline}! Solo falta un paso para que sea 100% tuyo: paga aquí por Zelle y toca «Ya pagué».`,
                  `You've got a spot in ${booked.result.discipline}! One last step to make it 100% yours: pay here via Zelle and tap "I've paid".`,
                )}
              </p>
              <PassView pass={booked} config={config} now={now} fresh onUpdate={onPassUpdate} />

              <section className="wa-preview" aria-labelledby="wa-titulo">
                <div className="wa-head">
                  <p id="wa-titulo">{t('Tu mensaje para Tribu', 'Your message to Tribu')}</p>
                  <span>{studioWhatsapp ? t(`Para ${formatPhone(studioWhatsapp)}`, `To ${formatPhone(studioWhatsapp)}`) : t('WhatsApp de Tribu', "Tribu's WhatsApp")}</span>
                </div>
                <p className="wa-hint">
                  {t(
                    'Mándanoslo y así el enlace a tu pase se queda guardado en tu WhatsApp.',
                    'Send it to us and the link to your pass stays saved in your WhatsApp.',
                  )}
                </p>
                <p className="wa-bubble">
                  <WhatsAppText text={whatsappMessage} />
                </p>
                <button type="button" className="text-button" onClick={copyMessage}>
                  <CopyIcon size={16} />
                  {copied ? t('Mensaje copiado', 'Message copied') : t('Copiar mensaje', 'Copy message')}
                </button>
              </section>
            </div>
          )}
      </div>
    </Sheet>
  );
}

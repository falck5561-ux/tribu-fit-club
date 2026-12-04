import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { DAY_NAMES, formatDateLong, formatDateShort, formatTime, sortByWeek, upcomingDates } from '../lib/dates.js';
import { spotsLeft, useMediaQuery } from '../lib/hooks.js';
import { formatPhone, whatsappLink } from '../lib/links.js';
import { buildPassQrText, buildReservationMessage } from '../lib/message.js';
import { PHONE_COUNTRIES, cleanName, isEmail, phoneFromParts } from '../lib/validation.js';
import { Confetti } from './Effects.jsx';
import ZellePay from './ZellePay.jsx';
import { BackIcon, ChatIcon, CheckIcon, CloseIcon, ColdIcon, CopyIcon, HotIcon } from './Icons.jsx';
import PaymentReport from './PaymentReport.jsx';
import ReservationPass from './ReservationPass.jsx';

const STEP_LABELS = ['Clase', 'Bebidas', 'Datos', 'Pago'];
const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const TEA_OPTIONS = [
  { value: 'frio', label: 'Frío', Icon: ColdIcon },
  { value: 'caliente', label: 'Caliente', Icon: HotIcon },
];

/** Muestra el texto como lo verá WhatsApp: *asteriscos* en negritas */
function WhatsAppText({ text }) {
  return text.split('\n').map((line, lineIndex) => (
    <span key={lineIndex} className="wa-line">
      {line.split(/(\*[^*]+\*)/g).map((part, partIndex) =>
        part.startsWith('*') && part.endsWith('*') && part.length > 2 ? (
          <strong key={partIndex}>{part.slice(1, -1)}</strong>
        ) : (
          part
        ),
      )}
      {line === '' ? '\u00a0' : null}
    </span>
  ));
}

const stepVariants = {
  enter: (direction) => ({ x: direction > 0 ? 44 : -44, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction) => ({ x: direction > 0 ? -44 : 44, opacity: 0 }),
};

const PASS_STATUS = { pendiente: 'Pago pendiente', reportada: 'Pago por revisar', pagada: 'Pagado', cancelada: 'Cancelada', liberada: 'Lugar liberado' };

export default function BookingSheet({ config, taken, initial, onClose, onBooked, onRefresh, onPassUpdate }) {
  const { studio, slots, disciplines, flavors, policies } = config;
  const price = studio.priceUsd ?? 20;
  const windowDays = config.bookingWindowDays ?? 21;
  const isWide = useMediaQuery('(min-width: 760px)');
  const dragControls = useDragControls();
  const sheetRef = useRef(null);
  const bodyRef = useRef(null);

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
  // initial.pass: abrir directo el pase de una reserva que ya se hizo en este teléfono
  const savedPass = initial?.pass ?? null;
  const [step, setStep] = useState(savedPass ? 3 : 0);
  const [direction, setDirection] = useState(1);
  const [touched, setTouched] = useState({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(savedPass?.result ?? null);
  const [payStatus, setPayStatus] = useState(savedPass?.result?.status ?? 'pendiente');
  const [copied, setCopied] = useState('');

  const selected = options.find((o) => o.slot.id === form.slotId);
  const flavor = flavors.find((f) => f.id === form.flavorId);

  const country = PHONE_COUNTRIES.find((item) => item.id === form.country) ?? PHONE_COUNTRIES[0];
  const cleanFullName = cleanName(form.fullName);
  const cleanPhone = phoneFromParts(form.country, form.phone);
  const cleanEmail = form.email.trim().toLowerCase();

  const fieldErrors = {
    fullName: !form.fullName.trim()
      ? 'Escribe tu nombre para apartarte el lugar.'
      : !cleanFullName
        ? 'Escribe tu nombre solo con letras, por ejemplo Ana López.'
        : '',
    phone: !form.phone.trim() ? 'Necesitamos tu WhatsApp para confirmarte la clase.' : !cleanPhone ? country.hint : '',
    email: cleanEmail && !isEmail(cleanEmail) ? 'A tu correo le falta algo, ¿lo revisas?' : '',
    accepted: form.accepted ? '' : 'Acepta las políticas para terminar tu reserva.',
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

  function goTo(next) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }

  // Bloquea el scroll de la página, cierra con Escape y devuelve el foco al salir
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  function keepFocusInside(event) {
    if (event.key !== 'Tab' || !sheetRef.current) return;
    const focusable = sheetRef.current.querySelectorAll(FOCUSABLE);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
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
      const bookedPerson = { fullName: reservation.fullName ?? cleanFullName, phone: reservation.phone ?? cleanPhone };
      setResult(reservation);
      goTo(3);
      onBooked?.({ result: reservation, person: bookedPerson, slug: selected?.slot.discipline ?? 'jump' });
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

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('');
    }
  }

  const zelle = result?.zelle ?? studio.zelle ?? {};
  const studioWhatsapp = result?.whatsapp ?? studio.whatsapp;
  const person = savedPass?.person ?? {
    fullName: result?.fullName ?? cleanFullName ?? form.fullName.trim(),
    phone: result?.phone ?? cleanPhone ?? form.phone.trim(),
  };
  const passSlug = savedPass?.slug ?? selected?.slot.discipline ?? 'jump';
  const whatsappMessage = result ? buildReservationMessage(result, person) : '';
  // Pago por Zelle: va primero al terminar de reservar; en "Mi pase" va después del pase
  const payBox = result && (
    <ZellePay className="pay-box" zelle={zelle} amount={result.priceUsd ?? price} code={result.code} headingLevel={3} />
  );
  const passQrText = result ? buildPassQrText(result, person) : '';

  // En "Mi pase" se pregunta el estado real (por si ya se confirmó el pago)
  useEffect(() => {
    if (!savedPass?.result?.code || !savedPass?.person?.phone) return;
    let alive = true;
    api
      .passStatus(savedPass.result.code, savedPass.person.phone)
      .then((pass) => {
        if (!alive) return;
        // "liberada": se canceló sola porque no llegó el pago a tiempo
        const status = pass.status === 'cancelada' && pass.cancelReason === 'sin_pago' ? 'liberada' : pass.status;
        setPayStatus(status);
        onPassUpdate?.(savedPass.result.code, status);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePayStatus(status) {
    setPayStatus(status);
    if (result) onPassUpdate?.(result.code, status);
  }

  const paySection =
    result &&
    (payStatus === 'pagada' ? (
      <PaymentReport code={result.code} phone={person.phone} status="pagada" />
    ) : payStatus === 'cancelada' || payStatus === 'liberada' ? (
      <PaymentReport code={result.code} phone={person.phone} status={payStatus} whatsapp={studio?.whatsapp} />
    ) : (
      <>
        {payBox}
        <PaymentReport
          code={result.code}
          phone={person.phone}
          status={payStatus}
          onStatus={handlePayStatus}
          releaseHours={config.releaseHours ?? 0}
        />
      </>
    ));

  const sheetMotion = isWide
    ? { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } }
    : {
        initial: { y: '100%' },
        animate: { y: 0 },
        exit: { y: '100%' },
        drag: 'y',
        dragControls,
        dragListener: false,
        dragConstraints: { top: 0, bottom: 0 },
        dragElastic: { top: 0, bottom: 0.7 },
        onDragEnd: (event, info) => {
          if (info.offset.y > 110 || info.velocity.y > 700) onClose();
        },
      };

  return (
    <div className="sheet-layer">
      <motion.div
        className="sheet-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />
      <motion.div
        ref={sheetRef}
        className={`sheet ${isWide ? 'sheet-side' : 'sheet-bottom'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserva-titulo"
        tabIndex={-1}
        onKeyDown={keepFocusInside}
        transition={{ type: 'spring', damping: 34, stiffness: 320 }}
        {...sheetMotion}
      >
        <div className="sheet-head">
          {!isWide && (
            <div
              className="sheet-handle"
              onPointerDown={(event) => dragControls.start(event)}
              aria-hidden="true"
            >
              <span />
            </div>
          )}
          <div className="sheet-title-row">
            <h2 id="reserva-titulo">{savedPass ? 'Tu pase' : step === 3 ? '¡Clase reservada!' : 'Reserva tu clase'}</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar">
              <CloseIcon />
            </button>
          </div>
          {!savedPass && (
            <>
              <ol className="stepper" aria-label="Pasos de la reserva">
                {STEP_LABELS.map((label, index) => (
                  <li
                    key={label}
                    className={index < step ? 'is-done' : index === step ? 'is-current' : ''}
                    aria-current={index === step ? 'step' : undefined}
                  >
                    {label}
                  </li>
                ))}
              </ol>
              <div className="stepper-track" aria-hidden="true">
                <motion.span
                  className="stepper-fill"
                  animate={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%` }}
                  transition={{ type: 'spring', stiffness: 200, damping: 30 }}
                />
              </div>
            </>
          )}
        </div>

        <div className="sheet-body" ref={bodyRef}>
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {step === 0 && (
                <div className="pick-list">
                  <p className="step-intro">¿Qué clase se te antoja? Elige el día que mejor te quede.</p>
                  {options.map(({ slot, discipline, dates }) => (
                    <fieldset key={slot.id} className={`pick-group tone-${slot.discipline}`}>
                      <legend>
                        <span className="dot" aria-hidden="true" />
                        <strong>{discipline?.name}</strong>
                        <span>
                          {DAY_NAMES[slot.weekday]}, {formatTime(slot.time)}
                        </span>
                      </legend>
                      <div className="date-chips">
                        {dates.length === 0 && <p className="muted">Sin fechas abiertas por ahora.</p>}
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
                              {isSelected && (
                                <motion.span
                                  layoutId="date-chip-bg"
                                  className="chip-bg"
                                  transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                                />
                              )}
                              <span className="date-chip-date">{formatDateShort(date)}</span>
                              <span className="date-chip-left">
                                {left === 0 ? 'Llena' : left <= 3 ? `¡Solo ${left}!` : `${left} libres`}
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
                  <div className="field-group">
                    <p className="field-label" id="te-label">
                      ¿Cómo quieres tu té?
                    </p>
                    <div className="segmented" role="group" aria-labelledby="te-label">
                      {TEA_OPTIONS.map(({ value, label, Icon }) => {
                        const isSelected = form.tea === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={isSelected}
                            className={isSelected ? 'is-selected' : ''}
                            onClick={() => update({ tea: value })}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="tea-bg"
                                className="chip-bg"
                                transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                              />
                            )}
                            <Icon size={20} />
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="field-group">
                    <p className="field-label" id="sabor-label">
                      Elige el sabor de tu batido de proteína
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
                            <span className="flavor-chip-name">{item.name}</span>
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
                    <label htmlFor="reserva-nombre">Tu nombre completo</label>
                    <input
                      id="reserva-nombre"
                      autoComplete="name"
                      autoCapitalize="words"
                      enterKeyHint="next"
                      maxLength={60}
                      value={form.fullName}
                      onKeyDown={onFieldEnter}
                      onChange={(event) => update({ fullName: event.target.value })}
                      onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                      aria-invalid={Boolean(touched.fullName && fieldErrors.fullName)}
                      aria-describedby="reserva-nombre-error"
                    />
                    <p className="field-error" id="reserva-nombre-error">
                      {touched.fullName && fieldErrors.fullName}
                    </p>
                  </div>
                  <div className="field">
                    <label htmlFor="reserva-telefono">Tu WhatsApp</label>
                    <div className={`phone-field ${touched.phone && fieldErrors.phone ? 'is-invalid' : ''}`}>
                      <span className="phone-country">
                        <select
                          aria-label="País de tu número"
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
                        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                        aria-invalid={Boolean(touched.phone && fieldErrors.phone)}
                        aria-describedby="reserva-telefono-error"
                      />
                    </div>
                    <p className="field-error" id="reserva-telefono-error">
                      {touched.phone && fieldErrors.phone}
                    </p>
                  </div>
                  <div className="field">
                    <label htmlFor="reserva-correo">Tu correo (opcional)</label>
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
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      aria-invalid={Boolean(touched.email && fieldErrors.email)}
                      aria-describedby="reserva-correo-error"
                    />
                    <p className="field-error" id="reserva-correo-error">
                      {touched.email && fieldErrors.email}
                    </p>
                  </div>

                  {/* Campo trampa contra robots: las personas no lo ven ni lo llenan */}
                  <div className="trap" aria-hidden="true">
                    <label htmlFor="reserva-web">Deja este campo vacío</label>
                    <input
                      id="reserva-web"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(event) => update({ website: event.target.value })}
                    />
                  </div>

                  <label className="check">
                    <input
                      type="checkbox"
                      checked={form.accepted}
                      onChange={(event) => update({ accepted: event.target.checked })}
                    />
                    <span>Leí y acepto las políticas de reserva y cancelación.</span>
                  </label>
                  <p className="field-error">{touched.accepted && fieldErrors.accepted}</p>
                  <details className="policy-details">
                    <summary>Leer las políticas</summary>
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
                        <dt>Clase</dt>
                        <dd>
                          {selected.discipline?.name}, {formatDateLong(form.date)}, {formatTime(selected.slot.time)}
                        </dd>
                      </div>
                      <div>
                        <dt>Bebidas</dt>
                        <dd>
                          Té {form.tea === 'frio' ? 'frío' : 'caliente'} y batido de {flavor.name}
                        </dd>
                      </div>
                      <div>
                        <dt>Total</dt>
                        <dd>${price}, se paga por Zelle</dd>
                      </div>
                    </dl>
                  )}
                </div>
              )}

              {step === 3 && result && (
                <div className="success">
                  {!savedPass && <Confetti />}
                  <p className="success-lead">
                    {savedPass
                      ? payStatus === 'pagada'
                        ? `Aquí está tu pase para ${result.discipline}. Tu pago ya está confirmado: solo muéstralo al llegar.`
                        : `Aquí está tu pase para ${result.discipline}. Si todavía no pagas, puedes hacerlo desde aquí y tocar «Ya pagué».`
                      : `¡Qué emoción! Tu lugar en ${result.discipline} ya está apartado. Para que sea tuyo, paga aquí por Zelle y toca «Ya pagué».`}
                  </p>

                  {!savedPass && paySection}

                  <ReservationPass
                    reservation={result}
                    person={person}
                    qrText={passQrText}
                    slug={passSlug}
                    place={studio.address}
                    status={PASS_STATUS[payStatus] ?? 'Reservada'}
                  />
                  <p className="pass-hint">
                    {savedPass
                      ? 'Muéstralo al llegar al estudio.'
                      : 'Toma captura y muéstralo al llegar. También queda guardado en este teléfono, en el botón Mi pase.'}
                  </p>
                  {savedPass && paySection}

                  <section className="wa-preview" aria-labelledby="wa-titulo">
                    <div className="wa-head">
                      <p id="wa-titulo">Tu mensaje para Tribu</p>
                      <span>{studioWhatsapp ? `Para ${formatPhone(studioWhatsapp)}` : 'WhatsApp de Tribu'}</span>
                    </div>
                    <p className="wa-bubble">
                      <WhatsAppText text={whatsappMessage} />
                    </p>
                    <button type="button" className="text-button" onClick={() => copy(whatsappMessage, 'message')}>
                      <CopyIcon size={16} />
                      {copied === 'message' ? 'Mensaje copiado' : 'Copiar mensaje'}
                    </button>
                  </section>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="sheet-foot">
          <AnimatePresence>
            {error && (
              <motion.p
                className="form-error"
                role="alert"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
          {step < 3 ? (
            <div className="sheet-actions">
              {step > 0 && (
                <button type="button" className="button button-ghost" onClick={() => goTo(step - 1)}>
                  <BackIcon size={18} />
                  Atrás
                </button>
              )}
              <button
                type="button"
                className="button button-primary sheet-next"
                onClick={handleNext}
                disabled={sending || (step < 2 && !canContinue)}
              >
                {step === 2 ? (sending ? 'Reservando…' : `Reservar mi clase por $${price}`) : 'Siguiente'}
              </button>
            </div>
          ) : (
            <div className="sheet-actions">
              <button type="button" className="button button-ghost" onClick={onClose}>
                Cerrar
              </button>
              <a
                className="button button-whatsapp sheet-next"
                href={whatsappLink(studioWhatsapp, whatsappMessage)}
                target="_blank"
                rel="noreferrer"
              >
                <ChatIcon size={18} />
                Enviar por WhatsApp
              </a>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

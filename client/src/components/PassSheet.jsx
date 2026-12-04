import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { formatDateShort, formatTime } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { whatsappLink } from '../lib/links.js';
import { normalizeCode, passFromServer, passMoment } from '../lib/passes.js';
import { PHONE_COUNTRIES, phoneFromParts } from '../lib/validation.js';
import { BackIcon, ChatIcon, TicketIcon } from './Icons.jsx';
import PassView from './PassView.jsx';
import Sheet from './Sheet.jsx';

function FindPass({ initialCode, studioWhatsapp, onFound, now, formId }) {
  const [code, setCode] = useState(initialCode ?? '');
  const [country, setCountry] = useState('US');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const phoneRef = useRef(null);
  const countryInfo = PHONE_COUNTRIES.find((item) => item.id === country) ?? PHONE_COUNTRIES[0];

  async function submit(event) {
    event.preventDefault();
    const cleanCode = normalizeCode(code);
    const cleanPhone = phoneFromParts(country, phone);
    if (!cleanCode) {
      setError(t('Revisa tu código: son 5 letras o números después de TRB-, por ejemplo TRB-AB2CD.', 'Check your code: 5 letters or numbers after TRB-, for example TRB-AB2CD.'));
      return;
    }
    if (!cleanPhone) {
      setError(countryInfo.hint);
      phoneRef.current?.focus();
      return;
    }
    setSending(true);
    setError('');
    try {
      const pass = passFromServer(await api.passStatus(cleanCode, cleanPhone));
      if (passMoment(pass, now) === 'over') {
        setError(t('Esa clase ya pasó, así que su pase ya no está vigente.', 'That class already took place, so its pass has expired.'));
        return;
      }
      onFound(pass);
    } catch (requestError) {
      setError(
        requestError.status === 404
          ? t(
              'No encontramos un pase con ese código y ese WhatsApp. Revisa que sea el mismo número con el que reservaste.',
              "We couldn't find a pass with that code and WhatsApp number. Make sure it's the same number you booked with.",
            )
          : requestError.message,
      );
    } finally {
      setSending(false);
    }
  }

  const helpMessage = t(
    '¡Hola, Tribu! Reservé una clase y no encuentro mi código. Mi nombre es ',
    "Hi Tribu! I booked a class and can't find my code. My name is ",
  );

  return (
    <form id={formId} className="find-pass" onSubmit={submit} noValidate>
      <p className="step-intro">
        {t(
          'Escribe el código de tu reserva y el WhatsApp con el que reservaste. Así puedes ver tu pase y avisar que ya pagaste desde cualquier teléfono.',
          'Enter your booking code and the WhatsApp number you booked with. You can see your pass and tell us you paid from any phone.',
        )}
      </p>
      <div className="field">
        <label htmlFor="buscar-codigo">{t('Código de tu reserva', 'Booking code')}</label>
        <input
          id="buscar-codigo"
          className="code-input"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          placeholder="TRB-AB2CD"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setError('');
          }}
        />
      </div>
      <div className="field">
        <label htmlFor="buscar-telefono">{t('Tu WhatsApp', 'Your WhatsApp')}</label>
        <div className="phone-field">
          <span className="phone-country">
            <select aria-label={t('País de tu número', 'Country of your number')} value={country} onChange={(event) => setCountry(event.target.value)}>
              {PHONE_COUNTRIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </span>
          <input
            ref={phoneRef}
            id="buscar-telefono"
            type="tel"
            inputMode="tel"
            autoComplete={country === 'OTRO' ? 'tel' : 'tel-national'}
            maxLength={24}
            placeholder={countryInfo.placeholder}
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setError('');
            }}
          />
        </div>
      </div>
      <AnimatePresence>
        {error && (
          <motion.p className="form-error" role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      <button type="submit" className="button button-primary button-wide" disabled={sending}>
        {sending ? t('Buscando…', 'Looking…') : t('Ver mi pase', 'Show my pass')}
      </button>

      <div className="find-help">
        <h3>{t('¿Dónde está mi código?', 'Where is my code?')}</h3>
        <p>
          {t(
            'Empieza con TRB- y está en tu pase y en el mensaje que nos mandaste por WhatsApp al reservar. Si no lo encuentras, escríbenos y te lo pasamos.',
            "It starts with TRB- and it's on your pass and in the WhatsApp message you sent us when you booked. Can't find it? Message us and we'll send it to you.",
          )}
        </p>
        <a className="button button-ghost button-small" href={whatsappLink(studioWhatsapp, helpMessage)} target="_blank" rel="noreferrer">
          <ChatIcon size={16} />
          {t('Pedir mi código por WhatsApp', 'Ask for my code on WhatsApp')}
        </a>
      </div>
    </form>
  );
}

/**
 * "Mi pase": los pases guardados en este navegador y, si no hay o es de otro teléfono,
 * la búsqueda con el código y el WhatsApp de la reserva.
 */
export default function PassSheet({ passes, now, config, initialCode, findCode, onClose, onFound, onUpdate }) {
  const startCode = initialCode ?? findCode;
  const known = passes.find((item) => item.result.code === startCode) ?? (findCode ? null : passes[0]);
  const [view, setView] = useState(known ? 'pass' : 'find');
  const [currentCode, setCurrentCode] = useState(known?.result.code ?? null);
  const bodyRef = useRef(null);
  const current = passes.find((item) => item.result.code === currentCode) ?? passes[0];
  const showingPass = view === 'pass' && current;
  const studioWhatsapp = config.studio?.whatsapp;

  function showPass(code) {
    setCurrentCode(code);
    setView('pass');
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }

  function handleFound(pass) {
    onFound(pass);
    showPass(pass.result.code);
  }

  const title = !showingPass ? t('Busca tu pase', 'Find your pass') : passes.length > 1 ? t('Mis pases', 'My passes') : t('Tu pase', 'Your pass');

  const head =
    showingPass && passes.length > 1 ? (
      <div className="pass-tabs" role="tablist" aria-label={t('Tus pases', 'Your passes')}>
        {passes.map((item) => {
          const selected = item.result.code === current.result.code;
          const moment = passMoment(item, now);
          return (
            <button
              key={item.result.code}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`pass-tab tone-${item.slug ?? 'jump'} ${selected ? 'is-selected' : ''}`}
              onClick={() => showPass(item.result.code)}
            >
              <span className="dot" aria-hidden="true" />
              <span>
                <strong>{item.result.discipline}</strong>
                <small>
                  {moment === 'live'
                    ? t('En curso', 'Now')
                    : moment === 'today'
                      ? `${t('Hoy', 'Today')}, ${formatTime(item.result.time)}`
                      : formatDateShort(item.result.date)}
                </small>
              </span>
              {item.result.status === 'pendiente' && <span className="pass-tab-due" title={t('Falta pagar', 'Payment due')} />}
            </button>
          );
        })}
      </div>
    ) : null;

  const foot = showingPass ? (
    <div className="sheet-actions">
      <button type="button" className="button button-ghost" onClick={onClose}>
        {t('Cerrar', 'Close')}
      </button>
      <a
        className="button button-whatsapp sheet-next"
        href={whatsappLink(
          studioWhatsapp,
          t(`¡Hola, Tribu! Tengo una pregunta sobre mi reserva ${current.result.code}.`, `Hi Tribu! I have a question about my booking ${current.result.code}.`),
        )}
        target="_blank"
        rel="noreferrer"
      >
        <ChatIcon size={18} />
        {t('Escribir a Tribu', 'Message Tribu')}
      </a>
    </div>
  ) : (
    <div className="sheet-actions">
      {passes.length > 0 ? (
        <button type="button" className="button button-ghost button-wide" onClick={() => showPass(currentCode ?? passes[0].result.code)}>
          <BackIcon size={18} />
          {t('Volver a mis pases', 'Back to my passes')}
        </button>
      ) : (
        <button type="button" className="button button-ghost button-wide" onClick={onClose}>
          {t('Cerrar', 'Close')}
        </button>
      )}
    </div>
  );

  return (
    <Sheet ref={bodyRef} title={title} titleId="pase-titulo" onClose={onClose} head={head} foot={foot}>
      {showingPass ? (
        <>
          <PassView key={current.result.code} pass={current} config={config} now={now} onUpdate={onUpdate} />
          <button type="button" className="text-button find-other" onClick={() => setView('find')}>
            <TicketIcon size={16} />
            {t('¿Reservaste desde otro teléfono? Busca ese pase', 'Booked from another phone? Find that pass')}
          </button>
        </>
      ) : (
        <FindPass
          formId="buscar-pase"
          initialCode={findCode ?? ''}
          studioWhatsapp={studioWhatsapp}
          onFound={handleFound}
          now={now}
        />
      )}
    </Sheet>
  );
}

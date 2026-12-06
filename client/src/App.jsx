import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Fragment, Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import BookingSheet from './components/BookingSheet.jsx';
import Disciplines from './components/Disciplines.jsx';
import Drinks from './components/Drinks.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Footer from './components/Footer.jsx';
import Hero from './components/Hero.jsx';
import Motivation from './components/Motivation.jsx';
import Navbar from './components/Navbar.jsx';
import PassSheet from './components/PassSheet.jsx';
import Policies from './components/Policies.jsx';
import Schedule from './components/Schedule.jsx';
import StickyCta from './components/StickyCta.jsx';
import Steps from './components/Steps.jsx';
import Studio from './components/Studio.jsx';
import Vibe from './components/Vibe.jsx';
import { Contact, FinalCta } from './components/Visit.jsx';
import { setStudioTimeZone } from './lib/dates.js';
import { useHashRoute, useStudioData, useTheme } from './lib/hooks.js';
import { t, useLang } from './lib/i18n.js';
import { sectionLink, setHash } from './lib/nav.js';
import { normalizeCode, usePasses } from './lib/passes.js';
import { nextOpenClass } from './lib/schedule.js';

const AdminPage = lazy(() => import('./components/AdminPage.jsx'));

/** #pass/TRB-XXXXX: enlace directo a un pase (lo mandan Tribu o la clienta a sí misma) */
function passCodeFromHash() {
  const match = window.location.hash.match(/^#pass\/([A-Za-z0-9-]{5,12})$/);
  return match ? normalizeCode(match[1]) : null;
}

function LoadingBand() {
  return (
    <section className="band" aria-busy="true">
      <div className="wrap">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-block" />
      </div>
    </section>
  );
}

function ErrorBand({ message, onRetry }) {
  return (
    <section className="band">
      <div className="wrap error-band" role="alert">
        <h2>{t('Ups, no pudimos cargar los horarios', "Oops, we couldn't load the schedule")}</h2>
        <p>{message}</p>
        <button type="button" className="button button-primary" onClick={onRetry}>
          {t('Intentar otra vez', 'Try again')}
        </button>
      </div>
    </section>
  );
}

export default function App() {
  const [lang, changeLang] = useLang();
  const [theme, toggleTheme] = useTheme();
  const hashRoute = useHashRoute();
  const [route, setRoute] = useState(hashRoute);
  const { status, config, taken, error, reload, refreshTaken } = useStudioData();
  // Fechas y cuentas regresivas con la hora del estudio (se fija antes de dibujar lo demás)
  setStudioTimeZone(config?.timeZone);
  // sheet: { type: 'booking', preset } o { type: 'pass', findCode }
  const [sheet, setSheet] = useState(null);
  const { passes, now, savePass, updatePass } = usePasses(config?.timeZone ?? 'America/Denver');

  // El #admin de la URL sigue funcionando, pero la app no depende de él
  useEffect(() => setRoute(hashRoute), [hashRoute]);

  useEffect(() => {
    document.title = t('Tribu Fit Club · Clases y reservas', 'Tribu Fit Club · Classes and bookings');
  }, [lang]);

  // Enlace a un pase: lo abre (si está en este teléfono) o pide el WhatsApp para traerlo
  useEffect(() => {
    const openFromHash = () => {
      const code = passCodeFromHash();
      if (!code) return;
      setSheet({ type: 'pass', findCode: code });
      setHash('');
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);

  const openBooking = useCallback((preset = {}) => setSheet({ type: 'booking', preset }), []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const openPass = useCallback(() => setSheet({ type: 'pass' }), []);
  const handleBooked = useCallback(
    (pass) => {
      savePass(pass);
      refreshTaken();
    },
    [savePass, refreshTaken],
  );

  const openAdmin = useCallback(() => {
    setRoute('admin');
    setHash('admin');
    window.scrollTo(0, 0);
  }, []);
  const exitAdmin = useCallback(() => {
    setRoute('site');
    setHash('');
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (route === 'admin') setSheet(null);
  }, [route]);

  const price = config?.studio?.priceUsd ?? 20;
  const ready = status === 'ready' && config;
  // La próxima clase real con lugar, para el inicio (se recalcula cuando cambia la hora del pase)
  const heroNext = useMemo(
    () => (ready ? nextOpenClass(config.slots, config.bookingWindowDays ?? 21, taken) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, config, taken, now?.minutes],
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Al cambiar de idioma se vuelve a dibujar todo con los textos nuevos */}
      <Fragment key={lang}>
      <ErrorBoundary full>
      {route === 'admin' ? (
        <Suspense fallback={<LoadingBand />}>
          <AdminPage
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onChangeLang={changeLang}
            onExit={exitAdmin}
            config={config}
            onConfigChange={reload}
          />
        </Suspense>
      ) : (
        <>
          <a className="skip-link" {...sectionLink('clases')}>
            {t('Saltar al contenido', 'Skip to content')}
          </a>
          <Navbar
            theme={theme}
            onToggleTheme={toggleTheme}
            lang={lang}
            onChangeLang={changeLang}
            onBook={openBooking}
            passes={passes}
            onOpenPass={openPass}
          />
          <main>
            <Hero
              price={price}
              address={config?.studio?.address}
              onBook={openBooking}
              onOpenPass={openPass}
              hasPass={passes.length > 0}
              next={heroNext}
              disciplines={config?.disciplines}
            />
            <Motivation />
            {status === 'error' && <ErrorBand message={error} onRetry={reload} />}
            {status === 'loading' && !config && <LoadingBand />}
            {ready && (
              <>
                <Disciplines
                  profiles={config.profiles}
                  disciplines={config.disciplines}
                  slots={config.slots}
                  taken={taken}
                  windowDays={config.bookingWindowDays ?? 21}
                  onBook={openBooking}
                />
                <Drinks flavors={config.flavors} onBook={openBooking} />
                <Schedule
                  slots={config.slots}
                  disciplines={config.disciplines}
                  taken={taken}
                  windowDays={config.bookingWindowDays ?? 21}
                  onBook={openBooking}
                />
                <Studio disciplines={config.disciplines} profiles={config.profiles} />
                <Vibe />
                <Steps price={price} onBook={openBooking} onOpenPass={openPass} />
                <Policies policies={t(config.policies, config.policiesEn?.length ? config.policiesEn : config.policies)} />
                <Contact studio={config.studio} />
                <FinalCta price={price} onBook={openBooking} />
              </>
            )}
          </main>
          <Footer onOpenAdmin={openAdmin} address={config?.studio?.address} lang={lang} onChangeLang={changeLang} />
          <StickyCta price={price} hidden={Boolean(sheet)} onBook={openBooking} passes={passes} now={now} onOpenPass={openPass} />
        </>
      )}
      </ErrorBoundary>

      <ErrorBoundary floating onRetry={closeSheet}>
      <AnimatePresence>
        {sheet?.type === 'booking' && ready && (
          <BookingSheet
            key="reserva"
            config={config}
            taken={taken}
            now={now}
            initial={sheet.preset}
            onClose={closeSheet}
            onBooked={handleBooked}
            onRefresh={refreshTaken}
            onPassUpdate={updatePass}
          />
        )}
        {sheet?.type === 'pass' && ready && (
          <PassSheet
            key="pase"
            passes={passes}
            now={now}
            config={config}
            findCode={sheet.findCode}
            onClose={closeSheet}
            onFound={savePass}
            onUpdate={updatePass}
          />
        )}
      </AnimatePresence>
      </ErrorBoundary>
      </Fragment>
    </MotionConfig>
  );
}

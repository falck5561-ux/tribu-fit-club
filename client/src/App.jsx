import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import AdminPage from './components/AdminPage.jsx';
import BookingSheet from './components/BookingSheet.jsx';
import Disciplines from './components/Disciplines.jsx';
import Drinks from './components/Drinks.jsx';
import Footer from './components/Footer.jsx';
import Hero from './components/Hero.jsx';
import Motivation from './components/Motivation.jsx';
import Navbar from './components/Navbar.jsx';
import Policies from './components/Policies.jsx';
import Schedule from './components/Schedule.jsx';
import StickyCta from './components/StickyCta.jsx';
import Steps from './components/Steps.jsx';
import Studio from './components/Studio.jsx';
import Vibe from './components/Vibe.jsx';
import { Contact, FinalCta } from './components/Visit.jsx';
import { useHashRoute, useMyPass, useStudioData, useTheme } from './lib/hooks.js';
import { sectionLink, setHash } from './lib/nav.js';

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
        <h2>Ups, no pudimos cargar los horarios</h2>
        <p>{message}</p>
        <button type="button" className="button button-primary" onClick={onRetry}>
          Intentar otra vez
        </button>
      </div>
    </section>
  );
}

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const hashRoute = useHashRoute();
  const [route, setRoute] = useState(hashRoute);
  const { status, config, taken, error, reload, refreshTaken } = useStudioData();
  const [booking, setBooking] = useState(null);
  const [myPass, saveMyPass] = useMyPass();

  // El #admin de la URL sigue funcionando, pero la app no depende de él
  useEffect(() => setRoute(hashRoute), [hashRoute]);

  const openBooking = useCallback((preset = {}) => setBooking(preset), []);
  const closeBooking = useCallback(() => setBooking(null), []);
  const openPass = useCallback(() => myPass && setBooking({ pass: myPass }), [myPass]);
  // El pase guardado en el teléfono se actualiza cuando cambia el estado del pago
  const updatePassStatus = useCallback(
    (code, status) => {
      if (myPass?.result?.code === code && myPass.result.status !== status) {
        saveMyPass({ ...myPass, result: { ...myPass.result, status } });
      }
    },
    [myPass, saveMyPass],
  );
  const handleBooked = useCallback(
    (booked) => {
      saveMyPass(booked);
      refreshTaken();
    },
    [saveMyPass, refreshTaken],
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
    if (route === 'admin') setBooking(null);
  }, [route]);

  const price = config?.studio?.priceUsd ?? 20;
  const ready = status === 'ready' && config;

  return (
    <MotionConfig reducedMotion="user">
      {route === 'admin' ? (
        <AdminPage theme={theme} onToggleTheme={toggleTheme} onExit={exitAdmin} config={config} onConfigChange={reload} />
      ) : (
        <>
          <a className="skip-link" {...sectionLink('clases')}>
            Saltar al contenido
          </a>
          <Navbar
            theme={theme}
            onToggleTheme={toggleTheme}
            onBook={openBooking}
            hasPass={Boolean(myPass)}
            onOpenPass={openPass}
          />
          <main>
            <Hero price={price} address={config?.studio?.address} onBook={openBooking} />
            <Motivation />
            {status === 'error' && <ErrorBand message={error} onRetry={reload} />}
            {status === 'loading' && !config && <LoadingBand />}
            {ready && (
              <>
                <Disciplines disciplines={config.disciplines} slots={config.slots} onBook={openBooking} />
                <Drinks flavors={config.flavors} onBook={openBooking} />
                <Schedule
                  slots={config.slots}
                  disciplines={config.disciplines}
                  taken={taken}
                  windowDays={config.bookingWindowDays ?? 21}
                  onBook={openBooking}
                />
                <Studio disciplines={config.disciplines} />
                <Vibe />
                <Steps price={price} onBook={openBooking} />
                <Policies policies={config.policies} />
                <Contact studio={config.studio} />
                <FinalCta price={price} onBook={openBooking} />
              </>
            )}
          </main>
          <Footer onOpenAdmin={openAdmin} address={config?.studio?.address} />
          <StickyCta
            price={price}
            hidden={Boolean(booking)}
            onBook={openBooking}
            myPass={myPass}
            onOpenPass={openPass}
          />
        </>
      )}

      <AnimatePresence>
        {booking && ready && (
          <BookingSheet
            key="reserva"
            config={config}
            taken={taken}
            initial={booking}
            onClose={closeBooking}
            onBooked={handleBooked}
            onRefresh={refreshTaken}
            onPassUpdate={updatePassStatus}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

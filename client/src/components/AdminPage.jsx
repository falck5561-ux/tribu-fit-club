import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, isDemo } from '../lib/api.js';
import { addDaysISO, todayISO } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import ClassesTab from './admin/ClassesTab.jsx';
import PageTab from './admin/PageTab.jsx';
import PaymentsTab from './admin/PaymentsTab.jsx';
import ReservationsTab from './admin/ReservationsTab.jsx';
import ScheduleTab from './admin/ScheduleTab.jsx';
import StatsTab from './admin/StatsTab.jsx';
import TeamTab from './admin/TeamTab.jsx';
import { RefreshIcon } from './Icons.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import { useGlide } from './Glide.jsx';
import { Wordmark } from './Logo.jsx';
import { LangToggle, ThemeToggle } from './Navbar.jsx';

const SESSION_KEY = 'tribu-panel-sesion';
// Si nadie usa el panel en 30 minutos se cierra solo (por si el teléfono queda prestado o desbloqueado)
const IDLE_LIMIT_MS = 30 * 60 * 1000;

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

function saveSession(value) {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // sin almacenamiento: la sesión vive mientras la pestaña está abierta
  }
}

/* ---------- Entrar y crear la primera cuenta ---------- */

function LoginForm({ onSession }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', password: '', name: '', setupKey: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin
      .setupStatus()
      .then(({ needsSetup }) => needsSetup && setMode('setup'))
      .catch(() => {});
  }, []);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  async function submit(event) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const session =
        mode === 'setup'
          ? await api.admin.setup({
              setupKey: form.setupKey.trim(),
              name: form.name,
              username: form.username,
              password: form.password,
            })
          : await api.admin.login(form.username, form.password);
      onSession({ token: session.token, staff: session.staff });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  // Solo en la vista previa: entra con las cuentas de ejemplo sin escribir nada
  async function quickEntry(username) {
    setSending(true);
    setError('');
    try {
      const session = await api.admin.demoLogin(username);
      onSession({ token: session.token, staff: session.staff });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  const isSetup = mode === 'setup';
  return (
    <form className="admin-login" onSubmit={submit}>
      <h1>{isSetup ? t('Crea la cuenta de administradora', 'Create the admin account') : t('Entra al panel', 'Sign in to the panel')}</h1>
      <p className="muted">
        {isSetup
          ? t(
              'Es la primera vez que se abre el panel. Usa la clave de instalación (ADMIN_TOKEN del servidor) una sola vez para crear tu cuenta.',
              "This is the first time the panel is opened. Use the setup key (the server's ADMIN_TOKEN) once to create your account.",
            )
          : t('Cada persona del equipo entra con su propio correo o usuario.', 'Everyone on the team signs in with their own email or username.')}
      </p>
      {isSetup && (
        <>
          <div className="field">
            <label htmlFor="panel-clave-instalacion">{t('Clave de instalación', 'Setup key')}</label>
            <input
              id="panel-clave-instalacion"
              type="password"
              autoComplete="off"
              value={form.setupKey}
              onChange={(event) => update({ setupKey: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="panel-nombre">{t('Tu nombre', 'Your name')}</label>
            <input id="panel-nombre" autoComplete="name" value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor="panel-usuario">{t('Correo o usuario', 'Email or username')}</label>
        <input
          id="panel-usuario"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={form.username}
          onChange={(event) => update({ username: event.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor="panel-contrasena">{t('Contraseña', 'Password')}</label>
        <input
          id="panel-contrasena"
          type="password"
          autoComplete={isSetup ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={(event) => update({ password: event.target.value })}
        />
      </div>
      <button type="submit" className="button button-primary" disabled={sending || !form.username || !form.password}>
        {sending ? t('Entrando…', 'Signing in…') : isSetup ? t('Crear cuenta y entrar', 'Create account and sign in') : t('Entrar', 'Sign in')}
      </button>
      {isDemo() && !isSetup && (
        <div className="demo-entry">
          <p className="sample-note">
            <span>{t('Vista previa: entra con una cuenta de ejemplo para ver cómo funciona.', 'Preview: sign in with a sample account to see how it works.')}</span>
          </p>
          <div className="demo-entry-buttons">
            <button type="button" className="button button-ghost button-small" disabled={sending} onClick={() => quickEntry('admin')}>
              {t('Ver como administradora', 'View as admin')}
            </button>
            <button type="button" className="button button-ghost button-small" disabled={sending} onClick={() => quickEntry('karina')}>
              {t('Ver como coach', 'View as coach')}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!isDemo() && (
        <button type="button" className="text-button" onClick={() => setMode(isSetup ? 'login' : 'setup')}>
          {isSetup
            ? t('Ya tengo cuenta', 'I already have an account')
            : t('¿Olvidaste tu contraseña de administradora? Usa la clave de instalación', 'Forgot the admin password? Use the setup key')}
        </button>
      )}
    </form>
  );
}

/* ---------- Panel ---------- */

const adminTabs = () => [
  { id: 'clases', label: t('Clases', 'Classes') },
  { id: 'pagos', label: t('Pagos', 'Payments') },
  { id: 'reservas', label: t('Reservas', 'Bookings') },
  { id: 'pagina', label: t('Página web', 'Website') },
  { id: 'horarios', label: t('Horarios', 'Schedule') },
  { id: 'estadisticas', label: t('Estadísticas', 'Stats') },
  { id: 'equipo', label: t('Equipo', 'Team') },
];
const coachTabs = () => [{ id: 'clases', label: t('Mis clases', 'My classes') }];

export default function AdminPage({ theme, onToggleTheme, lang, onChangeLang, onExit, config, onConfigChange }) {
  const [session, setSession] = useState(readSession);
  useEffect(() => saveSession(session), [session]);
  const [tab, setTab] = useState('clases');
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const token = session?.token;
  const staff = session?.staff;
  const isAdmin = staff?.role === 'admin';
  const tabs = isAdmin ? adminTabs() : coachTabs();
  const tabGlide = useGlide(tab, { watch: `${tabs.length}|${Boolean(token)}` });
  const windowDays = config?.bookingWindowDays ?? 21;

  const signOut = useCallback(
    (message = '') => {
      if (token) api.admin.logout(token);
      setSession(null);
      setRows(null);
      setTab('clases');
      setError(message);
    },
    [token],
  );

  // Admin: 3 meses atrás para las estadísticas; coach: 2 semanas atrás
  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const member = await api.admin.me(token);
      // Un perfil de maestro puede cambiar de nombre mientras su sesión sigue abierta.
      setSession((current) => current?.token === token ? { token, staff: member } : current);
      if (member.role !== 'admin') setTab('clases');
      const from = addDaysISO(todayISO(), member.role === 'admin' ? -89 : -14);
      // Hasta dos meses adelante: aunque se acorte la anticipación, se siguen viendo las reservas que ya había
      const to = addDaysISO(todayISO(), Math.max(windowDays, 62));
      setRows(await api.admin.list(token, { from, to }));
    } catch (requestError) {
      if (requestError.status === 401) signOut(requestError.message);
      else setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token, windowDays, signOut]);

  useEffect(() => {
    load();
  }, [load]);

  // Cierre por inactividad
  useEffect(() => {
    if (!token) return undefined;
    let lastActivity = Date.now();
    const touch = () => {
      lastActivity = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActivity >= IDLE_LIMIT_MS) {
        signOut(t('Cerramos el panel porque no se usó en 30 minutos. Vuelve a entrar.', 'We closed the panel because it was idle for 30 minutes. Please sign in again.'));
      }
    }, 30 * 1000);
    return () => {
      clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, touch));
    };
  }, [token, signOut]);

  /** Cambia una reserva en la lista sin volver a cargar todo */
  const patchRow = useCallback((id, changes) => {
    setRows((list) => list?.map((row) => (row.id === id ? { ...row, ...changes } : row)) ?? list);
  }, []);

  /** Agrega una reserva nueva a la lista (por ejemplo, alguien que llegó sin reservar) */
  const addRow = useCallback((row) => {
    setRows((list) => (list ? [...list, row] : [row]));
  }, []);

  const handleError = useCallback(
    (requestError) => {
      if (requestError.status === 401) signOut(requestError.message);
      else setError(requestError.message);
    },
    [signOut],
  );

  const toReview = useMemo(() => (rows || []).filter((row) => row.status === 'reportada').length, [rows]);
  const shared = { token, staff, rows: rows || [], config, patchRow, addRow, onError: handleError, reload: load };

  return (
    <div className="admin">
      <header className="admin-head">
        <button type="button" className="nav-brand admin-back" onClick={onExit} aria-label={t('Volver a la página de Tribu', 'Back to the Tribu website')}>
          <Wordmark />
        </button>
        <div className="admin-head-actions">
          {staff && (
            <span className="admin-who">
              {staff.name}
              <small>{isAdmin ? t('Administradora', 'Admin') : 'Coach'}</small>
            </span>
          )}
          <LangToggle lang={lang} onChange={onChangeLang} className="admin-lang" />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {token && (
            <button type="button" className="button button-ghost button-small" onClick={() => signOut()}>
              {t('Salir', 'Sign out')}
            </button>
          )}
        </div>
      </header>

      <main className="wrap admin-main">
        {!token ? (
          <>
            <LoginForm
              onSession={(value) => {
                setSession(value);
                setError('');
              }}
            />
            {error && (
              <p className="form-error admin-login-note" role="alert">
                {error}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="admin-title-row">
              <h1>{isAdmin ? t('Panel de Tribu', 'Tribu panel') : t(`Hola, ${staff.name}`, `Hi, ${staff.name}`)}</h1>
              <button
                type="button"
                className="icon-button"
                onClick={load}
                aria-label={t('Actualizar', 'Refresh')}
                title={t('Actualizar', 'Refresh')}
                disabled={loading}
              >
                <RefreshIcon size={20} className={loading ? 'spin' : ''} />
              </button>
            </div>

            {tabs.length > 1 && (
              <nav className="admin-tabs" aria-label={t('Secciones del panel', 'Panel sections')} ref={tabGlide.trackRef}>
                {tabGlide.element}
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={tab === item.id ? 'page' : undefined}
                    className={tab === item.id ? 'is-selected' : ''}
                    onClick={(event) => {
                      setTab(item.id);
                      event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
                    }}
                  >
                    {item.label}
                    {item.id === 'pagos' && toReview > 0 && <span className="admin-tab-count">{toReview}</span>}
                  </button>
                ))}
              </nav>
            )}

            {isDemo() && (
              <p className="sample-note">
                {t(
                  'Vista previa: el historial es de ejemplo y todo se guarda solo en este navegador.',
                  'Preview: the history is sample data and everything is saved only in this browser.',
                )}
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {!rows && loading && <p className="muted">{t('Cargando…', 'Loading…')}</p>}

            <ErrorBoundary key={tab}>
            {rows && tab === 'clases' && <ClassesTab {...shared} />}
            {rows && isAdmin && tab === 'pagos' && <PaymentsTab {...shared} />}
            {rows && isAdmin && tab === 'reservas' && <ReservationsTab {...shared} />}
            {rows && isAdmin && tab === 'estadisticas' && <StatsTab {...shared} />}
            {isAdmin && tab === 'pagina' && <PageTab {...shared} onConfigChange={onConfigChange} />}
            {isAdmin && tab === 'horarios' && <ScheduleTab {...shared} onConfigChange={onConfigChange} />}
            {isAdmin && tab === 'equipo' && <TeamTab {...shared} />}
            </ErrorBoundary>
          </>
        )}
      </main>
    </div>
  );
}

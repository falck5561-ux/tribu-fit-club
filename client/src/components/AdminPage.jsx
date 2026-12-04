import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, isDemo } from '../lib/api.js';
import { addDaysISO, todayISO } from '../lib/dates.js';
import ClassesTab from './admin/ClassesTab.jsx';
import PaymentsTab from './admin/PaymentsTab.jsx';
import ReservationsTab from './admin/ReservationsTab.jsx';
import ScheduleTab from './admin/ScheduleTab.jsx';
import StatsTab from './admin/StatsTab.jsx';
import TeamTab from './admin/TeamTab.jsx';
import { RefreshIcon } from './Icons.jsx';
import { Wordmark } from './Logo.jsx';
import { ThemeToggle } from './Navbar.jsx';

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
      <h1>{isSetup ? 'Crea la cuenta de administradora' : 'Entra al panel'}</h1>
      <p className="muted">
        {isSetup
          ? 'Es la primera vez que se abre el panel. Usa la clave de instalación (ADMIN_TOKEN del servidor) una sola vez para crear tu cuenta.'
          : 'Cada persona del equipo entra con su propio correo o usuario.'}
      </p>
      {isSetup && (
        <>
          <div className="field">
            <label htmlFor="panel-clave-instalacion">Clave de instalación</label>
            <input
              id="panel-clave-instalacion"
              type="password"
              autoComplete="off"
              value={form.setupKey}
              onChange={(event) => update({ setupKey: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="panel-nombre">Tu nombre</label>
            <input id="panel-nombre" autoComplete="name" value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor="panel-usuario">Correo o usuario</label>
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
        <label htmlFor="panel-contrasena">Contraseña</label>
        <input
          id="panel-contrasena"
          type="password"
          autoComplete={isSetup ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={(event) => update({ password: event.target.value })}
        />
      </div>
      <button type="submit" className="button button-primary" disabled={sending || !form.username || !form.password}>
        {sending ? 'Entrando…' : isSetup ? 'Crear cuenta y entrar' : 'Entrar'}
      </button>
      {isDemo() && !isSetup && (
        <div className="demo-entry">
          <p className="sample-note">
            <span>Vista previa: entra con una cuenta de ejemplo para ver cómo funciona.</span>
          </p>
          <div className="demo-entry-buttons">
            <button type="button" className="button button-ghost button-small" disabled={sending} onClick={() => quickEntry('admin')}>
              Ver como administradora
            </button>
            <button type="button" className="button button-ghost button-small" disabled={sending} onClick={() => quickEntry('karina')}>
              Ver como coach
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
          {isSetup ? 'Ya tengo cuenta' : '¿Olvidaste tu contraseña de administradora? Usa la clave de instalación'}
        </button>
      )}
    </form>
  );
}

/* ---------- Panel ---------- */

const ADMIN_TABS = [
  { id: 'clases', label: 'Clases' },
  { id: 'pagos', label: 'Pagos' },
  { id: 'reservas', label: 'Reservas' },
  { id: 'horarios', label: 'Horarios' },
  { id: 'estadisticas', label: 'Estadísticas' },
  { id: 'equipo', label: 'Equipo' },
];
const COACH_TABS = [{ id: 'clases', label: 'Mis clases' }];

export default function AdminPage({ theme, onToggleTheme, onExit, config, onConfigChange }) {
  const [session, setSession] = useState(readSession);
  const [tab, setTab] = useState('clases');
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const token = session?.token;
  const staff = session?.staff;
  const isAdmin = staff?.role === 'admin';
  const tabs = isAdmin ? ADMIN_TABS : COACH_TABS;
  const windowDays = config?.bookingWindowDays ?? 21;

  const signOut = useCallback(
    (message = '') => {
      if (token) api.admin.logout(token);
      saveSession(null);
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
      const from = addDaysISO(todayISO(), isAdmin ? -89 : -14);
      // Hasta dos meses adelante: aunque se acorte la anticipación, se siguen viendo las reservas que ya había
      const to = addDaysISO(todayISO(), Math.max(windowDays, 62));
      setRows(await api.admin.list(token, { from, to }));
    } catch (requestError) {
      if (requestError.status === 401) signOut(requestError.message);
      else setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin, windowDays, signOut]);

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
        signOut('Cerramos el panel porque no se usó en 30 minutos. Vuelve a entrar.');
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
        <button type="button" className="nav-brand admin-back" onClick={onExit} aria-label="Volver a la página de Tribu">
          <Wordmark />
        </button>
        <div className="admin-head-actions">
          {staff && (
            <span className="admin-who">
              {staff.name}
              <small>{isAdmin ? 'Administradora' : 'Coach'}</small>
            </span>
          )}
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {token && (
            <button type="button" className="button button-ghost button-small" onClick={() => signOut()}>
              Salir
            </button>
          )}
        </div>
      </header>

      <main className="wrap admin-main">
        {!token ? (
          <>
            <LoginForm
              onSession={(value) => {
                saveSession(value);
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
              <h1>{isAdmin ? 'Panel de Tribu' : `Hola, ${staff.name}`}</h1>
              <button type="button" className="icon-button" onClick={load} aria-label="Actualizar" title="Actualizar" disabled={loading}>
                <RefreshIcon size={20} className={loading ? 'spin' : ''} />
              </button>
            </div>

            {tabs.length > 1 && (
              <nav className="admin-tabs" aria-label="Secciones del panel">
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
                    {tab === item.id && (
                      <motion.span layoutId="admin-tab-bg" className="chip-bg" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />
                    )}
                    {item.label}
                    {item.id === 'pagos' && toReview > 0 && <span className="admin-tab-count">{toReview}</span>}
                  </button>
                ))}
              </nav>
            )}

            {isDemo() && (
              <p className="sample-note">
                Vista previa: el historial es de ejemplo y todo se guarda solo en este navegador.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {!rows && loading && <p className="muted">Cargando…</p>}

            {rows && tab === 'clases' && <ClassesTab {...shared} />}
            {rows && isAdmin && tab === 'pagos' && <PaymentsTab {...shared} />}
            {rows && isAdmin && tab === 'reservas' && <ReservationsTab {...shared} />}
            {rows && isAdmin && tab === 'estadisticas' && <StatsTab {...shared} />}
            {isAdmin && tab === 'horarios' && <ScheduleTab {...shared} onConfigChange={onConfigChange} />}
            {isAdmin && tab === 'equipo' && <TeamTab {...shared} />}
          </>
        )}
      </main>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { addDaysISO, todayISO } from './dates.js';

const THEME_KEY = 'tribu-theme';

function initialTheme() {
  const fromRoot = document.documentElement.dataset.theme;
  if (fromRoot === 'light' || fromRoot === 'dark') return fromRoot;
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // sin almacenamiento
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#221e1a' : '#f6efe4');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // sin almacenamiento
    }
  }, [theme]);

  const toggle = useCallback(() => setTheme((current) => (current === 'dark' ? 'light' : 'dark')), []);
  return [theme, toggle];
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export function useHashRoute() {
  const read = () => (window.location.hash === '#admin' ? 'admin' : 'site');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHash = () => setRoute(read());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

/** Carga horarios, clases, sabores y los lugares ocupados */
export function useStudioData() {
  const [state, setState] = useState({ status: 'loading', config: null, taken: new Map(), error: '' });

  const loadTaken = useCallback(async (windowDays) => {
    const from = todayISO();
    const rows = await api.availability(from, addDaysISO(from, windowDays));
    return new Map(rows.map((row) => [`${row.slotId}|${row.date}`, row.taken]));
  }, []);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: '' }));
    try {
      const config = await api.config();
      const taken = await loadTaken(config.bookingWindowDays ?? 21);
      setState({ status: 'ready', config, taken, error: '' });
    } catch (error) {
      setState((current) => ({ ...current, status: 'error', error: error.message }));
    }
  }, [loadTaken]);

  const refreshTaken = useCallback(async () => {
    try {
      const taken = await loadTaken(state.config?.bookingWindowDays ?? 21);
      setState((current) => ({ ...current, taken }));
    } catch {
      // se queda con los datos anteriores
    }
  }, [loadTaken, state.config]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load, refreshTaken };
}

export function spotsLeft(slot, date, taken) {
  return Math.max(0, slot.capacity - (taken.get(`${slot.id}|${date}`) || 0));
}


const PASS_KEY = 'tribu-mi-pase';

/**
 * Último pase reservado en este teléfono, para volver a verlo aunque se cierre la hoja.
 * Se borra solo cuando la clase ya pasó.
 */
export function useMyPass() {
  const [pass, setPass] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PASS_KEY));
      return saved?.result?.date && saved.result.date >= todayISO() ? saved : null;
    } catch {
      return null;
    }
  });

  const save = useCallback((value) => {
    setPass(value);
    try {
      if (value) localStorage.setItem(PASS_KEY, JSON.stringify(value));
      else localStorage.removeItem(PASS_KEY);
    } catch {
      // Sin almacenamiento: el pase solo vive mientras la página está abierta
    }
  }, []);

  return [pass, save];
}

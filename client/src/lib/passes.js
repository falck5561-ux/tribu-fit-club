// Pases guardados en este navegador. Se guardan varios (si la persona reservó más de una clase)
// y cada uno se borra solo en cuanto termina su clase, con la hora del estudio (Denver).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { studioNow, timeToMinutes } from './dates.js';
import { pick } from './i18n.js';

const KEY = 'tribu-mis-pases';
const OLD_KEY = 'tribu-mi-pase';
const MAX_PASSES = 8;
export const DEFAULT_DURATION = 50;

/**
 * En qué momento está la clase de un pase:
 * 'upcoming' (otro día) · 'today' (hoy, todavía no empieza) · 'live' (está pasando) · 'over' (ya terminó)
 */
export function passMoment(pass, now) {
  const { date, time } = pass.result;
  if (!date || !time) return 'over';
  if (date > now.date) return 'upcoming';
  if (date < now.date) return 'over';
  const start = timeToMinutes(time);
  const end = start + (Number(pass.result.duration) || DEFAULT_DURATION);
  if (now.minutes < start) return 'today';
  if (now.minutes < end) return 'live';
  return 'over';
}

/** Minutos que faltan para que empiece (solo tiene sentido el mismo día) */
export function minutesUntil(pass, now) {
  return timeToMinutes(pass.result.time) - now.minutes;
}

const byClassTime = (a, b) =>
  a.result.date.localeCompare(b.result.date) || a.result.time.localeCompare(b.result.time);

function readStored() {
  const list = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) list.push(...saved);
    // Versión anterior: solo se guardaba un pase
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    if (old?.result?.code && !list.some((item) => item.result?.code === old.result.code)) list.push(old);
    localStorage.removeItem(OLD_KEY);
  } catch {
    // Sin almacenamiento o datos dañados: se empieza de cero
  }
  return list.filter((item) => item?.result?.code && item.result.date && item.result.time && item.person?.phone);
}

function writeStored(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Sin almacenamiento: los pases viven mientras la página esté abierta
  }
}

/** Pases vigentes de este navegador, del más próximo al más lejano */
export function usePasses(timeZone) {
  const [now, setNow] = useState(() => studioNow(timeZone));
  const [stored, setStored] = useState(readStored);

  // Revisa la hora cada 30 segundos: así "En curso" aparece y el pase se va justo al terminar la clase
  useEffect(() => {
    setNow(studioNow(timeZone));
    const timer = window.setInterval(() => setNow(studioNow(timeZone)), 30 * 1000);
    return () => window.clearInterval(timer);
  }, [timeZone]);

  const passes = useMemo(
    () => stored.filter((pass) => passMoment(pass, now) !== 'over').sort(byClassTime),
    [stored, now],
  );

  // Los que ya terminaron se borran también del almacenamiento
  useEffect(() => {
    if (passes.length !== stored.length) writeStored(passes);
  }, [passes, stored.length]);

  const savePass = useCallback((pass) => {
    setStored((current) => {
      const next = [pass, ...current.filter((item) => item.result.code !== pass.result.code)]
        .sort(byClassTime)
        .slice(-MAX_PASSES);
      writeStored(next);
      return next;
    });
  }, []);

  const updatePass = useCallback((code, patch) => {
    setStored((current) => {
      let changed = false;
      const next = current.map((item) => {
        if (item.result.code !== code) return item;
        const result = { ...item.result, ...patch };
        if (Object.keys(patch).every((key) => item.result[key] === patch[key])) return item;
        changed = true;
        return { ...item, result };
      });
      if (!changed) return current;
      writeStored(next);
      return next;
    });
  }, []);

  return { passes, now, savePass, updatePass };
}

/** Nombre del sabor en el idioma de la página (el pase guarda el id; los pases viejos, el nombre) */
export function flavorLabel(flavors = [], result = {}) {
  const found =
    flavors.find((item) => item.id === result.flavorId) ||
    flavors.find((item) => item.name === result.flavor || item.nameEn === result.flavor);
  return found ? pick(found, 'name') : result.flavor || '';
}

/** Arma el pase que se guarda en el teléfono a partir de lo que contesta el servidor */
export function passFromServer(data) {
  return {
    result: {
      code: data.code,
      status: data.status === 'cancelada' && data.cancelReason === 'sin_pago' ? 'liberada' : data.status,
      date: data.date,
      time: data.time,
      duration: data.duration ?? DEFAULT_DURATION,
      discipline: data.discipline,
      tea: data.tea,
      flavorId: data.flavorId ?? null,
      flavor: data.flavor,
      priceUsd: data.priceUsd,
      zelle: data.zelle,
      whatsapp: data.whatsapp,
    },
    person: { fullName: data.fullName, phone: data.phone },
    slug: data.slug,
  };
}

/** 'trb avhaq', 'AVHAQ' o 'TRB-AVHAQ' → 'TRB-AVHAQ'; null si no parece un código */
export function normalizeCode(value) {
  const match = String(value ?? '')
    .toUpperCase()
    .trim()
    .match(/^(?:TRB[\s_-]*)?([A-Z0-9]{5})$/);
  return match ? `TRB-${match[1]}` : null;
}

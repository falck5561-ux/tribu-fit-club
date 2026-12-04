import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.js';
import { HttpError } from './utils.js';

const scrypt = promisify(scryptCallback);
const SESSION_HOURS = Number(process.env.SESSION_HOURS || 12);
const KEY_LENGTH = 64;
const COST = { N: 16384, r: 8, p: 1 };

// ---------- Contraseñas (scrypt con sal aleatoria) ----------

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [kind, N, r, p, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}

// Hash falso para que un usuario inexistente tarde lo mismo que una contraseña equivocada
let dummyHash = null;
export async function burnTime(password) {
  dummyHash ??= await hashPassword('tribu-fit-club-dummy');
  await verifyPassword(password, dummyHash);
}

// ---------- Sesiones ----------

const fingerprint = (token) => createHash('sha256').update(token, 'utf8').digest();
export const sessionFingerprint = fingerprint;

export async function createSession(staffId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await query('DELETE FROM staff_sessions WHERE expires_at < now()');
  await query('INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES ($1, $2, $3)', [
    fingerprint(token),
    staffId,
    expiresAt,
  ]);
  await query('UPDATE staff SET last_login_at = now() WHERE id = $1', [staffId]);
  return { token, expiresAt: expiresAt.toISOString() };
}

export async function endSession(token) {
  await query('DELETE FROM staff_sessions WHERE token_hash = $1', [fingerprint(token)]);
}

function bearer(req) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token && token.length <= 200 ? token : '';
}

/** Pide una sesión válida de alguien del equipo que siga activo */
export async function authenticate(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const token = bearer(req);
    if (!token) throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
    const {
      rows: [staff],
    } = await query(
      `SELECT st.id, st.name, st.username, st.role, st.coach_name AS "coachName"
         FROM staff_sessions se
         JOIN staff st ON st.id = se.staff_id
        WHERE se.token_hash = $1 AND se.expires_at > now() AND st.active`,
      [fingerprint(token)],
    );
    if (!staff) throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
    req.staff = staff;
    req.sessionToken = token;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.staff?.role !== 'admin') {
    next(new HttpError(403, 'Solo la administradora puede hacer esto.'));
    return;
  }
  next();
}

// ---------- Clave de instalación (ADMIN_TOKEN) ----------
// Sirve solo para crear la cuenta de la administradora la primera vez o para recuperarla.

const MIN_TOKEN_LENGTH = 24;
const WEAK_TOKENS = new Set(['cambia-esta-clave', 'demo', 'admin', 'password', 'tribu']);

export function adminTokenProblem(token = process.env.ADMIN_TOKEN) {
  if (!token) return 'ADMIN_TOKEN está vacío';
  if (WEAK_TOKENS.has(token.toLowerCase())) return 'ADMIN_TOKEN sigue siendo la clave de ejemplo';
  if (token.length < MIN_TOKEN_LENGTH) return `ADMIN_TOKEN debe tener al menos ${MIN_TOKEN_LENGTH} caracteres`;
  return null;
}

const digest = (value) => createHash('sha256').update(String(value), 'utf8').digest();
export function isSetupKey(given) {
  const expected = process.env.ADMIN_TOKEN;
  if (adminTokenProblem(expected) || !given || given.length > 512) return false;
  return timingSafeEqual(digest(given), digest(expected));
}

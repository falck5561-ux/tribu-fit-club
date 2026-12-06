// Primero las variables de entorno, antes de conectar a la base de datos
import './env.js';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { pool } from './db.js';
import { adminTokenProblem } from './auth.js';
import { releaseExpiredSoon } from './booking.js';
import { limitMessage, requestLang, translate } from './i18n.js';
import adminRouter from './routes/admin.js';
import publicRouter from './routes/public.js';
import { HttpError } from './utils.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '../../client/dist');

// Cuántos proxies hay delante (Render, Railway, Nginx…). Necesario para que el límite por IP sea justo.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));
app.disable('x-powered-by');

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'blob:'],
        'connect-src': ["'self'", ...allowedOrigins],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);
app.use((req, res, next) => {
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});

if (allowedOrigins.length) {
  app.use(
    '/api',
    cors({
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Lang'],
      maxAge: 600,
    }),
  );
}

const smallJson = express.json({ limit: '10kb', strict: true });
const cardJson = express.json({ limit: '32kb', strict: true });
const proofJson = express.json({ limit: '2.2mb', strict: true });
const pageJson = express.json({ limit: '450kb', strict: true });
app.use('/api', (req, res, next) => {
  if (/^\/reservations\/[^/]+\/payment-report$/.test(req.path)) return proofJson(req, res, next);
  if (/^\/admin\/page\/(coaches(?:\/[^/]+)?|contact)\/?$/.test(req.path)) return pageJson(req, res, next);
  if (/^\/admin\/page\/cards(?:\/[^/]+)?\/?$/.test(req.path)) return cardJson(req, res, next);
  return smallJson(req, res, next);
});

const limiter = (options) =>
  rateLimit({ standardHeaders: 'draft-7', legacyHeaders: false, ...options });

app.use(
  '/api',
  limiter({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: limitMessage('Demasiadas solicitudes seguidas. Espera un momento e intenta de nuevo.'),
  }),
);

// Evita que alguien llene las clases con reservas falsas
app.post(
  '/api/reservations',
  limiter({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    message: limitMessage('Hiciste muchas reservas seguidas. Espera unos minutos e intenta de nuevo.'),
  }),
  limiter({
    windowMs: 24 * 60 * 60 * 1000,
    limit: 25,
    message: limitMessage('Llegaste al máximo de reservas por hoy desde este internet. Escríbenos por WhatsApp y te ayudamos.'),
  }),
);

// "Ya pagué" y consulta de pases
app.post(
  '/api/reservations/:code/payment-report',
  limiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: limitMessage('Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.'),
  }),
);

// Buscar un pase con código y WhatsApp: solo cuentan las búsquedas que no encuentran nada,
// para que nadie pueda probar códigos al azar
app.get(
  '/api/reservations/:code',
  limiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    message: limitMessage('Demasiadas búsquedas de pases sin éxito. Espera unos minutos e intenta de nuevo.'),
  }),
);

// Frena a quien intente adivinar contraseñas del panel (solo cuentan los intentos fallidos)
app.use(
  ['/api/admin/login', '/api/admin/setup'],
  limiter({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 401,
    message: limitMessage('Demasiados intentos con una contraseña incorrecta. Espera 15 minutos e intenta de nuevo.'),
  }),
);

// El hosting revisa esta ruta cada pocos segundos: no toca la base de datos para dejarla dormir
// cuando nadie usa la página (así no se gasta el plan gratis de Neon).
app.get('/api/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true });
});

// Revisión completa, incluida la base de datos (para revisar a mano)
app.get('/api/health/db', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);

app.use('/api', (req, res) => {
  res.status(404).json({ error: translate('Esa ruta no existe.', requestLang(req)) });
});

// Usar solo el dominio configurado. Los pases privados y el panel no se indexan.
const siteOrigin = new URL(process.env.PUBLIC_SITE_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) ||
  process.env.RENDER_EXTERNAL_URL || 'https://tribu-fit-club-production.up.railway.app').origin;

app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteOrigin}/</loc></url>
</urlset>`);
});
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml\n`);
});

// En producción el mismo servidor entrega la página ya construida
if (existsSync(clientDist)) {
  // Los archivos de /assets llevan una huella en el nombre: se pueden guardar por un año
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { maxAge: '1y', immutable: true }));
  app.use(express.static(clientDist, { maxAge: '1d', index: false }));
  app.get('*', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  const lang = requestLang(req);
  const send = (status, message) => res.status(status).json({ error: translate(message, lang) });
  if (error instanceof ZodError) {
    // Los mensajes propios están en español (y se traducen); los genéricos de zod se cambian por uno amable
    const message = error.issues[0]?.message ?? '';
    const isGeneric = !message || /^(Invalid|Expected|Required|String|Number|Unrecognized)/.test(message);
    const fallback = req.originalUrl.startsWith('/api/admin')
      ? 'Revisa los datos e intenta de nuevo.'
      : 'Revisa los datos de tu reserva e intenta de nuevo.';
    send(400, isGeneric ? fallback : message);
    return;
  }
  if (error instanceof HttpError) {
    send(error.status, error.messages ?? error.message);
    return;
  }
  if (error.type === 'entity.parse.failed') {
    send(400, 'No pudimos leer los datos enviados.');
    return;
  }
  if (error.type === 'entity.too.large') {
    send(413, 'Los datos enviados son demasiado grandes.');
    return;
  }
  // Solo el mensaje técnico, sin los datos de la persona
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path}:`, error.message);
  send(500, 'Algo falló en el servidor. Intenta de nuevo en un momento.');
});

const tokenProblem = adminTokenProblem();
if (tokenProblem) {
  console.warn(
    `Aviso: no se podrá crear la cuenta de administradora porque ${tokenProblem}. Genera una clave con: npm run token`,
  );
}

const server = app.listen(PORT, () => {
  console.log(`Tribu Fit Club API en http://localhost:${PORT}`);
});

// Cada 10 minutos libera los lugares que no se pagaron a tiempo (también se revisa al reservar o ver lugares)
setInterval(releaseExpiredSoon, 10 * 60 * 1000).unref();

// Apagado ordenado: termina las solicitudes en curso y cierra la base de datos
function shutdown(signal) {
  console.log(`${signal} recibido, cerrando…`);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Genera preview/: la misma app de React en modo demo, ya compilada (sin Babel en el navegador)
// para que cargue rápido. Uso: npm run preview:demo
// Incluye las dependencias para poder abrir la demo desde la carpeta descomprimida.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_PATH || 'esbuild');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const result = await esbuild.build({
  entryPoints: [path.join(root, 'tools/preview-entry.jsx')],
  bundle: true,
  write: false,
  format: 'iife',
  minify: true,
  target: ['es2020', 'safari15'],
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  inject: [path.join(root, 'tools/react-shim.js')],
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});

const appJs = result.outputFiles[0].text;
if (appJs.includes('</script')) throw new Error('El código contiene </script>');

const css = (await Promise.all(['styles.css', 'page-editor.css'].map((file) => readFile(path.join(root, 'client/src', file), 'utf8')))).join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tribu Fit Club</title>
<meta name="theme-color" content="#18214f">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Marcellus&family=Urbanist:wght@400;500;600;700&display=swap" rel="stylesheet">
<script>
(function () {
  var theme;
  try { theme = localStorage.getItem('tribu-theme'); } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') theme = document.documentElement.dataset.theme;
  if (theme !== 'light' && theme !== 'dark') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
})();
</script>
<style>
${css}
.boot { min-height: 100vh; min-height: 100svh; display: grid; place-items: center; align-content: center; gap: 18px; text-align: center; }
.boot .sign-name { animation: none; }
.boot p { margin: 0; color: var(--on-wall-soft); font-size: 15px; }
</style>
</head>
<body>
<div id="root">
  <div class="boot hero">
    <h1 class="sign-title"><span class="sign-name">Tribu</span><span class="sign-sub">Fit Club</span></h1>
    <p>Loading… / Cargando…</p>
  </div>
</div>
<script>window.TRIBU_ASSETS = { base: './' };</script>
<script>
${appJs}
</script>
</body>
</html>
`;

const out = path.join(root, 'preview');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await writeFile(path.join(out, 'index.html'), html);
for (const folder of ['img', 'media']) {
  await cp(path.join(root, 'client/public', folder), path.join(out, folder), { recursive: true });
}
console.log(
  `preview/index.html listo: ${(html.length / 1024).toFixed(0)} KB en total, ${(appJs.length / 1024).toFixed(0)} KB de código`,
);

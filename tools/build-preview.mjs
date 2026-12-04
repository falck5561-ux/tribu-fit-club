// Genera preview/: la misma app de React en modo demo, ya compilada (sin Babel en el navegador)
// para que cargue rápido. Uso: npm run preview:demo
// React y Framer Motion llegan de un CDN; fotos y videos se copian junto a index.html.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD_PATH || 'esbuild');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/framer-motion@11.11.17/dist/framer-motion.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
];

// react, react-dom/client y framer-motion se leen de las variables globales de los scripts del CDN
const GLOBALS = { react: 'React', 'react-dom/client': 'ReactDOM', 'framer-motion': 'Motion', 'qrcode-generator': 'qrcode' };
const globalsPlugin = {
  name: 'cdn-globals',
  setup(build) {
    build.onResolve({ filter: /^(react|react-dom\/client|framer-motion|qrcode-generator)$/ }, (args) => ({
      path: args.path,
      namespace: 'cdn-global',
    }));
    build.onLoad({ filter: /.*/, namespace: 'cdn-global' }, (args) => ({
      contents: `module.exports = window.${GLOBALS[args.path]};`,
      loader: 'js',
    }));
  },
};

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
  plugins: [globalsPlugin],
  logLevel: 'warning',
});

const appJs = result.outputFiles[0].text;
if (appJs.includes('</script')) throw new Error('El código contiene </script>');

const css = await readFile(path.join(root, 'client/src/styles.css'), 'utf8');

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
${LIBS.map((url) => `<script src="${url}"></script>`).join('\n')}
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

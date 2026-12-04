// Aplica el tema guardado antes de pintar, para que no parpadee.
// Vive en un archivo aparte (y no dentro del HTML) para que la política de seguridad
// pueda bloquear cualquier script incrustado.
(function () {
  var theme;
  try {
    theme = localStorage.getItem('tribu-theme');
  } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
})();

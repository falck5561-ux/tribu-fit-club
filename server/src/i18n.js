// Mensajes del servidor en español o inglés, según el idioma de la página que hace la solicitud.
// La página manda su idioma en el encabezado X-Lang; si no llega, se usa el del navegador.

const EN = {
  // Sesión y equipo
  'Tu sesión terminó. Vuelve a entrar.': 'Your session ended. Please sign in again.',
  'Solo la administradora puede hacer esto.': 'Only the admin can do this.',
  'Escribe un correo (nombre@ejemplo.com) o un usuario de 3 a 30 letras o números, sin espacios ni acentos.':
    'Enter an email (name@example.com) or a username with 3 to 30 letters or numbers, no spaces or accents.',
  'La contraseña debe tener al menos 8 caracteres.': 'The password must be at least 8 characters.',
  'La clave de instalación no es correcta.': 'The setup key is not correct.',
  'Usuario o contraseña incorrectos.': 'Wrong username or password.',
  'Ese usuario ya existe. Elige otro.': 'That username already exists. Choose another one.',
  'No puedes quitarte tu propio acceso de administradora.': "You can't remove your own admin access.",
  'No encontramos a esa persona.': "We couldn't find that person.",
  'Debe quedar al menos una administradora activa.': 'There must be at least one active admin.',

  // Reservas desde el panel
  'No encontramos esa reserva.': "We couldn't find that booking.",
  'Esa clase ya está llena. Libera un lugar antes de reactivar esta reserva.': 'That class is full. Free up a spot before reactivating this booking.',
  'Esa persona ya tiene otra reserva activa en la misma clase.': 'That person already has another active booking in the same class.',
  'No encontramos esa reserva en tus clases.': "We couldn't find that booking in your classes.",
  'Esta reserva no tiene captura de pago.': 'This booking has no payment screenshot.',
  'Esa clase ya no existe en el horario.': 'That class is no longer on the schedule.',
  'La fecha no coincide con el día de esa clase.': "That date doesn't match the day of that class.",
  'Elige una clase de hoy en adelante (máximo dos meses).': 'Choose a class from today on (up to two months ahead).',
  'Esa clase ya está llena.': 'That class is full.',
  'Elige un sabor de batido.': 'Choose a shake flavor.',
  'No pudimos crear la reserva. Intenta de nuevo.': "We couldn't create the booking. Please try again.",
  'Esa persona ya tiene un lugar en esa clase.': 'That person already has a spot in that class.',

  'Escribe el nombre.': 'Enter the name.',
  'El nombre de la coach es muy largo.': "The coach's name is too long.",
  'El cupo debe ser de al menos 1.': 'Spots must be at least 1.',

  // Horarios y ajustes
  'Elige una clase.': 'Choose a class.',
  'Ese horario ya no existe.': 'That time slot no longer exists.',
  'No encontramos esa clase.': "We couldn't find that class.",
  'Elige de 1 a 30 días.': 'Choose from 1 to 30 days.',
  'Elige una de las opciones.': 'Choose one of the options.',

  // Reservas de las clientas
  'Escribe tu nombre solo con letras, por ejemplo Ana López.': 'Use letters only for your name, for example Ana Lopez.',
  'Revisa tu WhatsApp: 10 dígitos si es de EE. UU., o con lada (por ejemplo +52) si es de otro país.':
    'Check your WhatsApp: 10 digits for a US number, or include the country code (for example +52) for other countries.',
  'Acepta las políticas para reservar.': 'Accept the policies to book.',
  'Pide como máximo dos meses.': 'Ask for two months at most.',
  'El rango de fechas no es válido.': 'That date range is not valid.',
  'No pudimos procesar tu reserva. Intenta de nuevo.': "We couldn't process your booking. Please try again.",
  'Esa clase ya no está disponible.': 'That class is no longer available.',
  'Esa clase ya empezó. Elige otra fecha.': 'That class already started. Pick another date.',
  'Ese sabor ya no está disponible.': 'That flavor is no longer available.',
  '¡Esa clase se llenó! Elige otra fecha u horario, hay más lugares esperándote.':
    'That class just filled up! Pick another date or time, there are more spots waiting for you.',
  'No pudimos generar tu código de reserva. Intenta de nuevo.': "We couldn't create your booking code. Please try again.",
  'Ya tienes un lugar apartado en esa clase con este teléfono. ¡Te esperamos!': 'You already have a spot in that class with this phone number. See you there!',
  'Ese código no es válido.': "That code isn't valid.",
  'Revisa el teléfono de la reserva.': 'Check the phone number on the booking.',
  'La captura debe ser una imagen (JPG, PNG o WEBP) de menos de 1.5 MB.': 'The screenshot must be an image (JPG, PNG or WEBP) under 1.5 MB.',
  'Tu lugar se liberó porque no nos llegó el pago a tiempo. Si ya pagaste, escríbenos por WhatsApp y te lo apartamos de nuevo.':
    "Your spot was released because we didn't get your payment in time. If you already paid, message us on WhatsApp and we'll hold it again.",
  'Esa reserva está cancelada. Escríbenos por WhatsApp.': 'That booking is canceled. Message us on WhatsApp.',

  'Usa el formato AAAA-MM-DD.': 'Use the YYYY-MM-DD format.',
  'Esa fecha no existe.': "That date doesn't exist.",
  'Tu correo es demasiado largo.': 'Your email is too long.',
  'Revisa tu correo.': 'Check your email.',

  // Generales
  'Revisa los datos e intenta de nuevo.': 'Check the details and try again.',
  'Revisa los datos de tu reserva e intenta de nuevo.': 'Check your booking details and try again.',
  'Esa ruta no existe.': "That route doesn't exist.",
  'No pudimos leer los datos enviados.': "We couldn't read the data that was sent.",
  'Los datos enviados son demasiado grandes.': 'The data sent is too large.',
  'Algo falló en el servidor. Intenta de nuevo en un momento.': 'Something went wrong on the server. Try again in a moment.',
  'Demasiadas solicitudes seguidas. Espera un momento e intenta de nuevo.': 'Too many requests in a row. Wait a moment and try again.',
  'Hiciste muchas reservas seguidas. Espera unos minutos e intenta de nuevo.': 'You made many bookings in a row. Wait a few minutes and try again.',
  'Llegaste al máximo de reservas por hoy desde este internet. Escríbenos por WhatsApp y te ayudamos.':
    "You reached today's booking limit from this connection. Message us on WhatsApp and we'll help you.",
  'Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.': 'Too many tries in a row. Wait a few minutes and try again.',
  'Demasiados intentos con una contraseña incorrecta. Espera 15 minutos e intenta de nuevo.': 'Too many tries with a wrong password. Wait 15 minutes and try again.',
  'Demasiadas búsquedas de pases sin éxito. Espera unos minutos e intenta de nuevo.': 'Too many pass searches that found nothing. Wait a few minutes and try again.',
};

/** 'es' o 'en' según la página (X-Lang) o, si no viene, el navegador */
export function requestLang(req) {
  const header = String(req.get?.('x-lang') ?? '').toLowerCase();
  if (header === 'es' || header === 'en') return header;
  return /^es\b/i.test(String(req.get?.('accept-language') ?? '')) ? 'es' : 'en';
}

/** Mensaje en el idioma pedido. Acepta texto en español o { es, en } para los que llevan números o nombres. */
export function translate(message, lang) {
  if (message && typeof message === 'object') return message[lang] ?? message.es;
  if (lang !== 'en') return message;
  return EN[message] ?? message;
}

/** Mensaje con datos que cambian: bi('Hay 3 lugares', 'There are 3 spots') */
export const bi = (es, en) => ({ es, en });

/** Mensaje de error para los límites de solicitudes, en el idioma de quien pregunta */
export const limitMessage = (es) => (req) => ({ error: translate(es, requestLang(req)) });

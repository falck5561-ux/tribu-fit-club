import { IMAGE_BYTES } from '../../../shared/page.mjs';
import { t } from './i18n.js';

// Achica la foto o captura antes de subirla: máximo 1400 px y JPEG, para que llegue rápido
// aunque la señal sea mala (una captura de 4 MB queda en unos 200 KB).
const MAX_SIDE = 1400;
const MAX_BYTES = 1.4 * 1024 * 1024;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t('No pudimos abrir esa imagen. Prueba con una captura de pantalla.', "We couldn't open that image. Try a screenshot instead.")));
    };
    image.src = url;
  });
}

/** Devuelve un data URL JPEG listo para enviar */
export async function compressImage(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error(t('Elige una imagen: una captura o foto de tu pago.', "Choose an image: a screenshot or photo of your payment."));
  if (file.size > 25 * 1024 * 1024) throw new Error(t('Esa imagen es demasiado pesada. Prueba con una captura de pantalla.', "That image is too large. Try a screenshot instead."));
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8, 0.68, 0.55, 0.42]) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if ((dataUrl.length * 3) / 4 <= MAX_BYTES) return dataUrl;
  }
  throw new Error(t('No pudimos achicar la imagen. Prueba con una captura de pantalla.', "We couldn't shrink that image. Try a screenshot instead."));
}

export async function compressPageImage(file, qr = false) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type) || file.size > 20 * 1024 * 1024) {
    throw new Error(t('Elige un JPG, PNG o WebP de hasta 20 MB.', 'Choose a JPG, PNG or WebP up to 20 MB.'));
  }
  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  for (const side of [960, 720, 520]) {
    const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL(qr ? 'image/png' : 'image/webp', 0.83);
    if (data.length * 0.75 <= IMAGE_BYTES) return data;
  }
  throw new Error(t('Recorta la imagen y vuelve a subirla.', 'Crop the image and upload it again.'));
}

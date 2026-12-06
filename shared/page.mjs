export const CARD_ICONS = ['cycling', 'jump', 'pilates', 'barre', 'boxing'];
export const KATIA_PHOTO = 'katia-trampoline';
export const IMAGE_BYTES = 300 * 1024;

export class PageInputError extends Error {
  constructor(es, en, status = 400) {
    super(es);
    this.messages = { es, en };
    this.status = status;
  }
}

function field(value, max, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new PageInputError('Revisa los campos y su longitud.', 'Check the fields and their length.');
  }
  return value.trim();
}

export function coachName(value) {
  const name = field(value, 40, true).normalize('NFC');
  if (/[,<>\p{Cc}]/u.test(name))
    throw new PageInputError('Revisa el nombre del maestro.', 'Check the coach’s name.');
  return name;
}

export function checkImage(value) {
  if (value === null) return null;
  const match =
    typeof value === 'string' &&
    value.length < (IMAGE_BYTES * 4) / 3 + 60 &&
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (
    match &&
    match[2].length % 4 === 0 &&
    (match[2].length / 4) * 3 - match[2].match(/=*$/)[0].length <= IMAGE_BYTES
  ) {
    const header = atob(match[2].slice(0, 32));
    const valid =
      (match[1] === 'jpeg' && header.startsWith('\xff\xd8\xff')) ||
      (match[1] === 'png' && header.startsWith('\x89PNG\r\n\x1a\n')) ||
      (match[1] === 'webp' && header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP');
    if (valid) return value;
  }
  throw new PageInputError('Elige una foto JPG, PNG o WebP válida.', 'Choose a valid JPG, PNG or WebP photo.');
}

export function cardValues(input, profiles) {
  const name = field(input.name, 60, true);
  const { capacity, cardIcon } = input;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 200) {
    throw new PageInputError('El cupo debe ser de 1 a 200.', 'Capacity must be between 1 and 200.');
  }
  if (!CARD_ICONS.includes(cardIcon)) throw new PageInputError('Elige un dibujo.', 'Choose an illustration.');
  if (!Array.isArray(input.coaches) || input.coaches.length > 10) {
    throw new PageInputError('Elige hasta 10 maestros por clase.', 'Choose up to 10 coaches per class.');
  }
  const coaches = [...new Set(input.coaches.map(coachName))];
  if (coaches.some((name) => !profiles.some((p) => p.name === name))) {
    throw new PageInputError(
      'Un maestro cambió. Vuelve a abrir la tarjeta.',
      'A coach changed. Reopen the card.',
      409,
    );
  }
  const photoCoach = input.photoCoach ?? null;
  if (
    photoCoach !== null &&
    (!coaches.includes(photoCoach) || !profiles.find((p) => p.name === photoCoach)?.photo)
  ) {
    throw new PageInputError('Elige un maestro asignado que tenga foto.', 'Choose an assigned coach with a photo.');
  }
  return {
    name,
    summary: field(input.summary, 180, true),
    description: field(input.description, 1600, true),
    summaryEn: field(input.summaryEn, 180),
    descriptionEn: field(input.descriptionEn, 1600),
    coaches,
    capacity,
    cardIcon,
    photoCoach,
  };
}

// Una tarjeta retirada solo conserva en el catálogo público los datos necesarios para reservar su horario.
export function publicCatalog(cards, slots, profiles) {
  const scheduled = new Set(slots.map((slot) => slot.discipline));
  const disciplines = cards
    .filter((card) => card.cardVisible || scheduled.has(card.slug))
    .map((card) => {
      if (card.cardVisible) return card;
      const { slug, name, coaches, capacity, cardIcon, cardVisible } = card;
      return { slug, name, coaches, capacity, cardIcon, cardVisible };
    });
  const names = new Set(disciplines.flatMap((card) => card.coaches));
  return {
    disciplines,
    profiles: profiles.filter((p) => p.photo && names.has(p.name)).map(({ name, photo }) => ({ name, photo })),
  };
}

export function checkUniqueName(rows, name, previousName = null) {
  if (rows.some((row) => row.name !== previousName && row.name.toLowerCase() === name.toLowerCase())) {
    throw new PageInputError('Ese nombre ya está en la lista.', 'That name is already on the list.', 409);
  }
}

export function newCardSlug(name, cards) {
  const base =
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32)
      .replace(/-$/, '') || 'clase';
  let slug = base;
  for (let n = 2; cards.some((card) => card.slug === slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

export function movedCards(cards, slug, direction, neighbor) {
  const ordered = cards.filter((card) => card.cardVisible);
  const index = ordered.findIndex((card) => card.slug === slug);
  if (index < 0 || ![-1, 1].includes(direction) || ordered[index + direction]?.slug !== neighbor || !neighbor) {
    throw new PageInputError(
      'Esa tarjeta ya cambió de posición. Actualiza la lista.',
      'The card order changed. Refresh the list.',
      409,
    );
  }
  [ordered[index], ordered[index + direction]] = [ordered[index + direction], ordered[index]];
  return [...ordered, ...cards.filter((card) => !card.cardVisible)];
}

function contactPhone(raw) {
  const number = field(raw, 32, true);
  if (/^\+?[\d\s().-]+$/.test(number)) {
    const digits = number.replace(/\D/g, '');
    if (!number.startsWith('+') && digits.length === 10) return '+1' + digits;
    if (/^[1-9]\d{7,14}$/.test(digits) && (number.startsWith('+') || digits.length >= 11)) return '+' + digits;
  }
  throw new PageInputError(
    'Escribe el teléfono con la lada del país.',
    'Enter the phone number with its country code.',
  );
}

export function contactValues(studio, changes) {
  const value = { ...studio, zelle: { ...studio.zelle } };
  if ('whatsapp' in changes)
    value.whatsapp = field(changes.whatsapp, 32) ? contactPhone(changes.whatsapp).slice(1) : null;
  for (const key of ['address', 'hours', 'hoursEn']) {
    if (key in changes) value[key] = field(changes[key], 180) || null;
  }
  if ('instagram' in changes) {
    const handle = field(changes.instagram, 31).replace(/^@/, '');
    if (handle && !/^[a-z0-9._]{1,30}$/i.test(handle)) {
      throw new PageInputError(
        'Escribe el usuario de Instagram, por ejemplo @tribufitclub.',
        'Enter the Instagram handle, for example @tribufitclub.',
      );
    }
    value.instagram = handle || null;
  }
  if ('zelleName' in changes) value.zelle.name = field(changes.zelleName, 100, true);
  if ('zelleContact' in changes) {
    const raw = field(changes.zelleContact, 120, true);
    value.zelle.contact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : contactPhone(raw);
  }
  if (value.zelle.name !== studio.zelle?.name || value.zelle.contact !== studio.zelle?.contact)
    value.zelle.qr = null;
  if ('qr' in changes) value.zelle.qr = checkImage(changes.qr);
  return value;
}

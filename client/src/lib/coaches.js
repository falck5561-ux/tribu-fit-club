import { CARD_ICONS, KATIA_PHOTO } from '../../../shared/page.mjs';
import { asset } from './assets.js';

export const trampoline = {
  width: 527,
  height: 1000,
  person: { src: 'media/coach-katia-salto-1000.webp', small: 'media/coach-katia-salto-640.webp' },
  base: { src: 'media/coach-katia-trampolin-1000.webp', small: 'media/coach-katia-trampolin-640.webp' },
};

export function portraitSrc(photo) {
  return asset(photo === KATIA_PHOTO ? trampoline.person.small : photo);
}

export function cardIcon(discipline) {
  return discipline?.cardIcon || (CARD_ICONS.includes(discipline?.slug) ? discipline.slug : 'jump');
}

export function classesOf(name, disciplines = []) {
  return disciplines.filter((d) => d.coaches?.includes(name)).map((d) => d.name);
}

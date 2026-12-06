import {
  KATIA_PHOTO,
  PageInputError,
  cardValues,
  checkImage,
  checkUniqueName,
  coachName,
  contactValues,
  movedCards,
  newCardSlug,
} from '../../../shared/page.mjs';
import { DEMO_CONFIG } from '../data/demo.js';
import { t } from './i18n.js';

export function upgradeDemoCatalog(catalog) {
  if (catalog.profiles && catalog.studio) return catalog;
  const disciplines = catalog.disciplines.map((custom) => {
    const base = DEMO_CONFIG.disciplines.find((item) => item.slug === custom.slug);
    return {
      ...base,
      cardVisible: true,
      cardIcon: base?.slug ?? 'jump',
      photoCoach: custom.slug === 'jump' && custom.coaches.includes('Katia') ? 'Katia' : null,
      ...custom,
    };
  });
  const names = new Set([
    ...disciplines.flatMap((item) => item.coaches),
    ...catalog.slots.map((slot) => slot.coach).filter(Boolean),
  ]);
  const profiles = [...names].map((name) => {
    const preset = name === 'Katia' ? KATIA_PHOTO : null;
    return { name, preset, photo: preset };
  });
  return { ...catalog, disciplines, profiles, studio: structuredClone(DEMO_CONFIG.studio) };
}

export function makePageApi({ isDemo, request, authorize, read, save, readStaff }) {
  function requireItem(list, field, key) {
    const item = list.find((entry) => entry[field] === key);
    if (!item) throw new PageInputError('Ese elemento ya no existe.', 'That item no longer exists.', 404);
    return item;
  }

  async function run(token, path = '', method = 'GET', body, edit) {
    if (!isDemo()) return request('/api/admin/page' + path, { token, method, body });
    authorize(token);
    const catalog = read();
    try {
      if (edit) {
        edit(catalog);
        save(catalog, true);
      }
      return {
        cards: catalog.disciplines,
        profiles: [...catalog.profiles].sort((a, b) => a.name.localeCompare(b.name)),
        studio: catalog.studio,
      };
    } catch (error) {
      if (error instanceof PageInputError) error.message = t(error.messages.es, error.messages.en);
      throw error;
    }
  }

  return {
    load: (token) => run(token),
    saveCard(token, slug, input) {
      return run(
        token,
        slug ? '/cards/' + encodeURIComponent(slug) : '/cards',
        slug ? 'PATCH' : 'POST',
        input,
        (catalog) => {
          const previous = slug ? requireItem(catalog.disciplines, 'slug', slug) : null;
          const card = cardValues({ ...previous, ...input }, catalog.profiles);
          checkUniqueName(catalog.disciplines, card.name, previous?.name);
          if (previous) Object.assign(previous, card);
          else
            catalog.disciplines.push({
              ...card,
              slug: newCardSlug(card.name, catalog.disciplines),
              cardVisible: true,
            });
        },
      );
    },
    setVisible(token, slug, visible) {
      return run(token, '/cards/' + encodeURIComponent(slug) + '/visibility', 'PUT', { visible }, (catalog) => {
        requireItem(catalog.disciplines, 'slug', slug).cardVisible = visible;
      });
    },
    move(token, slug, direction, neighbor) {
      return run(
        token,
        '/cards/' + encodeURIComponent(slug) + '/move',
        'POST',
        { direction, neighbor },
        (catalog) => {
          catalog.disciplines = movedCards(catalog.disciplines, slug, direction, neighbor);
        },
      );
    },
    saveCoach(token, original, input) {
      return run(
        token,
        original ? '/coaches/' + encodeURIComponent(original) : '/coaches',
        original ? 'PATCH' : 'POST',
        input,
        (catalog) => {
          const previous = original ? requireItem(catalog.profiles, 'name', original) : null;
          const name = coachName(input.name ?? original);
          checkUniqueName(catalog.profiles, name, original);
          let photo = previous?.photo ?? null;
          if ('image' in input)
            photo = previous?.preset && input.image === previous.preset ? previous.preset : checkImage(input.image);
          if (previous) {
            Object.assign(previous, { name, photo });
            for (const card of catalog.disciplines) {
              card.coaches = card.coaches.map((coach) => (coach === original ? name : coach));
              if (card.photoCoach === original) card.photoCoach = photo ? name : null;
            }
            if (original !== name) {
              for (const slot of catalog.slots) if (slot.coach === original) slot.coach = name;
              catalog.staff = readStaff().map((member) =>
                member.coachName === original ? { ...member, coachName: name } : member,
              );
            }
          } else catalog.profiles.push({ name, photo, preset: null });
        },
      );
    },
    saveContact(token, changes) {
      return run(token, '/contact', 'PATCH', changes, (catalog) => {
        catalog.studio = contactValues(catalog.studio, changes);
      });
    },
  };
}

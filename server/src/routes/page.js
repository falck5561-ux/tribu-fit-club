import { Router } from 'express';
import { z } from 'zod';
import {
  PageInputError,
  cardValues,
  checkImage,
  checkUniqueName,
  coachName,
  contactValues,
  movedCards,
  newCardSlug,
} from '../../../shared/page.mjs';
import { withTransaction } from '../db.js';
import { bi } from '../i18n.js';
import { discardPageImage, pageData, storePageImage } from '../page.js';
import { HttpError } from '../utils.js';

const router = Router();
const missing = () => new HttpError(404, bi('Ese elemento ya no existe.', 'That item no longer exists.'));

router.get('/', async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store').json(await pageData());
  } catch (error) {
    next(error);
  }
});

function edit(work, { status = 200, catalog = true } = {}) {
  return async (req, res, next) => {
    try {
      const result = await withTransaction(async (db) => {
        // Los cambios de nombre, foto y orden afectan varias filas del mismo catálogo.
        if (catalog) await db.query('LOCK TABLE disciplines, coach_profiles IN SHARE ROW EXCLUSIVE MODE');
        await work(db, req);
        return pageData(db);
      });
      res.status(status).set('Cache-Control', 'no-store').json(result);
    } catch (error) {
      next(error instanceof PageInputError ? new HttpError(error.status, error.messages) : error);
    }
  };
}

async function saveCard(db, req) {
  const { cards, profiles } = await pageData(db);
  const previous = cards.find((item) => item.slug === req.params.slug);
  if (req.params.slug && !previous) throw missing();
  const card = cardValues({ ...previous, ...req.body }, profiles);
  checkUniqueName(cards, card.name, previous?.name);
  const values = [
    previous?.slug ?? newCardSlug(card.name, cards),
    card.name,
    card.summary,
    card.description,
    card.summaryEn,
    card.descriptionEn,
    card.coaches,
    card.capacity,
    card.cardIcon,
    card.photoCoach,
  ];
  if (previous) {
    await db.query(
      `UPDATE disciplines SET name=$2, summary=$3, description=$4, summary_en=$5, description_en=$6,
       coaches=$7, capacity=$8, card_icon=$9, photo_coach=$10 WHERE slug=$1`,
      values,
    );
  } else {
    await db.query(
      `INSERT INTO disciplines (slug, name, summary, description, summary_en, description_en,
       coaches, capacity, card_icon, photo_coach, sort)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,(SELECT COALESCE(MAX(sort),0)+1 FROM disciplines))`,
      values,
    );
  }
}

router.post('/cards', edit(saveCard, { status: 201 }));
router.patch('/cards/:slug', edit(saveCard));

router.put(
  '/cards/:slug/visibility',
  edit(async (db, req) => {
    const { visible } = z.object({ visible: z.boolean() }).parse(req.body);
    const { rowCount } = await db.query('UPDATE disciplines SET card_visible=$2 WHERE slug=$1', [
      req.params.slug,
      visible,
    ]);
    if (!rowCount) throw missing();
  }),
);

router.post(
  '/cards/:slug/move',
  edit(async (db, req) => {
    const { direction, neighbor } = z
      .object({ direction: z.union([z.literal(1), z.literal(-1)]), neighbor: z.string() })
      .parse(req.body);
    const { rows: cards } = await db.query(
      'SELECT slug, card_visible AS "cardVisible" FROM disciplines ORDER BY sort, name, slug',
    );
    const ordered = movedCards(cards, req.params.slug, direction, neighbor);
    await db.query(
      `UPDATE disciplines d SET sort = o.position FROM unnest($1::text[]) WITH ORDINALITY o(slug, position)
     WHERE d.slug=o.slug`,
      [ordered.map((item) => item.slug)],
    );
  }),
);

async function saveCoach(db, req) {
  const { rows: profiles } = await db.query('SELECT name, photo, preset FROM coach_profiles');
  const previous = profiles.find((profile) => profile.name === req.params.name);
  if (req.params.name && !previous) throw missing();
  const body = z
    .object({ name: z.string().optional(), image: z.string().nullable().optional() })
    .strict()
    .parse(req.body);
  const name = coachName(body.name ?? previous?.name);
  checkUniqueName(profiles, name, previous?.name);
  let photo = previous?.photo ?? null;
  if ('image' in body) {
    const image = body.image;
    if (previous?.preset && image === previous.preset) photo = previous.preset;
    else photo = image === null ? null : await storePageImage(db, checkImage(image));
  }
  if (previous) {
    await db.query('UPDATE coach_profiles SET name=$2, photo=$3 WHERE name=$1', [previous.name, name, photo]);
    if (name !== previous.name) {
      await db.query('UPDATE disciplines SET coaches=array_replace(coaches,$1,$2) WHERE $1=ANY(coaches)', [
        previous.name,
        name,
      ]);
      await db.query('UPDATE class_slots SET coach=$2 WHERE coach=$1', [previous.name, name]);
      await db.query('UPDATE staff SET coach_name=$2 WHERE coach_name=$1', [previous.name, name]);
    }
    if (!photo) await db.query('UPDATE disciplines SET photo_coach=NULL WHERE photo_coach=$1', [name]);
    await discardPageImage(db, previous.photo, photo);
  } else {
    await db.query('INSERT INTO coach_profiles(name, photo) VALUES ($1,$2)', [name, photo]);
  }
}

router.post('/coaches', edit(saveCoach, { status: 201 }));
router.patch('/coaches/:name', edit(saveCoach));

router.patch(
  '/contact',
  edit(
    async (db, req) => {
      const {
        rows: [row],
      } = await db.query("SELECT value FROM settings WHERE key='studio' FOR UPDATE");
      const changes = z.record(z.string().nullable()).parse(req.body);
      const studio = contactValues(row.value, changes);
      if (req.body.qr) studio.zelle.qr = await storePageImage(db, studio.zelle.qr);
      await db.query("UPDATE settings SET value=$1, updated_at=now() WHERE key='studio'", [studio]);
      await discardPageImage(db, row.value.zelle?.qr, studio.zelle.qr);
    },
    { catalog: false },
  ),
);

export default router;

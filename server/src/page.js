import { query } from './db.js';

export const cardSelect = `SELECT slug, name, summary, description, summary_en AS "summaryEn",
       description_en AS "descriptionEn", coaches, capacity, card_visible AS "cardVisible",
       card_icon AS "cardIcon", photo_coach AS "photoCoach" FROM disciplines ORDER BY sort, name, slug`;

export async function pageData(db = { query }) {
  const cards = await db.query(cardSelect);
  const profiles = await db.query('SELECT name, photo, preset FROM coach_profiles ORDER BY name');
  const studio = await db.query("SELECT value FROM settings WHERE key = 'studio'");
  return { cards: cards.rows, profiles: profiles.rows, studio: studio.rows[0].value };
}

export async function storePageImage(db, dataUrl) {
  const [header, encoded] = dataUrl.split(',');
  const {
    rows: [image],
  } = await db.query('INSERT INTO page_images (mime, bytes) VALUES ($1, $2) RETURNING id', [
    header.slice(5, -7),
    Buffer.from(encoded, 'base64'),
  ]);
  return `/api/page-images/${image.id}`;
}

export async function discardPageImage(db, previous, next) {
  if (previous !== next && previous?.startsWith('/api/page-images/')) {
    await db.query('DELETE FROM page_images WHERE id = $1', [previous.split('/').pop()]);
  }
}

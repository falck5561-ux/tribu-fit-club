-- Los maestros de las tarjetas son perfiles públicos, independientes de las cuentas del panel.
CREATE TABLE IF NOT EXISTS coach_profiles (
  name text PRIMARY KEY,
  photo text,
  preset text
);
CREATE TABLE IF NOT EXISTS page_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes bytea NOT NULL
);
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS card_visible boolean NOT NULL DEFAULT true;
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS photo_coach text REFERENCES coach_profiles(name) ON UPDATE CASCADE;
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS card_icon text;

INSERT INTO coach_profiles(name)
  SELECT DISTINCT unnest(coaches) FROM disciplines
  UNION SELECT coach FROM class_slots WHERE coach IS NOT NULL
  UNION SELECT coach_name FROM staff WHERE coach_name IS NOT NULL
ON CONFLICT DO NOTHING;

-- card_icon solo es NULL durante la primera actualización. Una nueva publicación respeta cada elección.
UPDATE coach_profiles SET photo = 'katia-trampoline', preset = 'katia-trampoline'
WHERE name = 'Katia' AND EXISTS (SELECT 1 FROM disciplines WHERE card_icon IS NULL);
UPDATE disciplines SET photo_coach = 'Katia'
WHERE card_icon IS NULL AND slug = 'jump' AND 'Katia' = ANY(coaches);
UPDATE disciplines SET card_icon = CASE WHEN slug IN ('cycling','jump','pilates','barre','boxing') THEN slug ELSE 'jump' END
WHERE card_icon IS NULL;
ALTER TABLE disciplines ALTER COLUMN card_icon SET DEFAULT 'jump', ALTER COLUMN card_icon SET NOT NULL;


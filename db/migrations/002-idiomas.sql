-- Página en español e inglés.
-- Se puede correr muchas veces: solo llena los textos en inglés que todavía estén vacíos.

-- Textos en inglés de las clases y los sabores
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS summary_en text;
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS description_en text;
ALTER TABLE flavors ADD COLUMN IF NOT EXISTS name_en text;

-- Idioma con el que se hizo cada reserva: los recordatorios por WhatsApp salen en ese idioma.
-- Las reservas de antes quedan en español, que era el único idioma de la página.
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS lang text NOT NULL DEFAULT 'es';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reservations_lang_check') THEN
    ALTER TABLE reservations ADD CONSTRAINT reservations_lang_check CHECK (lang IN ('es', 'en'));
  END IF;
END $$;

UPDATE disciplines SET
  summary_en = 'Ride to the beat and let it all out.',
  description_en = 'Turn up the volume, hop on the bike and let go. Your coach guides you through climbs, sprints and recoveries, and you decide how much resistance to add. You''ll leave with your energy through the roof.'
WHERE slug = 'cycling' AND summary_en IS NULL;

UPDATE disciplines SET
  summary_en = 'Bounce, sweat and have fun on the trampoline.',
  description_en = 'It''s impossible not to smile in this class. Jumps, bounces and choreography on a mini trampoline that''s easy on your knees while you burn tons of energy. Get ready to leave sweaty and happy.'
WHERE slug = 'jump' AND summary_en IS NULL;

UPDATE disciplines SET
  summary_en = 'Strength, posture and calm in every move.',
  description_en = 'Slow, precise movements that wake up your core, improve your posture and build flexibility. You finish with a strong body and a calm mind.'
WHERE slug = 'pilates' AND summary_en IS NULL;

UPDATE disciplines SET
  summary_en = 'Ballet''s elegance, with lots of power.',
  description_en = 'Small pulses and ballet positions that tone your legs, glutes and arms. No dance experience needed: just the will to feel every muscle working.'
WHERE slug = 'barre' AND summary_en IS NULL;

UPDATE disciplines SET
  summary_en = 'Punch out the stress, one hit at a time.',
  description_en = 'Punch combinations, footwork and cardio that make you feel unstoppable. The perfect class to shake off the day and leave with a clear head.'
WHERE slug = 'boxing' AND summary_en IS NULL;

UPDATE flavors AS f SET name_en = v.name_en
FROM (VALUES
  ('Mango Piña', 'Mango Pineapple'),
  ('Fresa', 'Strawberry'),
  ('Caramel quemado', 'Burnt Caramel'),
  ('Choco coco', 'Choco Coconut'),
  ('Cookies and cream', 'Cookies and Cream'),
  ('Piña colada', 'Piña Colada'),
  ('Banana Caramel', 'Banana Caramel'),
  ('Naranja', 'Orange'),
  ('Cheesecake strawberry', 'Strawberry Cheesecake'),
  ('Cafe latte', 'Café Latte'),
  ('Dulce de leche', 'Dulce de Leche'),
  ('Vanilla', 'Vanilla')
) AS v(name, name_en)
WHERE f.name = v.name AND f.name_en IS NULL;

-- Políticas en inglés (las de español siguen en "policies")
INSERT INTO settings (key, value) VALUES
('policies_en', '[
  { "q": "When is my spot confirmed?",
    "a": "Pay your $20 via Zelle and tap \"I''ve paid\" on your pass (you can upload the screenshot). As soon as we see it in the bank, your pass changes to \"Paid\" and the spot is officially yours.",
    "confirmed": true },
  { "q": "What if I cancel or can''t make it?",
    "a": "We''ll miss you, but payments are non-refundable. The good news: your tea and protein shake are still waiting for you. Stop by for them any day that week, during club hours.",
    "confirmed": true },
  { "q": "Do I need experience?",
    "a": "Not at all! Everyone starts somewhere. Your coach adapts every exercise to your level and guides you from your very first class.",
    "confirmed": false },
  { "q": "What should I bring?",
    "a": "Comfortable clothes, a small towel and lots of energy. For pilates and barre, bring grip socks.",
    "confirmed": false },
  { "q": "Health and safety",
    "a": "Your wellbeing comes first. If you''re pregnant, have an injury or a medical condition, tell your coach before you start so the class can be adapted for you. If you have questions, check with your doctor.",
    "confirmed": false }
]'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Tribu Fit Club: esquema de PostgreSQL (16+)
-- Ejecuta este archivo una vez sobre una base vacía y después seed.sql.

-- pendiente: apartó y no ha pagado · reportada: dijo "Ya pagué" y falta confirmarlo · pagada: confirmado en el banco
CREATE TYPE reservation_status AS ENUM ('pendiente', 'reportada', 'pagada', 'cancelada');
CREATE TYPE tea_temp AS ENUM ('frio', 'caliente');
CREATE TYPE staff_role AS ENUM ('admin', 'coach');

-- Datos generales del estudio (dirección, Zelle, redes, políticas…)
CREATE TABLE settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE disciplines (
  slug         text PRIMARY KEY,
  name         text NOT NULL,
  summary      text NOT NULL,
  description  text NOT NULL,
  summary_en      text,   -- textos en inglés (si están vacíos, la página usa los de español)
  description_en  text,
  coaches      text[] NOT NULL DEFAULT '{}',
  capacity     smallint NOT NULL CHECK (capacity > 0),   -- cupo por clase
  sort         smallint NOT NULL DEFAULT 0
);

-- Horario semanal. weekday usa la misma numeración que JavaScript: 0 = domingo … 6 = sábado
CREATE TABLE class_slots (
  id               serial PRIMARY KEY,
  discipline_slug  text NOT NULL REFERENCES disciplines (slug),
  weekday          smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time       time NOT NULL,
  duration_min     smallint NOT NULL DEFAULT 50 CHECK (duration_min > 0),
  coach            text,      -- si es NULL se muestran las coaches de la clase
  capacity         smallint CHECK (capacity IS NULL OR capacity > 0),  -- si es NULL usa el cupo de la clase
  active           boolean NOT NULL DEFAULT true,
  archived_at      timestamptz  -- horario que se cambió o se quitó: se guarda para el historial
);
-- Solo una clase activa por día y hora
CREATE UNIQUE INDEX class_slots_active_time
  ON class_slots (weekday, start_time)
  WHERE active AND archived_at IS NULL;

CREATE TABLE flavors (
  id      serial PRIMARY KEY,
  name    text NOT NULL UNIQUE,
  name_en text,           -- nombre en inglés
  color   text NOT NULL DEFAULT '#d8b67c',
  sort    smallint NOT NULL DEFAULT 0,
  active  boolean NOT NULL DEFAULT true
);

-- Equipo: la administradora y cada coach entran al panel con su propio usuario
CREATE TABLE staff (
  id             serial PRIMARY KEY,
  name           text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  -- Correo (admin@tribufitclub.com) o usuario corto (karina); siempre en minúsculas
  username       text NOT NULL UNIQUE CHECK (
                   char_length(username) <= 120
                   AND (username ~ '^[a-z0-9._-]{3,30}$'
                        OR username ~ '^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$')),
  password_hash  text NOT NULL,
  role           staff_role NOT NULL DEFAULT 'coach',
  -- Nombre como aparece en las clases (Karina, Leo…): así cada coach ve solo sus clases
  coach_name     text,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_login_at  timestamptz
);

-- Sesiones del panel: se guarda solo la huella de la llave, nunca la llave
CREATE TABLE staff_sessions (
  token_hash  bytea PRIMARY KEY,
  staff_id    integer NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_sessions_expiry_idx ON staff_sessions (expires_at);

CREATE TABLE reservations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                  text NOT NULL UNIQUE,
  slot_id               integer NOT NULL REFERENCES class_slots (id),
  class_date            date NOT NULL,
  -- El servidor ya limpia estos datos; las reglas de aquí son la última red de seguridad
  full_name             text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 60 AND full_name !~ '[[:cntrl:]*_~<>]'),
  phone                 text NOT NULL CHECK (phone ~ '^\+[0-9]{8,15}$'),  -- formato internacional: +17205550142
  email                 text CHECK (email IS NULL OR (char_length(email) <= 120 AND email = lower(email))),
  tea                   tea_temp NOT NULL,
  flavor_id             integer NOT NULL REFERENCES flavors (id),
  status                reservation_status NOT NULL DEFAULT 'pendiente',
  accepted_policies_at  timestamptz NOT NULL,
  paid_reported_at      timestamptz,                         -- cuándo tocó "Ya pagué"
  paid_confirmed_at     timestamptz,                         -- cuándo se confirmó en el banco
  confirmed_by          integer REFERENCES staff (id) ON DELETE SET NULL,
  checked_in_at         timestamptz,                         -- llegó a la clase
  checked_in_by         integer REFERENCES staff (id) ON DELETE SET NULL,
  cancel_reason         text,                                -- 'sin_pago' si el lugar se liberó solo
  lang                  text NOT NULL DEFAULT 'es' CHECK (lang IN ('es', 'en')),  -- idioma de la página al reservar
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

-- Captura del pago que sube la clienta (opcional). Máximo 1.5 MB, solo imágenes.
CREATE TABLE payment_proofs (
  reservation_id  uuid PRIMARY KEY REFERENCES reservations (id) ON DELETE CASCADE,
  mime            text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  data            bytea NOT NULL CHECK (octet_length(data) <= 1572864),
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Cupo por clase y fecha (las canceladas no cuentan)
CREATE INDEX reservations_slot_date_idx
  ON reservations (slot_id, class_date)
  WHERE status <> 'cancelada';

-- Una misma persona (teléfono) no puede apartar dos lugares en la misma clase
CREATE UNIQUE INDEX reservations_no_duplicates
  ON reservations (slot_id, class_date, phone)
  WHERE status <> 'cancelada';

CREATE INDEX reservations_date_idx ON reservations (class_date);

-- Para contar rápido cuántas reservas sin pagar tiene un teléfono
CREATE INDEX reservations_pending_phone_idx
  ON reservations (phone, class_date)
  WHERE status = 'pendiente';

CREATE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservations_touch
  BEFORE UPDATE ON reservations
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TRIGGER settings_touch
  BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

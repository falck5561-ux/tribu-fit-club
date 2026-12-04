-- Horarios editables desde el panel y lugares que se liberan si no se paga a tiempo.
-- Se puede correr muchas veces: si ya está aplicado, no cambia nada.

-- Un horario que se cambia o se quita se guarda como "archivado" para no perder el historial
ALTER TABLE class_slots ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- Solo puede haber una clase activa por día y hora (las pausadas o archivadas no estorban)
ALTER TABLE class_slots DROP CONSTRAINT IF EXISTS class_slots_weekday_start_time_key;
CREATE UNIQUE INDEX IF NOT EXISTS class_slots_active_time
  ON class_slots (weekday, start_time)
  WHERE active AND archived_at IS NULL;

-- Por qué se canceló una reserva: 'sin_pago' cuando el lugar se liberó solo
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS cancel_reason text;

-- Ajustes de reservas que la administradora cambia desde el panel
INSERT INTO settings (key, value)
VALUES ('booking', '{"windowDays": 21, "releaseHours": 12}')
ON CONFLICT (key) DO NOTHING;

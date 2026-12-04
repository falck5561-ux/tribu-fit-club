-- Tribu Fit Club: datos iniciales
-- Lo marcado con "POR CONFIRMAR" son supuestos mientras Tribu manda los datos que faltan.

INSERT INTO settings (key, value) VALUES
-- POR CONFIRMAR: dirección, Instagram, contacto de Zelle y horario del club
('studio', '{
  "name": "Tribu Fit Club",
  "priceUsd": 20,
  "address": "12971 E Elgin Dr, Denver, CO 80239",
  "mapsUrl": null,
  "instagram": null,
  "whatsapp": "17208776988",
  "hours": null,
  "zelle": { "name": "Katia A Perez Ponce", "contact": "720-877-6988", "qr": "media/zelle-qr.png" }
}'::jsonb),
('policies', '[
  { "q": "¿Cuándo queda apartado mi lugar?",
    "a": "Paga tus $20 por Zelle y toca «Ya pagué» en tu pase (puedes subir la captura). En cuanto lo vemos en el banco, tu pase cambia a «Pagado» y el lugar es oficialmente tuyo.",
    "confirmed": true },
  { "q": "¿Qué pasa si cancelo o no llego?",
    "a": "Te vamos a extrañar, pero el pago no es reembolsable. Lo bueno: tu té y tu batido de proteína te siguen esperando. Pasa por ellos cualquier día de esa semana, en el horario del club.",
    "confirmed": true },
  { "q": "¿Necesito experiencia?",
    "a": "¡Para nada! Nadie nace sabiendo. La coach adapta cada ejercicio a tu nivel y te acompaña desde tu primera clase.",
    "confirmed": false },
  { "q": "¿Qué llevo?",
    "a": "Ropa cómoda, una toalla pequeña y muchas ganas. Para pilates y barre, trae calcetas antiderrapantes.",
    "confirmed": false },
  { "q": "Salud y seguridad",
    "a": "Tu bienestar va primero. Si estás embarazada, tienes una lesión o alguna condición médica, cuéntale a tu coach antes de empezar para adaptar la clase. Si tienes dudas, consulta a tu médico.",
    "confirmed": false }
]'::jsonb);

INSERT INTO disciplines (slug, name, summary, description, coaches, capacity, sort) VALUES
('cycling', 'Cycling', 'Pedalea al ritmo de la música y suéltalo todo.',
 'Sube el volumen, súbete a la bici y déjate llevar. La coach te guía en subidas, sprints y recuperaciones, y tú decides cuánta resistencia ponerle. Sales con la energía hasta el techo.',
 '{Lina}', 15, 1),
('jump', 'Jump', 'Brinca, suda y diviértete en el trampolín.',
 'Es imposible no sonreír en esta clase. Saltos, rebotes y coreografías en mini trampolín que cuidan tus rodillas mientras quemas un montón de energía. Prepárate para salir sudando y feliz.',
 '{Karina,Katia}', 20, 2),
('pilates', 'Pilates', 'Fuerza, postura y calma en cada movimiento.',
 'Movimientos lentos y precisos que despiertan tu abdomen, mejoran tu postura y te dan flexibilidad. Terminas con el cuerpo fuerte y la mente en calma.',
 '{Karina,Lina,Katia}', 20, 3),
-- POR CONFIRMAR: coach de barre
('barre', 'Barre', 'La elegancia del ballet, con mucho poder.',
 'Pulsos cortos y posiciones del ballet que tonifican piernas, glúteos y brazos. No necesitas haber bailado nunca: solo ganas de sentir cómo trabaja cada músculo.',
 '{}', 20, 4),
('boxing', 'Boxing', 'Saca el estrés, golpe a golpe.',
 'Combinaciones de golpes, trabajo de pies y cardio que te hacen sentir imparable. La clase perfecta para soltar el día y salir con la cabeza despejada.',
 '{Leo}', 12, 5);

-- Horarios que mandó Tribu (dic 2026). POR CONFIRMAR: el día de pilates 10:00 a.m.
-- (supuesto: miércoles) y el horario de barre.
-- coach y capacity en NULL = usan las coaches y el cupo de la clase.
INSERT INTO class_slots (discipline_slug, weekday, start_time, coach) VALUES
('boxing',  1, '18:00', 'Leo'),  -- lunes
('jump',    2, '19:00', NULL),   -- martes
('pilates', 3, '10:00', NULL),   -- miércoles (día por confirmar)
('cycling', 3, '18:00', 'Lina'), -- miércoles
('jump',    4, '19:00', NULL),   -- jueves
('jump',    0, '10:30', NULL);   -- domingo

INSERT INTO flavors (name, color, sort) VALUES
('Mango Piña',            '#f2a93b', 1),
('Fresa',                 '#e5536b', 2),
('Caramel quemado',       '#b8743a', 3),
('Choco coco',            '#6b4a3a', 4),
('Cookies and cream',     '#9a948c', 5),
('Piña colada',           '#f0cf5a', 6),
('Banana Caramel',        '#e3b85a', 7),
('Naranja',               '#f08a3c', 8),
('Cheesecake strawberry', '#e98fa0', 9),
('Cafe latte',            '#a47551', 10),
('Dulce de leche',        '#c98b4b', 11),
('Vanilla',               '#efe0b4', 12);

-- Ajustes de reservas: con cuántos días de anticipación se puede reservar y en cuántas horas
-- se libera un lugar que no se pagó (0 = nunca). Se cambian desde el panel, pestaña Horarios.
INSERT INTO settings (key, value) VALUES ('booking', '{"windowDays": 21, "releaseHours": 12}');

-- Cuenta inicial de la administradora (se puede cambiar la contraseña en el panel, pestaña Equipo).
-- Solo se guarda la huella cifrada (scrypt), nunca la contraseña.
INSERT INTO staff (name, username, password_hash, role, coach_name) VALUES
('Katia', 'admin@tribufitclub.com',
 'scrypt$16384$8$1$a2FXX4k28kmgjTCYS9K3rA==$2ek5wkpseaPgaowmb2H2ltYD61m4oPKdAnKM00cq+qfCZESCDrvoCpTPuW+MnDzdj+exqccqDw07cDf+QBN3Wg==',
 'admin', 'Katia')
ON CONFLICT (username) DO NOTHING;

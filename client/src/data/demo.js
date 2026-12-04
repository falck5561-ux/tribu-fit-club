// Datos del modo demo (vista previa sin servidor). Son los mismos que db/seed.sql.

export const DEMO_CONFIG = {
  studio: {
    name: 'Tribu Fit Club',
    priceUsd: 20,
    address: '12971 E Elgin Dr, Denver, CO 80239',
    mapsUrl: null,
    instagram: null,
    whatsapp: '17208776988',
    hours: null,
    zelle: { name: 'Katia A Perez Ponce', contact: '720-877-6988', qr: 'media/zelle-qr.png' },
  },
  policies: [
    {
      q: '¿Cuándo queda apartado mi lugar?',
      a: 'Paga tus $20 por Zelle y toca «Ya pagué» en tu pase (puedes subir la captura). En cuanto lo vemos en el banco, tu pase cambia a «Pagado» y el lugar es oficialmente tuyo.',
      confirmed: true,
    },
    {
      q: '¿Qué pasa si cancelo o no llego?',
      a: 'Te vamos a extrañar, pero el pago no es reembolsable. Lo bueno: tu té y tu batido de proteína te siguen esperando. Pasa por ellos cualquier día de esa semana, en el horario del club.',
      confirmed: true,
    },
    { q: '¿Necesito experiencia?', a: '¡Para nada! Nadie nace sabiendo. La coach adapta cada ejercicio a tu nivel y te acompaña desde tu primera clase.', confirmed: false },
    {
      q: '¿Qué llevo?',
      a: 'Ropa cómoda, una toalla pequeña y muchas ganas. Para pilates y barre, trae calcetas antiderrapantes.',
      confirmed: false,
    },
    {
      q: 'Salud y seguridad',
      a: 'Tu bienestar va primero. Si estás embarazada, tienes una lesión o alguna condición médica, cuéntale a tu coach antes de empezar para adaptar la clase. Si tienes dudas, consulta a tu médico.',
      confirmed: false,
    },
  ],
  policiesEn: [
    {
      q: 'When is my spot confirmed?',
      a: 'Pay your $20 via Zelle and tap "I\'ve paid" on your pass (you can upload the screenshot). As soon as we see it in the bank, your pass changes to "Paid" and the spot is officially yours.',
      confirmed: true,
    },
    {
      q: 'What if I cancel or can\'t make it?',
      a: 'We\'ll miss you, but payments are non-refundable. The good news: your tea and protein shake are still waiting for you. Stop by for them any day that week, during club hours.',
      confirmed: true,
    },
    {
      q: 'Do I need experience?',
      a: 'Not at all! Everyone starts somewhere. Your coach adapts every exercise to your level and guides you from your very first class.',
      confirmed: false,
    },
    {
      q: 'What should I bring?',
      a: 'Comfortable clothes, a small towel and lots of energy. For pilates and barre, bring grip socks.',
      confirmed: false,
    },
    {
      q: 'Health and safety',
      a: 'Your wellbeing comes first. If you\'re pregnant, have an injury or a medical condition, tell your coach before you start so the class can be adapted for you. If you have questions, check with your doctor.',
      confirmed: false,
    },
  ],
  bookingWindowDays: 21,
  timeZone: 'America/Denver',
  disciplines: [
    {
      slug: 'cycling',
      name: 'Cycling',
      summary: 'Pedalea al ritmo de la música y suéltalo todo.',
      description:
        'Sube el volumen, súbete a la bici y déjate llevar. La coach te guía en subidas, sprints y recuperaciones, y tú decides cuánta resistencia ponerle. Sales con la energía hasta el techo.',
      summaryEn: 'Ride to the beat and let it all out.',
      descriptionEn: "Turn up the volume, hop on the bike and let go. Your coach guides you through climbs, sprints and recoveries, and you decide how much resistance to add. You'll leave with your energy through the roof.",
      coaches: ['Lina'],
      capacity: 15,
    },
    {
      slug: 'jump',
      name: 'Jump',
      summary: 'Brinca, suda y diviértete en el trampolín.',
      description:
        'Es imposible no sonreír en esta clase. Saltos, rebotes y coreografías en mini trampolín que cuidan tus rodillas mientras quemas un montón de energía. Prepárate para salir sudando y feliz.',
      summaryEn: 'Bounce, sweat and have fun on the trampoline.',
      descriptionEn: "It's impossible not to smile in this class. Jumps, bounces and choreography on a mini trampoline that's easy on your knees while you burn tons of energy. Get ready to leave sweaty and happy.",
      coaches: ['Karina', 'Katia'],
      capacity: 20,
    },
    {
      slug: 'pilates',
      name: 'Pilates',
      summary: 'Fuerza, postura y calma en cada movimiento.',
      description: 'Movimientos lentos y precisos que despiertan tu abdomen, mejoran tu postura y te dan flexibilidad. Terminas con el cuerpo fuerte y la mente en calma.',
      summaryEn: 'Strength, posture and calm in every move.',
      descriptionEn: 'Slow, precise movements that wake up your core, improve your posture and build flexibility. You finish with a strong body and a calm mind.',
      coaches: ['Karina', 'Lina', 'Katia'],
      capacity: 20,
    },
    {
      slug: 'barre',
      name: 'Barre',
      summary: 'La elegancia del ballet, con mucho poder.',
      description: 'Pulsos cortos y posiciones del ballet que tonifican piernas, glúteos y brazos. No necesitas haber bailado nunca: solo ganas de sentir cómo trabaja cada músculo.',
      summaryEn: "Ballet's elegance, with lots of power.",
      descriptionEn: 'Small pulses and ballet positions that tone your legs, glutes and arms. No dance experience needed: just the will to feel every muscle working.',
      coaches: [],
      capacity: 20,
    },
    {
      slug: 'boxing',
      name: 'Boxing',
      summary: 'Saca el estrés, golpe a golpe.',
      description:
        'Combinaciones de golpes, trabajo de pies y cardio que te hacen sentir imparable. La clase perfecta para soltar el día y salir con la cabeza despejada.',
      summaryEn: 'Punch out the stress, one hit at a time.',
      descriptionEn: 'Punch combinations, footwork and cardio that make you feel unstoppable. The perfect class to shake off the day and leave with a clear head.',
      coaches: ['Leo'],
      capacity: 12,
    },
  ],
  slots: [
    { id: 1, discipline: 'boxing', weekday: 1, time: '18:00', duration: 50, coach: 'Leo', capacity: 12 },
    { id: 2, discipline: 'jump', weekday: 2, time: '19:00', duration: 50, coach: null, capacity: 20 },
    { id: 3, discipline: 'pilates', weekday: 3, time: '10:00', duration: 50, coach: null, capacity: 20 },
    { id: 4, discipline: 'cycling', weekday: 3, time: '18:00', duration: 50, coach: 'Lina', capacity: 15 },
    { id: 5, discipline: 'jump', weekday: 4, time: '19:00', duration: 50, coach: null, capacity: 20 },
    { id: 6, discipline: 'jump', weekday: 0, time: '10:30', duration: 50, coach: null, capacity: 20 },
  ],
  flavors: [
    { id: 1, name: 'Mango Piña', nameEn: 'Mango Pineapple', color: '#f2a93b' },
    { id: 2, name: 'Fresa', nameEn: 'Strawberry', color: '#e5536b' },
    { id: 3, name: 'Caramel quemado', nameEn: 'Burnt Caramel', color: '#b8743a' },
    { id: 4, name: 'Choco coco', nameEn: 'Choco Coconut', color: '#6b4a3a' },
    { id: 5, name: 'Cookies and cream', nameEn: 'Cookies and Cream', color: '#9a948c' },
    { id: 6, name: 'Piña colada', nameEn: 'Piña Colada', color: '#f0cf5a' },
    { id: 7, name: 'Banana Caramel', nameEn: 'Banana Caramel', color: '#e3b85a' },
    { id: 8, name: 'Naranja', nameEn: 'Orange', color: '#f08a3c' },
    { id: 9, name: 'Cheesecake strawberry', nameEn: 'Strawberry Cheesecake', color: '#e98fa0' },
    { id: 10, name: 'Cafe latte', nameEn: 'Café Latte', color: '#a47551' },
    { id: 11, name: 'Dulce de leche', nameEn: 'Dulce de Leche', color: '#c98b4b' },
    { id: 12, name: 'Vanilla', nameEn: 'Vanilla', color: '#efe0b4' },
  ],
};

// Reservas de ejemplo para que el panel y los cupos no se vean vacíos en la demo
export const DEMO_SAMPLE_PEOPLE = [
  ['María G.', '7205550118', 'frio', 1, 5],
  ['Daniela R.', '7205550142', 'caliente', 3, 5],
  ['Karen L.', '7205550175', 'frio', 9, 5],
  ['Sofía M.', '7205550109', 'frio', 6, 2],
  ['Andrea P.', '7205550133', 'caliente', 10, 4],
  ['Lucía T.', '7205550187', 'frio', 2, 6],
  ['Valeria C.', '7205550121', 'frio', 12, 1],
  ['Fernanda O.', '7205550164', 'caliente', 11, 3],
];

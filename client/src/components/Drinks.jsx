import { AnimatePresence, motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import { pick, t } from '../lib/i18n.js';
import { RevealTitle } from './Effects.jsx';
import { ColdIcon, HotIcon } from './Icons.jsx';
import { TribuMark } from './Logo.jsx';

const SHAKE_CUP = 'M40 124H220L198 410Q196 424 182 424H78Q64 424 62 410Z';
const SHAKE_WAVE = 'M-260 168Q-195 150 -130 168T0 168T130 168T260 168T390 168T520 168V450H-260Z';
const SHAKE_WAVE_BACK = 'M-260 162Q-195 178 -130 162T0 162T130 162T260 162T390 162T520 162V450H-260Z';
const TEA_GLASS = 'M8 262H112L104 418Q103 428 93 428H27Q17 428 16 418Z';
const TEA_WAVE = 'M-120 312Q-90 304 -60 312T0 312T60 312T120 312T180 312T240 312V440H-120Z';

const teaChoices = () => [
  { value: 'frio', label: t('Frío', 'Iced'), Icon: ColdIcon },
  { value: 'caliente', label: t('Caliente', 'Hot'), Icon: HotIcon },
];

/** Vaso de batido y té que cambian con lo que eliges */
function DrinkScene({ color, tea, bounce }) {
  return (
    <svg className="drink-scene" viewBox="0 0 360 440" role="img" aria-label={t('Tu batido de proteína y tu té', 'Your protein shake and your tea')}>
      <defs>
        <clipPath id="shake-clip">
          <path d={SHAKE_CUP} />
        </clipPath>
        <clipPath id="tea-clip">
          <path d={TEA_GLASS} />
        </clipPath>
        <linearGradient id="glass-shine" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".32" />
          <stop offset=".22" stopColor="#fff" stopOpacity=".06" />
          <stop offset=".8" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id="liquid-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".28" />
        </linearGradient>
      </defs>

      <ellipse cx="200" cy="428" rx="150" ry="10" fill="#000" opacity=".35" />

      {/* Batido */}
      <g transform="translate(100 0)">
        <g transform="rotate(14 160 90)">
          <rect x="150" y="14" width="16" height="160" rx="8" fill="#efe0c3" />
          <path d="M150 40h16M150 64h16M150 88h16M150 112h16" stroke="#c7a36b" strokeWidth="7" />
        </g>
        <g clipPath="url(#shake-clip)">
          <motion.g animate={{ y: bounce % 2 ? [18, 0] : [18.01, 0] }} transition={{ type: 'spring', stiffness: 140, damping: 9 }}>
            <g className="wave wave-back">
              <motion.path d={SHAKE_WAVE_BACK} animate={{ fill: color }} transition={{ duration: 0.6 }} opacity=".55" />
            </g>
            <g className="wave wave-front">
              <motion.path d={SHAKE_WAVE} animate={{ fill: color }} transition={{ duration: 0.6 }} />
            </g>
          </motion.g>
          <rect x="0" y="120" width="260" height="320" fill="url(#liquid-shade)" />
          {[70, 110, 150, 185, 130].map((x, index) => (
            <circle key={x} className="bubble" cx={x} cy="400" r={3 + (index % 3)} style={{ animationDelay: `${index * 0.9}s` }} />
          ))}
        </g>
        <path d={SHAKE_CUP} fill="url(#glass-shine)" stroke="rgba(255,255,255,.45)" strokeWidth="2" />
        <path d="M40 116Q130 50 220 116Z" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.4)" strokeWidth="2" />
        <rect x="30" y="112" width="200" height="16" rx="8" fill="rgba(255,255,255,.24)" stroke="rgba(255,255,255,.35)" />
        <svg x="88" y="262" width="84" height="54" viewBox="0 0 435 280">
          <g fill="#f4e5c8" opacity=".9">
            <path d="M158 5H422L414 21H166Z" />
            <path d="M270 21H315V236L305 275L281 240Z" />
            <path d="M10 125C150 52 350 18 425 250C350 95 190 78 10 125Z" />
          </g>
        </svg>
      </g>

      {/* Té */}
      <g transform="translate(6 0)">
        <AnimatePresence>
          {tea === 'caliente' && (
            <motion.g key="steam" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {[36, 60, 84].map((x, index) => (
                <path
                  key={x}
                  className="steam"
                  d={`M${x} 250c-10-14 10-22 0-36s10-22 0-36`}
                  style={{ animationDelay: `${index * 0.6}s` }}
                />
              ))}
            </motion.g>
          )}
        </AnimatePresence>
        <g clipPath="url(#tea-clip)">
          <g className="wave wave-tea">
            <motion.path d={TEA_WAVE} animate={{ fill: tea === 'frio' ? '#d99a4e' : '#b4692f' }} transition={{ duration: 0.6 }} />
          </g>
          <rect x="0" y="260" width="120" height="180" fill="url(#liquid-shade)" />
          <AnimatePresence>
            {tea === 'frio' &&
              [
                [26, 318, -8],
                [58, 330, 12],
                [80, 312, -4],
              ].map(([x, y, rotate], index) => (
                <motion.rect
                  key={x}
                  className="ice"
                  x={x}
                  y={y}
                  width="24"
                  height="24"
                  rx="6"
                  initial={{ opacity: 0, y: -40, rotate: 0 }}
                  animate={{ opacity: 1, y: 0, rotate }}
                  exit={{ opacity: 0, y: 20 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 12, delay: index * 0.08 }}
                />
              ))}
          </AnimatePresence>
        </g>
        <path d={TEA_GLASS} fill="url(#glass-shine)" stroke="rgba(255,255,255,.45)" strokeWidth="2" />
      </g>
    </svg>
  );
}

export default function Drinks({ flavors, onBook }) {
  const [flavorId, setFlavorId] = useState(flavors[8]?.id ?? flavors[0]?.id);
  const [tea, setTea] = useState('frio');
  const [bounce, setBounce] = useState(0);
  const flavor = flavors.find((item) => item.id === flavorId) || flavors[0];
  const stageRef = useRef(null);
  const stageVisible = useInView(stageRef, { amount: 0.05 });

  function pickFlavor(id) {
    setFlavorId(id);
    setBounce((value) => value + 1);
  }

  return (
    <section className="band band-alt drinks" id="bebidas" aria-labelledby="bebidas-titulo">
      <div className="wrap drinks-grid">
        <div className="drinks-head">
          <RevealTitle id="bebidas-titulo">{t('Y al terminar, te consientes', 'And afterwards, treat yourself')}</RevealTitle>
          <p className="section-lead">
            {t(
              'Después de darlo todo, pasa a la estación de hidratación por tu té y tu batido de proteína. Ya vienen incluidos en tu clase. Pruébalos aquí: toca un sabor y mira cómo queda.',
              "After giving it your all, stop by the hydration station for your tea and protein shake. They're included with your class. Try them here: tap a flavor and see how it looks.",
            )}
          </p>
        </div>

        <div className="drinks-controls">
          <div className="drink-picker">
            <p className="field-label" id="te-demo">
              {t('Tu té', 'Your tea')}
            </p>
            <div className="segmented" role="group" aria-labelledby="te-demo">
              {teaChoices().map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={tea === value}
                  className={tea === value ? 'is-selected' : ''}
                  onClick={() => setTea(value)}
                >
                  {tea === value && (
                    <motion.span layoutId="drinks-tea" className="chip-bg" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />
                  )}
                  <Icon size={20} />
                  {label}
                </button>
              ))}
            </div>

            <p className="field-label" id="sabor-demo">
              {t(`Tu batido: ${flavors.length} sabores`, `Your shake: ${flavors.length} flavors`)}
            </p>
            <div className="flavor-pills" role="group" aria-labelledby="sabor-demo">
              {flavors.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === flavor.id}
                  className={`flavor-pill ${item.id === flavor.id ? 'is-selected' : ''}`}
                  style={{ '--swatch': item.color }}
                  onClick={() => pickFlavor(item.id)}
                >
                  <span className="swatch" aria-hidden="true" />
                  {pick(item, 'name')}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="button button-primary button-large" onClick={() => onBook({ flavorId: flavor.id, tea })}>
            {t('Reservar con este batido', 'Book with this shake')}
          </button>
        </div>

        <div
          ref={stageRef}
          className={`drink-stage ${stageVisible ? '' : 'is-paused'}`}
          style={{ '--flavor': flavor.color }}
        >
          <TribuMark className="drink-stage-mark" />
          <DrinkScene color={flavor.color} tea={tea} bounce={bounce} />
          <div className="drink-caption" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={flavor.id}
                className="drink-caption-name"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                {pick(flavor, 'name')}
              </motion.p>
            </AnimatePresence>
            <p className="drink-caption-sub">
              {t(`Batido de proteína con té ${tea === 'frio' ? 'frío' : 'caliente'}`, `Protein shake with ${tea === 'frio' ? 'iced' : 'hot'} tea`)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

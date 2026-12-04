import { motion } from 'framer-motion';

// Íconos de línea como los del letrero de Tribu (cuadrícula de 48)
const DISCIPLINE_SHAPES = {
  cycling: [
    ['circle', { cx: 13, cy: 31, r: 8 }],
    ['circle', { cx: 13, cy: 31, r: 1.6 }],
    ['path', { d: 'M7 43h12M13 39v4' }],
    ['path', { d: 'M17 22.5L15.5 12' }],
    ['path', { d: 'M20 12H11.5a3 3 0 0 0-3 3' }],
    ['path', { d: 'M17 22.5L28 31' }],
    ['path', { d: 'M28 31l3.5-15.5' }],
    ['path', { d: 'M28 15h8.5' }],
    ['path', { d: 'M28 31l5 12M28 43h11' }],
    ['path', { d: 'M28 31l-2.5 5h-3' }],
  ],
  jump: [
    ['circle', { cx: 24, cy: 6.5, r: 3 }],
    ['path', { d: 'M24 10v10.5' }],
    ['path', { d: 'M24 13l-7.5-5.5M24 13l7.5-5.5' }],
    ['path', { d: 'M24 20.5l-6 8.5M24 20.5l6 8.5' }],
    ['ellipse', { cx: 24, cy: 36, rx: 16, ry: 3 }],
    ['path', { d: 'M10.5 38L8 44M37.5 38L40 44M24 39v5' }],
  ],
  pilates: [
    ['ellipse', { cx: 13, cy: 26, rx: 6.5, ry: 9 }],
    ['ellipse', { cx: 13, cy: 26, rx: 3.6, ry: 5 }],
    ['circle', { cx: 13, cy: 26, r: 1 }],
    ['path', { d: 'M13 17h22.5M13 35h22.5' }],
    ['path', { d: 'M35.5 17a6.5 9 0 0 1 0 18' }],
    ['path', { d: 'M23 17v18M27.5 17v18' }],
  ],
  barre: [
    ['circle', { cx: 20.5, cy: 7, r: 2.8 }],
    ['path', { d: 'M21 10.5l1.5 10.5' }],
    ['path', { d: 'M21.5 13.5c-3.5-1-6.5-3.2-8.5-6.5M21.5 13.5c3.6 0 6.8-1.3 9.5-3.8' }],
    ['path', { d: 'M16.5 21c3.8 2.4 8.8 2.4 12.5-1' }],
    ['path', { d: 'M22.5 22L21.5 42M19 42.5h5' }],
    ['path', { d: 'M23 22.5l15 5' }],
  ],
  boxing: [
    ['path', { d: 'M15.5 33.5c-3.6-1.8-5.5-5.3-5.5-9 0-3 2-5 4.6-5H16v-3.8C16 9.6 20 5.5 25.5 5.5h3C34.3 5.5 38 9.4 38 15v10.2c0 3.8-1.8 6.7-4.5 8.3' }],
    ['path', { d: 'M16 19.5v3a3.5 3.5 0 0 0 3.5 3.5H27' }],
    ['rect', { x: 15.5, y: 33.5, width: 18, height: 9, rx: 2 }],
    ['path', { d: 'M15.5 38h18' }],
  ],
  hydration: [
    ['path', { d: 'M24 5c6.5 8 12 15.4 12 22.5a12 12 0 0 1-24 0C12 20.4 17.5 13 24 5z' }],
    ['path', { d: 'M18.5 29.5a6 6 0 0 0 5 5.5' }],
  ],
};

const SHAPE_TAGS = { path: motion.path, circle: motion.circle, ellipse: motion.ellipse, rect: motion.rect };

export function DisciplineIcon({ slug, size = 24, draw = false, visible = true, strokeWidth = 2.6, className = '' }) {
  const shapes = DISCIPLINE_SHAPES[slug] || DISCIPLINE_SHAPES.hydration;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shapes.map(([tag, attrs], index) => {
        const key = `${tag}-${index}`;
        if (!draw) {
          const Tag = tag;
          return <Tag key={key} {...attrs} />;
        }
        const MotionTag = SHAPE_TAGS[tag];
        return (
          <MotionTag
            key={key}
            {...attrs}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={visible ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            transition={{ duration: 1, delay: index * 0.07, ease: [0.4, 0, 0.2, 1] }}
          />
        );
      })}
    </svg>
  );
}

function Svg({ children, size = 20, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const SunIcon = (props) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
  </Svg>
);

export const MoonIcon = (props) => (
  <Svg {...props}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </Svg>
);

export const MenuIcon = (props) => (
  <Svg {...props}>
    <path d="M4 8h16M4 16h16" />
  </Svg>
);

export const CloseIcon = (props) => (
  <Svg {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const BackIcon = (props) => (
  <Svg {...props}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);

export const ArrowIcon = (props) => (
  <Svg {...props}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

export const CheckIcon = (props) => (
  <Svg {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const CopyIcon = (props) => (
  <Svg {...props}>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
  </Svg>
);

export const ChatIcon = (props) => (
  <Svg {...props}>
    <path d="M4.5 19.5l1.2-3.6A7.8 7.8 0 1 1 8.4 18.6z" />
    <path d="M9 10.5h6M9 13.5h3.5" />
  </Svg>
);

export const InstagramIcon = (props) => (
  <Svg {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="3.8" />
    <path d="M17.2 6.8h.01" />
  </Svg>
);

export const ClockIcon = (props) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const PinIcon = (props) => (
  <Svg {...props}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Svg>
);

export const ColdIcon = (props) => (
  <Svg {...props}>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    <path d="M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5" />
  </Svg>
);

export const HotIcon = (props) => (
  <Svg {...props}>
    <path d="M5 10.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
    <path d="M16 12h1.5a2 2 0 0 1 0 4H16" />
    <path d="M8.5 7.5c0-1.2 1-1.3 1-2.5M12 7.5c0-1.2 1-1.3 1-2.5" />
  </Svg>
);

export const TicketIcon = (props) => (
  <Svg {...props}>
    <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z" />
    <path d="M14.5 6.5v2M14.5 11v2M14.5 15.5v2" />
  </Svg>
);

export const DownloadIcon = (props) => (
  <Svg {...props}>
    <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" />
  </Svg>
);

export const ImageIcon = (props) => (
  <Svg {...props}>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M20.5 15.5l-4.5-4.5-8 8" />
  </Svg>
);

export const RefreshIcon = (props) => (
  <Svg {...props}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.2h-4.2" />
  </Svg>
);

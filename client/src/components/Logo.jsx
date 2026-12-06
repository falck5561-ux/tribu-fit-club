import { useId } from 'react';

// La "T" con el arco del logo de Tribu, redibujada en vector.
// Con `gold` se pinta con el dorado metálico de la marca (los tonos salen de --gold-1/2/3).
export function TribuMark({ className = '', gap = null, title, gold = false }) {
  const id = `oro-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      className={className}
      viewBox="0 0 435 280"
      fill={gold ? `url(#${id})` : 'currentColor'}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
    >
      {gold && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--gold-1)' }} />
            <stop offset="0.5" style={{ stopColor: 'var(--gold-2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--gold-3)' }} />
          </linearGradient>
        </defs>
      )}
      <path d="M158 5H422L414 21H166Z" />
      <path d="M270 21H315V236L305 275L281 240Z" />
      <path
        d="M10 125C150 52 350 18 425 250C350 95 190 78 10 125Z"
        style={gap ? { stroke: gap } : undefined}
        strokeWidth={gap ? 10 : 0}
        paintOrder="stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({ className = '' }) {
  return (
    <span className={`wordmark ${className}`}>
      <TribuMark className="wordmark-mark" gold />
      <span className="wordmark-text">
        <span className="wordmark-name">Tribu</span>
        <span className="wordmark-sub">Fit Club</span>
      </span>
    </span>
  );
}

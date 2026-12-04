import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { formatDateLong, formatTime } from '../lib/dates.js';
import { directionsLink, splitAddress } from '../lib/links.js';
import { PinIcon } from './Icons.jsx';
import { TribuMark } from './Logo.jsx';

/** Código QR dibujado como SVG (nítido a cualquier tamaño) */
export function QrCode({ value, label }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) d += `M${col + 2} ${row + 2}h1v1h-1z`;
      }
    }
    return { size: count + 4, path: d };
  }, [value]);

  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#1b1815" />
    </svg>
  );
}

/** Pase de la clase: lo que eligió la persona + su código y QR para llegar al estudio */
export default function ReservationPass({ reservation, person, qrText, slug, place, status = 'Pago pendiente' }) {
  const [street, city] = splitAddress(place);
  const tea = reservation.tea === 'frio' ? 'Frío' : 'Caliente';
  return (
    <article className={`pass tone-${slug}`} aria-label={`Pase de ${reservation.discipline}`}>
      <div className="pass-top">
        <p className="pass-brand">
          <TribuMark className="pass-mark" />
          Pase de clase
        </p>
        <p className="pass-name">{reservation.discipline}</p>
        <p className="pass-when">
          {formatDateLong(reservation.date)}, {formatTime(reservation.time)}
        </p>
        {place && (
          <a className="pass-place" href={directionsLink(place)} target="_blank" rel="noreferrer">
            <PinIcon size={16} />
            <span>
              {street}
              {city && `, ${city.replace(/\s+\d{5}$/, '')}`}
            </span>
          </a>
        )}
        <dl className="pass-details">
          <div>
            <dt>Nombre</dt>
            <dd>{person.fullName}</dd>
          </div>
          <div>
            <dt>Té</dt>
            <dd>{tea}</dd>
          </div>
          <div>
            <dt>Batido</dt>
            <dd>{reservation.flavor}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>${reservation.priceUsd ?? 20} por Zelle</dd>
          </div>
        </dl>
      </div>

      <div className="pass-cut" aria-hidden="true" />

      <div className="pass-bottom">
        <div className="pass-qr">
          <QrCode value={qrText} label={`Código QR de la reserva ${reservation.code}`} />
        </div>
        <div className="pass-code">
          <span>Tu código</span>
          <strong>{reservation.code}</strong>
          <span className="pass-status">{status}</span>
        </div>
      </div>
    </article>
  );
}

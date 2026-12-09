import { motion } from 'framer-motion';
import { useState } from 'react';
import {
  appleMapsLink,
  directionsLink,
  formatPhone,
  instagramLink,
  splitAddress,
  whatsappLink,
} from '../lib/links.js';
import { t } from '../lib/i18n.js';
import { RevealTitle } from './Effects.jsx';
import { ChatIcon, CheckIcon, ClockIcon, CopyIcon, InstagramIcon, PinIcon } from './Icons.jsx';
import { TribuMark } from './Logo.jsx';

/**
 * Mapa ilustrado con los colores de la marca y el pin de Tribu.
 * Es un dibujo (no un mapa real): la ruta exacta se abre en Google Maps o Mapas de Apple.
 */
function MapArt() {
  return (
    <svg className="map-art" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect className="map-bg" width="640" height="360" />
      <g className="map-block">
        <rect x="24" y="22" width="150" height="92" rx="10" />
        <rect x="200" y="22" width="96" height="92" rx="10" />
        <rect x="350" y="22" width="120" height="70" rx="10" />
        <rect x="496" y="22" width="130" height="118" rx="10" />
        <rect x="24" y="142" width="96" height="88" rx="10" />
        <rect x="148" y="142" width="122" height="88" rx="10" />
        <rect x="372" y="206" width="104" height="68" rx="10" />
        <rect x="24" y="258" width="246" height="84" rx="10" />
        <rect x="496" y="168" width="130" height="80" rx="10" />
        <rect x="402" y="300" width="224" height="48" rx="10" />
      </g>
      <g className="map-road">
        <path d="M0 128H640" />
        <path d="M0 244H640" />
        <path d="M186 0V360" />
        <path d="M484 0V360" />
      </g>
      <g className="map-road map-road-minor">
        <path d="M134 128V244" />
        <path d="M336 0V128" />
        <path d="M0 18H640" />
        <path d="M0 290H360" />
        <path d="M360 244C380 300 430 322 640 290" />
      </g>
      <path className="map-route" d="M640 340C560 330 520 300 484 244S420 196 320 190" />
    </svg>
  );
}

/** Tarjeta de ubicación: mapa, dirección grande y botones para llegar */
function Location({ address }) {
  const [copied, setCopied] = useState(false);
  const [street, city] = splitAddress(address);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <motion.article
      className="location"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <a
        className="location-map"
        href={directionsLink(address)}
        target="_blank"
        rel="noreferrer"
        aria-label={t(`Ver cómo llegar a Tribu Fit Club, ${address}`, `Get directions to Tribu Fit Club, ${address}`)}
      >
        <MapArt />
        <span className="map-pin" aria-hidden="true">
          <span className="map-pin-pulse" />
          <span className="map-pin-drop">
            <TribuMark className="map-pin-mark" gold />
          </span>
        </span>
        <span className="location-chip" aria-hidden="true">
          Tribu Fit Club
        </span>
      </a>

      <div className="location-info">
        <span className="location-pin" aria-hidden="true">
          <PinIcon size={24} />
        </span>
        <address className="location-address">
          <span className="location-street">{street}</span>
          {city && <span className="location-city">{city}</span>}
        </address>
        <div className="location-actions">
          <a className="button button-primary" href={directionsLink(address)} target="_blank" rel="noreferrer">
            {t('Cómo llegar', 'Get directions')}
          </a>
          <a className="button button-ghost" href={appleMapsLink(address)} target="_blank" rel="noreferrer">
            {t('Mapas de Apple', 'Apple Maps')}
          </a>
          <button type="button" className="button button-ghost" onClick={copyAddress}>
            {copied ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
            <span aria-live="polite">{copied ? t('Copiada', 'Copied') : t('Copiar dirección', 'Copy address')}</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export function Contact({ studio, price = 20, onBook }) {
  const instagram = instagramLink(studio.instagram);
  // Solo se muestra lo que ya está confirmado
  const items = [
    studio.whatsapp && {
      Icon: ChatIcon,
      label: 'WhatsApp',
      value: formatPhone(studio.whatsapp),
      link: {
        href: whatsappLink(studio.whatsapp, t('¡Hola, Tribu! Quiero información de las clases.', "Hi Tribu! I'd like info about the classes.")),
        text: t('Escríbenos', 'Message us'),
      },
    },
    studio.hours && { Icon: ClockIcon, label: t('Horario del club', 'Club hours'), value: t(studio.hours, studio.hoursEn || studio.hours) },
    instagram && {
      Icon: InstagramIcon,
      label: 'Instagram',
      value: `@${studio.instagram.replace(/^@/, '')}`,
      link: { href: instagram, text: t('Síguenos', 'Follow us') },
    },
  ].filter(Boolean);

  return (
    <section className="band" id="visitanos" aria-labelledby="visitanos-titulo">
      <div className="wrap visit">
        <div className="section-head">
          <RevealTitle id="visitanos-titulo">{t('Ven a conocernos', 'Come meet us')}</RevealTitle>
          <p className="section-lead">
            {t(
              'Te esperamos en Denver. Si tienes cualquier duda antes de tu primera clase, escríbenos y te respondemos con gusto.',
              "We're waiting for you in Denver. If you have any questions before your first class, message us and we'll be happy to help.",
            )}
          </p>
        </div>

        <div className={`visit-grid ${studio.address ? '' : 'no-address'}`}>
          {studio.address && <Location address={studio.address} />}

          <div className="visit-side">
          <ul className="contact-list">
            {items.map(({ Icon, label, value, link }) => (
              <li key={label}>
                <span className="contact-icon">
                  <Icon size={22} />
                </span>
                <span className="contact-text">
                  <strong>{label}</strong>
                  <span className="contact-value">{value}</span>
                </span>
                {link && (
                  <a className="contact-link" href={link.href} target="_blank" rel="noreferrer">
                    {link.text}
                  </a>
                )}
              </li>
            ))}
          </ul>
            {/* El cierre de la página va aquí mismo (antes era otra sección aparte que repetía lo mismo) */}
            {onBook && (
              <div className="visit-cta" id="final">
                <TribuMark className="visit-cta-mark" gold />
                <strong>{t('Nos vemos en clase', 'See you in class')}</strong>
                <p>
                  {t(
                    `$${price} por clase, con té y batido de proteína incluidos.`,
                    `$${price} per class, tea and protein shake included.`,
                  )}
                </p>
                <button type="button" className="button button-primary" onClick={() => onBook()}>
                  {t('Reservar mi clase', 'Book my class')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

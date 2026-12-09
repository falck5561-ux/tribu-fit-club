import { t } from '../lib/i18n.js';
import { directionsLink } from '../lib/links.js';
import { sectionLink } from '../lib/nav.js';
import { Wordmark } from './Logo.jsx';
import { LangToggle, NAV_LINKS } from './Navbar.jsx';

export default function Footer({ onOpenAdmin, address, lang, onChangeLang }) {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <Wordmark />
          <p>{t('Muévete con tu tribu: cycling, jump, pilates, barre y boxing.', 'Move with your tribe: cycling, jump, pilates, barre and boxing.')}</p>
          {address && (
            <a className="footer-address" href={directionsLink(address)} target="_blank" rel="noreferrer">
              {address}
            </a>
          )}
        </div>
        <nav className="footer-links" aria-label={t('Secciones', 'Sections')}>
          {NAV_LINKS.map((link) => (
            <a key={link.id} {...sectionLink(link.id)}>
              {link.label}
            </a>
          ))}
        </nav>
        <p className="footer-meta">
          © {new Date().getFullYear()} Tribu Fit Club
          {onChangeLang && <LangToggle lang={lang} onChange={onChangeLang} className="footer-lang" />}
          <button type="button" className="text-button" onClick={onOpenAdmin}>
            {t('Panel de reservas', 'Booking panel')}
          </button>
        </p>
      </div>
      <p className="footer-giant" aria-hidden="true">
        Tribu
      </p>
    </footer>
  );
}

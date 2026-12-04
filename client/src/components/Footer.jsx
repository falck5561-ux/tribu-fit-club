import { directionsLink } from '../lib/links.js';
import { sectionLink } from '../lib/nav.js';
import { Wordmark } from './Logo.jsx';
import { NAV_LINKS } from './Navbar.jsx';

export default function Footer({ onOpenAdmin, address }) {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <Wordmark />
          <p>Muévete con tu tribu: cycling, jump, pilates, barre y boxing.</p>
          {address && (
            <a className="footer-address" href={directionsLink(address)} target="_blank" rel="noreferrer">
              {address}
            </a>
          )}
        </div>
        <nav className="footer-links" aria-label="Secciones">
          {NAV_LINKS.map((link) => (
            <a key={link.id} {...sectionLink(link.id)}>
              {link.label}
            </a>
          ))}
        </nav>
        <p className="footer-meta">
          © {new Date().getFullYear()} Tribu Fit Club
          <button type="button" className="text-button" onClick={onOpenAdmin}>
            Panel de reservas
          </button>
        </p>
      </div>
      <p className="footer-giant" aria-hidden="true">
        Tribu
      </p>
    </footer>
  );
}

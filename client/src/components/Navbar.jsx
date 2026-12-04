import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sectionLink } from '../lib/nav.js';
import { CloseIcon, MenuIcon, MoonIcon, SunIcon, TicketIcon } from './Icons.jsx';
import { TribuMark, Wordmark } from './Logo.jsx';

export const NAV_LINKS = [
  { id: 'clases', label: 'Clases' },
  { id: 'bebidas', label: 'Bebidas' },
  { id: 'horarios', label: 'Horarios' },
  { id: 'estudio', label: 'El estudio' },
  { id: 'tribu', label: 'La tribu' },
  { id: 'como-reservar', label: 'Cómo reservar' },
  { id: 'visitanos', label: 'Visítanos' },
];

export function ThemeToggle({ theme, onToggle }) {
  const nextLabel = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  return (
    <button type="button" className="icon-button" onClick={onToggle} aria-label={nextLabel} title={nextLabel}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          className="icon-button-inner"
          initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export default function Navbar({ theme, onToggleTheme, onBook, hasPass, onOpenPass }) {
  const [scrolled, setScrolled] = useState(false);
  const [overHero, setOverHero] = useState(true);
  const [open, setOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const hero = document.getElementById('inicio');
      setScrolled(y > 24);
      setOverHero(hero ? y < hero.offsetHeight - 90 : false);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Con el menú abierto la página no se mueve y Escape lo cierra
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const classes = ['nav', scrolled ? 'is-scrolled' : '', (overHero && theme === 'dark') || open ? 'on-dark' : '', open ? 'is-open' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <header className={classes}>
      <motion.div className="nav-progress" style={{ scaleX: progress }} aria-hidden="true" />
      <div className="nav-inner">
        <a className="nav-brand" aria-label="Tribu Fit Club, ir al inicio" {...sectionLink('inicio', open ? close : undefined)}>
          <Wordmark />
        </a>

        <nav className="nav-links" aria-label="Secciones">
          {NAV_LINKS.map((link) => (
            <a key={link.id} {...sectionLink(link.id)}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {hasPass && (
            <button type="button" className="button button-ghost nav-pass" onClick={onOpenPass}>
              <TicketIcon size={18} />
              Mi pase
            </button>
          )}
          <button type="button" className="button button-primary nav-book" onClick={() => onBook()}>
            Reservar
          </button>
          <button
            type="button"
            className="icon-button nav-menu"
            aria-expanded={open}
            aria-controls="menu-movil"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="menu-movil"
            className="menu-overlay"
            aria-label="Menú"
            initial={{ clipPath: 'circle(0% at 92% 4%)' }}
            animate={{ clipPath: 'circle(150% at 92% 4%)' }}
            exit={{ clipPath: 'circle(0% at 92% 4%)' }}
            transition={{ duration: 0.55, ease: [0.6, 0, 0.2, 1] }}
          >
            <TribuMark className="menu-overlay-mark" />
            <motion.ul
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.18 } } }}
            >
              {NAV_LINKS.map((link) => (
                <motion.li key={link.id} variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } }}>
                  <a {...sectionLink(link.id, close)}>{link.label}</a>
                </motion.li>
              ))}
            </motion.ul>
            <motion.div
              className="menu-overlay-foot"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <button
                type="button"
                className="button button-light button-large button-wide"
                onClick={() => {
                  close();
                  onBook();
                }}
              >
                Reservar mi clase
              </button>
              {hasPass && (
                <button
                  type="button"
                  className="button button-glass button-wide"
                  onClick={() => {
                    close();
                    onOpenPass();
                  }}
                >
                  <TicketIcon size={18} />
                  Ver mi pase
                </button>
              )}
              <p>$20 por clase, con té y batido de proteína incluidos.</p>
            </motion.div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

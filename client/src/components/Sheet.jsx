import { motion, useDragControls } from 'framer-motion';
import { forwardRef, useEffect, useRef } from 'react';
import { t } from '../lib/i18n.js';
import { useMediaQuery } from '../lib/hooks.js';
import { CloseIcon } from './Icons.jsx';

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Hoja que sube desde abajo en el teléfono (se cierra arrastrándola) y sale del lado derecho en la compu.
 * Bloquea el scroll de la página, cierra con Escape y devuelve el foco al salir.
 */
const Sheet = forwardRef(function Sheet({ title, titleId, onClose, head, foot, children }, bodyRef) {
  const isWide = useMediaQuery('(min-width: 760px)');
  const dragControls = useDragControls();
  const sheetRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  function keepFocusInside(event) {
    if (event.key !== 'Tab' || !sheetRef.current) return;
    const focusable = sheetRef.current.querySelectorAll(FOCUSABLE);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const sheetMotion = isWide
    ? { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } }
    : {
        initial: { y: '100%' },
        animate: { y: 0 },
        exit: { y: '100%' },
        drag: 'y',
        dragControls,
        dragListener: false,
        dragConstraints: { top: 0, bottom: 0 },
        dragElastic: { top: 0, bottom: 0.7 },
        onDragEnd: (event, info) => {
          if (info.offset.y > 110 || info.velocity.y > 700) onClose();
        },
      };

  return (
    <div className="sheet-layer">
      <motion.div
        className="sheet-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />
      <motion.div
        ref={sheetRef}
        className={`sheet ${isWide ? 'sheet-side' : 'sheet-bottom'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={keepFocusInside}
        transition={{ type: 'spring', damping: 34, stiffness: 320 }}
        {...sheetMotion}
      >
        <div className="sheet-head">
          {!isWide && (
            <div className="sheet-handle" onPointerDown={(event) => dragControls.start(event)} aria-hidden="true">
              <span />
            </div>
          )}
          <div className="sheet-title-row">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label={t('Cerrar', 'Close')}>
              <CloseIcon />
            </button>
          </div>
          {head}
        </div>

        <div className="sheet-body" ref={bodyRef}>
          {children}
        </div>

        {foot && <div className="sheet-foot">{foot}</div>}
      </motion.div>
    </div>
  );
});

export default Sheet;

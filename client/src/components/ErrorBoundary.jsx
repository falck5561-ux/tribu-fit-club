import { Component } from 'react';
import { t } from '../lib/i18n.js';

/**
 * Si algo falla al dibujar una parte de la página, se muestra un aviso con salida
 * en lugar de dejar la pantalla en blanco. El resto de la página sigue funcionando.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.retry = this.retry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Queda en la consola del navegador para poder revisarlo
    console.error('[Tribu]', error, info?.componentStack);
  }

  retry() {
    this.setState({ error: null });
    this.props.onRetry?.();
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { full, floating } = this.props;
    return (
      <div className={`crash-note ${full ? 'is-full' : ''} ${floating ? 'is-floating' : ''}`} role="alert">
        <strong>{t('Algo no cargó bien aquí', "Something didn't load right here")}</strong>
        <p>
          {full
            ? t('Vuelve a cargar la página. Si sigue pasando, mándanos una captura de esta pantalla.', 'Reload the page. If it keeps happening, send us a screenshot of this screen.')
            : t('Toca «Intentar de nuevo». Si sigue pasando, mándale una captura de esta pantalla a quien te ayuda con la página.', 'Tap "Try again". If it keeps happening, send a screenshot of this screen to whoever helps you with the site.')}
        </p>
        <code>{String(error?.message || error).slice(0, 180)}</code>
        <button
          type="button"
          className="button button-primary button-small"
          onClick={full ? () => window.location.reload() : this.retry}
        >
          {full ? t('Volver a cargar', 'Reload') : t('Intentar de nuevo', 'Try again')}
        </button>
      </div>
    );
  }
}

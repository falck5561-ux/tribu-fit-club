// Entrada de la vista previa: la misma app en modo demo (sin servidor)
import { createRoot } from 'react-dom/client';
import App from '../client/src/App.jsx';

window.TRIBU_CONFIG = { demo: true, apiUrl: '' };

createRoot(document.getElementById('root')).render(<App />);

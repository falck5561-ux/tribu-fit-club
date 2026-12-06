import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './page-editor.css';

// VITE_API_URL: solo si la API vive en otro dominio. VITE_DEMO=true: funciona sin servidor.
window.TRIBU_CONFIG = {
  apiUrl: import.meta.env.VITE_API_URL || '',
  demo: import.meta.env.VITE_DEMO === 'true',
};

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

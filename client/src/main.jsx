
import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App.jsx';

import './index.css';
import './styles.css';
import './App.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found. Check index.html.');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { DataProvider } from './components/DataContext';
import './styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element.');

const app = (
  <StrictMode>
    <DataProvider>
      <App />
    </DataProvider>
  </StrictMode>
);

// Every page is pre-rendered at build time with its default settings. When the address carries
// settings (?country=…), the page is drawn afresh in the browser instead of being hydrated, so the
// pre-rendered defaults never clash with the settings from the address.
if (root.firstElementChild !== null && window.location.search === '') hydrateRoot(root, app);
else createRoot(root).render(app);

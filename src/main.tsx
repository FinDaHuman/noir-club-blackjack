import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerOffline } from './browser';
import { fourColorCourts, preloadCourts } from './components/CardFace';
import './fonts.css';
import './styles.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
const courts = preloadCourts();
void document.fonts?.load("700 19px 'Libre Baskerville'");
registerOffline([
  ...courts.map((image) => image.src),
  ...fourColorCourts.map((url) => new URL(url, location.href).href),
]);

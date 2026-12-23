import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startOffline } from './pwa/device';
import { GameProvider } from './state';
import { applyColorMode, loadColorMode, redrawSelectsOnFontLoad } from './themes';
import './styles.css';
// La capa de Atlas, el único tema, justo después de la base (index.html ya trae su data-skin).
import './themes/atlas.css';
import './redesign.css';

// El modo claro u oscuro se pone antes del primer dibujo, para no mostrar el otro un instante.
function start() {
  applyColorMode(loadColorMode());
  redrawSelectsOnFontLoad();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <GameProvider>
        <App />
      </GameProvider>
    </StrictMode>,
  );
  // Solo en el build: en desarrollo no hay sw.js, y uno guardado taparía los cambios.
  if (import.meta.env.PROD) startOffline();
}

start();

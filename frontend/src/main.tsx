import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { currentLook } from './core/cosmetics';
import { loadProgress } from './core/storage';
import { GameProvider } from './state';
import { applyColorMode, applySkinWithin, FIRST_PAINT_WAIT_MS, loadColorMode, redrawSelectsOnFontLoad } from './themes';
import './styles.css';
// La capa del tema por defecto, Atlas, va siempre en el paquete principal y justo después de la base: si la del tema
// elegido no carga (o tarda), la app sigue con esta y nunca queda sin colores ni letras.
import './themes/atlas.css';
import './redesign.css';

// El tema y el modo se ponen antes del primer dibujo, para no mostrar otro tema un instante. Las pistas todavía no
// están (la medalla no importa aquí): el tema sale solo del progreso. Si su capa no llega en el plazo, se dibuja con el
// tema por defecto y la capa se pone cuando llegue. Va en una función y no con un await suelto en el módulo: un await
// de nivel superior en la entrada obliga al empaquetador a partir el paquete principal en más archivos (los que
// comparte con las pantallas que se cargan a demanda).
async function start() {
  applyColorMode(loadColorMode());
  redrawSelectsOnFontLoad();
  await applySkinWithin(currentLook(loadProgress(), []).theme, FIRST_PAINT_WAIT_MS);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <GameProvider>
        <App />
      </GameProvider>
    </StrictMode>,
  );
}

void start();

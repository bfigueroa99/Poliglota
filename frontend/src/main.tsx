import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startOffline } from './pwa/device';
import { GameProvider } from './state';
import { preloadScreens } from './ui/lazyScreen';
import { loadProgress } from './core/storage';
import { applyColorMode, applyDesign, loadColorMode, loadDesign, redrawSelectsOnFontLoad } from './themes';
import { applyReading } from './ui/reading';
import './styles.css';
// La capa de Atlas, el único tema, justo después de la base (index.html ya trae su data-skin).
import './themes/atlas.css';
import './redesign.css';
// El diseño «Terminal», encima de todo: sus reglas valen solo con data-design='terminal' (themes/index.ts).
import './terminal.css';

// El modo claro u oscuro se pone antes del primer dibujo, para no mostrar el otro un instante.
function start() {
  applyColorMode(loadColorMode());
  // El diseño también, y antes que los ajustes de lectura: «Terminal» deja quieto el movimiento.
  applyDesign(loadDesign());
  // Y los ajustes de lectura, antes que cualquier efecto de una pantalla: uno que mide la letra ya la ve del tamaño
  // elegido. El proveedor del juego los vuelve a poner cada vez que cambian (state.tsx).
  applyReading(loadProgress().reading);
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
  // Las pantallas que se bajan aparte (ui/lazyScreen.ts), cuando el navegador queda libre después del primer dibujo:
  // así la primera que se abre casi nunca espera. Safari no tiene requestIdleCallback; ahí, al terminar de cargar.
  const idle = (run: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 0));
  const preload = () => idle(() => void preloadScreens());
  if (document.readyState === 'complete') preload();
  else window.addEventListener('load', preload, { once: true });
}

start();

// El tema es uno solo, Atlas (2026-12-11; docs/DISEÑO.md): la base común (styles.css, la estructura y los componentes,
// solo con tokens) más su capa (themes/atlas.css y redesign.css), las dos en el paquete principal (main.tsx) y bajo
// :root[data-skin='atlas']. index.html ya trae ese data-skin, así que lo primero que se pinta tiene sus colores.
//
// Aparte va el modo claro u oscuro (data-theme), que es de cada navegador: el mismo jugador puede querer oscuro en el
// teléfono de noche y claro en el computador. data-theme también lo pone desde afuera el visor de artefactos donde se
// publica la app; por eso el tema no usa ese atributo.

import { DEFAULT_LOOK } from '../core/cosmetics';

/** El tema de la app, el que nombra `<html data-skin>` en index.html. */
export const DEFAULT_SKIN = DEFAULT_LOOK.theme;

/**
 * Que un `<select>` se vea con la letra del tema aunque llegue tarde. Chromium dibuja el texto de un `<select>` con la
 * letra de reserva si la del tema todavía no bajó, y no lo vuelve a dibujar cuando llega (el resto del texto, sí): queda
 * así hasta el próximo cálculo de diseño. Pasa al abrir directo el perfil mientras todavía bajan las letras. Cada vez
 * que termina de bajar una tanda de letras, cada `<select>` se dibuja de nuevo: se le cambia la letra un instante y se
 * mide (eso obliga a calcular el diseño), y se le devuelve la suya. Sin tocar `display`, que le quitaría el foco.
 */
export function redrawSelectsOnFontLoad(doc: Document = document): void {
  doc.fonts?.addEventListener('loadingdone', () => {
    for (const select of doc.querySelectorAll('select')) {
      const own = select.style.fontFamily;
      select.style.fontFamily = 'serif';
      void select.offsetWidth;
      select.style.fontFamily = own;
    }
  });
}

/** `auto` sigue al sistema (o al visor de artefactos); `light` y `dark` lo fijan. */
export type ColorMode = 'auto' | 'light' | 'dark';

const MODE_KEY = 'poliglota:modo:v1';

export function loadColorMode(): ColorMode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveColorMode(m: ColorMode): void {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // Sin almacenamiento: vale para esta visita.
  }
}

// El data-theme que tenía <html> la primera vez que se aplicó un modo, es decir, al abrir la app: si está, lo puso el
// visor de artefactos, y en automático se respeta. `undefined` es «todavía no se miró».
let hostTheme: string | null | undefined;

export function applyColorMode(m: ColorMode): void {
  const root = document.documentElement;
  if (hostTheme === undefined) hostTheme = root.getAttribute('data-theme');
  if (m !== 'auto') root.dataset.theme = m;
  else if (hostTheme !== null) root.dataset.theme = hostTheme;
  else root.removeAttribute('data-theme');
}

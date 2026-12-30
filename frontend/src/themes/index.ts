// El tema es uno solo, Atlas (2026-12-11; docs/DISEÑO.md): la base común (styles.css, la estructura y los componentes,
// solo con tokens) más su capa (themes/atlas.css y redesign.css), las dos en el paquete principal (main.tsx) y bajo
// :root[data-skin='atlas']. index.html ya trae ese data-skin, así que lo primero que se pinta tiene sus colores.
//
// Aparte va el modo claro u oscuro (data-theme), que es de cada navegador: el mismo jugador puede querer oscuro en el
// teléfono de noche y claro en el computador. data-theme también lo pone desde afuera el visor de artefactos donde se
// publica la app; por eso el tema no usa ese atributo.

//
// Y aparte de los dos, el diseño (data-design, a pedido de Benjamin el 2026-12-30): el de siempre o «Terminal», que hace
// que la app pase por una terminal en el trabajo. No es otro tema: es una capa (terminal.css) sobre Atlas. También es de
// cada navegador, para que el computador del trabajo no cambie el de la casa.

import { useSyncExternalStore } from 'react';
import { DEFAULT_LOOK } from '../core/cosmetics';
import { refreshMotion } from '../ui/reading';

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

/** `classic` es el diseño de siempre; `terminal`, el que se ve como una terminal. */
export type Design = 'classic' | 'terminal';

const DESIGN_KEY = 'poliglota:diseno:v1';

export function loadDesign(): Design {
  try {
    return localStorage.getItem(DESIGN_KEY) === 'terminal' ? 'terminal' : 'classic';
  } catch {
    return 'classic';
  }
}

export function saveDesign(d: Design): void {
  try {
    localStorage.setItem(DESIGN_KEY, d);
  } catch {
    // Sin almacenamiento: vale para esta visita.
  }
}

/** El fondo de la terminal (--bg de terminal.css), para la barra del navegador en el teléfono. */
const TERMINAL_BG = '#0c0c0c';
/** El ícono de la pestaña en «Terminal»: una ventana negra con su `>_`, en vez de Peuco. */
const TERMINAL_ICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect x='.5' y='.5' width='15' height='15' rx='2' fill='${TERMINAL_BG}' stroke='#767676'/><path d='M3.5 5l3 3-3 3M8 11.5h4.5' fill='none' stroke='#ccc' stroke-width='1.5'/></svg>`,
)}`;

/** Cambia un atributo guardando el suyo, para devolverlo al volver al diseño de siempre. */
function swap(el: Element, attribute: string, value: string | null): void {
  const saved = `data-classic-${attribute}`;
  if (value !== null) {
    if (!el.hasAttribute(saved)) el.setAttribute(saved, el.getAttribute(attribute) ?? '');
    el.setAttribute(attribute, value);
  } else if (el.hasAttribute(saved)) {
    el.setAttribute(attribute, el.getAttribute(saved) ?? '');
    el.removeAttribute(saved);
  }
}

const listeners = new Set<() => void>();

/** El diseño puesto en la página. */
export const currentDesign = (): Design => (document.documentElement.dataset.design === 'terminal' ? 'terminal' : 'classic');

/** Pone el diseño: el atributo que miran los estilos, el ícono de la pestaña y el movimiento (una terminal no se anima). */
export function applyDesign(d: Design): void {
  const terminal = d === 'terminal';
  if (terminal) document.documentElement.dataset.design = d;
  else delete document.documentElement.dataset.design;
  for (const icon of document.querySelectorAll('link[rel="icon"]')) swap(icon, 'href', terminal ? TERMINAL_ICON : null);
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) swap(meta, 'content', terminal ? TERMINAL_BG : null);
  refreshMotion();
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** El diseño puesto, para lo que cambia fuera de los estilos: el título de la pestaña y las líneas de comando. */
export const useDesign = (): Design => useSyncExternalStore(subscribe, currentDesign, () => 'classic');

const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, '-')
    .replace(/^-|-$/g, '');

/** El nombre de una pantalla como carpeta: «Variables · Python» es `~/python/variables`. El inicio es `~`. */
export function terminalPath(screen: string): string {
  const parts = screen.split(' · ').map(slug).filter(Boolean).reverse();
  return screen === 'Inicio' || parts.length === 0 ? '~' : `~/${parts.join('/')}`;
}

/** El título de la pestaña. En «Terminal» no nombra la app: dice dónde se está, como el de una consola. */
export const tabTitle = (screen: string, design: Design): string => (design === 'terminal' ? `bash: ${terminalPath(screen)}` : `${screen} · Políglota`);

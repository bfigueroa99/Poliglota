// Ayudas para las pruebas de componentes (React Testing Library sobre jsdom). Se prueba lo que el jugador ve y
// hace: la app con los mismos proveedores que en producción, consultas por rol y por nombre, y teclas de verdad
// con `userEvent`. Cada archivo que las usa empieza con `// @vitest-environment jsdom`.

import '@testing-library/jest-dom/vitest';
import { configure, render } from '@testing-library/react';
import axe from 'axe-core';
import { StrictMode, type ReactElement } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import { App } from '../App';
import { preloadScreens } from '../ui/lazyScreen';
import type { FriendsList } from '../api';
import { emptyProgress, type Progress } from '../core/game';
import { GameProvider } from '../state';
import { parseKeys } from '../vim/keys';

// Con la máquina cargada, las pruebas de pantalla tardan varias veces más: con los topes de siempre (5 s por prueba, 1 s
// por espera) caían pruebas buenas, y una que se pasa sigue corriendo y estorba a la siguiente. La subida del progreso
// sola espera 800 ms. Los topes solo cuentan cuando algo falla: una prueba que pasa no tarda más.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 6_000 });

// jsdom no tiene diseño ni desplazamiento: estas llamadas no hacen nada (en el navegador, mueven la vista).
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

const PROGRESS_KEY = 'poliglota:progreso:v1';

/** Una ruta del servidor falso: devuelve el estado y el cuerpo JSON (o nada, para un 204), al tiro o con una promesa. */
type Route = (body: unknown) => { status: number; json?: unknown } | Promise<{ status: number; json?: unknown }>;

/**
 * La red de las pruebas. Por omisión no hay servidor (la app funciona sola, como abierta desde archivos
 * estáticos). Con rutas, responde como el backend de Django; una petición sin ruta queda anotada en
 * `unhandled` y la prueba la revisa: un pedido que nadie esperaba es un error, no algo para ignorar.
 */
export const network = {
  routes: null as Record<string, Route> | null,
  unhandled: [] as string[],
  calls: [] as { method: string; path: string; body: unknown }[],
};

/** La racha con amigos de quien no comparte con nadie: el perfil la pide al abrirse con una cuenta. */
export const EMPTY_FRIENDS: FriendsList = { friends: [], requests: [], sent: [], invite: null, blocked: [], limit: 5, sharing: true };
export const FRIENDS_ROUTE: Record<string, Route> = {
  'GET friends/': () => ({ status: 200, json: EMPTY_FRIENDS }),
};

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  network.routes = null;
  network.unhandled = [];
  network.calls = [];
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const path = String(input).replace(/^\/api\//, '');
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    network.calls.push({ method, path, body });
    // Sin servidor, `fetch` falla como falla en el navegador sin conexión.
    if (!network.routes) throw new TypeError('Failed to fetch');
    const route = network.routes[`${method} ${path}`];
    if (!route) {
      network.unhandled.push(`${method} ${path}`);
      return new Response('{}', { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
    // Una ruta puede tardar (devolver una promesa): así se prueba lo que la app hace mientras espera al servidor.
    const { status, json } = await route(body);
    if (status === 204) return new Response(null, { status });
    return new Response(JSON.stringify(json ?? {}), { status, headers: { 'Content-Type': 'application/json' } });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  // Los ajustes de lectura que la app puso en <html> (ui/reading.ts): la prueba siguiente parte sin ellos.
  delete document.documentElement.dataset.motion;
  delete document.documentElement.dataset.textSize;
  delete document.documentElement.dataset.contrast;
});

/** Deja un progreso guardado, como el de alguien que ya jugó (por omisión: ya pasó la bienvenida). */
export function seedProgress(patch: Partial<Progress> = {}): Progress {
  const p = { ...emptyProgress(), onboarded: true, ...patch };
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  return p;
}

/** El progreso que la app guardó en el navegador. */
export function savedProgress(): Progress {
  return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as Progress;
}

/** Monta un componente con los proveedores de producción (modo estricto y el estado del juego). */
export function renderWithGame(ui: ReactElement) {
  return render(
    <StrictMode>
      <GameProvider>{ui}</GameProvider>
    </StrictMode>,
  );
}

// Las pantallas que la app baja aparte (ui/lazyScreen.ts) ya bajadas, como en el navegador después del primer dibujo:
// así se dibujan sin pasar por su «Cargando…» y una prueba puede buscarlas en el acto.
await preloadScreens();

/** Abre la app completa en una ruta (`#pista-vim`, `#perfil`…). */
export function renderApp(hash = '') {
  window.location.hash = hash;
  return renderWithGame(<App />);
}

/**
 * Las faltas de accesibilidad que axe encuentra en la página. El contraste queda fuera: jsdom no calcula
 * estilos. Lo revisa una prueba en el navegador, en cada tema (e2e/estatico/temas.e2e.ts).
 */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  // Sin entrar a los marcos: el único es la vista previa de un taller de HTML, que es la página del jugador (y jsdom no
  // deja a axe hablar con un marco aislado). Que el marco tenga su título sí se revisa.
  const result = await axe.run(root, { iframes: false, rules: { 'color-contrast': { enabled: false } } });
  return result.violations.map((v) => `${v.id} (${v.help}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

/** Un texto tal cual para `userEvent.keyboard`: llaves y corchetes escapados, y el salto de línea como Enter. */
export function typed(text: string): string {
  return [...text].map((ch) => (ch === '{' ? '{{' : ch === '[' ? '[[' : ch === '\n' ? '{Enter}' : ch)).join('');
}

const VIM_NAMES: Record<string, string> = {
  Esc: '{Escape}',
  CR: '{Enter}',
  BS: '{Backspace}',
  Tab: '{Tab}',
  Del: '{Delete}',
  Left: '{ArrowLeft}',
  Right: '{ArrowRight}',
  Up: '{ArrowUp}',
  Down: '{ArrowDown}',
};

/** Una secuencia en la notación de los retos de Vim (`ciwhola<Esc>`, `<C-r>`) como teclas de `userEvent.keyboard`. */
export function vimTyped(notation: string): string {
  return parseKeys(notation)
    .map((k) => VIM_NAMES[k] ?? (k.startsWith('C-') ? `{Control>}${typed(k.slice(2))}{/Control}` : typed(k)))
    .join('');
}

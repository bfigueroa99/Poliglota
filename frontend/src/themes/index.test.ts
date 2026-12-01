// @vitest-environment jsdom
// El tema (la capa de cada uno, en data-skin) y el modo claro u oscuro (data-theme, también lo pone el visor).

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEMES, type ThemeId } from '../core/cosmetics';
import {
  applyColorMode,
  applySkin,
  applySkinWithin,
  DEFAULT_SKIN,
  FIRST_PAINT_WAIT_MS,
  forgetSkinLoads,
  loadColorMode,
  redrawSelectsOnFontLoad,
  saveColorMode,
  skinLayers,
} from './index';

const root = document.documentElement;
const realLayers = { ...skinLayers };

function restoreLayers(saved: typeof skinLayers) {
  for (const { id } of THEMES) delete skinLayers[id];
  Object.assign(skinLayers, saved);
}

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('react-dom/client');
  vi.unstubAllGlobals();
  restoreLayers(realLayers);
  forgetSkinLoads();
  root.removeAttribute('data-skin');
  root.removeAttribute('data-theme');
  localStorage.clear();
});

/** La próxima capa que se pida no carga, como sin conexión o con el archivo borrado por un despliegue nuevo. */
function failNextImport() {
  const saved = { ...skinLayers };
  for (const { id } of THEMES) {
    skinLayers[id] = () => {
      restoreLayers(saved);
      return Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
    };
  }
}

/** Una capa simulada que tarda en bajar: termina de cargar cuando la prueba llama la función que devuelve. */
function slowLayer(id: ThemeId): () => void {
  let loaded = () => {};
  skinLayers[id] = () => new Promise<void>((resolve) => (loaded = resolve));
  return () => loaded();
}

function breakLocalStorage() {
  const fail = () => {
    throw new DOMException('El almacenamiento está bloqueado', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail, clear: fail });
}

describe('applySkin', () => {
  it('cada tema que no es el de por defecto tiene su capa a demanda: applySkin la baja y pone data-skin', async () => {
    const others = THEMES.map((t) => t.id).filter((id) => id !== DEFAULT_SKIN);
    expect(others).toEqual(['holograma', 'mision', 'cristal']);
    for (const id of others) {
      expect(skinLayers[id], id).toBeTypeOf('function');
      await applySkin(DEFAULT_SKIN);
      await applySkin(id);
      expect(root.dataset.skin).toBe(id);
    }
  });

  it('una capa que se baja se pone recién cuando terminó de cargar', async () => {
    await applySkin(DEFAULT_SKIN);
    const finish = slowLayer('cristal');
    const applied = applySkin('cristal');
    await Promise.resolve();
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
    finish();
    await applied;
    expect(root.dataset.skin).toBe('cristal');
  });

  it('si la capa no carga, queda el tema por defecto y no lanza', async () => {
    failNextImport();
    await expect(applySkin('cristal')).resolves.toBe(DEFAULT_SKIN);
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });

  it('dice qué tema quedó puesto: el pedido si su capa bajó, el de por defecto si no', async () => {
    // La vitrina del perfil no puede mostrar como puesto un tema que no se ve.
    skinLayers.cristal = () => Promise.resolve();
    await expect(applySkin('cristal')).resolves.toBe('cristal');
    await expect(applySkin(DEFAULT_SKIN)).resolves.toBe(DEFAULT_SKIN);
    skinLayers.mision = () => Promise.reject(new Error('Unable to preload CSS'));
    await expect(applySkin('mision')).resolves.toBe(DEFAULT_SKIN);
  });

  it('una capa que no bajó no se da por puesta aunque se vuelva a pedir', async () => {
    // Como el cargador de Vite: si la hoja de una capa no baja, recuerda el pedido como terminado y la segunda vez
    // resuelve sin haber puesto nada. La app pide el tema dos veces al abrir (main.tsx y el estado del juego).
    let requests = 0;
    skinLayers.cristal = () => (++requests === 1 ? Promise.reject(new Error('Unable to preload CSS')) : Promise.resolve());
    await applySkin('cristal');
    await expect(applySkin('cristal')).resolves.toBe(DEFAULT_SKIN);
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });

  it('un tema sin capa se ve como el de por defecto', async () => {
    // Hoy los cuatro tienen capa: se simula uno sin ella (afterEach la repone).
    delete skinLayers.cristal;
    await applySkin('cristal');
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });

  it('index.html arranca con el tema por defecto: lo primero que se pinta, antes de la app, ya tiene sus colores', () => {
    const html = readFileSync(fileURLToPath(new NodeURL('../../index.html', import.meta.url)), 'utf8');
    expect(/<html[^>]*\sdata-skin="([^"]+)"/.exec(html)?.[1]).toBe(DEFAULT_SKIN);
  });

  it('gana el último tema pedido, aunque el anterior tarde más en cargar', async () => {
    const finish = slowLayer('cristal');
    const first = applySkin('cristal');
    await applySkin(DEFAULT_SKIN);
    finish();
    await first;
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });
});

describe('applySkinWithin: la capa del tema elegido, con un plazo', () => {
  it('si la capa llega antes del plazo, la espera y la pone', async () => {
    vi.useFakeTimers();
    const finish = slowLayer('cristal');
    const ready = applySkinWithin('cristal', 1500);
    await vi.advanceTimersByTimeAsync(500);
    finish();
    await ready;
    expect(root.dataset.skin).toBe('cristal');
  });

  it('si no llega a tiempo, termina con el tema por defecto y pone la capa cuando llega', async () => {
    vi.useFakeTimers();
    const finish = slowLayer('cristal');
    let done = false;
    const ready = applySkinWithin('cristal', 1500).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(1499);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await ready;
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
    finish();
    await vi.waitFor(() => expect(root.dataset.skin).toBe('cristal'));
  });

  it('si mientras tanto se pidió otro tema, la capa que llega tarde no lo pisa', async () => {
    vi.useFakeTimers();
    const finish = slowLayer('cristal');
    await Promise.all([applySkinWithin('cristal', 1500), vi.advanceTimersByTimeAsync(1500)]);
    await applySkin(DEFAULT_SKIN);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });
});

/** Arranca main.tsx con lo que haya en localStorage, sin dibujar la app: devuelve cuántas veces llamó a render. */
async function startMain(): Promise<{ renders: () => number; layers: typeof skinLayers }> {
  vi.resetModules();
  let renders = 0;
  vi.doMock('react-dom/client', () => ({ createRoot: () => ({ render: () => void renders++ }) }));
  document.body.innerHTML = '<div id="root"></div>';
  // El módulo de temas que va a usar main: el de después de resetModules, para poder simular su capa.
  const fresh = await import('./index');
  return { renders: () => renders, layers: fresh.skinLayers };
}

describe('main.tsx, antes del primer dibujo', () => {
  it('sin look guardado, la app arranca con Papel', async () => {
    const app = await startMain();
    await import('../main');
    await vi.waitFor(() => expect(app.renders()).toBe(1));
    expect(root.dataset.skin).toBe('papel');
  });

  it('no espera sin plazo a una capa: si no llega, dibuja con el tema por defecto', async () => {
    // Holograma, comprado y puesto: su capa se baja a demanda.
    const look = { theme: 'holograma', mascot: 'cursi', medal: null };
    const purchases = { holograma: { at: '2026-12-01T00:00:00.000Z', price: 150 } };
    localStorage.setItem('poliglota:progreso:v1', JSON.stringify({ version: 1, xp: 0, look, purchases }));
    vi.useFakeTimers();
    const app = await startMain();
    app.layers.holograma = () => new Promise(() => {});
    await import('../main');
    await vi.advanceTimersByTimeAsync(FIRST_PAINT_WAIT_MS - 1);
    expect(app.renders()).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(app.renders()).toBe(1);
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });
});

describe('los <select> y las letras que llegan tarde', () => {
  it('al terminar de bajar letras, cada <select> se vuelve a dibujar, con su letra y sin perder el foco', () => {
    // jsdom no tiene document.fonts: se simula con un EventTarget, que es lo que es.
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    document.body.innerHTML = '<select style="font-family: Mono"><option>Normal · 50 XP</option></select>';
    const select = document.querySelector('select')!;
    select.focus();
    const changes = new MutationObserver(() => {});
    changes.observe(select, { attributeFilter: ['style'], attributeOldValue: true });
    redrawSelectsOnFontLoad(document);
    fonts.dispatchEvent(new Event('loadingdone'));
    // Pasó un instante por otra letra (eso obliga a Chromium a volver a dibujarlo) y volvió a la suya.
    expect(changes.takeRecords().map((r) => r.oldValue)).toEqual(['font-family: Mono', 'font-family: serif;']);
    expect(select.style.fontFamily).toBe('Mono');
    expect(document.activeElement).toBe(select);
    delete (document as { fonts?: unknown }).fonts;
    document.body.innerHTML = '';
  });

  it('sin document.fonts no hace nada y no falla', () => {
    expect(() => redrawSelectsOnFontLoad(document)).not.toThrow();
  });
});

describe('el modo claro u oscuro', () => {
  it('el modo se guarda y, sin localStorage, es automático', () => {
    saveColorMode('dark');
    expect(loadColorMode()).toBe('dark');
    breakLocalStorage();
    expect(loadColorMode()).toBe('auto');
    expect(() => saveColorMode('light')).not.toThrow();
  });

  it('sin nada guardado, o con algo que no se entiende, es automático', () => {
    expect(loadColorMode()).toBe('auto');
    localStorage.setItem('poliglota:modo:v1', 'sepia');
    expect(loadColorMode()).toBe('auto');
  });

  it('claro y oscuro ponen data-theme; automático lo quita y deja que mande el sistema', () => {
    applyColorMode('light');
    expect(root.dataset.theme).toBe('light');
    applyColorMode('dark');
    expect(root.dataset.theme).toBe('dark');
    applyColorMode('auto');
    expect(root.hasAttribute('data-theme')).toBe(false);
  });

  it('en automático se respeta el data-theme que puso el visor de artefactos al abrir', async () => {
    vi.resetModules();
    root.setAttribute('data-theme', 'light');
    const fresh = await import('./index');
    fresh.applyColorMode('auto');
    expect(root.dataset.theme).toBe('light');
    fresh.applyColorMode('dark');
    expect(root.dataset.theme).toBe('dark');
    fresh.applyColorMode('auto');
    expect(root.dataset.theme).toBe('light');
  });
});

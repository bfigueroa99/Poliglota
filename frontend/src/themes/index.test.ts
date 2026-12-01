// @vitest-environment jsdom
// El tema (la capa de cada uno, en data-skin) y el modo claro u oscuro (data-theme, también lo pone el visor).

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEMES, type ThemeId } from '../core/cosmetics';
import { applyColorMode, applySkin, DEFAULT_SKIN, loadColorMode, saveColorMode, skinLayers } from './index';

const root = document.documentElement;
const realLayers = { ...skinLayers };

function restoreLayers(saved: typeof skinLayers) {
  for (const { id } of THEMES) delete skinLayers[id];
  Object.assign(skinLayers, saved);
}

afterEach(() => {
  vi.unstubAllGlobals();
  restoreLayers(realLayers);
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
  it('applySkin pone data-skin cuando la capa cargó', async () => {
    await applySkin('holograma');
    expect(root.dataset.skin).toBe('holograma');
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
    await expect(applySkin('cristal')).resolves.toBeUndefined();
    expect(root.dataset.skin).toBe(DEFAULT_SKIN);
  });

  it('un tema que todavía no tiene capa se ve como el de por defecto', async () => {
    const withoutLayer = THEMES.map((t) => t.id).filter((id) => id !== DEFAULT_SKIN && !(id in skinLayers));
    expect(withoutLayer.length).toBeGreaterThan(0);
    for (const id of withoutLayer) {
      root.removeAttribute('data-skin');
      await applySkin(id);
      expect(root.dataset.skin).toBe(DEFAULT_SKIN);
    }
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

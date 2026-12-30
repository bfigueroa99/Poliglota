// @vitest-environment jsdom
// El tema (uno solo, Atlas, en data-skin desde index.html) y el modo claro u oscuro (data-theme, también lo pone el
// visor).

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEMES, type ThemeId } from '../core/cosmetics';
import { applyReading } from '../ui/reading';
import { applyColorMode, applyDesign, DEFAULT_SKIN, loadColorMode, loadDesign, redrawSelectsOnFontLoad, saveColorMode, saveDesign, tabTitle, terminalPath } from './index';

const root = document.documentElement;

afterEach(() => {
  vi.doUnmock('react-dom/client');
  vi.unstubAllGlobals();
  root.removeAttribute('data-theme');
  root.removeAttribute('data-design');
  document.head.innerHTML = '';
  localStorage.clear();
});

function breakLocalStorage() {
  const fail = () => {
    throw new DOMException('El almacenamiento está bloqueado', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail, clear: fail });
}

describe('el tema', () => {
  it('es uno solo, Atlas', () => {
    expect(DEFAULT_SKIN).toBe('atlas');
    expect(THEMES.map((t) => t.id)).toEqual([DEFAULT_SKIN]);
  });

  it('index.html arranca con él: lo primero que se pinta, antes de la app, ya tiene sus colores', () => {
    const html = readFileSync(fileURLToPath(new NodeURL('../../index.html', import.meta.url)), 'utf8');
    expect(/<html[^>]*\sdata-skin="([^"]+)"/.exec(html)?.[1]).toBe(DEFAULT_SKIN);
  });
});

/** Arranca main.tsx con lo que haya en localStorage, sin dibujar la app: devuelve cuántas veces llamó a render. */
async function startMain(): Promise<() => number> {
  vi.resetModules();
  let renders = 0;
  vi.doMock('react-dom/client', () => ({ createRoot: () => ({ render: () => void renders++ }) }));
  document.body.innerHTML = '<div id="root"></div>';
  await import('../main');
  return () => renders;
}

describe('main.tsx, antes del primer dibujo', () => {
  it('dibuja la app de una vez: no espera ninguna capa', async () => {
    const renders = await startMain();
    expect(renders()).toBe(1);
  });

  it('con un tema de antes guardado (Holograma, comprado y puesto) dibuja igual, sin esperar su capa', async () => {
    const look = { theme: 'holograma' as unknown as ThemeId, mascot: 'peuco', medal: null };
    const purchases = { holograma: { at: '2026-12-01T00:00:00.000Z', price: 150 } };
    localStorage.setItem('poliglota:progreso:v1', JSON.stringify({ version: 1, xp: 0, look, purchases }));
    const renders = await startMain();
    expect(renders()).toBe(1);
  });

  it('pone el modo guardado antes de dibujar', async () => {
    localStorage.setItem('poliglota:modo:v1', 'dark');
    const renders = await startMain();
    expect(renders()).toBe(1);
    expect(root.dataset.theme).toBe('dark');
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

describe('el diseño «Terminal»', () => {
  it('se guarda en este navegador; sin nada guardado, o con algo que no se entiende, es el de siempre', () => {
    expect(loadDesign()).toBe('classic');
    saveDesign('terminal');
    expect(loadDesign()).toBe('terminal');
    localStorage.setItem('poliglota:diseno:v1', 'matrix');
    expect(loadDesign()).toBe('classic');
    breakLocalStorage();
    expect(loadDesign()).toBe('classic');
    expect(() => saveDesign('terminal')).not.toThrow();
  });

  it('main.tsx lo pone antes de dibujar', async () => {
    localStorage.setItem('poliglota:diseno:v1', 'terminal');
    await startMain();
    expect(root.dataset.design).toBe('terminal');
    expect(root.dataset.motion).toBe('reduce');
  });

  it('cambia el ícono y el color de la barra, y al volver los deja como estaban', () => {
    document.head.innerHTML = '<link rel="icon" href="peuco.svg"><meta name="theme-color" content="#f5f5fc">';
    const icon = document.querySelector('link')!;
    const color = document.querySelector('meta')!;
    applyDesign('terminal');
    applyDesign('terminal');
    expect(icon.getAttribute('href')).toMatch(/^data:image\/svg/);
    expect(color.content).toBe('#0c0c0c');
    applyDesign('classic');
    expect(icon.getAttribute('href')).toBe('peuco.svg');
    expect(color.content).toBe('#f5f5fc');
    expect(root.hasAttribute('data-design')).toBe(false);
  });

  it('no se anima aunque el ajuste pida movimiento; al volver, manda el ajuste', () => {
    applyReading({ size: 'normal', motion: 'full', at: '2026-12-30T00:00:00.000Z' });
    expect(root.dataset.motion).toBe('full');
    applyDesign('terminal');
    expect(root.dataset.motion).toBe('reduce');
    applyDesign('classic');
    expect(root.dataset.motion).toBe('full');
    applyReading(undefined);
  });

  it('la pestaña dice dónde se está sin nombrar la app', () => {
    expect(tabTitle('Inicio', 'terminal')).toBe('bash: ~');
    expect(tabTitle('Variables y tipos · Rust', 'terminal')).toBe('bash: ~/rust/variables-y-tipos');
    expect(terminalPath('Práctica · C++')).toBe('~/c++/practica');
    expect(tabTitle('Perfil', 'classic')).toBe('Perfil · Políglota');
  });
});

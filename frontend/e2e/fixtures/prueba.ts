// El `test` de las e2e: el de Playwright más una vigilancia que corre sola en cada prueba. Todo lo que la página dice
// mal (un error o un aviso en la consola, una excepción sin atrapar, una violación de la CSP, que Chrome anuncia en
// la consola) hace fallar la prueba al terminar, aunque lo que la prueba miraba haya salido bien. También fija lo que
// la página ve de WebGPU (`webgpu`), para que los puzzles con mundo den lo mismo en una máquina con GPU o sin ella.

import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { andarCamino } from '../paginas/App';

/** Lo que dice Playwright, no la app, cuando una prueba bloquea el service worker (`serviceWorkers: 'block'`). */
const WORKER_BLOQUEADO = /^consola \(warning\): Service Worker registration blocked by Playwright/;

export class Vigilancia {
  readonly problemas: string[] = [];
  private readonly permitidos: RegExp[];

  constructor(permitidos: RegExp[]) {
    this.permitidos = [WORKER_BLOQUEADO, ...permitidos];
  }

  /** Escucha un contexto (las pruebas que abren «otro dispositivo» con `browser.newContext()` lo suman aquí). */
  vigilar(contexto: BrowserContext): void {
    contexto.on('console', (msg) => {
      if (msg.type() !== 'error' && msg.type() !== 'warning') return;
      const { url } = msg.location();
      this.anotar(`consola (${msg.type()}): ${msg.text()}${url ? ` [${url}]` : ''}`);
    });
    contexto.on('weberror', (e) => this.anotar(`excepción sin atrapar: ${e.error().message}`));
  }

  /** Para la prueba que provoca un error a propósito: ese, y solo ese, no cuenta. */
  permitir(patron: RegExp): void {
    this.permitidos.push(patron);
  }

  private anotar(texto: string): void {
    if (!this.permitidos.some((p) => p.test(texto))) this.problemas.push(texto);
  }
}

/**
 * Lo que la página ve de WebGPU, fijo para que una e2e dé lo mismo en una máquina con GPU o sin ella. `sin-api`: el
 * navegador no la tiene (`navigator.gpu` no existe), y los puzzles con mundo muestran el tablero 2D sin preguntar.
 * `sin-adaptador`: la tiene, pero `requestAdapter()` contesta null, como Chrome sin GPU; cuenta las preguntas en
 * `window.__pedidosAdaptador`.
 */
export type WebGPU = 'sin-api' | 'sin-adaptador';

interface Opciones {
  /** Lo que la consola puede decir en ese proyecto sin que sea un error de la app (ver playwright.config.ts). */
  consolaEsperada: RegExp[];
  /** Por omisión, `sin-api`: así corren las e2e (el 3D se prueba en `vista3d.e2e.ts` y en las pruebas del motor). */
  webgpu: WebGPU;
  /** Parte con los niveles que abren los puzzles y los talleres ya pasados, si el navegador no tiene progreso. */
  caminoAndado: boolean;
}

/** Corre en la página antes que la app (`addInitScript`): no puede usar nada de este archivo. */
function fijarWebGPU(modo: WebGPU): void {
  if (modo === 'sin-api') {
    delete (Navigator.prototype as { gpu?: unknown }).gpu;
    return;
  }
  const w = window as Window & { __pedidosAdaptador?: number };
  w.__pedidosAdaptador = 0;
  const gpu = {
    requestAdapter: () => {
      w.__pedidosAdaptador = (w.__pedidosAdaptador ?? 0) + 1;
      return Promise.resolve(null);
    },
  };
  Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => gpu });
}

interface Fixtures {
  vigilancia: Vigilancia;
  /**
   * Abre la app en «otro dispositivo»: un contexto nuevo del navegador, sin cookies ni nada guardado, con las mismas
   * opciones del proyecto y también vigilado. Se cierra solo al terminar la prueba.
   */
  nuevoDispositivo: () => Promise<Page>;
}

export const test = base.extend<Opciones & Fixtures>({
  consolaEsperada: [[], { option: true }],
  webgpu: ['sin-api', { option: true }],
  caminoAndado: [false, { option: true }],
  vigilancia: [
    async ({ context, consolaEsperada, webgpu, caminoAndado }, use) => {
      await context.addInitScript(fijarWebGPU, webgpu);
      if (caminoAndado) await andarCamino(context);
      const vigilancia = new Vigilancia(consolaEsperada);
      vigilancia.vigilar(context);
      await use(vigilancia);
      expect(vigilancia.problemas, 'Errores de consola, excepciones o violaciones de la CSP').toEqual([]);
    },
    { auto: true },
  ],
  nuevoDispositivo: async ({ browser, baseURL, locale, timezoneId, viewport, serviceWorkers, vigilancia, webgpu }, use) => {
    const contextos: BrowserContext[] = [];
    await use(async () => {
      const contexto = await browser.newContext({ baseURL, locale, timezoneId, viewport, serviceWorkers });
      await contexto.addInitScript(fijarWebGPU, webgpu);
      vigilancia.vigilar(contexto);
      contextos.push(contexto);
      return contexto.newPage();
    });
    for (const contexto of contextos) await contexto.close();
  },
});

export { expect };
export type { Opciones as OpcionesE2E };

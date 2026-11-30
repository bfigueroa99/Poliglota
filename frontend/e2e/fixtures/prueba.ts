// El `test` de las e2e: el de Playwright más una vigilancia que corre sola en cada prueba. Todo lo que la página dice
// mal (un error o un aviso en la consola, una excepción sin atrapar, una violación de la CSP, que Chrome anuncia en
// la consola) hace fallar la prueba al terminar, aunque lo que la prueba miraba haya salido bien.

import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

export class Vigilancia {
  readonly problemas: string[] = [];
  private readonly permitidos: RegExp[];

  constructor(permitidos: RegExp[]) {
    this.permitidos = [...permitidos];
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

interface Opciones {
  /** Lo que la consola puede decir en ese proyecto sin que sea un error de la app (ver playwright.config.ts). */
  consolaEsperada: RegExp[];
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
  vigilancia: [
    async ({ context, consolaEsperada }, use) => {
      const vigilancia = new Vigilancia(consolaEsperada);
      vigilancia.vigilar(context);
      await use(vigilancia);
      expect(vigilancia.problemas, 'Errores de consola, excepciones o violaciones de la CSP').toEqual([]);
    },
    { auto: true },
  ],
  nuevoDispositivo: async ({ browser, baseURL, locale, timezoneId, viewport, vigilancia }, use) => {
    const contextos: BrowserContext[] = [];
    await use(async () => {
      const contexto = await browser.newContext({ baseURL, locale, timezoneId, viewport });
      vigilancia.vigilar(contexto);
      contextos.push(contexto);
      return contexto.newPage();
    });
    for (const contexto of contextos) await contexto.close();
  },
});

export { expect };
export type { Opciones as OpcionesE2E };

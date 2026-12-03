// La app entera: abrir una ruta, la barra de navegación y lo que quedó guardado en el navegador.

import type { Page } from '@playwright/test';
import type { Progress } from '../../src/core/game';

/** La clave del progreso en localStorage (src/core/storage.ts). */
export const CLAVE_PROGRESO = 'poliglota:progreso:v1';

export type Seccion = 'Práctica' | 'Puzzles' | 'Ranking' | 'Perfil';

export class App {
  constructor(readonly page: Page) {}

  /** Abre la app en una ruta del hash: `''`, `'#perfil'`, `'#pista-vim'`… */
  async abrir(ruta = ''): Promise<void> {
    await this.page.goto(`/${ruta}`);
  }

  get navegacion() {
    return this.page.getByRole('navigation', { name: 'Principal' });
  }

  get titulo() {
    return this.page.getByRole('heading', { level: 1 });
  }

  /** El saldo de monedas en la barra de arriba: un enlace que dice «N monedas» (a la vista, solo la cifra). */
  get monedas() {
    return this.page.getByRole('banner').getByRole('link', { name: /^\d+ monedas?$/ });
  }

  async ir(seccion: Seccion): Promise<void> {
    await this.navegacion.getByRole('link', { name: seccion, exact: true }).click();
  }

  /** El día de hoy en el navegador (`AAAA-MM-DD`, en su zona horaria, como `dayOf`): con él se eligen el reto y las misiones. */
  async hoy(): Promise<string> {
    return this.page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
  }

  /** El progreso que la app guardó en este navegador (o `null` si todavía no guardó nada). */
  async progreso(): Promise<Progress | null> {
    return this.page.evaluate((clave) => JSON.parse(localStorage.getItem(clave) ?? 'null'), CLAVE_PROGRESO);
  }
}

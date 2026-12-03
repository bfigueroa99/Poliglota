// El reto del día: qué trae hoy (armado con el mismo núcleo y las mismas semillas que la app), el resultado con cada
// parte y el texto para compartir.

import type { Page } from '@playwright/test';
import { dailyChallenge, dailyTrackIds, type DailyChallenge } from '../../src/core/daily';
import { emptyProgress } from '../../src/core/game';
import { ordenDePistas, pista } from '../fixtures/contenido';
import { App } from './App';

export class Reto {
  constructor(readonly page: Page) {}

  async abrir(): Promise<void> {
    await this.page.goto('/#reto');
  }

  /** El día de hoy en el navegador: el reto se elige con él. */
  async hoy(): Promise<string> {
    return new App(this.page).hoy();
  }

  /** El reto de hoy para alguien que todavía no jugó nada: sale del primer mundo de cada pista. */
  async deHoy(): Promise<{ dia: string; reto: DailyChallenge }> {
    const dia = await this.hoy();
    const ids = ordenDePistas();
    return { dia, reto: dailyChallenge(emptyProgress(), dia, ids, dailyTrackIds(dia, ids).map(pista)) };
  }

  get titulo() {
    return this.page.getByRole('heading', { level: 1, name: 'Reto del día terminado' });
  }

  /** Cada parte del resultado, en el orden en que se jugó. */
  get partes() {
    return this.page.getByRole('list', { name: 'Cómo te fue' }).getByRole('listitem');
  }

  get copiar() {
    return this.page.getByRole('button', { name: 'Copiar resultado' });
  }

  get copiado() {
    return this.page.getByRole('button', { name: 'Copiado' });
  }

  /** Lo que quedó en el portapapeles (la prueba tiene que dar permiso de leerlo). */
  async portapapeles(): Promise<string> {
    return this.page.evaluate(() => navigator.clipboard.readText());
  }
}

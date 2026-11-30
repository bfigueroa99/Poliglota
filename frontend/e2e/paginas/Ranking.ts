// El ranking: los dos períodos y la tabla, una fila por jugador (puesto, nombre, «tú» y XP).

import { expect, type Page } from '@playwright/test';

export type Periodo = 'Esta semana' | 'Total';

export class Ranking {
  constructor(readonly page: Page) {}

  async abrir(): Promise<void> {
    await this.page.goto('/#ranking');
  }

  async periodo(nombre: Periodo): Promise<void> {
    await this.page.getByRole('group', { name: 'Período' }).getByRole('button', { name: nombre }).click();
  }

  /**
   * Muestra ese período y espera a que la tabla tenga a esos usuarios. El servidor guarda cada lista hasta 30 s en
   * caché (`me` no): si alguien la pidió justo antes de que ellos ganaran XP, se recarga hasta que aparezcan.
   */
  async esperar(periodo: Periodo, ...usuarios: string[]): Promise<void> {
    await expect(async () => {
      await this.page.reload();
      await this.periodo(periodo);
      for (const u of usuarios) await expect(this.fila(u)).toBeVisible({ timeout: 2_000 });
    }).toPass({ intervals: [1_000, 2_000, 5_000], timeout: 45_000 });
  }

  get filas() {
    return this.page.getByRole('main').getByRole('listitem');
  }

  fila(usuario: string) {
    return this.filas.filter({ hasText: usuario });
  }

  /** El puesto en la tabla (desde 1) de cada usuario, en el orden en que se ven las filas. */
  async posiciones(...usuarios: string[]): Promise<number[]> {
    const textos = await this.filas.allTextContents();
    return usuarios.map((u) => textos.findIndex((t) => t.includes(u)) + 1);
  }
}

// El ranking: los dos períodos y la tabla, una fila por jugador (puesto, nombre, la medalla que destaca, «tú» y XP).
// Sin Django (el proyecto `estatico`), el servidor se puede simular en la página.

import { expect, type Page } from '@playwright/test';
import type { Leaderboard } from '../../src/api';

/**
 * El servidor, simulado en la página: `usuario` con la sesión iniciada, sin progreso guardado (la app sube el del
 * navegador), las pistas de la app y el ranking de cada período. La app pregunta por el servidor una sola vez, al abrir:
 * se pone antes de abrirla (o de recargar). Cualquier otro pedido a la API se corta, y la consola lo anota: la prueba
 * falla. Volver a ponerlo reemplaza el de antes.
 */
export async function simularServidor(page: Page, { usuario, ranking }: { usuario: string; ranking: Record<Leaderboard['period'], Leaderboard> }): Promise<void> {
  await page.unroute('**/api/**');
  await page.route('**/api/**', async (ruta) => {
    const pedido = ruta.request();
    const url = new URL(pedido.url());
    const json = (cuerpo: unknown) => ruta.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cuerpo) });
    switch (`${pedido.method()} ${url.pathname.replace(/^\/api\//, '')}${url.search}`) {
      case 'GET auth/me/':
        return json({ user: { username: usuario } });
      case 'GET csrf/':
        return ruta.fulfill({ status: 204 });
      case 'GET tracks/?summary=1':
        // Sin pistas, la app sigue con las que trae (las mismas semillas).
        return json({ tracks: [] });
      case 'GET progress/':
        return json({ progress: null, updated_at: null });
      case 'PUT progress/':
        return json({ progress: pedido.postDataJSON().progress, updated_at: new Date().toISOString() });
      case 'GET leaderboard/?period=week':
        return json(ranking.week);
      case 'GET leaderboard/?period=all':
        return json(ranking.all);
    }
    await ruta.abort();
  });
}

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

// El mapa de una pista: el camino de niveles con su estado (lo dice el nombre accesible de cada uno).

import type { Page } from '@playwright/test';
import { exacto } from './texto';

export type EstadoNivel = 'terminado' | 'siguiente' | 'abierto';

export class Mapa {
  constructor(readonly page: Page) {}

  async abrir(pistaId: string): Promise<void> {
    await this.page.goto(`/#pista-${pistaId}`);
  }

  /** El enlace a un nivel abierto, en un estado. Los bloqueados no son enlaces. */
  nivel(titulo: string, estado: EstadoNivel) {
    return this.page.getByRole('link', { name: new RegExp(`^${exacto(titulo)} \\(${estado}\\)`) });
  }
}

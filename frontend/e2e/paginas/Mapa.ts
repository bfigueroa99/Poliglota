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

  /** Las estrellas de un nivel en el mapa (al lado está el medidor de dominio, otra imagen). */
  estrellas(titulo: string, estado: EstadoNivel) {
    return this.nivel(titulo, estado).getByRole('img', { name: /de 3 estrellas$/ });
  }

  /** El medidor de dominio de un nivel: «Dominio: N de 3», las rondas que lleva. */
  dominio(titulo: string, estado: EstadoNivel) {
    return this.nivel(titulo, estado).getByRole('img', { name: /^Dominio: / });
  }

  /** La práctica de un mundo, al final de su camino: un enlace cuando está abierta (ya se jugó uno de sus niveles). */
  practica(mundo: string) {
    return this.page.getByRole('link', { name: new RegExp(`^Práctica de «${exacto(mundo)}» \\(abierta\\)`) });
  }
}

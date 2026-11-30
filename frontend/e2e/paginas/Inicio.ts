// El inicio: la bienvenida de la primera vez (elegir pista y meta) y las tarjetas de las pistas.

import type { Page } from '@playwright/test';
import { exacto } from './texto';

export class Inicio {
  constructor(readonly page: Page) {}

  async abrir(): Promise<void> {
    await this.page.goto('/');
  }

  get bienvenida() {
    return this.page.getByRole('region', { name: '¿Por dónde empiezas?' });
  }

  /** La tarjeta de una pista en la grilla del inicio (su nombre accesible empieza con el de la pista). */
  tarjeta(pista: string) {
    return this.page.getByRole('link', { name: new RegExp(`^${exacto(pista)}\\b`) });
  }

  /** La pista se elige en su tarjeta de la bienvenida: su nombre accesible empieza con el de la pista. */
  async elegirPista(pista: string): Promise<void> {
    await this.bienvenida.getByRole('button', { name: new RegExp(`^${exacto(pista)}\\b`) }).click();
  }

  async elegirMeta(meta: string): Promise<void> {
    await this.bienvenida.getByRole('group', { name: 'Meta diaria' }).getByRole('button', { name: meta }).click();
  }

  async empezarDesdeCero(): Promise<void> {
    await this.bienvenida.getByRole('button', { name: 'Empezar desde cero' }).click();
  }
}

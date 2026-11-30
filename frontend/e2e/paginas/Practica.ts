// La Práctica: sus pestañas, el editor Vim libre, la mecanografía libre y la zona de código.

import { expect, type Page } from '@playwright/test';

export type Pestana = 'Repaso' | 'Por pista' | 'Vim libre' | 'Mecanografía' | 'Código';

export class Practica {
  constructor(readonly page: Page) {}

  async abrir(pestana?: Pestana): Promise<void> {
    await this.page.goto('/#practica');
    await expect(this.page.getByRole('heading', { level: 1, name: 'Práctica' })).toBeVisible();
    if (pestana) await this.pestana(pestana);
  }

  async pestana(nombre: Pestana): Promise<void> {
    const tab = this.page.getByRole('tab', { name: nombre });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  // ── Vim libre ────────────────────────────────────────────────────────────

  get editorVim() {
    return this.page.getByRole('textbox', { name: 'Editor Vim de práctica libre' });
  }

  /** La descripción accesible del editor libre: la meta (si hay) y su texto, línea por línea. */
  async textoDelEditor(): Promise<string> {
    return this.editorVim.evaluate((el) => {
      const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/);
      return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    });
  }

  /** El modo que muestra la barra de estado del editor (NORMAL, INSERTAR, COMANDO…). */
  modoVim(modo: string) {
    return this.page.getByText(modo, { exact: true });
  }

  // ── Mecanografía ─────────────────────────────────────────────────────────

  async usarMiTexto(texto: string): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Tu texto para escribir' }).fill(texto);
    await this.page.getByRole('button', { name: 'Usar mi texto' }).click();
  }

  get cajaMecanografia() {
    return this.page.getByRole('textbox', { name: 'Escribe el texto' });
  }

  // ── Código ───────────────────────────────────────────────────────────────

  get codigo() {
    return this.page.getByRole('textbox', { name: 'JavaScript' });
  }

  get consola() {
    return this.page.getByRole('log');
  }

  /** Cada línea que imprimió el programa (sin el texto de ayuda de la consola vacía). */
  get lineasDeConsola() {
    return this.consola.locator('div');
  }

  get ejecutar() {
    return this.page.getByRole('button', { name: 'Ejecutar' });
  }

  get detener() {
    return this.page.getByRole('button', { name: 'Detener' });
  }

  /** Reemplaza el código de la zona de código por `fuente` y lo corre con el botón. */
  async correr(fuente: string): Promise<void> {
    await this.codigo.fill(fuente);
    await this.ejecutar.click();
  }
}

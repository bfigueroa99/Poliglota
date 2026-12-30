// El perfil: la tarjeta de la cuenta (crearla, entrar, salir y el estado de la sincronización), la XP total, la vitrina
// («Tu estilo»), el estante de medallas y el modo de «Ajustes».

import { expect, type Page } from '@playwright/test';

export class Perfil {
  constructor(readonly page: Page) {}

  async abrir(): Promise<void> {
    await this.page.goto('/#perfil');
  }

  /** La tarjeta «Cuenta». */
  get cuenta() {
    return this.page.locator('section').filter({ has: this.page.getByRole('heading', { level: 2, name: 'Cuenta' }) });
  }

  /** Con la sesión iniciada, la tarjeta nombra al usuario y ofrece cerrarla. */
  async esperarSesion(usuario: string): Promise<void> {
    await expect(this.cuenta.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
    await expect(this.cuenta).toContainText(usuario);
  }

  private async completar(usuario: string, clave: string): Promise<void> {
    // El formulario aparece cuando la app ya sabe que hay servidor.
    await this.page.getByLabel('Usuario').fill(usuario);
    await this.page.getByLabel('Contraseña').fill(clave);
  }

  async crearCuenta(usuario: string, clave: string): Promise<void> {
    await this.completar(usuario, clave);
    await this.page.getByRole('button', { name: 'Crear cuenta' }).click();
    await this.esperarSesion(usuario);
  }

  async entrar(usuario: string, clave: string): Promise<void> {
    await this.completar(usuario, clave);
    await this.page.getByRole('button', { name: 'Entrar' }).click();
    await this.esperarSesion(usuario);
  }

  async cerrarSesion(): Promise<void> {
    await this.page.getByRole('button', { name: 'Cerrar sesión' }).click();
  }

  /** Espera a que el progreso quede subido al servidor. */
  async esperarGuardado(): Promise<void> {
    await expect(this.cuenta).toContainText('guardado en el servidor');
  }

  /** La tarjeta de una mascota o de un accesorio en la vitrina: un botón con su nombre (aria-pressed el puesto). */
  tarjeta(nombre: string) {
    return this.page.getByRole('button', { name: nombre, exact: true });
  }

  /** La vitrina, «Tu estilo»: una región con su título. */
  get vitrina() {
    return this.page.getByRole('region', { name: 'Tu estilo' });
  }

  /** El estante de medallas: una por pista. */
  get estante() {
    return this.page.getByRole('list', { name: 'Medallas por pista' });
  }

  /** El diseño, clásico o «Terminal», en «Ajustes». */
  get diseno() {
    return this.page.getByRole('combobox', { name: 'Diseño' });
  }

  /** El modo claro u oscuro, en «Ajustes». */
  get modo() {
    return this.page.getByRole('combobox', { name: 'Modo' });
  }

  /** La XP total, de «Rango N · X XP en total». */
  async xpTotal(): Promise<number> {
    const texto = await this.page.getByText(/\d+ XP en total/).textContent();
    return Number(/(\d+) XP en total/.exec(texto ?? '')?.[1]);
  }
}

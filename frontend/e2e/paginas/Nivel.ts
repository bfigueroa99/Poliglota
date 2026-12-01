// El reproductor de un nivel: la lección, cada tipo de ejercicio respondido como lo haría un jugador (clics, teclas
// de verdad en el editor Vim y en la mecanografía) y la pantalla de resultado.

import { expect, type Page } from '@playwright/test';
import type { Exercise, Level } from '../../src/core/types';
import { lineName } from '../../src/exercises/lineName';
import { trozoDeConsigna } from '../fixtures/contenido';
import { teclear } from './teclado';
import { visible } from './texto';

export class Nivel {
  constructor(readonly page: Page) {}

  // ── Lección ──────────────────────────────────────────────────────────────

  async empezar(titulo: string): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await this.page.getByRole('button', { name: 'Empezar' }).click();
  }

  // ── Ejercicios ───────────────────────────────────────────────────────────

  /** La consigna del ejercicio en pantalla (el único encabezado de nivel 2 mientras se juega). */
  get consigna() {
    return this.page.getByRole('main').getByRole('heading', { level: 2 });
  }

  get continuar() {
    return this.page.getByRole('button', { name: 'Continuar' });
  }

  get editorVim() {
    return this.page.getByRole('textbox', { name: /^Editor Vim/ });
  }

  get cajaMecanografia() {
    return this.page.getByRole('textbox', { name: 'Escribe el texto' });
  }

  async comprobar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Comprobar' }).click();
  }

  /**
   * Responde el ejercicio que está en pantalla, que tiene que ser `ej`. Con `bien: false` elige una respuesta
   * equivocada (no vale para Vim ni mecanografía, que no se pueden fallar: se resuelven o no). Deja a la vista
   * la corrección, con su botón para seguir.
   */
  async responder(ej: Exercise, bien = true): Promise<void> {
    await expect(this.consigna).toContainText(trozoDeConsigna(ej));
    switch (ej.kind) {
      case 'choice':
      case 'trap': {
        // La trampa se responde como una pregunta de opciones: lo elegido va en el hueco del código.
        const i = bien ? ej.answer : (ej.answer + 1) % ej.options.length;
        await this.page.getByRole('main').getByRole('group').getByRole('button', { name: visible(ej.options[i]), exact: true }).click();
        await this.comprobar();
        break;
      }
      case 'input': {
        const caja = this.page.getByRole('textbox', { name: 'Tu respuesta' });
        await caja.fill(bien ? ej.answers[0] : 'no es la respuesta');
        await caja.press('Enter');
        break;
      }
      case 'order': {
        for (const linea of bien ? ej.lines : [...ej.lines].reverse()) await this.ubicarLinea(linea);
        await this.comprobar();
        break;
      }
      case 'bug': {
        const n = (bien ? ej.answer : (ej.answer + 1) % ej.code.length) + 1;
        // El nombre de cada línea empieza con «Línea N» (texto para lectores de pantalla) y sigue con el código.
        await this.page.getByRole('main').getByRole('group').getByRole('button', { name: new RegExp(`^Línea ${n}(?!\\d)`) }).click();
        await this.comprobar();
        break;
      }
      case 'vim': {
        if (!bien) throw new Error('Un reto de Vim no se responde mal: se resuelve o no');
        await expect(this.editorVim).toBeFocused();
        await teclear(this.page, ej.solution);
        break;
      }
      case 'typing': {
        if (!bien) throw new Error('La mecanografía no se responde mal: una tecla equivocada solo cuenta como error');
        await expect(this.cajaMecanografia).toBeFocused();
        // A un ritmo de persona rápida: la app no mide las PPM de lo que dura menos de un segundo (las deja en 0).
        await this.page.keyboard.type(ej.text, { delay: Math.ceil(1500 / ej.text.length) });
        break;
      }
    }
    await expect(this.continuar).toBeVisible();
  }

  /**
   * Toca una línea de un ejercicio de ordenar, por su nombre accesible. Dos líneas pueden verse iguales salvo por la
   * sangría (`}` y `    }`): el nombre la dice con palabras («} (con 4 espacios de sangría)»), así que cada una se
   * encuentra sola, como la encuentra un lector de pantalla.
   */
  private async ubicarLinea(linea: string): Promise<void> {
    await this.page.getByRole('group', { name: 'Líneas por ubicar' }).getByRole('button', { name: lineName(linea), exact: true }).click();
  }

  /**
   * Juega el nivel entero: responde cada ejercicio y sigue. Los de `errores` (índices en el nivel) se responden
   * mal la primera vez; como en la app, vuelven al final de la cola y se responden bien después.
   */
  async jugar(nivel: Level, { errores = [] }: { errores?: number[] } = {}): Promise<void> {
    const cola = nivel.exercises.map((_, i) => i);
    const fallados = new Set<number>();
    while (cola.length > 0) {
      const i = cola.shift()!;
      const mal = errores.includes(i) && !fallados.has(i);
      await this.responder(nivel.exercises[i], !mal);
      if (mal) {
        fallados.add(i);
        cola.push(i);
      }
      await this.continuar.click();
    }
  }

  // ── Resultado ────────────────────────────────────────────────────────────

  get estrellas() {
    return this.page.getByRole('main').getByRole('img', { name: /de 3 estrellas$/ });
  }

  /** La XP que dio la partida, del «+N XP» del resultado. */
  async xpGanada(): Promise<number> {
    const texto = await this.page.getByText(/^\s*\+\d+ XP\s*$/).textContent();
    return Number(/\+(\d+)/.exec(texto ?? '')?.[1]);
  }
}

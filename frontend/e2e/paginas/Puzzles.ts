// La sección Puzzles: el índice (un apartado por tipo, con su recomendado) y la pantalla de un puzzle, con el aviso
// de resuelto. Cada tipo se resuelve como lo haría alguien con el teclado, con la solución de sus propios datos.

import { expect, type Page } from '@playwright/test';
import type { Dfa } from '../../src/puzzles/automatas/dfa';
import { PARTS, type Circuit } from '../../src/puzzles/compuertas/circuit';
import { sourceText } from '../../src/test/compuertas';
import type { LaberintoDef } from '../../src/puzzles/laberinto/logic';
import { boxName, type MaquetarDef } from '../../src/puzzles/maquetar/puzzles';
import type { RegexPuzzle } from '../../src/puzzles/regex/logic';
import { POLICY_NAMES, type Policy } from '../../src/puzzles/planificador/model';
import type { PlanificadorDef } from '../../src/puzzles/planificador/puzzles';
import { editableFields } from '../../src/puzzles/subredes/net';
import type { SubredesDef } from '../../src/puzzles/subredes/puzzles';
import type { GhostPuzzle } from '../../src/puzzles/fantasma/puzzles';
import type { TuberiasPuzzle } from '../../src/puzzles/tuberias/model';
import { teclear } from './teclado';

export class Puzzles {
  constructor(readonly page: Page) {}

  async abrir(): Promise<void> {
    await this.page.goto('/#puzzles');
    await expect(this.page.getByRole('heading', { level: 1, name: 'Puzzles' })).toBeVisible();
  }

  /** El apartado de un tipo en el índice («Laberinto Vim», «Crucigrama de regex»…). */
  seccion(tipo: string) {
    return this.page.getByRole('region', { name: tipo });
  }

  /** Del índice al recomendado de un tipo: el siguiente sin resolver. */
  async jugarRecomendado(tipo: string, titulo: string): Promise<void> {
    await this.seccion(tipo).getByRole('link', { name: `Recomendado: ${titulo}` }).click();
    await expect(this.page.getByRole('heading', { level: 1, name: tipo })).toBeVisible();
    await expect(this.page.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
  }

  /** El aviso que aparece debajo del puzzle al resolverlo. */
  get aviso() {
    return this.page.getByRole('region', { name: /^(¡Puzzle resuelto!|¡Mejoraste tus estrellas!|Resuelto otra vez)$/ });
  }

  /** La XP que dio, del «+N XP» del aviso. */
  async xpGanada(): Promise<number> {
    const texto = await this.aviso.getByText(/^\s*\+\d+ XP\s*$/).textContent();
    return Number(/\+(\d+)/.exec(texto ?? '')?.[1]);
  }

  async volver(): Promise<void> {
    await this.aviso.getByRole('link', { name: 'Volver a Puzzles' }).click();
    await expect(this.page.getByRole('heading', { level: 1, name: 'Puzzles' })).toBeVisible();
  }

  // ── Cada tipo, con el teclado ──────────────────────────────────────────────

  /** El laberinto: el editor tiene el foco al entrar; se teclea la solución. */
  async laberinto(p: LaberintoDef): Promise<void> {
    await expect(this.page.getByRole('textbox', { name: /^Laberinto Vim/ })).toBeFocused();
    await teclear(this.page, p.solution);
  }

  /** El crucigrama: desde la primera casilla, cada letra pasa a la siguiente. */
  async crucigrama(p: RegexPuzzle): Promise<void> {
    const primera = this.page.getByRole('textbox', { name: 'Fila 1, columna 1' });
    await primera.focus();
    await this.page.keyboard.type(p.solution.join(''));
  }

  /**
   * Las tuberías: cada comando de la solución con «Agregar» y Enter, y el patrón de grep con la barra espaciadora.
   * Solo sabe de comandos sin opciones o de grep con su patrón (lo que pide el primer puzzle).
   */
  async tuberia(p: TuberiasPuzzle): Promise<void> {
    for (const [i, cmd] of p.solution.entries()) {
      const agregar = this.page.getByRole('button', { name: `Agregar ${cmd.name}` });
      await agregar.focus();
      await this.page.keyboard.press('Enter');
      if (cmd.name === 'grep') {
        if (cmd.v || cmd.i || cmd.c || cmd.E) throw new Error('La prueba no sabe marcar banderas de grep');
        const opciones = this.page.getByRole('group', { name: `Opciones de grep (paso ${i + 1})` });
        await opciones.getByRole('radio', { name: cmd.pattern, exact: true }).focus();
        await this.page.keyboard.press('Space');
      } else if (Object.keys(cmd).length > 1) {
        throw new Error(`La prueba no sabe elegir las opciones de ${cmd.name}`);
      }
    }
  }

  /**
   * El Invernadero: el programa en el editor (pegado de una vez, como se pega código), la reproducción al instante y
   * Ejecutar. El programa corre en el worker de verdad.
   */
  async invernadero(p: { solution: string }, lenguaje = 'JavaScript', codigo = p.solution): Promise<void> {
    if (lenguaje !== 'JavaScript') await this.page.getByRole('radio', { name: lenguaje }).check();
    const editor = this.page.getByRole('textbox', { name: `Tu programa · ${lenguaje}` });
    await editor.fill(codigo);
    await this.page.getByRole('combobox', { name: 'Velocidad' }).selectOption({ label: 'Al instante' });
    await editor.focus();
    await this.page.keyboard.press('Control+Enter');
  }

  /** La Fábrica: el programa que la arma, igual que el del Invernadero; la fábrica corre al instante. */
  async fabrica(p: { solution: string }, lenguaje = 'JavaScript', codigo = p.solution): Promise<void> {
    await this.invernadero(p, lenguaje, codigo);
  }

  /**
   * El Banco de pruebas: la solución en el editor (pegada de una vez) y «Enviar». Las pruebas corren en el worker de
   * verdad; la prueba grande, aparte y con su tope.
   */
  async banco(codigo: string, lenguaje = 'JavaScript'): Promise<void> {
    if (lenguaje !== 'JavaScript') await this.page.getByRole('radio', { name: lenguaje }).check();
    await this.page.getByRole('textbox', { name: `Tu solución · ${lenguaje}` }).fill(codigo);
    await this.page.getByRole('button', { name: 'Enviar' }).click();
  }

  /** Las Ramas de Git: los comandos, uno por uno. */
  async ramas(comandos: readonly string[]): Promise<void> {
    const campo = this.page.getByRole('textbox', { name: 'Tu comando' });
    for (const c of comandos) {
      await campo.fill(c);
      await campo.press('Enter');
    }
  }

  /** Permisos: los comandos, uno por uno, en una terminal como la de las Ramas. */
  async permisos(comandos: readonly string[]): Promise<void> {
    await this.ramas(comandos);
  }

  /** Selectores: el selector tecleado en su campo y, con Enter, «Probar». */
  async selector(texto: string): Promise<void> {
    const campo = this.page.getByRole('textbox', { name: 'Tu selector' });
    await campo.focus();
    await this.page.keyboard.type(texto);
    await expect(campo).toHaveValue(texto);
    await this.page.keyboard.press('Enter');
  }

  /**
   * Subredes: cada campo de la configuración con el teclado, de arriba abajo con Tab (como lo llenaría alguien), y
   * «Probar» con Enter en el último.
   */
  async subredes(p: SubredesDef, valores: Readonly<Record<string, string>>): Promise<void> {
    const campos = editableFields(p);
    await this.page.getByRole('textbox', { name: campos[0].label }).focus();
    for (const [k, f] of campos.entries()) {
      const campo = this.page.getByRole('textbox', { name: f.label });
      await expect(campo).toBeFocused();
      await this.page.keyboard.press('ControlOrMeta+a');
      await this.page.keyboard.type(valores[f.key] ?? '');
      await expect(campo).toHaveValue(valores[f.key] ?? '');
      if (k < campos.length - 1) await this.page.keyboard.press('Tab');
    }
    await this.page.keyboard.press('Enter');
  }

  /**
   * Planificador: con el teclado. Un plan se escribe en cada núcleo, con Tab de uno a otro; una política se elige con
   * las flechas desde la primera del grupo, y Tab lleva al quantum. «Probar» con Enter en el último campo.
   */
  async planificador(p: PlanificadorDef, valores: Readonly<Record<string, string>>): Promise<void> {
    if (p.mode === 'policy') {
      const radios = this.page.getByRole('radio');
      const nombres = await radios.evaluateAll((rs) => rs.map((r) => (r as HTMLInputElement).value));
      const destino = nombres.indexOf(valores.policy);
      // Desde la marcada, o desde la primera si no hay ninguna.
      const marcada = await radios.evaluateAll((rs) => rs.findIndex((r) => (r as HTMLInputElement).checked));
      const desde = marcada < 0 ? 0 : marcada;
      await radios.nth(desde).focus();
      if (marcada < 0) await this.page.keyboard.press('Space');
      for (let k = desde; k < destino; k++) await this.page.keyboard.press('ArrowDown');
      for (let k = desde; k > destino; k--) await this.page.keyboard.press('ArrowUp');
      await expect(this.page.getByRole('radio', { name: new RegExp(`^${POLICY_NAMES[valores.policy as Policy]} ·`) })).toBeChecked();
      await this.page.keyboard.press('Tab');
      const q = this.page.getByRole('textbox', { name: 'Quantum (solo round robin)' });
      await expect(q).toBeFocused();
      await this.page.keyboard.press('ControlOrMeta+a');
      await this.page.keyboard.type(valores.quantum ?? '');
      await this.page.keyboard.press('Enter');
      return;
    }
    const nombres = p.cores === 1 ? ['El orden en la CPU'] : ['El orden en el núcleo 1', 'El orden en el núcleo 2'];
    await this.page.getByRole('textbox', { name: nombres[0] }).focus();
    for (const [k, nombre] of nombres.entries()) {
      const campo = this.page.getByRole('textbox', { name: nombre });
      await expect(campo).toBeFocused();
      await this.page.keyboard.press('ControlOrMeta+a');
      await this.page.keyboard.type(valores[`core${k + 1}`] ?? '');
      await expect(campo).toHaveValue(valores[`core${k + 1}`] ?? '');
      if (k < nombres.length - 1) await this.page.keyboard.press('Tab');
    }
    await this.page.keyboard.press('Enter');
  }

  /**
   * Registros: el programa escrito en el editor con el teclado (Enter entre líneas), y Tab hasta «Enviar», que va
   * después de «Probar» y «Un paso».
   */
  async registros(source: string): Promise<void> {
    const editor = this.page.getByRole('textbox', { name: 'Programa en ensamblador' });
    await editor.focus();
    await this.page.keyboard.press('ControlOrMeta+a');
    await this.page.keyboard.press('Delete');
    await this.page.keyboard.type(source);
    await expect(editor).toHaveValue(source);
    for (const name of ['Probar', 'Un paso', 'Enviar']) {
      await this.page.keyboard.press('Tab');
      await expect(this.page.getByRole('button', { name })).toBeFocused();
    }
    await this.page.keyboard.press('Enter');
  }

  /** Una Transmisión: las respuestas de cada parte escritas a mano, como las traería alguien de su computador. */
  async transmision(respuestas: readonly string[]): Promise<void> {
    for (const [i, r] of respuestas.entries()) {
      const campo = this.page.getByRole('textbox', { name: `Respuesta de la parte ${i + 1}` });
      await campo.fill(r);
      await campo.press('Enter');
    }
  }

  /** Un caso del Misterio SQL: la consulta que lo resuelve, su fila a la vista y la acusación. */
  async misterio(caso: { solution: string; answer: string }): Promise<void> {
    // Se espera el resultado de esta consulta, no el de una anterior que siga a la vista: por el contador.
    const contador = this.page.getByText(/^Ctrl\+Enter también la corre\./);
    const antes = Number(/Llevas (\d+)/.exec((await contador.textContent()) ?? '')?.[1] ?? 0);
    await this.page.getByRole('textbox', { name: 'Tu consulta (SQL)' }).fill(caso.solution);
    await this.page.getByRole('button', { name: 'Ejecutar' }).click();
    // SQLite se carga la primera vez (unos 700 kB del mismo servidor).
    await expect(contador).toContainText(`Llevas ${antes + 1} consulta`, { timeout: 15_000 });
    await expect(this.page.getByRole('cell', { name: caso.answer, exact: true }).first()).toBeVisible();
    const campo = this.page.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' });
    await campo.fill(caso.answer);
    await campo.press('Enter');
  }

  /**
   * Autómatas, solo con el teclado de verdad: Enter en «Agregar un estado», y desde el radio del inicial, Tab por cada
   * tarjeta (el radio de las demás no es parada: es un solo grupo), Space en las que aceptan y flecha abajo en cada lista
   * hasta su destino. Al final, Enter en «Enviar». Las referencias empiezan todas en q0.
   */
  async automata(dfa: Dfa): Promise<void> {
    expect(dfa.start, 'el recorrido con Tab parte del inicial q0').toBe(0);
    const teclado = this.page.keyboard;
    await this.page.getByRole('button', { name: 'Agregar un estado' }).focus();
    for (let s = 1; s < dfa.accepting.length; s++) await teclado.press('Enter');
    await this.page.getByRole('radio', { name: 'q0 es el inicial' }).focus();
    for (let s = 0; s < dfa.accepting.length; s++) {
      await teclado.press('Tab');
      await expect(this.page.getByRole('checkbox', { name: `q${s} acepta` })).toBeFocused();
      if (dfa.accepting[s]) await teclado.press('Space');
      for (const [i, c] of dfa.alphabet.entries()) {
        await teclado.press('Tab');
        const lista = this.page.getByRole('combobox', { name: `Desde q${s} con ${c}` });
        await expect(lista).toBeFocused();
        const t = dfa.delta[s][i];
        // La primera opción es «— rechaza»; después, q0, q1…
        for (let k = 0; k < (t === null ? 0 : t + 1); k++) await teclado.press('ArrowDown');
        await expect(lista.locator('option:checked')).toHaveText(t === null ? '— rechaza' : `q${t}`);
      }
    }
    await this.page.getByRole('button', { name: 'Enviar' }).focus();
    await teclado.press('Enter');
  }

  /**
   * Compuertas, con el teclado de verdad: en cada lista, flechas hasta la opción (se cuenta desde la elegida) y, para
   * cada pieza, Tab hasta «Agregar» y Enter. Al final, Enter en «Probar». Las piezas se agregan en el orden de sus ids.
   */
  async circuito(puzzle: { inputs: readonly string[]; outputs: readonly string[] }, circuit: Circuit): Promise<void> {
    const teclado = this.page.keyboard;
    const elegir = async (nombre: string, texto: string) => {
      const lista = this.page.getByRole('combobox', { name: nombre, exact: true });
      await lista.focus();
      const opciones = await lista.locator('option').allTextContents();
      const destino = opciones.indexOf(texto);
      expect(destino, `${nombre}: «${texto}» en ${opciones.join(' | ')}`).toBeGreaterThanOrEqual(0);
      const actual = await lista.evaluate((el) => (el as HTMLSelectElement).selectedIndex);
      for (let k = actual; k < destino; k++) await teclado.press('ArrowDown');
      for (let k = actual; k > destino; k--) await teclado.press('ArrowUp');
      await expect(lista.locator('option:checked')).toHaveText(texto);
    };
    const gates = [...circuit.gates].sort((a, b) => a.id - b.id);
    for (const g of gates) {
      await elegir('Pieza', PARTS[g.part].name);
      await teclado.press('Tab');
      await expect(this.page.getByRole('button', { name: 'Agregar', exact: true })).toBeFocused();
      await teclado.press('Enter');
      await expect(this.page.getByRole('group', { name: `P${g.id} · ${PARTS[g.part].name}` })).toBeVisible();
    }
    for (const g of gates) {
      for (const [k, entrada] of PARTS[g.part].inputs.entries()) await elegir(`P${g.id}, entrada ${entrada}`, sourceText(circuit, puzzle.inputs, g.inputs[k]));
    }
    for (const [k, salida] of puzzle.outputs.entries()) await elegir(`${salida} sale de`, sourceText(circuit, puzzle.inputs, circuit.outputs[k]));
    await this.page.getByRole('button', { name: 'Probar' }).focus();
    await teclado.press('Enter');
  }

  /**
   * Maquetar, con el teclado de verdad: Tab hasta la caja de texto de la bodega (o de cada caja) y cada letra tecleada
   * (un salto de línea es Enter), y al final, Enter en «Probar».
   */
  async maquetar(solucion: MaquetarDef['solution']): Promise<void> {
    const escribir = async (nombre: string, texto: string) => {
      if (!texto) return;
      const caja = this.page.getByRole('textbox', { name: nombre, exact: true });
      await caja.focus();
      await this.page.keyboard.type(texto);
      await expect(caja).toHaveValue(texto);
    };
    await escribir('Declaraciones de .bodega', solucion.bodega);
    for (const [k, texto] of (solucion.cajas ?? []).entries()) await escribir(`Declaraciones de .${boxName(k).toLowerCase()}, la caja ${boxName(k)}`, texto);
    // Desde la última caja de texto, la que sigue es «Probar».
    await this.page.locator('.mq-css').getByRole('textbox').last().focus();
    await this.page.keyboard.press('Tab');
    await expect(this.page.getByRole('button', { name: 'Probar' })).toBeFocused();
    await this.page.keyboard.press('Enter');
  }

  /** La entrada de este dispositivo en una Transmisión, como se ve desplegada. */
  async entrada(): Promise<string> {
    const panel = this.page.getByRole('region', { name: 'Tu entrada' });
    await panel.getByText(/^Ver (la entrada|las \d+ líneas)$/).click();
    return (await panel.getByLabel('Tu entrada completa').textContent()) ?? '';
  }

  /** El fantasma: el texto entero, a un ritmo rápido de persona (le gana al rival de la primera vez). */
  async carrera(p: GhostPuzzle): Promise<void> {
    await expect(this.page.getByRole('textbox', { name: 'Escribe el texto' })).toBeFocused();
    await this.page.keyboard.type(p.text, { delay: 25 });
  }
}

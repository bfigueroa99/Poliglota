// Los puzzles de Tuberías: cada uno se resuelve con su solución, su objetivo es lo que da GNU, el par es de verdad
// lo mínimo con su caja de herramientas, y las reglas (estrellas, comparación) dicen lo que prometen.

import { describe, expect, it } from 'vitest';
import { parseBlocks } from '../../ui/Markdown';
import gnu from './gnu.json';
import { tuberias } from './index';
import type { Command, TuberiasPuzzle } from './model';
import { PUZZLES } from './puzzles';
import { compareOutput, rate, starsFor } from './rules';
import { commandShell, pipelineShell, runCommand, runPipeline } from './sim';
import { allCommands, defaultCommand } from './tools';

const ASCII = /^[\x20-\x7e\n\t]*$/;

/**
 * La tubería más corta que llega al objetivo con las herramientas del puzzle, buscando en anchura hasta `maxDepth`
 * comandos. Dos tuberías que dejan el mismo texto siguen igual de ahí en adelante: se explora cada texto una vez.
 */
function shortest(p: TuberiasPuzzle, maxDepth: number): Command[] | null {
  const configs = p.tools.flatMap(allCommands);
  const seen = new Set([p.file.content]);
  let frontier = new Map<string, Command[]>([[p.file.content, []]]);
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = new Map<string, Command[]>();
    for (const [text, path] of frontier) {
      for (const cmd of configs) {
        const out = runCommand(cmd, text);
        if (out === p.target) return [...path, cmd];
        if (seen.has(out)) continue;
        seen.add(out);
        next.set(out, [...path, cmd]);
      }
    }
    frontier = next;
  }
  return null;
}

describe('el tipo Tuberías', () => {
  it('cumple el contrato: id, nombre, cómo se juega y sus puzzles', () => {
    expect(tuberias.id).toBe('tuberias');
    expect(tuberias.name).toBe('Tuberías de Bash');
    expect(tuberias.puzzles).toBe(PUZZLES);
    expect(parseBlocks(tuberias.howTo).length).toBeGreaterThan(2);
  });

  it('tiene 11 puzzles: 4 fáciles, 4 medios y 3 difíciles, en orden de dificultad', () => {
    expect(PUZZLES.map((p) => p.difficulty)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
  });

  it('los ids son únicos y en kebab-case', () => {
    const ids = PUZZLES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('gnu.json tiene la solución de cada puzzle tal como se escribe hoy', () => {
    expect(gnu.puzzles.map((p) => p.id)).toEqual(PUZZLES.map((p) => p.id));
    for (const p of PUZZLES) {
      expect(gnu.puzzles.find((g) => g.id === p.id)!.shell).toBe(pipelineShell(p.file.name, p.solution));
    }
  });
});

describe.each(PUZZLES.map((p) => [p.id, p] as const))('el puzzle %s', (_id, p) => {
  it('tiene una historia de una línea, un archivo ASCII que termina en salto y un objetivo ASCII', () => {
    expect(p.story).not.toMatch(/\n/);
    expect(p.story.length).toBeGreaterThan(20);
    expect(p.file.content).toMatch(ASCII);
    expect(p.file.content.endsWith('\n')).toBe(true);
    expect(p.target).toMatch(ASCII);
    expect(p.target).not.toBe('');
  });

  it('el objetivo es lo que da GNU con la solución', () => {
    expect(p.target).toBe(gnu.puzzles.find((g) => g.id === p.id)!.output);
  });

  it('su solución da exactamente la salida objetivo en el simulador', () => {
    expect(runPipeline(p.file.content, p.solution).at(-1)).toBe(p.target);
  });

  it('el par es el largo de la solución, y la solución se puede armar con su caja de herramientas', () => {
    expect(p.solution).toHaveLength(p.par);
    const buildable = new Set(p.tools.flatMap(allCommands).map(commandShell));
    for (const cmd of p.solution) expect(buildable, commandShell(cmd)).toContain(commandShell(cmd));
  });

  it('cada herramienta aparece una vez y todas sus formas corren sin error', () => {
    const names = p.tools.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of p.tools) {
      expect(allCommands(tool)).toContainEqual(defaultCommand(tool));
      for (const cmd of allCommands(tool)) expect(() => runCommand(cmd, p.file.content), commandShell(cmd)).not.toThrow();
    }
  });

  it('ninguna tubería más corta que el par llega al objetivo', () => {
    expect(shortest(p, p.par - 1)).toBeNull();
  });

  it('el archivo solo no es la respuesta', () => {
    expect(compareOutput(p.file.content, p.target).match).toBe(false);
  });
});

describe('las estrellas', () => {
  it('tres en el par o bajo él, dos con uno o dos de más, una con más', () => {
    expect([1, 2, 3, 4, 5, 6].map((used) => starsFor(used, 3))).toEqual([3, 3, 3, 2, 2, 1]);
  });

  it('el detalle dice cuántos comandos y el par', () => {
    expect(rate(2, 2)).toEqual({ stars: 3, detail: 'En el par: 2 comandos' });
    expect(rate(1, 2)).toEqual({ stars: 3, detail: '¡Bajo par! 1 comando (par 2)' });
    expect(rate(4, 2)).toEqual({ stars: 2, detail: '4 comandos (par 2)' });
    expect(rate(6, 2)).toEqual({ stars: 1, detail: '6 comandos (par 2)' });
  });
});

describe('la comparación con el objetivo', () => {
  const target = 'a\nb\nc\n';
  it.each([
    ['a\nb\nc\n', '¡La salida calza!'],
    ['', 'La salida está vacía; el objetivo tiene 3 líneas.'],
    ['a\nb\n', 'Le falta 1 línea; las 2 que tiene calzan.'],
    ['x\n', 'Le faltan 2 líneas; la primera distinta es la línea 1.'],
    ['a\n', 'Le faltan 2 líneas; la que tiene calza.'],
    ['a\nb\nc\nd\ne\n', 'Le sobran 2 líneas; las 3 primeras calzan.'],
    ['a\nx\nc\nd\n', 'Le sobra 1 línea; la primera distinta es la línea 2.'],
    ['c\nb\na\n', 'Tiene las mismas líneas que el objetivo, pero en otro orden.'],
    ['a\nb\nx\n', 'Tiene 3 líneas, como el objetivo, pero no calza la 3.'],
    ['a\ny\nx\n', 'Tiene 3 líneas, como el objetivo, pero no calzan 2; la primera distinta es la línea 2.'],
    ['a\nb\nc', 'Las líneas calzan, pero cambia el salto de línea del final.'],
  ])('%j', (actual, message) => {
    expect(compareOutput(actual, target)).toEqual({ match: actual === target, message });
  });

  it('dice «la primera» cuando el objetivo tiene una sola línea', () => {
    expect(compareOutput('4\n5\n', '4\n').message).toBe('Le sobra 1 línea; la primera calza.');
  });
});

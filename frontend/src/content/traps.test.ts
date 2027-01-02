import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Track, TrapExercise } from '../core/types';
import type { Lang } from '../puzzles/codigo/run';
import { checkTrap, isLiteral, probeLine, readClaims, type TrapFixture } from '../test/traps';

// Cada trampa de JavaScript, TypeScript y Python se corre opción por opción (#537): la correcta corre, las
// equivocadas terminan distinto y lo que la salida dice que vale es lo que vale. El corredor está en test/traps.ts y
// usa el de los programas del jugador (Sucrase y el Pyodide de node_modules: sin red). Las trampas de otros
// lenguajes siguen comprobándose a mano (docs/CONTENIDO.md, `trap`), y esta prueba dice cuántas son.
const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));
const read = (id: string): Track => JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));

/** Las pistas cuyas trampas corren con nada más que el lenguaje, y en cuál. */
const RUNNERS: Record<string, Lang> = { javascript: 'javascript', nodejs: 'javascript', typescript: 'typescript', python: 'python' };

/** Las pistas de JavaScript, TypeScript o Python cuyas trampas no corren aquí, y por qué. */
const UNCHECKED: Record<string, string> = {
  nextjs: 'JSX y la frontera entre cliente y servidor: piden Next.js',
  react: 'JSX y lo que dibuja React: piden React y su render',
  'html-css': 'el hueco es CSS: pide un navegador',
  django: 'piden Django y su base',
  numpy: 'piden NumPy, que la puerta no trae (#501)',
  pandas: 'piden pandas, que la puerta no trae (#501)',
  matplotlib: 'piden Matplotlib',
  'scikit-learn': 'piden scikit-learn',
  pytorch: 'piden PyTorch',
};

/** Lo que el código usa y la app no trae, tal como lo da el enunciado. Clave: pista/mundo/nivel. */
const FIXTURES: Record<string, TrapFixture> = {
  'nodejs/fuera-del-navegador/correr-node': {
    prelude: "const process = { env: { LIMITE: '90' } };",
    why: 'el enunciado dice que `process.env.LIMITE` vale `"90"`',
  },
};

interface Found {
  key: string;
  track: Track;
  trap: TrapExercise;
}

const traps: Found[] = order.flatMap((id) => {
  const track = read(id);
  return track.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.filter((e): e is TrapExercise => e.kind === 'trap').map((trap) => ({ key: `${id}/${w.id}/${l.id}`, track, trap }))));
});

const runnable = traps.filter((t) => t.track.id in RUNNERS);

describe('las trampas, corriendo cada opción', () => {
  it('cada pista de JavaScript, TypeScript o Python con trampas se corre o dice por qué no', () => {
    const loose = [...new Set(traps.filter((t) => ['javascript', 'typescript', 'python'].includes(t.track.syntax) && !(t.track.id in RUNNERS) && !(t.track.id in UNCHECKED)).map((t) => t.track.id))];
    expect(loose).toEqual([]);
    const unchecked = new Map<string, number>();
    for (const t of traps) if (!(t.track.id in RUNNERS)) unchecked.set(t.track.id, (unchecked.get(t.track.id) ?? 0) + 1);
    const total = [...unchecked.values()].reduce((a, b) => a + b, 0);
    console.info(`trampas: ${runnable.length} comprobadas corriendo cada opción; ${total} sin comprobar (${[...unchecked].map(([id, n]) => `${id} ${n}`).join(', ')})`);
    expect(runnable.length).toBeGreaterThanOrEqual(12);
  });

  it('cada arreglo de FIXTURES es de una trampa que existe', () => {
    expect(Object.keys(FIXTURES).filter((k) => !runnable.some((t) => t.key === k))).toEqual([]);
  });

  for (const { key, track, trap } of runnable)
    it(`${key}: la correcta salva a Peuco y cada salida dice lo que pasa`, { timeout: 60_000 }, async () => {
      expect(await checkTrap(trap, RUNNERS[track.id], FIXTURES[key])).toEqual([]);
    });
});

describe('el corredor de trampas', () => {
  const find = (key: string) => runnable.find((t) => t.key === key)!;
  const js = find('javascript/fundamentos/coercion-y-control');
  const py = find('python/estructuras-de-datos/ordenar-y-combinar');

  it('lee el valor del principio de una salida, y solo si es un literal', () => {
    expect(readClaims('espera = 0 → el puente sale', 'javascript')).toEqual([{ kind: 'value', expr: 'espera', literal: '0' }]);
    expect(readClaims("respaldo[0] = [ 'C', 'B', 'A' ] → [ruta] mete", 'javascript')).toEqual([{ kind: 'value', expr: 'respaldo[0]', literal: "[ 'C', 'B', 'A' ]" }]);
    expect(readClaims('imprime 350, pero enfriar(950) → None: nada', 'python')).toEqual([
      { kind: 'print', literal: '350' },
      { kind: 'value', expr: 'enfriar(950)', literal: 'None' },
    ]);
    expect(readClaims('0 es falsy → else → fijar(100)', 'typescript')).toEqual([]);
    expect(isLiteral('fijar(0)', 'javascript')).toBe(false);
  });

  it('pone las sondas antes de la instrucción que toca la escena, no dentro de su bloque ni donde el nombre es un texto', () => {
    const code = ['const p = new Map();', "p.set('esclusa', 1);", "if (p.get('esclusa') === 1) {", "  esclusa.abrir('interior');", '}'];
    expect(probeLine(code, ['esclusa'])).toBe(2);
  });

  it('una trampa sana no tiene problemas, en JavaScript y en Python', async () => {
    expect(await checkTrap(js.trap, 'javascript')).toEqual([]);
    expect(await checkTrap(py.trap, 'python')).toEqual([]);
  });

  it('falla si la salida escrita dice otro valor', async () => {
    const wrong = { ...js.trap, outputs: js.trap.outputs.map((o, i) => (i === 1 ? o.replace('espera = 5', 'espera = 0') : o)) };
    expect(await checkTrap(wrong, 'javascript')).toEqual([expect.stringContaining('la salida dice espera = 0, y dio 5')]);
    const wrongPy = { ...py.trap, outputs: py.trap.outputs.map((o, i) => (i === 0 ? o.replace('[7, 19, 42]', '[42, 19, 7]') : o)) };
    expect(await checkTrap(wrongPy, 'python')).toEqual([expect.stringContaining('la salida dice ruta = [42, 19, 7], y dio [7, 19, 42]')]);
  });

  it('falla si la respuesta marcada es otra', async () => {
    const problems = await checkTrap({ ...py.trap, answer: 1 }, 'python');
    expect(problems).toContainEqual(expect.stringContaining('la opción correcta (distancias.sort()) no corre'));
  });

  it('falla si una equivocada termina igual que la correcta', async () => {
    const same = { ...js.trap, options: ['??', '??', '+'] };
    expect(await checkTrap(same, 'javascript')).toContainEqual(expect.stringContaining('opción 1 (??) termina igual que la correcta'));
  });

  it('falla si una llamada que la salida nombra no es la que llegó, o si calla un error', async () => {
    const ts = find('typescript/tipos-que-calculan/tipos-mapeados');
    const wrong = { ...ts.trap, outputs: ts.trap.outputs.map((o, i) => (i === 1 ? o.replace('cargar(905)', 'cargar(5)') : o)) };
    expect(await checkTrap(wrong, 'typescript')).toEqual([expect.stringContaining('la salida nombra cargar(5), y llegó reactor.cargar(905)')]);
    const silent = { ...py.trap, outputs: py.trap.outputs.map((o, i) => (i === 1 ? 'ruta = None → el salto no sale' : o)) };
    expect(await checkTrap(silent, 'python')).toEqual([expect.stringContaining('la corrida terminó con')]);
  });

  it('en TypeScript, falla si una opción corre pero no compila', async () => {
    const ts = find('typescript/tipos-que-calculan/tipos-mapeados');
    const loose = { ...ts.trap, options: ts.trap.options.map((o, i) => (i === 1 ? "['uranio', 'torio', 'temperatura']" : o)) };
    expect(await checkTrap(loose, 'typescript')).toEqual([expect.stringMatching(/^opción 1 .* no compila: Línea \d+: error de tipos/)]);
  });
});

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
const RUNNERS: Record<string, Lang> = {
  javascript: 'javascript',
  nodejs: 'javascript',
  typescript: 'typescript',
  python: 'python',
  // Sin la API (#541): el modelo y la herramienta son de mentira, escritos en el mismo fragmento.
  ia: 'python',
  'ingenieria-de-agentes': 'python',
};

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

/**
 * La meta de cada trampa, escrita a partir de su enunciado (no de `outputs`): las llamadas que la escena tiene que recibir
 * para que Peuco se salve. Así, marcar como correcta otra opción que también corre falla. Y lo que el código toma de
 * afuera y el enunciado da (`prelude`). Clave: pista/mundo/nivel. Una trampa nueva de estas pistas entra aquí.
 */
const FIXTURES: Record<string, TrapFixture> = {
  // «extender el puente de inmediato (`espera: 0`)»
  'javascript/fundamentos/coercion-y-control': { goal: ['puente.extenderEn(0)'] },
  // «`clave(7)`, que tiene que dar 49»
  'javascript/funciones-y-objetos/funciones-y-closures': { goal: ['escotilla.abrir(49)'] },
  // «saltar al destino de antes, `'A'`»
  'javascript/colecciones-y-sintaxis-moderna/desestructuracion-y-spread': { goal: ["teletransporte.saltarA('A')"] },
  // «abre la compuerta interior solo si el permiso guardado lo dice»
  'javascript/colecciones-y-sintaxis-moderna/map-set-y-encadenamiento-opcional': { goal: ["esclusa.abrir('interior')"] },
  // «los 100 que necesita el reactor»
  'javascript/colecciones-y-sintaxis-moderna/iteradores-y-generadores': { goal: ['reactor.enfriar(100)'] },
  // «`process.env.LIMITE`, que vale `"90"`, y le suma 10 de margen»
  'nodejs/fuera-del-navegador/correr-node': { goal: ['reactor.limite(100)'], prelude: "const process = { env: { LIMITE: '90' } };" },
  // «`fijarEscudo(0)` apaga los láseres»
  'typescript/modelando/narrowing': { goal: ['laseres.fijar(0)'] },
  // «El reactor tiene que quedar en 100 °C»
  'typescript/avanzado/null-unknown-never': { goal: ['reactor.fijar(100)'] },
  // «abre la puerta de la nave solo si el escudo está activo»
  'typescript/tipos-que-calculan/as-const-y-satisfies': { goal: ["esclusa.abrir('nave')"] },
  // «tiene que quedar en 5 unidades»
  'typescript/tipos-que-calculan/tipos-mapeados': { goal: ['reactor.cargar(5)'] },
  // «va a 950 °C … para bajarlo 600 grados»
  'python/funciones-y-colecciones/funciones': { goal: ['reactor.ajustar(350)'] },
  // «salta primero a la baliza más cercana» (la de 7 m)
  'python/estructuras-de-datos/ordenar-y-combinar': { goal: ['teletransportar(7)'] },
  // «salta a la baliza del medio de la lista, la de 30 m»
  'python/fundamentos/colecciones-y-bucles': { goal: ['teletransportar(30)'] },
  // «lleva solo la bodega de vuelta, con su caja de 25 kg»
  'python/mas-alla/clases-y-excepciones': { goal: ['teletransportar(25)'] },
  // «baja lo que suman las tres barras de enfriamiento: 45 grados»
  'python/objetos-a-fondo/metodos-especiales': { goal: ['reactor.enfriar(45)'] },
  // «La escotilla se abre con el código del panel, `'PEUCO-7'`»
  'python/python-idiomatico/context-managers': { goal: ["escotilla.abrir('PEUCO-7')"] },
  // «guarda el largo del puente, 12 m, … lo lee para extenderlo»
  'python/archivos-tipos-y-pruebas/archivos-y-json': { goal: ['puente.extender(12)'] },
  // «El reactor se enfría con el número que lee `leer_sensor`: 80»
  'ia/agentes-y-herramientas/el-bucle-del-agente': { goal: ['reactor.enfriar(80)'] },
  // «salta a la baliza que más se parece a la pregunta por su dirección … la de 7 m»
  'ia/buscar-en-tus-documentos/embeddings': { goal: ['teletransportar(7)'] },
  // «los tokens de entrada que cobró la API en las tres llamadas»: 120 + 200 + 250
  'ia/construir-con-la-api/costos-y-evaluaciones': { goal: ['escotilla.abrir(570)'] },
  // «con el código más nuevo, y solo si el encargo sigue en el contexto»
  'ingenieria-de-agentes/contexto/tareas-largas': { goal: ["escotilla.abrir('4444')"] },
  // «Peuco puede leer el de la compuerta interior»
  'ingenieria-de-agentes/rag-y-arnes/rag-agentico': { goal: ["esclusa.abrir('interior')"] },
};

interface Found {
  key: string;
  track: Track;
  trap: TrapExercise;
}

const traps: Found[] = order.flatMap((id) => {
  const track = read(id);
  return track.worlds.flatMap((w) =>
    w.levels.flatMap((l) =>
      l.exercises.filter((e): e is TrapExercise => e.kind === 'trap').map((trap) => ({ key: `${id}/${w.id}/${l.id}`, track, trap })),
    ),
  );
});

const runnable = traps.filter((t) => t.track.id in RUNNERS);

describe('las trampas, corriendo cada opción', () => {
  it('cada pista de JavaScript, TypeScript o Python con trampas se corre o dice por qué no', () => {
    const ours = (t: Found) => ['javascript', 'typescript', 'python'].includes(t.track.syntax);
    const loose = [...new Set(traps.filter((t) => ours(t) && !(t.track.id in RUNNERS) && !(t.track.id in UNCHECKED)).map((t) => t.track.id))];
    expect(loose).toEqual([]);
    const unchecked = new Map<string, number>();
    for (const t of traps) if (!(t.track.id in RUNNERS)) unchecked.set(t.track.id, (unchecked.get(t.track.id) ?? 0) + 1);
    const total = [...unchecked.values()].reduce((a, b) => a + b, 0);
    const list = [...unchecked].map(([id, n]) => `${id} ${n}`).join(', ');
    console.info(`trampas: ${runnable.length} comprobadas corriendo cada opción; ${total} sin comprobar (${list})`);
    expect(runnable.length).toBeGreaterThanOrEqual(12);
  });

  it('FIXTURES tiene la meta de cada trampa que se corre, y nada más', () => {
    expect(Object.keys(FIXTURES).filter((k) => !runnable.some((t) => t.key === k))).toEqual([]);
    expect(runnable.filter((t) => !FIXTURES[t.key]?.goal.length).map((t) => t.key)).toEqual([]);
  });

  for (const { key, track, trap } of runnable)
    it(`${key}: la correcta salva a Peuco y cada salida dice lo que pasa`, { timeout: 60_000 }, async () => {
      expect(await checkTrap(trap, RUNNERS[track.id], FIXTURES[key])).toEqual([]);
    });
});

describe('el corredor de trampas', () => {
  const find = (key: string) => {
    const t = runnable.find((r) => r.key === key)!;
    return { trap: t.trap, fixture: FIXTURES[key] };
  };
  const js = find('javascript/fundamentos/coercion-y-control');
  const py = find('python/estructuras-de-datos/ordenar-y-combinar');
  const ts = find('typescript/tipos-que-calculan/tipos-mapeados');
  const closures = find('javascript/funciones-y-objetos/funciones-y-closures');
  const withOutput = (trap: TrapExercise, i: number, text: string) => ({ ...trap, outputs: trap.outputs.map((o, j) => (j === i ? text : o)) });

  it('lee el valor del principio de una salida, y solo si es un literal', () => {
    expect(readClaims('espera = 0 → el puente sale', 'javascript')).toEqual([{ kind: 'value', expr: 'espera', literal: '0' }]);
    expect(readClaims("respaldo[0] = [ 'C', 'B', 'A' ] → [ruta] mete", 'javascript')).toEqual([
      { kind: 'value', expr: 'respaldo[0]', literal: "[ 'C', 'B', 'A' ]" },
    ]);
    expect(readClaims('ruta = [7, 19, 42], la más cercana primero', 'python')).toEqual([{ kind: 'value', expr: 'ruta', literal: '[7, 19, 42]' }]);
    expect(readClaims('clave(7) → 50, así que no abre', 'javascript')).toEqual([{ kind: 'value', expr: 'clave(7)', literal: '50' }]);
    expect(readClaims('imprime 350, pero enfriar(950) → None: nada', 'python')).toEqual([
      { kind: 'print', literal: '350' },
      { kind: 'value', expr: 'enfriar(950)', literal: 'None' },
    ]);
    expect(readClaims('0 es falsy → else → fijar(100)', 'typescript')).toEqual([]);
    expect(isLiteral('fijar(0)', 'javascript')).toBe(false);
    expect(isLiteral("[ 'C'", 'javascript')).toBe(false);
  });

  it('pone las sondas antes de la instrucción que toca la escena, no dentro de su bloque ni donde el nombre es un texto', () => {
    const code = ['const p = new Map();', "p.set('esclusa', 1);", "if (p.get('esclusa') === 1) {", "  esclusa.abrir('interior');", '}'];
    expect(probeLine(code, ['esclusa'])).toBe(2);
  });

  it('una trampa sana no tiene problemas, en JavaScript y en Python', async () => {
    expect(await checkTrap(js.trap, 'javascript', js.fixture)).toEqual([]);
    expect(await checkTrap(py.trap, 'python', py.fixture)).toEqual([]);
  });

  it('falla si la salida escrita dice otro valor', async () => {
    const wrong = withOutput(js.trap, 1, js.trap.outputs[1].replace('espera = 5', 'espera = 0'));
    expect(await checkTrap(wrong, 'javascript', js.fixture)).toEqual([expect.stringContaining('la salida dice espera = 0, y dio 5')]);
    const wrongPy = withOutput(py.trap, 0, py.trap.outputs[0].replace('[7, 19, 42]', '[42, 19, 7]'));
    expect(await checkTrap(wrongPy, 'python', py.fixture)).toEqual([expect.stringContaining('la salida dice ruta = [42, 19, 7], y dio [7, 19, 42]')]);
  });

  it('falla si la respuesta marcada es otra, aunque esa también corra', async () => {
    expect(await checkTrap({ ...py.trap, answer: 1 }, 'python', py.fixture)).toContainEqual(
      expect.stringContaining('la opción correcta (distancias.sort()) no corre'),
    );
    // `{ n * n }` corre sin error y su salida (`clave(7) → undefined`) es verdad: solo la meta lo delata.
    const swapped = await checkTrap({ ...closures.trap, answer: 1 }, 'javascript', closures.fixture);
    expect(swapped).toContainEqual(expect.stringContaining('la opción correcta ({ n * n }) no cumple la meta escotilla.abrir(49)'));
    expect(swapped).toContainEqual(expect.stringContaining('la opción 0 (n * n) también cumple la meta'));
    expect(await checkTrap(js.trap, 'javascript')).toEqual([expect.stringContaining('la trampa no tiene meta')]);
  });

  it('falla si una equivocada termina igual que la correcta', async () => {
    const same = { ...js.trap, options: ['??', '??', '+'] };
    expect(await checkTrap(same, 'javascript', js.fixture)).toContainEqual(expect.stringContaining('opción 1 (??) termina igual que la correcta'));
  });

  it('falla si una llamada que la salida nombra no es la que llegó, o no existe, o si calla un error', async () => {
    const wrong = withOutput(ts.trap, 1, ts.trap.outputs[1].replace('cargar(905)', 'cargar(5)'));
    expect(await checkTrap(wrong, 'typescript', ts.fixture)).toEqual([
      expect.stringContaining('la salida nombra cargar(5), y llegó reactor.cargar(905)'),
    ]);
    const typo = withOutput(ts.trap, 1, ts.trap.outputs[1].replace('cargar(905)', 'carga(905)'));
    expect(await checkTrap(typo, 'typescript', ts.fixture)).toEqual([
      expect.stringContaining('la salida nombra carga(905), y ni la escena recibió carga ni el código lo tiene'),
    ]);
    const silent = withOutput(py.trap, 1, 'ruta = None → el salto no sale');
    expect(await checkTrap(silent, 'python', py.fixture)).toEqual([expect.stringContaining('la corrida terminó con')]);
  });

  it('lo que imprime la sonda no cuenta como del programa', async () => {
    // El programa imprime 64 (`clave(8)`); la sonda de `clave(7)` imprime 49, y eso no puede hacer verdad «imprime 49».
    const code = closures.trap.code.replace('clave(7)', 'clave(8)');
    const outputs = ['clave(8) → 64', 'clave(8) → undefined', 'clave(8) → 16', 'imprime 49, pero clave(7) → undefined'];
    const eight = { ...closures.trap, code, outputs };
    const fixture = { goal: ['escotilla.abrir(64)'] };
    expect(await checkTrap(eight, 'javascript', fixture)).toEqual([expect.stringContaining('la salida dice que imprime 49, y imprimió ["64"]')]);
    const py350 = find('python/funciones-y-colecciones/funciones');
    const twice = withOutput(py350.trap, 3, 'imprime 350, pero enfriar(950) → None');
    expect(
      await checkTrap({ ...twice, code: twice.code.replace('enfriar(950)', 'enfriar(900)') }, 'python', { goal: ['reactor.ajustar(300)'] }),
    ).toContainEqual(expect.stringContaining('la salida dice que imprime 350, y imprimió ["300"]'));
  });

  it('compara lo impreso sin las comillas del texto', async () => {
    const hello = {
      ...closures.trap,
      options: ["'hola'", "{ console.log('hola') }"],
      answer: 0,
      outputs: ["clave(7) → 'hola'", "imprime 'hola', pero clave(7) → undefined"],
    };
    expect(await checkTrap(hello, 'javascript', { goal: ["escotilla.abrir('hola')"] })).toEqual([]);
  });

  it('un nombre que la opción correcta escribe mal no pasa por parte de la escena', async () => {
    const node = find('nodejs/fuera-del-navegador/correr-node');
    const typo = { ...node.trap, options: node.trap.options.map((o, i) => (i === 0 ? 'Numbr(process.env.LIMITE)' : o)) };
    expect(await checkTrap(typo, 'javascript', node.fixture)).toContainEqual(expect.stringContaining('ReferenceError: Numbr is not defined'));
  });

  it('en TypeScript, falla si una opción corre pero no compila', async () => {
    const loose = { ...ts.trap, options: ts.trap.options.map((o, i) => (i === 1 ? "['uranio', 'torio', 'temperatura']" : o)) };
    expect(await checkTrap(loose, 'typescript', ts.fixture)).toEqual([expect.stringMatching(/^opción 1 .* no compila: Línea \d+: error de tipos/)]);
  });
});

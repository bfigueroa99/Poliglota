import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkFix, checkInput } from '../core/answers';
import { RENAMED_KEYS } from '../core/renamedKeys';
import { exerciseKey } from '../core/review';
import { SYNTAXES, type Demo, type Exercise, type Track, type TrapScene } from '../core/types';
import { BUNDLED_TRACKS } from './index';
import { toSummary } from './summary';
import { validateTrack } from './validate';

// Las semillas del backend son el contenido: cada una pasa por validateTrack, que ejecuta la solución de cada
// reto de Vim en el editor. Para revisar una sola pista: `npx vitest run src/content -t rust`.
const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));
const read = (id: string): Track => JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));

describe('contenido', () => {
  for (const id of order) {
    it(id, () => {
      const track = read(id);
      expect(track.id).toBe(id);
      expect(track.area).toBeDefined();
      expect(validateTrack(track)).toEqual([]);
    });
  }

  it('order.json nombra cada semilla una vez, y nada más', () => {
    const files = readdirSync(SEEDS).filter((f) => f.endsWith('.json') && f !== 'order.json').map((f) => f.replace(/\.json$/, ''));
    expect([...order].sort()).toEqual(files.sort());
    expect(new Set(order).size).toBe(order.length);
  });

  it('ningún ejercicio comparte su clave con otro (la del repaso, y la que marca la pregunta para las e2e: #500)', () => {
    // La clave sale del contenido (review.ts, `exerciseKey`): dos ejercicios iguales en un nivel tendrían la misma, el
    // repaso los mezclaría y la e2e del examen no sabría cuál responder.
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const id of order)
      read(id).worlds.forEach((w) =>
        w.levels.forEach((l) =>
          l.exercises.forEach((ex, i) => {
            const key = exerciseKey(id, l.id, ex);
            const where = `${id}/${l.id} #${i + 1}`;
            if (seen.has(key)) dup.push(`${where} = ${seen.get(key)}`);
            else seen.set(key, where);
          }),
        ),
      );
    expect(dup).toEqual([]);
  });

  it('cada clave renombrada del repaso lleva a un ejercicio que existe, y ninguna vieja es de uno que exista', () => {
    const keys = new Set(order.flatMap((id) => read(id).worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.map((ex) => exerciseKey(id, l.id, ex))))));
    const missing = Object.values(RENAMED_KEYS).filter((k) => !keys.has(k));
    const alive = Object.keys(RENAMED_KEYS).filter((k) => keys.has(k));
    expect({ missing, alive }).toEqual({ missing: [], alive: [] });
  });

  it('la opción correcta no se adivina por ser la más larga', () => {
    // Con cuatro opciones, el azar la deja más larga en una de cada cuatro. Las que pasan del tope general son deuda:
    // su número solo baja, y al arreglar una pista se quita de la lista.
    const TOPE = 45;
    const DEUDA: Record<string, number> = {
      'teoria-de-la-computacion': 50,
      'desarrollo-web': 52,
      'sistemas-embebidos': 53,
      'sistemas-distribuidos': 55,
      'sistemas-operativos': 55,
      'nube-y-devops': 58,
    };
    const over = order.flatMap((id) => {
      const choices = read(id).worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.filter((ex) => ex.kind === 'choice')));
      const longest = choices.filter((ex) => ex.options.every((o, i) => i === ex.answer || o.length < ex.options[ex.answer].length));
      const percent = Math.round((100 * longest.length) / Math.max(choices.length, 1));
      if (id in DEUDA && percent <= TOPE) return [`${id}: ${percent} %, ya se quita de DEUDA`];
      return percent > (DEUDA[id] ?? TOPE) ? [`${id}: ${percent} % de ${choices.length}`] : [];
    });
    expect(over).toEqual([]);
  });

  it('cada opción equivocada dice por qué lo es, y cada `bug` o `fix` explica al menos una línea sana', () => {
    // El formato lo deja opcional (un borrador del admin puede no traerlo), pero lo publicado ya lo trae entero.
    const missing = order.flatMap((id) =>
      read(id).worlds.flatMap((w) =>
        w.levels.flatMap((l) =>
          l.exercises.flatMap((ex, i) => {
            const at = `${id}/${l.id} ejercicio ${i + 1}`;
            if (ex.kind === 'bug' || ex.kind === 'fix') {
              const lines = Object.keys(ex.lineFeedback ?? {});
              if (!lines.length) return [`${at}: lineFeedback`];
              // Un texto en una línea en blanco es un índice corrido: nadie elige esa línea.
              return lines.filter((n) => !ex.code[Number(n)]?.trim()).map((n) => `${at}: lineFeedback en blanco (${n})`);
            }
            if (ex.kind !== 'choice' && ex.kind !== 'trap') return [];
            return ex.options.flatMap((_, o) => (o === ex.answer || ex.feedback?.[o] ? [] : [`${at}: feedback de la opción ${o + 1}`]));
          }),
        ),
      ),
    );
    expect(missing).toEqual([]);
  });

  it('una respuesta que compila y da lo que se pide vale, aunque no sea la primera que se piensa', () => {
    // Cada una se corrió en su lenguaje: imprime lo mismo que la respuesta de siempre.
    const cases: [track: string, level: string, index: number, answers: string[]][] = [
      ['go', 'hola-go', 10, ['float32']],
      ['rust', 'mover-y-clonar', 3, ['to_string', 'to_owned']],
      ['rust', 'funciones', 11, ['2.0_f64', '2f64']],
      ['rust', 'hashmap', 12, ['*counts.entry(w).or_insert_with(|| 0) += 1;']],
      ['rust', 'option', 12, ['None => "sin nota".into()']],
      ['rust', 'panic-y-result', 12, ['let n: i32 = text.parse().ok().unwrap_or(0);']],
      ['java', 'static-y-private', 10, ['public int puntos;', 'protected int puntos;']],
      ['java', 'decidir-y-repetir', 10, ['for (int i = 0; i < tripulacion.length; i = i + 1) {']],
      ['python', 'tuplas-y-sets', 9, ['set([])']],
    ];
    for (const [id, levelId, index, answers] of cases) {
      const track = read(id);
      const ex = track.worlds.flatMap((w) => w.levels).find((l) => l.id === levelId)!.exercises[index];
      for (const answer of answers) {
        const ok = ex.kind === 'fix' ? checkFix(ex, answer, track.syntax) : ex.kind === 'input' && checkInput(ex, answer, track.syntax);
        expect([id, levelId, answer, ok]).toEqual([id, levelId, answer, true]);
      }
    }
  });

  it('en Java, un campo `private` que se lee desde fuera de su clase no vale: no compila', () => {
    const ex = read('java').worlds.flatMap((w) => w.levels).find((l) => l.id === 'static-y-private')!.exercises[10];
    expect(ex.kind === 'fix' && checkFix(ex, 'private int puntos = 0;')).toBe(false);
  });

  it('el índice empaquetado coincide con las semillas', () => {
    expect(BUNDLED_TRACKS).toEqual(order.map((id) => toSummary(read(id))));
  });
});

// Una animación cualquiera que valga, para los niveles de las pruebas del validador.
const DEMO: Demo = { kind: 'terminal', steps: [{ cmd: 'ls', say: 'Lista.' }, { out: 'a b', say: 'Responde.' }] };

describe('validador: trampas', () => {
  const trap = {
    kind: 'trap' as const,
    prompt: 'p',
    explain: 'e',
    scene: 'puente' as TrapScene,
    code: 'puente.extender(___)',
    options: ['10', "'10'"],
    answer: 0,
    outputs: ['10 tramos', 'un texto no es un largo'],
  };
  const level = (exercises: Exercise[]): Track => ({
    id: 'pista',
    name: 'Pista',
    glyph: 'P',
    color: '#123456',
    tagline: 't',
    syntax: 'plain' as const,
    worlds: [{ id: 'm', title: 'M', description: 'd', levels: [{ id: 'n', title: 'N', lesson: 'x'.repeat(50), demo: DEMO, exercises }] }],
  });
  const choice = { kind: 'choice' as const, prompt: 'p', explain: 'e', options: ['a', 'b'], answer: 0 };

  it('un `fix` sin corrección, con la línea en blanco o que ya vale se rechaza', async () => {
    const { validateExercise } = await import('./validate');
    const fix = { kind: 'fix' as const, prompt: 'Arregla la línea.', explain: 'Compara.', code: ['let a = 1;', '', 'if (a = 1) {}'], answer: 2, answers: ['if (a === 1) {}'] };
    expect(validateExercise(fix)).toEqual([]);
    expect(validateExercise({ ...fix, answers: [] })).toEqual(['faltan correcciones aceptadas']);
    expect(validateExercise({ ...fix, answers: ['if (a) {\n}'] })).toEqual(['cada corrección es una sola línea']);
    expect(validateExercise({ ...fix, answers: [...fix.answers, 'if(a=1){}'] })).toEqual([expect.stringContaining('ya vale como corregida')]);
    expect(validateExercise({ ...fix, answer: 1 })).toEqual(['la línea con el error no puede estar en blanco']);
    expect(validateExercise({ ...fix, answer: 3 })).toEqual(['la línea 3 no existe']);
  });

  it('un `match` lleva de 3 a 5 pares, sin textos vacíos ni repetidos en su columna', async () => {
    const { validateExercise } = await import('./validate');
    const match = {
      kind: 'match' as const,
      prompt: 'Une cada comando con lo que hace.',
      explain: 'Cada uno.',
      pairs: [['git add', 'prepara'], ['git commit', 'guarda'], ['git status', 'muestra']] as [string, string][],
    };
    expect(validateExercise(match)).toEqual([]);
    const pairs = (...extra: [string, string][]) => ({ ...match, pairs: [...match.pairs, ...extra] });
    expect(validateExercise(pairs(['git log', 'lista'], ['git diff', 'compara']))).toEqual([]);
    expect(validateExercise({ ...match, pairs: match.pairs.slice(0, 2) })).toEqual(['emparejar lleva de 3 a 5 pares']);
    expect(validateExercise(pairs(['a', '1'], ['b', '2'], ['c', '3']))).toEqual(['emparejar lleva de 3 a 5 pares']);
    expect(validateExercise(pairs(['git add', 'sube']))).toEqual(['«git add» se repite en la columna izquierda: dos pares serían intercambiables']);
    expect(validateExercise(pairs(['git push', ' guarda ']))).toEqual(['«guarda» se repite en la columna derecha: dos pares serían intercambiables']);
    expect(validateExercise(pairs(['git push', '  ']))).toEqual(['cada par lleva dos textos, ninguno vacío']);
    expect(validateExercise(pairs(['git push'] as unknown as [string, string]))).toEqual(['cada par lleva dos textos, ninguno vacío']);
    expect(validateExercise(pairs(['git push', 'sube\nlos commits']))).toEqual(['cada texto de un par va en una sola línea']);
    expect(validateExercise({ ...match, pairs: 'git add=prepara' as unknown as [string, string][] })).toEqual(['«pairs» tiene que ser una lista de pares']);
  });

  it('pide una escena que existe, un solo hueco y una salida por opción', async () => {
    const { validateExercise } = await import('./validate');
    expect(validateExercise(trap)).toEqual([]);
    expect(validateExercise({ ...trap, scene: 'volcan' as never })).toEqual([expect.stringContaining('la escena «volcan» no existe')]);
    expect(validateExercise({ ...trap, code: 'puente.extender(10)' })).toEqual([expect.stringContaining('(tiene 0)')]);
    expect(validateExercise({ ...trap, code: '___(___)' })).toEqual([expect.stringContaining('(tiene 2)')]);
    expect(validateExercise({ ...trap, outputs: ['solo una'] })).toEqual([expect.stringContaining('hay 1 salidas para 2 opciones')]);
    expect(validateExercise({ ...trap, outputs: ['10 tramos', ' '] })).toEqual(['una salida de la consola está vacía']);
    expect(validateExercise({ ...trap, options: ['10', 'a\nb'] })).toEqual(['cada opción es un fragmento de una línea, no vacío']);
    expect(validateExercise({ ...trap, feedback: { '0': 'es la correcta' } })).toHaveLength(1);
  });

  it('va una sola por nivel, y al final', async () => {
    const { validateTrack } = await import('./validate');
    expect(validateTrack(level([choice, choice, trap]))).toEqual([]);
    expect(validateTrack(level([choice, trap, choice]))).toEqual(['pista/n: la trampa va al final del nivel']);
    expect(validateTrack(level([choice, trap, trap]))).toEqual(['pista/n: un nivel lleva a lo más una trampa']);
  });
});

describe('validador: una pista nueva', () => {
  const track = (syntax: string): Track => ({
    id: 'pista',
    name: 'Pista',
    glyph: 'P',
    color: '#123456',
    tagline: 't',
    syntax: syntax as Track['syntax'],
    worlds: [
      {
        id: 'm',
        title: 'M',
        description: 'd',
        levels: [{ id: 'n', title: 'N', lesson: 'x'.repeat(50), demo: DEMO, exercises: [1, 2, 3].map((n) => ({ kind: 'choice', prompt: `p${n}`, explain: 'e', options: ['a', 'b'], answer: 0 })) }],
      },
    ],
  });

  it('pide un resaltado que la app conoce: un lenguaje nuevo se suma primero ahí', async () => {
    // Sin esto, solo el backend lo rechazaba (las opciones del modelo), y la app lo mostraba sin resaltar.
    const { validateTrack } = await import('./validate');
    expect(validateTrack(track('java'))).toEqual([]);
    expect(validateTrack(track('haskell'))).toEqual([expect.stringContaining('pista/: el resaltado «haskell» no existe')]);
  });

  it('la app y el backend conocen los mismos resaltados', () => {
    // Un lenguaje nuevo se suma en SYNTAXES (core/types.ts), en Code.tsx (cómo se resalta), en SYNTAXES de
    // backend/content/demo_rules.py y en Track.Syntax (backend/content/models.py, con su migración).
    const source = readFileSync(join(SEEDS, '..', '..', 'content', 'demo_rules.py'), 'utf8');
    const tuple = source.match(/^SYNTAXES = \(([^)]*)\)/m);
    expect(tuple, 'SYNTAXES en demo_rules.py').not.toBeNull();
    const backend = [...tuple![1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
    expect([...backend].sort()).toEqual([...SYNTAXES].sort());
  });
});

describe('validador: retroalimentación por opción', () => {
  const base = { kind: 'choice' as const, prompt: 'p', explain: 'e', options: ['a', 'b', 'c'], answer: 0 };
  it('acepta índices de opciones equivocadas y rechaza el de la respuesta o uno fuera de rango', async () => {
    const { validateExercise } = await import('./validate');
    expect(validateExercise({ ...base, feedback: { '1': 'porque…' } })).toEqual([]);
    expect(validateExercise({ ...base, feedback: { '0': 'x' } })).toHaveLength(1);
    expect(validateExercise({ ...base, feedback: { '7': 'x' } })).toHaveLength(1);
    expect(validateExercise({ ...base, feedback: { '1': ' ' } })).toHaveLength(1);
  });
});

describe('validador: teclas de Vim en una pista de prosa', () => {
  // En una pista `plain`, checkInput no distingue mayúsculas y perdona el punto final del teléfono: `DD` o `dd.`
  // valdrían por `dd`, y en Vim son otra cosa. Una pregunta de Vim cuyas respuestas son teclas lleva `caseSensitive`.
  const keys = { kind: 'input' as const, prompt: 'En Vim, ¿qué teclas borran la línea?', explain: 'e', answers: ['dd'] };
  const track = (syntax: string, ex: Exercise): Track => ({
    id: 'pista',
    name: 'Pista',
    glyph: 'P',
    color: '#123456',
    tagline: 't',
    syntax: syntax as Track['syntax'],
    worlds: [{ id: 'm', title: 'M', description: 'd', levels: [{ id: 'n', title: 'N', lesson: 'x'.repeat(50), demo: DEMO, exercises: [ex, ex, ex] }] }],
  });

  it('pide `caseSensitive` a las teclas de Vim de una pista de prosa', async () => {
    const { validateTrack } = await import('./validate');
    const msg = 'pista/n#1: una pregunta de Vim con teclas por respuesta lleva caseSensitive: en Vim, DD y dd. son otra cosa';
    expect(validateTrack(track('plain', keys))).toContain(msg);
    expect(validateTrack(track('plain', { ...keys, prompt: 'En vim, ¿qué comando guarda y sale?', answers: [':wq', 'ZZ'] }))).toContain(msg);
    expect(validateTrack(track('plain', { ...keys, caseSensitive: true }))).toEqual([]);
  });

  it('no la pide a una respuesta en palabras, a una pregunta que no es de Vim ni fuera de la prosa', async () => {
    const { validateTrack } = await import('./validate');
    expect(validateTrack(track('plain', { ...keys, prompt: '¿Cómo se llama el modo de Vim?', answers: ['normal', 'modo normal'] }))).toEqual([]);
    expect(validateTrack(track('plain', { ...keys, prompt: '¿Qué letra queda encima de la J?', answers: ['u'] }))).toEqual([]);
    // «vim» dentro de otra palabra no es Vim: «movimiento» no vuelve tecla a la respuesta.
    expect(validateTrack(track('plain', { ...keys, prompt: '¿Qué tecla repite el último movimiento del dedo?', answers: ['x'] }))).toEqual([]);
    expect(validateTrack(track('vim', { ...keys, answers: ['Esc', '<Esc>'] }))).toEqual([]);
  });
});

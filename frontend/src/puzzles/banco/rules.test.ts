// @vitest-environment jsdom
// Las reglas del Banco de pruebas sin pantalla: estrellas, veredictos, cómo se muestran y comparan los valores, los
// comentarios del banco y los iniciadores.

import { beforeEach, describe, expect, it } from 'vitest';
import { analyze, withoutCommentsAndStrings, workshopComments } from './analyzer';
import type { CaseReport, JudgeOutcome } from './judge';
import { kataResult, rememberLang, rememberSubmission, solvedLangs, submissionsOf, SUBMISSIONS_KEPT } from './rules';
import { starterFor } from './starters';
import type { KataDef } from './types';
import { checkJs, clip, sameValue, showCall, showValue } from './values';
import { countsAsFailed, verdictOf, verdictText } from './verdict';

describe('estrellas', () => {
  it('3 a la primera, 2 con uno o dos envíos fallidos, 1 con más o con las soluciones a la vista', () => {
    expect(kataResult({ failed: 0, revealed: false })).toEqual({ stars: 3, detail: 'a la primera: ningún envío falló' });
    expect(kataResult({ failed: 1, revealed: false })).toEqual({ stars: 2, detail: 'con 1 envío fallido' });
    expect(kataResult({ failed: 2, revealed: false }).stars).toBe(2);
    expect(kataResult({ failed: 3, revealed: false })).toEqual({ stars: 1, detail: 'con 3 envíos fallidos' });
    expect(kataResult({ failed: 0, revealed: true })).toEqual({ stars: 1, detail: 'con las soluciones a la vista' });
  });
});

describe('veredicto', () => {
  const ok: CaseReport = { group: 'example', ok: true, call: 'f(1)', expected: '1', got: '1' };
  const ko: CaseReport = { group: 'hidden', ok: false, call: 'f([])', expected: '0', got: '1' };
  const outcome = (o: Partial<JudgeOutcome>): JudgeOutcome => ({ output: [], error: null, missing: false, cases: [], ...o });

  it('pasó, respuesta equivocada con el primer caso que falló, error o falta la función', () => {
    expect(verdictOf(outcome({ cases: [ok, ok] }))).toEqual({ kind: 'passed', passed: 2, total: 2 });
    expect(verdictOf(outcome({ cases: [ok, ko, { ...ko, call: 'f(2)' }] }))).toEqual({ kind: 'wrong', passed: 1, total: 3, first: ko });
    expect(verdictOf(outcome({ error: 'Error de sintaxis: …' }))).toEqual({ kind: 'error', message: 'Error de sintaxis: …' });
    expect(verdictOf(outcome({ missing: true }))).toEqual({ kind: 'missing' });
  });

  it('solo cuenta como fallido un envío que corrió y no pasó (o fue lento); probar los ejemplos nunca', () => {
    const wrong = verdictOf(outcome({ cases: [ko] }));
    expect(countsAsFailed('submit', wrong)).toBe(true);
    expect(countsAsFailed('big', { kind: 'slow', label: 'n = 200 000' })).toBe(true);
    expect(countsAsFailed('examples', wrong)).toBe(false);
    expect(countsAsFailed('submit', { kind: 'error', message: 'x' })).toBe(false);
    expect(countsAsFailed('submit', { kind: 'missing' })).toBe(false);
  });

  it('dice cada veredicto con palabras', () => {
    expect(verdictText({ kind: 'missing' }, 'submit', 'sumAll')).toBe('No encontré la función sumAll: tu código tiene que definirla con ese nombre exacto.');
    expect(verdictText({ kind: 'wrong', passed: 4, total: 9, first: ko }, 'submit', 'f')).toBe('Pasaron 4 de 9 pruebas. Mira el caso que falló.');
    expect(verdictText({ kind: 'passed', passed: 2, total: 2 }, 'examples', 'f')).toMatch(/^Pasaron los 2 ejemplos/);
    expect(verdictText({ kind: 'slow', label: 'n = 200 000' }, 'big', 'f')).toMatch(/lenta: n = 200 000 no terminó a tiempo/);
  });
});

describe('valores', () => {
  it('se muestran como se escribirían en cada lenguaje', () => {
    const v = [1, 'a\'b', true, null, [2, 'x']];
    expect(showValue(v, 'javascript')).toBe('[1, "a\'b", true, null, [2, "x"]]');
    expect(showValue(v, 'python')).toBe('[1, "a\'b", True, None, [2, \'x\']]');
    expect(showValue('línea\n', 'python')).toBe("'línea\\n'");
    expect(showCall('fuelPair', [[1, 2], 3], 'javascript')).toBe('fuelPair([1, 2], 3)');
  });

  it('un texto enorme se corta por el medio', () => {
    const long = clip('x'.repeat(1000), 41);
    expect(long).toHaveLength(41);
    expect(long).toContain(' … ');
  });

  it('se comparan en profundidad, sin mezclar tipos', () => {
    expect(sameValue([1, [2, 3]], [1, [2, 3]])).toBe(true);
    expect(sameValue([1, 2], [1, 2, 3])).toBe(false);
    expect(sameValue(1, true)).toBe(false);
    expect(sameValue('1', 1)).toBe(false);
    expect(sameValue(null, [])).toBe(false);
  });

  it('lo que devuelve JavaScript se revisa: -0 es 0; undefined, NaN, huecos y objetos se explican', () => {
    expect(checkJs(-0)).toEqual({ ok: true, value: 0 });
    expect(checkJs([1, [2]])).toEqual({ ok: true, value: [1, [2]] });
    expect(checkJs(undefined)).toEqual({ ok: false, why: 'undefined (¿falta el `return`?)' });
    expect(checkJs(new Array(2))).toEqual({ ok: false, why: 'una lista con undefined (¿falta el `return`?) en la posición 0' });
    expect(checkJs(new Map())).toEqual({ ok: false, why: 'un Map' });
    expect(checkJs(Infinity)).toEqual({ ok: false, why: 'Infinity' });
  });
});

describe('comentarios del banco', () => {
  const ids = (code: string, lang: 'javascript' | 'python') => analyze(code, lang).map((c) => c.id);

  it('JavaScript: var, ==, sort sin función y console.log que quedó', () => {
    expect(ids('function f(a) {\n  var t = 0;\n  if (a == null) return 0;\n  console.log(a.sort());\n  return t;\n}', 'javascript')).toEqual([
      'var',
      'loose-equality',
      'sort-without-compare',
      'leftover-log',
    ]);
  });

  it('Python: range(len()), == None, == True, [] por defecto, ; y print que quedó', () => {
    const code = 'def f(a, seen=[]):\n    for i in range(len(a)):\n        if a[i] == None or a[i] == True:\n            print(a[i]);\n    return 0';
    expect(ids(code, 'python')).toEqual(['range-len', 'none-equality', 'bool-equality', 'mutable-default', 'semicolon', 'leftover-print']);
  });

  it('range(len()) solo se comenta si el índice no sirve para nada más que leer esa lista', () => {
    expect(ids('def f(xs, ys):\n    for i in range(len(xs)):\n        if xs[i] > ys[i]:\n            return i\n    return -1', 'python')).toEqual([]);
    expect(ids('def f(xs):\n    for i in range(len(xs) - 1):\n        pass\n    return 0', 'python')).toEqual([]);
    expect(ids('def f(xs):\n    t = 0\n    for i in range(len(xs)):\n        t += xs[ i ]\n    return i', 'python')).toEqual(['range-len']);
  });

  it('JavaScript: un for con índice que solo lee la lista se puede escribir con for…of', () => {
    expect(ids('function f(xs) {\n  let t = 0;\n  for (let i = 0; i < xs.length; i++) {\n    t += xs[i];\n  }\n  return t;\n}', 'javascript')).toEqual(['index-loop']);
    expect(ids('function f(xs) {\n  let t = 0;\n  for (let i = 0; i < xs.length; i += 1) { t += xs[ i ]; }\n  return t;\n}', 'javascript')).toEqual(['index-loop']);
    expect(ids('let t = 0;\nfor (let $i = 0; $i < $xs.length; ++$i) { t += $xs[$i]; }', 'javascript')).toEqual(['index-loop']);
    expect(ids('let t = 0;\nfor (let $i = 0; $i < $xs.length; ++$i) { t += $xs[$i] + $i; }', 'javascript')).toEqual([]);
  });

  it('el for con índice no se comenta si el índice o la lista sirven para algo más', () => {
    const loop = (header: string, body: string) => `function f(xs, ys) {\n  let t = 0;\n  for (${header}) {\n${body}\n  }\n  return t;\n}`;
    // El índice se usa solo, en otra lista o con una cuenta.
    expect(ids(loop('let i = 0; i < xs.length; i++', '    if (xs[i] > 0) return i;'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length; i++', '    t += xs[i] * ys[i];'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length; i++', '    t += xs[i + 1];'), 'javascript')).toEqual([]);
    // Escribe en la lista o la cambia mientras la recorre: for…of no sirve igual.
    expect(ids(loop('let i = 0; i < xs.length; i++', '    xs[i] = 0;'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length; i++', '    xs[i]++;'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length; i++', '    t += xs[i];\n    xs.push(1);'), 'javascript')).toEqual([]);
    // No empieza en 0, no llega al final o no avanza de a uno.
    expect(ids(loop('let i = 1; i < xs.length; i++', '    t += xs[i];'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length - 1; i++', '    t += xs[i];'), 'javascript')).toEqual([]);
    expect(ids(loop('let i = 0; i < xs.length; i += 2', '    t += xs[i];'), 'javascript')).toEqual([]);
  });

  it('lo que va dentro de una plantilla o una f-string es código: un índice usado ahí sirve para algo más', () => {
    expect(ids('function f(xs) {\n  for (let i = 0; i < xs.length; i++) {\n    console.log(`${i}: ${xs[i]}`);\n  }\n}', 'javascript')).toEqual(['leftover-log']);
    expect(ids('def f(xs):\n    for i in range(len(xs)):\n        print(f"{i}: {xs[i]}")', 'python')).toEqual(['leftover-print']);
    expect(ids('def f(xs):\n    for i in range(len(xs)):\n        print(F\'{{i}} {xs[i]}\')', 'python')).toEqual(['range-len', 'leftover-print']);
    // Un `==` dentro de `${…}` también es código; fuera de las llaves, texto.
    expect(ids('const s = `a == b ${x == 1}`;', 'javascript')).toEqual(['loose-equality']);
    expect(ids('const s = `a == b ${x === 1}`;', 'javascript')).toEqual([]);
    expect(ids('s = f"{x == None}"', 'python')).toEqual(['none-equality']);
    expect(ids('s = "{x == None}"', 'python')).toEqual([]);
  });

  it('el for con índice sin llaves no se comenta: su cuerpo puede seguir en otra línea', () => {
    expect(ids('function f(xs, t) {\n  for (let i = 0; i < xs.length; i++)\n    if (xs[i] === t)\n      return i;\n  return -1;\n}', 'javascript')).toEqual([]);
  });

  it('el for con índice no se comenta si escribe xs[i] con desestructuración o delete, ni con var', () => {
    const loop = (body: string) => `function f(xs) {\n  let t = 0;\n  for (let i = 0; i < xs.length; i++) {\n${body}\n  }\n  return t;\n}`;
    expect(ids(loop('    [xs[i], t] = [t, xs[i]];'), 'javascript')).toEqual([]);
    expect(ids(loop('    [xs[i]] = [0];'), 'javascript')).toEqual([]);
    expect(ids(loop('    ({ a: xs[i] } = { a: 0 });'), 'javascript')).toEqual([]);
    expect(ids(loop('    delete xs[i];'), 'javascript')).toEqual([]);
    // Leer xs[i] dentro de una lista o una flecha sigue siendo solo leer.
    expect(ids(loop('    t = [t, xs[i]].map((v) => v);'), 'javascript')).toEqual(['index-loop']);
    // Con `var`, el índice sigue vivo después del bucle y puede servir ahí.
    expect(ids('function f(xs, t) {\n  for (var i = 0; i < xs.length; i++) {\n    if (xs[i] === t) break;\n  }\n  return i;\n}', 'javascript')).toEqual(['var']);
  });

  it('nada en un código limpio, y nada por lo que diga un comentario o un texto', () => {
    expect(ids('function f(a) {\n  // no uses var ni ==\n  const s = "a == b; var x";\n  return a.sort((x, y) => x - y) === s;\n}', 'javascript')).toEqual([]);
    expect(ids('def f(a):\n    # print(a) == None\n    s = "range(len(a));"\n    return a is None or s != ""', 'python')).toEqual([]);
    expect(withoutCommentsAndStrings('x = "#no"  # sí', 'python')).toBe('x = ""  ');
    expect(withoutCommentsAndStrings('return"a == None"', 'python')).toBe('return""');
    expect(withoutCommentsAndStrings('s = f"{a}{{b}}{c[{1: 2}[1]]:>3}"', 'python')).toBe('s = "" (a) (c[{1: 2}[1]]:>3)');
  });
});

describe('comentarios de estilo en los talleres', () => {
  const ids = (code: string, lang: 'javascript' | 'python') => workshopComments(code, lang).map((c) => c.id);

  it('sin las notas de print y console.log: en un taller, imprimir es lo que se pide', () => {
    expect(ids('console.log("Bitácora abierta");', 'javascript')).toEqual([]);
    expect(ids('print("Bitácora abierta")', 'python')).toEqual([]);
  });

  it('las mismas reglas que en el banco, cuatro o más por lenguaje', () => {
    expect(ids('var t = 0;', 'javascript')).toEqual(['var']);
    expect(ids('let ok = t == 0;', 'javascript')).toEqual(['loose-equality']);
    expect(ids('const xs = [10, 9, 1].sort();', 'javascript')).toEqual(['sort-without-compare']);
    expect(ids('let t = 0;\nfor (let i = 0; i < xs.length; i++) {\n  t += xs[i];\n}', 'javascript')).toEqual(['index-loop']);
    expect(ids('t = 0\nfor i in range(len(xs)):\n    t += xs[i]', 'python')).toEqual(['range-len']);
    expect(ids('ok = t == None', 'python')).toEqual(['none-equality']);
    expect(ids('if ok == True:\n    t = 1', 'python')).toEqual(['bool-equality']);
    expect(ids('def f(xs=[]):\n    return xs', 'python')).toEqual(['mutable-default']);
    expect(ids('t = 0;', 'python')).toEqual(['semicolon']);
  });

  it('dos como mucho, para que no tapen lo que importa: que el paso pasó', () => {
    expect(ids('var t = 0;\nif (t == 0) t = [3, 1].sort();', 'javascript')).toEqual(['var', 'loose-equality']);
    expect(ids('def f(a=[]):\n    if a == None or a == True:\n        return 0;', 'python')).toHaveLength(2);
  });
});

describe('lo que se recuerda en este navegador', () => {
  beforeEach(() => window.localStorage.clear());

  it('en qué lenguajes se resolvió cada kata, en el orden de los lenguajes', () => {
    expect(solvedLangs('a')).toEqual([]);
    rememberLang('a', 'python');
    expect(rememberLang('a', 'javascript')).toEqual(['javascript', 'python']);
    expect(solvedLangs('a')).toEqual(['javascript', 'python']);
    expect(solvedLangs('b')).toEqual([]);
  });

  it('un valor roto en el almacenamiento no rompe nada', () => {
    window.localStorage.setItem('poliglota.banco.langs', '{roto');
    expect(solvedLangs('a')).toEqual([]);
    window.localStorage.setItem('poliglota.banco.langs', JSON.stringify({ a: ['cobol', 'python'] }));
    expect(solvedLangs('a')).toEqual(['python']);
  });

  it('los envíos de cada kata, del más nuevo al más viejo y con tope', () => {
    expect(submissionsOf('a')).toEqual([]);
    rememberSubmission('a', { at: 1, lang: 'python', outcome: 'wrong', passed: 3, total: 4 });
    expect(rememberSubmission('a', { at: 2, lang: 'python', outcome: 'accepted' })).toEqual([
      { at: 2, lang: 'python', outcome: 'accepted' },
      { at: 1, lang: 'python', outcome: 'wrong', passed: 3, total: 4 },
    ]);
    expect(submissionsOf('b')).toEqual([]);
    for (let i = 0; i < SUBMISSIONS_KEPT + 5; i++) rememberSubmission('b', { at: i, lang: 'javascript', outcome: 'error' });
    expect(submissionsOf('b')).toHaveLength(SUBMISSIONS_KEPT);
    expect(submissionsOf('b')[0].at).toBe(SUBMISSIONS_KEPT + 4);
  });

  it('un historial roto o con entradas inventadas no rompe nada', () => {
    window.localStorage.setItem('poliglota.banco.envios', '{roto');
    expect(submissionsOf('a')).toEqual([]);
    const mixed = [{ at: 1, lang: 'cobol', outcome: 'accepted' }, { at: 2, lang: 'python', outcome: 'magia' }, null, { at: 3, lang: 'python', outcome: 'slow' }];
    window.localStorage.setItem('poliglota.banco.envios', JSON.stringify({ a: mixed }));
    expect(submissionsOf('a')).toEqual([{ at: 3, lang: 'python', outcome: 'slow' }]);
  });
});

describe('iniciadores', () => {
  const kata = {
    fn: 'fuelPair',
    pyFn: 'fuel_pair',
    params: [
      { name: 'cells', pyName: 'cells', ts: 'number[]', py: 'list[int]' },
      { name: 'target', pyName: 'target', ts: 'number', py: 'int' },
    ],
    returns: { ts: 'number[]', py: 'list[int]' },
  } as KataDef;

  it('la función vacía, con su nombre y sus parámetros en cada lenguaje', () => {
    expect(starterFor(kata, 'javascript')).toBe('function fuelPair(cells, target) {\n  // Tu código aquí\n}\n');
    expect(starterFor(kata, 'typescript')).toBe('function fuelPair(cells: number[], target: number): number[] {\n  // Tu código aquí\n}\n');
    expect(starterFor(kata, 'python')).toBe('def fuel_pair(cells: list[int], target: int) -> list[int]:\n    # Tu código aquí\n    pass\n');
  });
});

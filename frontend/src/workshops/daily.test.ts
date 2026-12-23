// El banco del reto de código: cada reto pasa sus cinco pruebas con su solución en JavaScript y en Python (corridas de
// verdad: Python con Pyodide), y su código de partida no pasa ninguna.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../test/python';
import { callText, DAILY_CODE, dailyCodeInspect, dailyCodeStart, gradeDailyCode, literal } from './daily';
import { runStep } from './run';
import type { WorkshopLang } from './types';

const LANGS: WorkshopLang[] = ['javascript', 'python'];

describe('el banco del reto de código', () => {
  it('tiene al menos 30 retos, con ids únicos en kebab-case y cinco pruebas cada uno', () => {
    expect(DAILY_CODE.length).toBeGreaterThanOrEqual(30);
    const ids = DAILY_CODE.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of DAILY_CODE) {
      expect(c.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(c.tests, c.id).toHaveLength(5);
      expect(c.title.trim(), c.id).not.toBe('');
      expect(c.prompt.trim(), c.id).not.toBe('');
      for (const test of c.tests) {
        for (const lang of LANGS) expect(test.args, `${c.id} · ${lang}`).toHaveLength(c.params[lang].length);
      }
    }
  });

  it('los nombres son de cada lenguaje (camelCase y snake_case) y no son de la página ni del worker', () => {
    for (const c of DAILY_CODE) {
      expect(c.names.javascript, c.id).toMatch(/^[a-z][A-Za-z0-9]*$/);
      expect(c.names.python, c.id).toMatch(/^[a-z][a-z0-9_]*$/);
      // `name` o `status` existen en `self`: un código que no declare la función la encontraría igual.
      expect(c.names.javascript in globalThis, c.id).toBe(false);
      for (const p of c.params.javascript) expect(p, c.id).toMatch(/^[a-z][A-Za-z0-9]*$/);
      for (const p of c.params.python) expect(p, c.id).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  it('escribe los valores como se escriben en cada lenguaje', () => {
    expect(literal([true, null, 'a"b', 2], 'javascript')).toBe('[true, null, "a\\"b", 2]');
    expect(literal([true, null, 'a"b', 2], 'python')).toBe('[True, None, "a\\"b", 2]');
    expect(literal({ a: false }, 'javascript')).toBe('{ "a": false }');
    expect(literal({ a: false }, 'python')).toBe('{"a": False}');
    expect(literal({}, 'python')).toBe('{}');
    const vocales = DAILY_CODE.find((c) => c.id === 'contar-vocales')!;
    expect(callText(vocales, vocales.tests[0], 'javascript')).toBe('contarVocales("nave")');
    expect(callText(vocales, vocales.tests[0], 'python')).toBe('contar_vocales("nave")');
  });

  it('dice qué devolvió el código, o qué le faltó', async () => {
    const c = DAILY_CODE.find((x) => x.id === 'contar-vocales')!;
    const empty = await runStep('javascript', dailyCodeStart(c, 'javascript'), dailyCodeInspect(c, 'javascript'), options);
    expect(gradeDailyCode(c, 'javascript', empty)[0]).toEqual({ passed: false, got: 'No devolvió nada (¿falta el `return`?)' });
    const wrong = await runStep('javascript', 'function contarVocales(t) { return t.length; }', dailyCodeInspect(c, 'javascript'), options);
    expect(gradeDailyCode(c, 'javascript', wrong).map((r) => r.got)).toEqual(['Devolvió `4`', 'Devolvió `3`', 'Devolvió `5`', 'Devolvió `11`', 'Devolvió `0`']);
    expect(gradeDailyCode(c, 'javascript', wrong).map((r) => r.passed)).toEqual([false, false, true, false, true]);
    const missing = await runStep('javascript', 'const x = 1;', dailyCodeInspect(c, 'javascript'), options);
    expect(gradeDailyCode(c, 'javascript', missing)[0]).toEqual({ passed: false, got: 'No hay una función `contarVocales`' });
    const throws = await runStep('javascript', 'function contarVocales(t) { return t.foo.bar; }', dailyCodeInspect(c, 'javascript'), options);
    expect(gradeDailyCode(c, 'javascript', throws)[0].got).toMatch(/^Lanzó un error\. /);
    const none = await runStep('python', dailyCodeStart(c, 'python'), dailyCodeInspect(c, 'python'), options);
    expect(gradeDailyCode(c, 'python', none)[0]).toEqual({ passed: false, got: 'Devolvió `None` (¿falta el `return`?)' });
  }, 60_000);

  for (const c of DAILY_CODE) {
    for (const lang of LANGS) {
      it(`${c.id} en ${lang}: la solución pasa las cinco y la partida ninguna`, async () => {
        const inspect = dailyCodeInspect(c, lang);
        const start = await runStep(lang, dailyCodeStart(c, lang), inspect, options);
        expect(start.error).toBeNull();
        expect(gradeDailyCode(c, lang, start).filter((r) => r.passed)).toEqual([]);
        const run = await runStep(lang, c.solutions[lang], inspect, options);
        expect(run.error).toBeNull();
        const failed = gradeDailyCode(c, lang, run)
          .map((r, i) => ({ ...r, call: callText(c, c.tests[i], lang) }))
          .filter((r) => !r.passed);
        expect(failed).toEqual([]);
      }, 60_000);
    }
  }
});

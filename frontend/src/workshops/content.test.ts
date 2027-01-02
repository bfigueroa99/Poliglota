// El contenido de los talleres: cada paso tiene que fallar con su código de partida (si no, no pide nada) y pasar con
// su solución, que es la partida del siguiente. Corre todo de verdad: JavaScript aquí mismo, Python con Pyodide y SQL con SQLite.

import { describe, expect, it } from 'vitest';
import { workshopComments } from '../puzzles/banco/analyzer';
import { nodeRunOptions as options } from '../test/python';
import { loadSql } from '../test/sql';
import { gradeStep } from './grade';
import { stepStart, WORKSHOPS } from './index';
import { WORKSHOP_LIST } from './list';
import { runStep } from './run';
import { runSqlStep } from './sql';
import type { Inspect, WorkshopLang } from './types';

const runAny = async (lang: Exclude<WorkshopLang, 'html' | 'react'>, code: string, inspect?: Inspect) =>
  lang === 'sql' ? runSqlStep(await loadSql(), code, inspect) : runStep(lang, code, inspect, options);

describe('el contenido de los talleres', () => {
  it('la lista liviana es la del contenido, en el mismo orden', () => {
    expect(WORKSHOP_LIST.map(({ since: _since, ...w }) => w)).toEqual(
      WORKSHOPS.map((w) => ({ id: w.id, kind: w.kind, lang: w.lang, trackId: w.trackId, title: w.title, tagline: w.tagline, topics: w.topics, steps: w.steps.length })),
    );
  });

  it('los ids son únicos, en kebab-case y sin «--» (las rutas los separan así)', () => {
    const ids = WORKSHOPS.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it('un lab tiene un solo paso; un taller, varios; y cada prueba dice qué pide y trae su pista', () => {
    for (const w of WORKSHOPS) {
      if (w.kind === 'lab') expect(w.steps, w.id).toHaveLength(1);
      else expect(w.steps.length, w.id).toBeGreaterThan(2);
      for (const s of w.steps) {
        expect(s.tests.length, w.id).toBeGreaterThan(0);
        for (const t of s.tests) {
          expect(t.text.trim(), w.id).not.toBe('');
          expect(t.hint.trim(), w.id).not.toBe('');
        }
      }
    }
  });

  it('ni el código de partida ni la solución de un paso traen algo que los comentarios de estilo le criticarían al jugador', () => {
    for (const w of WORKSHOPS) {
      expect(workshopComments(w.start, w.lang), `${w.id} · partida`).toEqual([]);
      w.steps.forEach((s, i) => expect(workshopComments(s.solution, w.lang), `${w.id} · paso ${i + 1}`).toEqual([]));
    }
  });

  it('los nombres que mira un paso de JavaScript o TypeScript no son de la página ni del worker', () => {
    for (const w of WORKSHOPS.filter((x) => x.lang === 'javascript' || x.lang === 'typescript')) {
      for (const s of w.steps) {
        for (const n of [...(s.inspect?.vars ?? []), ...(s.inspect?.calls ?? []).map((c) => c.fn)]) {
          // `name`, `status` o `length` existen en `self`: un programa que no los declare los vería igual.
          expect(n in globalThis, `${w.id}: ${n}`).toBe(false);
        }
      }
    }
  });

  // Los de HTML y React necesitan un `DOMParser`, que aquí (node, por Pyodide) no hay: los corren html.test.ts y
  // jsx-reader.test.ts, en jsdom.
  for (const w of WORKSHOPS) {
    if (w.lang === 'html' || w.lang === 'react') continue;
    const lang = w.lang;
    describe(w.title, () => {
      w.steps.forEach((step, i) => {
        it(`paso ${i + 1}: falla con su código de partida y pasa con su solución`, async () => {
          const start = stepStart(w, i);
          const before = gradeStep(step, await runAny(lang, start, step.inspect), start);
          expect(before.some((r) => !r.passed), 'el código de partida ya pasa todo: el paso no pide nada').toBe(true);
          const run = await runAny(lang, step.solution, step.inspect);
          expect(run.error).toBeNull();
          const after = gradeStep(step, run, step.solution);
          expect(after.filter((r) => !r.passed).map((r) => r.text)).toEqual([]);
        }, 60_000);
      });
    });
  }
});

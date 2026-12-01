// Las soluciones que se muestran al resolver cada kata pasan por el mismo juez que el código del jugador: en
// JavaScript y en Python (con el Pyodide de la app), con los ejemplos, las ocultas y la prueba grande. Y la función
// vacía con que empieza cada kata no pasa: si pasara, la kata no pediría nada.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../../test/python';
import { analyze } from './analyzer';
import { judge } from './judge';
import { KATAS } from './katas';
import { starterFor } from './starters';

describe('las soluciones de referencia', { timeout: 120_000 }, () => {
  for (const kata of KATAS) {
    it(`${kata.id}: todas pasan en JavaScript y en Python, y sin comentarios del banco`, async () => {
      for (const s of kata.solutions) {
        for (const lang of ['javascript', 'python'] as const) {
          const code = lang === 'python' ? s.python : s.javascript;
          for (const batch of kata.big ? (['submit', 'big'] as const) : (['submit'] as const)) {
            const out = await judge(kata, lang, code, batch, options);
            const where = `${kata.id} · ${s.label} · ${lang} · ${batch}`;
            expect(out.error, where).toBeNull();
            expect(out.missing, where).toBe(false);
            expect(out.cases.filter((c) => !c.ok), where).toEqual([]);
            expect(out.output, `${where}: no imprime nada`).toEqual([]);
          }
          // Lo que se muestra como ejemplo de cómo escribirla no puede tener algo que el banco le criticaría al jugador.
          expect(analyze(code, lang), `${kata.id} · ${s.label} · ${lang}`).toEqual([]);
        }
      }
    });
  }

  it('la función vacía de cada kata no pasa los ejemplos', async () => {
    for (const kata of KATAS) {
      for (const lang of ['javascript', 'typescript', 'python'] as const) {
        const out = await judge(kata, lang, starterFor(kata, lang), 'examples', options);
        expect(out.error, `${kata.id} · ${lang}`).toBeNull();
        expect(out.cases.some((c) => !c.ok), `${kata.id} · ${lang}`).toBe(true);
      }
    }
  });
});

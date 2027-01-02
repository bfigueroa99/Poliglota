// @vitest-environment jsdom
// Issue #536: `Inline` junta cada guion del código con la letra que lo sigue (`joinDashes`, un tramo que no se corta),
// para que un renglón no termine en `find ~/fotos -`. Son solo elementos de más: lo que el jugador lee y copia del
// <code> tiene que ser, letra por letra, lo que dice la semilla. Esta prueba lo comprueba en cada texto de las semillas
// y mira que los tramos caigan donde deben.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Inline, parseBlocks } from './Markdown';

const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));

/** El HTML de `Inline` leído como documento. */
function dom(text: string): Document {
  return new DOMParser().parseFromString(`<div>${renderToStaticMarkup(<Inline text={text} />)}</div>`, 'text/html');
}

/** Los tramos que no se cortan, en el orden en que salen. */
const joins = (text: string) => [...dom(text).querySelectorAll('.inline-code .code-join')].map((s) => s.textContent);

/** Cada texto de una semilla, en cualquier campo: los que no pasan por `Inline` no cambian lo que se compara. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) strings(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, out);
  return out;
}

describe('el código en línea no se corta en su guion', () => {
  it('junta cada guion, o cada `--`, con la letra que lo sigue, y nada más', () => {
    expect(joins("Prueba `find ~/fotos -iname '*.jpg'`.")).toEqual(['-i']);
    expect(joins('Con `git push --force-with-lease`, no pisa.')).toEqual(['--f', '-w', '-l']);
    expect(joins('`git rebase -i HEAD~3` y `max-width`')).toEqual(['-i', '-w']);
    // Un guion solo, o antes de un espacio, no tiene con qué juntarse: ahí el renglón sí puede terminar.
    expect(joins('`cd -` y `a - b`')).toEqual([]);
    expect(joins('`x-1` y `-😀`')).toEqual(['-1', '-😀']);
    // Fuera del código, el texto queda como está.
    expect(joins('Un punto-y-coma sin código.')).toEqual([]);
  });

  for (const id of order) {
    it(`el <code> dice lo mismo que la semilla: ${id}`, () => {
      const track: unknown = JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
      const wrong: string[] = [];
      let seen = 0;
      for (const s of strings(track)) {
        if (!s.includes('`')) continue;
        for (const b of parseBlocks(s)) {
          if (b.kind === 'code') continue;
          for (const text of b.kind === 'ul' ? b.items : [b.text]) {
            const got = [...dom(text).querySelectorAll('code.inline-code')].map((c) => c.textContent);
            const want = [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
            seen += want.length;
            if (got.join('\u0000') !== want.join('\u0000')) wrong.push(text);
          }
        }
      }
      expect(wrong).toEqual([]);
      expect(seen).toBeGreaterThan(0);
    });
  }
});

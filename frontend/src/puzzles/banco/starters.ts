// El código con el que empieza cada kata: la función con su nombre y sus parámetros, vacía. Sale de la firma de la
// kata, así que nunca se separa de lo que llama el juez.

import type { Lang } from '../codigo/run';
import type { KataDef } from './types';

export function starterFor(kata: KataDef, lang: Lang): string {
  if (lang === 'python') {
    const params = kata.params.map((p) => `${p.pyName}: ${p.py}`).join(', ');
    return `def ${kata.pyFn}(${params}) -> ${kata.returns.py}:\n    # Tu código aquí\n    pass\n`;
  }
  if (lang === 'typescript') {
    const params = kata.params.map((p) => `${p.name}: ${p.ts}`).join(', ');
    return `function ${kata.fn}(${params}): ${kata.returns.ts} {\n  // Tu código aquí\n}\n`;
  }
  return `function ${kata.fn}(${kata.params.map((p) => p.name).join(', ')}) {\n  // Tu código aquí\n}\n`;
}

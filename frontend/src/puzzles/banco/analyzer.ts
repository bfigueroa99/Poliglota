// Los comentarios del banco: al pasar una kata, unas reglas simples miran el código y sugieren cómo escribirlo mejor,
// como el analizador de los sitios de práctica por lenguaje. No bloquean nada ni quitan estrellas: la kata ya está
// resuelta. Son pocas reglas y seguras: un comentario equivocado enseña algo falso, así que ante la duda no se dice.

import type { Lang } from '../codigo/run';

export interface Comment {
  id: string;
  /** «sugerencia»: algo que conviene cambiar; «nota»: algo que sobra o que es bueno saber. */
  kind: 'sugerencia' | 'nota';
  /** En mini-markdown (ui/Markdown.tsx, en línea). */
  text: string;
}

interface Rule extends Comment {
  test: (code: string) => boolean;
}

const JS_RULES: Rule[] = [
  {
    id: 'var',
    kind: 'sugerencia',
    text: 'Usa `let` o `const` en vez de `var`: `var` vale para toda la función y no solo para su bloque, y eso esconde errores.',
    test: (c) => /(^|[^\w$.])var\s+[\w$[{]/m.test(c),
  },
  {
    id: 'loose-equality',
    kind: 'sugerencia',
    text: 'Compara con `===` y `!==`: `==` convierte los tipos antes de comparar, y `0 == ""` da `true`.',
    test: (c) => /[^=!<>]==[^=]|!=[^=]/.test(c),
  },
  {
    id: 'sort-without-compare',
    kind: 'sugerencia',
    text: '`sort()` sin una función compara como texto: `[10, 9, 1].sort()` da `[1, 10, 9]`. Para números, `sort((a, b) => a - b)`.',
    test: (c) => /\.sort\(\s*\)/.test(c),
  },
  {
    id: 'leftover-log',
    kind: 'nota',
    text: 'Quedó un `console.log`: sirve mientras buscas un error, pero en la solución terminada sobra.',
    test: (c) => /\bconsole\.log\s*\(/.test(c),
  },
];

const PY_RULES: Rule[] = [
  {
    id: 'range-len',
    kind: 'sugerencia',
    text: '`for i in range(len(datos))` que solo lee `datos[i]` se escribe mejor `for dato in datos` (o con `enumerate`, si también necesitas la posición).',
    test: indexOnlyReadsItsList,
  },
  {
    id: 'none-equality',
    kind: 'sugerencia',
    text: 'Con `None` se compara con `is` e `is not`: `==` puede cambiar de sentido si un objeto lo redefine.',
    test: (c) => /[=!]=\s*None\b|\bNone\s*[=!]=/.test(c),
  },
  {
    id: 'bool-equality',
    kind: 'sugerencia',
    text: '`if ok == True:` es lo mismo que `if ok:`, y `if ok == False:`, lo mismo que `if not ok:`.',
    test: (c) => /[=!]=\s*(True|False)\b/.test(c),
  },
  {
    id: 'mutable-default',
    kind: 'sugerencia',
    text: 'Un valor por defecto `[]` o `{}` se crea una sola vez y se comparte entre todas las llamadas. Usa `None` y créalo adentro.',
    test: (c) => /def\s+\w+\([^)]*=\s*(\[\s*\]|\{\s*\})/.test(c),
  },
  {
    id: 'semicolon',
    kind: 'nota',
    text: 'En Python no hace falta el `;` al final de la línea.',
    test: (c) => /;[ \t]*$/m.test(c),
  },
  {
    id: 'leftover-print',
    kind: 'nota',
    text: 'Quedó un `print`: sirve mientras buscas un error, pero en la solución terminada sobra.',
    test: (c) => /(^|[^\w.])print\s*\(/m.test(c),
  },
];

/**
 * `for i in range(len(xs)):` cuyo cuerpo usa `i` solo para leer `xs[i]`. Si el índice sirve para algo más (otra lista,
 * `xs[i + 1]`, una cuenta), indexar es razonable y no se comenta.
 */
function indexOnlyReadsItsList(code: string): boolean {
  const lines = code.split('\n');
  for (let n = 0; n < lines.length; n++) {
    const m = /^(\s*)for\s+(\w+)\s+in\s+range\(\s*len\(\s*(\w+)\s*\)\s*\)\s*:\s*(.*)$/.exec(lines[n]);
    if (!m) continue;
    const [, indent, index, list, inline] = m;
    const body = [inline];
    for (let k = n + 1; k < lines.length && (lines[k].trim() === '' || /^\s*/.exec(lines[k])![0].length > indent.length); k++) body.push(lines[k]);
    const rest = body.join('\n').replace(new RegExp(`\\b${list}\\s*\\[\\s*${index}\\s*\\]`, 'g'), '');
    if (!new RegExp(`\\b${index}\\b`).test(rest)) return true;
  }
  return false;
}

/**
 * Quita comentarios y textos entre comillas, para que una regla no salte por algo escrito en un comentario o en un
 * texto («// no uses var»). Es aproximado (no entiende plantillas anidadas), pero solo puede callar una regla, no
 * inventarla.
 */
export function withoutCommentsAndStrings(code: string, lang: Lang): string {
  const re =
    lang === 'python'
      ? /#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g
      : /\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g;
  return code.replace(re, (m) => (m.startsWith('#') || m.startsWith('//') ? '' : m.startsWith('/*') ? ' ' : '""'));
}

export function analyze(code: string, lang: Lang): Comment[] {
  const clean = withoutCommentsAndStrings(code, lang);
  return (lang === 'python' ? PY_RULES : JS_RULES).filter((r) => r.test(clean)).map(({ id, kind, text }) => ({ id, kind, text }));
}

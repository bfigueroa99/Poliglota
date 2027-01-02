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

export const JS_RULES: readonly Rule[] = [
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
    id: 'index-loop',
    kind: 'sugerencia',
    text: '`for (let i = 0; i < datos.length; i++)` que solo lee `datos[i]` se escribe mejor `for (const dato of datos)`: sin índice que se pueda equivocar.',
    test: indexLoopOnlyReadsItsList,
  },
  {
    id: 'leftover-log',
    kind: 'nota',
    text: 'Quedó un `console.log`: sirve mientras buscas un error, pero en la solución terminada sobra.',
    test: (c) => /\bconsole\.log\s*\(/.test(c),
  },
];

export const PY_RULES: readonly Rule[] = [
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
 * `for (let i = 0; i < xs.length; i++) { … }` cuyo cuerpo usa `i` solo para leer `xs[i]` y no nombra `xs` de otra
 * forma. Si escribe `xs[i]`, cambia la lista (`xs.push`) o usa el índice para algo más, el índice hace falta y no se
 * comenta. Con `var` (el índice vive después del bucle) o sin llaves, tampoco.
 */
function indexLoopOnlyReadsItsList(code: string): boolean {
  const header = /\bfor\s*\(\s*let\s+([\w$]+)\s*=\s*0\s*;\s*\1\s*<\s*([\w$]+)\.length\s*;\s*(?:\1\s*\+\+|\+\+\s*\1|\1\s*\+=\s*1)\s*\)/g;
  for (const m of code.matchAll(header)) {
    // `$` vale en un nombre de JavaScript y en una expresión regular es un ancla: se escapa.
    const [index, list] = [m[1], m[2]].map((name) => name.replace(/\$/g, '\\$'));
    const body = blockAfter(code, m.index + m[0].length);
    // Sin llaves, el cuerpo puede seguir en otra línea (un `if` y su `return`): ante la duda, no se dice.
    if (body === null) continue;
    const item = `(?<![\\w$.])${list}\\s*\\[\\s*${index}\\s*\\]`;
    // Una escritura en `xs[i]` (`=`, `+=`, `++`, `delete`…) no se puede hacer con for…of.
    if (new RegExp(`${item}\\s*(?:[-+*/%&|^]|\\*\\*|<<|>>>?|&&|\\|\\||\\?\\?)?=(?![=>])|${item}\\s*(?:\\+\\+|--)|(?:\\+\\+|--|\\bdelete)\\s*${item}`).test(body)) continue;
    // Tampoco una desestructuración (`[xs[i], t] = …`): si `xs[i]` cierra un elemento y hay un `] =` o `} =`, se calla.
    if (new RegExp(`${item}\\s*[,\\]}]`).test(body) && /[\]}]\s*=(?![=>])/.test(body)) continue;
    const rest = body.replace(new RegExp(item, 'g'), '');
    if (!new RegExp(`(^|[^\\w$.])(${index}|${list})(?![\\w$])`).test(rest)) return true;
  }
  return false;
}

/** El bloque `{…}` que sigue a `from`, con sus llaves balanceadas; null si lo que sigue no es un bloque. */
function blockAfter(code: string, from: number): string | null {
  let k = from;
  while (k < code.length && /\s/.test(code[k])) k++;
  if (code[k] !== '{') return null;
  let depth = 0;
  for (let j = k; j < code.length; j++) {
    if (code[j] === '{') depth++;
    else if (code[j] === '}' && --depth === 0) return code.slice(k, j + 1);
  }
  return null;
}

/**
 * Quita comentarios y textos entre comillas, para que una regla no salte por algo escrito en un comentario o en un
 * texto («// no uses var»). Lo que va dentro de `${…}` en una plantilla de JavaScript o de `{…}` en una f-string de
 * Python es código, y se deja: hay reglas que miran que algo *no* aparezca (el índice de un `for`), y borrarlo las haría
 * hablar de más. Es aproximado (no entiende plantillas dentro de plantillas); los saltos de línea se conservan, para
 * que las reglas que miran la sangría vean las mismas líneas.
 */
export function withoutCommentsAndStrings(code: string, lang: Lang): string {
  const re =
    lang === 'python'
      ? /#[^\n]*|(?:(?<![\w])([rRbBuUfF]{1,2}))?("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g
      : /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(`(?:\\.|[^`\\])*`)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g;
  return code.replace(re, (m: string, a?: string, b?: string) => {
    if (m.startsWith('#') || m.startsWith('//')) return '';
    const lines = '\n'.repeat(m.split('\n').length - 1);
    if (m.startsWith('/*')) return ` ${lines}`;
    // En JavaScript, el grupo 1 es una plantilla; en Python, el 1 es el prefijo (f, rb…) y el 2, el texto.
    const code = lang === 'python' ? (/f/i.test(a ?? '') ? interpolated(b!, '{') : []) : a ? interpolated(a, '${') : [];
    return `""${code.map((e) => ` (${e})`).join('')}${lines}`;
  });
}

/**
 * El código de cada `${…}` de una plantilla (o `{…}` de una f-string), con sus llaves internas balanceadas. En una
 * f-string, `{{` y `}}` son llaves escritas, no código.
 */
function interpolated(text: string, open: '${' | '{'): string[] {
  const found: string[] = [];
  for (let k = 0; k < text.length; k++) {
    if (open === '{' && (text.startsWith('{{', k) || text.startsWith('}}', k))) {
      k++;
      continue;
    }
    if (!text.startsWith(open, k)) continue;
    let depth = 0;
    let j = k + open.length - 1;
    for (; j < text.length; j++) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}' && --depth === 0) break;
    }
    found.push(text.slice(k + open.length, j).replace(/\n/g, ' '));
    k = j;
  }
  return found;
}

export function analyze(code: string, lang: Lang): Comment[] {
  const clean = withoutCommentsAndStrings(code, lang);
  return (lang === 'python' ? PY_RULES : JS_RULES).filter((r) => r.test(clean)).map(({ id, kind, text }) => ({ id, kind, text }));
}

/**
 * Las reglas que no se dicen en un taller: ahí el programa imprime a propósito (las pruebas leen lo que imprime), así que
 * un `print` o un `console.log` no sobra.
 */
const NOT_IN_WORKSHOPS = new Set(['leftover-log', 'leftover-print']);

/** Como mucho, los comentarios que se muestran al pasar un paso: no tapan lo que importa, que el paso pasó. */
export const WORKSHOP_COMMENTS_MAX = 2;

/** Los comentarios de estilo al pasar un paso de un taller: las reglas del banco que valen ahí, y no más de dos. */
export function workshopComments(code: string, lang: Lang | 'sql' | 'html' | 'react'): Comment[] {
  // SQL, HTML y React no tienen reglas de estilo todavía.
  if (lang === 'sql' || lang === 'html' || lang === 'react') return [];
  return analyze(code, lang)
    .filter((c) => !NOT_IN_WORKSHOPS.has(c.id))
    .slice(0, WORKSHOP_COMMENTS_MAX);
}

// El simulador de las Tuberías: los comandos de coreutils que usan los puzzles, escritos en TypeScript para que la
// tubería corra en el navegador, sin servidor. Tiene que dar exactamente lo mismo que GNU en la locale C, porque lo
// que se aprende aquí se usa después en una terminal de verdad: las pruebas lo comparan con salidas reales guardadas
// en `gnu.json` (ver `generate-gnu.mjs`).
//
// La locale C compara y transforma bytes. El simulador trabaja con caracteres de JavaScript, así que las entradas
// tienen que ser ASCII: ahí un carácter es un byte y los dos dan lo mismo (las pruebas de los puzzles lo exigen).

/** Las banderas van como propiedades con el mismo nombre que en la terminal: `{ name: 'sort', r: true, n: true }`. */
export type Command =
  | { name: 'grep'; pattern: string; v?: boolean; i?: boolean; c?: boolean; E?: boolean }
  /** `key` es lo que va después de `-k` («2» o «2,2»); `separator`, lo que va después de `-t`. */
  | { name: 'sort'; n?: boolean; r?: boolean; u?: boolean; key?: string; separator?: string }
  | { name: 'uniq'; c?: boolean }
  | { name: 'head'; lines: number }
  | { name: 'tail'; lines: number }
  /** Siempre `wc -l`. */
  | { name: 'wc' }
  /** `fields` es la lista de `-f`: «2», «1,3», «2-», «-2» o «1-3». */
  | { name: 'cut'; delimiter: string; fields: string }
  /** Con `d`, borra los caracteres de `set1`; sin ella, los cambia por los de `set2`. */
  | { name: 'tr'; set1: string; set2?: string; d?: boolean }
  | { name: 'rev' }
  | { name: 'nl' }
  /** `awk '{print $N}'`, y nada más de awk. */
  | { name: 'awk'; field: number };

export type CommandName = Command['name'];

/** Las líneas de un texto. La última cuenta aunque le falte el salto final, como en todas estas herramientas. */
export function splitLines(text: string): string[] {
  if (text === '') return [];
  const parts = text.split('\n');
  if (text.endsWith('\n')) parts.pop();
  return parts;
}

/** Las herramientas que escriben línea a línea terminan cada una, la última también, con un salto. */
const joinLines = (lines: string[]) => lines.map((l) => `${l}\n`).join('');

const isBlank = (ch: string) => ch === ' ' || ch === '\t';

/** Compara como `memcmp`: en ASCII, el orden de los códigos de JavaScript es el de los bytes. */
function byteCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ── grep ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const POSIX_CLASSES: Record<string, string> = {
  alpha: 'A-Za-z',
  digit: '0-9',
  alnum: '0-9A-Za-z',
  upper: 'A-Z',
  lower: 'a-z',
  space: ' \\t\\n\\r\\f\\v',
  blank: ' \\t',
  punct: '!-\\/:-@\\[-`{-~',
  xdigit: '0-9A-Fa-f',
};

/** Una expresión entre corchetes de POSIX, desde el `[` en `at`. Adentro, la barra es un carácter más. */
function bracket(pattern: string, at: number): [string, number] {
  let i = at + 1;
  let out = '[';
  if (pattern[i] === '^') {
    out += '^';
    i++;
  }
  // Un `]` justo al comienzo es literal.
  if (pattern[i] === ']') {
    out += '\\]';
    i++;
  }
  while (i < pattern.length && pattern[i] !== ']') {
    if (pattern.startsWith('[:', i)) {
      const end = pattern.indexOf(':]', i + 2);
      const cls = end < 0 ? undefined : POSIX_CLASSES[pattern.slice(i + 2, end)];
      if (cls === undefined) throw new Error(`grep: clase de caracteres inválida en ${pattern}`);
      out += cls;
      i = end + 2;
      continue;
    }
    const ch = pattern[i];
    out += ch === '\\' || ch === '[' || ch === '^' || ch === ']' ? `\\${ch}` : ch;
    i++;
  }
  if (i >= pattern.length) throw new Error(`grep: falta el ] en ${pattern}`);
  return [`${out}]`, i + 1];
}

const JS_SPECIAL = new Set([...'\\^$.*+?()[]{}|/']);
const literal = (ch: string) => (JS_SPECIAL.has(ch) ? `\\${ch}` : ch);

/**
 * Traduce una expresión regular de POSIX (básica, o extendida con `-E`) a una de JavaScript. En la básica, `+ ? | ( )
 * { }` son literales y llevan barra para ser especiales (`\|` es una extensión de GNU); `*` al comienzo es literal,
 * `^` es ancla solo al comienzo y `$` solo al final.
 */
export function posixToJs(pattern: string, extended: boolean): string {
  let out = '';
  // ¿Estamos donde empieza una expresión? Ahí `*` es literal (en la básica) y `^` es ancla.
  let atStart = true;
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === '[') {
      const [cls, next] = bracket(pattern, i);
      out += cls;
      i = next;
      atStart = false;
      continue;
    }
    if (ch === '\\') {
      const nx = pattern[i + 1];
      if (nx === undefined) throw new Error('grep: la expresión termina en una barra');
      i += 2;
      if (!extended && '(){}|+?'.includes(nx)) {
        out += nx;
        atStart = nx === '(' || nx === '|';
      } else if (/[1-9wWsSbB]/.test(nx)) {
        out += `\\${nx}`;
        atStart = false;
      } else if (nx === '<' || nx === '>') {
        out += '\\b';
      } else {
        out += literal(nx);
        atStart = false;
      }
      continue;
    }
    i++;
    if (ch === '^') {
      out += atStart || extended ? '^' : '\\^';
      continue;
    }
    if (ch === '$') {
      const rest = pattern.slice(i);
      const anchor = extended || rest === '' || rest.startsWith('\\)') || rest.startsWith('\\|');
      out += anchor ? '$' : '\\$';
      atStart = false;
      continue;
    }
    if (ch === '*' && atStart) {
      out += '\\*';
      atStart = false;
      continue;
    }
    if ('(){}|+?'.includes(ch)) {
      if (extended) {
        out += ch;
        atStart = ch === '(' || ch === '|';
      } else {
        out += `\\${ch}`;
        atStart = false;
      }
      continue;
    }
    out += ch === '.' || ch === '*' ? ch : literal(ch);
    atStart = false;
  }
  return out;
}

/** La expresión de un `grep`. Con `s`, el punto calza cualquier byte, como en grep. */
export function grepRegExp(c: { pattern: string; i?: boolean; E?: boolean }): RegExp {
  return new RegExp(posixToJs(c.pattern, !!c.E), c.i ? 'is' : 's');
}

function grep(c: Extract<Command, { name: 'grep' }>, input: string): string {
  const re = grepRegExp(c);
  const kept = splitLines(input).filter((l) => re.test(l) !== !!c.v);
  return c.c ? `${kept.length}\n` : joinLines(kept);
}

// ── sort ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Dónde empieza el campo `field` (desde 1). Sin separador, el campo incluye los blancos que lo preceden. */
function fieldStart(line: string, field: number, sep: string | undefined): number {
  let p = 0;
  let skip = field - 1;
  while (p < line.length && skip-- > 0) {
    if (sep !== undefined) {
      while (p < line.length && line[p] !== sep) p++;
      if (p < line.length) p++;
    } else {
      while (p < line.length && isBlank(line[p])) p++;
      while (p < line.length && !isBlank(line[p])) p++;
    }
  }
  return p;
}

/** Dónde termina el campo `field` (desde 1): antes del separador que lo sigue. Es `limfield` de GNU sort. */
function fieldEnd(line: string, field: number, sep: string | undefined): number {
  let p = 0;
  let n = field;
  while (p < line.length && n-- > 0) {
    if (sep !== undefined) {
      while (p < line.length && line[p] !== sep) p++;
      if (p < line.length && n > 0) p++;
    } else {
      while (p < line.length && isBlank(line[p])) p++;
      while (p < line.length && !isBlank(line[p])) p++;
    }
  }
  return p;
}

/** La clave de `-kA` (desde el campo A hasta el final) o de `-kA,B` (del campo A al B). */
function sortKey(line: string, key: string, sep: string | undefined): string {
  const m = /^(\d+)(?:,(\d+))?$/.exec(key);
  if (!m || Number(m[1]) < 1 || (m[2] !== undefined && Number(m[2]) < 1)) throw new Error(`sort: -k${key} no es válido`);
  const beg = fieldStart(line, Number(m[1]), sep);
  const lim = m[2] === undefined ? line.length : fieldEnd(line, Number(m[2]), sep);
  return lim > beg ? line.slice(beg, lim) : '';
}

interface Num {
  neg: boolean;
  int: string;
  frac: string;
}

/** Un número al comienzo del texto, como lo lee `sort -n`: blancos, un `-`, dígitos y un punto. Si no hay, es 0. */
function parseNumber(s: string): Num {
  let i = 0;
  while (i < s.length && isBlank(s[i])) i++;
  let neg = false;
  if (s[i] === '-') {
    neg = true;
    i++;
  }
  let int = '';
  while (i < s.length && s[i] >= '0' && s[i] <= '9') int += s[i++];
  let frac = '';
  if (s[i] === '.') {
    i++;
    while (i < s.length && s[i] >= '0' && s[i] <= '9') frac += s[i++];
  }
  int = int.replace(/^0+/, '');
  frac = frac.replace(/0+$/, '');
  // −0 vale lo mismo que 0.
  if (!int && !frac) neg = false;
  return { neg, int, frac };
}

/** Compara dos números de cualquier largo sin pasar por coma flotante: por la cantidad de cifras y después cifra a cifra. */
function numericCompare(a: string, b: string): number {
  const x = parseNumber(a);
  const y = parseNumber(b);
  if (x.neg !== y.neg) return x.neg ? -1 : 1;
  let d = 0;
  if (x.int.length !== y.int.length) d = x.int.length < y.int.length ? -1 : 1;
  else d = byteCompare(x.int, y.int) || byteCompare(x.frac, y.frac);
  return x.neg ? -d : d;
}

/**
 * El orden de GNU sort con las opciones globales. Con `-n` o `-k` se compara primero la clave; si empata, la línea
 * entera byte a byte (la «última comparación»). `-r` da vuelta las dos. Con `-u` no hay última comparación: dos
 * líneas con la misma clave son la misma.
 */
export function sortComparator(c: Extract<Command, { name: 'sort' }>): (a: string, b: string) => number {
  const keyed = c.key !== undefined || !!c.n;
  const keyOf = (line: string) => (c.key === undefined ? line : sortKey(line, c.key, c.separator));
  return (a, b) => {
    if (keyed) {
      const ka = keyOf(a);
      const kb = keyOf(b);
      let d = c.n ? numericCompare(ka, kb) : byteCompare(ka, kb);
      if (c.r) d = -d;
      if (d !== 0 || c.u) return d;
    }
    const d = byteCompare(a, b);
    return c.r ? -d : d;
  };
}

function sort(c: Extract<Command, { name: 'sort' }>, input: string): string {
  if (c.separator !== undefined && c.separator.length !== 1) throw new Error('sort: -t lleva un solo carácter');
  const cmp = sortComparator(c);
  // `Array.prototype.sort` es estable: con `-u` queda la primera de cada grupo en el orden de entrada, como en GNU.
  const sorted = splitLines(input).sort(cmp);
  const out = c.u ? sorted.filter((l, i) => i === 0 || cmp(sorted[i - 1], l) !== 0) : sorted;
  return joinLines(out);
}

// ── uniq, head, tail, wc ───────────────────────────────────────────────────────────────────────────────────────────

/** `uniq -c` antepone la cuenta como `printf("%7d ")`: alineada a la derecha en 7 columnas y un espacio. */
function uniq(c: Extract<Command, { name: 'uniq' }>, input: string): string {
  const out: string[] = [];
  let prev: string | undefined;
  let count = 0;
  const flush = () => {
    if (prev !== undefined) out.push(c.c ? `${String(count).padStart(7)} ${prev}` : prev);
  };
  for (const line of splitLines(input)) {
    if (line === prev) {
      count++;
    } else {
      flush();
      prev = line;
      count = 1;
    }
  }
  flush();
  return joinLines(out);
}

/** head y tail copian los bytes tal cual: si la última línea no tenía salto, sigue sin tenerlo. */
function head(n: number, input: string): string {
  let p = 0;
  for (let k = 0; k < n; k++) {
    const nl = input.indexOf('\n', p);
    if (nl < 0) return input;
    p = nl + 1;
  }
  return input.slice(0, p);
}

function tail(n: number, input: string): string {
  const lines = splitLines(input);
  const kept = n > 0 ? lines.slice(-n) : [];
  if (kept.length === 0) return '';
  const body = kept.join('\n');
  return input.endsWith('\n') ? `${body}\n` : body;
}

/** `wc -l` cuenta saltos de línea: una última línea sin salto no suma. Leyendo de una tubería, va sin relleno. */
function wc(input: string): string {
  let n = 0;
  for (const ch of input) if (ch === '\n') n++;
  return `${n}\n`;
}

// ── cut ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** La lista de `-f` como pregunta: ¿va el campo `n` (desde 1)? cut los escribe en su orden, no en el de la lista. */
export function fieldList(list: string): (n: number) => boolean {
  const ranges = list.split(',').map((part) => {
    const m = /^(\d*)(-?)(\d*)$/.exec(part);
    if (!m || part === '' || part === '-') throw new Error(`cut: -f${list} no es válido`);
    const from = m[1] === '' ? 1 : Number(m[1]);
    const to = m[2] === '' ? from : m[3] === '' ? Infinity : Number(m[3]);
    if (from < 1 || to < from) throw new Error(`cut: -f${list} no es válido`);
    return [from, to] as const;
  });
  return (n) => ranges.some(([from, to]) => n >= from && n <= to);
}

/** Una línea sin el delimitador sale entera. Dos delimitadores seguidos encierran un campo vacío (no son uno). */
function cut(c: Extract<Command, { name: 'cut' }>, input: string): string {
  if (c.delimiter.length !== 1) throw new Error('cut: -d lleva un solo carácter');
  const want = fieldList(c.fields);
  return joinLines(
    splitLines(input).map((line) =>
      line.includes(c.delimiter) ? line.split(c.delimiter).filter((_, i) => want(i + 1)).join(c.delimiter) : line,
    ),
  );
}

// ── tr ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const TR_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v', a: '\x07', b: '\b', '\\': '\\' };

const range = (from: string, to: string) =>
  Array.from({ length: to.charCodeAt(0) - from.charCodeAt(0) + 1 }, (_, k) => String.fromCharCode(from.charCodeAt(0) + k));

const TR_CLASSES: Record<string, string[]> = {
  upper: range('A', 'Z'),
  lower: range('a', 'z'),
  digit: range('0', '9'),
  alpha: [...range('A', 'Z'), ...range('a', 'z')],
  alnum: [...range('0', '9'), ...range('A', 'Z'), ...range('a', 'z')],
  space: ['\t', '\n', '\v', '\f', '\r', ' '],
  blank: ['\t', ' '],
  punct: [...range('!', '/'), ...range(':', '@'), ...range('[', '`'), ...range('{', '~')],
};

/** Un conjunto de tr, con sus escapes (`\n`), rangos (`a-z`) y clases (`[:upper:]`), como lista de caracteres. */
export function expandTrSet(set: string): string[] {
  const out: string[] = [];
  let i = 0;
  const readChar = (): string => {
    const ch = set[i++];
    if (ch !== '\\' || i >= set.length) return ch;
    const oct = /^[0-7]{1,3}/.exec(set.slice(i));
    if (oct) {
      i += oct[0].length;
      return String.fromCharCode(parseInt(oct[0], 8));
    }
    const nx = set[i++];
    return TR_ESCAPES[nx] ?? nx;
  };
  while (i < set.length) {
    if (set.startsWith('[:', i)) {
      const end = set.indexOf(':]', i + 2);
      const cls = end < 0 ? undefined : TR_CLASSES[set.slice(i + 2, end)];
      if (cls) {
        out.push(...cls);
        i = end + 2;
        continue;
      }
    }
    const from = readChar();
    // Un `-` al final es literal; entre dos caracteres, es un rango.
    if (set[i] === '-' && i + 1 < set.length) {
      i++;
      const to = readChar();
      if (to < from) throw new Error(`tr: el rango ${from}-${to} va al revés`);
      out.push(...range(from, to));
      continue;
    }
    out.push(from);
  }
  return out;
}

/** tr trabaja sobre los bytes, saltos de línea incluidos. Si SET2 es más corto, GNU repite su último carácter. */
function tr(c: Extract<Command, { name: 'tr' }>, input: string): string {
  const set1 = expandTrSet(c.set1);
  if (c.d) {
    const gone = new Set(set1);
    return [...input].filter((ch) => !gone.has(ch)).join('');
  }
  const set2 = expandTrSet(c.set2 ?? '');
  if (set2.length === 0) throw new Error('tr: falta el segundo conjunto');
  const map = new Map<string, string>();
  set1.forEach((ch, k) => map.set(ch, set2[Math.min(k, set2.length - 1)]));
  return [...input].map((ch) => map.get(ch) ?? ch).join('');
}

// ── rev, nl, awk ───────────────────────────────────────────────────────────────────────────────────────────────────

function rev(input: string): string {
  if (input === '') return '';
  const body = splitLines(input)
    .map((l) => [...l].reverse().join(''))
    .join('\n');
  return input.endsWith('\n') ? `${body}\n` : body;
}

/** nl numera las líneas no vacías (`-b t`): el número en 6 columnas y un tabulador. Una vacía lleva 7 espacios. */
function nl(input: string): string {
  let n = 0;
  return joinLines(splitLines(input).map((l) => (l === '' ? ' '.repeat(7) : `${String(++n).padStart(6)}\t${l}`)));
}

/** El separador por omisión de awk: tramos de espacios y tabuladores, sin contar los del comienzo ni los del final. */
function awk(c: Extract<Command, { name: 'awk' }>, input: string): string {
  return joinLines(
    splitLines(input).map((l) => (c.field === 0 ? l : (l.split(/[ \t]+/).filter(Boolean)[c.field - 1] ?? ''))),
  );
}

// ── La tubería ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que escribe un comando con esa entrada. */
export function runCommand(c: Command, input: string): string {
  switch (c.name) {
    case 'grep':
      return grep(c, input);
    case 'sort':
      return sort(c, input);
    case 'uniq':
      return uniq(c, input);
    case 'head':
      return head(c.lines, input);
    case 'tail':
      return tail(c.lines, input);
    case 'wc':
      return wc(input);
    case 'cut':
      return cut(c, input);
    case 'tr':
      return tr(c, input);
    case 'rev':
      return rev(input);
    case 'nl':
      return nl(input);
    case 'awk':
      return awk(c, input);
  }
}

/** La salida de cada paso de la tubería, empezando por el archivo (lo que escribe `cat`). */
export function runPipeline(file: string, commands: Command[]): string[] {
  const outputs: string[] = [];
  let current = file;
  for (const c of commands) {
    current = runCommand(c, current);
    outputs.push(current);
  }
  return outputs;
}

// ── Como línea de shell ────────────────────────────────────────────────────────────────────────────────────────────

/** Entre comillas simples, siempre. Una comilla simple adentro se cierra, se escapa y se vuelve a abrir. */
const singleQuoted = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** Entre comillas simples solo si hace falta: `grep 404`, pero `grep '^#'` y `cut -d' '`. */
export function shellQuote(s: string): string {
  return /^[A-Za-z0-9_.,:@%+=/][A-Za-z0-9_.,:@%+=/-]*$/.test(s) ? s : singleQuoted(s);
}

/** Las banderas de una letra, juntas en un solo guion y en un orden fijo: `-rn`, `-vi`. */
function flagCluster(pairs: [string, boolean | undefined][]): string {
  const letters = pairs.filter(([, on]) => on).map(([l]) => l).join('');
  return letters ? `-${letters}` : '';
}

/** Un comando como se escribe en la terminal. Los conjuntos de tr van siempre entre comillas, como se acostumbra. */
export function commandShell(c: Command): string {
  const parts: string[] = [c.name];
  const push = (...xs: string[]) => parts.push(...xs.filter(Boolean));
  switch (c.name) {
    case 'grep':
      push(flagCluster([['v', c.v], ['i', c.i], ['c', c.c], ['E', c.E]]), shellQuote(c.pattern));
      break;
    case 'sort':
      push(
        flagCluster([['r', c.r], ['n', c.n], ['u', c.u]]),
        c.separator !== undefined ? `-t${shellQuote(c.separator)}` : '',
        c.key !== undefined ? `-k${c.key}` : '',
      );
      break;
    case 'uniq':
      push(c.c ? '-c' : '');
      break;
    case 'head':
    case 'tail':
      push('-n', String(c.lines));
      break;
    case 'wc':
      push('-l');
      break;
    case 'cut':
      push(`-d${shellQuote(c.delimiter)}`, `-f${c.fields}`);
      break;
    case 'tr':
      push(c.d ? '-d' : '', singleQuoted(c.set1), c.d ? '' : singleQuoted(c.set2 ?? ''));
      break;
    case 'awk':
      push(`'{print $${c.field}}'`);
      break;
    case 'rev':
    case 'nl':
      break;
  }
  return parts.join(' ');
}

/** La tubería entera, lista para pegar en la terminal: `cat access.log | grep 404 | wc -l`. */
export function pipelineShell(fileName: string, commands: Command[]): string {
  return [`cat ${shellQuote(fileName)}`, ...commands.map(commandShell)].join(' | ');
}

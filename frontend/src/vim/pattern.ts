// Patrones de búsqueda y sustitución. Vim usa su propio dialecto de expresiones regulares: en el modo "magic", el de
// siempre, `(`, `|`, `+` y `{` son literales y sus versiones con barra (`\(`, `\|`, …) son los operadores; después de
// `\v` es al revés, y después de `\V` casi todo es literal. Se traduce a una RegExp de JavaScript, siguiendo el `regexp.c`
// de Vim. Con `\n` o `\_s` una coincidencia puede pasar de una línea a otra: ese patrón se busca en las líneas unidas (`multiline.ts`).

import { WORD_CLASS, WORD_END, WORD_START } from './text';

export interface CompiledPattern {
  regex: RegExp;
  /** El patrón ya en sintaxis de JavaScript, para tests y mensajes. */
  source: string;
  /** Si puede pasar de una línea a otra. */
  joined: boolean;
}

/**
 * Compila un patrón de Vim, o null si no es válido (o usa algo que no se traduce). Lleva la bandera `u`, que deja que `\<`
 * y `\>` reconozcan letras con tilde y que `.` tome un emoji entero, como Vim. `\c` y `\C` en el patrón mandan sobre
 * `ignoreCase`.
 */
export function compilePattern(pattern: string, global = true, ignoreCase = false): CompiledPattern | null {
  try {
    let read = new Translator(pattern, false, false).run();
    const fold = read.icase ?? ignoreCase;
    const { joined } = read;
    if (fold || joined) read = new Translator(pattern, fold, joined).run();
    // Con `i`, `\u` y `[[:upper:]]` encontrarían minúsculas, y en Vim no: cada letra se traduce como `[aA]`. Un `\1` sí la usa, y ahí
    // esas clases toman las dos.
    const flags = (global ? 'g' : '') + (fold && read.backrefs ? 'i' : '') + 'u';
    return { regex: new VimRegExp(read.src, flags, read.marks), source: read.src, joined };
  } catch {
    return null;
  }
}

function isLowSurrogate(line: string, i: number): boolean {
  return /[\uDC00-\uDFFF]/.test(line[i] ?? '') && /[\uD800-\uDBFF]/.test(line[i - 1] ?? '');
}

/** Los grupos vacíos que marcan `\zs` y `\ze`: su número en la RegExp. */
interface Mark {
  group: number;
  end: boolean;
  /** Dentro de `\@<=` o `\@=` Vim no la toma en cuenta: solo ocupa su grupo. */
  ignored?: boolean;
}

/**
 * Una RegExp que encuentra como Vim: la coincidencia empieza en `\zs` y termina en `\ze`. Lo de los lados tiene que estar, pero no entra, y la
 * búsqueda siguiente parte de `\ze`. Los grupos que los marcan no se cuentan entre los del patrón.
 */
class VimRegExp extends RegExp {
  constructor(
    source: string,
    flags: string,
    private readonly marks: Mark[],
  ) {
    super(source, marks.length ? `${flags}d` : flags);
  }

  override exec(line: string): RegExpExecArray | null {
    let m = super.exec(line);
    // JavaScript encuentra lo vacío también entre las dos mitades de un emoji.
    while (m && this.global && isLowSurrogate(line, m.index)) {
      this.lastIndex = m.index + 1;
      m = super.exec(line);
    }
    if (!m || this.marks.length === 0) return m;
    let [from, to] = [m.index, m.index + m[0].length];
    for (const { group, end, ignored } of this.marks) {
      if (ignored) continue;
      const at = m.indices![group]?.[0];
      if (at === undefined) continue;
      if (end) to = at;
      else from = at;
    }
    to = Math.max(from, to);
    const groups = [...m].filter((_, n) => !this.marks.some((mark) => mark.group === n));
    groups[0] = line.slice(from, to);
    if (this.global) this.lastIndex = to;
    return Object.assign(groups, { index: from, input: line, raw: m.index }) as unknown as RegExpExecArray;
  }
}

/** Dónde empieza lo que mira el patrón, que con `\zs` es antes de lo encontrado. */
export function rawStart(m: RegExpExecArray): number {
  return (m as RegExpExecArray & { raw?: number }).raw ?? m.index;
}

/**
 * Dónde sigue la búsqueda después de una coincidencia vacía en `i`: el carácter siguiente, entero. Avanzar de a una
 * unidad deja el índice en la mitad de un emoji, y con la bandera `u` la búsqueda vuelve al mismo lugar para siempre.
 */
export function nextIndex(line: string, i: number): number {
  const code = line.codePointAt(i);
  return i + (code !== undefined && code > 0xffff ? 2 : 1);
}

/** Qué signos son operadores sin barra: `\v` todos, `\m` algunos (lo de siempre), `\M` solo `^` y `$`, y `\V` ninguno. */
type Magic = 'v' | 'm' | 'M' | 'V';

const OPERATORS = '()|+=?{<>%&@~^$.*[';
const PLAIN: Record<Magic, string> = { v: OPERATORS, m: '~^$.*[', M: '^$', V: '' };

/** Las clases de una letra (`\d`, `\k`…): lo que va dentro de `[]` en JavaScript. Con la letra en mayúscula, lo contrario. */
const LETTER_CLASS: Record<string, string> = {
  d: '0-9',
  w: '0-9A-Za-z_',
  s: ' \\t',
  a: 'A-Za-z',
  l: 'a-z',
  u: 'A-Z',
  h: 'A-Za-z_',
  x: '0-9A-Fa-f',
  o: '0-7',
};
/** Lo de una palabra, y los emojis, que para Vim también lo son en `\k`. */
const KEYWORD = `${WORD_CLASS.slice(1, -1)}\\u{2600}-\\u{27bf}\\u{1f000}-\\u{1faff}`;
/** Las que no tienen contraria: su mayúscula es la misma sin los números. */
const NAME_CLASS: Record<string, string> = { i: WORD_CLASS.slice(1, -1), k: KEYWORD, f: `${KEYWORD}/.+,#$%~=\\-`, p: '\\x20-\\x7e\\u{a0}-\\u{10ffff}' };

/** Las clases con nombre que van dentro de `[]`: `[[:alpha:]]`. */
const NAMED_CLASS: Record<string, string> = {
  alpha: 'A-Za-z',
  digit: '0-9',
  alnum: '0-9A-Za-z',
  lower: '\\p{Ll}',
  upper: '\\p{Lu}',
  punct: '!-\\/:-@\\[-`\\{-~',
  space: '\\t-\\r ',
  blank: ' \\t',
  xdigit: '0-9A-Fa-f',
  cntrl: '\\x00-\\x1f\\x7f',
  graph: '!-~',
  print: '\\x20-\\x7e\\u{a0}-\\u{10ffff}',
  return: '\\r',
  tab: '\\t',
  escape: '\\x1b',
  backspace: '\\x08',
  ident: KEYWORD,
  keyword: KEYWORD,
  fname: NAME_CLASS.f,
};

/** `\e`, `\t`, `\r` y `\b`, sueltos y dentro de `[]`. */
const CONTROL_CHAR: Record<string, string> = { e: '\x1b', t: '\t', r: '\r', b: '\b' };

class InvalidPattern extends Error {}

/** Un signo del patrón: el carácter, y si es un operador (según su barra y el modo). */
interface Token {
  ch: string;
  op: boolean;
}

/** Traduce de izquierda a derecha, con `src` por partes: la última es lo que toma un `*` o un `\{2}`. */
class Translator {
  private readonly chars: string[];
  private i = 0;
  private magic: Magic = 'm';
  private icase: boolean | null = null;
  private groups = 0;
  /** Cuántas marcas había antes de lo último: las que siguen son suyas. */
  private atomMarks = 0;
  /** Cada grupo del patrón (`\1` es el primero) y su número en la RegExp, que además cuenta los de `\zs` y `\ze`. */
  private readonly numbers: number[] = [];
  private readonly marks: Mark[] = [];

  private backrefs = false;
  private joined = false;

  constructor(
    pattern: string,
    /** Si no distingue mayúsculas: cada letra se traduce con las dos. */
    private readonly fold: boolean,
    /** Si se busca en las líneas unidas: `^`, `$` y un `[^a]` no pasan de una a otra. */
    private readonly lines: boolean,
  ) {
    this.chars = [...pattern];
  }

  run(): { src: string; icase: boolean | null; marks: Mark[]; backrefs: boolean; joined: boolean } {
    const src = this.alternatives();
    if (this.i < this.chars.length) throw new InvalidPattern();
    return { src, icase: this.icase, marks: this.marks, backrefs: this.backrefs, joined: this.joined };
  }

  /** El signo que sigue, sin tomarlo, después de aplicar los `\c`, `\v` y otros que no encuentran nada. */
  private peek(): (Token & { length: number }) | null {
    for (;;) {
      const ch = this.chars[this.i];
      if (ch === undefined) return null;
      if (ch !== '\\') return { ch, op: PLAIN[this.magic].includes(ch), length: 1 };
      const next = this.chars[this.i + 1];
      // Una barra suelta al final es una barra.
      if (next === undefined) return { ch, op: false, length: 1 };
      if ('vmMV'.includes(next)) this.magic = next as Magic;
      // Con los dos, manda `\c`.
      else if (next === 'c') this.icase = true;
      else if (next === 'C') this.icase ??= false;
      else if (next !== 'Z') return { ch: next, op: /[a-zA-Z0-9]/.test(next) || next === '_' || (OPERATORS.includes(next) && !PLAIN[this.magic].includes(next)), length: 2 };
      this.i += 2;
    }
  }

  private isOp(ops: string): boolean {
    const t = this.peek();
    return t !== null && t.op && ops.includes(t.ch);
  }

  /** `a\|b`, hasta el `\)` de afuera o el final. */
  private alternatives(): string {
    const branches = [this.branch()];
    while (this.isOp('|')) {
      this.i += this.peek()!.length;
      branches.push(this.branch());
    }
    return branches.join('|');
  }

  /** Una alternativa. `a\&b` es `b` donde también está `a`. */
  private branch(): string {
    const parts: string[] = [];
    let start = true;
    let afterBreak = false;
    let atomMarks = this.marks.length;
    for (let t = this.peek(); t && !(t.op && (t.ch === '|' || t.ch === ')')); t = this.peek()) {
      this.i += t.length;
      if (t.op && t.ch === '&') {
        const before = parts.join('');
        parts.length = 0;
        parts.push(`(?=${before})`);
        start = true;
        continue;
      }
      // `^` es el principio de la línea solo al empezar o después de `\n`, y `*` después de él o al empezar es un asterisco.
      const caret: boolean = t.ch === '^' && t.op && (start || afterBreak || this.magic === 'v');
      if (caret) {
        parts.push(this.lineStart());
        if (start && this.isOp('*')) {
          this.i += this.peek()!.length;
          parts.push('\\*');
        }
        start = afterBreak = false;
        continue;
      }
      if (!(t.op && '*+=?{@'.includes(t.ch))) atomMarks = this.marks.length;
      this.atomMarks = atomMarks;
      const dollar = t.ch === '$' && t.op && (this.magic === 'v' || t.length === 2 || this.atEnd());
      if (dollar) parts.push(this.lineEnd());
      else if (t.op && !(t.ch === '^' || t.ch === '$' || (t.ch === '*' && start))) this.operator(t, parts);
      else parts.push(this.char(t.ch));
      start = false;
      afterBreak = t.op && t.ch === 'n';
    }
    return parts.join('');
  }

  private lineStart(): string {
    return this.lines ? '(?<![^\\n])' : '^';
  }

  private lineEnd(): string {
    return this.lines ? '(?![^\\n])' : '$';
  }

  /** Si después de un `$` termina la alternativa. */
  private atEnd(): boolean {
    const t = this.peek();
    return t === null || (t.op && '|)&n'.includes(t.ch));
  }

  private operator(t: Token, parts: string[]): void {
    switch (t.ch) {
      case '*':
        return this.repeat(parts, '*');
      case '+':
        return this.repeat(parts, '+');
      case '=':
      case '?':
        return this.repeat(parts, '?');
      case '{':
        return this.repeat(parts, this.limits());
      case '@':
        return this.look(parts);
      case '(': {
        this.numbers.push(++this.groups);
        parts.push(`(${this.group()})`);
        return;
      }
      case '%':
        parts.push(this.percent());
        return;
      case '<':
        parts.push(`(?:${WORD_START})`);
        return;
      case '>':
        parts.push(`(?:${WORD_END})`);
        return;
      case '.':
        parts.push('[^\\n]');
        return;
      case '[':
        parts.push(this.collection() ?? '\\[');
        return;
      // Vim pone aquí el último reemplazo de `:s`; el motor no se lo pasa, y queda como el signo.
      case '~':
        parts.push('~');
        return;
      default:
        parts.push(this.letter(t.ch));
    }
  }

  private group(): string {
    const src = this.alternatives();
    if (!this.isOp(')')) throw new InvalidPattern();
    this.i += this.peek()!.length;
    return src;
  }

  /** Repite lo último. Dos repeticiones seguidas, o una sin nada delante o después de `\zs`, no valen. */
  private repeat(parts: string[], times: string): void {
    const atom = parts.pop();
    if (atom === undefined || atom === '()') throw new InvalidPattern();
    parts.push(`(?:${atom})${times}`);
    if (this.isOp('*+=?{')) throw new InvalidPattern();
  }

  /** Lo que sigue a `\{`: `2}`, `2,}`, `,3}`, `-}` (lo menos posible), y el cierre también con barra. */
  private limits(): string {
    const m = /^(-?)(\d*)(,?)(\d*)\\?\}/.exec(this.chars.slice(this.i).join(''));
    if (!m) throw new InvalidPattern();
    this.i += m[0].length;
    const [, lazy, a, comma, b] = m;
    let min = Number(a);
    let max = a && !comma ? min : b ? Number(b) : Infinity;
    if (min > max) [min, max] = [max, min];
    return `{${min},${max === Infinity ? '' : max}}${lazy ? '?' : ''}`;
  }

  /** `\@=`, `\@!`, `\@<=` y `\@<!`: lo anterior está, o no, después o antes, sin entrar en lo encontrado. */
  private look(parts: string[]): void {
    const m = /^\d*(<?)([=!])/.exec(this.chars.slice(this.i, this.i + 8).join(''));
    const atom = parts.pop();
    if (!m || atom === undefined) throw new InvalidPattern();
    this.i += m[0].length;
    // Lo que mira atrás no mueve el principio ni el final de lo encontrado; lo que mira adelante, solo el final (`\ze`).
    for (const mark of this.marks.slice(this.atomMarks)) if (m[1] || !mark.end) mark.ignored = true;
    parts.push(`(?${m[1]}${m[2]}${atom})`);
  }

  /** `\%(…\)` agrupa sin guardar, `\%[abc]` encuentra lo que haya de `abc`, y `\%d233` y `\%xe9` son un carácter por su número. */
  private percent(): string {
    const ch = this.chars[this.i++];
    if (ch === '(') return `(?:${this.group()})`;
    if (ch === '[') {
      const optional: string[] = [];
      for (let t = this.peek(); !(t && !t.op && t.ch === ']'); t = this.peek()) {
        // Dentro no hay otra lista ni un operador: cada cosa es una letra o una clase (`E70`).
        if (!t || (t.op && '&|()+=?*{@%'.includes(t.ch))) throw new InvalidPattern();
        this.i += t.length;
        if (t.op) this.operator(t, optional);
        else optional.push(this.char(t.ch));
      }
      this.i += 1;
      if (optional.length === 0) throw new InvalidPattern();
      return optional.reduceRight((rest, atom) => `(?:${atom}${rest})?`, '');
    }
    const code = this.charCode(ch);
    if (code === null) throw new InvalidPattern();
    return this.char(code);
  }

  /** El carácter de `d233`, `xe9`, `u20ac`, `U1f600` u `o351`, después de su letra. */
  private charCode(kind: string | undefined): string | null {
    const digits = { d: /^\d+/, o: /^[0-7]{1,4}/, x: /^[\da-f]{1,2}/i, u: /^[\da-f]{1,4}/i, U: /^[\da-f]{1,8}/i }[kind ?? ''];
    const m = digits?.exec(this.chars.slice(this.i, this.i + 10).join(''));
    if (!m) return null;
    this.i += m[0].length;
    return String.fromCodePoint(parseInt(m[0], kind === 'd' ? 10 : kind === 'o' ? 8 : 16));
  }

  /** Una letra o un número con barra. */
  private letter(ch: string): string {
    if (ch >= '1' && ch <= '9') {
      const group = this.numbers[Number(ch) - 1];
      if (!group) throw new InvalidPattern();
      this.backrefs = true;
      return `(?:\\${group})`;
    }
    if (ch === 'z') {
      const kind = this.chars[this.i++];
      if (kind !== 's' && kind !== 'e') throw new InvalidPattern();
      this.marks.push({ group: ++this.groups, end: kind === 'e' });
      return '()';
    }
    if (ch === 'n') {
      this.joined = true;
      return '\\n';
    }
    // `\_s`, `\_.` y `\_[…]` toman además el salto de línea.
    if (ch === '_') {
      const kind = this.chars[this.i++];
      if (kind === '^') return this.lineStart();
      if (kind === '$') return this.lineEnd();
      const one = kind === '.' ? '[^\\n]' : kind === '[' ? this.collection() : kind !== undefined && this.isClass(kind) ? this.letter(kind) : undefined;
      if (one === null) return '\\[';
      if (one !== undefined) {
        this.joined = true;
        return `(?:${one}|\\n)`;
      }
      throw new InvalidPattern();
    }
    if (ch in CONTROL_CHAR) return literal(CONTROL_CHAR[ch]);
    if (ch in NAME_CLASS) return `[${NAME_CLASS[ch]}]`;
    const lower = ch.toLowerCase();
    if (lower in LETTER_CLASS) return `[${ch === lower ? '' : this.not()}${LETTER_CLASS[lower]}]`;
    if (lower in NAME_CLASS) return `(?![0-9])[${NAME_CLASS[lower]}]`;
    // Una letra que no significa nada (`\y`) es ella misma. `\Z` sí significa algo, que no se traduce.
    if (/^[gjqyGJNQRTY0]$/.test(ch)) return this.char(ch);
    throw new InvalidPattern();
  }

  private isClass(ch: string): boolean {
    return ch.toLowerCase() in LETTER_CLASS || ch.toLowerCase() in NAME_CLASS;
  }

  /**
   * Un `[]`, después de su `[`. Sin su `]`, el `[` es literal (null). Adentro, un `]` al principio es uno más, y la barra
   * también, salvo en `\\`, `\]`, `\^`, `\-`, `\e`, `\t`, `\r`, `\b` y los números (`\d233`): `[\w]` es `\` o `w`.
   */
  private collection(): string | null {
    const from = this.i;
    const { chars } = this;
    const negated = chars[this.i] === '^';
    if (negated) this.i++;
    let out = '';
    let folded = '';
    /** El último carácter suelto, que puede abrir un rango. */
    let prev: string | null = null;
    for (let first = true; first || chars[this.i] !== ']'; first = false) {
      const ch = chars[this.i];
      if (ch === undefined) {
        this.i = from;
        return null;
      }
      if (ch === '-' && prev !== null && chars[this.i + 1] !== undefined && chars[this.i + 1] !== ']') {
        this.i++;
        const to = this.collectionChar();
        if (to.codePointAt(0)! < prev.codePointAt(0)!) throw new InvalidPattern();
        out += `-${literal(to, true)}`;
        if (this.fold) folded += foldRange(prev, to);
        prev = null;
        continue;
      }
      // Un `\n` toma también el salto de línea; en un `[^…]` no cambia nada.
      if (ch === '\\' && chars[this.i + 1] === 'n') {
        this.i += 2;
        if (!negated) {
          this.joined = true;
          out += '\\n';
        }
        prev = null;
        continue;
      }
      const name = ch === '[' ? /^\[:([a-z]+):\]/.exec(chars.slice(this.i, this.i + 14).join('')) : null;
      if (name && name[1] in NAMED_CLASS) {
        this.i += name[0].length;
        out += NAMED_CLASS[name[1]];
        prev = null;
        continue;
      }
      prev = this.collectionChar();
      out += literal(prev, true);
      if (this.fold) folded += foldRange(prev, prev);
    }
    this.i++;
    return `[${negated ? this.not() : ''}${out}${folded}]`;
  }

  /** Lo que niega una clase, que nunca toma el salto de línea. */
  private not(): string {
    return this.lines ? '^\\n' : '^';
  }

  private char(ch: string): string {
    const other = this.fold ? foldRange(ch, ch) : '';
    return other ? `[${literal(ch, true)}${other}]` : literal(ch);
  }

  private collectionChar(): string {
    const ch = this.chars[this.i++];
    const next = this.chars[this.i];
    if (ch !== '\\' || next === undefined) return ch;
    if (']^-\\'.includes(next) || next in CONTROL_CHAR) {
      this.i++;
      return CONTROL_CHAR[next] ?? next;
    }
    this.i++;
    const code = this.charCode(next);
    if (code === null) this.i--;
    return code ?? ch;
  }
}

/** Las letras de un rango, con la otra caja, para ponerlas dentro de `[]`. Un rango enorme queda como está. */
function foldRange(from: string, to: string): string {
  const [a, b] = [from.codePointAt(0)!, to.codePointAt(0)!];
  let out = '';
  for (let code = a; code <= Math.min(b, a + 2000); code++) {
    const ch = String.fromCodePoint(code);
    for (const other of [ch.toLowerCase(), ch.toUpperCase()]) if (other !== ch && [...other].length === 1) out += other;
  }
  return out;
}

/** Un carácter que se encuentra a sí mismo, suelto o dentro de `[]`. */
function literal(ch: string, inClass = false): string {
  if (ch < ' ') return `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`;
  return (inClass ? /[\\\]^[-]/ : /[.*+?^${}()|[\]\\/]/).test(ch) ? `\\${ch}` : ch;
}

/** Escapa un texto para usarlo como patrón literal de Vim (lo que hace `*` con la palabra del cursor). */
export function escapeVimLiteral(s: string): string {
  return s.replace(/[\\.*[\]^$~/]/g, '\\$&');
}

export type ReplPart =
  | { kind: 'text'; text: string }
  | { kind: 'group'; n: number }
  | { kind: 'newline' }
  | { kind: 'case'; how: 'u' | 'l' | 'U' | 'L' | 'end' };

/**
 * Compila el reemplazo de `:s`: `\1`…`\9` y `&` son lo que encontró el patrón, `\r` es un salto de línea, `\u` y `\l`
 * cambian la letra que sigue, y `\U` y `\L`, todo hasta `\e` o `\E`.
 */
export function compileReplacement(rep: string): ReplPart[] {
  const parts: ReplPart[] = [];
  let text = '';
  const flush = () => {
    if (text) parts.push({ kind: 'text', text });
    text = '';
  };
  for (let i = 0; i < rep.length; i++) {
    const ch = rep[i];
    if (ch === '\\' && i + 1 < rep.length) {
      const next = rep[++i];
      if (/[0-9]/.test(next)) {
        flush();
        parts.push({ kind: 'group', n: Number(next) });
      } else if (next === 'r' || next === 'n') {
        flush();
        parts.push({ kind: 'newline' });
      } else if (next === 't') {
        text += '\t';
      } else if (/[ulULeE]/.test(next)) {
        flush();
        parts.push({ kind: 'case', how: next === 'e' || next === 'E' ? 'end' : (next as 'u' | 'l' | 'U' | 'L') });
      } else {
        text += next;
      }
    } else if (ch === '\r') {
      // Un `^M` sin barra, como el que trae `<C-r>` al pegar una línea entera, también parte la línea.
      flush();
      parts.push({ kind: 'newline' });
    } else if (ch === '&') {
      flush();
      parts.push({ kind: 'group', n: 0 });
    } else {
      text += ch;
    }
  }
  flush();
  return parts;
}

/** El texto que reemplaza a una coincidencia, con las mayúsculas y minúsculas de `vim_regsub_both` de Vim. */
export function expandReplacement(parts: ReplPart[], match: string[]): string {
  let one: 'u' | 'l' | null = null; // para el carácter que sigue, y manda sobre `all`
  let all: 'u' | 'l' | null = null; // hasta `\e`
  let out = '';
  for (const p of parts) {
    if (p.kind === 'case') {
      if (p.how === 'end') one = all = null;
      else if (p.how === 'u' || p.how === 'l') one = p.how;
      else all = p.how === 'U' ? 'u' : 'l';
      continue;
    }
    const text = p.kind === 'text' ? p.text : p.kind === 'newline' ? '\n' : (match[p.n] ?? '');
    if (!one && !all) {
      out += text;
      continue;
    }
    for (const ch of text) {
      out += withCase(ch, one ?? all);
      one = null;
    }
  }
  return out;
}

/** Un carácter en mayúscula o en minúscula. El que cambia de largo queda como está: `ß`, igual que en Vim. */
function withCase(ch: string, how: 'u' | 'l' | null): string {
  if (!how) return ch;
  const changed = how === 'u' ? ch.toUpperCase() : ch.toLowerCase();
  return [...changed].length === 1 ? changed : ch;
}

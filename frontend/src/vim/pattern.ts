// Patrones de búsqueda y sustitución. Vim usa su propio dialecto de expresiones regulares (el modo "magic"):
// ahí `(`, `|`, `+` y `{` son literales y sus versiones con barra (`\(`, `\|`, …) son los operadores.
// Se traduce a una RegExp de JavaScript para cubrir lo que se enseña: literales, `.`, `*`, `[]`, `^`, `$`,
// grupos `\(…\)`, alternativas `\|`, `\+`, `\=`, `\<` `\>` y las clases `\d` `\w` `\s`.

import { WORD_END, WORD_START } from './text';

export interface CompiledPattern {
  regex: RegExp;
  /** El patrón ya en sintaxis de JavaScript, para tests y mensajes. */
  source: string;
}

/**
 * Compila un patrón de Vim. Primero con la bandera `u`, que deja que `\<` y `\>` reconozcan letras con tilde (`\b` de
 * JavaScript solo conoce las ASCII: `\<está\>` no encontraba nada, ni `*` sobre «está») y que `.` tome un emoji
 * entero, como Vim. Lo que esa bandera rechaza (un `\{` sin su `\}`, una barra desconocida dentro de `[]`) se compila
 * como antes, con los límites en ASCII.
 */
export function compilePattern(pattern: string, global = true): CompiledPattern | null {
  for (const unicode of [true, false]) {
    const { src, ignoreCase } = translate(pattern, unicode);
    const flags = (global ? 'g' : '') + (ignoreCase ? 'i' : '') + (unicode ? 'u' : '');
    try {
      return { regex: new RegExp(src, flags), source: src };
    } catch {
      // Con `u` no compiló: sin ella, como antes.
    }
  }
  return null;
}

/**
 * Dónde sigue la búsqueda después de una coincidencia vacía en `i`: el carácter siguiente, entero. Avanzar de a una
 * unidad deja el índice en la mitad de un emoji, y con la bandera `u` la búsqueda vuelve al mismo lugar para siempre.
 */
export function nextIndex(line: string, i: number): number {
  const code = line.codePointAt(i);
  return i + (code !== undefined && code > 0xffff ? 2 : 1);
}

function translate(pattern: string, unicode: boolean): { src: string; ignoreCase: boolean } {
  let src = '';
  let ignoreCase = false;
  let i = 0;
  let inClass = false;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (inClass) {
      if (ch === '\\' && i + 1 < pattern.length) {
        src += ch + pattern[i + 1];
        i += 2;
        continue;
      }
      if (ch === ']') inClass = false;
      src += ch;
      i += 1;
      continue;
    }
    if (ch === '\\' && i + 1 < pattern.length) {
      const next = pattern[i + 1];
      i += 2;
      switch (next) {
        case '(':
        case ')':
        case '|':
        case '+':
        case '?':
        case '{':
        case '}':
          src += next;
          break;
        case '=':
          src += '?';
          break;
        case '<':
          src += unicode ? `(?:${WORD_START})` : '\\b';
          break;
        case '>':
          src += unicode ? `(?:${WORD_END})` : '\\b';
          break;
        case 'd':
        case 'D':
        case 'w':
        case 'W':
        case 's':
        case 'S':
          src += '\\' + next;
          break;
        case 'a':
          src += '[A-Za-z]';
          break;
        case 'l':
          src += '[a-z]';
          break;
        case 'u':
          src += '[A-Z]';
          break;
        case 't':
          src += '\\t';
          break;
        case 'c':
          ignoreCase = true;
          break;
        case 'C':
          ignoreCase = false;
          break;
        default:
          src += escapeRegex(next);
      }
      continue;
    }
    switch (ch) {
      case '(':
      case ')':
      case '|':
      case '+':
      case '?':
      case '{':
      case '}':
        src += '\\' + ch;
        break;
      case '[':
        inClass = true;
        src += ch;
        if (pattern[i + 1] === '^') src += pattern[++i];
        // Un `]` al principio es un carácter más de la clase.
        if (pattern[i + 1] === ']') src += '\\' + pattern[++i];
        break;
      case ']':
        // Suelto es literal, en Vim y en JavaScript sin `u`; con `u`, sin la barra no compila.
        src += '\\]';
        break;
      default:
        src += ch;
    }
    i += 1;
  }
  return { src, ignoreCase };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Escapa un texto para usarlo como patrón literal de Vim (lo que hace `*` con la palabra del cursor). */
export function escapeVimLiteral(s: string): string {
  return s.replace(/[\\.*[\]^$~/]/g, '\\$&');
}

type ReplPart =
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

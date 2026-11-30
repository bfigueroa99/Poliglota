// Patrones de búsqueda y sustitución. Vim usa su propio dialecto de expresiones regulares (el modo "magic"):
// ahí `(`, `|`, `+` y `{` son literales y sus versiones con barra (`\(`, `\|`, …) son los operadores.
// Se traduce a una RegExp de JavaScript para cubrir lo que se enseña: literales, `.`, `*`, `[]`, `^`, `$`,
// grupos `\(…\)`, alternativas `\|`, `\+`, `\=`, `\<` `\>` y las clases `\d` `\w` `\s`.

export interface CompiledPattern {
  regex: RegExp;
  /** El patrón ya en sintaxis de JavaScript, para tests y mensajes. */
  source: string;
}

export function compilePattern(pattern: string, global = true): CompiledPattern | null {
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
        case '>':
          src += '\\b';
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
        break;
      default:
        src += ch;
    }
    i += 1;
  }
  try {
    const flags = (global ? 'g' : '') + (ignoreCase ? 'i' : '');
    return { regex: new RegExp(src, flags), source: src };
  } catch {
    return null;
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Escapa un texto para usarlo como patrón literal de Vim (lo que hace `*` con la palabra del cursor). */
export function escapeVimLiteral(s: string): string {
  return s.replace(/[\\.*[\]^$~/]/g, '\\$&');
}

type ReplPart = { kind: 'text'; text: string } | { kind: 'group'; n: number } | { kind: 'newline' };

/** Compila el reemplazo de `:s`: `\1`…`\9` y `&` son lo que encontró el patrón, `\r` es un salto de línea. */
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
      } else {
        text += next;
      }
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

export function expandReplacement(parts: ReplPart[], match: string[]): string {
  return parts
    .map((p) => (p.kind === 'text' ? p.text : p.kind === 'newline' ? '\n' : (match[p.n] ?? '')))
    .join('');
}

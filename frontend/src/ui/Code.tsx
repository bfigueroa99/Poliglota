// Resaltado de sintaxis liviano: comentarios, strings, números, palabras clave, tipos y llamadas.
// No pretende ser un parser; alcanza para que los ejemplos se lean como en un editor.

import { useEffect, useRef, useState } from 'react';
import type { SyntaxId } from '../core/types';

interface LangSpec {
  keywords: Set<string>;
  types: Set<string>;
  line: string[];
  block?: [string, string];
  quotes: string[];
  caseInsensitive?: boolean;
}

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const RUST_KEYWORDS = 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while';
const RUST_TYPES = 'i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Some None Result Ok Err Box HashMap';

const LANGS: Partial<Record<SyntaxId, LangSpec>> = {
  rust: {
    keywords: words(RUST_KEYWORDS),
    types: words(RUST_TYPES),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"'],
  },
  // Rattle es Rust con contratos: suma las palabras de sus cláusulas.
  rattle: {
    keywords: words(`${RUST_KEYWORDS} requires ensures ghost total_if panics_only_if elim`),
    types: words(RUST_TYPES),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"'],
  },
  // AnTT, el lenguaje de las specs y las pruebas de Rattle.
  antt: {
    keywords: words('from use mod pub where let in data record elim abbrev unfoldable unfolding ruleset instance infixr infixl infix axiom as'),
    types: words('Type List Bool Option'),
    line: ['--'],
    quotes: ['"'],
  },
  python: {
    keywords: words('and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case'),
    types: words('int float str bool list dict set tuple object print len range self'),
    line: ['#'],
    quotes: ['"', "'"],
  },
  javascript: {
    keywords: words('async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null return static super switch this throw true try typeof undefined var void while yield of from'),
    types: words('console Promise Array Object String Number Math JSON Map Set Error'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'", '`'],
  },
  typescript: {
    keywords: words('abstract as async await break case catch class const continue declare default do else enum export extends false finally for function if implements import in infer instanceof interface is keyof let namespace new null private protected public readonly return satisfies static super switch this throw true try type typeof undefined var void while of from'),
    types: words('string number boolean any unknown never void object bigint symbol console Promise Array Record Partial Pick Omit Readonly Map Set Error'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'", '`'],
  },
  go: {
    keywords: words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false'),
    types: words('int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 float32 float64 string bool byte rune error any fmt make append len cap new'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', '`', "'"],
  },
  c: {
    keywords: words('break case const continue default do else enum extern for goto if inline return sizeof static struct switch typedef union volatile while NULL'),
    types: words('int char float double long short unsigned signed void size_t bool FILE printf malloc free'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'"],
  },
  // C++ suma a C las clases, las plantillas y lo de la biblioteca estándar que se nombra con `std::`.
  cpp: {
    keywords: words('alignas alignof auto break case catch class concept const consteval constexpr constinit const_cast continue decltype default delete do dynamic_cast else enum explicit export extern false final for friend goto if inline mutable namespace new noexcept nullptr operator override private protected public reinterpret_cast requires return sizeof static static_assert static_cast struct switch template this throw true try typedef typename union using virtual volatile while'),
    types: words('int char float double long short unsigned signed void bool size_t std string vector array map unordered_map unique_ptr shared_ptr optional pair cout cin cerr endl'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'"],
  },
  java: {
    keywords: words('abstract break case catch class continue default do else enum extends final finally for if implements import instanceof interface new package private protected public return static super switch this throw throws try void while true false null var record'),
    types: words('int long double float boolean char byte short String Integer List Map System'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'"],
  },
  // Kotlin: las palabras clave de verdad y las «suaves» que se leen como tales (`data`, `when`, `it`, `val`…).
  kotlin: {
    keywords: words('as break catch class const continue do else false finally for fun if in interface is null object package return super this throw true try typealias val var when while data enum sealed open override private protected public internal abstract companion constructor init lateinit import by where vararg inline operator infix suspend it'),
    types: words('Int Long Double Float Boolean Char Byte Short String Unit Any Nothing List MutableList Map MutableMap Set MutableSet Array Pair'),
    line: ['//'],
    block: ['/*', '*/'],
    quotes: ['"', "'"],
  },
  sql: {
    keywords: words('select from where and or not in is null as order by group having limit offset join inner left right outer on insert into values update set delete create table primary key foreign references unique default index drop alter add distinct count avg sum min max like between exists case when then else end begin commit rollback transaction asc desc union all'),
    types: words('integer int text varchar real numeric boolean date'),
    line: ['--'],
    block: ['/*', '*/'],
    quotes: ["'"],
    caseInsensitive: true,
  },
  bash: {
    keywords: words('if then else elif fi for in do done while until case esac function return local export echo cd ls pwd mkdir cp mv rm cat grep sort uniq wc head tail cut chmod read exit test'),
    types: words('true false'),
    line: ['#'],
    quotes: ['"', "'"],
  },
  // Las instrucciones van en mayúscula, como se escriben siempre: `run` en minúscula es parte de un comando.
  dockerfile: {
    keywords: words('FROM AS WORKDIR COPY ADD RUN CMD ENTRYPOINT ENV ARG EXPOSE USER VOLUME LABEL HEALTHCHECK SHELL STOPSIGNAL ONBUILD'),
    types: words(''),
    line: ['#'],
    quotes: ['"', "'"],
  },
  // En YAML lo que se lee primero son las claves (ver `tokenize`); los valores fijos van como tipos.
  yaml: {
    keywords: words(''),
    types: words('true false null yes no on off'),
    line: ['#'],
    quotes: ['"', "'"],
  },
};

/** Los que marcan las variables `$NOMBRE` y `${NOMBRE}`, como la terminal. */
const DOLLAR_VARS: ReadonlySet<SyntaxId> = new Set(['bash', 'dockerfile', 'yaml']);

const ALIASES: Record<string, SyntaxId> = {
  rs: 'rust',
  py: 'python',
  js: 'javascript',
  ts: 'typescript',
  jsx: 'javascript',
  // HTML y CSS se leen con el resaltado de JavaScript, como los ejemplos de la pista (```jsx).
  html: 'javascript',
  css: 'javascript',
  tsx: 'typescript',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  docker: 'dockerfile',
  golang: 'go',
  'c++': 'cpp',
  cxx: 'cpp',
  kt: 'kotlin',
};

export function resolveSyntax(lang: string): SyntaxId {
  return (ALIASES[lang] ?? lang) as SyntaxId;
}

type Token = { t: string; c?: string };

export function tokenize(code: string, syntax: SyntaxId): Token[] {
  const lang = resolveSyntax(syntax);
  const spec = LANGS[lang];
  const rusty = syntax === 'rust' || syntax === 'rattle';
  const out: Token[] = [];
  let i = 0;
  const push = (t: string, c?: string) => out.push({ t, c });
  while (i < code.length) {
    const rest = code.slice(i);
    if (rest.startsWith('___')) {
      const m = /^_{3,}/.exec(rest)![0];
      push(m, 'blank');
      i += m.length;
      continue;
    }
    if (!spec) {
      push(code[i]);
      i++;
      continue;
    }
    if (spec.block && rest.startsWith(spec.block[0])) {
      const end = code.indexOf(spec.block[1], i + spec.block[0].length);
      const stop = end < 0 ? code.length : end + spec.block[1].length;
      push(code.slice(i, stop), 'com');
      i = stop;
      continue;
    }
    const lc = spec.line.find((p) => rest.startsWith(p));
    // En C y C++, `#include` es del preprocesador; en Bash, `$#` no es un comentario.
    if (lc && !(DOLLAR_VARS.has(lang) && i > 0 && code[i - 1] === '$')) {
      const end = code.indexOf('\n', i);
      const stop = end < 0 ? code.length : end;
      push(code.slice(i, stop), 'com');
      i = stop;
      continue;
    }
    if ((lang === 'c' || lang === 'cpp') && code[i] === '#' && (i === 0 || code[i - 1] === '\n')) {
      const end = code.indexOf('\n', i);
      const stop = end < 0 ? code.length : end;
      push(code.slice(i, stop), 'meta');
      i = stop;
      continue;
    }
    if (rusty && code[i] === "'") {
      const ch = /^'(\\.|[^'\\])'/.exec(rest);
      if (ch) {
        push(ch[0], 'str');
        i += ch[0].length;
        continue;
      }
      const life = /^'[A-Za-z_]\w*/.exec(rest);
      if (life) {
        push(life[0], 'type');
        i += life[0].length;
        continue;
      }
    }
    if (spec.quotes.includes(code[i])) {
      const q = code[i];
      let j = i + 1;
      while (j < code.length && code[j] !== q && (q === '`' || code[j] !== '\n')) {
        j += code[j] === '\\' ? 2 : 1;
      }
      const stop = Math.min(code.length, j + 1);
      push(code.slice(i, stop), 'str');
      i = stop;
      continue;
    }
    if (DOLLAR_VARS.has(lang) && code[i] === '$') {
      const v = /^\$(\{[^}]*\}|\w+|[@#?*!$0-9])/.exec(rest);
      if (v) {
        push(v[0], 'var');
        i += v[0].length;
        continue;
      }
    }
    // En C++, `1'000` es un número con separador de dígitos, no el comienzo de un carácter.
    const num = (lang === 'cpp' ? /^(0x[0-9a-fA-F']+|\d(?:'?\d)*(\.\d+)?([eE][+-]?\d+)?)/ : /^(0x[0-9a-fA-F_]+|\d[\d_]*(\.\d+)?([eE][+-]?\d+)?)/).exec(rest);
    if (num && (i === 0 || !/\w/.test(code[i - 1]))) {
      push(num[0], 'num');
      i += num[0].length;
      continue;
    }
    // JSX: el nombre de una etiqueta HTML (`<div`, `</p`) va como palabra clave; el de un componente (`<Saludo`) ya
    // es un tipo por la mayúscula. Pegado a un nombre (`Array<string>`, `a<b`) es un genérico o una comparación.
    if ((syntax === 'javascript' || syntax === 'typescript') && code[i] === '<') {
      const tag = /^<(\/?)([a-z][\w-]*)/.exec(rest);
      if (tag && (tag[1] === '/' || i === 0 || !/[\w$]/.test(code[i - 1]))) {
        push(tag[0].slice(0, 1 + tag[1].length));
        push(tag[2], 'kw');
        i += tag[0].length;
        continue;
      }
    }
    // Una clave de YAML: al principio de la línea (o de un elemento de lista, `- `) y seguida de `:`.
    if (lang === 'yaml') {
      const key = /^[A-Za-z_][\w.-]*(?=\s*:(\s|$))/.exec(rest);
      if (key && /^\s*(-\s+)?$/.test(code.slice(code.lastIndexOf('\n', i - 1) + 1, i))) {
        push(key[0], 'kw');
        i += key[0].length;
        continue;
      }
    }
    // Los naturales y los enteros de los contratos de Rattle.
    if ((lang === 'rattle' || lang === 'antt') && (code[i] === 'ℕ' || code[i] === 'ℤ')) {
      push(code[i], 'type');
      i++;
      continue;
    }
    const word = /^[A-Za-z_]\w*/.exec(rest);
    if (word) {
      const w = word[0];
      const key = spec.caseInsensitive ? w.toLowerCase() : w;
      const after = code[i + w.length];
      let c: string | undefined;
      if (spec.keywords.has(key)) c = 'kw';
      else if (spec.types.has(key)) c = 'type';
      // En C++, una plantilla que se llama (`std::make_unique<Nave>(3)`) también es una llamada; en Kotlin, un nombre seguido
      // de una lambda (`v.map { it * 2 }`), que va fuera de los paréntesis.
      else if (after === '(' || (rusty && after === '!') || (lang === 'cpp' && /^<[\w:,\s*&<>]*>\(/.test(code.slice(i + w.length))) || (lang === 'kotlin' && /^[a-z]/.test(w) && /^\s*\{/.test(code.slice(i + w.length)))) c = 'fn';
      else if (/^[A-Z]/.test(w) && syntax !== 'sql') c = 'type';
      push(w, c);
      i += w.length;
      continue;
    }
    push(code[i]);
    i++;
  }
  return out;
}

export function Highlighted({ code, syntax }: { code: string; syntax: SyntaxId }) {
  return (
    <>
      {tokenize(code, syntax).map((tok, i) =>
        tok.c ? <span key={i} className={`tok-${tok.c}`}>{tok.t}</span> : tok.t,
      )}
    </>
  );
}

/** Por dónde hay más código en un bloque que se desplaza de lado: a la derecha, a los dos lados o a la izquierda. */
export type MoreSide = 'despues' | 'ambos' | 'antes';

/**
 * Si un bloque de código no cabe a lo ancho (en el celular, una línea larga), su `<code>` se desplaza de lado: entonces
 * tiene que poder recibir el foco, o con teclado no se llega a ver el final (WCAG 2.1.1; axe:
 * scrollable-region-focusable). Solo entonces: un bloque que cabe no suma una parada más al tabular. `more` dice por
 * qué lado sigue, para la sombra de ese borde (styles.css, «Código»); `undefined` si cabe.
 */
function useScrollsSideways(code: string) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState<MoreSide | undefined>(undefined);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return setMore(undefined);
      const before = el.scrollLeft > 1;
      const after = el.scrollLeft < max - 1;
      setMore(before && after ? 'ambos' : before ? 'antes' : 'despues');
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(check);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', check);
      observer?.disconnect();
    };
  }, [code]);
  return { ref, more };
}

export function CodeBlock({ code, syntax }: { code: string; syntax: SyntaxId }) {
  const { ref, more } = useScrollsSideways(code);
  return (
    <pre className="code-block" data-more={more}>
      <code ref={ref} tabIndex={more ? 0 : undefined}>
        <Highlighted code={code} syntax={syntax} />
      </code>
    </pre>
  );
}

/**
 * Un bloque de código con su hueco (`___`) lleno con lo que eligió el jugador, marcado para que se vea qué parte puso
 * él. Sin `fill`, el hueco se ve vacío, como en `CodeBlock`. Lo usan las trampas: el código cambia al elegir.
 */
export function SlotCodeBlock({ code, syntax, fill, fillClass }: { code: string; syntax: SyntaxId; fill: string | null; fillClass?: string }) {
  const { ref, more } = useScrollsSideways(code + (fill ?? ''));
  const m = /_{3,}/.exec(code);
  if (!m || fill === null) return <CodeBlock code={code} syntax={syntax} />;
  const before = code.slice(0, m.index);
  const after = code.slice(m.index + m[0].length);
  return (
    <pre className="code-block" data-more={more}>
      <code ref={ref} tabIndex={more ? 0 : undefined}>
        <Highlighted code={before} syntax={syntax} />
        <mark className={`slot-fill${fillClass ? ` ${fillClass}` : ''}`}>
          <Highlighted code={fill} syntax={syntax} />
        </mark>
        <Highlighted code={after} syntax={syntax} />
      </code>
    </pre>
  );
}

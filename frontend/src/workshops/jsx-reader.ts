// El lector de los talleres de React: lee el componente del jugador y dice qué dibuja, sin correrlo. El código no se
// ejecuta como JavaScript (ni `eval`, ni `new Function`, ni un `<script>`): el compilador de TypeScript lo lee como
// árbol (type-checker.ts, `parseJsx`) y un evaluador propio recorre ese árbol con solo lo que le da el paso. Lo que no
// está aquí no existe para el programa: ni `fetch`, ni `window`, ni `document`, ni `localStorage`, ni los prototipos de
// JavaScript (una propiedad se lee solo si es propia, o si es uno de los métodos de esta lista). Un bucle sin fin se
// corta por la cantidad de pasos, antes que el tope del worker.
//
// Lo que dibuja un componente sale como lo escribe `renderToStaticMarkup` de react-dom/server (jsx-reader.test.ts lo
// compara con el de verdad): las pruebas lo leen con `DOMParser` y la vista previa lo muestra en el marco aislado de los
// talleres de HTML. No hay efectos: `dispatch` y los `set…` no se llaman al dibujar, y `useEffect` no corre, como en el
// servidor. Un botón se toca una vez, ya dibujado (`click`): se anota lo que su `onClick` manda, sin volver a dibujar.
//
// Pesa lo que pesa el compilador, así que va en su propio archivo, que el worker de los programas baja la primera vez
// que alguien comprueba un taller de React (games.ts), junto al revisor de tipos.

import type { OutLine } from '../puzzles/codigo/run';
import { parseJsx, ts } from './type-checker';
import type { CallResult, ClickResult, HookUse, Inspect, ReactRender, Seen, StepRun, WValue } from './types';

/** Cuántos pasos da el evaluador antes de cortar: un programa de taller usa unos pocos miles. */
export const STEP_LIMIT = 1_000_000;
/** Cuántas llamadas anidadas: una recursión sin caso base. */
const DEPTH_LIMIT = 120;
/** Cuántas expresiones o bloques, uno dentro de otro, se leen: un programa escrito así no es de un taller. */
const NEST_LIMIT = 400;
/** El texto más largo que se arma (un `+` en un bucle). */
const TEXT_LIMIT = 200_000;
/** Lo más que dibuja un componente, en letras: más que eso congelaría la página al leerlo o mostrarlo. */
export const DRAW_LIMIT = 1_000_000;
/** Cuántos botones de un dibujo se tocan. */
const CLICK_LIMIT = 50;
/** Cuántos valores, uno dentro de otro, se recorren al pasar una lista a texto o a JSON. */
const WALK_LIMIT = 100_000;
const TOO_LONG = `Tu código armó un texto de más de ${TEXT_LIMIT.toLocaleString('es-CL')} caracteres.`;
const TOO_BIG = `Tu código armó un valor demasiado grande: más de ${WALK_LIMIT.toLocaleString('es-CL')} valores, uno dentro de otro.`;

export const LOOP_MESSAGE = `Tu código dio más de ${STEP_LIMIT.toLocaleString('es-CL')} pasos sin terminar. ¿Hay un bucle que nunca se corta?`;

// ── Los valores ──────────────────────────────────────────────────────────────

/** Un objeto del programa: sin prototipo, así `constructor` o `__proto__` no llevan a nada de JavaScript. */
type Obj = { [key: string]: Val };
type Val = undefined | null | boolean | number | string | Val[] | Obj | Fn | Elem;

/** Una función: del programa (un cierre sobre el árbol) o de esta lista (un método, `useReducer`…). */
class Fn {
  constructor(
    readonly name: string,
    readonly params: number,
    readonly invoke: (args: Val[], self: Val, at: ts.Node) => Val,
    /** Lo que cuelga de la función, como `Number.isInteger`. */
    readonly statics: Obj | null = null,
  ) {}
}

const FRAGMENT = Symbol('Fragment');

/** Un elemento de React: lo que devuelve `<li>…</li>`, todavía sin dibujar. */
class Elem {
  constructor(
    readonly type: string | Fn | typeof FRAGMENT,
    readonly props: Obj,
    readonly key: string | null,
  ) {}
}

/** Lo que lanza el programa (`throw`, o un TypeError de aquí): un `try` lo atrapa. */
class Thrown {
  constructor(
    readonly value: Val,
    readonly line: number,
  ) {}
}

/** Lo que corta la lectura entera: algo que no se acepta aquí, o demasiados pasos. Ningún `try` del jugador lo atrapa. */
class Stop extends Error {}

const obj = (): Obj => Object.create(null) as Obj;
const isObj = (v: Val): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Fn) && !(v instanceof Elem);
const own = (o: Obj, key: string) => Object.prototype.hasOwnProperty.call(o, key);
const put = (o: Obj, key: string, value: Val) => {
  Object.defineProperty(o, key, { value, writable: true, enumerable: true, configurable: true });
};

/** Un valor de JSON (de una prueba) como valor del programa: una copia, con objetos sin prototipo. */
function fromJson(v: WValue): Val {
  if (Array.isArray(v)) return v.map(fromJson);
  if (v !== null && typeof v === 'object') {
    const o = obj();
    for (const [k, x] of Object.entries(v)) put(o, k, fromJson(x));
    return o;
  }
  return v;
}

/** Un valor del programa como valor de JSON, o undefined si no lo es (una función, un elemento, `undefined`, NaN…). */
function toJson(v: Val, budget = { left: WALK_LIMIT }, depth = 0): WValue | undefined {
  // Con referencias compartidas (`a.push(a0, a0)` en cada vuelta) el árbol crece el doble por nivel: se cuenta cada valor.
  if (depth > 20 || --budget.left < 0) return undefined;
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : undefined;
  if (Array.isArray(v)) {
    const out: WValue[] = [];
    for (const x of v) {
      const y = toJson(x, budget, depth + 1);
      if (y === undefined) return undefined;
      out.push(y);
    }
    return out;
  }
  if (isObj(v)) {
    const out: { [key: string]: WValue } = {};
    for (const k of Object.keys(v)) {
      const y = toJson(v[k], budget, depth + 1);
      if (y === undefined) return undefined;
      out[k] = y;
    }
    return out;
  }
  return undefined;
}

/**
 * Lo que `JSON.stringify` toma de un valor, como JavaScript: en un objeto, lo que no es JSON (`undefined`, una función)
 * se salta; en una lista queda `null`, igual que NaN. Con tope de valores, y un valor que se contiene a sí mismo corta.
 */
function forJson(v: Val, budget: { left: number }, open = new Set<Val>()): WValue | undefined {
  if (--budget.left < 0) throw new Stop(TOO_BIG);
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === undefined || v instanceof Fn || v instanceof Elem) return undefined;
  if (open.has(v)) throw new Stop('`JSON.stringify` recibió un valor que se contiene a sí mismo: no se puede escribir como JSON.');
  open.add(v);
  try {
    if (Array.isArray(v)) return v.map((x) => forJson(x, budget, open) ?? null);
    const out: { [key: string]: WValue } = {};
    for (const k of Object.keys(v)) {
      const y = forJson(v[k], budget, open);
      if (y !== undefined) out[k] = y;
    }
    return out;
  } finally {
    open.delete(v);
  }
}

function seen(v: Val): Seen {
  if (v instanceof Fn) return { kind: 'function', params: v.params };
  const value = toJson(v);
  if (value !== undefined) return { kind: 'value', value };
  if (v instanceof Elem) return { kind: 'other', type: 'un elemento de React' };
  return { kind: 'other', type: v === undefined ? 'undefined' : typeof v === 'number' ? String(v) : 'objeto' };
}

function typeOf(v: Val): string {
  if (v instanceof Fn) return 'function';
  if (v === null || v instanceof Elem || Array.isArray(v) || isObj(v)) return 'object';
  return typeof v;
}

/** Un valor que no es lista, como texto. */
function scalarText(v: Val): string {
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Fn) return `function ${v.name}() { … }`;
  return '[object Object]';
}

/**
 * Un valor como texto, como `String(v)`, sin llamar a nada del programa. Una lista se recorre con tope: de valores (con
 * referencias compartidas crece el doble por nivel) y de largo, y una lista que se contiene a sí misma se escribe vacía,
 * como en JavaScript. Pasar el tope corta la lectura entera.
 */
function str(v: Val): string {
  return Array.isArray(v) ? joinText(v, ',') : scalarText(v);
}

/** `lista.join(sep)`, con los mismos topes que `str`: las listas de adentro van con comas. */
function joinText(v: Val[], sep: string): string {
  const parts: string[] = [];
  let length = 0;
  let walked = 0;
  const open = new Set<Val[]>();
  const push = (t: string) => {
    length += t.length;
    if (length > TEXT_LIMIT) throw new Stop(TOO_LONG);
    parts.push(t);
  };
  const walk = (list: Val[]) => {
    if (open.has(list) || open.size > 20) return;
    const top = open.size === 0;
    open.add(list);
    list.forEach((x, i) => {
      if (++walked > WALK_LIMIT) throw new Stop(TOO_BIG);
      if (i > 0) push(top ? sep : ',');
      if (Array.isArray(x)) walk(x);
      else if (x !== null && x !== undefined) push(scalarText(x));
    });
    open.delete(list);
  };
  walk(v);
  return parts.join('');
}

function num(v: Val): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null) return 0;
  if (v === undefined) return NaN;
  if (typeof v === 'string') return Number(v);
  if (Array.isArray(v)) return Number(str(v));
  return NaN;
}

/** Lo que JavaScript hace con un objeto antes de sumarlo o compararlo: pasarlo a texto. */
const primitive = (v: Val): Val => (v !== null && typeof v === 'object' ? str(v) : v);

function looseEquals(a: Val, b: Val): boolean {
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  const pa = typeof a === 'object';
  const pb = typeof b === 'object';
  if (pa && pb) return a === b;
  // eslint-disable-next-line eqeqeq
  return (primitive(a) as string | number | boolean) == (primitive(b) as string | number | boolean);
}

/** Lo más largo que se muestra de una línea de la consola. */
const SHOW_LIMIT = 2_000;

/** Cómo se muestra un valor en la consola, como lo muestra el navegador, corto: con tope de valores recorridos. */
function show(v: Val, depth = 0, budget = { left: 500 }): string {
  if (--budget.left < 0) return '…';
  if (typeof v === 'string') return depth === 0 ? v : JSON.stringify(v.length > SHOW_LIMIT ? `${v.slice(0, SHOW_LIMIT)}…` : v);
  if (v instanceof Fn) return `[Function ${v.name || '(anónima)'}]`;
  if (v instanceof Elem) return `<${typeof v.type === 'string' ? v.type : v.type === FRAGMENT ? '' : v.type.name} />`;
  if (depth > 3) return Array.isArray(v) ? '[…]' : isObj(v) ? '{…}' : str(v);
  if (Array.isArray(v)) return `[${v.map((x) => show(x, depth + 1, budget)).join(', ')}]`;
  if (isObj(v)) {
    const keys = Object.keys(v);
    return keys.length === 0 ? '{}' : `{ ${keys.map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${show(v[k], depth + 1, budget)}`).join(', ')} }`;
  }
  return str(v);
}

// ── Las variables ────────────────────────────────────────────────────────────

interface Binding {
  value: Val;
  constant: boolean;
}

class Scope {
  readonly vars = new Map<string, Binding>();
  constructor(readonly parent: Scope | null) {}
  find(name: string): Binding | undefined {
    for (let s: Scope | null = this; s; s = s.parent) {
      const b = s.vars.get(name);
      if (b) return b;
    }
    return undefined;
  }
}

type Completion = { kind: 'normal' } | { kind: 'return'; value: Val } | { kind: 'break'; label?: string } | { kind: 'continue'; label?: string };
const NORMAL: Completion = { kind: 'normal' };

/** Lo que el navegador tiene y aquí no: se dice qué pasa, en vez de un «no existe» a secas. */
const BROWSER = new Set([
  'window', 'document', 'globalThis', 'self', 'top', 'parent', 'frames', 'opener', 'location', 'history', 'navigator', 'fetch',
  'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore', 'alert', 'confirm',
  'prompt', 'open', 'close', 'print', 'postMessage', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'queueMicrotask', 'Worker',
  'importScripts', 'eval', 'Function', 'Reflect', 'Proxy', 'Promise', 'crypto', 'performance', 'structuredClone', 'Date', 'Map', 'Set',
  'WeakMap', 'Symbol', 'RegExp', 'Intl', 'require', 'process', 'module', 'exports',
]);

/** Los hooks que se pueden usar: los de dibujar. Los demás (contexto, transiciones, `use`) no están en estos talleres. */
const HOOKS = ['useState', 'useReducer', 'useMemo', 'useCallback', 'useRef', 'useEffect', 'useLayoutEffect', 'useInsertionEffect'] as const;
type HookName = (typeof HOOKS)[number];

interface Rendering {
  hooks: HookUse[];
}

// ── El evaluador ─────────────────────────────────────────────────────────────

class Reader {
  steps = 0;
  depth = 0;
  nest = 0;
  rendering: Rendering | null = null;
  /** Mientras se toca un botón: lo que mandan `dispatch` y los `set…`, como JSON (null si no lo es). */
  clicking: WValue[] | null = null;
  readonly output: OutLine[] = [];
  readonly globals: Scope;
  readonly react: Obj;

  constructor(readonly file: ts.SourceFile) {
    this.globals = new Scope(null);
    this.react = this.reactApi();
    const g = (name: string, value: Val) => this.globals.vars.set(name, { value, constant: true });
    g('undefined', undefined);
    g('NaN', NaN);
    g('Infinity', Infinity);
    g('Math', this.mathApi());
    g('Object', this.objectApi());
    g('Array', this.arrayApi());
    g('JSON', this.jsonApi());
    g('Number', this.numberApi());
    g('String', this.fn('String', 1, (a) => (a.length === 0 ? '' : str(a[0]))));
    g('Boolean', this.fn('Boolean', 1, (a) => Boolean(a[0])));
    g('parseInt', this.fn('parseInt', 2, (a) => parseInt(str(a[0]), a[1] === undefined ? undefined : num(a[1]))));
    g('parseFloat', this.fn('parseFloat', 1, (a) => parseFloat(str(a[0]))));
    g('isNaN', this.fn('isNaN', 1, (a) => Number.isNaN(num(a[0]))));
    g('console', this.consoleApi());
    g('React', this.react);
    for (const name of ['Error', 'TypeError', 'RangeError']) g(name, this.errorClass(name));
  }

  // ── Ayudas ──

  tick(n = 1) {
    this.steps += n;
    if (this.steps > STEP_LIMIT) throw new Stop(LOOP_MESSAGE);
  }

  line(node: ts.Node): number {
    return this.file.getLineAndCharacterOfPosition(node.getStart(this.file)).line + 1;
  }

  /** Corta la lectura: algo que no se acepta aquí. */
  stop(node: ts.Node, message: string): never {
    throw new Stop(`Línea ${this.line(node)}: ${message}`);
  }

  /** Un error del programa, como los de JavaScript: un `try` lo atrapa. */
  throwError(node: ts.Node, name: string, message: string): never {
    const e = obj();
    put(e, 'name', name);
    put(e, 'message', message);
    throw new Thrown(e, this.line(node));
  }

  snippet(node: ts.Node): string {
    const text = node.getText(this.file).replace(/\s+/g, ' ');
    return text.length > 40 ? `${text.slice(0, 37)}…` : text;
  }

  fn(name: string, params: number, body: (args: Val[], self: Val, at: ts.Node) => Val): Fn {
    return new Fn(name, params, body);
  }

  call(f: Val, args: Val[], self: Val, at: ts.Node, what: string): Val {
    if (!(f instanceof Fn)) this.throwError(at, 'TypeError', `${what} no es una función`);
    this.tick();
    if (args.length > 10_000) this.stop(at, 'una llamada con más de 10.000 argumentos no es de este taller.');
    if (this.depth >= DEPTH_LIMIT) this.stop(at, 'demasiadas llamadas, una dentro de otra. ¿Una función se llama a sí misma sin un caso que la corte?');
    this.depth++;
    try {
      return f.invoke(args, self, at);
    } finally {
      this.depth--;
    }
  }

  text(value: string, at: ts.Node): string {
    if (value.length > TEXT_LIMIT) this.stop(at, `un texto pasó de ${TEXT_LIMIT.toLocaleString('es-CL')} caracteres.`);
    return value;
  }

  // ── El programa ──

  /** Corre el programa de arriba: sus funciones y constantes quedan en `scope`. */
  program(scope: Scope) {
    this.hoist(this.file.statements, scope);
    for (const s of this.file.statements) {
      const c = this.statement(s, scope);
      if (c.kind !== 'normal') this.stop(s, '`return`, `break` o `continue` fuera de una función o de un bucle.');
    }
  }

  /** Las funciones declaradas existen desde el comienzo de su bloque, como en JavaScript. */
  hoist(statements: readonly ts.Statement[], scope: Scope) {
    for (const s of statements) {
      if (ts.isFunctionDeclaration(s) && s.name && s.body) scope.vars.set(s.name.text, { value: this.closure(s, scope), constant: false });
    }
  }

  block(statements: readonly ts.Statement[], scope: Scope): Completion {
    this.hoist(statements, scope);
    for (const s of statements) {
      const c = this.statement(s, scope);
      if (c.kind !== 'normal') return c;
    }
    return NORMAL;
  }

  statement(node: ts.Statement, scope: Scope): Completion {
    this.enter(node);
    try {
      return this.statementIn(node, scope);
    } finally {
      this.nest--;
    }
  }

  /** Una expresión o un bloque más adentro: con demasiados, se corta antes de que se acabe la pila de JavaScript. */
  enter(node: ts.Node) {
    this.tick();
    if (++this.nest > NEST_LIMIT) {
      this.nest = 0;
      this.stop(node, 'hay demasiadas expresiones o bloques, uno dentro de otro.');
    }
  }

  statementIn(node: ts.Statement, scope: Scope): Completion {
    if (ts.isFunctionDeclaration(node)) {
      if (!node.body) this.stop(node, 'a la función le falta su cuerpo.');
      this.noModifiers(node, true);
      return NORMAL;
    }
    if (ts.isVariableStatement(node)) {
      this.noModifiers(node, true);
      this.declare(node.declarationList, scope);
      return NORMAL;
    }
    if (ts.isExpressionStatement(node)) {
      this.expr(node.expression, scope);
      return NORMAL;
    }
    if (ts.isReturnStatement(node)) return { kind: 'return', value: node.expression ? this.expr(node.expression, scope) : undefined };
    if (ts.isIfStatement(node)) {
      if (this.expr(node.expression, scope)) return this.statement(node.thenStatement, new Scope(scope));
      return node.elseStatement ? this.statement(node.elseStatement, new Scope(scope)) : NORMAL;
    }
    if (ts.isBlock(node)) return this.block(node.statements, new Scope(scope));
    if (ts.isEmptyStatement(node)) return NORMAL;
    if (ts.isSwitchStatement(node)) return this.switchStatement(node, scope);
    if (ts.isForOfStatement(node)) return this.forOf(node, scope);
    if (ts.isForStatement(node)) return this.forLoop(node, scope);
    if (ts.isWhileStatement(node) || ts.isDoStatement(node)) return this.whileLoop(node, scope);
    if (ts.isBreakStatement(node)) return { kind: 'break', label: node.label?.text };
    if (ts.isContinueStatement(node)) return { kind: 'continue', label: node.label?.text };
    if (ts.isThrowStatement(node)) throw new Thrown(this.expr(node.expression, scope), this.line(node));
    if (ts.isTryStatement(node)) return this.tryStatement(node, scope);
    if (ts.isImportDeclaration(node)) return this.importDeclaration(node, scope);
    if (ts.isExportAssignment(node)) {
      // `export default Panel;`: el nombre ya está; solo se revisa que exista.
      this.expr(node.expression, scope);
      return NORMAL;
    }
    if (ts.isExportDeclaration(node) && !node.moduleSpecifier) return NORMAL;
    if (ts.isClassDeclaration(node)) this.stop(node, 'aquí los componentes son funciones, no clases: escribe `function Nombre(props) { … }`.');
    if (ts.isForInStatement(node)) this.stop(node, '`for…in` no se usa en este taller: recorre `Object.keys(objeto)` con `for…of`.');
    if (ts.isLabeledStatement(node)) this.stop(node, 'las etiquetas de bucle no se usan en este taller.');
    return this.stop(node, `\`${this.snippet(node)}\` no se puede usar en este taller.`);
  }

  noModifiers(node: ts.FunctionDeclaration | ts.VariableStatement | ts.FunctionExpression | ts.ArrowFunction, exported: boolean) {
    for (const m of node.modifiers ?? []) {
      if (exported && (m.kind === ts.SyntaxKind.ExportKeyword || m.kind === ts.SyntaxKind.DefaultKeyword)) continue;
      if (m.kind === ts.SyntaxKind.AsyncKeyword) this.stop(node, 'las funciones `async` no se usan al dibujar: un componente devuelve lo que dibuja, al tiro.');
      this.stop(node, `\`${m.getText(this.file)}\` no se puede usar en este taller.`);
    }
    if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && node.asteriskToken) this.stop(node, 'las funciones generadoras (`function*`) no se usan en este taller.');
  }

  importDeclaration(node: ts.ImportDeclaration, scope: Scope): Completion {
    const from = ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : '';
    if (from !== 'react') this.stop(node, `aquí solo se importa de \`'react'\`, no de \`'${from}'\`.`);
    const clause = node.importClause;
    if (!clause) return NORMAL;
    if (clause.name) scope.vars.set(clause.name.text, { value: this.react, constant: true });
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) scope.vars.set(bindings.name.text, { value: this.react, constant: true });
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) {
        const name = (el.propertyName ?? el.name).text;
        if (!own(this.react, name)) this.stop(el, `\`${name}\` no está entre lo que se puede importar de React en este taller.`);
        scope.vars.set(el.name.text, { value: this.react[name], constant: true });
      }
    }
    return NORMAL;
  }

  declare(list: ts.VariableDeclarationList, scope: Scope) {
    const constant = (list.flags & ts.NodeFlags.Const) !== 0;
    for (const d of list.declarations) {
      if (!d.initializer && constant) this.stop(d, 'una `const` necesita su valor.');
      this.bind(d.name, d.initializer ? this.named(d.initializer, d.name, scope) : undefined, scope, constant);
    }
  }

  /** Como JavaScript: `const crewReducer = (crew, action) => …` da una función que se llama `crewReducer`. */
  named(init: ts.Expression, name: ts.BindingName, scope: Scope): Val {
    let inner = init;
    while (ts.isParenthesizedExpression(inner)) inner = inner.expression;
    if (ts.isIdentifier(name) && (ts.isArrowFunction(inner) || (ts.isFunctionExpression(inner) && !inner.name))) {
      this.tick();
      return this.closure(inner, scope, name.text);
    }
    return this.expr(init, scope);
  }

  /** Pone nombres a un valor: un nombre, o una desestructuración (`{ name, role = 'x' }`, `[state, dispatch]`). */
  bind(name: ts.BindingName, value: Val, scope: Scope, constant: boolean) {
    this.tick();
    if (ts.isIdentifier(name)) {
      if (scope.vars.has(name.text)) this.stop(name, `\`${name.text}\` ya está declarado aquí.`);
      scope.vars.set(name.text, { value, constant });
      return;
    }
    if (value === null || value === undefined) this.throwError(name, 'TypeError', `no se puede desestructurar ${str(value)}`);
    if (ts.isObjectBindingPattern(name)) {
      const used: string[] = [];
      for (const el of name.elements) {
        if (el.dotDotDotToken) {
          const rest = obj();
          if (isObj(value)) for (const k of Object.keys(value)) if (!used.includes(k)) put(rest, k, value[k]);
          this.bind(el.name, rest, scope, constant);
          continue;
        }
        const keyNode = el.propertyName ?? el.name;
        const key = ts.isIdentifier(keyNode) || ts.isStringLiteral(keyNode) || ts.isNumericLiteral(keyNode) ? keyNode.text : ts.isComputedPropertyName(keyNode) ? str(this.expr(keyNode.expression, scope)) : this.stop(keyNode, 'esta forma de desestructurar no se usa aquí.');
        used.push(key);
        let v = this.get(value, key, el);
        if (v === undefined && el.initializer) v = this.expr(el.initializer, scope);
        this.bind(el.name, v, scope, constant);
      }
      return;
    }
    const items = this.iterate(value, name);
    name.elements.forEach((el, i) => {
      if (ts.isOmittedExpression(el)) return;
      if (el.dotDotDotToken) return this.bind(el.name, items.slice(i), scope, constant);
      let v = items[i];
      if (v === undefined && el.initializer) v = this.expr(el.initializer, scope);
      this.bind(el.name, v, scope, constant);
    });
  }

  iterate(value: Val, at: ts.Node): Val[] {
    if (Array.isArray(value)) {
      this.tick(value.length);
      return [...value];
    }
    if (typeof value === 'string') {
      this.tick(value.length);
      return [...value];
    }
    return this.throwError(at, 'TypeError', `${show(value)} no se puede recorrer`);
  }

  switchStatement(node: ts.SwitchStatement, scope: Scope): Completion {
    const value = this.expr(node.expression, scope);
    const inner = new Scope(scope);
    const clauses = node.caseBlock.clauses;
    let start = clauses.findIndex((c) => ts.isCaseClause(c) && this.expr(c.expression, inner) === value);
    if (start < 0) start = clauses.findIndex((c) => ts.isDefaultClause(c));
    if (start < 0) return NORMAL;
    for (const c of clauses.slice(start)) {
      const r = this.block(c.statements, inner);
      if (r.kind === 'break' && !r.label) return NORMAL;
      if (r.kind !== 'normal') return r;
    }
    return NORMAL;
  }

  /** Lo que hace un bucle con lo que devolvió su cuerpo: seguir, cortar o devolverlo hacia afuera. */
  loopStep(c: Completion): 'next' | 'stop' | Completion {
    if (c.kind === 'normal' || (c.kind === 'continue' && !c.label)) return 'next';
    if (c.kind === 'break' && !c.label) return 'stop';
    return c;
  }

  forOf(node: ts.ForOfStatement, scope: Scope): Completion {
    if (node.awaitModifier) this.stop(node, '`for await` no se usa en este taller.');
    for (const item of this.iterate(this.expr(node.expression, scope), node.expression)) {
      const inner = new Scope(scope);
      const init = node.initializer;
      if (ts.isVariableDeclarationList(init)) this.bind(init.declarations[0].name, item, inner, (init.flags & ts.NodeFlags.Const) !== 0);
      else this.assign(init, item, inner);
      const r = this.loopStep(this.statement(node.statement, inner));
      if (r === 'stop') break;
      if (r !== 'next') return r;
    }
    return NORMAL;
  }

  forLoop(node: ts.ForStatement, scope: Scope): Completion {
    let env = new Scope(scope);
    const init = node.initializer;
    if (init) {
      if (ts.isVariableDeclarationList(init)) this.declare(init, env);
      else this.expr(init, env);
    }
    const perTurn = !!init && ts.isVariableDeclarationList(init) && (init.flags & ts.NodeFlags.Let) !== 0;
    for (;;) {
      this.tick();
      if (node.condition && !this.expr(node.condition, env)) break;
      const r = this.loopStep(this.statement(node.statement, new Scope(env)));
      if (r === 'stop') break;
      if (r !== 'next') return r;
      // Cada vuelta tiene su copia de las variables del `let`, como en JavaScript: un cierre guarda la de su vuelta, y
      // el `i++` cambia la copia de la vuelta siguiente.
      if (perTurn) {
        const next = new Scope(scope);
        for (const [k, b] of env.vars) next.vars.set(k, { ...b });
        env = next;
      }
      if (node.incrementor) this.expr(node.incrementor, env);
    }
    return NORMAL;
  }

  whileLoop(node: ts.WhileStatement | ts.DoStatement, scope: Scope): Completion {
    let first = ts.isDoStatement(node);
    for (;;) {
      this.tick();
      if (!first && !this.expr(node.expression, scope)) break;
      first = false;
      const r = this.loopStep(this.statement(node.statement, new Scope(scope)));
      if (r === 'stop') break;
      if (r !== 'next') return r;
    }
    return NORMAL;
  }

  tryStatement(node: ts.TryStatement, scope: Scope): Completion {
    let result: Completion = NORMAL;
    try {
      result = this.block(node.tryBlock.statements, new Scope(scope));
    } catch (e) {
      if (!(e instanceof Thrown) || !node.catchClause) throw e;
      const inner = new Scope(scope);
      const v = node.catchClause.variableDeclaration;
      if (v) this.bind(v.name, e.value, inner, false);
      result = this.block(node.catchClause.block.statements, inner);
    } finally {
      if (node.finallyBlock) {
        const f = this.block(node.finallyBlock.statements, new Scope(scope));
        if (f.kind !== 'normal') result = f;
      }
    }
    return result;
  }

  // ── Las funciones ──

  closure(node: ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration, scope: Scope, name = ''): Fn {
    if (!ts.isMethodDeclaration(node)) this.noModifiers(node, ts.isFunctionDeclaration(node));
    const fname = node.name && ts.isIdentifier(node.name) ? node.name.text : name;
    // Como `length` en JavaScript: los parámetros antes del primero con valor por omisión o del resto.
    let params = 0;
    for (const p of node.parameters) {
      if (p.initializer || p.dotDotDotToken) break;
      params++;
    }
    const body = node.body;
    if (!body) this.stop(node, 'a la función le falta su cuerpo.');
    const self = new Fn(fname, params, (args) => {
      const inner = new Scope(scope);
      // Una función con nombre se ve a sí misma (recursión), aunque sea una expresión.
      if (ts.isFunctionExpression(node) && node.name) inner.vars.set(node.name.text, { value: self, constant: true });
      node.parameters.forEach((p, i) => {
        let v: Val = p.dotDotDotToken ? args.slice(i) : args[i];
        if (v === undefined && p.initializer) v = this.expr(p.initializer, inner);
        this.bind(p.name, v, inner, false);
      });
      if (!ts.isBlock(body)) return this.expr(body, inner);
      const c = this.block(body.statements, inner);
      return c.kind === 'return' ? c.value : undefined;
    });
    return self;
  }

  // ── Las expresiones ──

  expr(node: ts.Expression, scope: Scope): Val {
    this.enter(node);
    try {
      return this.exprIn(node, scope);
    } finally {
      this.nest--;
    }
  }

  exprIn(node: ts.Expression, scope: Scope): Val {
    switch (node.kind) {
      case ts.SyntaxKind.NumericLiteral:
        return Number((node as ts.NumericLiteral).text);
      case ts.SyntaxKind.StringLiteral:
      case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
        return (node as ts.StringLiteral).text;
      case ts.SyntaxKind.TrueKeyword:
        return true;
      case ts.SyntaxKind.FalseKeyword:
        return false;
      case ts.SyntaxKind.NullKeyword:
        return null;
      case ts.SyntaxKind.Identifier:
        return this.identifier(node as ts.Identifier, scope);
      case ts.SyntaxKind.TemplateExpression: {
        const t = node as ts.TemplateExpression;
        let out = t.head.text;
        for (const span of t.templateSpans) out = this.text(out + str(this.expr(span.expression, scope)) + span.literal.text, span);
        return out;
      }
      case ts.SyntaxKind.ParenthesizedExpression:
        return this.expr((node as ts.ParenthesizedExpression).expression, scope);
      case ts.SyntaxKind.ArrayLiteralExpression:
        return this.arrayLiteral(node as ts.ArrayLiteralExpression, scope);
      case ts.SyntaxKind.ObjectLiteralExpression:
        return this.objectLiteral(node as ts.ObjectLiteralExpression, scope);
      case ts.SyntaxKind.PropertyAccessExpression:
      case ts.SyntaxKind.ElementAccessExpression:
        return this.member(node as ts.PropertyAccessExpression | ts.ElementAccessExpression, scope).value;
      case ts.SyntaxKind.CallExpression:
        return this.callExpression(node as ts.CallExpression, scope);
      case ts.SyntaxKind.NewExpression:
        return this.newExpression(node as ts.NewExpression, scope);
      case ts.SyntaxKind.ArrowFunction:
      case ts.SyntaxKind.FunctionExpression:
        return this.closure(node as ts.ArrowFunction, scope);
      case ts.SyntaxKind.PrefixUnaryExpression:
        return this.prefix(node as ts.PrefixUnaryExpression, scope);
      case ts.SyntaxKind.PostfixUnaryExpression: {
        const p = node as ts.PostfixUnaryExpression;
        const old = num(this.expr(p.operand, scope));
        this.assign(p.operand, p.operator === ts.SyntaxKind.PlusPlusToken ? old + 1 : old - 1, scope);
        return old;
      }
      case ts.SyntaxKind.BinaryExpression:
        return this.binary(node as ts.BinaryExpression, scope);
      case ts.SyntaxKind.ConditionalExpression: {
        const c = node as ts.ConditionalExpression;
        return this.expr(c.condition, scope) ? this.expr(c.whenTrue, scope) : this.expr(c.whenFalse, scope);
      }
      case ts.SyntaxKind.TypeOfExpression: {
        const t = (node as ts.TypeOfExpression).expression;
        // `typeof x` de un nombre que no existe da 'undefined', no un error.
        if (ts.isIdentifier(t) && !scope.find(t.text)) return 'undefined';
        return typeOf(this.expr(t, scope));
      }
      case ts.SyntaxKind.VoidExpression:
        this.expr((node as ts.VoidExpression).expression, scope);
        return undefined;
      case ts.SyntaxKind.DeleteExpression: {
        const target = (node as ts.DeleteExpression).expression;
        if (!ts.isPropertyAccessExpression(target) && !ts.isElementAccessExpression(target)) return true;
        const { base, key } = this.member(target, scope);
        if (isObj(base)) delete base[key];
        return true;
      }
      case ts.SyntaxKind.AsExpression:
      case ts.SyntaxKind.NonNullExpression:
      case ts.SyntaxKind.SatisfiesExpression:
      case ts.SyntaxKind.TypeAssertionExpression:
        return this.expr((node as ts.AsExpression).expression, scope);
      case ts.SyntaxKind.JsxElement:
      case ts.SyntaxKind.JsxSelfClosingElement:
      case ts.SyntaxKind.JsxFragment:
        return this.jsx(node as ts.JsxElement, scope);
      case ts.SyntaxKind.ThisKeyword:
        return this.stop(node, '`this` no se usa en estos componentes: lo que recibe un componente llega en sus props.');
      case ts.SyntaxKind.RegularExpressionLiteral:
        return this.stop(node, 'las expresiones regulares no se usan en este taller.');
      case ts.SyntaxKind.AwaitExpression:
        return this.stop(node, '`await` no se usa al dibujar: un componente devuelve lo que dibuja, al tiro.');
      case ts.SyntaxKind.ClassExpression:
        return this.stop(node, 'aquí los componentes son funciones, no clases.');
      case ts.SyntaxKind.BigIntLiteral:
        return this.stop(node, 'los `BigInt` no se usan en este taller.');
      case ts.SyntaxKind.TaggedTemplateExpression:
        return this.stop(node, 'las plantillas con etiqueta no se usan en este taller.');
      default:
        return this.stop(node, `\`${this.snippet(node)}\` no se puede usar en este taller.`);
    }
  }

  identifier(node: ts.Identifier, scope: Scope): Val {
    const b = scope.find(node.text);
    if (b) return b.value;
    if (BROWSER.has(node.text)) {
      this.stop(node, `\`${node.text}\` no existe aquí: tu componente se lee y se dibuja a texto, no corre en el navegador. Dibuja con lo que llega en sus props.`);
    }
    if ((HOOKS as readonly string[]).includes(node.text) || node.text === 'Fragment') {
      return this.throwError(node, 'ReferenceError', `${node.text} no está definido: impórtalo de React, con \`import { ${node.text} } from 'react';\``);
    }
    return this.throwError(node, 'ReferenceError', `${node.text} no está definido`);
  }

  arrayLiteral(node: ts.ArrayLiteralExpression, scope: Scope): Val[] {
    const out: Val[] = [];
    for (const el of node.elements) {
      if (ts.isSpreadElement(el)) for (const x of this.iterate(this.expr(el.expression, scope), el)) out.push(x);
      else if (ts.isOmittedExpression(el)) out.push(undefined);
      else out.push(this.expr(el, scope));
    }
    return out;
  }

  propertyName(name: ts.PropertyName, scope: Scope): string {
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) return ts.isNumericLiteral(name) ? String(Number(name.text)) : name.text;
    if (ts.isComputedPropertyName(name)) return str(this.expr(name.expression, scope));
    return this.stop(name, 'esta forma de nombrar una propiedad no se usa aquí.');
  }

  objectLiteral(node: ts.ObjectLiteralExpression, scope: Scope): Obj {
    const o = obj();
    for (const p of node.properties) {
      this.tick();
      if (ts.isPropertyAssignment(p)) put(o, this.propertyName(p.name, scope), this.expr(p.initializer, scope));
      else if (ts.isShorthandPropertyAssignment(p)) put(o, p.name.text, this.identifier(p.name, scope));
      else if (ts.isSpreadAssignment(p)) {
        const v = this.expr(p.expression, scope);
        if (isObj(v)) for (const k of Object.keys(v)) put(o, k, v[k]);
        else if (Array.isArray(v)) v.forEach((x, i) => put(o, String(i), x));
        else if (typeof v === 'string') [...v].forEach((x, i) => put(o, String(i), x));
        this.tick(isObj(v) ? Object.keys(v).length : Array.isArray(v) ? v.length : 0);
      } else if (ts.isMethodDeclaration(p)) {
        const name = this.propertyName(p.name, scope);
        put(o, name, this.closure(p, scope, name));
      } else this.stop(p, 'los `get` y `set` no se usan en este taller.');
    }
    return o;
  }

  /** Lee `base[key]`: una propiedad propia, el largo, o uno de los métodos de esta lista. Nada más de JavaScript. */
  get(base: Val, key: string, at: ts.Node): Val {
    this.tick();
    if (base === null || base === undefined) return this.throwError(at, 'TypeError', `no se puede leer «${key}» de ${str(base)}`);
    if (Array.isArray(base)) {
      if (key === 'length') return base.length;
      if (/^(0|[1-9]\d*)$/.test(key)) return base[Number(key)];
      return ARRAY_METHODS.has(key) ? this.arrayMethod(base, key) : undefined;
    }
    if (typeof base === 'string') {
      if (key === 'length') return base.length;
      if (/^(0|[1-9]\d*)$/.test(key)) return base[Number(key)];
      return STRING_METHODS.has(key) ? this.stringMethod(base, key) : undefined;
    }
    if (typeof base === 'number') return key === 'toFixed' || key === 'toString' ? this.numberMethod(base, key) : undefined;
    if (base instanceof Fn) return key === 'name' ? base.name : key === 'length' ? base.params : base.statics && own(base.statics, key) ? base.statics[key] : undefined;
    if (base instanceof Elem) {
      if (key === 'props') return base.props;
      if (key === 'key') return base.key;
      return key === 'type' ? (typeof base.type === 'string' || base.type instanceof Fn ? base.type : undefined) : undefined;
    }
    if (isObj(base)) return own(base, key) ? base[key] : undefined;
    return undefined;
  }

  member(node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope): { base: Val; key: string; value: Val; skipped: boolean } {
    const base = this.expr(node.expression, scope);
    if (node.questionDotToken && (base === null || base === undefined)) return { base, key: '', value: undefined, skipped: true };
    if (ts.isPropertyAccessExpression(node) && ts.isPrivateIdentifier(node.name)) this.stop(node, 'los campos privados no se usan en este taller.');
    const key = ts.isPropertyAccessExpression(node) ? node.name.text : str(this.expr(node.argumentExpression, scope));
    return { base, key, value: this.get(base, key, node), skipped: false };
  }

  callExpression(node: ts.CallExpression, scope: Scope): Val {
    if (node.expression.kind === ts.SyntaxKind.SuperKeyword || node.expression.kind === ts.SyntaxKind.ImportKeyword) this.stop(node, `\`${this.snippet(node)}\` no se puede usar en este taller.`);
    let f: Val;
    let self: Val;
    let what: string;
    const callee = node.expression;
    if (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) {
      const m = this.member(callee, scope);
      if (m.skipped) return undefined;
      f = m.value;
      self = m.base;
      what = this.snippet(callee);
    } else {
      f = this.expr(callee, scope);
      self = undefined;
      what = this.snippet(callee);
    }
    if (node.questionDotToken && (f === null || f === undefined)) return undefined;
    const args: Val[] = [];
    for (const a of node.arguments) {
      if (ts.isSpreadElement(a)) for (const x of this.iterate(this.expr(a.expression, scope), a)) args.push(x);
      else args.push(this.expr(a, scope));
    }
    return this.call(f, args, self, node, what);
  }

  newExpression(node: ts.NewExpression, scope: Scope): Val {
    const name = ts.isIdentifier(node.expression) ? node.expression.text : '';
    if (!['Error', 'TypeError', 'RangeError'].includes(name) || scope.find(name)?.value !== this.globals.vars.get(name)?.value) {
      this.stop(node, `\`new ${name || '…'}\` no se usa en este taller: arma los datos con objetos \`{ … }\` y listas \`[ … ]\`.`);
    }
    const args = (node.arguments ?? []).map((a) => this.expr(a, scope));
    return this.call(this.globals.vars.get(name)!.value, args, undefined, node, name);
  }

  prefix(node: ts.PrefixUnaryExpression, scope: Scope): Val {
    switch (node.operator) {
      case ts.SyntaxKind.ExclamationToken:
        return !this.expr(node.operand, scope);
      case ts.SyntaxKind.MinusToken:
        return -num(this.expr(node.operand, scope));
      case ts.SyntaxKind.PlusToken:
        return num(this.expr(node.operand, scope));
      case ts.SyntaxKind.TildeToken:
        return ~num(this.expr(node.operand, scope));
      default: {
        const v = num(this.expr(node.operand, scope)) + (node.operator === ts.SyntaxKind.PlusPlusToken ? 1 : -1);
        this.assign(node.operand, v, scope);
        return v;
      }
    }
  }

  /** Guarda un valor en un nombre o en una propiedad (`x = …`, `state.crew = …`, `lista[0] = …`). */
  assign(target: ts.Expression, value: Val, scope: Scope): void {
    this.tick();
    if (ts.isParenthesizedExpression(target)) return this.assign(target.expression, value, scope);
    if (ts.isIdentifier(target)) {
      const b = scope.find(target.text);
      if (!b) return this.throwError(target, 'ReferenceError', `${target.text} no está definido`);
      if (b.constant) return this.throwError(target, 'TypeError', `\`${target.text}\` es una constante: no se le puede asignar otro valor`);
      b.value = value;
      return;
    }
    if (ts.isPropertyAccessExpression(target) || ts.isElementAccessExpression(target)) {
      const base = this.expr(target.expression, scope);
      const key = ts.isPropertyAccessExpression(target) ? target.name.text : str(this.expr(target.argumentExpression, scope));
      if (base === null || base === undefined) return this.throwError(target, 'TypeError', `no se puede guardar «${key}» en ${str(base)}`);
      if (Array.isArray(base)) {
        if (key === 'length') {
          const n = num(value);
          if (!Number.isInteger(n) || n < 0 || n > base.length) this.throwError(target, 'RangeError', 'ese largo no vale aquí');
          base.length = n;
          return;
        }
        if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) > base.length) return this.stop(target, 'en una lista solo se guarda en una posición que ya existe, o justo al final.');
        base[Number(key)] = value;
        return;
      }
      if (isObj(base)) return put(base, key, value);
      if (base instanceof Elem) return this.throwError(target, 'TypeError', 'las props de un elemento no se cambian');
      return this.throwError(target, 'TypeError', `no se puede guardar «${key}» en ${typeOf(base)}`);
    }
    if (ts.isObjectLiteralExpression(target) || ts.isArrayLiteralExpression(target)) this.stop(target, 'desestructura en una declaración: `const [a, b] = …`.');
    this.stop(target, `a \`${this.snippet(target)}\` no se le puede asignar.`);
  }

  binary(node: ts.BinaryExpression, scope: Scope): Val {
    const op = node.operatorToken.kind;
    const K = ts.SyntaxKind;
    if (op === K.EqualsToken) {
      const v = this.expr(node.right, scope);
      this.assign(node.left, v, scope);
      return v;
    }
    if (op === K.AmpersandAmpersandToken) {
      const l = this.expr(node.left, scope);
      return l ? this.expr(node.right, scope) : l;
    }
    if (op === K.BarBarToken) {
      const l = this.expr(node.left, scope);
      return l ? l : this.expr(node.right, scope);
    }
    if (op === K.QuestionQuestionToken) {
      const l = this.expr(node.left, scope);
      return l === null || l === undefined ? this.expr(node.right, scope) : l;
    }
    if (op === K.AmpersandAmpersandEqualsToken || op === K.BarBarEqualsToken || op === K.QuestionQuestionEqualsToken) {
      const l = this.expr(node.left, scope);
      const go = op === K.AmpersandAmpersandEqualsToken ? !!l : op === K.BarBarEqualsToken ? !l : l === null || l === undefined;
      if (!go) return l;
      const v = this.expr(node.right, scope);
      this.assign(node.left, v, scope);
      return v;
    }
    if (op === K.CommaToken) {
      this.expr(node.left, scope);
      return this.expr(node.right, scope);
    }
    const compound: Partial<Record<ts.SyntaxKind, ts.SyntaxKind>> = {
      [K.PlusEqualsToken]: K.PlusToken,
      [K.MinusEqualsToken]: K.MinusToken,
      [K.AsteriskEqualsToken]: K.AsteriskToken,
      [K.SlashEqualsToken]: K.SlashToken,
      [K.PercentEqualsToken]: K.PercentToken,
      [K.AsteriskAsteriskEqualsToken]: K.AsteriskAsteriskToken,
    };
    const base = compound[op];
    if (base !== undefined) {
      const v = this.operate(base, this.expr(node.left, scope), this.expr(node.right, scope), node);
      this.assign(node.left, v, scope);
      return v;
    }
    if (op === K.InKeyword) {
      const key = str(this.expr(node.left, scope));
      const o = this.expr(node.right, scope);
      if (isObj(o)) return own(o, key);
      if (Array.isArray(o)) return key === 'length' || (/^(0|[1-9]\d*)$/.test(key) && Number(key) < o.length);
      return this.throwError(node, 'TypeError', `no se puede usar «in» con ${show(o)}`);
    }
    if (op === K.InstanceOfKeyword) this.stop(node, '`instanceof` no se usa en este taller.');
    return this.operate(op, this.expr(node.left, scope), this.expr(node.right, scope), node);
  }

  operate(op: ts.SyntaxKind, l: Val, r: Val, at: ts.Node): Val {
    const K = ts.SyntaxKind;
    switch (op) {
      case K.PlusToken: {
        const a = primitive(l);
        const b = primitive(r);
        if (typeof a === 'string' || typeof b === 'string') return this.text(str(a) + str(b), at);
        return num(a) + num(b);
      }
      case K.MinusToken:
        return num(l) - num(r);
      case K.AsteriskToken:
        return num(l) * num(r);
      case K.SlashToken:
        return num(l) / num(r);
      case K.PercentToken:
        return num(l) % num(r);
      case K.AsteriskAsteriskToken:
        return num(l) ** num(r);
      case K.EqualsEqualsEqualsToken:
        return l === r;
      case K.ExclamationEqualsEqualsToken:
        return l !== r;
      case K.EqualsEqualsToken:
        return looseEquals(l, r);
      case K.ExclamationEqualsToken:
        return !looseEquals(l, r);
      case K.LessThanToken:
      case K.GreaterThanToken:
      case K.LessThanEqualsToken:
      case K.GreaterThanEqualsToken: {
        const a = primitive(l);
        const b = primitive(r);
        const [x, y] = typeof a === 'string' && typeof b === 'string' ? [a, b] : [num(a), num(b)];
        if (op === K.LessThanToken) return x < y;
        if (op === K.GreaterThanToken) return x > y;
        if (op === K.LessThanEqualsToken) return x <= y;
        return x >= y;
      }
      case K.AmpersandToken:
        return num(l) & num(r);
      case K.BarToken:
        return num(l) | num(r);
      case K.CaretToken:
        return num(l) ^ num(r);
      case K.LessThanLessThanToken:
        return num(l) << num(r);
      case K.GreaterThanGreaterThanToken:
        return num(l) >> num(r);
      case K.GreaterThanGreaterThanGreaterThanToken:
        return num(l) >>> num(r);
      default:
        return this.stop(at, `\`${this.snippet(at)}\` no se puede usar en este taller.`);
    }
  }

  // ── JSX ──

  jsx(node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment, scope: Scope): Elem {
    if (ts.isJsxFragment(node)) return this.element(FRAGMENT, obj(), null, this.jsxChildren(node.children, scope), node);
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    const type = this.tagType(opening.tagName, scope);
    const props = obj();
    let key: string | null = null;
    for (const a of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(a)) {
        const v = this.expr(a.expression, scope);
        if (isObj(v)) {
          for (const k of Object.keys(v)) {
            if (k === 'key') key = v[k] === null || v[k] === undefined ? key : str(v[k]);
            else put(props, k, v[k]);
          }
        }
        continue;
      }
      const name = ts.isIdentifier(a.name) ? a.name.text : `${a.name.namespace.text}:${a.name.name.text}`;
      let value: Val = true;
      if (a.initializer) {
        if (ts.isStringLiteral(a.initializer)) value = decodeEntities(a.initializer.text);
        else if (ts.isJsxExpression(a.initializer)) value = a.initializer.expression ? this.expr(a.initializer.expression, scope) : this.stop(a, `a \`${name}\` le falta el valor entre las llaves.`);
        else value = this.jsx(a.initializer as ts.JsxElement, scope);
      }
      if (name === 'key') key = value === null || value === undefined ? null : str(value);
      else put(props, name, value);
    }
    const children = ts.isJsxElement(node) ? this.jsxChildren(node.children, scope) : [];
    return this.element(type, props, key, children, node);
  }

  tagType(tag: ts.JsxTagNameExpression, scope: Scope): string | Fn | typeof FRAGMENT {
    // Como el compilador de JSX: una etiqueta que empieza en minúscula (o con un guion) es del navegador; las demás,
    // un componente, que se busca como cualquier nombre.
    if (ts.isIdentifier(tag)) {
      const name = tag.text;
      if (/^[a-z]/.test(name) || name.includes('-')) return name;
      return this.componentType(this.identifier(tag, scope), tag);
    }
    if (ts.isJsxNamespacedName(tag)) return `${tag.namespace.text}:${tag.name.text}`;
    if (ts.isPropertyAccessExpression(tag)) return this.componentType(this.expr(tag, scope), tag);
    return this.stop(tag, `\`<${this.snippet(tag)}>\` no se puede usar en este taller.`);
  }

  componentType(v: Val, at: ts.Node): Fn | typeof FRAGMENT {
    if (v === this.react.Fragment || v === this.react.StrictMode) return FRAGMENT;
    if (v instanceof Fn) return v;
    return this.throwError(at, 'TypeError', `\`<${this.snippet(at)}>\` no es un componente: es ${show(v)}. Un componente es una función que devuelve lo que dibuja`);
  }

  jsxChildren(children: ts.NodeArray<ts.JsxChild>, scope: Scope): Val[] {
    const out: Val[] = [];
    for (const c of children) {
      this.tick();
      if (ts.isJsxText(c)) {
        const text = cleanJsxText(decodeEntities(c.text));
        if (text !== null) out.push(text);
      } else if (ts.isJsxExpression(c)) {
        if (c.dotDotDotToken) this.stop(c, '`{...hijos}` no se usa aquí: pon la lista entre llaves, `{lista}`.');
        if (c.expression) out.push(this.expr(c.expression, scope));
      } else out.push(this.jsx(c, scope));
    }
    return out;
  }

  /** Arma un elemento como `createElement`: los hijos escritos en el JSX van juntos en una lista que no pide `key`. */
  element(type: string | Fn | typeof FRAGMENT, props: Obj, key: string | null, children: Val[], _at: ts.Node): Elem {
    if (children.length === 1) put(props, 'children', children[0]);
    else if (children.length > 1) {
      STATIC.add(children);
      put(props, 'children', children);
    }
    return new Elem(type, props, key);
  }

  // ── Lo de React ──

  hook(name: HookName, at: ts.Node): Rendering {
    if (!this.rendering) this.stop(at, `\`${name}\` se llama dentro de un componente, mientras se dibuja: no fuera de él.`);
    return this.rendering;
  }

  /** El `set…` de `useState` o el `dispatch` de `useReducer`: no se llaman al dibujar; al tocar un botón, se anota qué mandan. */
  setter(name: string): Fn {
    return this.fn(name, 1, (args, _self, at) => {
      if (this.rendering) {
        this.stop(at, `llamaste a \`${name}\` mientras se dibujaba el componente, y eso lo vuelve a dibujar sin fin. Si es para un botón, pásale una función: \`onClick={() => ${name}(…)}\`.`);
      }
      if (this.clicking && this.clicking.length < 100) this.clicking.push(toJson(args[0]) ?? null);
      return undefined;
    });
  }

  reactApi(): Obj {
    const r = obj();
    put(r, 'Fragment', this.fn('Fragment', 1, () => null));
    put(r, 'StrictMode', this.fn('StrictMode', 1, () => null));
    put(
      r,
      'useState',
      this.fn('useState', 1, (a, _s, at) => {
        this.hook('useState', at).hooks.push({ name: 'useState' });
        const first = a[0] instanceof Fn ? this.call(a[0], [], undefined, at, 'el valor inicial') : a[0];
        return [first, this.setter('setState')];
      }),
    );
    put(
      r,
      'useReducer',
      this.fn('useReducer', 2, (a, _s, at) => {
        const reducer = a[0];
        if (!(reducer instanceof Fn)) this.throwError(at, 'TypeError', 'el primer argumento de useReducer es el reductor: una función');
        this.hook('useReducer', at).hooks.push({ name: 'useReducer', reducer: reducer.name });
        const first = a.length > 2 && a[2] !== undefined ? this.call(a[2], [a[1]], undefined, at, 'el tercer argumento de useReducer') : a[1];
        return [first, this.setter('dispatch')];
      }),
    );
    put(
      r,
      'useMemo',
      this.fn('useMemo', 2, (a, _s, at) => {
        this.hook('useMemo', at).hooks.push({ name: 'useMemo' });
        return this.call(a[0], [], undefined, at, 'el primer argumento de useMemo');
      }),
    );
    put(
      r,
      'useCallback',
      this.fn('useCallback', 2, (a, _s, at) => {
        this.hook('useCallback', at).hooks.push({ name: 'useCallback' });
        return a[0];
      }),
    );
    put(
      r,
      'useRef',
      this.fn('useRef', 1, (a, _s, at) => {
        this.hook('useRef', at).hooks.push({ name: 'useRef' });
        const ref = obj();
        put(ref, 'current', a[0]);
        return ref;
      }),
    );
    for (const name of ['useEffect', 'useLayoutEffect', 'useInsertionEffect'] as const) {
      // Como en el servidor: el efecto no corre al dibujar.
      put(
        r,
        name,
        this.fn(name, 2, (_a, _s, at) => {
          this.hook(name, at).hooks.push({ name });
          return undefined;
        }),
      );
    }
    put(r, 'memo', this.fn('memo', 1, (a) => a[0]));
    put(
      r,
      'createElement',
      this.fn('createElement', 2, (a, _s, at) => {
        const [type, config, ...children] = a;
        const t = typeof type === 'string' ? type : this.componentType(type, at);
        const props = obj();
        let key: string | null = null;
        if (isObj(config)) {
          for (const k of Object.keys(config)) {
            if (k === 'key') key = config[k] === null || config[k] === undefined ? null : str(config[k]);
            else if (k !== 'ref') put(props, k, config[k]);
          }
        }
        return this.element(t, props, key, children, at);
      }),
    );
    return r;
  }

  mathApi(): Obj {
    const m = obj();
    const one = (name: string, f: (x: number) => number) => put(m, name, this.fn(name, 1, (a) => f(num(a[0]))));
    one('round', Math.round);
    one('floor', Math.floor);
    one('ceil', Math.ceil);
    one('abs', Math.abs);
    one('trunc', Math.trunc);
    one('sign', Math.sign);
    one('sqrt', Math.sqrt);
    put(m, 'pow', this.fn('pow', 2, (a) => num(a[0]) ** num(a[1])));
    put(m, 'max', this.fn('max', 2, (a) => a.reduce<number>((best, x) => Math.max(best, num(x)), -Infinity)));
    put(m, 'min', this.fn('min', 2, (a) => a.reduce<number>((best, x) => Math.min(best, num(x)), Infinity)));
    put(m, 'PI', Math.PI);
    put(
      m,
      'random',
      this.fn('random', 0, (_a, _s, at) => this.stop(at, '`Math.random` no se usa aquí: un componente dibuja lo mismo cada vez que recibe lo mismo.')),
    );
    return m;
  }

  objectApi(): Obj {
    const o = obj();
    const need = (v: Val, at: ts.Node): Obj | Val[] => (isObj(v) || Array.isArray(v) ? v : this.throwError(at, 'TypeError', `${show(v)} no es un objeto`));
    const keysOf = (v: Obj | Val[]) => (Array.isArray(v) ? v.map((_, i) => String(i)) : Object.keys(v));
    put(o, 'keys', this.fn('keys', 1, (a, _s, at) => keysOf(need(a[0], at))));
    put(
      o,
      'values',
      this.fn('values', 1, (a, _s, at) => {
        const v = need(a[0], at);
        return Array.isArray(v) ? [...v] : Object.keys(v).map((k) => v[k]);
      }),
    );
    put(
      o,
      'entries',
      this.fn('entries', 1, (a, _s, at) => {
        const v = need(a[0], at);
        return keysOf(v).map((k) => [k, Array.isArray(v) ? v[Number(k)] : v[k]]);
      }),
    );
    put(
      o,
      'fromEntries',
      this.fn('fromEntries', 1, (a, _s, at) => {
        const out = obj();
        for (const pair of this.iterate(a[0], at)) {
          if (!Array.isArray(pair)) this.throwError(at, 'TypeError', 'cada entrada es un par `[clave, valor]`');
          put(out, str(pair[0]), pair[1]);
        }
        return out;
      }),
    );
    put(
      o,
      'assign',
      this.fn('assign', 2, (a, _s, at) => {
        const target = a[0];
        if (!isObj(target)) return this.throwError(at, 'TypeError', 'Object.assign necesita un objeto');
        for (const src of a.slice(1)) if (isObj(src)) for (const k of Object.keys(src)) put(target, k, src[k]);
        return target;
      }),
    );
    put(o, 'freeze', this.fn('freeze', 1, (a) => a[0]));
    return o;
  }

  arrayApi(): Obj {
    const o = obj();
    put(o, 'isArray', this.fn('isArray', 1, (a) => Array.isArray(a[0])));
    put(
      o,
      'from',
      this.fn('from', 1, (a, _s, at) => {
        let items: Val[];
        if (isObj(a[0]) && typeof a[0].length === 'number') {
          const n = a[0].length;
          if (!Number.isInteger(n) || n < 0 || n > 100_000) return this.throwError(at, 'RangeError', 'ese largo no vale aquí');
          this.tick(n);
          items = Array.from({ length: n }, () => undefined);
        } else items = this.iterate(a[0], at);
        const f = a[1];
        return f === undefined ? items : items.map((x, i) => this.call(f, [x, i], undefined, at, 'el segundo argumento de Array.from'));
      }),
    );
    return o;
  }

  jsonApi(): Obj {
    const o = obj();
    put(
      o,
      'stringify',
      this.fn('stringify', 1, (a, _s, at) => {
        const v = forJson(a[0], { left: WALK_LIMIT });
        if (v === undefined) return undefined;
        const space = typeof a[2] === 'number' ? Math.min(10, Math.max(0, a[2])) : typeof a[2] === 'string' ? a[2].slice(0, 10) : undefined;
        return this.text(JSON.stringify(v, null, space), at);
      }),
    );
    put(
      o,
      'parse',
      this.fn('parse', 1, (a, _s, at) => {
        try {
          return fromJson(JSON.parse(str(a[0])) as WValue);
        } catch {
          return this.throwError(at, 'SyntaxError', 'ese texto no es JSON');
        }
      }),
    );
    return o;
  }

  numberApi(): Fn {
    const statics = obj();
    put(statics, 'isInteger', this.fn('isInteger', 1, (a) => Number.isInteger(a[0])));
    put(statics, 'isFinite', this.fn('isFinite', 1, (a) => Number.isFinite(a[0])));
    put(statics, 'isNaN', this.fn('isNaN', 1, (a) => Number.isNaN(a[0])));
    return new Fn('Number', 1, (a) => (a.length === 0 ? 0 : num(a[0])), statics);
  }

  consoleApi(): Obj {
    const c = obj();
    for (const name of ['log', 'info', 'warn', 'error']) {
      put(
        c,
        name,
        this.fn(name, 0, (a) => {
          const budget = { left: 500 };
          const text = a.map((x) => show(x, 0, budget)).join(' ');
          this.output.push({ kind: name === 'log' || name === 'info' ? 'out' : 'err', text: text.length > SHOW_LIMIT ? `${text.slice(0, SHOW_LIMIT)}…` : text });
          if (this.output.length > 200) this.output.splice(0, this.output.length - 200);
          return undefined;
        }),
      );
    }
    return c;
  }

  errorClass(name: string): Fn {
    return this.fn(name, 1, (a) => {
      const e = obj();
      put(e, 'name', name);
      put(e, 'message', a[0] === undefined ? '' : str(a[0]));
      return e;
    });
  }

  numberMethod(n: number, key: string): Fn {
    if (key === 'toString') {
      return this.fn('toString', 1, (a, _s, at) => {
        const radix = a[0] === undefined ? 10 : num(a[0]);
        if (!Number.isInteger(radix) || radix < 2 || radix > 36) return this.throwError(at, 'RangeError', 'toString recibe una base de 2 a 36');
        return n.toString(radix);
      });
    }
    return this.fn('toFixed', 1, (a, _s, at) => {
      const digits = a[0] === undefined ? 0 : num(a[0]);
      if (!Number.isInteger(digits) || digits < 0 || digits > 20) return this.throwError(at, 'RangeError', 'toFixed recibe de 0 a 20 decimales');
      return n.toFixed(digits);
    });
  }

  stringMethod(s: string, key: string): Fn {
    const S = (name: string, params: number, f: (a: Val[], at: ts.Node) => Val) => this.fn(name, params, (a, _self, at) => f(a, at));
    switch (key) {
      case 'toUpperCase':
        return S(key, 0, () => s.toUpperCase());
      case 'toLowerCase':
        return S(key, 0, () => s.toLowerCase());
      case 'trim':
        return S(key, 0, () => s.trim());
      case 'trimStart':
        return S(key, 0, () => s.trimStart());
      case 'trimEnd':
        return S(key, 0, () => s.trimEnd());
      case 'includes':
        return S(key, 1, (a) => s.includes(str(a[0])));
      case 'startsWith':
        return S(key, 1, (a) => s.startsWith(str(a[0])));
      case 'endsWith':
        return S(key, 1, (a) => s.endsWith(str(a[0])));
      case 'indexOf':
        return S(key, 1, (a) => s.indexOf(str(a[0])));
      case 'slice':
        return S(key, 2, (a) => s.slice(a[0] === undefined ? undefined : num(a[0]), a[1] === undefined ? undefined : num(a[1])));
      case 'substring':
        return S(key, 2, (a) => s.substring(num(a[0]), a[1] === undefined ? undefined : num(a[1])));
      case 'at':
        return S(key, 1, (a) => s.at(num(a[0])));
      case 'charAt':
        return S(key, 1, (a) => s.charAt(num(a[0])));
      case 'split':
        return S(key, 1, (a, at) => {
          if (a[0] !== undefined && typeof a[0] !== 'string') this.stop(at, '`split` recibe aquí un texto, como `split(", ")`.');
          this.tick(s.length);
          return a[0] === undefined ? [s] : s.split(a[0]);
        });
      case 'replace':
      case 'replaceAll':
        return S(key, 2, (a, at) => {
          if (typeof a[0] !== 'string' || typeof a[1] !== 'string') this.stop(at, `\`${key}\` recibe aquí dos textos, como \`${key}("-", " ")\`.`);
          // Sin los `$&` y compañía: se reemplaza por el texto tal cual.
          const to = a[1];
          return this.text(key === 'replace' ? s.replace(a[0], () => to) : s.replaceAll(a[0], () => to), at);
        });
      case 'padStart':
      case 'padEnd':
        return S(key, 2, (a, at) => {
          const n = num(a[0]);
          if (n > TEXT_LIMIT) this.stop(at, 'ese texto sería demasiado largo.');
          const fill = a[1] === undefined ? ' ' : str(a[1]);
          return key === 'padStart' ? s.padStart(n, fill) : s.padEnd(n, fill);
        });
      case 'repeat':
        return S(key, 1, (a, at) => {
          const n = num(a[0]);
          if (!(n >= 0) || n === Infinity) return this.throwError(at, 'RangeError', 'repeat recibe un número positivo');
          if (s.length * n > TEXT_LIMIT) this.stop(at, 'ese texto sería demasiado largo.');
          return s.repeat(n);
        });
      case 'concat':
        return S(key, 1, (a, at) => this.text(s + a.map((x) => str(x)).join(''), at));
      case 'localeCompare':
        return S(key, 1, (a) => s.localeCompare(str(a[0]), 'es'));
      default:
        return S(key, 0, () => undefined);
    }
  }

  arrayMethod(arr: Val[], key: string): Fn {
    const A = (name: string, params: number, f: (a: Val[], at: ts.Node) => Val) => this.fn(name, params, (a, _self, at) => f(a, at));
    /** Llama a la función que recibe un método (`map`, `filter`…) con el elemento, su posición y la lista. */
    const each = (f: Val, at: ts.Node) => (x: Val, i: number) => this.call(f, [x, i, arr], undefined, at, `lo que recibe \`${key}\``);
    switch (key) {
      case 'map':
        return A(key, 1, (a, at) => arr.map(each(a[0], at)));
      case 'filter':
        return A(key, 1, (a, at) => arr.filter((x, i) => !!each(a[0], at)(x, i)));
      case 'find':
        return A(key, 1, (a, at) => arr.find((x, i) => !!each(a[0], at)(x, i)));
      case 'findIndex':
        return A(key, 1, (a, at) => arr.findIndex((x, i) => !!each(a[0], at)(x, i)));
      case 'findLast':
        return A(key, 1, (a, at) => arr.findLast((x, i) => !!each(a[0], at)(x, i)));
      case 'some':
        return A(key, 1, (a, at) => arr.some((x, i) => !!each(a[0], at)(x, i)));
      case 'every':
        return A(key, 1, (a, at) => arr.every((x, i) => !!each(a[0], at)(x, i)));
      case 'forEach':
        return A(key, 1, (a, at) => {
          arr.forEach((x, i) => each(a[0], at)(x, i));
          return undefined;
        });
      case 'flatMap':
        return A(key, 1, (a, at) => arr.flatMap((x, i) => each(a[0], at)(x, i)));
      case 'reduce':
        return A(key, 1, (a, at) => {
          if (arr.length === 0 && a.length < 2) return this.throwError(at, 'TypeError', 'reduce de una lista vacía necesita un valor inicial');
          let acc = a.length >= 2 ? a[1] : arr[0];
          for (let i = a.length >= 2 ? 0 : 1; i < arr.length; i++) acc = this.call(a[0], [acc, arr[i], i, arr], undefined, at, 'lo que recibe `reduce`');
          return acc;
        });
      case 'includes':
        return A(key, 1, (a) => arr.some((x) => x === a[0] || (Number.isNaN(x) && Number.isNaN(a[0]))));
      case 'indexOf':
        return A(key, 1, (a) => arr.indexOf(a[0]));
      case 'join':
        return A(key, 1, (a, at) => {
          this.tick(arr.length);
          return this.text(joinText(arr, a[0] === undefined ? ',' : str(a[0])), at);
        });
      case 'slice':
        return A(key, 2, (a) => {
          this.tick(arr.length);
          return arr.slice(a[0] === undefined ? undefined : num(a[0]), a[1] === undefined ? undefined : num(a[1]));
        });
      case 'concat':
        return A(key, 1, (a) => {
          const out = [...arr];
          for (const x of a) {
            if (Array.isArray(x)) for (const y of x) out.push(y);
            else out.push(x);
          }
          this.tick(out.length);
          return out;
        });
      case 'at':
        return A(key, 1, (a) => arr.at(num(a[0])));
      case 'flat':
        return A(key, 0, () => {
          this.tick(arr.length);
          return arr.flat() as Val[];
        });
      case 'push':
        return A(key, 1, (a) => {
          this.tick(a.length);
          for (const x of a) arr.push(x);
          return arr.length;
        });
      case 'pop':
        return A(key, 0, () => arr.pop());
      case 'shift':
        return A(key, 0, () => arr.shift());
      case 'unshift':
        return A(key, 1, (a) => arr.unshift(...a));
      case 'splice':
        return A(key, 2, (a) => {
          this.tick(arr.length);
          return a.length === 0 ? [] : a.length === 1 ? arr.splice(num(a[0])) : arr.splice(num(a[0]), num(a[1]), ...a.slice(2));
        });
      case 'reverse':
        return A(key, 0, () => arr.reverse());
      case 'toReversed':
        return A(key, 0, () => [...arr].reverse());
      case 'sort':
      case 'toSorted':
        return A(key, 1, (a, at) => {
          const target = key === 'sort' ? arr : [...arr];
          this.tick(arr.length * Math.max(1, Math.ceil(Math.log2(arr.length + 1))));
          const cmp =
            a[0] === undefined
              ? (x: Val, y: Val) => {
                  const sx = str(x);
                  const sy = str(y);
                  return sx < sy ? -1 : sx > sy ? 1 : 0;
                }
              : (x: Val, y: Val) => num(this.call(a[0], [x, y], undefined, at, 'lo que recibe `sort`'));
          return target.sort((x, y) => (x === undefined ? (y === undefined ? 0 : 1) : y === undefined ? -1 : cmp(x, y)));
        });
      default:
        return A(key, 0, () => undefined);
    }
  }

  // ── Dibujar ──

  /** Dibuja un componente con estas props, como `renderToStaticMarkup(<Component {...props} />)`. */
  render(component: Fn, props: Obj): ReactRender {
    const html: string[] = [];
    const marked: string[] = [];
    const keys: string[] = [];
    const lists: string[][] = [];
    const hooks: HookUse[] = [];
    const out: RenderOut = { html, marked, keys, lists, hooks, selected: [], handlers: [], size: 0 };
    this.node(new Elem(component, props, null), out);
    // Los botones se tocan con los pasos que quedan para todos juntos, y solo los primeros: un dibujo con mil botones
    // que dan vueltas no multiplica el tope.
    this.steps = 0;
    const clicks = out.handlers.map((f, i): ClickResult => (i < CLICK_LIMIT ? this.click(f) : { ok: false, error: `No se tocó: se tocan solo los primeros ${CLICK_LIMIT} botones.` }));
    return { ok: true, html: html.join(''), marked: marked.join(''), keys, lists, hooks, clicks };
  }

  /**
   * Toca un botón: llama a su `onClick` una vez, ya dibujado, y anota lo que mandó a `dispatch` o
   * a un `set…`. No vuelve a dibujar: el estado no cambia, como en el servidor.
   */
  click(handler: Fn): ClickResult {
    this.depth = 0;
    this.nest = 0;
    this.rendering = null;
    const sent: WValue[] = [];
    this.clicking = sent;
    const event = obj();
    put(event, 'preventDefault', this.fn('preventDefault', 0, () => undefined));
    put(event, 'stopPropagation', this.fn('stopPropagation', 0, () => undefined));
    put(event, 'type', 'click');
    try {
      this.call(handler, [event], undefined, this.file, 'el onClick');
      return { ok: true, sent };
    } catch (e) {
      if (!(e instanceof Stop || e instanceof Thrown || e instanceof RangeError)) throw e;
      return { ok: false, error: explain(e) };
    } finally {
      this.clicking = null;
    }
  }

  /** Suma lo dibujado, con tope: un dibujo enorme congelaría la página que lo lee y lo muestra. */
  emit(out: RenderOut, html: string, marked = html) {
    out.size += marked.length;
    if (out.size > DRAW_LIMIT) throw new Stop(`Tu componente dibujó más de ${DRAW_LIMIT.toLocaleString('es-CL')} letras: es demasiado para mostrarlo. ¿Una lista o un texto que crece sin fin?`);
    out.html.push(html);
    out.marked.push(marked);
  }

  node(v: Val, out: RenderOut, at?: ts.Node): void {
    this.tick();
    if (v === null || v === undefined || typeof v === 'boolean') return;
    if (typeof v === 'string' || typeof v === 'number') {
      this.emit(out, escapeHtml(String(v)));
      return;
    }
    if (Array.isArray(v)) {
      if (!STATIC.has(v)) this.checkKeys(v, out);
      for (const x of v) this.node(x, out, at);
      return;
    }
    if (v instanceof Fn) return;
    if (!(v instanceof Elem)) {
      throw new Stop(`Un objeto no se puede dibujar tal cual (${show(v)}): dibuja una de sus propiedades, como \`{persona.name}\`, o arma un elemento con él.`);
    }
    if (v.type === FRAGMENT) return this.node(v.props.children, out, at);
    if (v.type instanceof Fn) return this.component(v.type, v.props, out);
    this.host(v.type, v.props, out);
  }

  checkKeys(list: Val[], out: RenderOut) {
    const elems = list.filter((x): x is Elem => x instanceof Elem);
    if (elems.length > 0) out.lists.push(elems.map((e) => e.key ?? ''));
    const name = (e: Elem) => (typeof e.type === 'string' ? `<${e.type}>` : e.type === FRAGMENT ? '<>' : `<${e.type.name}>`);
    const missing = elems.find((e) => e.key === null);
    if (missing) out.keys.push(`Cada ${name(missing)} de una lista lleva su \`key\`.`);
    const seenKeys = new Set<string>();
    for (const e of elems) {
      if (e.key === null) continue;
      if (seenKeys.has(e.key)) out.keys.push(`Dos elementos de la misma lista tienen la \`key\` «${e.key}»: tiene que ser única entre hermanos.`);
      seenKeys.add(e.key);
    }
  }

  component(f: Fn, props: Obj, out: RenderOut) {
    const before = this.rendering;
    this.rendering = { hooks: out.hooks };
    // Lo que dibuja un componente también cuenta como una llamada adentro de otra: `<A />` dentro de `A` no termina.
    if (this.depth >= DEPTH_LIMIT) throw new Stop(`<${f.name}> se dibuja dentro de sí mismo sin fin: demasiados componentes, uno dentro de otro.`);
    this.depth++;
    try {
      const result = this.call(f, [props], undefined, this.file, `<${f.name}>`);
      this.rendering = before;
      this.node(result, out);
    } finally {
      this.rendering = before;
      this.depth--;
    }
  }

  host(tag: string, props: Obj, out: RenderOut) {
    if (!/^[a-zA-Z][a-zA-Z:_.\-\d]*$/.test(tag)) throw new Stop(`«${tag}» no es un nombre de etiqueta que se pueda dibujar.`);
    if (PAGE_TAGS.has(tag.toLowerCase())) throw new Stop(`\`<${tag}>\` no se usa en este taller: aquí se dibujan componentes, no páginas enteras.`);
    if (own(props, 'dangerouslySetInnerHTML') && props.dangerouslySetInnerHTML !== null && props.dangerouslySetInnerHTML !== undefined) {
      throw new Stop('`dangerouslySetInnerHTML` no se usa en este taller: arma lo que quieras mostrar con elementos.');
    }
    const attrs: string[] = [];
    const events: string[] = [];
    let children: Val = null;
    // Lo que react-dom/server escribe al final, o adentro, según la etiqueta.
    const late: Obj = obj();
    let clickAt = -1;
    for (const name of Object.keys(props)) {
      const value = props[name];
      if (value === null || value === undefined) continue;
      if (name === 'children') {
        children = value;
        continue;
      }
      // Como react-dom/server: todo lo que empieza con «on» es un manejador y no se escribe. Aquí se anota cuál es.
      if (name.length > 2 && /^on/i.test(name) && !LATE[tag]?.has(name)) {
        if (value instanceof Fn) {
          events.push(name.slice(2).toLowerCase());
          if (name === 'onClick') clickAt = out.handlers.push(value) - 1;
        }
        continue;
      }
      if (LATE[tag]?.has(name)) {
        put(late, name, value);
        continue;
      }
      // Como react-dom/server: un `href` vacío se calla, salvo en un `<a>`.
      if (tag === 'a' && name === 'href' && value === '') attrs.push(' href=""');
      else pushAttribute(attrs, name, value);
      if (tag === 'option' && name === 'value') put(late, 'value', value);
    }
    if (tag === 'input') {
      for (const n of ['name', 'formAction', 'formEncType', 'formMethod', 'formTarget']) if (own(late, n)) pushAttribute(attrs, n, late[n]);
      const checked = own(late, 'checked') ? late.checked : late.defaultChecked;
      if (checked !== undefined && checked && !(checked instanceof Fn)) attrs.push(' checked=""');
      const value = own(late, 'value') ? late.value : late.defaultValue;
      if (value !== undefined) pushAttribute(attrs, 'value', value);
    }
    if (tag === 'button') for (const n of ['name', 'formAction', 'formEncType', 'formMethod', 'formTarget']) if (own(late, n)) pushAttribute(attrs, n, late[n]);
    if (tag === 'option') {
      const selected = out.selected.at(-1);
      if (selected !== undefined) {
        const text = own(late, 'value') ? str(late.value) : optionText(children);
        const hit = Array.isArray(selected) ? selected.some((x) => str(x) === text) : str(selected) === text;
        if (hit) attrs.push(' selected=""');
      } else if (late.selected) attrs.push(' selected=""');
    }
    // El nombre del evento sale de la prop, que puede venir de un `{...objeto}` con cualquier clave: se escapa.
    const mark = (events.length > 0 ? ` data-on="${escapeHtml(events.join(' '))}"` : '') + (clickAt >= 0 ? ` data-click="${clickAt}"` : '');
    const opened = attrs.join('');
    if (VOID.has(tag)) {
      if (children !== null) throw new Stop(`<${tag}> no lleva nada adentro: es una etiqueta que se cierra sola, como \`<${tag} />\`.`);
      this.emit(out, `<${tag}${opened}/>`, `<${tag}${opened}${mark}/>`);
      return;
    }
    this.emit(out, `<${tag}${opened}>`, `<${tag}${opened}${mark}>`);
    if (tag === 'textarea') {
      let value: Val = own(late, 'value') ? late.value : own(late, 'defaultValue') ? late.defaultValue : null;
      if (children !== null) {
        if (value !== null) throw new Stop('Un `<textarea>` lleva su texto en `value` o adentro, no en los dos.');
        value = Array.isArray(children) ? str(children[0]) : str(children);
      }
      if (typeof value === 'string' && value.startsWith('\n')) this.raw(out, '\n');
      if (value !== null) this.raw(out, escapeHtml(str(value)));
      this.raw(out, '</textarea>');
      return;
    }
    if ((tag === 'pre' || tag === 'listing') && typeof children === 'string' && children.startsWith('\n')) this.raw(out, '\n');
    if (tag === 'select') out.selected.push(own(late, 'value') ? late.value : own(late, 'defaultValue') ? late.defaultValue : undefined);
    try {
      this.node(children, out);
    } finally {
      if (tag === 'select') out.selected.pop();
    }
    this.raw(out, `</${tag}>`);
  }

  raw(out: RenderOut, text: string) {
    this.emit(out, text);
  }
}

/** El texto de un `<option>` sin `value`, para saber si es el que elige su `<select>`. */
function optionText(children: Val): string {
  if (Array.isArray(children)) return children.map(optionText).join('');
  return typeof children === 'string' || typeof children === 'number' ? String(children) : '';
}

interface RenderOut {
  html: string[];
  /** Lo mismo, con `data-on="click"` en cada elemento que tiene un manejador: lo leen las pruebas, no la vista previa. */
  marked: string[];
  keys: string[];
  lists: string[][];
  hooks: HookUse[];
  /** El `value` de cada `<select>` abierto, para marcar su `<option>`. */
  selected: Val[];
  /** Los `onClick`, en el orden en que se dibujaron: el número va en `data-click`. */
  handlers: Fn[];
  /** Cuántas letras lleva dibujadas. */
  size: number;
}

/** Las listas de hijos escritos en el JSX (`<p>a{b}</p>`): React no les pide `key`, solo a las que arma el programa. */
const STATIC = new WeakSet<Val[]>();

const ARRAY_METHODS = new Set([
  'map', 'filter', 'find', 'findIndex', 'findLast', 'some', 'every', 'forEach', 'flatMap', 'reduce', 'includes', 'indexOf', 'join', 'slice',
  'concat', 'at', 'flat', 'push', 'pop', 'shift', 'unshift', 'splice', 'reverse', 'toReversed', 'sort', 'toSorted',
]);
const STRING_METHODS = new Set([
  'toUpperCase', 'toLowerCase', 'trim', 'trimStart', 'trimEnd', 'includes', 'startsWith', 'endsWith', 'indexOf', 'slice', 'substring', 'at',
  'charAt', 'split', 'replace', 'replaceAll', 'padStart', 'padEnd', 'repeat', 'concat', 'localeCompare',
]);

// ── Del elemento al HTML, como react-dom/server ──────────────────────────────

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
/** Lo que react-dom/server sube al `<head>` o trata como página: aquí no se dibuja. */
const PAGE_TAGS = new Set(['html', 'head', 'body', 'title', 'meta', 'link', 'base', 'script', 'style', 'noscript']);
/** Las props que react-dom/server escribe después de las demás, o que deciden lo de adentro. */
const LATE: Record<string, Set<string>> = {
  input: new Set(['name', 'formAction', 'formEncType', 'formMethod', 'formTarget', 'checked', 'defaultChecked', 'value', 'defaultValue']),
  button: new Set(['name', 'formAction', 'formEncType', 'formMethod', 'formTarget']),
  textarea: new Set(['value', 'defaultValue']),
  select: new Set(['value', 'defaultValue']),
  option: new Set(['selected']),
};

/** Como `aliases` de react-dom/server: las props que se escriben con otro nombre (las de SVG, con guion). */
const ALIASES: Record<string, string> = {
  acceptCharset: 'accept-charset', htmlFor: 'for', httpEquiv: 'http-equiv', crossOrigin: 'crossorigin', accentHeight: 'accent-height',
  alignmentBaseline: 'alignment-baseline', arabicForm: 'arabic-form', baselineShift: 'baseline-shift', capHeight: 'cap-height', clipPath: 'clip-path',
  clipRule: 'clip-rule', colorInterpolation: 'color-interpolation', colorInterpolationFilters: 'color-interpolation-filters', colorProfile: 'color-profile',
  colorRendering: 'color-rendering', dominantBaseline: 'dominant-baseline', enableBackground: 'enable-background', fillOpacity: 'fill-opacity',
  fillRule: 'fill-rule', floodColor: 'flood-color', floodOpacity: 'flood-opacity', fontFamily: 'font-family', fontSize: 'font-size',
  fontSizeAdjust: 'font-size-adjust', fontStretch: 'font-stretch', fontStyle: 'font-style', fontVariant: 'font-variant', fontWeight: 'font-weight',
  glyphName: 'glyph-name', glyphOrientationHorizontal: 'glyph-orientation-horizontal', glyphOrientationVertical: 'glyph-orientation-vertical',
  horizAdvX: 'horiz-adv-x', horizOriginX: 'horiz-origin-x', imageRendering: 'image-rendering', letterSpacing: 'letter-spacing',
  lightingColor: 'lighting-color', markerEnd: 'marker-end', markerMid: 'marker-mid', markerStart: 'marker-start', maskType: 'mask-type',
  overlinePosition: 'overline-position', overlineThickness: 'overline-thickness', paintOrder: 'paint-order', 'panose-1': 'panose-1',
  pointerEvents: 'pointer-events', renderingIntent: 'rendering-intent', shapeRendering: 'shape-rendering', stopColor: 'stop-color',
  stopOpacity: 'stop-opacity', strikethroughPosition: 'strikethrough-position', strikethroughThickness: 'strikethrough-thickness',
  strokeDasharray: 'stroke-dasharray', strokeDashoffset: 'stroke-dashoffset', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin',
  strokeMiterlimit: 'stroke-miterlimit', strokeOpacity: 'stroke-opacity', strokeWidth: 'stroke-width', textAnchor: 'text-anchor',
  textDecoration: 'text-decoration', textRendering: 'text-rendering', transformOrigin: 'transform-origin', underlinePosition: 'underline-position',
  underlineThickness: 'underline-thickness', unicodeBidi: 'unicode-bidi', unicodeRange: 'unicode-range', unitsPerEm: 'units-per-em',
  vAlphabetic: 'v-alphabetic', vHanging: 'v-hanging', vIdeographic: 'v-ideographic', vMathematical: 'v-mathematical', vectorEffect: 'vector-effect',
  vertAdvY: 'vert-adv-y', vertOriginX: 'vert-origin-x', vertOriginY: 'vert-origin-y', wordSpacing: 'word-spacing', writingMode: 'writing-mode',
  xmlnsXlink: 'xmlns:xlink', xHeight: 'x-height', xlinkActuate: 'xlink:actuate', xlinkArcrole: 'xlink:arcrole', xlinkRole: 'xlink:role',
  xlinkShow: 'xlink:show', xlinkTitle: 'xlink:title', xlinkType: 'xlink:type', xmlBase: 'xml:base', xmlLang: 'xml:lang', xmlSpace: 'xml:space',
};
/** Los que son sí o no: con algo verdadero se escriben vacíos, con su nombre tal cual (`readOnly=""`). */
const BOOLEAN = new Set([
  'inert', 'allowFullScreen', 'async', 'autoPlay', 'controls', 'credentialless', 'default', 'defer', 'disabled', 'disablePictureInPicture',
  'disableRemotePlayback', 'formNoValidate', 'hidden', 'loop', 'noModule', 'noValidate', 'open', 'playsInline', 'readOnly', 'required', 'reversed',
  'scoped', 'seamless', 'itemScope',
]);
/** Los que son texto aunque reciban `true` o `false` («true», «false»). */
const BOOLEANISH = new Set(['contentEditable', 'spellCheck', 'draggable', 'value', 'autoReverse', 'externalResourcesRequired', 'focusable', 'preserveAlpha']);
const BLOCKED_URL = "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')";
const JAVASCRIPT_URL = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
const SAFE_NAME = /^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/;

const isFn = (v: Val) => v instanceof Fn;
/** Un valor como lo escribe react-dom/server en un atributo (`"" + value`, escapado). */
const attrText = (v: Val) => escapeHtml(v instanceof Elem ? '[object Object]' : str(v));

/** Un atributo, como `pushAttribute` de react-dom/server (19.x): el mismo nombre, el mismo valor y lo mismo que se calla. */
function pushAttribute(out: string[], name: string, value: Val) {
  const text = (n: string) => {
    if (!isFn(value) && typeof value !== 'boolean') out.push(` ${n}="${attrText(value)}"`);
  };
  const url = (n: string) => {
    if (isFn(value) || typeof value === 'boolean') return;
    const v = str(value instanceof Elem ? '[object Object]' : value);
    out.push(` ${n}="${escapeHtml(JAVASCRIPT_URL.test(v) ? BLOCKED_URL : v)}"`);
  };
  switch (name) {
    case 'className':
      return text('class');
    case 'tabIndex':
      return text('tabindex');
    case 'dir':
    case 'role':
    case 'viewBox':
    case 'width':
    case 'height':
      return text(name);
    case 'style': {
      if (!isObj(value)) throw new Stop('`style` recibe un objeto, como `style={{ marginTop: 8 }}`, no un texto.');
      const css = styleText(value);
      if (css) out.push(` style="${css}"`);
      return;
    }
    case 'src':
    case 'href':
      if (value === '') return;
      return url(name);
    case 'action':
    case 'formAction':
      return url(name);
    case 'defaultValue':
    case 'defaultChecked':
    case 'innerHTML':
    case 'suppressContentEditableWarning':
    case 'suppressHydrationWarning':
    case 'ref':
    case 'key':
      return;
    case 'autoFocus':
    case 'multiple':
    case 'muted':
      if (value && !isFn(value)) out.push(` ${name.toLowerCase()}=""`);
      return;
    case 'xlinkHref':
      return url('xlink:href');
    case 'capture':
    case 'download':
      if (value === true) out.push(` ${name}=""`);
      else if (value !== false && !isFn(value)) out.push(` ${name}="${attrText(value)}"`);
      return;
    case 'cols':
    case 'rows':
    case 'size':
    case 'span':
      if (!isFn(value) && !Number.isNaN(num(value)) && num(value) >= 1) out.push(` ${name}="${attrText(value)}"`);
      return;
    case 'rowSpan':
    case 'start':
      if (!isFn(value) && !Number.isNaN(num(value))) out.push(` ${name}="${attrText(value)}"`);
      return;
  }
  if (BOOLEANISH.has(name)) {
    if (!isFn(value)) out.push(` ${name}="${attrText(value)}"`);
    return;
  }
  if (BOOLEAN.has(name)) {
    if (value && !isFn(value)) out.push(` ${name}=""`);
    return;
  }
  if (name.length > 2 && /^on/i.test(name)) return;
  const html = ALIASES[name] ?? name;
  if (!SAFE_NAME.test(html) || isFn(value)) return;
  if (typeof value === 'boolean' && !/^(data|aria)-/.test(html.toLowerCase())) return;
  out.push(` ${html}="${attrText(value)}"`);
}

/** Las propiedades de CSS que van sin unidad: a las demás, un número distinto de 0 les suma `px`. */
const UNITLESS = new Set(
  'animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp'.split(' '),
);

/** El `style` como lo escribe react-dom/server: `nombre:valor` separados por `;`, ya escapado. */
function styleText(style: Obj): string {
  const parts: string[] = [];
  for (const name of Object.keys(style)) {
    const v = style[name];
    if (v === null || v === undefined || typeof v === 'boolean' || v === '') continue;
    if (name.startsWith('--')) {
      parts.push(`${escapeHtml(name)}:${escapeHtml(str(v).trim())}`);
      continue;
    }
    const prop = escapeHtml(name.replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^ms-/, '-ms-'));
    const value = typeof v === 'number' ? (v === 0 || UNITLESS.has(name) ? String(v) : `${v}px`) : escapeHtml(str(v).trim());
    parts.push(`${prop}:${value}`);
  }
  return parts.join(';');
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[c]!);
}

/** Los nombres de HTML que más se escriben en un JSX; uno que no está queda tal cual, como con el compilador. */
const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', middot: '·',
  bull: '•', laquo: '«', raquo: '»', iexcl: '¡', iquest: '¿', deg: '°', times: '×', divide: '÷', euro: '€', aacute: 'á', eacute: 'é', iacute: 'í',
  oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', larr: '←', rarr: '→',
  uarr: '↑', darr: '↓', check: '✓',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[A-Za-z]+);/g, (m, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[body] ?? m;
  });
}

/** Los espacios de un texto de JSX, como los deja el compilador: cada línea sin sus bordes, y las vacías fuera. */
export function cleanJsxText(value: string): string | null {
  const lines = value.split(/\r\n|\n|\r/);
  let lastNonEmpty = 0;
  lines.forEach((l, i) => {
    if (/[^ \t]/.test(l)) lastNonEmpty = i;
  });
  let out = '';
  lines.forEach((line, i) => {
    let t = line.replace(/\t/g, ' ');
    if (i !== 0) t = t.replace(/^[ ]+/, '');
    if (i !== lines.length - 1) t = t.replace(/[ ]+$/, '');
    if (t) {
      if (i !== lastNonEmpty) t += ' ';
      out += t;
    }
  });
  return out === '' ? null : out;
}

// ── Lo que pide el paso ──────────────────────────────────────────────────────

const IDENT = /^[A-Za-z_$][\w$]*$/;

function explain(e: unknown): string {
  if (e instanceof Stop) return e.message;
  if (e instanceof Thrown) {
    const v = e.value;
    const text = isObj(v) && typeof v.message === 'string' ? `${str(v.name ?? 'Error')}: ${v.message}` : `se lanzó ${show(v)}`;
    return `Línea ${e.line}: ${text}`;
  }
  if (e instanceof RangeError) return 'Tu código se metió en llamadas sin fin. ¿Una función o un componente se llama a sí mismo?';
  return e instanceof Error ? e.message : String(e);
}

/** Lee el programa, y dibuja y llama lo que pide el paso. Nada de esto corre el código del jugador como JavaScript. */
export function runReactStep(code: string, inspect: Inspect = {}): StepRun {
  const names = [...new Set([...(inspect.vars ?? []), ...(inspect.calls ?? []).map((c) => c.fn), ...(inspect.renders ?? []).map((r) => r.component)])];
  for (const n of names) if (!IDENT.test(n)) throw new Error(`«${n}» no es un nombre de JavaScript`);
  let parsed: ReturnType<typeof parseJsx>;
  try {
    parsed = parseJsx(code);
  } catch (e) {
    // El compilador lee con recursión: miles de paréntesis, uno dentro de otro, le acaban la pila.
    if (!(e instanceof RangeError)) throw e;
    parsed = { file: null as unknown as ts.SourceFile, error: 'Tu código tiene demasiadas expresiones, una dentro de otra, para leerlo.' };
  }
  const { file, error } = parsed;
  const missing = (what: string) => `no llegó a leerse: ${what}`;
  if (error) {
    return {
      output: [],
      error,
      vars: Object.fromEntries((inspect.vars ?? []).map((n) => [n, { kind: 'missing' } as Seen])),
      calls: (inspect.calls ?? []).map(() => ({ ok: false, error: missing('tu código tiene un error') })),
      react: { renders: (inspect.renders ?? []).map(() => ({ ok: false, error: missing('tu código tiene un error') })) },
    };
  }
  const reader = new Reader(file);
  const scope = new Scope(reader.globals);
  let failed: string | null = null;
  try {
    reader.program(scope);
  } catch (e) {
    if (!(e instanceof Stop || e instanceof Thrown || e instanceof RangeError)) throw e;
    failed = explain(e);
  }
  const lookup = (n: string): Val | typeof NONE => {
    if (failed) return NONE;
    const b = scope.vars.get(n);
    return b ? b.value : NONE;
  };
  const vars: Record<string, Seen> = {};
  for (const n of inspect.vars ?? []) {
    const v = lookup(n);
    vars[n] = v === NONE ? { kind: 'missing' } : seen(v);
  }
  // Cada llamada y cada dibujo parte con sus pasos, para que uno largo no deje sin pasos a los demás.
  const fresh = () => {
    reader.steps = 0;
    reader.depth = 0;
    reader.nest = 0;
    reader.rendering = null;
  };
  const calls = (inspect.calls ?? []).map((c): CallResult => {
    const f = lookup(c.fn);
    if (!(f instanceof Fn)) return { ok: false, error: failed ? missing('tu código lanzó un error') : `no hay una función \`${c.fn}\`` };
    fresh();
    const args = c.args.map(fromJson);
    const printedBefore = reader.output.length;
    try {
      const value = reader.call(f, args, undefined, file, c.fn);
      const printed = reader.output.splice(printedBefore).map((l) => l.text);
      const after = args.map((a) => toJson(a));
      const mutated = !after.every((a, i) => a !== undefined && JSON.stringify(a) === JSON.stringify(c.args[i]));
      return { ok: true, value: seen(value), printed, mutated };
    } catch (e) {
      reader.output.splice(printedBefore);
      if (!(e instanceof Stop || e instanceof Thrown || e instanceof RangeError)) throw e;
      return { ok: false, error: `lanzó un error. ${explain(e)}` };
    }
  });
  const renders = (inspect.renders ?? []).map((r): ReactRender => {
    const f = lookup(r.component);
    if (f === NONE || !(f instanceof Fn)) return { ok: false, error: failed ? missing('tu código lanzó un error') : `no hay un componente \`${r.component}\`` };
    fresh();
    try {
      return reader.render(f, fromJson(r.props ?? {}) as Obj);
    } catch (e) {
      if (!(e instanceof Stop || e instanceof Thrown || e instanceof RangeError)) throw e;
      return { ok: false, error: explain(e) };
    }
  });
  const output = [...reader.output];
  (inspect.renders ?? []).forEach((r, i) => {
    const got = renders[i];
    const tag = `<${r.component}${Object.keys(r.props ?? {}).length > 0 ? ' …' : ''} />`;
    if (got.ok) output.push({ kind: 'out', text: `${tag} dibuja: ${got.html.length > 400 ? `${got.html.slice(0, 399)}…` : got.html || '(nada)'}` });
    else output.push({ kind: 'err', text: `${tag}: ${got.error}` });
  });
  return { output, error: failed, vars, calls, react: { renders } };
}

const NONE = Symbol('none');

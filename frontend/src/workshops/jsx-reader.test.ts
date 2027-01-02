// @vitest-environment jsdom
// El lector de los talleres de React: que dibuje lo mismo que react-dom/server (se compara con el de verdad, que aquí sí
// corre, sobre el código del contenido y de la tabla de variantes, que es nuestro), que no deje llegar a nada del
// navegador lo que escribe el jugador, que corte lo que no termina, y que cada paso del contenido falle con su partida,
// pase con su solución y con cada forma correcta, y falle con cada error típico. En jsdom, por su `DOMParser`; la e2e
// (estatico/talleres.e2e.ts) repite los ataques en Chromium.

import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transform } from 'sucrase';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REACT_MISTAKES, REACT_VARIANTS } from '../test/react-errores';
import { REACT_WORKSHOPS } from './content/react';
import { gradeStep } from './grade';
import { stepStart } from './index';
import { cleanJsxText, decodeEntities, LOOP_MESSAGE, runReactStep } from './jsx-reader';
import { reactPreview } from './react-page';
import type { Inspect, ReactRender, WValue } from './types';

const draw = (code: string, component: string, props: Record<string, WValue> = {}) => runReactStep(code, { renders: [{ component, props }] }).react!.renders[0];
const html = (code: string, component: string, props: Record<string, WValue> = {}) => {
  const r = draw(code, component, props);
  if (!r.ok) throw new Error(r.error);
  return r.html;
};
const failure = (r: ReactRender) => (r.ok ? null : r.error);

/**
 * Lo que dibuja React de verdad, para comparar. Solo para el código de este repo (el contenido y sus variantes): aquí sí
 * se corre, con Sucrase, como lo haría un proyecto con React. Devuelve también si React avisó por una `key`.
 */
function real(code: string, component: string, props: Record<string, WValue>): { html: string; keyWarning: boolean } {
  const js = transform(code, { transforms: ['jsx', 'imports'], jsxRuntime: 'classic', production: true }).code;
  const require = (m: string) => {
    if (m !== 'react') throw new Error(m);
    return React;
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const load = new Function('require', 'exports', 'React', `${js}\n;return typeof ${component} === 'undefined' ? undefined : ${component};`) as (...a: unknown[]) => React.FC;
  const C = load(require, {}, React);
  const errors: string[] = [];
  const spy = vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
    errors.push(a.map(String).join(' '));
  });
  try {
    return { html: renderToStaticMarkup(React.createElement(C, structuredClone(props))), keyWarning: errors.some((e) => /unique "key"|same key/.test(e)) };
  } finally {
    spy.mockRestore();
  }
}

afterEach(() => vi.restoreAllMocks());

describe('el lector dibuja como react-dom/server', () => {
  const cases: [string, string, Record<string, WValue>?][] = [
    ['function A() { return <p className="x" htmlFor="y" tabIndex={2}>a &amp; b &lt; c "d" \'e\'</p>; }', 'A'],
    ['function A() { return <input type="checkbox" checked disabled={false} readOnly value="v" maxLength={3} />; }', 'A'],
    ['function A() { return <div hidden={true} aria-hidden={true} data-on={false} data-n={3} title={null} lang={undefined}>x</div>; }', 'A'],
    ['function A() { return <div style={{ fontSize: 12, marginTop: 0, lineHeight: 1.5, zIndex: 3, backgroundColor: "red", WebkitTransition: "none" }} />; }', 'A'],
    ['function A() { return <a href="javascript:alert(1)">x</a>; }', 'A'],
    ['function A() { return <a href={"  JaVa\\nScript:alert(1)"}>x</a>; }', 'A'],
    ['function A() { return <ul>{[1, 2].map((n) => <li key={n}>{n}{" "}{n * 2}</li>)}</ul>; }', 'A'],
    ['function A() { return <>{null}{false}{true}{undefined}{0}{""}{NaN}<br /></>; }', 'A'],
    ['function A() { return <p>\n  uno\n  dos   tres\n\n  {"x"} cuatro&nbsp;cinco &#64; &#x41; &foo;\n</p>; }', 'A'],
    ['function A() { return <textarea value="hola" onChange={() => {}} />; }', 'A'],
    ['function A() { return <button onClick={() => 1} onMouseEnter={() => 2} type="button">x</button>; }', 'A'],
    ['function B({ children }) { return <section>{children}</section>; }\nfunction A() { return <B><h2>t</h2>texto</B>; }', 'A'],
    ['function A({ items }) { return <ol>{items.map((x) => <li key={x.id}>{x.name.toUpperCase()}: {x.n.toFixed(1)}</li>)}</ol>; }', 'A', { items: [{ id: 'a', name: 'ada', n: 2 }, { id: 'b', name: 'eli', n: 3.25 }] }],
    ["import { useState, useReducer, useMemo, useRef } from 'react';\nfunction A({ start }) { const [n] = useState(start); const [s] = useReducer((a) => a, { v: 1 }, (x) => ({ v: x.v + 1 })); const m = useMemo(() => n * 2, [n]); const r = useRef('r'); return <p>{n} {s.v} {m} {r.current}</p>; }", 'A', { start: 4 }],
    ['function A() { return <p>{`a ${1 + 1} b`}{[1, [2, 3]]}{"<b>no</b>"}</p>; }', 'A'],
    ['function A() { const o = { a: 1, b: { c: [1, 2] } }; const { a, b: { c: [, d] }, ...rest } = { ...o, z: 9 }; return <p>{a}{d}{Object.keys(rest).join()}</p>; }', 'A'],
    ['function A() { let s = 0; for (let i = 0; i < 4; i++) { if (i === 2) continue; s += i; } const x = [3, 1, 2].toSorted((p, q) => p - q); return <p>{s}-{x.join(",")}-{"abc".at(-1)}-{typeof x}</p>; }', 'A'],
    ['function A() { return <svg viewBox="0 0 10 10"><circle cx={5} cy={5} r={4} strokeWidth={2} /></svg>; }', 'A'],
    ['function A() { return <my-tag some-attr="1" class="k">x</my-tag>; }', 'A'],
    ['function A() { return <label htmlFor="n">N<input id="n" defaultValue="z" autoComplete="off" /></label>; }', 'A'],
    ['function A() { return <form><input name="q" type="text" value={3} readOnly /><select value="b"><option value="a">A</option><option>b</option></select><textarea defaultValue={"\\nx"} rows={0} cols={4} /><pre>{"\\nuno"}</pre><button type="submit" name="go">Ir</button></form>; }', 'A'],
    ['function A() { return <td colSpan={2} rowSpan={"x"} download={true} draggable={false} spellCheck="true" contentEditable>t</td>; }', 'A'],
    ['function A() { return <p><a href="">x</a><img src="" alt="" /></p>; }', 'A'],
    ['function A() { const fs = []; for (let i = 0; i < 3; i++) fs.push(() => i); let j = 0; const gs = []; for (; j < 2; j++) gs.push(() => j); return <p>{fs.map((f) => f()).join()}-{gs.map((g) => g()).join()}-{JSON.stringify({ a: undefined, b: 1, c: [undefined, NaN], f() {} })}-{(255).toString(16)}-{(5).toString(2)}</p>; }', 'A'],
    ['function A() { const a = [1]; a.push(a, [a, 2]); return <p>{String(a)}|{a.join("-")}</p>; }', 'A'],
    ['function A() { return <p style={{ "--gap": " 4px ", msTransition: "a", padding: "1px <b>" }} className={["a", "b"]} title={{}} data-x={[1, 2]}>x</p>; }', 'A'],
  ];
  for (const [code, component, props = {}] of cases) {
    it(code.slice(0, 80), () => {
      expect(html(code, component, props)).toBe(real(code, component, props).html);
    });
  }

  it('avisa de una lista sin `key` cuando React avisa, y no por los hijos escritos en el JSX; también de una `key` repetida', () => {
    // La repetida la avisa React en el navegador, al comparar una lista con la anterior; react-dom/server no compara nada.
    const lists = [
      ['function A() { return <ul>{[1, 2].map((n) => <li>{n}</li>)}</ul>; }', 1, true],
      ['function A() { return <ul>{[1, 1].map((n) => <li key={n}>{n}</li>)}</ul>; }', 1, false],
      ['function A() { return <ul><li>a</li><li>b</li>{"c"}</ul>; }', 0, false],
      ['function A() { return <ul>{[1, 2].map((n) => <li key={n}>{n}</li>)}</ul>; }', 0, false],
      ['function A() { return <p>{["a", "b"]}</p>; }', 0, false],
    ] as const;
    for (const [code, problems, warns] of lists) {
      const r = draw(code, 'A');
      expect(r.ok && r.keys.length, code).toBe(problems);
      expect(real(code, 'A', {}).keyWarning, code).toBe(warns);
    }
  });

  it('cuenta las `key` de cada lista, los hooks y los manejadores, que en el HTML no salen', () => {
    const code = "import { useReducer } from 'react';\nfunction red(s) { return s; }\nfunction A({ xs }) { const [s, d] = useReducer(red, xs); return <ul>{s.map((x) => <li key={x}><button onClick={() => d(x)}>x</button></li>)}</ul>; }";
    const r = runReactStep(code, { renders: [{ component: 'A', props: { xs: ['p', 'q'] } }] }).react!.renders[0];
    expect(r).toMatchObject({ ok: true, lists: [['p', 'q']], hooks: [{ name: 'useReducer', reducer: 'red' }], keys: [] });
    expect(r.ok && r.html).toBe('<ul><li><button>x</button></li><li><button>x</button></li></ul>');
    expect(r.ok && r.marked).toBe('<ul><li><button data-on="click" data-click="0">x</button></li><li><button data-on="click" data-click="1">x</button></li></ul>');
    // Tocar cada botón una vez, ya dibujado: se anota lo que mandó a `dispatch`.
    expect(r.ok && r.clicks).toEqual([{ ok: true, sent: ['p'] }, { ok: true, sent: ['q'] }]);
  });

  it('un botón que lanza al tocarlo, o que pasa los pasos, da su error sin cortar el dibujo', () => {
    const code = 'function A({ f }) { return <p><button onClick={() => f.x.y}>a</button><button onClick={(e) => e.preventDefault()}>c</button><button onClick={() => { while (true) {} }}>b</button></p>; }';
    const r = draw(code, 'A');
    expect(r.ok).toBe(true);
    const clicks = r.ok ? r.clicks : [];
    expect(clicks[0]).toMatchObject({ ok: false, error: expect.stringMatching(/no se puede leer/) });
    expect(clicks[1]).toEqual({ ok: true, sent: [] });
    expect(clicks[2]).toEqual({ ok: false, error: LOOP_MESSAGE });
    // Mil botones que dan vueltas no multiplican el tope: se tocan los primeros, con los pasos de todos juntos.
    const started = performance.now();
    const many = draw('function A() { return <ul>{Array.from({ length: 1000 }, (_, i) => <li key={i}><button onClick={() => { for (;;) {} }}>x</button></li>)}</ul>; }', 'A');
    expect(many.ok && many.clicks.filter((c) => !c.ok && /solo los primeros 50/.test(c.error))).toHaveLength(950);
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it('una función anónima toma el nombre de su `const`, como en JavaScript: el reductor se reconoce', () => {
    const code = "import { useReducer } from 'react';\nconst red = (s) => s;\nconst other = function (s) { return s; };\nfunction A() { const [s] = useReducer(red, 1); const [t] = useReducer(other, 2); return <p>{s}{t}{red.name}{other.name}</p>; }";
    const r = draw(code, 'A');
    expect(r).toMatchObject({ ok: true, hooks: [{ name: 'useReducer', reducer: 'red' }, { name: 'useReducer', reducer: 'other' }] });
    expect(r.ok && r.html).toBe('<p>12redother</p>');
  });

  it('los espacios y las entidades de un texto de JSX, como el compilador', () => {
    expect(cleanJsxText('\n   a  \n\n   b\n  ')).toBe('a b');
    expect(cleanJsxText('  a  ')).toBe('  a  ');
    expect(cleanJsxText('\n  \n')).toBeNull();
    expect(decodeEntities('&amp;&lt;&#65;&#x42;&nbsp;&ntilde;&desconocida;&#0;')).toBe('&<AB\u00a0ñ&desconocida;&#0;');
  });
});

describe('lo que no deja pasar', () => {
  /** El error del programa, si lo hubo; si no, el de dibujar `component`. */
  const error = (code: string, component = 'A') => {
    const run = runReactStep(code, { renders: [{ component }] });
    return run.error ?? failure(run.react!.renders[0]);
  };

  it('un dibujo enorme se corta con un tope de letras, antes de llegar a la página', () => {
    const code = 'function A() { let s = "x"; while (s.length < 100000) s = s + s; return <ul>{Array.from({ length: 1500 }, (_, i) => <li key={i}>{s}</li>)}</ul>; }';
    const started = performance.now();
    expect(error(code)).toMatch(/dibujó más de 1\.000\.000 letras/);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('pasar a texto o a JSON una lista que se repite adentro tiene tope: no se ramifica sin fin', () => {
    const grow = 'let a = [1]; for (let i = 0; i < 25; i++) a = [a, a, a];';
    const cases: [string, RegExp][] = [
      [`function A() { ${grow} return <p>{String(a)}</p>; }`, /armó un (texto|valor) de(masiado grande)?/],
      [`function A() { ${grow} return <p>{a.join()}</p>; }`, /armó un (texto|valor)/],
      [`function A() { ${grow} return <p>{JSON.stringify(a)}</p>; }`, /valor demasiado grande/],
      ['function A() { const a = []; a.push(a, a, a); return <p>{JSON.stringify(a)}</p>; }', /se contiene a sí mismo/],
      [`function A() { ${grow} return <p>{a + ""}</p>; }`, /armó un (texto|valor)/],
    ];
    for (const [code, message] of cases) {
      const started = performance.now();
      expect(error(code), code).toMatch(message);
      expect(performance.now() - started, code).toBeLessThan(2000);
    }
    // Lo mismo si el valor enorme es lo que devuelve una función que mira la prueba.
    const started = performance.now();
    const run = runReactStep(`function f() { ${grow} return a; }`, { calls: [{ fn: 'f', args: [] }] });
    expect(run.calls[0]).toMatchObject({ ok: true, value: { kind: 'other' } });
    expect(performance.now() - started).toBeLessThan(2000);
    // Una lista que se contiene a sí misma se escribe vacía ahí, como en JavaScript.
    expect(html('function A() { const a = []; a.push(a, a, a); return <p>{String(a)}</p>; }', 'A')).toBe('<p>,,</p>');
  });

  it('el nombre de un evento que llega de un spread se escapa, y no abre otro atributo', () => {
    const r = draw('function A() { const bad = { [\'onclick" x="y\']: () => 1 }; return <button {...bad}>b</button>; }', 'A');
    expect(r.ok).toBe(true);
    const doc = new DOMParser().parseFromString(r.ok ? r.marked : '', 'text/html');
    expect(doc.querySelector('button')!.getAttributeNames()).toEqual(['data-on']);
  });

  it('una etiqueta de página no pasa aunque venga con mayúsculas', () => {
    expect(error('function A() { return <sCRIPT>x</sCRIPT>; }')).toMatch(/no se usa en este taller/);
    expect(error("import React from 'react';\nfunction A() { return React.createElement('SCRIPT', null, 'x'); }")).toMatch(/no se usa en este taller/);
    expect(error("import React from 'react';\nfunction A() { return React.createElement('Style', null, 'x'); }")).toMatch(/no se usa en este taller/);
  });

  it('una base que no es de 2 a 36 da un RangeError, como en JavaScript', () => {
    expect(error('function A() { return <p>{(5).toString(1)}</p>; }')).toMatch(/RangeError: toString recibe una base de 2 a 36/);
  });

  it('si el programa lanza arriba, cada llamada lo dice, no que la función no existe', () => {
    const run = runReactStep("function crewReducer(c) { return c; }\nthrow new Error('no');", { calls: [{ fn: 'crewReducer', args: [[]] }] });
    expect(run.calls[0]).toEqual({ ok: false, error: 'no llegó a leerse: tu código lanzó un error' });
  });

  it('un error de sintaxis de JSX se dice en español, con su línea, y no dibuja nada', () => {
    const r = runReactStep('function A() {\n  return <li>hola</ul>;\n}', { renders: [{ component: 'A' }], calls: [{ fn: 'A', args: [] }] });
    expect(r.error).toMatch(/^Línea 2: error de sintaxis: .*'li'/);
    expect(r.error).not.toMatch(/JSX element|Expected/);
    expect(r.react!.renders[0].ok).toBe(false);
    expect(r.calls[0].ok).toBe(false);
  });

  it('nada del navegador existe: fetch, window, document, top, parent, localStorage, alert, eval, Function, setTimeout', () => {
    for (const name of ['fetch("/api/progress")', 'window.parent.postMessage("x", "*")', 'top.location = "https://example.com"', 'document.cookie', 'localStorage.setItem("k", "v")', 'alert(1)', 'eval("1")', 'Function("return this")()', 'setTimeout(() => {}, 1)', 'globalThis', 'self.location', 'new Image()']) {
      const message = error(`function A() { const x = ${name}; return <p>{String(x)}</p>; }`);
      expect(message, name).toMatch(/^Línea 1: (`\w+` no existe aquí|`new Image` no se usa)/);
    }
  });

  it('ni los prototipos: constructor, __proto__ y compañía no llevan a nada de JavaScript', () => {
    expect(error('function A() { const F = [].constructor.constructor; return <p>{F("return 1")()}</p>; }')).toMatch(/no se puede leer «constructor» de undefined/);
    expect(error('function A() { return <p>{[].map.constructor("return 1")()}</p>; }')).toMatch(/no se puede leer «constructor» de undefined|no es una función/);
    expect(error('function A() { const F = "".constructor; return <p>{F.name}</p>; }')).toMatch(/no se puede leer «name» de undefined/);
    expect(error('function A() { return <p>{(() => 1).call}</p>; }')).toBeNull();
    expect(html('function A() { const o = {}; o.__proto__ = { hacked: true }; return <p>{String(o.hacked)}{String({}.hacked)}{Object.keys(o).join()}</p>; }', 'A')).toBe('<p>undefinedundefined__proto__</p>');
    expect(({} as Record<string, unknown>).hacked).toBeUndefined();
    expect(error('function A() { return <p>{this}</p>; }')).toMatch(/`this` no se usa/);
    expect(error("import fs from 'fs';\nfunction A() { return <p />; }")).toMatch(/solo se importa de `'react'`/);
    expect(error('class A extends React.Component { render() { return <p />; } }')).toMatch(/no clases/);
  });

  it('un bucle sin fin, una recursión sin caso base o un texto que crece sin fin se cortan con un mensaje', () => {
    expect(error('function A() { while (true) {} }')).toBe(LOOP_MESSAGE);
    expect(error('function A() { for (;;) {} }')).toBe(LOOP_MESSAGE);
    expect(error('function A() { return <A />; }')).toMatch(/demasiadas llamadas|a sí mismo/);
    expect(error('function f(n) { return f(n + 1); }\nfunction A() { return <p>{f(0)}</p>; }')).toMatch(/demasiadas llamadas/);
    expect(error(`function A() { return <p>{${'('.repeat(3000)}1${')'.repeat(3000)}}</p>; }`)).toMatch(/demasiadas expresiones/);
    expect(error(`function A() { return <p>{${'[1, '.repeat(1500)}1${']'.repeat(1500)}.length}</p>; }`)).toMatch(/demasiadas expresiones/);
    expect(error('function A() { let s = "x"; for (let i = 0; i < 40; i++) s = s + s; return <p>{s}</p>; }')).toMatch(/un texto pasó de/);
    expect(error('function A() { let a = [1]; for (let i = 0; i < 40; i++) a = [...a, ...a]; return <p>{a.length}</p>; }')).toBe(LOOP_MESSAGE);
    expect(error('function A() { return <p>{"x".repeat(1e9)}</p>; }')).toMatch(/demasiado largo/);
    // Un bucle en el programa de arriba también se corta, y lo dice como error del programa.
    expect(runReactStep('while (true) {}\nfunction A() { return <p />; }', { renders: [{ component: 'A' }] }).error).toBe(LOOP_MESSAGE);
  });

  it('dangerouslySetInnerHTML no se acepta, y un <script> del jugador queda como texto que nadie corre', () => {
    expect(error('function A() { return <div dangerouslySetInnerHTML={{ __html: "<img src=x onerror=alert(1)>" }} />; }')).toMatch(/dangerouslySetInnerHTML` no se usa/);
    expect(html('function A() { return <p>{"<img src=x onerror=alert(1)>"}</p>; }', 'A')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
    // Un atributo `on…` nunca se escribe, aunque sea un texto (como react-dom/server).
    expect(html('function A() { return <img src="x.png" alt="" onerror="alert(1)" onLoad="alert(2)" />; }', 'A')).toBe('<img src="x.png" alt=""/>');
  });

  it('llamar a dispatch o a un set… al dibujar se dice, con cómo arreglarlo', () => {
    expect(error("import { useReducer } from 'react';\nfunction A() { const [s, d] = useReducer((x) => x, 0); return <button onClick={d({ type: 'x' })}>x</button>; }")).toMatch(
      /^Línea 2: llamaste a `dispatch` mientras se dibujaba el componente.*onClick=\{\(\) => dispatch\(…\)\}/,
    );
    expect(error("import { useState } from 'react';\nfunction A() { const [s, set] = useState(0); set(1); return <p>{s}</p>; }")).toMatch(/llamaste a `setState`/);
    expect(runReactStep("import { useState } from 'react';\nconst [a] = useState(1);", {}).error).toMatch(/se llama dentro de un componente/);
  });

  it('un objeto como hijo, un hook sin importar o un componente que no es función se explican', () => {
    expect(error('function A() { return <p>{{ name: "Ada" }}</p>; }')).toMatch(/Un objeto no se puede dibujar tal cual \(\{ name: "Ada" \}\)/);
    expect(error('function A() { const [s] = useState(0); return <p>{s}</p>; }')).toMatch(/useState no está definido: impórtalo de React/);
    expect(error('const B = 3;\nfunction A() { return <B />; }')).toMatch(/no es un componente/);
    expect(error('function A() { return <Missing />; }')).toMatch(/Missing no está definido/);
    expect(error('function A() { return <br>x</br>; }')).toMatch(/se cierra sola/);
  });

  it('el try del jugador atrapa sus errores, pero no el corte por pasos', () => {
    expect(html('function A() { try { null.x; } catch (e) { return <p>{e.message}</p>; } }', 'A')).toBe('<p>no se puede leer «x» de null</p>');
    expect(html('function A() { try { throw new Error("uy"); } catch ({ message }) { return <p>{message}</p>; } finally { } }', 'A')).toBe('<p>uy</p>');
    expect(error('function A() { try { while (true) {} } catch { return <p>x</p>; } }')).toBe(LOOP_MESSAGE);
  });

  it('una llamada dice si la función cambió lo que recibió', () => {
    const r = runReactStep('function keep(s) { return [...s, 1]; }\nfunction grow(s) { s.push(1); return s; }\nfunction deep(s) { s[0].n++; return [...s]; }', {
      calls: [
        { fn: 'keep', args: [[0]] },
        { fn: 'grow', args: [[0]] },
        { fn: 'deep', args: [[{ n: 1 }]] },
      ],
    });
    expect(r.calls.map((c) => c.ok && c.mutated)).toEqual([false, true, true]);
    expect(r.calls.map((c) => c.ok && c.value)).toEqual([{ kind: 'value', value: [0, 1] }, { kind: 'value', value: [0, 1] }, { kind: 'value', value: [{ n: 2 }] }]);
  });

  it('la vista previa es una página con la CSP de los marcos aislados, sin los manejadores', () => {
    const run = runReactStep('function A() { return <a href="#ruta" onClick={() => 1}>ir</a>; }', { renders: [{ component: 'A' }] });
    const page = reactPreview(run, [{}])!;
    expect(page).toMatch(/^<!doctype html><html lang="es"><head><meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
    expect(page).toContain('<a data-href="#ruta">ir</a>');
    expect(page).not.toContain('data-on');
  });
});

describe('el contenido de los talleres de React', () => {
  const inspectOf = (i: Inspect | undefined) => i ?? {};
  const grade = (w: (typeof REACT_WORKSHOPS)[number], step: number, code: string) => {
    const s = w.steps[step];
    return gradeStep(s, runReactStep(code, inspectOf(s.inspect)), code);
  };

  for (const w of REACT_WORKSHOPS) {
    describe(w.title, () => {
      w.steps.forEach((step, i) => {
        it(`paso ${i + 1}: falla con su código de partida, pasa con su solución y con cada forma correcta, y cada error típico hace fallar su prueba`, () => {
          const start = stepStart(w, i);
          expect(grade(w, i, start).some((r) => !r.passed), 'el código de partida ya pasa todo').toBe(true);
          const run = runReactStep(step.solution, inspectOf(step.inspect));
          expect(run.error).toBeNull();
          expect(run.react!.renders.filter((r) => !r.ok)).toEqual([]);
          expect(grade(w, i, step.solution).filter((r) => !r.passed).map((r) => r.text)).toEqual([]);
          for (const v of REACT_VARIANTS.filter((x) => x.workshop === w.id && x.step === i)) {
            expect(grade(w, i, v.code(step.solution)).filter((r) => !r.passed).map((r) => r.text), v.what).toEqual([]);
          }
          const mistakes = REACT_MISTAKES.filter((x) => x.workshop === w.id && x.step === i);
          for (const m of mistakes) expect(grade(w, i, m.code(step.solution))[m.test].passed, m.what).toBe(false);
          // Cada prueba del paso tiene al menos un error típico que la hace fallar.
          expect([...new Set(mistakes.map((m) => m.test))].sort((a, b) => a - b), 'pruebas sin un error típico').toEqual(step.tests.map((_, t) => t));
        });

        it(`paso ${i + 1}: la solución y cada forma correcta dibujan lo mismo que react-dom/server`, () => {
          const codes = [step.solution, ...REACT_VARIANTS.filter((x) => x.workshop === w.id && x.step === i).map((v) => v.code(step.solution))];
          for (const code of codes) {
            const run = runReactStep(code, inspectOf(step.inspect));
            (step.inspect?.renders ?? []).forEach((r, k) => {
              const mine = run.react!.renders[k];
              expect(mine.ok && mine.html, `${r.component} ${JSON.stringify(r.props)}`).toBe(real(code, r.component, r.props ?? {}).html);
            });
          }
        });
      });
    });
  }
});

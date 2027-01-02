// El motor de Selectores, un caso fijo por cada forma que acepta: lo que toma cada selector de este árbol es lo que tomó
// `document.querySelectorAll` de Chromium (Playwright, un documento `<!doctype html>` con el árbol en `<body>`), y
// e2e/estatico/selectores.e2e.ts lo compara además en miles de árboles y selectores al azar. Después, lo que el motor
// rechaza: lo que Chromium también rechaza (`invalid`) y lo que Chromium acepta pero este puzzle no (`unsupported`),
// con el mensaje que lee el jugador, y el costo de un selector en caracteres.

import { describe, expect, it } from 'vitest';
import { buildDoc, parse, select, type El } from './selector';

// Los índices van en el orden del HTML: 0 la bodega, 1 el título, 2 el estante A, 3–5 sus cajas, 6 la línea, 7 el otro
// estante, 8 su primera caja, 9 la bolsa, 10 lo de la bolsa, 11 la segunda caja y 12 la nota.
const TREE: El[] = [
  {
    tag: 'section', id: 's', class: 'bodega', children: [
      { tag: 'h2', text: 'Bodega' },
      { tag: 'ul', id: 'a', class: 'estante', children: [
        { tag: 'li', class: 'caja fragil', attrs: [['data-destino', 'marte']] },
        { tag: 'li', class: 'caja', attrs: [['data-destino', 'marte-norte']] },
        { tag: 'li', class: 'caja', attrs: [['data-destino', 'luna marte']] },
      ] },
      { tag: 'hr' },
      { tag: 'ul', class: 'estante', children: [
        { tag: 'li', class: 'caja', attrs: [['data-destino', 'base-marte']], children: [{ tag: 'ul', class: 'bolsa', children: [{ tag: 'li' }] }] },
        { tag: 'li', class: 'caja' },
      ] },
      { tag: 'p', class: 'nota', attrs: [['data-lang', 'es-CL']] },
    ],
  },
];

/** [selector, lo que tomó Chromium]. */
const MEASURED: [string, number[]][] = [
  ["li", [3, 4, 5, 8, 10, 11]],
  ["LI", [3, 4, 5, 8, 10, 11]],
  ["*", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  [".caja", [3, 4, 5, 8, 11]],
  [".caja.fragil", [3]],
  ["li.caja", [3, 4, 5, 8, 11]],
  ["#a", [2]],
  ["ul#a", [2]],
  ["#a.estante", [2]],
  ["[data-destino]", [3, 4, 5, 8]],
  ["[data-destino=marte]", [3]],
  ["[data-destino=\"marte\"]", [3]],
  ["[data-destino='marte']", [3]],
  ["[ data-destino = marte ]", [3]],
  ["[DATA-DESTINO=marte]", [3]],
  ["[data-destino=MARTE]", []],
  ["[data-destino=\"\"]", []],
  ["[data-destino~=marte]", [3, 5]],
  ["[data-lang|=es]", [12]],
  ["[data-destino^=marte]", [3, 4]],
  ["[data-destino$=marte]", [3, 5, 8]],
  ["[data-destino*=ar]", [3, 4, 5, 8]],
  ["[data-destino^=\"\"]", []],
  [".Caja", []],
  ["#A", []],
  [":first-child", [0, 1, 3, 8, 9, 10]],
  ["li:first-child", [3, 8, 10]],
  ["li:last-child", [5, 10, 11]],
  [":FIRST-CHILD", [0, 1, 3, 8, 9, 10]],
  ["li:nth-child(2)", [4, 11]],
  ["li:nth-child(+2)", [4, 11]],
  ["li:nth-child(odd)", [3, 5, 8, 10]],
  ["li:nth-child(EVEN)", [4, 11]],
  ["li:nth-child(2n+1)", [3, 5, 8, 10]],
  ["li:nth-child(-n+2)", [3, 4, 8, 10, 11]],
  ["li:nth-child(n+2)", [4, 5, 11]],
  ["li:nth-child( 2n - 1 )", [3, 5, 8, 10]],
  ["li:nth-child(2n- 1)", [3, 5, 8, 10]],
  ["li:NTH-CHILD(2N)", [4, 11]],
  ["li:nth-child(0)", []],
  ["li:nth-child(3n)", [5]],
  ["li:nth-child(-2n+5)", [3, 5, 8, 10]],
  ["li:not(.fragil)", [4, 5, 8, 10, 11]],
  ["li:not(.fragil,[data-destino^=l])", [4, 8, 10, 11]],
  [":not(:first-child)", [2, 4, 5, 6, 7, 11, 12]],
  ["li:not(:not(.fragil))", [3]],
  ["li:not(*)", []],
  ["ul li", [3, 4, 5, 8, 10, 11]],
  ["ul > li", [3, 4, 5, 8, 10, 11]],
  ["ul>li", [3, 4, 5, 8, 10, 11]],
  ["section  li", [3, 4, 5, 8, 10, 11]],
  ["hr + ul", [7]],
  ["hr+ul", [7]],
  ["h2 ~ ul", [2, 7]],
  ["h2~*", [2, 6, 7, 12]],
  ["li, p", [3, 4, 5, 8, 10, 11, 12]],
  ["li,p", [3, 4, 5, 8, 10, 11, 12]],
  ["body > section", [0]],
  ["body>*", [0]],
  ["html li", [3, 4, 5, 8, 10, 11]],
  ["head", []],
  ["head + body section", [0]],
  ["li li", [10]],
  [".estante > .caja:last-child", [5, 11]],
  ["section > :nth-child(odd)", [1, 6, 12]],
  ["#a ~ * li", [8, 10, 11]],
  [":first-child > *", [1, 2, 6, 7, 9, 10, 12]],
  ["html:first-child section", [0]],
  ["html:last-child section", [0]],
  ["html:nth-child(1) section", [0]],
  ["html:not(:first-child) section", []],
  ["body:first-child section", []],
  ["body:last-child section", [0]],
];

const doc = buildDoc(TREE);
const take = (src: string) => {
  const r = parse(src);
  if (!r.ok) throw new Error(`${src}: ${r.message}`);
  return select(doc, r.list);
};

describe('el motor de Selectores toma lo mismo que Chromium', () => {
  it('recorre el árbol en el orden del HTML', () => {
    expect(doc.elements.map((e) => e.tag)).toEqual(['section', 'h2', 'ul', 'li', 'li', 'li', 'hr', 'ul', 'li', 'ul', 'li', 'li', 'p']);
  });

  for (const [src, chromium] of MEASURED) {
    it(JSON.stringify(src), () => expect(take(src)).toEqual(chromium));
  }
});

describe('lo que el motor rechaza, con un mensaje', () => {
  /** [selector, mensaje]. Chromium también los rechaza: `querySelectorAll` lanza un SyntaxError. */
  const INVALID: [string, string][] = [
    ['', 'Escribe un selector.'],
    ['li >', 'Falta a quién después de «>».'],
    ['> li', 'Antes de «>» falta a quién.'],
    ['li > > p', 'Dos combinadores seguidos: falta a quién entre ellos.'],
    ['li,', 'Después de la coma falta otro selector.'],
    [',li', 'Antes de la coma falta un selector.'],
    ['li.', 'Falta el nombre de la clase después del punto.'],
    ['.1a', 'El nombre de la clase después del punto no puede empezar con un número.'],
    ['#', 'Falta el id después de «#».'],
    ['1li', 'Una etiqueta no puede empezar con un número.'],
    ['ul>li*', '«*» no va ahí.'],
    ['li)', 'Sobra un «)».'],
    ['[data-destino=1]', 'Un valor sin comillas no puede empezar con un número: ponlo entre comillas.'],
    ['[data-destino=a b]', 'En «[data-destino=…]» falta «]», o el valor lleva espacios y necesita comillas.'],
    ['li:', 'Después de «:» falta el nombre, como `first-child`.'],
    ['li:nth-child', '`:nth-child` necesita paréntesis: `:nth-child(…)`.'],
    ['li:nth-child(2 n)', '`:nth-child(…)` lleva un número (`2`), `odd`, `even` o una fórmula como `2n+1`.'],
    ['li:not()', '`:not()` necesita un selector adentro.'],
  ];
  for (const [src, message] of INVALID) {
    it(`${JSON.stringify(src)} no es un selector`, () => expect(parse(src)).toEqual({ ok: false, kind: 'invalid', message }));
  }

  /** Lo que Chromium acepta (o a veces no), pero este puzzle no: el mensaje dice qué vale aquí. */
  const UNSUPPORTED: [string, string][] = [
    ['a:hover', '`:hover` depende de lo que hace la persona, y aquí nadie toca nada: elige por lo que dice el HTML.'],
    ['li::before', 'Aquí no valen los pseudoelementos como `::before`: toman una parte de un elemento, no el elemento.'],
    ['li:has(p)', 'Aquí no vale `:has()`. Valen `:first-child`, `:last-child`, `:nth-child(…)` y `:not(…)`.'],
    ['li:nth-of-type(2)', 'Aquí no vale `:nth-of-type()`. Valen `:first-child`, `:last-child`, `:nth-child(…)` y `:not(…)`.'],
    ['li:first-chld', 'Aquí no vale `:first-chld`. Valen `:first-child`, `:last-child`, `:nth-child(…)` y `:not(…)`.'],
    ['li:not(ul li)', 'Dentro de `:not()` va un selector sin espacios ni combinadores, como `.fragil` o `li:first-child`.'],
    ['li:nth-child(2n of .caja)', 'Aquí no vale `of` dentro de `:nth-child()`.'],
    ['[class~=caja]', 'Para elegir por clase usa el punto, como `.caja`: aquí `[class…]` no vale.'],
    ['[id=a]', 'Para elegir por id usa `#`, como `#b`: aquí `[id…]` no vale.'],
    ['[data-destino=marte i]', 'Aquí no valen las marcas `i` ni `s` al final de un atributo.'],
    ['[data-destino', 'Falta cerrar el «[» con «]».'],
    ['[data-destino="marte]', 'Falta cerrar la comilla «"».'],
    ['.caña', 'Aquí no vale «ñ» en un nombre: los del HTML usan letras sin tilde, números, `-` y `_`.'],
    ['li\\:x', 'Aquí no valen los escapes con `\\`: los nombres del HTML no los necesitan.'],
    ['*|li', 'Aquí no valen los espacios de nombres con `|`.'],
    ['& li', 'Aquí no vale `&`: es del CSS anidado.'],
    ['li/* x */', 'Aquí no valen comentarios dentro del selector.'],
    ['li'.repeat(101), 'El selector pasa de 200 caracteres.'],
    // Chromium toma [] con `li\u0000`, y con `li:nth-child(2147483647n+1)` no toma ni el primero.
    ['li\u0000', 'Aquí no vale el carácter nulo.'],
    ['li:nth-child(1000n+1)', 'Aquí los números de `:nth-child()` van hasta 999.'],
    ['li:nth-child(n-1000)', 'Aquí los números de `:nth-child()` van hasta 999.'],
  ];
  for (const [src, message] of UNSUPPORTED) {
    it(`${JSON.stringify(src.slice(0, 30))} no vale aquí`, () => expect(parse(src)).toEqual({ ok: false, kind: 'unsupported', message }));
  }
});

describe('lo que cuesta un selector', () => {
  const cost = (src: string) => {
    const r = parse(src);
    return r.ok ? r.cost : NaN;
  };

  it('cada carácter cuenta; los espacios, solo el que dice «dentro de»', () => {
    expect(cost('li')).toBe(2);
    expect(cost('  li  ')).toBe(2);
    expect(cost('#b li')).toBe(5);
    expect(cost('#b    li')).toBe(5);
    expect(cost('ul > li')).toBe(cost('ul>li'));
    expect(cost('li , p')).toBe(cost('li,p'));
    expect(cost('[ data-destino = marte ]')).toBe(cost('[data-destino=marte]'));
    expect(cost('li:nth-child( 2n + 1 )')).toBe(cost('li:nth-child(2n+1)'));
    expect(cost(':not( .a , .b )')).toBe(cost(':not(.a,.b)'));
  });

  it('lo de adentro de las comillas cuenta entero, espacios incluidos', () => {
    expect(cost('[data-destino="luna marte"]')).toBe('[data-destino="luna marte"]'.length);
    expect(cost('[data-destino="marte"]')).toBe(cost('[data-destino=marte]') + 2);
  });
});

describe('los atributos que HTML compara sin mayúsculas', () => {
  // Medido en Chromium: en `type`, `lang` y los demás de la lista de HTML el valor no distingue mayúsculas; en `data-*`, sí.
  const tree: El[] = [
    {
      tag: 'ul',
      children: [
        { tag: 'li', attrs: [['type', 'TEXT']] },
        { tag: 'li', attrs: [['type', 'text']] },
        { tag: 'li', attrs: [['lang', 'en-US']] },
        { tag: 'li', attrs: [['data-x', 'A']] },
      ],
    },
  ];
  const measured: [string, number[]][] = [
    ['[type=text]', [1, 2]],
    ['[type=TEXT]', [1, 2]],
    ['[TYPE^=te]', [1, 2]],
    ['[lang|=EN]', [3]],
    ['[lang$=us]', [3]],
    ['[data-x=a]', []],
    ['[data-x=A]', [4]],
  ];
  const d = buildDoc(tree);
  for (const [src, chromium] of measured) {
    it(JSON.stringify(src), () => {
      const r = parse(src);
      if (!r.ok) throw new Error(r.message);
      expect(select(d, r.list)).toEqual(chromium);
    });
  }
});

describe('los espacios que CSS no cuenta como espacio', () => {
  it('el espacio no separable no es un espacio: Chromium rechaza `:nth-child(\\u00a02)` y lee `ul\\u00a0li` como un nombre', () => {
    expect(parse('li:nth-child(\u00a02)')).toMatchObject({ ok: false, kind: 'invalid' });
    expect(parse('ul\u00a0li')).toEqual({
      ok: false,
      kind: 'unsupported',
      message: 'Aquí no vale un espacio raro (no separable) en un nombre: los del HTML usan letras sin tilde, números, `-` y `_`.',
    });
    expect(parse('ul >\vli')).toEqual({ ok: false, kind: 'invalid', message: 'Un espacio raro no va ahí.' });
  });
});

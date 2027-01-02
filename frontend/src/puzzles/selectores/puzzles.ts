// Los diez puzzles de Selectores, de fácil a difícil: ocho los abre «Selectores» de HTML y CSS (etiqueta, clase, id,
// «dentro de», hijo, hermanos, atributos, primero y último, y la lista con coma) y dos el jefe de CSS (`:nth-child` y
// `:not`). En cada uno, la bodega de la nave es un árbol de HTML con algunos elementos marcados, y el selector tiene que
// tomar justo esos. Una prueba (puzzles.test.ts) resuelve cada uno con su selector de referencia, busca selectores más
// cortos y prueba las trampas: selectores que tomarían lo marcado por casualidad y no por lo que pide el puzzle.

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';
import { buildDoc, parse, select, type El } from './selector';

export interface SelectoresDef extends PuzzleDef {
  /** Qué hay que tomar, en mini-markdown. */
  statement: string;
  /** Qué NO hay que tomar aunque se parezca, en mini-markdown. */
  avoid: string;
  /** Los hijos de `<body>`: la bodega. */
  tree: readonly El[];
  /** El selector más corto que se conoce, el de referencia (una prueba dice que no hay uno más corto). */
  solution: string;
  /** Por qué funciona, en mini-markdown: se muestra al resolverlo. */
  explain: string;
}

type Props = Omit<El, 'tag' | 'children'>;

/** Un elemento con sus hijos: `h('li', { class: 'caja', text: 'Vidrio', mark: true })`. */
function h(tag: string, props: Props = {}, ...children: El[]): El {
  return children.length ? { tag, ...props, children } : { tag, ...props };
}

const caja = (text: string, props: Props = {}) => h('li', { class: 'caja', text, ...props });
const m = { mark: true } as const;

export const SELECTORES: SelectoresDef[] = [
  {
    id: 'las-notas',
    title: 'Las notas de la bodega',
    difficulty: 1,
    statement: 'Toma todos los **párrafos** (`<p>`) de la bodega, estén donde estén. Un selector con solo el nombre de una etiqueta toma cada elemento de esa etiqueta.',
    avoid: 'El `<div class="nota">`: es una nota, pero no es un párrafo.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('h2', { text: 'Bodega de carga' }),
        h('p', { text: 'Revisar las amarras antes de despegar.', ...m }),
        h('ul', { class: 'estante' }, caja('Tornillos'), h('li', { class: 'caja' }, h('p', { text: 'Abrir con cuidado.', ...m }))),
        h('div', { class: 'nota', text: 'Mensaje de voz: 3 min' }),
        h('p', { class: 'nota', text: 'Contar las cajas otra vez.', ...m }),
      ),
    ],
    solution: 'p',
    explain: '`p` toma cada `<p>`: el de arriba, el que va dentro de una caja y el que tiene clase. La clase `nota` del `<div>` no lo vuelve párrafo.',
  },
  {
    id: 'lo-fragil',
    title: 'Lo frágil',
    difficulty: 1,
    statement: 'Toma todo lo que tiene la clase `fragil`, sea caja o nota. Un punto antes del nombre elige por clase.',
    avoid: 'La caja con la clase `no-fragil` (es otra clase), la que dice «frágil» solo en su texto y la nota sin clase.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { class: 'estante' }, caja('Vidrio', { class: 'caja fragil', ...m }), caja('Dice «frágil» en la tapa'), caja('Piedras', { class: 'caja no-fragil' })),
        h('ul', { class: 'estante' }, caja('Herramientas'), caja('Lámparas', { class: 'fragil caja', ...m })),
        h('p', { class: 'fragil', text: 'Este lado hacia arriba.', ...m }),
        h('p', { text: 'Revisado el martes.' }),
      ),
    ],
    solution: '.fragil',
    explain: 'Una clase es una palabra entera de `class`: `.fragil` toma `class="caja fragil"` y `class="fragil caja"`, pero no `no-fragil`. El texto de adentro no cuenta.',
  },
  {
    id: 'el-estante-b',
    title: 'El estante B',
    difficulty: 1,
    statement: 'Toma todas las cajas (`<li>`) del estante con `id="b"`, también las chicas que van dentro de otra caja. Un espacio entre dos selectores es «dentro de», a cualquier profundidad.',
    avoid: 'Las cajas de los estantes A y C, y la lista `<ul>` que va dentro de una caja: no es una caja.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { id: 'a', class: 'estante' }, caja('Tornillos'), caja('Cables')),
        h('p', { text: 'El estante B se descarga primero.' }),
        h('ul', { id: 'b', class: 'estante' }, caja('Vidrio', m), h('li', { class: 'caja', text: 'Herramientas', ...m }, h('ul', { class: 'bolsa' }, caja('Llave', m), caja('Martillo', m)))),
        h('p', { text: 'El estante C, después.' }),
        h('ul', { id: 'c', class: 'estante' }, caja('Cuerdas')),
      ),
    ],
    solution: '#b li',
    explain: '`#b` elige el estante por su `id` y el espacio baja a todo lo que tiene dentro, a cualquier profundidad: por eso entran la llave y el martillo. Con `#b *` entraría también el `<ul>` de la bolsa.',
  },
  {
    id: 'sueltas-en-el-estante',
    title: 'Sueltas en el estante',
    difficulty: 2,
    statement: 'Toma las cajas que van **directo** en un estante (`class="estante"`), no las que van dentro de una bolsa. `>` toma solo a los hijos, sin bajar más.',
    avoid: 'Las cajas que van en una bolsa: la llave y el martillo, dentro de «Herramientas», y los guantes del piso.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { class: 'estante' }, caja('Tornillos', m), h('li', { class: 'caja', text: 'Herramientas', ...m }, h('ul', { class: 'bolsa' }, caja('Llave'), caja('Martillo')))),
        h('ul', { class: 'estante' }, caja('Vidrio', m)),
        h('ul', { class: 'bolsa' }, caja('Guantes')),
      ),
    ],
    solution: '.estante>*',
    explain: '`.estante > *` pide que el padre sea el estante, y aquí es lo mismo que `.estante > li`: en un `<ul>` solo van `<li>`. La llave y el martillo están dentro del estante, pero su padre es la bolsa. Con un espacio, `.estante li`, entrarían.',
  },
  {
    id: 'justo-despues',
    title: 'Justo después de lo frágil',
    difficulty: 2,
    statement: 'Toma cada caja que va **justo después** de una caja frágil, en el mismo estante: hay que correrla para que no la aplaste. `A + B` toma el B que va inmediatamente después de un A.',
    avoid: 'Las que van dos o más lugares después, y la primera de cada estante.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { class: 'estante' }, caja('Vidrio', { class: 'caja fragil' }), caja('Piedras', m), caja('Tornillos')),
        h('ul', { class: 'estante' }, caja('Cables'), caja('Pintura'), caja('Lámparas', { class: 'caja fragil' }), caja('Herramientas', m)),
        h('ul', { class: 'estante' }, caja('Cuerdas'), caja('Tazas', { class: 'caja fragil' }), caja('Platos', { class: 'caja fragil', ...m }), caja('Libros', m)),
        h('ul', { class: 'estante' }, caja('Espejos', { class: 'caja fragil' })),
      ),
    ],
    solution: '.fragil+*',
    explain: '`.fragil + *` toma al hermano que sigue a cada frágil. Los platos también son frágiles y van justo después de las tazas, así que entran, y los libros van después de los platos. Los espejos no tienen a nadie después.',
  },
  {
    id: 'despues-de-la-linea',
    title: 'Después de la línea',
    difficulty: 2,
    statement: 'En cada muelle, lo que va **después** de la línea (`<hr>`) se descarga en Marte: tómalo todo, aunque no vaya justo al lado. `A ~ B` toma cada B que va después de un A, con el mismo padre.',
    avoid: 'Lo que va antes de la línea y el muelle 3, que no tiene línea. Tampoco las cajas sueltas del estante: va el estante entero, que ya las lleva.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('section', { class: 'muelle' }, h('h2', { text: 'Muelle 1' }), h('p', { text: 'Se queda en la nave.' }), h('hr'), h('p', { text: 'Repuestos del rover.', ...m }), h('ul', { class: 'estante', ...m }, caja('Semillas'), caja('Agua')), h('p', { text: 'Carta para la base.', ...m })),
        h('section', { class: 'muelle' }, h('h2', { text: 'Muelle 2' }), h('hr'), h('p', { text: 'Paneles solares.', ...m })),
        h('section', { class: 'muelle' }, h('h2', { text: 'Muelle 3' }), h('p', { text: 'Sin línea: todo se queda.' }), h('ul', { class: 'estante' }, caja('Cables')), h('p', { text: 'Revisar el martes.' })),
      ),
    ],
    solution: 'hr~*',
    explain: '`hr ~ *` toma a cada hermano que viene después de la línea, junto o no. Con `hr + *` saldría solo el primero de cada muelle. Las cajas del estante no son hermanas de la línea: van dentro del estante.',
  },
  {
    id: 'rumbo-a-marte',
    title: 'Rumbo a Marte',
    difficulty: 2,
    statement: 'Toma las cajas cuyo `data-destino` es exactamente `marte`. `[atributo=valor]` elige por lo que dice un atributo.',
    avoid: '`marte-norte`, `base-marte` y `luna marte` son otros destinos, y la caja con la clase `marte` va a la luna.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h(
          'ul',
          { class: 'estante' },
          caja('Oxígeno', { attrs: [['data-destino', 'marte']], ...m }),
          caja('Queso', { attrs: [['data-destino', 'luna']] }),
          caja('Taladro', { attrs: [['data-destino', 'marte-norte']] }),
        ),
        h(
          'ul',
          { class: 'estante' },
          caja('Antena', { class: 'caja marte', attrs: [['data-destino', 'luna']] }),
          caja('Semillas', { attrs: [['data-destino', 'base-marte']] }),
          caja('Agua', { attrs: [['data-destino', 'marte']], ...m }),
          caja('Cartas', { attrs: [['data-destino', 'luna marte']] }),
        ),
      ),
    ],
    solution: '[data-destino=marte]',
    explain: 'Con `=`, el valor tiene que ser igual entero: `marte-norte` y `base-marte` no son `marte`. Tampoco `luna marte`, que lleva dos palabras. Sin comillas vale porque `marte` es una sola palabra; `[data-destino="marte"]` es lo mismo.',
  },
  {
    id: 'las-puntas',
    title: 'Las puntas de cada estante',
    difficulty: 3,
    statement: 'Toma la **primera** y la **última** caja de cada estante: las que se ven desde el pasillo. Una coma junta dos selectores: toma lo de uno y lo del otro.',
    avoid: 'Las cajas del medio, y el título, los estantes y la bodega, aunque también sean primeros o últimos de su padre.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('h2', { text: 'Pasillo central' }),
        h('ul', { class: 'estante' }, caja('Tornillos', m), caja('Cables'), caja('Pintura', m)),
        h('ul', { class: 'estante' }, caja('Vidrio', m)),
        h('ul', { class: 'estante' }, caja('Cuerdas', m), caja('Tazas'), caja('Platos'), caja('Libros'), caja('Mapas'), caja('Sogas', m)),
        h('ul', { class: 'estante' }, caja('Agua', m), caja('Semillas', m)),
      ),
    ],
    solution: 'li:first-child,li:last-child',
    explain: '`li:first-child` toma la caja que abre cada estante y `li:last-child` la que lo cierra; el vidrio es las dos cosas. Sin el `li`, `:first-child` tomaría también el título y la bodega, que son primeros de su padre.',
  },
  {
    id: 'cada-tercera',
    title: 'Cada tercera caja',
    difficulty: 3,
    statement: 'El control de calidad abre la **tercera, la sexta, la novena**… caja de cada estante: tómalas. `:nth-child(…)` elige por posición y acepta una fórmula con `n`.',
    avoid: 'Las demás cajas y el estante que queda tercero en la bodega.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { class: 'estante' }, caja('Tornillos'), caja('Cables'), caja('Pintura', m), caja('Vidrio'), caja('Cuerdas'), caja('Tazas', m), caja('Platos')),
        h('ul', { class: 'estante' }, caja('Agua'), caja('Semillas'), caja('Queso', m), caja('Antena')),
        h('ul', { class: 'estante' }, caja('Libros'), caja('Guantes')),
        h('p', { text: 'Control de calidad: lo abierto vuelve a su lugar.' }),
      ),
    ],
    solution: 'li:nth-child(3n)',
    explain: 'En `3n`, la `n` vale 0, 1, 2…: `3n` da 0, 3, 6, 9, y la posición 0 no existe. Por eso toma la tercera y la sexta del primer estante y la tercera del segundo. El tercer estante tiene dos: no aporta ninguna.',
  },
  {
    id: 'menos-lo-fragil',
    title: 'Todo menos lo frágil',
    difficulty: 3,
    statement: 'La grúa se lleva todas las **cajas** (`class="caja"`) que **no** son frágiles. `:not(…)` toma lo que no cumple lo que va entre paréntesis.',
    avoid: 'Las cajas frágiles, la etiqueta del estante (es un `<li>`, pero no una caja) y la nota.',
    tree: [
      h(
        'section',
        { class: 'bodega' },
        h('ul', { class: 'estante' }, h('li', { class: 'rotulo', text: 'Estante 1' }), caja('Tornillos', m), caja('Vidrio', { class: 'caja fragil' }), caja('Piedras', { class: 'caja pesada', ...m })),
        h('ul', { class: 'estante' }, caja('Cables', m), caja('Lámparas', { class: 'fragil caja' }), caja('Tazas', { class: 'caja pesada fragil' }), h('li', { class: 'rotulo', text: 'Fin del estante 2' })),
        h('p', { class: 'nota', text: 'La grúa no levanta lo frágil.' }),
      ),
    ],
    solution: '.caja:not(.fragil)',
    explain: '`.caja:not(.fragil)` pide las dos cosas en el mismo elemento: tener la clase `caja` y no tener `fragil`. Con `li:not(.fragil)` entrarían las etiquetas de los estantes.',
  },
];

/** Los índices marcados, en el orden del HTML. */
export function marked(p: SelectoresDef): number[] {
  return buildDoc(p.tree)
    .elements.map((el, i) => (el.mark ? i : -1))
    .filter((i) => i >= 0);
}

export type Evaluation =
  | { ok: false; message: string }
  | {
      ok: true;
      /** Los índices que toma, en el orden del HTML. */
      taken: number[];
      cost: number;
      /** Marcados que no toma. */
      missing: number[];
      /** Los que toma sin estar marcados. */
      extra: number[];
    };

/** Lo que hace un selector con la bodega de un puzzle. */
export function evaluate(p: SelectoresDef, source: string): Evaluation {
  const parsed = parse(source);
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const doc = buildDoc(p.tree);
  const taken = select(doc, parsed.list);
  const want = new Set(marked(p));
  const got = new Set(taken);
  return {
    ok: true,
    taken,
    cost: parsed.cost,
    missing: [...want].filter((i) => !got.has(i)),
    extra: taken.filter((i) => !want.has(i)),
  };
}

/** El par: lo que cuesta el selector de referencia, en caracteres (los espacios solo cuentan si son «dentro de»). */
export function parOf(p: SelectoresDef): number {
  const r = parse(p.solution);
  if (!r.ok) throw new Error(`${p.id}: la solución no se lee (${r.message})`);
  return r.cost;
}

export function starsFor(cost: number, par: number): 1 | 2 | 3 {
  if (cost <= par) return 3;
  return cost <= par + Math.max(3, Math.ceil(par * 0.3)) ? 2 : 1;
}

export function selectoresResult(cost: number, par: number): PuzzleResult {
  return { stars: starsFor(cost, par), detail: `${plural(cost, 'carácter', 'caracteres')} (par ${par})` };
}

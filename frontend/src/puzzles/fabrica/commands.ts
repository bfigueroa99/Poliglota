// La documentación de las órdenes de la Fábrica, para la pantalla: cómo se escribe cada una en JavaScript y
// TypeScript, en Python y en el protocolo de líneas (cualquier otro lenguaje). Toda orden está aquí.

import type { CommandRow } from '../codigo/Programa';
import type { Lang } from '../codigo/run';
import type { FabricaDef } from './puzzles';
import { ITEM_NAMES } from './sim';

export const COMMANDS: readonly CommandRow[] = [
  {
    name: 'place',
    js: "place('belt', x, y, 'east')",
    py: 'place("belt", x, y, "east")',
    line: 'place belt 3 0 east',
    does:
      'Pone un edificio en una casilla de piso: `belt` (cinta), `smelter` (horno), `press` (prensa) o `mixer` ' +
      '(mezcladora; su receta, `alloy` o `module`, va de quinto argumento). Mira hacia `north`, `south`, `east` o ' +
      '`west`. Devuelve si pudo (un muro o una casilla ocupada no dejan).',
    price: 'cinta 1, horno y prensa 4, mezcladora 6',
  },
  {
    name: 'remove',
    js: 'remove(x, y)',
    py: 'remove(x, y)',
    line: 'remove 3 0',
    does: 'Saca el edificio de esa casilla y descuenta su costo. Devuelve si había uno.',
    price: 'devuelve el costo',
  },
  {
    name: 'tile',
    js: 'tile(x, y)',
    py: 'tile(x, y)',
    line: 'tile 3 0',
    does:
      'Qué hay en una casilla: `kind` (`floor`, `wall`, `source`, `receiver` o el edificio) y `dir`; en una fuente, ' +
      'también `item` y `every`; en una mezcladora, `recipe`. Fuera de la cubierta da `null` (`None` en Python; ' +
      '`err range` en el protocolo).',
    price: 'gratis',
  },
  { name: 'size', js: 'size()', py: 'size()', line: 'size', does: 'El tamaño de la cubierta: `{ width, height }` (en Python, `(width, height)`).', price: 'gratis' },
  { name: 'cost', js: 'cost()', py: 'cost()', line: 'cost', does: 'Lo que cuesta lo que llevas armado.', price: 'gratis' },
  {
    name: 'goal',
    js: 'goal()',
    py: 'goal()',
    line: 'goal',
    does: 'El pedido: `{ item, count, ticks }` (en Python, `(item, count, ticks)`).',
    price: 'gratis',
  },
  {
    name: 'print',
    js: "print('hola', x)",
    py: 'print("hola", x)',
    line: '(tu salida de errores)',
    does: 'Escribe en la consola, para depurar. En JavaScript también sirve `console.log`.',
    price: 'gratis',
  },
];

/** El pedido en palabras: «5 minerales en 25 tics». */
export function goalText(p: Pick<FabricaDef, 'goal' | 'ticks'>): string {
  const { item, count } = p.goal;
  return `${count} ${count === 1 ? ITEM_NAMES[item].one : ITEM_NAMES[item].many} en ${p.ticks} tics`;
}

/** El programa con que empieza el editor: el pedido en un comentario y una cinta de ejemplo. */
export function starterFor(p: FabricaDef, lang: Lang): string {
  const head = `${p.title} · Pedido: ${goalText(p)} · Par: costo ${p.par}`;
  if (lang === 'python') {
    return `# ${head}\n# Las órdenes están en «Órdenes de la fábrica», más abajo.\n\nplace("belt", 1, 0, "east")\n`;
  }
  const body = lang === 'typescript' ? `const x: number = 1;\nplace('belt', x, 0, 'east');\n` : `place('belt', 1, 0, 'east');\n`;
  return `// ${head}\n// Las órdenes están en «Órdenes de la fábrica», más abajo.\n\n${body}`;
}

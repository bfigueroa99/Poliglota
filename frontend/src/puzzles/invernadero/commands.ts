// La documentación de las órdenes del bot, para la pantalla: cómo se escribe cada una en JavaScript y TypeScript, en
// Python y en el protocolo de líneas (cualquier otro lenguaje). Toda orden está aquí: la referencia del género tiene
// la documentación incompleta, y es una de las quejas (docs/replica/invernadero/recon.md).

import type { Lang } from './run';
import { CROP_NAMES, CROPS } from './sim';
import type { InvernaderoDef } from './puzzles';

export interface CommandDoc {
  /** El nombre, para marcar las nuevas de cada puzzle. */
  name: string;
  js: string;
  py: string;
  line: string;
  /** Qué hace y qué devuelve, en mini-markdown. */
  does: string;
  /** Si gasta batería. */
  acts: boolean;
}

export const COMMANDS: readonly CommandDoc[] = [
  {
    name: 'move',
    js: "move('east')",
    py: 'move("east")',
    line: 'move east',
    does: 'Avanza una casilla: `north`, `south`, `east` o `west`. Devuelve si pudo (un borde o un pilar lo frenan).',
    acts: true,
  },
  {
    name: 'harvest',
    js: 'harvest()',
    py: 'harvest()',
    line: 'harvest',
    does: 'Cosecha lo que hay. Devuelve el cultivo; o `lost` si estaba verde (se pierde), `pest` si tenía plaga (se saca) o `empty`.',
    acts: true,
  },
  {
    name: 'plant',
    js: "plant('lettuce')",
    py: 'plant("lettuce")',
    line: 'plant lettuce',
    does: 'Siembra `lettuce` o `tomato` (en bandeja con luz) o `mushroom` (en sombra). Devuelve si pudo.',
    acts: true,
  },
  { name: 'water', js: 'water()', py: 'water()', line: 'water', does: 'Riega la casilla con agua del tanque. Devuelve si pudo.', acts: true },
  { name: 'refill', js: 'refill()', py: 'refill()', line: 'refill', does: 'Llena el tanque. Solo funciona en el muelle (donde empieza el bot).', acts: true },
  { name: 'wait', js: 'wait()', py: 'wait()', line: 'wait', does: 'No hace nada durante un tic: las plantas crecen.', acts: true },
  {
    name: 'look',
    js: 'look()',
    py: 'look()',
    line: 'look',
    does: 'Mira la casilla del bot: `floor` (`tray`, `dark` o `pillar`), `crop` (o nada), `state` (`none`, `growing`, `ripe` o `pest`), `water` y `left` (tics que le faltan).',
    acts: false,
  },
  {
    name: 'cell',
    js: 'cell(x, y)',
    py: 'cell(x, y)',
    line: 'cell 3 2',
    does: 'Lo mismo que `look`, para cualquier casilla. Fuera de la bahía da `null` (`None` en Python; `err range` en el protocolo).',
    acts: false,
  },
  { name: 'pos', js: 'pos()', py: 'pos()', line: 'pos', does: 'Dónde está el bot: `{ x, y }` (en Python, `(x, y)`).', acts: false },
  { name: 'size', js: 'size()', py: 'size()', line: 'size', does: 'El tamaño de la bahía: `{ width, height }` (en Python, `(width, height)`).', acts: false },
  { name: 'battery', js: 'battery()', py: 'battery()', line: 'battery', does: 'La batería que queda.', acts: false },
  { name: 'tank', js: 'tank()', py: 'tank()', line: 'tank', does: 'El agua que queda en el tanque.', acts: false },
  { name: 'count', js: "count('tomato')", py: 'count("tomato")', line: 'count tomato', does: 'Cuántos llevas cosechados de un cultivo.', acts: false },
  { name: 'need', js: "need('tomato')", py: 'need("tomato")', line: 'need tomato', does: 'Cuántos te faltan de un cultivo para la meta.', acts: false },
  {
    name: 'print',
    js: "print('hola', x)",
    py: 'print("hola", x)',
    line: '(tu salida de errores)',
    does: 'Escribe en la consola, para depurar. En JavaScript también sirve `console.log`.',
    acts: false,
  },
];

/** La meta en palabras: «5 lechugas y 6 hongos». */
export function goalText(p: Pick<InvernaderoDef, 'goal'>): string {
  const parts = CROPS.filter((c) => p.goal[c]).map((c) => `${p.goal[c]} ${p.goal[c] === 1 ? CROP_NAMES[c].one : CROP_NAMES[c].many}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0];
}

/** El programa con que empieza el editor: la meta en un comentario y las dos primeras órdenes. */
export function starterFor(p: InvernaderoDef, lang: Lang): string {
  const head = `${p.title} · Meta: ${goalText(p)} · Batería: ${p.battery} · Par: ${p.par}`;
  if (lang === 'python') {
    return `# ${head}\n# Las órdenes del bot están en «Comandos del bot», más abajo.\n\nmove("east")\nharvest()\n`;
  }
  const typed = lang === 'typescript' ? `const steps: number = 1;\n\nfor (let i = 0; i < steps; i++) {\n  move('east');\n  harvest();\n}\n` : `move('east');\nharvest();\n`;
  return `// ${head}\n// Las órdenes del bot están en «Comandos del bot», más abajo.\n\n${typed}`;
}

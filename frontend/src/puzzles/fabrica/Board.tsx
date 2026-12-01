// La cubierta de producción en pantalla: el piso, los muros, las fuentes, la bodega, los edificios que armó el
// programa y las piezas que van por las cintas. Es una pantalla oscura en los dos temas, como el editor Vim. Cada
// pieza y cada máquina tiene su forma, no solo su color, y lo que pasa también va en palabras (`role="img"`).

import type { CSSProperties, ReactElement } from 'react';
import { ITEM_NAMES, KIND_NAMES, type Dir, type Factory, type Item, type Kind } from './sim';

const ROTATE: Record<Dir, number> = { east: 0, south: 90, west: 180, north: 270 };

/** La forma de cada pieza, en una caja de 24×24. */
const ITEM_SHAPES: Record<Item, ReactElement> = {
  // Mineral: una piedra irregular.
  ore: <path d="M6 15l2-6 5-2 5 3 1 6-4 3h-6z" />,
  // Hielo: un cristal de seis lados.
  ice: <path d="M12 5l6 3.5v7L12 19l-6-3.5v-7z" />,
  // Metal: una barra.
  metal: <rect x="5" y="9" width="14" height="6" rx="1.5" />,
  // Lámina: un cuadrado plano.
  plate: <rect x="6.5" y="6.5" width="11" height="11" rx="0.5" />,
  // Aleación: un rombo.
  alloy: <path d="M12 5l7 7-7 7-7-7z" />,
  // Módulo: un chip con patas.
  module: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1" />
      <path d="M9.5 4.5v2.5M14.5 4.5v2.5M9.5 17v2.5M14.5 17v2.5M4.5 9.5H7M4.5 14.5H7M17 9.5h2.5M17 14.5h2.5" className="fab-pins" />
    </>
  ),
};

function ItemIcon({ item, small }: { item: Item; small?: boolean }) {
  return (
    <svg className={`fab-item is-${item}${small ? ' is-small' : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ITEM_SHAPES[item]}
    </svg>
  );
}

/** Las máquinas: un horno (con su llama), una prensa (con su placa) y una mezcladora (con sus dos entradas). */
const MACHINE_SHAPES: Record<Exclude<Kind, 'belt'>, ReactElement> = {
  smelter: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M12 16c-2 0-3-1.3-3-3 0-1.6 1.4-2.4 1.8-4 1 .9 1.4 1.8 1.5 2.6.6-.4.9-1 1-1.6 1 1 1.7 2 1.7 3 0 1.7-1 3-3 3z" className="fab-mark" />
    </>
  ),
  press: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M8 9h8M12 9v4M8.5 13h7" className="fab-mark" />
    </>
  ),
  mixer: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M8 9l4 4 4-4M12 13v3" className="fab-mark" />
    </>
  ),
};

/** Una flecha hacia el este; se gira hacia donde mira el edificio. */
function Arrow({ dir, className }: { dir: Dir; className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ transform: `rotate(${ROTATE[dir]}deg)` }}>
      <path d="M7 7l5 5-5 5M13 7l5 5-5 5" />
    </svg>
  );
}

/** La cubierta en palabras, para quien no ve la grilla. */
export function describeFactory(f: Factory): string {
  let belts = 0;
  let machines = 0;
  for (const p of f.layout()) {
    if (p.kind === 'belt') belts++;
    else machines++;
  }
  const goal = f.def.goal;
  const parts = [
    `Cubierta de ${f.width} por ${f.height}`,
    `${belts} ${belts === 1 ? 'cinta' : 'cintas'} y ${machines} ${machines === 1 ? 'máquina' : 'máquinas'}`,
    `${f.items().length} en camino`,
    `llegaron ${f.delivered[goal.item]} de ${goal.count} ${ITEM_NAMES[goal.item].many}`,
    `tic ${f.tick} de ${f.def.ticks}`,
  ];
  return `${parts.join(', ')}.`;
}

export function Board({ factory }: { factory: Factory }) {
  const items = new Map(factory.items().map((i) => [`${i.x},${i.y}`, i]));
  const cells: ReactElement[] = [];
  for (let y = 0; y < factory.height; y++) {
    for (let x = 0; x < factory.width; x++) {
      const ground = factory.ground(x, y)!;
      const b = factory.building(x, y);
      const item = items.get(`${x},${y}`);
      const classes = ['fab-cell'];
      let content: ReactElement | null = null;
      let title: string | undefined;
      if (ground === '#') classes.push('is-wall');
      else if (ground === 'R') {
        classes.push('is-receiver');
        title = 'bodega';
        content = (
          <svg className="fab-receiver" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 9l8-4 8 4v10H4z" />
            <path d="M8 19v-6h8v6" />
          </svg>
        );
      } else if (ground === 'S') {
        const s = factory.source(x, y)!;
        classes.push('is-source');
        title = `fuente de ${ITEM_NAMES[s.item].one}`;
        content = (
          <>
            <ItemIcon item={s.item} small />
            <Arrow dir={s.dir} className="fab-source-dir" />
          </>
        );
      } else if (b) {
        title = b.recipe ? `${KIND_NAMES[b.kind]} de ${ITEM_NAMES[b.recipe].one}` : KIND_NAMES[b.kind];
        if (b.kind === 'belt') {
          classes.push('is-belt');
          content = <Arrow dir={b.dir} className="fab-belt" />;
        } else {
          const state = factory.machineState(x, y)!;
          classes.push('is-machine', `is-${b.kind}`);
          if (state.busy > 0) classes.push('is-busy');
          content = (
            <>
              <svg className="fab-machine" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                {MACHINE_SHAPES[b.kind]}
              </svg>
              <Arrow dir={b.dir} className="fab-machine-dir" />
            </>
          );
        }
      }
      cells.push(
        <div key={`${x},${y}`} className={classes.join(' ')} title={title}>
          {content}
          {item && <ItemIcon item={item.item} />}
        </div>,
      );
    }
  }
  return (
    <div className="prg-board-wrap">
      <div className="fab-board" role="img" aria-label={describeFactory(factory)} style={{ '--cols': factory.width } as CSSProperties}>
        {cells}
      </div>
    </div>
  );
}

export { ItemIcon };

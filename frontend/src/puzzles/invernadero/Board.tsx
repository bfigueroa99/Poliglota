// La bahía en pantalla: una grilla de bandejas con sus plantas y el bot. Es una pantalla oscura en los dos temas,
// como el editor Vim y la consola. Lo que dice la grilla también va en palabras (la descripción de `role="img"` y el
// marcador): cada cultivo tiene además su forma, no solo su color.

import type { CSSProperties, ReactElement } from 'react';
import { CROP_NAMES, GROW, type Bay, type Cell, type Crop } from './sim';

const SHAPES: Record<Crop, ReactElement> = {
  // Una lechuga: hojas abiertas alrededor de un centro.
  lettuce: (
    <g className="inv-lettuce">
      <path d="M12 4c-3 2-6 4.5-6 8.5S8.7 20 12 20s6-3.5 6-7.5S15 6 12 4z" />
      <path d="M12 7v12M12 11l-3-2M12 14l3-2.5M12 17l-3.5-2" className="inv-vein" />
    </g>
  ),
  // Un tomate: redondo, con su corona de hojas arriba.
  tomato: (
    <g className="inv-tomato">
      <circle cx="12" cy="13.5" r="6.5" />
      <path d="M8.5 7.5l3.5 1.5 3.5-1.5M12 9V5.5" className="inv-leaf" />
    </g>
  ),
  // Un hongo: sombrero y pie.
  mushroom: (
    <g className="inv-mushroom">
      <path d="M4.5 12a7.5 6.5 0 0 1 15 0z" />
      <path d="M10 12v6.5h4V12" className="inv-stem" />
    </g>
  ),
};

function Plant({ cell }: { cell: Cell }) {
  if (!cell.crop) return null;
  const progress = Math.min(1, cell.age / GROW[cell.crop]);
  const ripe = progress >= 1 && !cell.pest;
  // Una planta chica es un brote; crece hasta su tamaño entero al madurar.
  const scale = 0.4 + 0.6 * progress;
  return (
    <svg className={`inv-plant${ripe ? ' is-ripe' : ''}${cell.pest ? ' is-pest' : ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g style={{ transform: `scale(${scale})`, transformOrigin: '12px 20px' }}>{SHAPES[cell.crop]}</g>
      {cell.pest && (
        <g className="inv-pest">
          <circle cx="7" cy="8" r="1.6" />
          <circle cx="17" cy="9" r="1.6" />
          <circle cx="12" cy="16" r="1.6" />
          <circle cx="6" cy="17" r="1.2" />
          <circle cx="18" cy="17" r="1.2" />
        </g>
      )}
    </svg>
  );
}

function Bot() {
  return (
    <svg className="inv-bot" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="4.5" y="6" width="15" height="12" rx="3" />
      <path d="M12 6V3.5" />
      <circle cx="12" cy="3" r="1.2" className="inv-bot-fill" />
      <circle cx="9.3" cy="11.5" r="1.4" className="inv-bot-fill" />
      <circle cx="14.7" cy="11.5" r="1.4" className="inv-bot-fill" />
      <path d="M9.5 15h5" />
    </svg>
  );
}

/** La descripción para quien no ve la grilla: tamaño, bot, plantas y plaga. */
export function describeBay(bay: Bay): string {
  let ripe = 0;
  let growing = 0;
  let pests = 0;
  for (const c of bay.cells) {
    if (!c.crop) continue;
    if (c.pest) pests++;
    else if (c.age >= GROW[c.crop]) ripe++;
    else growing++;
  }
  const parts = [
    `Bahía de ${bay.width} por ${bay.height}`,
    `el bot está en x ${bay.x}, y ${bay.y}`,
    `${ripe} ${ripe === 1 ? 'planta madura' : 'plantas maduras'}`,
    `${growing} creciendo`,
  ];
  if (pests) parts.push(`${pests} con plaga`);
  return `${parts.join(', ')}.`;
}

export function Board({ bay }: { bay: Bay }) {
  const watered = Boolean(bay.def.rules?.water);
  const cells: ReactElement[] = [];
  for (let y = 0; y < bay.height; y++) {
    for (let x = 0; x < bay.width; x++) {
      const cell = bay.at(x, y)!;
      const here = bay.x === x && bay.y === y;
      const dock = bay.def.start.x === x && bay.def.start.y === y;
      const classes = ['inv-cell', `is-${cell.floor}`];
      if (dock) classes.push('is-dock');
      if (cell.pest) classes.push('has-pest');
      cells.push(
        <div key={`${x},${y}`} className={classes.join(' ')} title={cell.crop ? CROP_NAMES[cell.crop].one : undefined}>
          {cell.floor !== 'pillar' && <Plant cell={cell} />}
          {watered && cell.floor !== 'pillar' && cell.water > 0 && <span className="inv-water" style={{ width: `${Math.min(100, cell.water * 20)}%` }} />}
          {here && <Bot />}
        </div>,
      );
    }
  }
  return (
    <div className="prg-board-wrap">
      <div className="inv-board" role="img" aria-label={describeBay(bay)} style={{ '--cols': bay.width } as CSSProperties}>
        {cells}
      </div>
    </div>
  );
}

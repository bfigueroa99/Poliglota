// Los accesorios de la mascota (core/cosmetics.ts, ACCESSORIES): un dibujo por accesorio, que se apoya en los puntos
// de la mascota (MascotAnchors, en su archivo): dónde tiene la cabeza, los ojos y el cuello con cada cara. Van dentro
// del <svg> de la mascota, en un grupo con la clase de la figura: saltan, se sacuden y se ladean con ella. Son
// decorativos, como la mascota.
//
// Los colores son de cada accesorio y no cambian con el tema; el contorno es el de la mascota (--mascot-stroke). El
// marco de los lentes es azul para que se distinga sobre la silueta de Peuco.

import type { CSSProperties } from 'react';
import type { AccessoryId } from '../core/cosmetics';
import type { MascotAnchors } from './mascots/types';

/** Los colores de los accesorios, iguales en todos los temas y en los dos modos. */
const COLORS = {
  '--acc-frame': '#3b6cff',
  '--acc-lens': '#ffffff',
  '--acc-scarf': '#20a594',
  '--acc-scarf-stripe': '#e6fffa',
  '--acc-hat': '#ff6f61',
  '--acc-hat-band': '#ffd2cc',
  '--acc-pompom': '#ffffff',
  '--acc-gold': '#ffcf3f',
  '--acc-gem': '#ff4f8b',
} as CSSProperties;

/** Lo que se dice de cada accesorio en la vitrina y en la tienda. */
export const ACCESSORY_BLURB: Record<AccessoryId, string> = {
  lentes: 'Lentes redondos, para leer código de cerca.',
  bufanda: 'Una bufanda a rayas, para las noches largas de depuración.',
  gorro: 'Un gorro de lana con pompón, para programar abrigado.',
  corona: 'Una corona dorada, para quien venció a muchos jefes.',
};

const r1 = (n: number) => Math.round(n * 10) / 10;

function Glasses({ eyes }: { eyes: MascotAnchors['eyes'] }) {
  const { l, r, size } = eyes;
  const lens = <circle className="acc-lens" cx={l[0]} cy={l[1]} r={size} />;
  if (!r) {
    const y = r1(l[1] - size * 0.2);
    return (
      <>
        {lens}
        <path className="acc-frame-line" d={`M${r1(l[0] - size)} ${y}l-8 -3M${r1(l[0] + size)} ${y}l4 0.5`} />
      </>
    );
  }
  // El puente, de un lente al otro, un poco arriba del centro; las patillas, cortas hacia afuera.
  const midY = r1(Math.min(l[1], r[1]) - size * 0.35);
  const bridge = `M${r1(l[0] + size)} ${r1(l[1] - size * 0.2)}Q${r1((l[0] + r[0]) / 2)} ${midY} ${r1(r[0] - size)} ${r1(r[1] - size * 0.2)}`;
  const arms = `M${r1(l[0] - size)} ${r1(l[1] - size * 0.2)}l-5 -2M${r1(r[0] + size)} ${r1(r[1] - size * 0.2)}l5 -2`;
  return (
    <>
      {lens}
      <circle className="acc-lens" cx={r[0]} cy={r[1]} r={size} />
      <path className="acc-frame-line" d={`${bridge}${arms}`} />
    </>
  );
}

function Scarf({ neck }: { neck: MascotAnchors['neck'] }) {
  const { x, y, w } = neck;
  const h = w / 2;
  // La vuelta al cuello (un poco curva, como si lo rodeara) y la punta que cuelga a un lado, con sus flecos.
  const wrap = `M${r1(x - h)} ${r1(y - 4)}Q${x} ${r1(y + 1.5)} ${r1(x + h)} ${r1(y - 4)}L${r1(x + h)} ${r1(y + 4)}Q${x} ${r1(y + 9.5)} ${r1(x - h)} ${r1(y + 4)}Z`;
  const tx = r1(x + h * 0.45);
  const tail = `M${tx} ${r1(y + 3)}l7 -0.5l1.5 15l-7 1.5Z`;
  const stripes = `M${r1(x - h * 0.45)} ${r1(y - 1)}v6M${x} ${r1(y + 0.5)}v6M${r1(tx + 1)} ${r1(y + 10)}l6.5 -0.7`;
  return (
    <>
      <path className="acc-scarf" d={tail} />
      <path className="acc-scarf" d={wrap} />
      <path className="acc-scarf-stripe" d={stripes} />
      <path className="acc-fringe" d={`M${r1(tx + 1)} ${r1(y + 19.5)}v3M${r1(tx + 4)} ${r1(y + 19)}v3M${r1(tx + 7)} ${r1(y + 18.5)}v3`} />
    </>
  );
}

function Beanie({ head }: { head: MascotAnchors['head'] }) {
  const { x, y } = head;
  // Hasta 48 de ancho: sobre una cabeza muy ancha, un gorro del ancho entero sería un toldo.
  const w = Math.min(head.w * 0.92, 48);
  const h = w * 0.45;
  const base = y - 3;
  // El cuerpo del gorro, el borde doblado abajo y el pompón arriba.
  const dome = `M${r1(x - w / 2 + 2)} ${r1(base)}C${r1(x - w / 2 + 2)} ${r1(base - h * 1.2)} ${r1(x + w / 2 - 2)} ${r1(base - h * 1.2)} ${r1(x + w / 2 - 2)} ${r1(base)}Z`;
  return (
    <>
      <path className="acc-hat" d={dome} />
      <rect className="acc-hat-band" x={r1(x - w / 2)} y={r1(base - 2)} width={r1(w)} height="9" rx="4.5" />
      <circle className="acc-pompom" cx={x} cy={r1(base - h * 0.9 - 2.5)} r="4.5" />
    </>
  );
}

function Crown({ head }: { head: MascotAnchors['head'] }) {
  const { x, y } = head;
  const w = Math.min(head.w * 0.7, 34);
  const h = w * 0.55;
  const b = y + 2;
  const d = `M${r1(x - w / 2)} ${r1(b)}L${r1(x - w / 2)} ${r1(b - h)}L${r1(x - w / 4)} ${r1(b - h * 0.45)}L${x} ${r1(b - h * 1.15)}L${r1(x + w / 4)} ${r1(b - h * 0.45)}L${r1(x + w / 2)} ${r1(b - h)}L${r1(x + w / 2)} ${r1(b)}Z`;
  return (
    <>
      <path className="acc-crown" d={d} />
      <circle className="acc-gem" cx={x} cy={r1(b - h * 0.32)} r="2.6" />
    </>
  );
}

/** El accesorio sobre la mascota, con la cara que tiene. */
export function AccessoryArt({ id, anchors }: { id: AccessoryId; anchors: MascotAnchors }) {
  return (
    <g className={`mascot-figure mascot-accessory acc-${id}`} style={COLORS}>
      {id === 'lentes' && <Glasses eyes={anchors.eyes} />}
      {id === 'bufanda' && <Scarf neck={anchors.neck} />}
      {id === 'gorro' && <Beanie head={anchors.head} />}
      {id === 'corona' && <Crown head={anchors.head} />}
    </g>
  );
}

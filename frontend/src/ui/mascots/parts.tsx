// Las piezas de la cara que comparten las mascotas que llegaron con Cristal (Prisma, Pulpi, Moka, Axo y Semi): los
// ojos, las bocas, las mejillas y lo que va alrededor (chispas, burbujas de pensar, las «z», las líneas de sorpresa).
// Cada una pone su cuerpo y dónde va cada pieza; así las cinco hablan el mismo idioma de dibujo sin repetirlo cinco
// veces. Los estilos son los `.mz-*` de styles.css: la cara siempre en su tinta oscura, el contorno y las líneas que
// quedan sobre el fondo en el trazo del tema (--mascot-stroke).

/** Un ojo abierto: la pupila oscura con su brillo. `look` corre el brillo (y la mirada) hacia arriba al pensar. */
export function Eye({ x, y, rx = 4.2, ry = 5.6, look = 0 }: { x: number; y: number; rx?: number; ry?: number; look?: number }) {
  return (
    <>
      <ellipse className="mz-ink" cx={x + look * 0.6} cy={y - look} rx={rx} ry={ry} />
      <circle className="mz-white" cx={x + look * 0.6 + 1.5} cy={y - look - 2.3} r="1.6" />
    </>
  );
}

/** Los dos ojos contentos, en un grupo que parpadea (styles.css, .mascot-eyes). */
export function BlinkEyes({ l, r, rx, ry }: { l: [number, number]; r: [number, number]; rx?: number; ry?: number }) {
  return (
    <g className="mascot-eyes">
      <Eye x={l[0]} y={l[1]} rx={rx} ry={ry} />
      <Eye x={r[0]} y={r[1]} rx={rx} ry={ry} />
    </g>
  );
}

/** Los ojos felices de celebrar: dos arcos, «^ ^». */
export function HappyEyes({ l, r, w = 5.2 }: { l: [number, number]; r: [number, number]; w?: number }) {
  const arc = ([x, y]: [number, number]) => `M${x - w} ${y + 2}Q${x} ${y - 6} ${x + w} ${y + 2}`;
  return <path className="mz-face" d={`${arc(l)}${arc(r)}`} />;
}

/** Los ojos cerrados de dormir: dos arcos hacia abajo. */
export function SleepEyes({ l, r, w = 5 }: { l: [number, number]; r: [number, number]; w?: number }) {
  const arc = ([x, y]: [number, number]) => `M${x - w} ${y}Q${x} ${y + 4.5} ${x + w} ${y}`;
  return <path className="mz-face" d={`${arc(l)}${arc(r)}`} />;
}

/** Los ojos de sorpresa: blancos y redondos, con la pupila chica. */
export function BigEyes({ l, r, size = 6.2 }: { l: [number, number]; r: [number, number]; size?: number }) {
  return (
    <>
      {[l, r].map(([x, y]) => (
        <g key={x}>
          <circle className="mz-eye" cx={x} cy={y} r={size} />
          <circle className="mz-ink" cx={x} cy={y + 0.4} r={size * 0.42} />
        </g>
      ))}
    </>
  );
}

/** Pensando: la mirada arriba y una ceja levantada sobre el ojo derecho. */
export function ThinkEyes({ l, r }: { l: [number, number]; r: [number, number] }) {
  return (
    <>
      <path className="mz-face is-thin" d={`M${r[0] - 5} ${r[1] - 9}Q${r[0]} ${r[1] - 12.5} ${r[0] + 5.5} ${r[1] - 10}`} />
      <Eye x={l[0]} y={l[1]} look={2} />
      <Eye x={r[0]} y={r[1]} look={2} />
    </>
  );
}

export function Smile({ x, y, w = 6 }: { x: number; y: number; w?: number }) {
  return <path className="mz-face" d={`M${x - w} ${y}Q${x} ${y + 7} ${x + w} ${y}`} />;
}

/** La boca abierta de celebrar, con la lengua. */
export function OpenMouth({ x, y, w = 7 }: { x: number; y: number; w?: number }) {
  return (
    <>
      <path className="mz-ink mz-mouth" d={`M${x - w} ${y}Q${x} ${y + 2 * w} ${x + w} ${y}Z`} />
      <path className="mz-tongue" d={`M${x - 4} ${y + 6.5}Q${x} ${y + 4} ${x + 4} ${y + 6.5}Q${x} ${y + 9.5} ${x - 4} ${y + 6.5}Z`} />
    </>
  );
}

/** La «o» de la sorpresa. */
export function Oh({ x, y }: { x: number; y: number }) {
  return <ellipse className="mz-ink" cx={x} cy={y} rx="3.6" ry="4.6" />;
}

/** La boca de pensar: casi recta, apenas torcida. */
export function FlatMouth({ x, y, w = 4.5 }: { x: number; y: number; w?: number }) {
  return <path className="mz-face" d={`M${x - w} ${y}Q${x} ${y + 1.5} ${x + w} ${y - 1}`} />;
}

/** La boca de dormir: una sonrisa chica. */
export function SleepMouth({ x, y }: { x: number; y: number }) {
  return <path className="mz-face" d={`M${x - 3.5} ${y}Q${x} ${y + 3} ${x + 3.5} ${y}`} />;
}

export function Cheeks({ l, r, y }: { l: number; r: number; y: number }) {
  return (
    <g className="mz-cheek">
      <ellipse cx={l} cy={y} rx="4" ry="2.5" />
      <ellipse cx={r} cy={y} rx="4" ry="2.5" />
    </g>
  );
}

/** Una chispa de cuatro puntas, de festejo. */
export function Spark({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const k = 7 * s;
  const c = 2.6 * s;
  const d = `M${x} ${y - k}C${x + c * 0.15} ${y - c} ${x + c} ${y - c * 0.15} ${x + k} ${y} ${x + c} ${y + c * 0.15} ${x + c * 0.15} ${y + c} ${x} ${y + k} ${x - c * 0.15} ${y + c} ${x - c} ${y + c * 0.15} ${x - k} ${y} ${x - c} ${y - c * 0.15} ${x - c * 0.15} ${y - c} ${x} ${y - k}Z`;
  return <path className="mz-spark" d={d} />;
}

/** Las tres burbujas de pensar, que suben desde (x, y) hacia arriba a la derecha. */
export function Thought({ x, y }: { x: number; y: number }) {
  return (
    <g className="mz-thought">
      <circle cx={x} cy={y} r="2.6" />
      <circle cx={x + 7} cy={y - 9} r="3.6" />
      <circle cx={x + 16} cy={y - 17} r="4.6" />
    </g>
  );
}

/** Las dos «z» de dormir, que suben (las anima styles.css). */
export function Zs({ x, y }: { x: number; y: number }) {
  return (
    <>
      <path className="mz-line is-thin mascot-z" d={`M${x} ${y}h7l-7 8h7`} />
      <path className="mz-line is-thin mascot-z mascot-z2" d={`M${x + 11} ${y - 15}h9l-9 10h9`} />
    </>
  );
}

/** Las líneas de la sorpresa: una a cada lado y una arriba. */
export function Alarm({ l, r, top }: { l: [number, number]; r: [number, number]; top: [number, number] }) {
  return <path className="mz-line" d={`M${l[0]} ${l[1]}l-6 -5M${r[0]} ${r[1]}l6 -5M${top[0]} ${top[1]}v-8`} />;
}

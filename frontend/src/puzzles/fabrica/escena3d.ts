// La cubierta de producción en 3D: planchas de piso, muros, las fuentes con la pieza que dan girando encima, la bodega
// con su techo verde, las cintas con galones que corren hacia donde llevan, y las máquinas con su forma (el horno con
// chimenea y llama, la prensa con su pórtico y su pistón, la mezcladora con su tapa), que se encienden cuando trabajan. Cada pieza
// tiene su número (sim.ts), así que va de casilla en casilla deslizándose. Es una función pura de la fábrica.

import { celda, type Efecto, type Escena, type MallaId, type Pieza } from '../mundo3d/escena';
import { recipeOf, type Dir, type Factory, type Item, type Placement } from './sim';

/** El giro que deja el +x de una pieza mirando hacia `dir` (los galones y las flechas apuntan a +x). */
export const GIRO_X: Record<Dir, number> = { east: 0, south: -Math.PI / 2, west: Math.PI, north: Math.PI / 2 };
const PASO: Record<Dir, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

const ALTO_PISO = 0.06;
const ALTO_CINTA = 0.1;
export const ALTO_MURO = 0.5;
/** La llama del horno: naranja fuego (el ámbar del tema, sobre el horno, se leía como una gota). */
const FUEGO = '#ff6a1f';
const CORAZON_FUEGO = '#ffd24a';
/** El plato de cada pieza de la receta sobre la tapa de la mezcladora: gris, para que contraste con cualquier pieza. */
const PLATO = '#7a8295';
/** El pedestal de la pieza que la mezcladora está haciendo: casi negro, para que cualquier pieza resalte encima. */
const PEDESTAL = '#1d2029';
/** La tapa de la mezcladora. */
const TAPA_MEZCLA = '#2c2a33';
/** El techo de la bodega: un verde hondo (el verde del tema, aunque sea oscuro, la luz de arriba lo aclaraba). */
const TECHO_BODEGA = '#1a5236';

/** Cómo se ve cada pieza: su malla, su tamaño y su color. También tienen forma, no solo color. */
/** Cómo se ve cada pieza; `hunde` es cuánto entra en la cinta (la que se apoya en una punta). */
export const FORMA: Record<Item, { malla: MallaId; escala: [number, number, number]; color: string; brillo?: number; hunde?: number }> = {
  ore: { malla: 'roca', escala: [0.4, 0.34, 0.4], color: '#8c6f5c' },
  ice: { malla: 'prisma', escala: [0.28, 0.34, 0.28], color: '#9fe3ff', brillo: 0.2 },
  // Lingote gris medio, lámina azul acero y cristal celeste: de lejos, las tres casi blancas se separaban solo por la
  // forma.
  metal: { malla: 'caja', escala: [0.44, 0.16, 0.22], color: '#9aa3ad' },
  plate: { malla: 'caja', escala: [0.42, 0.06, 0.42], color: '#4f86c9' },
  // Hundida un poco en la cinta: apoyada en su punta parecía flotar, con la sombra despegada.
  alloy: { malla: 'diamante', escala: [0.36, 0.46, 0.36], color: 'vim-rose', brillo: 0.25, hunde: 0.07 },
  module: { malla: 'caja', escala: [0.34, 0.14, 0.34], color: 'vim-green', brillo: 0.3 },
};

/** La pieza que le falta a una mezcladora, sobre su tapa: una silueta casi negra. */
export const SILUETA = '#17151c';
/** Qué tan chicas van, sobre la tapa de la mezcladora, las piezas de su receta. */
export const MINIATURA = 0.7;

/**
 * Lo que tiene cargado una mezcladora, sobre su tapa: una miniatura por cada pieza de su receta, lado a lado y de
 * través a su boca, encendida si ya la tiene y apagada si le falta (así se ve que espera la otra); mientras mezcla, la
 * pieza que va a salir. Sin esto, lo que entraba desaparecía y no se sabía si cargaba, esperaba o estaba atascada.
 */
function carga(clave: string, b: Placement, estado: { inputs: Item[]; making: Item | null; busy: number }, x: number, z: number): Pieza[] {
  const arriba = ALTO_PISO + 0.44;
  // La que falta es una silueta oscura y la que tiene, a todo color y encendida: se distinguen sin saber de qué
  // color es cada pieza (un lingote apagado se parecía a uno de verdad). La que está mezclando gira.
  const mini = (item: Item, pos: [number, number, number], lleno: boolean, k: string, tam: number, anim?: Pieza['anim']): Pieza => {
    const forma = FORMA[item];
    return {
      clave: `${clave}-${k}`,
      malla: forma.malla,
      pos,
      escala: [forma.escala[0] * tam, forma.escala[1] * tam, forma.escala[2] * tam],
      giro: GIRO_X[b.dir],
      color: lleno ? forma.color : SILUETA,
      tono: 1,
      brillo: lleno ? Math.max(0.35, forma.brillo ?? 0) : 0,
      anim,
      sombra: false,
    };
  };
  const receta = recipeOf(b);
  if (!receta) return [];
  // Las casillas de la receta van siempre (así nada se encoge hasta ser una mota al empezar a mezclar), adelante,
  // hacia la cámara, lado a lado, cada una en un plato gris: sobre la tapa, una pieza rosada desaparecía. En el tic en
  // que empieza a mezclar, las dos se ven encendidas: lo que llegó se ve antes de que se lo coma.
  const recien = estado.making !== null && estado.busy === receta.time;
  const piezas: Pieza[] = [];
  receta.inputs.forEach((item, k) => {
    const lado = (k - (receta.inputs.length - 1) / 2) * 0.27;
    const [cx, cz] = [x + lado, z + 0.12];
    piezas.push({ clave: `${clave}-plato-${item}`, malla: 'cilindro', pos: [cx, arriba, cz], escala: [0.22, 0.025, 0.22], color: PLATO, sombra: false });
    piezas.push(mini(item, [cx, arriba + 0.025, cz], recien || estado.inputs.includes(item), `carga-${item}`, MINIATURA * 0.8));
  });
  // La que se está haciendo, atrás, en un pedestal oscuro que la sube por encima de la receta (adelante y alta, la
  // tapaba), más grande, girando y con un resplandor en la tapa: así se ve entera, contra lo oscuro, y no se confunde
  // con las de la receta ni con el rosado de la máquina. El resplandor es de su color (blanco, parecía una mancha).
  if (estado.making) {
    const [sx, sz] = [x, z - 0.13];
    const forma = FORMA[estado.making];
    const tam = MINIATURA * 1.4;
    piezas.push({ clave: `${clave}-resplandor`, malla: 'cilindro', pos: [sx, arriba + 0.003, sz], escala: [0.42, 0.004, 0.42], color: forma.color, brillo: 0.25, alfa: 0.9, material: 'halo', sombra: false });
    piezas.push({ clave: `${clave}-pedestal`, malla: 'cilindro', pos: [sx, arriba, sz], escala: [0.08, 0.16, 0.08], color: PEDESTAL, sombra: false });
    piezas.push({ clave: `${clave}-pedestal-plato`, malla: 'cilindro', pos: [sx, arriba + 0.16, sz], escala: [0.34, 0.025, 0.34], color: PEDESTAL, brillo: 0.05, sombra: false });
    piezas.push(mini(estado.making, [sx, arriba + 0.185 - (forma.hunde ?? 0) * tam, sz], true, 'mezcla', tam, 'gira'));
  }
  return piezas;
}

const corridas = new WeakMap<Factory, number>();
let siguiente = 1;
function corrida(f: Factory): number {
  let n = corridas.get(f);
  if (n === undefined) {
    n = siguiente++;
    corridas.set(f, n);
  }
  return n;
}

type Vista = { x: number; y: number; item: Item; machine: boolean };

/** Lo que había en el tic anterior de cada fábrica: para ver entrar a una máquina la pieza que se consumió. */
const memorias = new WeakMap<Factory, { tick: number; items: Map<number, Vista>; previos: Map<number, Vista> | null }>();

/** Las piezas del tic anterior, si la fábrica avanzó justo un tic desde entonces (si no, no hay de dónde animar). */
function previos(f: Factory, ahora: { id: number; x: number; y: number; item: Item; machine: boolean }[]): Map<number, Vista> | null {
  const items = new Map(ahora.map(({ id, ...v }) => [id, v]));
  const m = memorias.get(f);
  if (!m || f.tick < m.tick) {
    memorias.set(f, { tick: f.tick, items, previos: null });
    return null;
  }
  if (f.tick !== m.tick) {
    m.previos = f.tick === m.tick + 1 ? m.items : null;
    m.tick = f.tick;
    m.items = items;
  }
  return m.previos;
}

/**
 * La boca por donde entrega una fuente o una máquina: una punta de flecha crema, acostada a media altura, que sale de
 * su borde hacia `dir`. Está en el mismo lugar en todas, y ningún ícono de arriba (la llama, la muestra) la tapa.
 */
function boca(clave: string, x: number, z: number, dir: Dir, brillo: number): Pieza {
  const [px, pz] = PASO[dir];
  // El cono apunta a +y: la inclinación lo acuesta hacia +z, y el giro lleva ese +z hacia `dir`.
  return {
    clave,
    malla: 'cono',
    pos: [x + px * 0.32, ALTO_PISO + 0.11, z + pz * 0.32],
    // La punta llega al borde de la casilla: más larga, se clavaba en la máquina de al lado.
    escala: [0.36, 0.28, 0.2],
    inclina: Math.PI / 2,
    giro: GIRO_X[dir] + Math.PI / 2,
    color: 'vim-amber',
    brillo,
  };
}

export function escenaFabrica(f: Factory, pasoMs?: number): Escena {
  const { width: ancho, height: fondo } = f;
  const piezas: Pieza[] = [];
  const efectos: Efecto[] = [];
  const corre = f.status === 'running';

  piezas.push({ clave: 'suelo', malla: 'plano', pos: [0, -0.002, 0], escala: [ancho + 60, 1, fondo + 60], color: 'vim-bg', tono: 0.9, material: 'suelo' });

  for (let gy = 0; gy < fondo; gy++) {
    for (let gx = 0; gx < ancho; gx++) {
      const g = f.ground(gx, gy)!;
      const [x, , z] = celda(gx, gy, ancho, fondo);
      const clave = `c-${gx}-${gy}`;
      if (g === '#') {
        piezas.push({ clave: `${clave}-muro`, malla: 'caja', pos: [x, 0, z], escala: [0.98, ALTO_MURO, 0.98], color: 'vim-wall', tono: 1.15, solido: true });
        continue;
      }
      piezas.push({ clave: `${clave}-piso`, malla: 'caja', pos: [x, 0, z], escala: [0.96, ALTO_PISO, 0.96], color: 'vim-line', tono: (gx + gy) % 2 ? 1.3 : 1.55 });
      if (g === 'R') {
        // La bodega: un galpón bajo con techo verde y una puerta que brilla.
        // Más chica que su casilla (la boca de la máquina de al lado se ve en el hueco) y con el techo de un verde hondo:
        // menta, se confundía con el módulo verde que le entregan. Las paredes, más claras que el techo: la luz de arriba
        // aclara el techo, y con el mismo tono se veía al revés.
        piezas.push({ clave: `${clave}-bodega`, malla: 'caja', pos: [x, ALTO_PISO, z], escala: [0.8, 0.42, 0.8], color: 'vim-green', tono: 0.55, solido: true });
        piezas.push({ clave: `${clave}-techo`, malla: 'caja', pos: [x, ALTO_PISO + 0.42, z], escala: [0.88, 0.08, 0.88], color: TECHO_BODEGA });
        // La puerta, del lado por donde le entregan (una cinta, una máquina o una fuente que apunta hacia ella). Sale 3 cm
        // del muro: a 1 cm, el muro asomaba por ella en puntos sueltos.
        const entra = (Object.keys(PASO) as Dir[]).find((d) => {
          const [dx, dz] = PASO[d];
          return (f.building(gx - dx, gy - dz) ?? f.source(gx - dx, gy - dz))?.dir === d;
        }) ?? 'north';
        const [ex, ez] = PASO[entra];
        piezas.push({ clave: `${clave}-puerta`, malla: 'caja', pos: [x - ex * 0.41, ALTO_PISO, z - ez * 0.41], escala: ex === 0 ? [0.4, 0.3, 0.04] : [0.04, 0.3, 0.4], color: 'vim-green', brillo: 0.9, sombra: false });
        continue;
      }
      if (g === 'S') {
        const s = f.source(gx, gy)!;
        const forma = FORMA[s.item];
        // Gris acero con un aro claro en la base: del azul pizarra de antes, se fundía con las baldosas vacías.
        piezas.push({ clave: `${clave}-fuente`, malla: 'cilindro', pos: [x, ALTO_PISO, z], escala: [0.7, 0.26, 0.7], color: 'vim-muted', tono: 0.75 });
        piezas.push({ clave: `${clave}-aro`, malla: 'cilindro', pos: [x, ALTO_PISO, z], escala: [0.78, 0.05, 0.78], color: 'vim-fg', tono: 0.85, brillo: 0.15 });
        piezas.push(boca(`${clave}-boca`, x, z, s.dir, 0.4));
        piezas.push({
          clave: `${clave}-muestra`,
          malla: forma.malla,
          pos: [x, ALTO_PISO + 0.34, z],
          escala: forma.escala.map((e) => e * 0.85) as [number, number, number],
          color: forma.color,
          brillo: (forma.brillo ?? 0) + 0.15,
          anim: 'gira',
        });
        continue;
      }
      const b = f.building(gx, gy);
      if (!b) continue;
      const giro = GIRO_X[b.dir];
      const [px, pz] = PASO[b.dir];
      if (b.kind === 'belt') {
        piezas.push({ clave: `${clave}-cinta`, malla: 'caja', pos: [x, 0, z], escala: [0.94, ALTO_CINTA, 0.94], giro, color: 'vim-bar', tono: 1.8, material: 'cinta', corre });
        continue;
      }
      const estado = f.machineState(gx, gy)!;
      const trabaja = estado.busy > 0;
      // La salida de toda máquina: una boca en punta de flecha hacia donde entrega, que brilla cuando trabaja.
      piezas.push(boca(`${clave}-salida`, x, z, b.dir, trabaja ? 0.9 : 0.3));
      if (b.kind === 'smelter') {
        piezas.push({ clave: `${clave}-horno`, malla: 'caja', pos: [x, ALTO_PISO, z], escala: [0.8, 0.44, 0.8], giro, color: 'vim-amber', tono: 0.32 });
        piezas.push({ clave: `${clave}-chimenea`, malla: 'cilindro', pos: [x - px * 0.22 + pz * 0.22, ALTO_PISO + 0.44, z - pz * 0.22 - px * 0.22], escala: [0.18, 0.26, 0.18], color: 'vim-wall', tono: 1.4 });
        // La llama: una gota (una esfera con un cono encima, del mismo radio) con otra amarilla adentro que asoma al
        // frente. Un cono solo parecía un cono de tránsito y, desde arriba, un botón.
        const [lx, lz] = [x + px * 0.1, z + pz * 0.1];
        // Apagada, más chica pero no una mota: de lejos, el horno se reconocía solo por la chimenea.
        const k = trabaja ? 1 : 0.75;
        const base = ALTO_PISO + 0.4;
        const llama = { sombra: false, anim: trabaja ? ('late' as const) : undefined, grupo: `${clave}-llama` };
        const gota = (parte: string, r: number, alto: number, dz: number, color: string, brillo: number) => {
          piezas.push({ ...llama, clave: `${clave}-${parte}-base`, malla: 'esfera', pos: [lx, base + 0.12 * k - r, lz + dz], escala: r * 2, color, brillo });
          piezas.push({ ...llama, clave: `${clave}-${parte}`, malla: 'cono', pos: [lx, base + 0.12 * k, lz + dz], escala: [r * 2, alto, r * 2], color, brillo });
        };
        gota('llama', 0.12 * k, 0.34 * k, 0, FUEGO, trabaja ? 1.3 : 0.35);
        gota('llama-corazon', 0.07 * k, 0.2 * k, 0.06 * k, CORAZON_FUEGO, trabaja ? 1.6 : 0.4);
      } else if (b.kind === 'press') {
        // Una prensa de pórtico: base baja, dos columnas gruesas de acero oscuro con su travesaño arriba y, colgando
        // al medio, un vástago con un cabezal ancho que se enciende cuando prensa. Un bloque gris sobre una caja se
        // leía como un lingote en un pedestal, y columnas finas con un travesaño, como una palanca.
        const ALTO_BASE = 0.2;
        const ALTO_PORTICO = 0.62;
        const acero = { color: 'vim-muted', tono: 0.42 };
        piezas.push({ clave: `${clave}-prensa`, malla: 'caja', pos: [x, ALTO_PISO, z], escala: [0.8, ALTO_BASE, 0.8], giro, color: 'vim-blue', tono: 0.32 });
        // El pórtico va siempre de frente a la cámara (que mira desde el sur), entregue hacia donde entregue: de canto,
        // las columnas se tapaban una a otra y el travesaño se leía como una palanca.
        for (const lado of [-1, 1]) {
          piezas.push({ ...acero, clave: `${clave}-columna-${lado}`, malla: 'caja', pos: [x + lado * 0.3, ALTO_PISO + ALTO_BASE, z], escala: [0.14, ALTO_PORTICO, 0.14] });
        }
        piezas.push({ ...acero, clave: `${clave}-travesano`, malla: 'caja', pos: [x, ALTO_PISO + ALTO_BASE + ALTO_PORTICO - 0.02, z], escala: [0.76, 0.14, 0.2] });
        piezas.push({ clave: `${clave}-vastago`, malla: 'cilindro', pos: [x, ALTO_PISO + 0.4, z], escala: [0.1, ALTO_BASE + ALTO_PORTICO - 0.42, 0.1], color: 'vim-muted', tono: 0.85 });
        piezas.push({ clave: `${clave}-piston`, malla: 'caja', pos: [x, ALTO_PISO + 0.3, z], escala: [0.46, 0.1, 0.46], giro, color: 'vim-blue', tono: 0.7, brillo: trabaja ? 0.5 : 0.05, anim: trabaja ? 'late' : undefined });
      } else {
        piezas.push({ clave: `${clave}-mezcladora`, malla: 'cilindro', pos: [x, ALTO_PISO, z], escala: [0.78, 0.4, 0.78], color: 'vim-rose', tono: 0.32 });
        // La tapa, gris oscura (rosada, aun oscura, las piezas rosadas de la receta desaparecían encima), que late
        // cuando mezcla.
        piezas.push({ clave: `${clave}-tapa`, malla: 'cilindro', pos: [x, ALTO_PISO + 0.4, z], escala: [0.66, 0.04, 0.66], color: TAPA_MEZCLA, brillo: trabaja ? 0.3 : 0, anim: trabaja ? 'late' : undefined });
        piezas.push(...carga(clave, b, estado, x, z));
      }
    }
  }

  // Las piezas: en una cinta van en su centro; a la salida de una máquina esperan junto a su boca.
  const items = f.items();
  const antes = previos(f, items);
  if (antes) {
    // Las que se consumió una máquina (o recibió la bodega) en este tic: se dibujan una vez más, ya entrando por su
    // boca, para que se vea adónde fueron; en el tic siguiente se achican adentro.
    const siguen = new Set(items.map((it) => it.id));
    for (const [id, v] of antes) {
      if (siguen.has(id) || v.machine) continue;
      const b = f.building(v.x, v.y);
      if (!b) continue;
      const [px, pz] = PASO[b.dir];
      const [tx, ty] = [v.x + px, v.y + pz];
      if (!f.building(tx, ty) && f.ground(tx, ty) !== 'R') continue;
      const [x, , z] = celda(tx, ty, ancho, fondo);
      const forma = FORMA[v.item];
      piezas.push({
        clave: `pieza-${id}`,
        malla: forma.malla,
        pos: [x - px * 0.15, ALTO_CINTA + 0.04, z - pz * 0.15],
        escala: [forma.escala[0] * 0.55, forma.escala[1] * 0.55, forma.escala[2] * 0.55],
        giro: GIRO_X[b.dir],
        color: forma.color,
        brillo: forma.brillo,
      });
    }
  }
  for (const it of items) {
    const b = f.building(it.x, it.y)!;
    const [x, , z] = celda(it.x, it.y, ancho, fondo);
    const [px, pz] = PASO[b.dir];
    const forma = FORMA[it.item];
    // La que espera en una máquina sale por su boca: delante de la punta si ahí hay una cinta o nada (encima de la
    // boca la tapaba, y más adentro atravesaba la pared); si entrega directo a otra máquina o a la bodega, en la punta.
    const pegada = f.ground(it.x + px, it.y + pz) === 'R' || (f.building(it.x + px, it.y + pz)?.kind ?? 'belt') !== 'belt';
    const off = it.machine ? (pegada ? 0.52 : 0.76) : 0;
    // Pegada a otra máquina, más chica: entera atravesaba la pared de la de al lado, que no tiene boca de ese lado.
    const t = it.machine && pegada ? 0.6 : 1;
    piezas.push({
      clave: `pieza-${it.id}`,
      malla: forma.malla,
      pos: [x + px * off, (it.machine ? (pegada ? ALTO_PISO + 0.13 : ALTO_CINTA) : ALTO_CINTA) - (forma.hunde ?? 0) * t, z + pz * off],
      escala: [forma.escala[0] * t, forma.escala[1] * t, forma.escala[2] * t],
      giro: GIRO_X[b.dir],
      color: forma.color,
      brillo: forma.brillo,
    });
  }

  // Cada entrega a la bodega echa chispas.
  const entregadas = Object.values(f.delivered).reduce((s, n) => s + n, 0);
  if (entregadas > 0) {
    for (let gy = 0; gy < fondo; gy++) {
      for (let gx = 0; gx < ancho; gx++) {
        if (f.ground(gx, gy) !== 'R') continue;
        const [x, , z] = celda(gx, gy, ancho, fondo);
        efectos.push({ clave: `entrega-${corrida(f)}-${entregadas}-${gx}-${gy}`, tipo: 'chispas', pos: [x, 0.5, z], color: 'vim-green' });
      }
    }
  }

  return { ancho, fondo, mundo: `fabrica:${f.def.rows.join('/')}`, piezas, efectos, acento: 'vim-amber', pasoMs };
}

/** Lo que tiene que verse: cada pieza en camino y cada máquina. Lo usan las pruebas. */
export function puntosFabrica(f: Factory): { nombre: string; punto: [number, number, number] }[] {
  const out: { nombre: string; punto: [number, number, number] }[] = [];
  for (const it of f.items()) {
    const [x, , z] = celda(it.x, it.y, f.width, f.height);
    out.push({ nombre: `la pieza ${it.id} en x ${it.x}, y ${it.y}`, punto: [x, 0.2, z] });
  }
  for (const p of f.layout()) {
    if (p.kind === 'belt') continue;
    const [x, , z] = celda(p.x, p.y, f.width, f.height);
    out.push({ nombre: `la máquina de x ${p.x}, y ${p.y}`, punto: [x, 0.45, z] });
  }
  return out;
}

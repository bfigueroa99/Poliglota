// La búsqueda a dos cambios de la referencia, en los cuatro puzzles de referencia más larga (El mayor, Multiplicar
// sumando, Al revés y El máximo). En Python tardaría horas: va aparte, en JavaScript, y lee de registros.casos.json
// (que escribe casos_registros.py) la referencia ya leída, las entradas del juego, lo pedido y 300 entradas al azar con
// su salida. Se corre desde la raíz del repo, después del script de Python, y reescribe registros.dos-cambios.json
// (lo mismo cada vez):
//
//     node frontend/src/puzzles/registros/dos_cambios.mjs
//
// Recorre (a) dos instrucciones cambiadas, (b) una quitada y otra cambiada, y (c) dos quitadas y otra cambiada, con
// los registros x0, x5, x6, x7 y x10, los números -4, -1, 0, 1 y 4 (`li` con -1, 0 y 1) y los desplazamientos -4, 0 y 4.
// Un evaluador propio corta en la primera salida equivocada y a los 1500 pasos. Lo que resuelve las entradas del juego
// se anota como más corto, como del mismo largo con menos pasos o, si falla en una entrada al azar, como trampa.
// Sale de una revisión del Loop 358, que encontró así dos trampas a dos cambios que la búsqueda a uno no veía.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const here = dirname(fileURLToPath(import.meta.url));
const casos = JSON.parse(readFileSync(join(here, 'registros.casos.json'), 'utf8'));
const IDS = ['el-mayor', 'multiplica', 'al-reves', 'el-maximo'];
const CAP = 1500;
const REGS = [0, 5, 6, 7, 10];
const IMMS = [-4, -1, 0, 1, 4];
const OFFS = [0, 4, -4];
const OPC = { in: 0, out: 1, li: 2, add: 3, sub: 4, addi: 5, lw: 6, sw: 7, beq: 8, bne: 9, blt: 10, j: 11 };
const isJump = (i) => i.op === 'j' || i.op === 'beq' || i.op === 'bne' || i.op === 'blt';

/** Cada instrucción posible en un programa de n, como { op, a } (los operandos en orden; el destino del salto al final). */
function all(n) {
  const out = [];
  for (const r of REGS) out.push({ op: 'in', a: [r] }, { op: 'out', a: [r] });
  for (const r of REGS) for (const v of [0, 1, -1]) out.push({ op: 'li', a: [r, v] });
  for (const d of REGS) for (const a of REGS) for (const b of REGS) out.push({ op: 'add', a: [d, a, b] }, { op: 'sub', a: [d, a, b] });
  for (const d of REGS) for (const a of REGS) for (const v of IMMS) out.push({ op: 'addi', a: [d, a, v] });
  for (const d of REGS) for (const o of OFFS) for (const b of REGS) out.push({ op: 'lw', a: [d, o, b] }, { op: 'sw', a: [d, o, b] });
  for (const a of REGS) for (const b of REGS) for (let t = 0; t <= n; t++) for (const op of ['beq', 'bne', 'blt']) out.push({ op, a: [a, b, t] });
  for (let t = 0; t <= n; t++) out.push({ op: 'j', a: [t] });
  return out.map((i) => ({ ...i, c: OPC[i.op] }));
}

/** La referencia de Python, en la forma de aquí. */
function fromPython(p) {
  return p.map((i) => {
    const r = i.regs;
    const a =
      i.op === 'li' ? [r[0], i.imm]
      : i.op === 'addi' ? [r[0], r[1], i.imm]
      : i.op === 'lw' || i.op === 'sw' ? [r[0], i.imm, r[1]]
      : i.op === 'j' ? [i.target]
      : isJump(i) ? [r[0], r[1], i.target]
      : [...r];
    return { op: i.op, a, c: OPC[i.op] };
  });
}

const R = new Int32Array(32);
const M = new Int32Array(16);
/** Los pasos del peor caso si da lo pedido en todas las entradas, o -1. Sin tope de salida: la corta lo pedido. */
function evaluate(p, inputs, wants, cap = CAP) {
  let worst = 0;
  for (let k = 0; k < inputs.length; k++) {
    const e = inputs[k];
    const w = wants[k];
    R.fill(0);
    M.fill(0);
    let pc = 0;
    let steps = 0;
    let read = 0;
    let wrote = 0;
    const n = p.length;
    while (pc < n) {
      if (steps >= cap) return -1;
      const i = p[pc];
      const a = i.a;
      steps++;
      let next = pc + 1;
      switch (i.c) {
        case 0:
          if (read >= e.length) {
            next = n;
            break;
          }
          if (a[0]) R[a[0]] = e[read];
          read++;
          break;
        case 1:
          if (wrote >= w.length || R[a[0]] !== w[wrote]) return -1;
          wrote++;
          break;
        case 2:
          if (a[0]) R[a[0]] = a[1];
          break;
        case 3:
          if (a[0]) R[a[0]] = R[a[1]] + R[a[2]];
          break;
        case 4:
          if (a[0]) R[a[0]] = R[a[1]] - R[a[2]];
          break;
        case 5:
          if (a[0]) R[a[0]] = R[a[1]] + a[2];
          break;
        case 6:
        case 7: {
          const d = R[a[2]] + a[1];
          if (d < 0 || d > 60 || d & 3) return -1;
          if (i.c === 6) {
            if (a[0]) R[a[0]] = M[d >> 2];
          } else M[d >> 2] = R[a[0]];
          break;
        }
        case 8:
          if (R[a[0]] === R[a[1]]) next = a[2];
          break;
        case 9:
          if (R[a[0]] !== R[a[1]]) next = a[2];
          break;
        case 10:
          if (R[a[0]] < R[a[1]]) next = a[2];
          break;
        case 11:
          next = a[0];
          break;
      }
      pc = next;
    }
    if (wrote !== w.length) return -1;
    if (steps > worst) worst = steps;
  }
  return worst;
}

/** Sin la instrucción k: los saltos que iban más abajo se corren uno. */
const without = (p, k) =>
  p
    .filter((_, j) => j !== k)
    .map((i) => {
      const a = [...i.a];
      const t = a.length - 1;
      if (isJump(i) && a[t] > k) a[t]--;
      return { ...i, a };
    });

function text(p) {
  const names = new Map();
  for (const i of p) if (isJump(i)) names.set(i.a[i.a.length - 1], `e${i.a[i.a.length - 1]}`);
  const lines = [];
  for (let k = 0; k <= p.length; k++) {
    if (names.has(k)) lines.push(`${names.get(k)}:`);
    if (k === p.length) break;
    const i = p[k];
    const x = (r) => `x${r}`;
    const a = i.a;
    const args =
      i.op === 'li' ? [x(a[0]), a[1]]
      : i.op === 'addi' ? [x(a[0]), x(a[1]), a[2]]
      : i.op === 'lw' || i.op === 'sw' ? [x(a[0]), `${a[1]}(${x(a[2])})`]
      : i.op === 'j' ? [names.get(a[0])]
      : isJump(i) ? [x(a[0]), x(a[1]), names.get(a[2])]
      : a.map(x);
    lines.push(`  ${i.op} ${args.join(', ')}`);
  }
  return lines.join('\n');
}

function search(ref) {
  const prog = fromPython(ref.program);
  const game = [ref.example, ...ref.hidden];
  const honest = (p) => evaluate(p, ref.random, ref.randomExpected, 20_000) >= 0;
  const found = { shorter: new Map(), fewer: new Map(), traps: new Map() };
  let evaluated = 0;
  const consider = (p) => {
    evaluated++;
    const s = evaluate(p, game, ref.expected);
    if (s < 0) return;
    const t = text(p);
    if (!honest(p)) found.traps.set(t, s);
    else if (p.length < ref.size) found.shorter.set(t, s);
    else if (p.length === ref.size && s < ref.steps && t !== text(prog)) found.fewer.set(t, s);
  };
  const replaceOne = (base) => {
    const opts = all(base.length);
    for (let k = 0; k < base.length; k++)
      for (const x of opts) {
        const p = base.slice();
        p[k] = x;
        consider(p);
      }
  };
  // (b) y (c): una o dos menos, con otra cambiada.
  for (let k = 0; k < prog.length; k++) {
    const d = without(prog, k);
    consider(d);
    replaceOne(d);
    for (let k2 = k; k2 < d.length; k2++) {
      const dd = without(d, k2);
      consider(dd);
      replaceOne(dd);
    }
  }
  // (a): dos cambiadas, del mismo largo.
  const opts = all(prog.length);
  for (let k = 0; k < prog.length; k++)
    for (const x of opts)
      for (let k2 = k + 1; k2 < prog.length; k2++)
        for (const y of opts) {
          const p = prog.slice();
          p[k] = x;
          p[k2] = y;
          consider(p);
        }
  const list = (m) => [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([source, steps]) => ({ source, steps }));
  return { id: ref.id, evaluated, shorter: list(found.shorter), fewer: list(found.fewer), traps: list(found.traps) };
}

// Un hilo por puzzle: los cuatro a la vez, y en el mismo orden al escribir.
if (isMainThread) {
  const results = await Promise.all(
    IDS.map(
      (id) =>
        new Promise((resolve, reject) => {
          const t0 = Date.now();
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: id });
          w.on('message', (r) => {
            console.log(`${id}: ${r.evaluated} programas en ${Math.round((Date.now() - t0) / 1000)} s; más cortos ${r.shorter.length}, con menos pasos ${r.fewer.length}, trampas ${r.traps.length}`);
            resolve(r);
          });
          w.on('error', reject);
        }),
    ),
  );
  writeFileSync(join(here, 'registros.dos-cambios.json'), JSON.stringify({ puzzles: results }) + '\n');
} else {
  parentPort.postMessage(search(casos.puzzles.find((p) => p.id === workerData)));
}

// Los puzzles de Subredes: una red con switches, cables, PCs y routers, algunos campos fijos y otros para llenar, y una
// lista de metas: quiénes se tienen que hablar y a quién no le debe llegar nada. Todas las direcciones son privadas o de
// documentación (RFC 1918 y RFC 5737). Cada uno dice también lo que no debe pasar: sin eso, una máscara más ancha de la
// cuenta también «funcionaría». puzzles.test.ts busca trampas: toda configuración que cumple las metas tiene que dejar
// la red igual que la de referencia (quién le llega a quién).

import { plural } from '../../ui/plural';
import type { PuzzleDef, PuzzleResult } from '../types';
import { buildNet, editableFields, reaches, talk, type Net, type Problem, type Topology, type Values } from './net';

/** `talk`: se hablan (el paquete llega y la respuesta vuelve). `silent`: de `from` a `to` no llega nada. */
export interface Goal {
  from: string;
  to: string;
  kind: 'talk' | 'silent';
}

export interface SubredesDef extends PuzzleDef, Topology {
  /** Lo que pasa en esta red, en mini-markdown. */
  story: string;
  goals: Goal[];
  /** Una configuración que cumple todas las metas: un valor por cada campo del jugador. */
  solution: Record<string, string>;
  hint: string;
  /** Lo que se explica al resolverlo. */
  explain: string;
}

const fixed = (value: string) => ({ value });
const edit = { edit: true } as const;
const pc = (id: string, link: string, ip: string | null, mask: string | null, gateway?: string | null) => ({
  id,
  kind: 'pc' as const,
  ifaces: [{ name: 'eth0', link, ip: ip === null ? edit : fixed(ip), mask: mask === null ? edit : fixed(mask) }],
  routes: gateway === undefined ? [] : [{ dest: fixed('0.0.0.0/0'), via: gateway === null ? edit : fixed(gateway) }],
});

export const SUBREDES: SubredesDef[] = [
  {
    id: 'dos-en-un-switch',
    title: 'Dos en un switch',
    difficulty: 1,
    story:
      'La impresora `A` y el notebook `B` están en el mismo switch que `C`, que es de la oficina de al lado y usa otra red. `B` todavía no tiene IP.',
    links: [{ id: 'S1', name: 'el switch S1' }],
    devices: [pc('A', 'S1', '192.168.1.10', '/24'), pc('B', 'S1', null, '/24'), pc('C', 'S1', '192.168.2.20', '/24')],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'B', to: 'C', kind: 'silent' },
    ],
    solution: { 'B.eth0.ip': '192.168.1.20' },
    hint: 'Con `/24`, los tres primeros números son la red. ¿Cuál es la red de `A`?',
    explain:
      'Con `/24`, `192.168.1.10` está en la red `192.168.1.0/24`: `B` tiene que estar en ella para hablarle directo, con cualquier número de `1` a `254` que no esté ocupado. `.0` es la dirección de red y `.255`, el broadcast. `C` comparte el cable, pero su red es otra: sin un router, nadie lo conecta.',
  },
  {
    id: 'la-mascara-que-falta',
    title: 'La máscara que falta',
    difficulty: 1,
    story: 'Tres equipos en un switch. `B` y `C` ya tienen su máscara; a `A` le falta la suya.',
    links: [{ id: 'S1', name: 'el switch S1' }],
    devices: [pc('A', 'S1', '10.0.0.5', null), pc('B', 'S1', '10.0.0.60', '/26'), pc('C', 'S1', '10.0.0.70', '255.255.255.192')],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'A', to: 'C', kind: 'silent' },
    ],
    solution: { 'A.eth0.mask': '/26' },
    hint: 'Una máscara demasiado corta deja fuera a `B`; una demasiado larga mete a `C`. ¿En qué bloque cae cada uno?',
    explain:
      'Con `/26` el último número avanza en bloques de 64: `A` (`.5`) y `B` (`.60`) caen en el bloque `.0`, y `C` (`.70`) en el `.64`. Con `/25`, la red de `A` incluye a `C`, y `A` le mandaría paquetes directo; con `/27` (bloques de 32), `B` quedaría fuera.',
  },
  {
    id: 'cuatro-bloques',
    title: 'Cuatro bloques',
    difficulty: 2,
    story: 'La red `10.1.1.0/24` está partida en bloques de 64. `B` se conecta al switch y tiene que unirse al bloque de `A`, sin que les llegue nada a los otros dos.',
    links: [{ id: 'S1', name: 'el switch S1' }],
    devices: [pc('A', 'S1', '10.1.1.70', '/26'), pc('B', 'S1', null, null), pc('C', 'S1', '10.1.1.130', '/26'), pc('D', 'S1', '10.1.1.60', '/26')],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'B', to: 'C', kind: 'silent' },
      { from: 'B', to: 'D', kind: 'silent' },
    ],
    solution: { 'B.eth0.ip': '10.1.1.100', 'B.eth0.mask': '/26' },
    hint: 'Los bloques de un `/26` empiezan en `.0`, `.64`, `.128` y `.192`. ¿En cuál está `A`, y cuáles son su primera y su última dirección?',
    explain:
      '`A` (`.70`) está en el bloque `10.1.1.64/26`, que va de `.64` a `.127`: la de red es `.64`, el broadcast `.127`, y `B` puede usar de `.65` a `.126`, salvo `.70`. Con `/25`, `B` metería a `D` (`.60`) en su red; con una máscara más larga también funciona, si `A` queda dentro.',
  },
  {
    id: 'ni-la-primera-ni-la-ultima',
    title: 'Ni la primera ni la última',
    difficulty: 2,
    story:
      'Un bloque chico de `172.16.5.0/24`, con la máscara escrita en puntos. `B` tiene la máscara y le falta la IP; `D` tiene la IP y le falta la máscara. `C` es de otro bloque.',
    links: [{ id: 'S1', name: 'el switch S1' }],
    devices: [
      pc('A', 'S1', '172.16.5.33', '255.255.255.240'),
      pc('B', 'S1', null, '255.255.255.240'),
      pc('C', 'S1', '172.16.5.50', '255.255.255.240'),
      pc('D', 'S1', '172.16.5.46', null),
    ],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'A', to: 'D', kind: 'talk' },
      { from: 'D', to: 'C', kind: 'silent' },
    ],
    solution: { 'B.eth0.ip': '172.16.5.40', 'D.eth0.mask': '255.255.255.240' },
    hint: '`255.255.255.240` deja 4 bits para el equipo: bloques de 16. ¿Dónde empieza y dónde termina el bloque de `A`?',
    explain:
      '`255.255.255.240` es `/28`: bloques de 16. `A` (`.33`) está en `172.16.5.32/28`, de `.32` a `.47`: `.32` es la dirección de red, `.47` el broadcast, y `B` puede usar de `.34` a `.45` (`.46` ya es de `D`). `D` necesita esa misma máscara: con `/27` metería a `C` (`.50`) en su red y con `/29` dejaría fuera a `A`.',
  },
  {
    id: 'la-puerta-de-enlace',
    title: 'La puerta de enlace',
    difficulty: 1,
    story: '`A` y `B` están en redes distintas, unidas por el router `R1`. A `A` le faltan la máscara y la puerta de enlace. `E` comparte el switch de `A`, pero es de otra red.',
    links: [
      { id: 'S1', name: 'el switch S1' },
      { id: 'S2', name: 'el switch S2' },
    ],
    devices: [
      pc('A', 'S1', '192.168.10.5', null, null),
      pc('E', 'S1', '192.168.11.9', '/24'),
      {
        id: 'R1',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'S1', ip: fixed('192.168.10.1'), mask: fixed('/24') },
          { name: 'eth1', link: 'S2', ip: fixed('192.168.20.1'), mask: fixed('/24') },
        ],
        routes: [],
      },
      pc('B', 'S2', '192.168.20.7', '/24', '192.168.20.1'),
    ],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'A', to: 'E', kind: 'silent' },
    ],
    solution: { 'A.eth0.mask': '/24', 'A.route0.via': '192.168.10.1' },
    hint: 'La puerta de enlace es un router al que `A` llega directo: tiene que estar en la red de `A`.',
    explain:
      '`B` no está en `192.168.10.0/24`, así que `A` le pasa el paquete a su puerta de enlace, la interfaz de `R1` en su red, y `R1` lo entrega en la otra. La dirección de `R1` en el switch de `B` no sirve: `A` no llega directo a ella. Con `/23` o más ancha, la red de `A` incluye a `E` (`192.168.11.9`) y `A` le mandaría paquetes directo por el switch.',
  },
  {
    id: 'dos-oficinas',
    title: 'Dos oficinas',
    difficulty: 2,
    story:
      'Dos oficinas unidas por `R1`. `A` acaba de llegar a la primera y no tiene nada; a `B`, en la segunda, le faltan la máscara y la puerta de enlace. `C` comparte el switch de `B`, pero es de otra red.',
    links: [
      { id: 'S1', name: 'el switch S1' },
      { id: 'S2', name: 'el switch S2' },
    ],
    devices: [
      pc('A', 'S1', null, '/24', null),
      {
        id: 'R1',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'S1', ip: fixed('10.0.1.1'), mask: fixed('/24') },
          { name: 'eth1', link: 'S2', ip: fixed('10.0.2.1'), mask: fixed('/24') },
        ],
        routes: [],
      },
      pc('B', 'S2', '10.0.2.50', null, null),
      pc('C', 'S2', '10.0.3.9', '/24'),
    ],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'B', to: 'C', kind: 'silent' },
    ],
    solution: { 'A.eth0.ip': '10.0.1.10', 'A.route0.via': '10.0.1.1', 'B.eth0.mask': '/24', 'B.route0.via': '10.0.2.1' },
    hint: 'Cada PC necesita una IP en la red de su lado de `R1`, y como puerta de enlace la interfaz de `R1` que está en esa red.',
    explain:
      '`A` va en `10.0.1.0/24`, la red de `R1` en su switch, con `10.0.1.1` de puerta de enlace; `B`, con la máscara de su oficina y `10.0.2.1`. Con `/23` o más ancha, la red de `B` incluye a `C` (`10.0.3.9`), y `B` le mandaría paquetes directo por el switch.',
  },
  {
    id: 'dos-routers-en-fila',
    title: 'Dos routers en fila',
    difficulty: 3,
    story:
      'Entre la oficina de `A` y la de `B` hay dos routers unidos por un cable, con una red `/30` en medio. A `R2` le falta su dirección en ese cable, y ninguno de los dos tiene una ruta hacia la red del otro. Detrás de `R2` está además el laboratorio de `L`.',
    links: [
      { id: 'S1', name: 'el switch S1' },
      { id: 'L1', name: 'el cable R1–R2' },
      { id: 'S2', name: 'el switch S2' },
      { id: 'S3', name: 'el switch del laboratorio' },
    ],
    devices: [
      pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.1'),
      {
        id: 'R1',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'S1', ip: fixed('10.0.1.1'), mask: fixed('/24') },
          { name: 'eth1', link: 'L1', ip: fixed('10.0.0.1'), mask: fixed('/30') },
        ],
        routes: [{ dest: edit, via: edit }],
      },
      {
        id: 'R2',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'L1', ip: edit, mask: fixed('/30') },
          { name: 'eth1', link: 'S2', ip: fixed('10.0.2.1'), mask: fixed('/24') },
          { name: 'eth2', link: 'S3', ip: fixed('10.0.3.1'), mask: fixed('/24') },
        ],
        routes: [{ dest: edit, via: edit }],
      },
      pc('B', 'S2', '10.0.2.20', '/24', '10.0.2.1'),
      pc('L', 'S3', '10.0.3.5', '/24'),
    ],
    goals: [
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'A', to: 'L', kind: 'silent' },
    ],
    solution: { 'R1.route0.dest': '10.0.2.0/24', 'R1.route0.via': '10.0.0.2', 'R2.eth0.ip': '10.0.0.2', 'R2.route0.dest': '10.0.1.0/24', 'R2.route0.via': '10.0.0.1' },
    hint: 'Un `/30` tiene cuatro direcciones y solo dos son para equipos. Cada router necesita una ruta hacia la red que está detrás del otro, por la dirección del otro en el cable.',
    explain:
      'En `10.0.0.0/30`, `.0` es la de red y `.3` el broadcast: `R1` tiene `.1` y a `R2` le queda `.2`. `R1` llega a `10.0.2.0/24` por `10.0.0.2`, y `R2` vuelve a `10.0.1.0/24` por `10.0.0.1`: sin esa vuelta, la respuesta de `B` no llega. Una ruta más ancha en `R1`, como `10.0.0.0/16`, también mandaría a `R2` lo de `10.0.3.0/24`, y `A` le llegaría al laboratorio.',
  },
  {
    id: 'salida-a-internet',
    title: 'Salida a internet',
    difficulty: 3,
    story:
      '`R1` sale a internet por el router del proveedor, con una ruta por defecto. Detrás de `R2` están la oficina de `B` y el laboratorio de `L`, que no tiene puerta de enlace. El proveedor manda a `R1` todo lo de `10.0.0.0/16`. En la realidad `10.0.0.0/8` es privada (RFC 1918): ningún proveedor la enruta por internet y `R1` haría NAT; el puzzle lo simplifica para mirar solo las rutas.',
    links: [
      { id: 'S1', name: 'el switch S1' },
      { id: 'L1', name: 'el cable R1–R2' },
      { id: 'L2', name: 'el cable hacia el proveedor' },
      { id: 'S2', name: 'el switch S2' },
      { id: 'S3', name: 'el switch del laboratorio' },
    ],
    devices: [
      pc('A', 'S1', '10.0.1.10', '/24', '10.0.1.1'),
      {
        id: 'R1',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'S1', ip: fixed('10.0.1.1'), mask: fixed('/24') },
          { name: 'eth1', link: 'L1', ip: fixed('10.0.0.1'), mask: fixed('/30') },
          { name: 'eth2', link: 'L2', ip: fixed('203.0.113.2'), mask: fixed('/30') },
        ],
        routes: [
          { dest: fixed('0.0.0.0/0'), via: fixed('203.0.113.1') },
          { dest: edit, via: edit },
        ],
      },
      {
        id: 'Internet',
        kind: 'internet',
        ifaces: [{ name: 'eth0', link: 'L2', ip: fixed('203.0.113.1'), mask: fixed('/30') }],
        routes: [{ dest: fixed('10.0.0.0/16'), via: fixed('203.0.113.2') }],
      },
      {
        id: 'R2',
        kind: 'router',
        ifaces: [
          { name: 'eth0', link: 'L1', ip: fixed('10.0.0.2'), mask: fixed('/30') },
          { name: 'eth1', link: 'S2', ip: fixed('10.0.2.1'), mask: fixed('/24') },
          { name: 'eth2', link: 'S3', ip: fixed('10.0.3.1'), mask: fixed('/24') },
        ],
        routes: [{ dest: edit, via: edit }],
      },
      pc('B', 'S2', '10.0.2.20', '/24', null),
      pc('L', 'S3', '10.0.3.5', '/24'),
    ],
    goals: [
      { from: 'B', to: 'Internet', kind: 'talk' },
      { from: 'A', to: 'B', kind: 'talk' },
      { from: 'Internet', to: 'L', kind: 'silent' },
    ],
    solution: { 'R1.route1.dest': '10.0.2.0/24', 'R1.route1.via': '10.0.0.2', 'R2.route0.dest': '0.0.0.0/0', 'R2.route0.via': '10.0.0.1', 'B.route0.via': '10.0.2.1' },
    hint: 'Para `R2`, todo lo que no es suyo está del lado de `R1`. Para `R1`, la ruta hacia `R2` tiene que ganarle a la ruta por defecto, y no más ancha de la cuenta.',
    explain:
      '`R2` tiene una sola ruta y tiene que servir para `A` y para internet: la ruta por defecto, hacia `10.0.0.1`. En `R1`, `10.0.2.0/24` por `10.0.0.2` gana a `0.0.0.0/0` porque su prefijo es más largo. Un paquete de internet para `10.0.3.5` llega a `R1`, no calza con esa ruta y vuelve al proveedor, una y otra vez, hasta que se le acaba el TTL: al laboratorio no llega. Con `10.0.0.0/16` hacia `R2`, sí llegaría.',
  },
];

export type GoalResult = { goal: Goal; holds: boolean; why: string };

/** Cómo se dice una meta: «`A` y `B` se hablan», «A `C` no le llega nada de `B`». */
export function goalText(g: Goal): string {
  return g.kind === 'talk' ? `\`${g.from}\` y \`${g.to}\` se hablan` : `A \`${g.to}\` no le llega nada de \`${g.from}\``;
}

export function checkGoal(net: Net, goal: Goal): GoalResult {
  if (goal.kind === 'talk') {
    const t = talk(net, goal.from, goal.to);
    return t.ok ? { goal, holds: true, why: 'El paquete llega y la respuesta vuelve.' } : { goal, holds: false, why: t.why };
  }
  const trip = reaches(net, goal.from, goal.to);
  if (trip?.ok) return { goal, holds: false, why: `Le llega: ${trip.path.join(' → ')}.` };
  return { goal, holds: true, why: trip ? trip.why : 'No hay por dónde.' };
}

export interface Evaluation {
  problems: Problem[];
  results: GoalResult[];
  solved: boolean;
}

export function evaluate(p: SubredesDef, values: Values): Evaluation {
  const net = buildNet(p, values);
  const results = p.goals.map((g) => checkGoal(net, g));
  return { problems: net.problems, results, solved: net.problems.length === 0 && results.every((r) => r.holds) };
}

/** Los campos del jugador que siguen vacíos. */
export const emptyFields = (p: SubredesDef, values: Values): string[] =>
  editableFields(p)
    .filter((f) => (values[f.key] ?? '').trim() === '')
    .map((f) => f.label);

/** Probar no cuesta nada si falta llenar algo; cada prueba que falla con todo lleno quita una estrella (nunca menos de una). */
export function subredesResult(failed: number): PuzzleResult {
  const stars = failed === 0 ? 3 : failed === 1 ? 2 : 1;
  return { stars, detail: failed === 0 ? 'a la primera' : plural(failed, 'prueba fallida', 'pruebas fallidas') };
}

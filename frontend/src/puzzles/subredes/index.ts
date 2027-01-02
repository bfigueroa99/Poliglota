// Subredes, el tipo de puzzle de redes (ver ../types.ts): poner direcciones, máscaras y rutas hasta que se hablen los
// que tienen que hablarse, y a quien no debe no le llegue nada. Nada sale a la red de verdad: un modelo en TypeScript
// (net.ts), que lee las direcciones como `ipaddress` de Python, sigue cada paquete.

import type { PuzzleKind } from '../types';
import { SUBREDES, type SubredesDef } from './puzzles';
import { Subredes } from './Subredes';

export type { SubredesDef } from './puzzles';

export const subredes: PuzzleKind<SubredesDef> = {
  id: 'subredes',
  name: 'Subredes',
  tagline: 'Pon IP, máscaras y rutas hasta que se hablen los que tienen que hablarse, y a los demás no les llegue nada.',
  howTo: [
    'Cada puzzle es una red: switches y cables, con PCs y routers conectados. Algunos campos vienen puestos y otros faltan. Llénalos hasta que se cumplan todas las **metas**.',
    '',
    '- «`A` y `B` se hablan»: el paquete de `A` llega a `B` **y** la respuesta vuelve. «A `C` no le llega nada de `B`»: ningún paquete IP de `B` dirigido a `C` alcanza a `C`, aunque no vuelva. El modelo no tiene ARP ni broadcast.',
    '- Un equipo entrega directo lo que está en la red de una de sus interfaces: la que sale de su IP y su máscara. Tiene que estar en el mismo switch o cable, y cada uno mira **su** máscara: dos máscaras distintas pueden dejar la ida sin la vuelta.',
    '- Lo demás va por una **ruta**: gana la de prefijo más largo, y `0.0.0.0/0` (o `default`) es la ruta por defecto. La de un PC es su **puerta de enlace**. El siguiente salto tiene que estar en una red del que lo manda.',
    '- Solo los routers pasan paquetes de una red a otra; un PC no. La dirección de red y el broadcast no se le dan a un equipo, y una IP no se repite.',
    '- **Probar** marca cada meta y dice por qué falla. Probar con un campo vacío no cuenta.',
    '',
    '> Tres estrellas si lo resuelves sin pruebas fallidas; dos con una; una con más. Aquí no hay NAT, VLAN, DHCP ni IPv6.',
  ].join('\n'),
  puzzles: SUBREDES,
  Component: Subredes,
};

export default subredes;

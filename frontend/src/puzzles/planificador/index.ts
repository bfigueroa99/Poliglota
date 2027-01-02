// El Planificador, el tipo de puzzle de sistemas operativos (ver ../types.ts): armar la línea de tiempo de una CPU,
// eligiendo la política o escribiendo el plan, hasta que se cumplan las metas. Un modelo en TypeScript (model.ts), que
// una referencia en Python compara, simula cada política.

import type { PuzzleKind } from '../types';
import { PLANIFICADOR, type PlanificadorDef } from './puzzles';
import { Planificador } from './Planificador';

export type { PlanificadorDef } from './puzzles';

export const planificador: PuzzleKind<PlanificadorDef> = {
  id: 'planificador',
  name: 'Planificador',
  tagline: 'Arma la línea de tiempo de la CPU, con una política o a mano, hasta que se cumplan las esperas y los plazos.',
  howTo: [
    'Llegan procesos a una CPU, cada uno con su llegada y los ms de CPU que necesita. Arma la línea de tiempo hasta que se cumplan todas las **metas**: en unos puzzles eliges la **política** (y el quantum); en otros escribes el **plan** a mano.',
    '',
    '- Un plan es el orden en que corren: `C A B`. Donde se puede interrumpir, `A2` corre 2 ms de `A` y la letra sola corre lo que le queda. Cada tramo empieza cuando su núcleo queda libre o cuando el proceso llega, lo que pase después.',
    '- **FIFO** (o FCFS) corre por orden de llegada. **SJF**, el más corto de los que ya llegaron. **SRTF**, el que tiene menos por delante, aunque haya que interrumpir al que corre. **Round robin** da turnos de un **quantum**: el que lo agota vuelve al final de la fila, detrás de los que llegan en ese mismo ms. **Prioridad** corre primero el de número más bajo (1 es la más alta), y la **expropiativa** interrumpe al que corre.',
    '- Con empate va el que llegó antes, y si llegaron juntos, el que está antes en la lista. En SRTF y en la prioridad expropiativa, con empate sigue el que ya corre. Con dos núcleos, un núcleo libre toma al siguiente; si hay dos libres, primero el 1.',
    '- La **espera** es todo lo que un proceso pasa listo sin CPU: su retorno menos lo que dura. El **retorno** va desde que llega hasta que termina. Un **cambio de contexto** es cada vez que un núcleo pasa a otro proceso; el primero de cada núcleo no cuenta, y aquí no cuesta tiempo.',
    '- **Probar** dibuja la línea de tiempo, como diagrama de Gantt y como tabla, y marca cada meta. Un campo vacío o un plan que no se puede correr no cuenta.',
    '',
    '> Tres estrellas si lo resuelves sin pruebas fallidas; dos con una; una con más. Aquí no hay entrada y salida, colas multinivel ni el planificador de Linux.',
  ].join('\n'),
  puzzles: PLANIFICADOR,
  Component: Planificador,
};

export default planificador;

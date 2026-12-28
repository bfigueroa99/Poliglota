// Lo que esta versión de la app sabe jugar de una pista que mandó el servidor. La app puede ser más vieja que él: está
// instalada, o la pestaña quedó abierta desde antes. Un ejercicio de un tipo que no conoce no dibujaría dónde responder,
// y la partida quedaría trabada en él: se salta, y el resto del nivel se juega igual.

import { DEMO_KINDS, type Exercise, type Track } from '../core/types';

// Un registro y no una lista: si se agrega un tipo y falta aquí, no compila.
const KNOWN: Record<Exercise['kind'], true> = { choice: true, input: true, order: true, bug: true, fix: true, match: true, vim: true, typing: true, trap: true };

/**
 * La pista sin los ejercicios ni las animaciones que esta versión no conoce. Un nivel que se queda sin ninguno sigue en
 * su lugar (su pantalla pide recargar, ui/NewerApp.tsx): el mapa sale del resumen del servidor, y si aquí faltara un
 * nivel o un mundo, los índices de los dos no calzarían y la prueba para saltar un mundo evaluaría otro.
 */
export function knownContent(track: Track): Track {
  // El jugador no lo nota, pero quien mira por qué faltan ejercicios tiene que poder saberlo.
  const unknown = new Set(track.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.filter((ex) => !Object.hasOwn(KNOWN, ex.kind)).map((ex) => String(ex.kind)))));
  if (unknown.size > 0) console.warn(`${track.id}: se saltan los ejercicios de tipo ${[...unknown].join(', ')}, que esta versión de la app no conoce`);
  return {
    ...track,
    worlds: track.worlds.map((world) => ({
      ...world,
      levels: world.levels.map((level) => ({
        ...level,
        demo: level.demo && DEMO_KINDS.includes(level.demo.kind) ? level.demo : undefined,
        exercises: level.exercises.filter((ex) => Object.hasOwn(KNOWN, ex.kind)),
      })),
    })),
  };
}

import { WORLD_SINCE } from '../core/certification';
import { WORKSHOP_LIST } from '../workshops/list';

/**
 * Corre `fn` como en `dev` antes de promover: todo lo que lleva `since` queda sin fecha (`null`), y después vuelve a lo
 * que había. Al promover, `loop.py fechar` les pone fecha a todos, y lo que se prueba de un `null` tiene que seguir
 * valiendo ese día y los siguientes, haya o no algo sin fecha en el repo.
 */
export function withoutDates(fn: () => void): void {
  const worlds = WORLD_SINCE as Record<string, string | null>;
  const saved = { ...worlds };
  const workshops = WORKSHOP_LIST.filter((w) => w.since !== undefined).map((w) => ({ w: w as { since?: string | null }, since: w.since }));
  for (const key of Object.keys(worlds)) worlds[key] = null;
  for (const { w } of workshops) w.since = null;
  try {
    fn();
  } finally {
    Object.assign(worlds, saved);
    for (const { w, since } of workshops) w.since = since;
  }
}

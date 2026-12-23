import type { VimExercise } from '../core/types';
import type { Vim } from './engine';

const TAKES_ARG = new Set(['f', 'F', 't', 'T', 'r', 'm', 'q', '@', '`', "'", '"']);

/** Un reto de Vim está resuelto cuando el editor quedó en modo normal, sin comando a medias, y cumple la meta. */
export function vimGoalReached(v: Vim, ex: VimExercise): boolean {
  if (v.mode !== 'normal' || v.pendingKeys.length > 0) return false;
  if (ex.target !== undefined && v.text !== ex.target) return false;
  if (ex.targetCursor !== undefined) {
    const [r, c] = v.cursor;
    if (r !== ex.targetCursor[0] || c !== ex.targetCursor[1]) return false;
  }
  return true;
}

/** Si el reto deja usar esa tecla ahora. Fuera de los modos normal y visual (escribiendo texto o un comando), todo vale. */
export function keyAllowed(v: Vim, ex: VimExercise, key: string): boolean {
  if (!ex.allowed) return true;
  if (v.mode !== 'normal' && v.mode !== 'visual' && v.mode !== 'visual-line' && v.mode !== 'visual-block') return true;
  if (key === 'Esc') return true;
  const pending = v.pendingKeys;
  if (pending.length > 0 && TAKES_ARG.has(pending[pending.length - 1])) return true;
  return ex.allowed.includes(key);
}

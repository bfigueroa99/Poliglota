// El festejo de la racha con amigos (issue #181): al cumplir 7, 30 o 100 días compartidos, la fila de esa persona en el
// perfil lo dice. Solo ahí, sin avisos: se ve cuando uno abre el perfil. Dura una semana y no un día, porque nadie tiene
// que entrar justo ese día para verlo, y una racha que salta varios días de una vez (la recuperación) tampoco se lo
// pierde: se ve mientras la racha compartida vaya de N a N+6 días. No guarda nada: sale de los días que manda el
// servidor, que cuentan hasta ayer; por eso, si la racha se corta y vuelve a empezar, se festeja otra vez. Puro y con tests.

/** Los días compartidos que se festejan. */
export const SHARED_MILESTONES = [7, 30, 100] as const;

/** Cuántos días dura el festejo, contando el día en que se cumplió. */
export const CELEBRATION_DAYS = 7;

/** El hito que se festeja con esta racha compartida, o `null` si no hay ninguno reciente. */
export function sharedMilestone(days: number): number | null {
  if (!Number.isInteger(days)) return null;
  const reached = SHARED_MILESTONES.filter((m) => m <= days).at(-1);
  return reached !== undefined && days < reached + CELEBRATION_DAYS ? reached : null;
}

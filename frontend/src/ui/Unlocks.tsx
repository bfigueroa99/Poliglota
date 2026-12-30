// Los puzzles y los talleres dentro del camino (core/unlocks.ts): su parada en el mapa de la pista, después del nivel
// que los abre; el aviso al terminar ese nivel; lo que la lección dice de ellos, y la frase de uno que sigue cerrado.

import type { CSSProperties, ReactNode } from 'react';
import { nextPuzzle, type AppliedResult } from '../core/game';
import { isPuzzleUnlocked, isWorkshopUnlocked, unlocksOf, type OpensWith, type PuzzleGroup } from '../core/unlocks';
import { isWorkshopDone } from '../core/workshops';
import { hrefFor, useGame } from '../state';
import type { WorkshopKind, WorkshopSummary } from '../workshops/types';
import { Glyph } from './Icons';

const KIND_WORD: Record<WorkshopKind, string> = { taller: 'Taller', lab: 'Lab' };
const workshopHref = (w: Pick<WorkshopSummary, 'id'>) => hrefFor({ name: 'workshop', workshopId: w.id });

/** El enlace de un grupo de puzzles: el primero sin resolver de los que ese nivel abre, o el primero si ya están todos. */
function useGroupHref() {
  const { progress } = useGame();
  return (g: PuzzleGroup) => {
    const next = nextPuzzle(progress, g.kind, g.ids.map((id) => ({ id })));
    return hrefFor({ name: 'puzzle', kind: g.kind, puzzleId: next?.id ?? g.ids[0] });
  };
}

/** Lo que abre algo cerrado, en una frase: «Se abre con «Bucles» de Python, o su equivalente en otra pista». */
export function opensWithText(o: OpensWith | null): string {
  if (!o) return 'Todavía cerrado';
  return `Se abre con «${o.title}» de ${o.trackName}${o.others ? ', o su equivalente en otra pista' : ''}`;
}

/**
 * La parada de puzzles y talleres de un nivel en el mapa: va justo después de él, no cuenta como nivel y no hace falta
 * pasarla para seguir. `offset` es el desvío del zigzag de su nivel.
 */
export function GamesStop({ trackId, level, offset }: { trackId: string; level: { id: string; title: string }; offset: number }) {
  const { progress, tracks } = useGame();
  const href = useGroupHref();
  const { puzzles, workshops } = unlocksOf(trackId, level.id);
  if (puzzles.length + workshops.length === 0) return null;
  const chips = [
    ...puzzles.map((g) => {
      const solved = g.ids.filter((id) => progress.puzzles?.[`${g.kind}/${id}`]).length;
      return {
        key: g.kind as string,
        open: g.ids.some((id) => isPuzzleUnlocked(progress, g.kind, id, tracks)),
        done: solved === g.ids.length,
        href: href(g),
        text: g.name,
        count: `${solved}/${g.ids.length}`,
        spoken: `${solved} de ${g.ids.length} resueltos`,
      };
    }),
    ...workshops.map((w) => {
      const done = isWorkshopDone(progress.workshops, w);
      return { key: w.id, open: isWorkshopUnlocked(progress, w.id, tracks), done, href: workshopHref(w), text: `${KIND_WORD[w.kind]}: ${w.title}`, count: '', spoken: done ? 'terminado' : 'sin terminar' };
    }),
  ];
  const open = chips.some((c) => c.open);
  const done = chips.every((c) => c.done);
  const title = workshops.length === 0 ? 'Puzzles' : puzzles.length === 0 ? 'Talleres' : 'Puzzles y talleres';
  return (
    <li className={offset > 0 ? 'path-item games-item is-right' : 'path-item games-item'} style={{ '--zz': `${offset}%`, '--zz-prev': `${offset}%` } as CSSProperties}>
      <div className={open ? 'games-stop' : 'games-stop is-locked'}>
        <span className={`node games ${done ? 'done' : open ? 'open' : 'locked'}`} aria-hidden="true">
          <Glyph name={!open ? 'lock' : puzzles.length > 0 ? 'puzzle' : 'terminal'} size={22} />
        </span>
        <div className="games-body">
          <span className="node-title">
            {title}
            <span className="sr-only"> de «{level.title}» ({done ? 'terminados' : open ? 'abiertos' : 'bloqueados'})</span>
          </span>
          {!open && <span className="muted small">Se abren al terminar «{level.title}»</span>}
          <ul className="games-chips">
            {chips.map((c) => {
              const inside = (
                <>
                  {c.done && <Glyph name="check" size={14} />}
                  <span>{c.text}</span>
                  {c.count && <span className="games-count" aria-hidden="true">{c.count}</span>}{' '}
                  <span className="sr-only">({c.open ? c.spoken : 'bloqueado'})</span>
                </>
              );
              return (
                <li key={c.key}>
                  {c.open ? (
                    <a className={c.done ? 'games-chip is-done' : 'games-chip'} href={c.href}>{inside}</a>
                  ) : (
                    <span className="games-chip is-locked">{inside}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </li>
  );
}

/** Lo que un nivel recién terminado (o la prueba de un mundo) acaba de abrir, con sus enlaces. */
export function NewUnlocks({ result }: { result: AppliedResult }) {
  const href = useGroupHref();
  const { puzzles, workshops } = result.unlocked;
  if (puzzles.length + workshops.length === 0) return null;
  return (
    <div className="new-unlocks">
      <p className="eyebrow">Desbloqueaste en el camino</p>
      <ul className="games-chips">
        {puzzles.map((g) => (
          <li key={g.kind}>
            <a className="games-chip" href={href(g)}>
              <Glyph name="puzzle" size={16} />
              <span>{g.name}</span>
              <span className="games-count" aria-hidden="true">+{g.ids.length}</span>{' '}
              <span className="sr-only">({g.ids.length === 1 ? '1 puzzle nuevo' : `${g.ids.length} puzzles nuevos`})</span>
            </a>
          </li>
        ))}
        {workshops.map((w) => (
          <li key={w.id}>
            <a className="games-chip" href={workshopHref(w)}>
              <Glyph name="terminal" size={16} />
              <span>{KIND_WORD[w.kind]}: {w.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Al final de la lección: qué abre este nivel, o el enlace para practicar lo mismo de otra forma si ya está abierto. */
export function LessonUnlocks({ trackId, levelId }: { trackId: string; levelId: string }) {
  const { progress, tracks } = useGame();
  const href = useGroupHref();
  const { puzzles, workshops } = unlocksOf(trackId, levelId);
  const items = [
    ...puzzles.map((g) => ({ key: g.kind as string, name: g.name, href: href(g), open: g.ids.every((id) => isPuzzleUnlocked(progress, g.kind, id, tracks)) })),
    ...workshops.map((w) => ({ key: w.id, name: `${KIND_WORD[w.kind].toLowerCase()} «${w.title}»`, href: workshopHref(w), open: isWorkshopUnlocked(progress, w.id, tracks) })),
  ];
  const open = items.filter((i) => i.open);
  const closed = items.filter((i) => !i.open);
  if (items.length === 0) return null;
  const list = (all: typeof items, draw: (i: (typeof items)[number]) => ReactNode) =>
    all.map((i, n) => (
      <span key={i.key}>
        {n === 0 ? '' : n === all.length - 1 ? ' y ' : ', '}
        {draw(i)}
      </span>
    ));
  return (
    <p className="lesson-puzzle">
      {closed.length > 0 && <>Al terminar este nivel se abre en el camino: {list(closed, (i) => <strong>{i.name}</strong>)}.</>}
      {closed.length > 0 && open.length > 0 && ' '}
      {open.length > 0 && <>Para practicar lo mismo de otra forma: {list(open, (i) => <a href={i.href}>{i.name}</a>)}.</>}
    </p>
  );
}

// La sección Puzzles: el índice. Un apartado por tipo (laberinto Vim, crucigrama de regex, tuberías de Bash, ramas de Git, carrera
// contra el fantasma, invernadero, fábrica, banco de pruebas, transmisiones, misterio SQL, autómatas, compuertas, maquetar, permisos, selectores, subredes, planificador, registros) con su frase, su avance en
// estrellas, su «Cómo se juega» y sus puzzles. Cada puzzle se abre en el camino, al terminar el nivel que enseña lo que
// pide (core/unlocks.ts), y nunca por haber resuelto otro; los cerrados se ven con el nivel que falta, sin enlace. Su
// avance va aparte del de las pistas. Sin vidas: el «recomendado» solo sugiere el siguiente sin resolver. Una Transmisión,
// además, espera su día de diciembre (`opensOn`).

import { useId } from 'react';
import { dayOf, nextPuzzle, puzzleStats } from '../core/game';
import { isPuzzleUnlocked, puzzleOpensWith, puzzleProgress } from '../core/unlocks';
import type { SyntaxId } from '../core/types';
import { PUZZLE_KINDS } from '../puzzles';
import { isPuzzleOpen } from '../puzzles/catalog';
import { openingText } from '../puzzles/transmisiones/rules';
import type { PuzzleDef, PuzzleKind, PuzzleKindId } from '../puzzles/types';
import { hrefFor, useGame } from '../state';
import { ProgressBar, Stars } from '../ui/common';
import { Glyph, Medal, type GlyphName, type MedalKind } from '../ui/Icons';
import { useFocusTitleOnMount } from '../ui/focus';
import { Markdown } from '../ui/Markdown';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { opensWithText } from '../ui/Unlocks';

/** El ícono y el tono de cada tipo (sus medallones), y con qué resaltar el código de su «Cómo se juega». */
export const KIND_LOOK: Record<PuzzleKindId, { glyph: GlyphName; tone: MedalKind; syntax: SyntaxId }> = {
  laberinto: { glyph: 'maze', tone: 'avance', syntax: 'vim' },
  regex: { glyph: 'regex', tone: 'reto', syntax: 'plain' },
  tuberias: { glyph: 'pipe', tone: 'precision', syntax: 'bash' },
  ramas: { glyph: 'branch', tone: 'avance', syntax: 'bash' },
  fantasma: { glyph: 'ghost', tone: 'constancia', syntax: 'plain' },
  invernadero: { glyph: 'sprout', tone: 'xp', syntax: 'javascript' },
  fabrica: { glyph: 'factory', tone: 'precision', syntax: 'javascript' },
  banco: { glyph: 'flask', tone: 'reto', syntax: 'javascript' },
  transmisiones: { glyph: 'antenna', tone: 'constancia', syntax: 'plain' },
  misterio: { glyph: 'database', tone: 'precision', syntax: 'sql' },
  automatas: { glyph: 'automaton', tone: 'reto', syntax: 'plain' },
  compuertas: { glyph: 'chip', tone: 'precision', syntax: 'plain' },
  maquetar: { glyph: 'table', tone: 'avance', syntax: 'plain' },
  permisos: { glyph: 'shield', tone: 'avance', syntax: 'bash' },
  selectores: { glyph: 'target', tone: 'precision', syntax: 'plain' },
  subredes: { glyph: 'wifi', tone: 'avance', syntax: 'plain' },
  planificador: { glyph: 'clock', tone: 'reto', syntax: 'plain' },
  registros: { glyph: 'bars', tone: 'precision', syntax: 'plain' },
};

const DIFFICULTY: Record<PuzzleDef['difficulty'], string> = { 1: 'Fácil', 2: 'Media', 3: 'Difícil' };

/**
 * La dificultad en palabras y con tres barras (llenas hasta su nivel, las demás solo con borde): no solo color. La clase
 * no es `diff` a secas: así se llaman también las líneas distintas de la meta del editor Vim (VimChallenge.tsx).
 */
export function DifficultyTag({ level }: { level: PuzzleDef['difficulty'] }) {
  return (
    <span className={`puzzle-diff puzzle-diff-${level}`}>
      <span className="diff-meter" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= level ? 'on' : undefined} />
        ))}
      </span>
      {DIFFICULTY[level]}
    </span>
  );
}

/** El «Cómo se juega» de un tipo, plegable. */
export function HowTo({ kind, open = false }: { kind: PuzzleKind; open?: boolean }) {
  return (
    <details className="puzzle-howto" open={open}>
      <summary>Cómo se juega</summary>
      <div className="puzzle-howto-body">
        <Markdown source={kind.howTo} syntax={KIND_LOOK[kind.id].syntax} />
      </div>
    </details>
  );
}

export function Puzzles() {
  const { progress, tracks } = useGame();
  useFocusTitleOnMount();
  // La frase cambia con el día, no en cada visita.
  const line = useMascotLine('puzzles', `puzzles|${dayOf(new Date())}`);
  const totals = puzzleProgress(progress, tracks);
  return (
    <main className="page puzzles">
      <section className="puzzles-hero">
        <div className="puzzles-hero-text">
          <h1>Puzzles</h1>
          <p className="muted">
            Doce juegos para usar lo que aprendes de otra forma: Vim, expresiones regulares, Bash, ramas de Git, mecanografía, un bot que
            programas, una fábrica que armas con código, funciones que pasan un banco de pruebas, un acertijo por día de
            diciembre, en el lenguaje que quieras, casos que se resuelven con SQL, autómatas que armas tú y circuitos que cableas desde una compuerta NAND. Se van abriendo
            en el camino, al terminar el nivel que enseña lo que piden, y puedes volver a cualquiera para mejorar sus estrellas.
          </p>
          <p className="puzzles-total">
            <strong>{totals.solved}</strong> de {plural(totals.total, 'puzzle')} resueltos · <strong>{totals.stars}</strong> de{' '}
            {totals.maxStars} estrellas · {plural(totals.open, 'abierto')}
          </p>
          <ProgressBar value={totals.solved} max={totals.total} label="Avance en los puzzles" valueText={`${totals.solved} de ${totals.total} puzzles resueltos`} />
        </div>
        <MascotSays className="puzzles-mascot" mood="pensando" size={88} line={line} />
      </section>
      {PUZZLE_KINDS.map((kind) => (
        <KindSection key={kind.id} kind={kind} />
      ))}
    </main>
  );
}

function KindSection({ kind }: { kind: PuzzleKind }) {
  const { progress, tracks } = useGame();
  const titleId = useId();
  const s = puzzleStats(progress, kind.id, kind.puzzles.map((p) => p.id));
  const today = dayOf(new Date());
  const unlocked = (p: PuzzleDef) => isPuzzleUnlocked(progress, kind.id, p.id, tracks);
  const open = kind.puzzles.filter((p) => isPuzzleOpen(p, today) && unlocked(p));
  // Lo que falta: primero, el nivel que abre el siguiente; si no queda ninguno por el camino, el día del que viene.
  const locked = kind.puzzles.find((p) => !unlocked(p));
  const opens = locked && puzzleOpensWith(progress, kind.id, locked.id, tracks);
  const waiting = kind.puzzles.find((p) => !isPuzzleOpen(p, today));
  // Lo recomendado sale de lo que ya se abrió: una Transmisión de mañana no se puede recomendar hoy.
  const next = nextPuzzle(progress, kind.id, open);
  const look = KIND_LOOK[kind.id];
  return (
    <section className="card puzzle-kind" aria-labelledby={titleId}>
      <div className="puzzle-kind-head">
        <Medal glyph={look.glyph} kind={look.tone} size={48} />
        <div className="grow">
          <h2 id={titleId}>{kind.name}</h2>
          <p className="muted">{kind.tagline}</p>
        </div>
      </div>
      <div className="puzzle-kind-progress">
        <p className="small">
          <strong>{s.stars}</strong> de {s.maxStars} estrellas · {s.solved} de {plural(s.total, 'puzzle')} resueltos · {plural(open.length, 'abierto')}
        </p>
        <ProgressBar value={s.stars} max={s.maxStars} label={`Estrellas en ${kind.name}`} valueText={`${s.stars} de ${s.maxStars} estrellas`} />
      </div>
      <HowTo kind={kind} />
      <div className="puzzle-next">
        {next ? (
          <a className="btn primary" href={hrefFor({ name: 'puzzle', kind: kind.id, puzzleId: next.id })}>
            Recomendado: {next.title}
          </a>
        ) : opens ? (
          <>
            <p className="muted small">
              {open.length > 0 ? 'Resolviste todos los abiertos. El siguiente: ' : 'Todavía no se abre ninguno. El primero: '}
              termina «{opens.title}» de {opens.trackName}{opens.others ? ', o su equivalente en otra pista' : ''}.
            </p>
            <a className="btn ghost" href={hrefFor({ name: 'track', trackId: opens.trackId })}>
              Ir a {opens.trackName}{' '}
              <span className="sr-only">para abrir {kind.name}</span>
            </a>
          </>
        ) : waiting ? (
          <p className="pill done">Resolviste todos los abiertos: el próximo llega el {openingText(waiting.opensOn!)}</p>
        ) : (
          <p className="pill done">Resolviste todos</p>
        )}
      </div>
      <ul className="puzzle-tiles" aria-label={`Puzzles de ${kind.name}`}>
        {kind.puzzles.map((p, i) => (
          <li key={p.id}>
            {isPuzzleOpen(p, today) && unlocked(p) ? (
              <PuzzleTile kind={kind} puzzle={p} n={i + 1} recommended={next?.id === p.id} />
            ) : (
              <LockedTile puzzle={p} n={i + 1} why={unlocked(p) ? `Llega el ${openingText(p.opensOn!)}` : opensWithText(puzzleOpensWith(progress, kind.id, p.id, tracks))} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PuzzleTile({ kind, puzzle, n, recommended }: { kind: PuzzleKind; puzzle: PuzzleDef; n: number; recommended: boolean }) {
  const { progress } = useGame();
  const record = progress.puzzles?.[`${kind.id}/${puzzle.id}`];
  const cls = ['puzzle-tile', record ? 'is-solved' : '', recommended ? 'is-next' : ''].filter(Boolean).join(' ');
  // Los espacios entre las partes son para el nombre del enlace: «Recomendado Salta el muro Fácil Sin resolver».
  return (
    <a className={cls} href={hrefFor({ name: 'puzzle', kind: kind.id, puzzleId: puzzle.id })}>
      <span className="puzzle-tile-top">
        <span className="puzzle-tile-num" aria-hidden="true">
          {String(n).padStart(2, '0')}
        </span>
        {recommended && <span className="puzzle-tile-tag">Recomendado</span>}
      </span>{' '}
      <span className="puzzle-tile-title">{puzzle.title}</span>{' '}
      <span className="puzzle-tile-foot">
        <DifficultyTag level={puzzle.difficulty} />{' '}
        {record ? <Stars count={record.stars} size="sm" /> : <span className="puzzle-tile-todo">Sin resolver</span>}
      </span>
    </a>
  );
}

/** Un puzzle que todavía no se abre: se ve su número, su título y qué falta (el nivel que lo abre, o su día). */
function LockedTile({ puzzle, n, why }: { puzzle: PuzzleDef; n: number; why: string }) {
  return (
    <div className="puzzle-tile is-locked">
      <span className="puzzle-tile-top">
        <span className="puzzle-tile-num" aria-hidden="true">
          {String(n).padStart(2, '0')}
        </span>
        <Glyph name="lock" size={16} />
      </span>{' '}
      <span className="puzzle-tile-title">{puzzle.title}</span>{' '}
      <span className="puzzle-tile-foot">
        <DifficultyTag level={puzzle.difficulty} /> <span className="puzzle-tile-todo">{why}</span>
      </span>
    </div>
  );
}

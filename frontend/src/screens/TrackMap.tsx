// El mapa de una pista: sus mundos y, en cada uno, la guía y el camino de niveles con su estado, sus estrellas y su
// dominio (las rondas jugadas: el siguiente se abre con MASTERY_TO_UNLOCK). Un nivel con 3 estrellas abre su modo
// legendario; uno superado así se ve distinto. Uno terminado ofrece su repaso rápido (pocos ejercicios suyos, a la
// medida y sin vidas). Al final de cada mundo, después del jefe, su práctica: la «práctica en el camino» de Duolingo,
// a la medida y sin vidas, con lo ya jugado en ese mundo. Después del nivel que los abre va la parada de sus puzzles y
// talleres (ui/Unlocks.tsx): no cuentan como niveles, y su avance va aparte, arriba.

import { Fragment, useEffect, type CSSProperties } from 'react';
import { certificationStatus } from '../core/certification';
import {
  allLevels,
  canGoLegendary,
  dayOf,
  isCompleted,
  isUnlocked,
  levelKey,
  MASTERY_MAX,
  MASTERY_TO_UNLOCK,
  masteryOf,
  nextLevel,
  PLACEMENT_MAX_MISTAKES,
  trackStats,
} from '../core/game';
import { gamesOfTrack, puzzleProgress, workshopProgress } from '../core/unlocks';
import { QUICK_SIZE, roundLength } from '../core/rounds';
import { Glyph } from '../ui/Icons';
import { Mascot } from '../ui/Mascot';
import { Inline } from '../ui/Markdown';
import { plural } from '../ui/plural';
import { hrefFor, useGame, useTrack } from '../state';
import { MasteryMeter, ProgressBar, Stars, TrackBadge } from '../ui/common';
import { GamesStop } from '../ui/Unlocks';
import { motionReduced } from '../ui/reading';

// Un zigzag suave: cada nodo se corre a un lado según su posición en la pista. El trazo del mapa une cada nodo con el
// anterior del mismo mundo, así que la fila también sabe dónde quedó ese.
const zigzag = (k: number) => Math.round(Math.sin(k * 1.1) * 28);

export function TrackMap({ trackId }: { trackId: string }) {
  const { progress } = useGame();
  const track = useTrack(trackId);
  useScrollToCurrent(trackId, !!track);
  if (!track) {
    return (
      <main className="page narrow">
        <p>No encontré esa pista.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
      </main>
    );
  }
  const stats = trackStats(progress, track);
  const allLevelsList = allLevels(track);
  const current = nextLevel(progress, track);
  let n = 0;

  return (
    <main className="page narrow" style={{ '--track': track.color } as CSSProperties}>
      <div className="track-overview">
        <header className="track-head">
          <TrackBadge track={track} size={56} />
          <div>
            <h1>{track.name}</h1>
            <p className="muted">{track.tagline}</p>
          </div>
        </header>
        <div className="track-progress">
          <ProgressBar value={stats.done} max={stats.total} color={track.color} label="Niveles terminados" />
          <span className="muted small">
            {stats.done}/{stats.total} niveles · {stats.stars}/{stats.maxStars} ★
          </span>
        </div>
        <TrackGames track={track} />
      </div>
      <CertificationLink track={track} />

      {track.worlds.map((world, wi) => {
        const worldDone = world.levels.every((l) => isCompleted(progress, track.id, l.id));
        // En curso: el mundo del nivel siguiente. Por delante: ninguno de sus niveles abierto todavía.
        const worldCurrent = world.levels.some((l) => l.id === current.id) && !worldDone;
        const worldLocked = !worldDone && !world.levels.some((l) => isUnlocked(progress, track, l.id));
        const worldState = worldDone ? 'is-done' : worldCurrent ? 'is-current' : worldLocked ? 'is-locked' : '';
        // La práctica va en la posición que sigue al jefe, sin contar como nivel.
        const practiceAt = n + world.levels.length;
        return (
          <section key={world.id} className={`world ${worldState}`}>
            <div className="world-head">
              <span className="world-num">Mundo {wi + 1}</span>
              <h2>{world.title} {worldDone && <span className="world-done" title="Mundo terminado"><span aria-hidden="true">✓</span><span className="sr-only"> (terminado)</span></span>}</h2>
              <p className="muted"><Inline text={world.description} /></p>
              <div className="world-actions">
                <a className="guide-link" href={hrefFor({ name: 'guide', trackId: track.id, worldIndex: wi })}>
                  <Glyph name="book" size={16} />
                  Guía de «{world.title}»: todas sus lecciones
                </a>
                <a className="placement-link" href={hrefFor({ name: 'reference', trackId: track.id, worldIndex: wi })}>
                  Hoja de referencia de «{world.title}»
                </a>
                {!worldDone && (
                  <a className="placement-link" href={hrefFor({ name: 'placement', trackId: track.id, worldIndex: wi })}>
                    {/* Aprobar da por sabido este mundo y los anteriores (applyPlacement); la regla se dice antes de empezar. */}
                    ¿Ya sabes esto? Haz la prueba (el jefe, con {plural(PLACEMENT_MAX_MISTAKES, 'error', 'errores')} como máximo) y salta {wi === 0 ? 'este mundo' : 'este mundo y los anteriores'}
                  </a>
                )}
              </div>
            </div>
            <ol className="path">
              {world.levels.map((level) => {
                const i = n++;
                const done = isCompleted(progress, track.id, level.id);
                const open = isUnlocked(progress, track, level.id);
                const rec = progress.levels[levelKey(track.id, level.id)];
                const mastery = masteryOf(rec);
                // El que sigue: sin jugar, o jugado con una ronda que todavía no abre el siguiente.
                const isCurrent = level.id === current.id && mastery < MASTERY_TO_UNLOCK;
                const offset = zigzag(i);
                const route = { '--zz': `${offset}%`, '--zz-prev': `${zigzag(i - 1)}%` } as CSSProperties;
                const legend = rec?.legendary === true;
                const state = isCurrent ? 'current' : done ? (legend ? 'done legendary' : 'done') : open ? 'open' : 'locked';
                const stateText = isCurrent ? (done ? 'siguiente: falta una ronda' : 'siguiente') : done ? (legend ? 'legendario' : 'terminado') : open ? 'abierto' : 'bloqueado';
                const previous = i > 0 ? allLevelsList[i - 1] : undefined;
                const previousTried = previous ? isCompleted(progress, track.id, previous.id) : false;
                const body = (
                  <>
                    <span className={`node ${state} ${level.boss ? 'boss' : ''}`} aria-hidden>
                      {/* Los íconos propios (ui/Icons.tsx) en vez de caracteres y emojis, que cada sistema dibuja distinto. */}
                      {level.boss ? <Glyph name="crown" size={30} /> : legend ? <Glyph name="gem" /> : done && !isCurrent ? <Glyph name="check" size={26} /> : open ? i + 1 : <Glyph name="lock" size={22} />}
                    </span>
                    <span className="node-label">
                      <span className="node-title">{level.title}<span className="sr-only"> ({stateText})</span></span>
                      {rec ? (
                        <span className="node-marks">
                          <Stars count={rec.stars} size="sm" />
                          <MasteryMeter value={mastery} max={MASTERY_MAX} />
                        </span>
                      ) : (
                        <span className="muted small">{level.boss ? 'Jefe · repasa el mundo' : plural(roundLength(level.exerciseCount, false), 'ejercicio')}</span>
                      )}
                    </span>
                  </>
                );
                return (
                  <Fragment key={level.id}>
                  <li className={offset > 0 ? 'path-item is-right' : 'path-item'} style={route}>
                    {open ? (
                      <a className="path-link" href={hrefFor({ name: 'level', trackId: track.id, levelId: level.id })}>
                        {body}
                        {isCurrent && <span className="start-tag">¡Aquí!</span>}
                        {/* La mascota espera en el nivel que sigue: decorativa, «¡Aquí!» ya lo dice. */}
                        {isCurrent && <span className="map-mascot"><Mascot mood="contento" size={46} /></span>}
                      </a>
                    ) : (
                      <span
                        className="path-link locked"
                        aria-disabled
                        title={previous ? (previousTried ? `Juega otra ronda de «${previous.title}» para abrirlo` : `Termina «${previous.title}» para abrirlo`) : undefined}
                      >
                        {body}
                      </span>
                    )}
                    {/* El repaso rápido de un nivel terminado (como el «review» de Duolingo, junto al legendario). El
                        que sigue no: ahí toca jugar la ronda que falta. */}
                    {done && !isCurrent && (
                      <a
                        className="quick-link"
                        href={hrefFor({ name: 'quick', trackId: track.id, levelId: level.id })}
                        aria-label={`Repaso rápido de «${level.title}»`}
                        title={`${plural(QUICK_SIZE, 'ejercicio')} del nivel, a tu medida y sin vidas`}
                      >
                        <Glyph name="loop" size={14} />
                        <span className="legend-text" aria-hidden="true">Repaso</span>
                      </a>
                    )}
                    {canGoLegendary(progress, track.id, level.id) && (
                      <a
                        className={`legend-link ${legend ? 'won' : ''}`}
                        href={hrefFor({ name: 'legendary', trackId: track.id, levelId: level.id })}
                        aria-label={`Modo legendario de «${level.title}»${legend ? ' (superado)' : ''}`}
                        title={legend ? 'Superado en modo legendario: juégalo otra vez' : 'Sin lección, sin ayudas y sin errores'}
                      >
                        <Glyph name="gem" size={14} />
                        <span className="legend-text" aria-hidden="true">{legend ? 'Legendario' : 'Modo legendario'}</span>
                      </a>
                    )}
                  </li>
                  <GamesStop trackId={track.id} level={level} offset={offset} />
                  </Fragment>
                );
              })}
              <PracticeNode trackId={track.id} worldIndex={wi} world={world} at={practiceAt} />
            </ol>
          </section>
        );
      })}
    </main>
  );
}

/** El avance en los puzzles y en los talleres que esta pista abre, aparte del de sus niveles. */
function TrackGames({ track }: { track: Parameters<typeof gamesOfTrack>[0] }) {
  const { progress, tracks } = useGame();
  const games = gamesOfTrack(track);
  const p = puzzleProgress(progress, tracks, games.puzzles);
  const w = workshopProgress(progress, tracks, games.workshops);
  if (p.total + w.total === 0) return null;
  return (
    <div className="track-games">
      {p.total > 0 && (
        <div className="track-progress">
          <ProgressBar value={p.solved} max={p.total} color="var(--special)" label="Puzzles resueltos" />
          <span className="muted small">
            <a href={hrefFor({ name: 'puzzles' })}>Puzzles</a>: {p.solved}/{p.total} · {p.stars}/{p.maxStars} ★ · {plural(p.open, 'abierto')}
          </span>
        </div>
      )}
      {w.total > 0 && (
        <div className="track-progress">
          <ProgressBar value={w.done} max={w.total} color="var(--special)" label="Talleres terminados" />
          <span className="muted small">
            <a href={hrefFor({ name: 'workshops' })}>Talleres</a>: {w.done}/{w.total} · {plural(w.open, 'abierto')}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * El nodo de práctica de un mundo: se abre en cuanto se juega uno de sus niveles (antes no hay nada que practicar) y
 * lleva a la práctica de ese mundo, que vuelve al mapa.
 */
function PracticeNode({ trackId, worldIndex, world, at }: { trackId: string; worldIndex: number; world: { title: string; levels: { id: string }[] }; at: number }) {
  const { progress } = useGame();
  const open = world.levels.some((l) => levelKey(trackId, l.id) in progress.levels);
  const offset = zigzag(at);
  const route = { '--zz': `${offset}%`, '--zz-prev': `${zigzag(at - 1)}%` } as CSSProperties;
  const body = (
    <>
      <span className={`node practice ${open ? 'open' : 'locked'}`} aria-hidden>
        <Glyph name={open ? 'loop' : 'lock'} size={open ? 28 : 22} />
      </span>
      <span className="node-label">
        <span className="node-title">
          Práctica<span className="sr-only"> de «{world.title}» ({open ? 'abierta' : 'bloqueada'})</span>
        </span>
        <span className="muted small">A tu medida · sin vidas</span>
      </span>
    </>
  );
  return (
    <li className={offset > 0 ? 'path-item practice-item is-right' : 'path-item practice-item'} style={route}>
      {open ? (
        <a className="path-link" href={hrefFor({ name: 'practice', trackId, worldIndex })}>
          {body}
        </a>
      ) : (
        <span className="path-link locked" aria-disabled title="Juega un nivel de este mundo para abrirla">
          {body}
        </span>
      )}
    </li>
  );
}

/** La certificación de la pista, en una línea: qué falta para ganarla, o el certificado si ya está. */
function CertificationLink({ track }: { track: Parameters<typeof certificationStatus>[1] & { name: string } }) {
  const { progress } = useGame();
  const s = certificationStatus(progress, track, dayOf(new Date()));
  const text = s.certificate
    ? 'Ya es tuya: ver el certificado'
    : s.passed
      ? 'Aprobaste el examen: reclama el certificado'
      : s.canTakeExam
        ? 'Todo listo: rinde el examen'
        : s.retryTomorrow
          ? 'Mañana puedes volver a rendir el examen'
          : s.workshops.total > 0
            ? `Termina los niveles y los ${s.workshops.total} proyectos, y aprueba el examen`
            : 'Termina todos los niveles y aprueba el examen';
  return (
    <a className={`cert-link ${s.certificate ? 'is-done' : ''}`} href={hrefFor({ name: s.certificate ? 'certificate' : 'certification', trackId: track.id })}>
      <Glyph name="medal" size={20} />
      <span>
        <strong>Certificación de {track.name}</strong> · {text}
      </span>
    </a>
  );
}

/**
 * Al abrir el mapa, si el nivel siguiente quedó más abajo del borde de la pantalla (el mundo 5 de Vim está a miles
 * de píxeles), la página baja hasta él. Si ya se ve, no se mueve nada. Una vez por pista, no en cada cambio.
 */
function useScrollToCurrent(trackId: string, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const id = window.requestAnimationFrame(() => {
      const node = document.querySelector<HTMLElement>('.path .node.current');
      const item = node?.closest<HTMLElement>('.path-item');
      if (!item || typeof item.scrollIntoView !== 'function') return;
      const r = item.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= window.innerHeight) return;
      const reduced = motionReduced();
      item.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    });
    return () => window.cancelAnimationFrame(id);
  }, [trackId, ready]);
}

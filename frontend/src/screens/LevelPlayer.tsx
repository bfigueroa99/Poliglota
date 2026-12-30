// Un nivel: arma la ronda que toca (core/rounds.ts: Aprender, Practicar o Dominar, con su repaso a la medida) y se la
// pasa al reproductor. Al cerrar una ronda limpia, el desafío de difíciles se juega aquí mismo. Con `legendary`, la
// misma partida en modo legendario: sin lección ni ayudas, en otro orden y sin margen de error. El desafío a medias se
// retoma por su propio enlace (ChallengeResume, #240).

import { useEffect, useMemo, useRef, useState } from 'react';
import { abilityIn, isHard } from '../core/ability';
import { allLevels, canGoLegendary, dayOf, isCompleted, isUnlocked, LEGENDARY_HEARTS, levelKey, masteryOf, roundFor } from '../core/game';
import { clearSavedPlay, kindOf, loadSavedPlay, type SavedPlay } from '../core/resume';
import { buildRound, catalogItems, pickChallenge, roundSeed, type RoundItem } from '../core/rounds';
import type { Level, Track } from '../core/types';
import { hrefFor, useFullTrack, useGame, useTrack } from '../state';
import { currentDesign, tabTitle } from '../themes';
import { Mascot } from '../ui/Mascot';
import { NewerApp } from '../ui/NewerApp';
import { Player, type PlaySpec, type SessionItem } from './Player';

/**
 * El desafío que ofreció la ronda limpia de `levels[index]`, con sus ejercicios (los que eligió pickChallenge o los de
 * la partida guardada). Se juega sin vidas, como una práctica, y al cerrar lleva al nivel siguiente.
 */
function challengeSpecFor(track: Track, levels: Level[], index: number, picked: RoundItem[], resume?: SavedPlay): PlaySpec {
  const level = levels[index];
  const next = levels[index + 1];
  return {
    mode: 'practice',
    challenge: true,
    challengeOf: { trackId: track.id, levelId: level.id },
    title: `Desafío: ${level.title}`,
    color: track.color,
    items: picked.map((it) => ({
      exercise: it.exercise,
      key: it.key,
      trackId: track.id,
      levelId: it.levelId,
      syntax: track.syntax,
      difficulty: it.difficulty,
      hard: true,
      ...(it.levelId !== level.id ? { from: it.levelTitle } : {}),
    })),
    hearts: null,
    backHref: next ? hrefFor({ name: 'level', trackId: track.id, levelId: next.id }) : hrefFor({ name: 'track', trackId: track.id }),
    backLabel: next ? 'Siguiente nivel' : 'Volver al mapa',
    ...(resume ? { resume } : {}),
  };
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function LevelPlayer({ trackId, levelId, legendary = false }: { trackId: string; levelId: string; legendary?: boolean }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const levels = useMemo(() => (track ? allLevels(track) : []), [track]);
  const index = levels.findIndex((l) => l.id === levelId);
  const level = index >= 0 ? levels[index] : undefined;
  // Cada intento arma su ronda con el progreso de ese momento y la deja fija: al terminarla, el progreso cambia (sube
  // el dominio) y la partida, con su cierre, no debe moverse. «Seguir con la ronda N» pide un intento nuevo.
  const [attempt, setAttempt] = useState(0);
  // El desafío de la ronda limpia de este intento: se arma al aceptarlo, con el progreso que dejó la ronda.
  const [challenge, setChallenge] = useState<number | null>(null);
  const latest = useRef(progress);
  latest.current = progress;
  // Una partida de este nivel guardada a medias (core/resume.ts, #240): la primera ronda de la visita la retoma. La del
  // modo legendario solo la retoma el legendario, y la del nivel, solo el nivel.
  const [saved] = useState(() => {
    const play = loadSavedPlay();
    return play && kindOf(play) === (legendary ? 'legendary' : 'level') && play.trackId === trackId && play.levelId === levelId ? play : null;
  });

  const spec = useMemo<PlaySpec | null>(() => {
    if (!track || !level) return null;
    const p = latest.current;
    const next = levels[index + 1];
    const rec = p.levels[levelKey(track.id, level.id)];
    const round = legendary ? 1 : roundFor(p, track.id, level.id);
    const plan = buildRound(track, level.id, round, {
      levels: p.levels,
      review: p.review,
      ability: p.ability,
      today: dayOf(new Date()),
      // Otra mezcla cada vez que se juega: las veces jugado y el intento de esta visita.
      seed: roundSeed(track.id, level.id, rec?.completions ?? 0, attempt),
    });
    // Retomada, la partida trae sus propios ejercicios; si alguno ya no está en la pista, se empieza de nuevo.
    const byKey = catalogItems(track);
    const resumed = attempt === 0 && saved ? saved.items.map((it) => byKey.get(it.key)) : null;
    const resume = resumed && resumed.every((it): it is RoundItem => !!it) && saved ? { play: saved, items: resumed } : null;
    if (resume) plan.items = resume.items.map((it, i) => ({ ...it, review: !!resume.play.items[i].review }));
    const rating = abilityIn(p.ability, track.id).rating;
    const challengeSeed = roundSeed(track.id, level.id, rec?.completions ?? 0, attempt);
    const canChallenge = pickChallenge(track, level.id, p, plan.items.map((it) => it.key), challengeSeed).length > 0;
    const toItem = (it: (typeof plan.items)[number]): SessionItem => ({
      exercise: it.exercise,
      key: it.key,
      trackId: track.id,
      levelId: it.levelId,
      syntax: track.syntax,
      difficulty: it.difficulty,
      hard: isHard(rating, it.difficulty),
      ...(it.review ? { from: it.levelTitle } : {}),
    });
    const items = resume ? plan.items.map((it, i) => ({ ...toItem(it), hard: !!resume.play.items[i].hard })) : plan.items.map(toItem);
    const common = {
      title: level.title,
      color: track.color,
      backHref: hrefFor({ name: 'track', trackId: track.id }),
      backLabel: 'Volver al mapa',
      level: { trackId: track.id, levelId: level.id, boss: !!level.boss },
    };
    if (legendary) {
      // De memoria: solo los del nivel, sin repaso. Retomado, en el orden que traía.
      const own = resume ? items : shuffle(plan.items.filter((it) => !it.review).map(toItem));
      return {
        ...common,
        mode: 'legendary',
        items: own,
        ...(resume ? { resume: resume.play } : {}),
        hearts: LEGENDARY_HEARTS,
        intro: { trackName: track.name, glyph: track.glyph },
      };
    }
    return {
      ...common,
      mode: 'level',
      items,
      ...(resume ? { resume: resume.play } : {}),
      hearts: level.boss ? 4 : 3,
      lesson: { markdown: level.lesson, syntax: track.syntax, trackName: track.name, glyph: track.glyph, demo: level.demo },
      nextHref: next ? hrefFor({ name: 'level', trackId: track.id, levelId: next.id }) : undefined,
      nextLevelId: next?.id,
      round: {
        index: round,
        name: plan.name,
        reviews: plan.items.filter((it) => it.review).length,
        masteryBefore: masteryOf(rec),
        ...(next && !isCompleted(p, track.id, next.id) ? { nextTitle: next.title } : {}),
      },
      onNextRound: () => {
        setChallenge(null);
        setAttempt((a) => a + 1);
      },
      ...(canChallenge
        ? {
            onChallenge: () => setChallenge(attempt),
          }
        : {}),
    };
  }, [track, level, levels, index, legendary, attempt, saved]);

  const challengeSpec = useMemo<PlaySpec | null>(() => {
    if (challenge === null || !spec || !track || !level) return null;
    const p = latest.current;
    const picked = pickChallenge(track, level.id, p, spec.items.map((it) => it.key), `${track.id}/${level.id}/${challenge}`);
    return challengeSpecFor(track, levels, index, picked);
  }, [challenge, spec, track, level, levels, index]);

  // Aceptado el desafío, si quedó guardado (no lo guarda si otra pestaña tiene a medias la partida de otro nivel), la
  // barra pasa a su enlace sin cambiar de pantalla (replaceState no avisa a useRoute): así, recargar lo sigue
  // (ChallengeResume) en vez de abrir el nivel otra vez, y «Atrás» no vuelve a la ronda. El efecto del reproductor, que
  // lo guarda, corre antes que este. La pestaña también lo nombra.
  useEffect(() => {
    if (challenge === null || !track || !level) return;
    const play = loadSavedPlay();
    if (!play || kindOf(play) !== 'challenge' || play.trackId !== track.id || play.levelId !== level.id) return;
    window.history.replaceState(window.history.state, '', hrefFor({ name: 'challenge', trackId: track.id, levelId: level.id }));
    document.title = tabTitle(`Desafío: ${level.title} · ${track.name}`, currentDesign());
  }, [challenge, track, level]);

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">Cargando el nivel…</p>
        </div>
      </main>
    );
  }
  if (!summary || !spec || !level) {
    return (
      <main className="page narrow">
        <p>No encontré ese nivel.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
      </main>
    );
  }
  if (!isUnlocked(progress, summary, level.id)) {
    const previous = levels[index - 1];
    const tried = previous ? isCompleted(progress, trackId, previous.id) : false;
    return (
      <main className="page narrow">
        <p>
          Este nivel todavía está bloqueado:{' '}
          {tried ? `juega otra ronda de «${previous.title}» para abrirlo (una sin errores vale por dos).` : 'termina el anterior para abrirlo.'}
        </p>
        <a className="btn" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
      </main>
    );
  }
  if (level.exercises.length === 0) return <NewerApp title={level.title} trackId={trackId} />;
  if (legendary && !canGoLegendary(progress, trackId, level.id)) {
    return (
      <main className="page narrow">
        <h1>Modo legendario: {level.title}</h1>
        <p>El modo legendario se abre al terminar el nivel con 3 estrellas.</p>
        <div className="hero-actions">
          <a className="btn primary" href={hrefFor({ name: 'level', trackId, levelId: level.id })}>Jugar el nivel</a>
          <a className="btn ghost" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
        </div>
      </main>
    );
  }
  if (challengeSpec && challengeSpec.items.length > 0) {
    return <Player key={`desafio:${trackId}/${levelId}#${challenge}`} spec={challengeSpec} />;
  }
  // La clave reinicia la partida al cambiar de nivel o de intento (la ronda siguiente).
  return <Player key={`${legendary ? 'leyenda:' : ''}${trackId}/${levelId}#${attempt}`} spec={spec} />;
}

/**
 * El enlace del desafío (`#desafio-<pista>--<nivel>`): sigue el desafío de ese nivel que quedó a medias (#240). Sin uno,
 * no arma otro, porque el desafío se gana con una ronda limpia: dice que no hay uno a medias y lleva al nivel. Si su nivel
 * o uno de sus ejercicios ya no está en la pista, lo guardado se olvida.
 */
export function ChallengeResume({ trackId, levelId }: { trackId: string; levelId: string }) {
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const [saved] = useState(() => {
    const play = loadSavedPlay();
    return play && kindOf(play) === 'challenge' && play.trackId === trackId && play.levelId === levelId ? play : null;
  });
  const levels = useMemo(() => (track ? allLevels(track) : []), [track]);
  const index = levels.findIndex((l) => l.id === levelId);
  const spec = useMemo<PlaySpec | null>(() => {
    if (!track || !saved || index < 0) return null;
    const byKey = catalogItems(track);
    const items = saved.items.map((it) => byKey.get(it.key));
    return items.every((it): it is RoundItem => !!it) ? challengeSpecFor(track, levels, index, items, saved) : null;
  }, [track, saved, levels, index]);
  const stale = !!track && !!saved && !spec;
  useEffect(() => {
    if (stale && saved) clearSavedPlay(saved.id);
  }, [stale, saved]);

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">Cargando el desafío…</p>
        </div>
      </main>
    );
  }
  if (spec) return <Player key={`desafio:${saved?.id}`} spec={spec} />;
  const level = index >= 0 ? levels[index] : undefined;
  return (
    <main className="page narrow">
      <h1>{level ? `Desafío: ${level.title}` : 'Desafío'}</h1>
      <p>No hay un desafío a medias de este nivel. El desafío se ofrece al cerrar una ronda sin errores.</p>
      <div className="hero-actions">
        {level ? (
          <a className="btn primary" href={hrefFor({ name: 'level', trackId, levelId })}>Jugar el nivel</a>
        ) : null}
        <a className="btn ghost" href={summary ? hrefFor({ name: 'track', trackId }) : hrefFor({ name: 'home' })}>
          {summary ? 'Volver al mapa' : 'Volver al inicio'}
        </a>
      </div>
    </main>
  );
}

// Las sesiones que no son un nivel: el repaso del día, la práctica libre de una pista y la prueba para saltar un
// mundo. Cada una arma su lista de ejercicios y se la pasa al reproductor.

import { useEffect, useMemo, useState } from 'react';
import { allLevels, dayOf, isCompleted } from '../core/game';
import { dueExercises, exerciseKey } from '../core/review';
import type { Track } from '../core/types';
import { hrefFor, useFullTrack, useFullTracks, useGame, useTrack } from '../state';
import { Player, type SessionItem } from './Player';

const SESSION_SIZE = 10;

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function itemsOf(track: Track, levelIds?: Set<string>): SessionItem[] {
  return track.worlds.flatMap((w) =>
    w.levels
      .filter((l) => !levelIds || levelIds.has(l.id))
      .flatMap((l) => l.exercises.map((exercise) => ({ exercise, key: exerciseKey(track.id, l.id, exercise), trackId: track.id, levelId: l.id, syntax: track.syntax }))),
  );
}

function Loading({ text }: { text: string }) {
  return (
    <main className="page narrow">
      <p className="muted" role="status">{text}</p>
    </main>
  );
}

/** Un estado vacío. `action`, si está, es el paso para empezar y va primero; volver a Práctica queda detrás. */
function Nothing({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <div className="result-actions">
          {action && <a className="btn primary big" href={action.href}>{action.label}</a>}
          <a className={`btn ${action ? 'ghost' : 'primary big'}`} href={hrefFor({ name: 'dojo' })}>Volver a Práctica</a>
        </div>
      </div>
    </main>
  );
}

/** El repaso del día: lo que toca hoy, de todas las pistas, lo más atrasado primero. */
export function ReviewSession() {
  const { progress } = useGame();
  const today = dayOf(new Date());
  // Solo se cargan las pistas que tienen algo para hoy. Hasta que empieza el repaso, la lista sigue al progreso:
  // la fusión con el servidor, al abrir la app, puede traer lo que tocaba en otro dispositivo.
  const trackIds = [...new Set(Object.entries(progress.review ?? {}).filter(([, it]) => it.due <= today).map(([k]) => k.split('/')[0]))].sort();
  const tracks = useFullTracks(trackIds);
  const live = useMemo(() => {
    if (!tracks) return null;
    const syntaxOf = new Map(tracks.map((t) => [t.id, t.syntax]));
    return dueExercises(progress.review, tracks, today)
      .slice(0, SESSION_SIZE)
      .map((d) => ({ exercise: d.exercise, key: d.key, trackId: d.trackId, levelId: d.levelId, syntax: syntaxOf.get(d.trackId) ?? 'plain' }));
  }, [tracks, progress.review, today]);
  // Al empezar, la lista se fija: mientras se repasa, el progreso cambia y la sesión no debe moverse.
  const [session, setSession] = useState<SessionItem[] | null>(null);
  useEffect(() => {
    if (!session && live && live.length > 0) setSession(live);
  }, [session, live]);
  const items = session ?? live;

  if (!items) return <Loading text="Preparando el repaso…" />;
  if (items.length === 0) {
    return <Nothing title="Nada que repasar hoy" text="Lo que te cueste en un nivel vuelve aquí al día siguiente; lo que aciertes, cada vez más espaciado." />;
  }
  return (
    <Player
      key="repaso"
      spec={{
        mode: 'review',
        title: 'Repaso del día',
        color: 'var(--accent)',
        items,
        hearts: null,
        backHref: hrefFor({ name: 'dojo' }),
        backLabel: 'Volver a Práctica',
      }}
    />
  );
}

/** Práctica libre de una pista: diez ejercicios al azar de los niveles ya terminados, sin vidas. */
export function PracticeSession({ trackId }: { trackId: string }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const [round, setRound] = useState(0);
  const items = useMemo(() => {
    if (!track) return null;
    const done = new Set(allLevels(track).filter((l) => isCompleted(progress, track.id, l.id)).map((l) => l.id));
    return shuffle(itemsOf(track, done)).slice(0, SESSION_SIZE);
    // Una ronda nueva re-baraja; cambiar el progreso durante la ronda no.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, round]);

  if (summary && track === undefined) return <Loading text="Preparando la práctica…" />;
  if (!summary || !track || !items) return <Nothing title="No encontré esa pista" text="Elige otra desde Práctica." />;
  if (items.length === 0) {
    return (
      <Nothing
        title={`Todavía no hay nada para practicar en ${track.name}`}
        text={`Termina un nivel de ${track.name} y sus ejercicios aparecerán aquí.`}
        action={{ href: hrefFor({ name: 'track', trackId: track.id }), label: `Ir a ${track.name}` }}
      />
    );
  }
  return (
    <Player
      key={`practica-${trackId}-${round}`}
      spec={{
        mode: 'practice',
        title: `Práctica de ${track.name}`,
        color: track.color,
        items,
        hearts: null,
        backHref: hrefFor({ name: 'dojo' }),
        backLabel: 'Volver a Práctica',
        onAgain: () => setRound((r) => r + 1),
      }}
    />
  );
}

/** La prueba para saltar un mundo: su jefe, con dos vidas. Con a lo más un error, el mundo queda como sabido. */
export function PlacementSession({ trackId, worldIndex }: { trackId: string; worldIndex: number }) {
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const world = track?.worlds[worldIndex];
  const boss = world ? (world.levels.find((l) => l.boss) ?? world.levels[world.levels.length - 1]) : undefined;
  const items = useMemo(
    () => (track && boss ? boss.exercises.map((exercise) => ({ exercise, key: exerciseKey(track.id, boss.id, exercise), trackId: track.id, levelId: boss.id, syntax: track.syntax })) : null),
    [track, boss],
  );

  if (summary && track === undefined) return <Loading text="Preparando la prueba…" />;
  if (!summary || !track || !world || !items) {
    return (
      <Nothing
        title="No encontré ese mundo"
        text="Puede que el enlace esté mal: elige un mundo desde el mapa de la pista."
        action={summary ? { href: hrefFor({ name: 'track', trackId }), label: 'Ver el mapa' } : { href: hrefFor({ name: 'home' }), label: 'Volver al inicio' }}
      />
    );
  }
  return (
    <Player
      key={`prueba-${trackId}-${worldIndex}`}
      spec={{
        mode: 'placement',
        title: `Prueba para saltar «${world.title}»`,
        color: track.color,
        items,
        hearts: 2,
        backHref: hrefFor({ name: 'track', trackId }),
        backLabel: 'Volver al mapa',
        placement: { track: summary, worldIndex, worldTitle: world.title },
      }}
    />
  );
}

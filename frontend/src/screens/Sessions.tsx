// Las sesiones que no son un nivel: el repaso del día, repasar por adelantado, la práctica libre de una pista, la
// prueba para saltar un mundo y el reto del día. Cada una arma su lista de ejercicios y se la pasa al reproductor.
// Todas siguen la partida que quedó a medias (core/resume.ts, #240).

import { useEffect, useMemo, useState } from 'react';
import { dailyChallenge, dailyTrackIds, isDailyCodeDone, isDailyDone, type DailyChallenge } from '../core/daily';
import { abilityIn, isHard } from '../core/ability';
import { dayOf } from '../core/game';
import { catalogItems, difficultiesOf, pickPractice, QUICK_SIZE, SESSION_SIZE } from '../core/rounds';
import { clearSavedPlay, loadSavedPlay, reviewStillDue, type SavedKind, type SavedPlay } from '../core/resume';
import { AHEAD_SIZE, dueExercises, exerciseKey, upcomingExercises, type DueExercise } from '../core/review';
import { loadDailyShare } from '../core/storage';
import type { SyntaxId, Track } from '../core/types';
import { hrefFor, useFullTrack, useFullTracks, useGame, useTrack } from '../state';
import { Mascot, MascotSays, useMascotLine, type MascotMood } from '../ui/Mascot';
import { NewerApp } from '../ui/NewerApp';
import { ShareBox } from '../ui/Share';
import { DailyCodeInvite, Player, type SessionItem } from './Player';

/** La regla de repasar por adelantado, dicha igual en el repaso vacío y en Práctica. */
export const AHEAD_RULE = 'Si aciertas, el ejercicio vuelve en su fecha de siempre; si fallas, vuelve mañana.';

function Loading({ text }: { text: string }) {
  return (
    <main className="page narrow">
      <div className="loading-note">
        <Mascot mood="pensando" size={64} />
        <p className="muted" role="status">{text}</p>
      </div>
    </main>
  );
}

/**
 * Un estado vacío. `action`, si está, es el paso para empezar y va primero; volver a Práctica queda detrás. Arriba,
 * la mascota: con `line`, dice algo; si no, solo se la ve (pensando, por omisión).
 */
function Nothing({ title, text, action, note, mood = 'pensando', line }: {
  title: string;
  text: string;
  action?: { href: string; label: string };
  note?: string;
  mood?: MascotMood;
  line?: string;
}) {
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        {line ? <MascotSays mood={mood} line={line} /> : <div className="mascot-solo"><Mascot mood={mood} /></div>}
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        {note && <p className="muted small">{note}</p>}
        <div className="result-actions">
          {action && <a className="btn primary big" href={action.href}>{action.label}</a>}
          <a className={`btn ${action ? 'ghost' : 'primary big'}`} href={hrefFor({ name: 'dojo' })}>Volver a Práctica</a>
        </div>
      </div>
    </main>
  );
}

/** La partida a medias de hoy de esa sesión (core/resume.ts, #240), si la hay; la de otro día ya no es la que toca. */
function savedSession(kind: SavedKind, today: string): SavedPlay | null {
  const play = loadSavedPlay();
  return play && play.kind === kind && play.day === today ? play : null;
}

/**
 * Los ejercicios de una partida guardada, por su clave, con el resaltado de su pista y su dificultad (y la marca de
 * «Ejercicio difícil» que traía); null si alguno ya no está (la pista cambió): entonces se empieza de nuevo.
 */
function savedItems(play: SavedPlay, tracks: Track[]): SessionItem[] | null {
  const byKey = new Map(tracks.flatMap((t) => [...catalogItems(t)].map(([key, it]) => [key, { it, track: t }] as const)));
  const items = play.items.map(({ key, hard }): SessionItem | null => {
    const found = byKey.get(key);
    return found
      ? { exercise: found.it.exercise, key, trackId: found.track.id, levelId: found.it.levelId, syntax: found.track.syntax, difficulty: found.it.difficulty, ...(hard ? { hard } : {}) }
      : null;
  });
  return items.every((it): it is SessionItem => it !== null) ? items : null;
}

/** El repaso del día: lo que toca hoy, de todas las pistas, lo más atrasado primero. */
export function ReviewSession() {
  const { progress } = useGame();
  const today = dayOf(new Date());
  const emptyLine = useMascotLine('repasoVacio', today);
  // Un repaso de hoy que quedó a medias (la pestaña se recargó o se cerró) sigue donde iba, con su lista.
  const [saved] = useState(() => savedSession('review', today));
  // Solo se cargan las pistas que tienen algo para hoy (y las del repaso a medias). Hasta que empieza el repaso, la
  // lista sigue al progreso: la fusión con el servidor, al abrir la app, puede traer lo que tocaba en otro dispositivo.
  const dueTracks = Object.entries(progress.review ?? {}).filter(([, it]) => it.due <= today).map(([k]) => k.split('/')[0]);
  const trackIds = [...new Set([...dueTracks, ...(saved?.items.map((it) => it.key.split('/')[0]) ?? [])])].sort();
  const tracks = useFullTracks(trackIds);
  const live = useMemo(() => (tracks ? dueExercises(progress.review, tracks, today).slice(0, SESSION_SIZE).map(toItem(tracks)) : null), [tracks, progress.review, today]);
  // Ya repasado en otro dispositivo (sus ejercicios ya no vencen hoy), lo que quedó a medias no se sigue: se olvida.
  const due = !!saved && reviewStillDue(saved, progress.review, today);
  const [session, setSession] = useState<{ items: SessionItem[]; resume?: SavedPlay } | null>(null);
  useEffect(() => {
    if (!session && saved && !due) clearSavedPlay(saved.id);
  }, [session, saved, due]);
  const resumed = useMemo(() => (tracks && saved && due ? savedItems(saved, tracks) : null), [tracks, saved, due]);
  // Al empezar, la lista se fija: mientras se repasa, el progreso cambia y la sesión no debe moverse.
  const current = session ?? (resumed && saved && due ? { items: resumed, resume: saved } : live ? { items: live } : null);
  useEffect(() => {
    if (!session && current && current.items.length > 0) setSession(current);
  }, [session, current]);
  const items = current?.items ?? null;

  if (!items) return <Loading text="Preparando el repaso…" />;
  if (items.length === 0) {
    const ahead = Object.values(progress.review ?? {}).some((it) => it.due > today);
    return (
      <Nothing
        title="Nada que repasar hoy"
        mood="durmiendo"
        line={emptyLine}
        text="Lo que te cueste en un nivel vuelve aquí al día siguiente; lo que aciertes, cada vez más espaciado."
        action={ahead ? { href: hrefFor({ name: 'ahead' }), label: 'Repasar por adelantado' } : undefined}
        note={ahead ? AHEAD_RULE : undefined}
      />
    );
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
        ...(current?.resume ? { resume: current.resume } : {}),
      }}
    />
  );
}

/**
 * Un ejercicio del repaso como ejercicio de la sesión, con el resaltado de su pista y su dificultad (con ella, la
 * respuesta corrige la habilidad de la pista: core/ability.ts).
 */
function toItem(tracks: Track[]): (d: DueExercise) => SessionItem {
  const syntaxOf = new Map<string, SyntaxId>(tracks.map((t) => [t.id, t.syntax]));
  const difficulty = difficultiesOf(tracks);
  return (d) => ({ exercise: d.exercise, key: d.key, trackId: d.trackId, levelId: d.levelId, syntax: syntaxOf.get(d.trackId) ?? 'plain', difficulty: difficulty.get(d.key) });
}

/**
 * Repasar por adelantado: con el repaso de hoy vacío, los que vencen antes (core/review.ts, upcomingExercises). Se
 * cierra como una práctica: acertar no adelanta la caja y fallar la devuelve a la 1.
 */
export function AheadSession() {
  const { progress } = useGame();
  const today = dayOf(new Date());
  const emptyLine = useMascotLine('repasoVacio', `adelanto|${today}`);
  const review = progress.review ?? {};
  const dueToday = Object.values(review).some((it) => it.due <= today);
  // Lo de hoy que quedó a medias sigue donde iba, con su lista (#240). Como al empezar, solo si ya no queda repaso de
  // hoy: si la fusión con el servidor trajo algo que vence hoy, ese va primero.
  const [saved] = useState(() => savedSession('ahead', today));
  const trackIds = [
    ...new Set([...Object.entries(review).filter(([, it]) => it.due > today).map(([k]) => k.split('/')[0]), ...(saved?.items.map((it) => it.key.split('/')[0]) ?? [])]),
  ].sort();
  const tracks = useFullTracks(trackIds);
  const live = useMemo(() => (tracks ? upcomingExercises(progress.review, tracks, today, AHEAD_SIZE).map(toItem(tracks)) : null), [tracks, progress.review, today]);
  const resumed = useMemo(() => (tracks && saved ? savedItems(saved, tracks) : null), [tracks, saved]);
  // Uno de sus ejercicios ya no está (el contenido cambió): lo que quedó a medias no se puede seguir, se olvida.
  useEffect(() => {
    if (tracks && saved && !resumed) clearSavedPlay(saved.id);
  }, [tracks, saved, resumed]);
  // Como en el repaso, la lista se fija al empezar: lo que se falla mientras se juega no debe moverla.
  const [session, setSession] = useState<{ items: SessionItem[]; resume?: SavedPlay } | null>(null);
  const current = session ?? (dueToday ? null : resumed && saved ? { items: resumed, resume: saved } : live ? { items: live } : null);
  useEffect(() => {
    if (!session && current && current.items.length > 0) setSession(current);
  }, [session, current]);

  if (!session && dueToday) {
    return (
      <Nothing
        title="Primero, el repaso de hoy"
        text="Repasar por adelantado es para cuando ya no queda nada que repasar hoy."
        action={{ href: hrefFor({ name: 'review' }), label: 'Repasar ahora' }}
      />
    );
  }
  const items = current?.items ?? null;
  if (!items) return <Loading text="Preparando el repaso…" />;
  if (items.length === 0) {
    return (
      <Nothing
        title="No hay nada para repasar por adelantado"
        mood="durmiendo"
        line={emptyLine}
        text="Lo que te cueste en un nivel entra al repaso. Cuando tengas ejercicios esperando su día, podrás adelantarlos aquí."
      />
    );
  }
  return (
    <Player
      key="adelantado"
      spec={{
        mode: 'ahead',
        title: 'Repaso por adelantado',
        color: 'var(--accent)',
        items,
        hearts: null,
        backHref: hrefFor({ name: 'dojo' }),
        backLabel: 'Volver a Práctica',
        ...(current?.resume ? { resume: current.resume } : {}),
      }}
    />
  );
}

/** Las partes del reto del día como ejercicios de la sesión: Vim, el texto y la pista, en ese orden. */
function dailyItems(c: DailyChallenge): SessionItem[] {
  return [c.vim, c.typing, c.track].flatMap((p) => (p ? [{ exercise: p.exercise, key: p.key, trackId: p.trackId, levelId: p.levelId, syntax: p.syntax }] : []));
}

/** Si la partida guardada trae justo esos ejercicios, en ese orden. */
function sameKeys(items: SessionItem[], play: SavedPlay): boolean {
  return items.length === play.items.length && items.every((it, i) => it.key === play.items[i].key);
}

/** El reto del día: carga sus tres pistas, lo arma y lo fija al empezar. Si hoy ya se hizo, lo dice. */
export function DailySession() {
  const { progress, tracks: summaries } = useGame();
  const today = dayOf(new Date());
  const ids = summaries.map((t) => t.id).join(',');
  const tracks = useFullTracks(dailyTrackIds(today, ids.split(',')));
  const done = isDailyDone(progress, today);
  // Solo cuentan los niveles (lo jugado antes de hoy): ganar XP o cambiar la meta no rearma el reto.
  const live = useMemo(
    () => (tracks ? dailyChallenge(progress, today, ids.split(','), tracks) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, progress.levels, today, ids],
  );
  // El reto de hoy que quedó a medias sigue donde iba, si es el mismo reto (las mismas partes, en el mismo orden).
  const [saved] = useState(() => savedSession('daily', today));
  const resume = live && saved && sameKeys(dailyItems(live), saved) ? saved : undefined;
  // Ya hecho (en otra pestaña o en otro dispositivo), lo que quedó a medias no se puede seguir: se olvida.
  useEffect(() => {
    if (done && saved) clearSavedPlay(saved.id);
  }, [done, saved]);
  // Al empezar, el reto se fija: al terminarlo, el progreso dice que hoy ya se hizo y la sesión no debe cambiar.
  const [session, setSession] = useState<{ challenge: DailyChallenge; resume?: SavedPlay } | null>(null);
  const current = session ?? (done || !live ? null : { challenge: live, ...(resume ? { resume } : {}) });
  useEffect(() => {
    if (!session && current && dailyItems(current.challenge).length > 0) setSession(current);
  }, [session, current]);
  const challenge = current?.challenge ?? null;
  const items = useMemo(() => (challenge ? dailyItems(challenge) : null), [challenge]);

  if (!challenge && done) return <DailyDone today={today} />;
  if (!challenge || !items) return <Loading text="Preparando el reto del día…" />;
  if (items.length === 0) return <Nothing title="Hoy no hay reto" text="No encontré el contenido para armarlo. Prueba más tarde." />;
  return (
    <Player
      key={`reto-${challenge.day}`}
      spec={{
        mode: 'daily',
        title: 'Reto del día',
        color: 'var(--accent)',
        items,
        hearts: null,
        backHref: hrefFor({ name: 'home' }),
        backLabel: 'Volver al inicio',
        daily: challenge,
        ...(current?.resume ? { resume: current.resume } : {}),
      }}
    />
  );
}

/** El reto de hoy ya se hizo: el resultado guardado en este dispositivo, si está, para volver a copiarlo. */
function DailyDone({ today }: { today: string }) {
  const { progress } = useGame();
  const share = loadDailyShare(today);
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        <p className="eyebrow">Reto del día</p>
        <h1>Ya hiciste el reto de hoy</h1>
        <p className="muted">Mañana hay otro. Mientras, puedes repasar o practicar lo que quieras.</p>
        {share && <ShareBox text={share} />}
        {!isDailyCodeDone(progress, today) && <DailyCodeInvite />}
        <div className="result-actions">
          <a className="btn primary big" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
          <a className="btn ghost" href={hrefFor({ name: 'dojo' })}>Ir a Práctica</a>
        </div>
      </div>
    </main>
  );
}

/**
 * Práctica libre de una pista, sin vidas: diez ejercicios de los niveles ya jugados, elegidos a tu medida (los que
 * quedan en el borde de lo que sabes, con lo que vence en el repaso primero: core/rounds.ts, pickPractice). Con
 * `worldIndex`, la de un mundo: la que abre su nodo en el mapa (la «práctica en el camino» de Duolingo), solo con lo
 * jugado en ese mundo. Con `levelId`, el repaso rápido de un nivel terminado: QUICK_SIZE ejercicios de ese nivel. Las
 * dos vuelven al mapa. La que quedó a medias (en ese mismo lugar) sigue donde iba, con su lista (#240).
 */
export function PracticeSession({ trackId, worldIndex, levelId }: { trackId: string; worldIndex?: number; levelId?: string }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const world = worldIndex === undefined ? undefined : track?.worlds[worldIndex];
  const level = levelId === undefined ? undefined : track?.worlds.flatMap((w) => w.levels).find((l) => l.id === levelId);
  const missing = (worldIndex !== undefined && !world) || (levelId !== undefined && !level);
  const [round, setRound] = useState(0);
  const [saved] = useState(() => {
    const play = loadSavedPlay();
    return play && play.kind === 'practice' && play.trackId === trackId && play.worldIndex === worldIndex && play.levelId === levelId ? play : null;
  });
  // La primera ronda de la visita retoma la guardada, si sus ejercicios siguen en la pista; «Otra ronda» arma otra.
  const resumed = useMemo(() => (track && !missing && saved && round === 0 ? savedItems(saved, [track]) : null), [track, missing, saved, round]);
  // Su mundo o su nivel ya no está, o uno de sus ejercicios cambió: lo que quedó a medias no se puede seguir, se olvida.
  useEffect(() => {
    if (track && saved && round === 0 && !resumed) clearSavedPlay(saved.id);
  }, [track, saved, round, resumed]);
  const items = useMemo(() => {
    if (!track || missing) return null;
    if (resumed) return resumed;
    const today = dayOf(new Date());
    const rating = abilityIn(progress.ability, track.id).rating;
    // La semilla cambia con cada ronda y con lo respondido: otra ronda trae otra mezcla.
    const answers = abilityIn(progress.ability, track.id).answers;
    const seed = level ? `repaso-rapido/${track.id}--${level.id}/${today}/${round}/${answers}` : `practica/${track.id}${world ? `--${worldIndex}` : ''}/${today}/${round}/${answers}`;
    const only = level ? [level.id] : world?.levels.map((l) => l.id);
    return pickPractice(track, { levels: progress.levels, ability: progress.ability, review: progress.review, today, only }, level ? QUICK_SIZE : SESSION_SIZE, seed).map(
      (it): SessionItem => ({
        exercise: it.exercise,
        key: it.key,
        trackId: track.id,
        levelId: it.levelId,
        syntax: track.syntax,
        difficulty: it.difficulty,
        hard: isHard(rating, it.difficulty),
      }),
    );
    // Una ronda nueva arma otra; cambiar el progreso durante la ronda no.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, world, level, round, resumed]);

  if (summary && track === undefined) return <Loading text="Preparando la práctica…" />;
  if (summary && track && missing) {
    return (
      <Nothing
        title={level === undefined && levelId !== undefined ? 'No encontré ese nivel' : 'No encontré ese mundo'}
        text={levelId !== undefined ? 'Puede que el enlace esté mal: elige un nivel desde el mapa de la pista.' : 'Puede que el enlace esté mal: elige un mundo desde el mapa de la pista.'}
        action={{ href: hrefFor({ name: 'track', trackId }), label: 'Ver el mapa' }}
      />
    );
  }
  if (!summary || !track || !items) return <Nothing title="No encontré esa pista" text="Elige otra desde Práctica." />;
  const map = hrefFor({ name: 'track', trackId: track.id });
  if (items.length === 0) {
    if (level) {
      return (
        <Nothing
          title={`Todavía no jugaste «${level.title}»`}
          text="Su repaso rápido se abre al terminarlo: juégalo primero."
          action={{ href: hrefFor({ name: 'level', trackId: track.id, levelId: level.id }), label: 'Jugar el nivel' }}
        />
      );
    }
    return world ? (
      <Nothing
        title={`Todavía no hay nada para practicar en «${world.title}»`}
        text="Juega un nivel de este mundo y sus ejercicios aparecerán aquí."
        action={{ href: map, label: 'Ver el mapa' }}
      />
    ) : (
      <Nothing
        title={`Todavía no hay nada para practicar en ${track.name}`}
        text={`Termina un nivel de ${track.name} y sus ejercicios aparecerán aquí.`}
        action={{ href: map, label: `Ir a ${track.name}` }}
      />
    );
  }
  return (
    <Player
      key={`practica-${trackId}-${worldIndex ?? ''}-${levelId ?? ''}-${round}`}
      spec={{
        mode: 'practice',
        title: level ? `Repaso rápido de «${level.title}»` : world ? `Práctica de «${world.title}»` : `Práctica de ${track.name}`,
        color: track.color,
        items,
        hearts: null,
        // La de un mundo y el repaso de un nivel se abren desde el mapa y vuelven a él; la de la pista, desde Práctica.
        backHref: world || level ? map : hrefFor({ name: 'dojo' }),
        backLabel: world || level ? 'Volver al mapa' : 'Volver a Práctica',
        onAgain: () => setRound((r) => r + 1),
        practice: { trackId: track.id, ...(worldIndex !== undefined ? { worldIndex } : {}), ...(levelId !== undefined ? { levelId } : {}) },
        ...(resumed && saved ? { resume: saved } : {}),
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
  // La prueba de este mundo que quedó a medias sigue donde iba, con sus vidas y sus errores (#240): recargar no da otra
  // vuelta. Si el jefe cambió (otros ejercicios), empieza de nuevo.
  const [saved] = useState(() => {
    const play = loadSavedPlay();
    return play && play.kind === 'placement' && play.trackId === trackId && play.worldIndex === worldIndex ? play : null;
  });
  const resume = items && saved && sameKeys(items, saved) ? saved : undefined;
  // El jefe cambió: lo que quedó a medias ya no se puede seguir, se olvida.
  useEffect(() => {
    if (items && saved && !sameKeys(items, saved)) clearSavedPlay(saved.id);
  }, [items, saved]);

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
  if (items.length === 0) return <NewerApp title={`Prueba para saltar «${world.title}»`} trackId={trackId} />;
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
        ...(resume ? { resume } : {}),
      }}
    />
  );
}

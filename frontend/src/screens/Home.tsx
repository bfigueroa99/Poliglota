// El inicio: la mascota que te recibe, por dónde seguir (la tarjeta del nivel que viene y el repaso), cómo vas hoy, el
// reto del día y las misiones lado a lado, las pistas en curso, el camino recomendado para hacerlas todas y, al final,
// todas las pistas agrupadas por área.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { groupByArea } from '../content/areas';
import { pathStages } from '../content/path';
import { canGoLegendary, currentStreak, dailyXp, dayOf, isCompleted, nextLevel, playerLevel, setDailyGoal, trackStats } from '../core/game';
import { isDailyDone } from '../core/daily';
import { puzzleProgress, workshopProgress } from '../core/unlocks';
import { clearSavedPlay, kindOf, loadSavedPlay, reviewStillDue, touchesSavedPlay, type SavedPlay } from '../core/resume';
import type { LevelSummary, TrackSummary } from '../core/types';
import { useDevice } from '../pwa/device';
import { hrefFor, useGame } from '../state';
import { useDesign } from '../themes';
import { useHeroGround } from '../ui/ascii';
import { Bolt, Flame, FreeNote, ProgressBar, Ring, TrackBadge } from '../ui/common';
import { focusSection } from '../ui/focus';
import { Glyph } from '../ui/Icons';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { StreakGoalStat } from '../ui/StreakGoal';
import { StreakRepairStat } from '../ui/StreakRepair';
import { plural } from '../ui/plural';
import { DailyCard } from './DailyCard';
import { RoadmapCard } from './RoadmapCard';
import { QuestsCard } from '../ui/Quests';

export function Home() {
  const { progress, tracks, online, checking, lastAccount } = useGame();
  const { offline } = useDevice();
  const now = new Date();
  const lvl = playerLevel(progress.xp);
  const streak = currentStreak(progress, now);
  const today = dailyXp(progress, now);
  const goal = progress.dailyGoal;
  const lastTrack = tracks.find((t) => t.id === progress.lastTrack) ?? tracks[0];
  const resume = lastTrack ? nextLevel(progress, lastTrack) : undefined;
  const fresh = Object.keys(progress.levels).length === 0;
  const due = Object.values(progress.review ?? {}).filter((it) => it.due <= dayOf(now)).length;
  const welcome = fresh && !progress.onboarded;
  const protectors = progress.freezes ?? 0;
  const welcomeLine = useMascotLine('bienvenida', dayOf(now));
  // Quien ya juega también tiene a la mascota: lo recibe con una frase del día y celebra la meta cumplida.
  const greetLine = useMascotLine('saludo', dayOf(now));
  const goalMet = today >= goal;
  // El fondo de caracteres de la portada (ui/ascii.ts): sin WebGL2, la portada de siempre.
  const design = useDesign();
  const heroRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const groundDrawing = useHeroGround(design === 'terminal' ? null : welcome ? 'welcome' : 'back', { hero: heroRef, copy: copyRef, title: titleRef });
  const heading = fresh ? 'Aprende a programar jugando' : '¡Sigamos!';
  // Una partida que quedó a medias (la pestaña se recargó o se cerró): va primero (#240). La de un nivel, si su pista
  // sigue; la legendaria, si además el nivel sigue con sus 3 estrellas; la de un desafío, si su nivel sigue en la pista;
  // la de una prueba, si su mundo sigue y todavía no está terminado; la de una práctica, si su pista (y su mundo o su
  // nivel) sigue; la del repaso o del reto, si es de hoy (y el reto no se terminó en otra parte); la de repasar por
  // adelantado, si es de hoy y no hay repaso de hoy, que va primero.
  const [saved, setSaved] = useState<SavedPlay | null>(() => loadSavedPlay());
  const savedTrack = saved && saved.trackId !== undefined ? tracks.find((t) => t.id === saved.trackId) : undefined;
  // Una prueba cuyo mundo ya no está, o ya se terminó (en otra pestaña o en otro dispositivo), no tiene qué saltar.
  const staleTest =
    !!saved && kindOf(saved) === 'placement' && !!savedTrack && !placementOpen(saved, savedTrack, (levelId) => isCompleted(progress, savedTrack.id, levelId));
  // Un desafío cuyo nivel ya no está en la pista no se puede seguir. Se borra: como no lo pisa una práctica, si no,
  // ocuparía el lugar hasta vencer.
  const staleChallenge =
    !!saved && kindOf(saved) === 'challenge' && !!savedTrack && !savedTrack.worlds.some((w) => w.levels.some((l) => l.id === saved.levelId));
  useEffect(() => {
    if (saved && (staleTest || staleChallenge)) clearSavedPlay(saved.id);
  }, [saved, staleTest, staleChallenge]);
  const offered =
    saved && !welcome
      ? kindOf(saved) === 'level'
        ? !!savedTrack
        : kindOf(saved) === 'legendary'
          ? !!savedTrack && canGoLegendary(progress, savedTrack.id, saved.levelId ?? '')
        : kindOf(saved) === 'challenge'
          ? !!savedTrack && !staleChallenge
        : kindOf(saved) === 'placement'
          ? !!savedTrack && !staleTest
        : kindOf(saved) === 'practice'
          ? !!savedTrack && practiceOpen(saved, savedTrack)
        : kindOf(saved) === 'review'
          ? reviewStillDue(saved, progress.review, dayOf(now))
        : kindOf(saved) === 'ahead'
          ? saved.day === dayOf(now) && !Object.values(progress.review ?? {}).some((it) => it.due <= dayOf(now))
          : saved.day === dayOf(now) && !isDailyDone(progress, saved.day)
      : false;
  const [discarded, setDiscarded] = useState(false);
  // Otra pestaña puede guardarla, terminarla o descartarla: la tarjeta la sigue.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (touchesSavedPlay(e)) setSaved(loadSavedPlay());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <main className="page home-page">
      {/* Sin servidor, la app sola es lo normal: solo se avisa a quien tenía la sesión iniciada en este navegador,
          que si no creería que lo que juega ya está en su cuenta. Si es el dispositivo el que no tiene red, lo dice
          ui/DeviceNotice.tsx. */}
      {!checking && !online && !offline && lastAccount && (
        <p className="banner offline" role="status">
          Sin conexión con el servidor: lo que juegues queda en este navegador y se suma a la cuenta de {lastAccount} la
          próxima vez que abras la app con conexión (o al volver a entrar, si la sesión venció).
        </p>
      )}
      <section
        ref={heroRef}
        className={`${welcome ? 'hero hero-solo hero-welcome' : 'hero hero-back'}${groundDrawing ? ' ascii-ground' : ''}`}
      >
        <div className="hero-text" ref={copyRef}>
          {/* El titular de la bienvenida se descifra pasando por otros alfabetos (ui/ascii.ts), y eso reescribe su texto
              en el DOM: va en un span propio, con el texto como key, para que React nunca escriba sobre lo que el kit
              cambió. */}
          <h1>
            <span key={heading} ref={titleRef}>{heading}</span>
          </h1>
          <p className="muted">
            {fresh
              ? 'Lee una lección corta y supera sus retos. Cada nivel te da XP y estrellas; cada día que juegas suma a tu racha.'
              : `Rango ${lvl.level} · ${lvl.title}. ${goalMet ? 'Ya cumpliste la meta de hoy: todo lo demás es extra.' : `Te faltan ${goal - today} XP para la meta de hoy.`}`}
          </p>
          {welcome && <StartButton />}
          {/* No en la bienvenida: su héroe tiene otro estilo y otra medida (ver portada.e2e.ts). Quien vuelve al nivel
              por su enlace la sigue igual. */}
          {saved && offered && (
            <SavedPlayCard
              play={saved}
              {...(savedTrack ? { track: savedTrack } : {})}
              onDiscard={() => {
                clearSavedPlay(saved.id);
                setSaved(null);
                setDiscarded(true);
              }}
            />
          )}
          {discarded && <DiscardedNote />}
          {/* Si la partida a medias es del nivel que viene, «Continuar» la repetiría: basta con la de la partida (no la de su
              repaso rápido, que es otra cosa). */}
          {resume && lastTrack && !welcome && !(offered && !!saved && kindOf(saved) === 'level' && saved.trackId === lastTrack.id && saved.levelId === resume.id) && (
            <ResumeCard track={lastTrack} level={resume} primary={due === 0 && !offered} />
          )}
          {/* Con el repaso de hoy a medias, la tarjeta ya lleva a él. */}
          {due > 0 && !(offered && saved?.kind === 'review') && (
            <div className="hero-actions">
              <a className="btn primary big" href={hrefFor({ name: 'review' })}>
                Repasar: {plural(due, 'ejercicio')}
              </a>
            </div>
          )}
          {protectors > 0 && (
            <p className="muted small">
              Tienes {plural(protectors, 'protector', 'protectores')} de racha: {protectors === 1 ? 'cubre' : 'cada uno cubre'} un día sin jugar.
            </p>
          )}
        </div>
        {/* La primera vez se presenta la mascota puesta; la frase cambia con el día. */}
        {welcome && <MascotSays className="hero-mascot" mood="contento" size={124} line={welcomeLine} />}
        {/* La primera vez, tres contadores en cero llegaban antes que el primer paso: se muestran desde que se juega. */}
        {!welcome && (
          <div className="hero-side">
          <MascotSays className="hero-mascot" mood={goalMet ? 'celebrando' : 'contento'} size={88} line={greetLine} />
          <div className="hero-stats">
            <div className="stat">
              <Ring value={today} max={goal} size={72} stroke={7}>
                <Bolt />
              </Ring>
              <span><strong>{today}/{goal}</strong><br /><span className="muted small">XP de hoy</span></span>
            </div>
            <div className="stat">
              <span className={`streak-badge ${streak > 0 ? 'lit' : ''}`}><Flame lit={streak > 0} /></span>
              <span><strong>{plural(streak, 'día')}</strong><br /><span className="muted small">de racha</span></span>
            </div>
            <div className="stat wide">
              <span className="lvl-badge" aria-hidden="true">{lvl.level}</span>
              <span className="grow">
                <strong>Rango {lvl.level}: {lvl.title}</strong> <span className="muted small">· {progress.xp} XP</span>
                <ProgressBar value={lvl.into} max={lvl.needed} label="XP para el siguiente rango" valueText={`${lvl.into} de ${lvl.needed} XP`} />
              </span>
            </div>
            {/* Recuperar la racha va antes que la meta: dura solo hoy. */}
            <StreakRepairStat />
            <StreakGoalStat />
          </div>
          </div>
        )}
      </section>

      {/* El reto del día y las misiones no van en la bienvenida: el primer paso de alguien nuevo es su primera lección.
          En una pantalla ancha van lado a lado: son lo de hoy, y así la lista de pistas sube. */}
      {!welcome && (
        <div className="home-today">
          <DailyCard />
          <QuestsCard />
        </div>
      )}
      {/* Lo que ya empezaste, y después el camino para hacerlas todas. */}
      {!welcome && <InProgress except={lastTrack?.id} />}
      {!welcome && <RoadmapCard />}
      {!welcome && <Sections />}
      {welcome ? <Welcome /> : <TrackGrid />}
      {/* En la bienvenida van al final: primero, la primera lección. */}
      {welcome && <Sections />}
      {tracks.length > 0 && tracks.every((t) => t.worlds.every((w) => w.levels.every((l) => isCompleted(progress, t.id, l.id)))) && (
        <p className="banner goal"><Glyph name="globe" /> Terminaste todas las pistas. Eres oficialmente políglota.</p>
      )}
    </main>
  );
}

/**
 * La partida que quedó a medias: en qué nivel, desafío, práctica o prueba (o si es el repaso o el reto del día) y cuánto llevaba. «Seguir la
 * partida» vuelve al mismo ejercicio, con las mismas vidas y el mismo combo; «Descartar» la olvida (el nivel queda como
 * estaba antes de empezarla, y el repaso y el reto, por hacer).
 */
function SavedPlayCard({ play, track, onDiscard }: { play: SavedPlay; track?: TrackSummary; onDiscard: () => void }) {
  const total = play.items.length;
  const kind = kindOf(play);
  const href =
    kind === 'review'
      ? hrefFor({ name: 'review' })
      : kind === 'ahead'
        ? hrefFor({ name: 'ahead' })
      : kind === 'practice'
        ? play.levelId !== undefined
          ? hrefFor({ name: 'quick', trackId: play.trackId ?? '', levelId: play.levelId })
          : hrefFor({ name: 'practice', trackId: play.trackId ?? '', ...(play.worldIndex !== undefined ? { worldIndex: play.worldIndex } : {}) })
      : kind === 'daily'
        ? hrefFor({ name: 'daily' })
        : kind === 'legendary'
          ? hrefFor({ name: 'legendary', trackId: play.trackId ?? '', levelId: play.levelId ?? '' })
        : kind === 'challenge'
          ? hrefFor({ name: 'challenge', trackId: play.trackId ?? '', levelId: play.levelId ?? '' })
        : kind === 'placement'
          ? hrefFor({ name: 'placement', trackId: play.trackId ?? '', worldIndex: play.worldIndex ?? 0 })
          : hrefFor({ name: 'level', trackId: play.trackId ?? '', levelId: play.levelId ?? '' });
  const color = track?.color ?? 'var(--accent)';
  // El legendario lo dice: el mismo nivel también puede estar a medias en su partida normal.
  const title = kind === 'legendary' ? `Modo legendario: ${play.title}` : play.title;
  return (
    <div className={`resume-card saved-play${track ? '' : ' no-badge'}`} style={{ '--track': color } as CSSProperties}>
      {track && <TrackBadge track={track} size={52} />}
      <div className="resume-body">
        <p className="resume-where">Partida a medias{track ? ` · ${track.name}` : ''}</p>
        <p className="resume-level">{title}</p>
        <ProgressBar value={play.solved} max={total} color={color} label={`Avance de la partida de «${title}»`} valueText={`${play.solved} de ${total} ejercicios`} />
      </div>
      <div className="resume-actions">
        <a className="btn big primary" href={href}>
          Seguir la partida <span className="sr-only">de «{title}»</span>
        </a>
        <button className="btn ghost" type="button" onClick={onDiscard}>
          Descartar <span className="sr-only">la partida de «{title}»</span>
        </button>
      </div>
    </div>
  );
}

/** Si el mundo de la prueba guardada sigue en la pista y le queda algún nivel por terminar. */
function placementOpen(play: SavedPlay, track: TrackSummary, completed: (levelId: string) => boolean): boolean {
  const world = play.worldIndex === undefined ? undefined : track.worlds[play.worldIndex];
  return !!world && !world.levels.every((l) => completed(l.id));
}

/** Si el lugar de la práctica guardada sigue en la pista: su mundo o su nivel, si es la de uno de ellos. */
function practiceOpen(play: SavedPlay, track: TrackSummary): boolean {
  if (play.worldIndex !== undefined) return play.worldIndex < track.worlds.length;
  if (play.levelId !== undefined) return track.worlds.some((w) => w.levels.some((l) => l.id === play.levelId));
  return true;
}

/** Tras descartar, el foco va a este aviso: el botón que lo tenía ya no está. */
function DiscardedNote() {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} className="muted small" role="status" tabIndex={-1}>
      Descartaste la partida a medias.
    </p>
  );
}

/**
 * Por dónde seguir: la pista del último nivel jugado, el mundo y el nivel que vienen y cuánto lleva de la pista. El
 * botón dice «Continuar» y, para el lector de pantalla, con qué nivel (el título ya está arriba, a la vista). Es el
 * principal salvo que haya repaso pendiente, que va primero.
 */
function ResumeCard({ track, level, primary }: { track: TrackSummary; level: LevelSummary; primary: boolean }) {
  const { progress } = useGame();
  const s = trackStats(progress, track);
  const world = track.worlds.findIndex((w) => w.levels.some((l) => l.id === level.id));
  return (
    <div className="resume-card" style={{ '--track': track.color } as CSSProperties}>
      <TrackBadge track={track} size={52} />
      <div className="resume-body">
        <p className="resume-where">
          {track.name}
          {world >= 0 && <> · Mundo {world + 1}: {track.worlds[world].title}</>}
        </p>
        <p className="resume-level">{level.title}</p>
        <ProgressBar value={s.done} max={s.total} color={track.color} label={`Avance en ${track.name}`} valueText={`${s.done} de ${s.total} niveles`} />
      </div>
      <a className={`btn big ${primary ? 'primary' : 'ghost'}`} href={hrefFor({ name: 'level', trackId: track.id, levelId: level.id })}>
        {/* Con comillas: los títulos de los jefes ya llevan dos puntos («Jefe: el primer día»). */}
        Continuar{' '}
        <span className="sr-only">con «{level.title}»</span>
      </a>
    </div>
  );
}

/**
 * Las otras pistas empezadas y sin terminar, de la jugada más hace poco a la más antigua (hasta tres): lo que ya se
 * eligió, arriba de la lista de todas. La del último nivel jugado no se repite: es la de la tarjeta para seguir.
 */
function InProgress({ except }: { except?: string }) {
  const { progress, tracks } = useGame();
  const lastPlayed = (t: TrackSummary) =>
    t.worlds
      .flatMap((w) => w.levels)
      .map((l) => progress.levels[`${t.id}/${l.id}`]?.lastAt ?? '')
      .reduce((a, b) => (b > a ? b : a), '');
  const started = tracks
    .filter((t) => t.id !== except)
    .map((t) => ({ t, s: trackStats(progress, t), at: lastPlayed(t) }))
    .filter(({ s }) => s.done > 0 && s.done < s.total)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, 3);
  if (started.length === 0) return null;
  return (
    <section className="in-progress" aria-labelledby="en-curso">
      <h2 className="section-title" id="en-curso">En curso</h2>
      <div className="in-progress-grid">
        {started.map(({ t, s }) => (
          <a key={t.id} className="track-card progress-card" href={hrefFor({ name: 'track', trackId: t.id })} style={{ '--track': t.color } as CSSProperties}>
            <TrackBadge track={t} size={40} />
            <span className="progress-card-body">
              <span className="track-card-title">{t.name}</span>
              <span className="muted small">
                Sigue: {nextLevel(progress, t).title}
              </span>
              <ProgressBar value={s.done} max={s.total} color={t.color} label={`Avance en ${t.name}`} valueText={`${s.done} de ${s.total} niveles`} />
              <span className="muted small">
                {s.done} de {plural(s.total, 'nivel', 'niveles')} · {s.stars} ★
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** Las pistas con su avance, agrupadas por área. */
function TrackGrid() {
  const { progress, tracks } = useGame();
  const card = (t: TrackSummary) => {
    const s = trackStats(progress, t);
    const started = s.done > 0;
    const finished = s.done === s.total;
    return (
      <a key={t.id} className="track-card" href={hrefFor({ name: 'track', trackId: t.id })} style={{ '--track': t.color } as CSSProperties}>
        <TrackBadge track={t} size={38} />
        <span className="track-card-body">
          <span className="track-card-title">
            {t.name}
            {finished ? <span className="pill done">Terminada</span> : started ? <span className="pill">{Math.round((s.done / s.total) * 100)} %</span> : null}
          </span>
          <span className="muted small track-tagline">{t.tagline}</span>
          <ProgressBar value={s.done} max={s.total} color={t.color} label={`Avance en ${t.name}`} />
          {/* Empezada, las estrellas reemplazan a los mundos: la línea cabe en la tarjeta angosta. */}
          <span className="muted small">
            {plural(s.total, 'nivel', 'niveles')} · {started ? `${s.stars} ★` : plural(t.worlds.length, 'mundo')}
          </span>
        </span>
      </a>
    );
  };
  return (
    <section aria-labelledby="pistas">
      <h2 className="section-title" id="pistas">Pistas</h2>
      {groupByArea(tracks).map((group) => (
        <AreaSection key={group.area} id={`area-${group.area}`} title={group.title}>
          {group.tracks.map(card)}
        </AreaSection>
      ))}
    </section>
  );
}

/**
 * Las secciones que no son una pista. Es la única entrada a ellas además del camino (no hay menú), así que va antes de la
 * lista de pistas, que es larga.
 */
function Sections() {
  const { progress, tracks } = useGame();
  const puzzles = puzzleProgress(progress, tracks);
  const workshops = workshopProgress(progress, tracks);
  return (
    <section className="area" aria-labelledby="secciones">
      <h2 className="section-title" id="secciones">Práctica, puzzles, talleres y ranking</h2>
      <div className="track-grid">
        <a className="track-card dojo-card" href={hrefFor({ name: 'dojo' })}>
          <span className="track-badge" style={{ '--track': 'var(--neon-cyan)' } as CSSProperties} aria-hidden><Glyph name="keyboard" size={24} /></span>
          <span className="track-card-body">
            <span className="track-card-title">Práctica</span>
            <span className="muted small">El repaso del día, práctica por pista, Vim y mecanografía libres, y JavaScript que corre de verdad.</span>
          </span>
        </a>
        <a className="track-card puzzles-card" href={hrefFor({ name: 'puzzles' })}>
          <span className="track-badge" style={{ '--track': 'var(--neon-magenta)' } as CSSProperties} aria-hidden><Glyph name="puzzle" size={24} /></span>
          <span className="track-card-body">
            <span className="track-card-title">Puzzles</span>
            <span className="muted small">Laberintos de Vim, regex, Bash, bots y fábricas que programas, katas con pruebas y una transmisión por día de diciembre.</span>
            <ProgressBar value={puzzles.solved} max={puzzles.total} color="var(--neon-magenta)" label="Avance en los puzzles" />
            <span className="muted small">
              {puzzles.solved} de {plural(puzzles.total, 'puzzle')} resueltos · {puzzles.stars} ★ · {plural(puzzles.open, 'abierto')}
            </span>
          </span>
        </a>
        <a className="track-card workshops-card" href={hrefFor({ name: 'workshops' })}>
          <span className="track-badge" style={{ '--track': 'var(--neon-cyan)' } as CSSProperties} aria-hidden><Glyph name="terminal" size={24} /></span>
          <span className="track-card-body">
            <span className="track-card-title">Talleres</span>
            <span className="muted small">Programas de verdad en JavaScript, TypeScript, Python y SQL, páginas en HTML y CSS y componentes de React, paso a paso y con pruebas.</span>
            <ProgressBar value={workshops.done} max={workshops.total} color="var(--neon-cyan)" label="Avance en los talleres" />
            <span className="muted small">
              {workshops.done} de {plural(workshops.total, 'proyecto')} terminados · {plural(workshops.open, 'abierto')}
            </span>
          </span>
        </a>
        <a className="track-card ranking-card" href={hrefFor({ name: 'ranking' })}>
          <span className="track-badge" style={{ '--track': 'var(--neon-magenta)' } as CSSProperties} aria-hidden><Glyph name="trophy" size={24} /></span>
          <span className="track-card-body">
            <span className="track-card-title">Ranking</span>
            <span className="muted small">La tabla de la semana, con la XP de quienes tienen cuenta.</span>
          </span>
        </a>
      </div>
    </section>
  );
}

/** Una sección de la lista de pistas: su rótulo y sus tarjetas. */
function AreaSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="area" aria-labelledby={id}>
      <h3 className="area-title" id={id}>{title}</h3>
      <div className="track-grid">{children}</div>
    </section>
  );
}

/**
 * «Empezar» de la primera vez: lleva directo a la lección del primer nivel del camino recomendado, con la meta
 * «Normal» (la de un progreso nuevo, que no se toca). Antes solo bajaba a la lista de pistas, y la primera pregunta quedaba a cinco clics (issue #105): quien
 * quiere otra pista o meta la elige en la bienvenida, debajo, y la meta también se cambia en el Perfil.
 */
function StartButton() {
  const { setProgress, tracks } = useGame();
  const first = pathStages(tracks)[0]?.tracks[0];
  const level = first?.worlds[0]?.levels[0];
  if (!first || !level) {
    return (
      <div className="welcome-actions">
        <button className="btn primary big" type="button" onClick={() => focusSection('catalogo-bienvenida')}>Empezar</button>
        <div className="welcome-aside">
          <FreeNote short />
        </div>
      </div>
    );
  }
  const start = () => {
    setProgress((p) => ({ ...p, onboarded: true, lastTrack: first.id }));
    window.location.hash = hrefFor({ name: 'level', trackId: first.id, levelId: level.id });
  };
  return (
    <div className="welcome-actions">
      <button className="btn primary big" type="button" onClick={start}>Empezar</button>
      {/* Que no se cobra nada, a la vista junto al primer paso (issue #164), en corto y en la columna de la pista
          sugerida: debajo de «Empezar» alargaba el héroe y las pistas quedaban bajo el pliegue (issue #187). Quien ya
          juega la lee entera en su perfil. */}
      <div className="welcome-aside">
        <span className="muted">Parte por {first.name}, la primera del camino.</span>
        <FreeNote short />
      </div>
    </div>
  );
}

/** Las metas diarias de la bienvenida: los mismos nombres que en Ajustes, en el perfil. */
const GOALS: [number, string][] = [
  [20, 'Relajada'],
  [50, 'Normal'],
  [100, 'Seria'],
];

/** La bienvenida, la primera vez: por dónde empezar, cuánto jugar al día, y la prueba para saltar lo que ya sabes. */
function Welcome() {
  const { progress, setProgress, tracks } = useGame();
  const [picked, setPicked] = useState<string | null>(null);
  const choose = (trackId: string) => setPicked(trackId);
  const done = (href: string) => {
    setProgress((p) => ({ ...p, onboarded: true, lastTrack: picked ?? p.lastTrack }));
    window.location.hash = href;
  };
  const track = tracks.find((t) => t.id === picked);
  const stages = pathStages(tracks);
  const firstOnPath = stages[0]?.tracks[0];
  return (
    <section className="welcome" id="catalogo-bienvenida" aria-labelledby="bienvenida">
      <h2 id="bienvenida">¿Por dónde empiezas?</h2>
      {!track ? (
        <>
          {/* Para quien no sabe cuál elegir: la primera pista del camino recomendado, que el inicio muestra entero después. */}
          {firstOnPath && (
            <div className="card welcome-path">
              <p>
                <strong>¿No sabes cuál elegir?</strong> El camino recomendado ordena las {plural(tracks.length, 'pista')} en{' '}
                {plural(stages.length, 'etapa')} y parte por {firstOnPath.name}.
              </p>
              <button type="button" className="btn ghost" onClick={() => choose(firstOnPath.id)}>
                Seguir el camino recomendado
              </button>
            </div>
          )}
          <div className="welcome-tracks">
            {groupByArea(tracks).map((group) => (
              <AreaSection key={group.area} id={`bienvenida-${group.area}`} title={group.title}>
                {/* El nombre del botón es todo lo que muestra (como el de las tarjetas del inicio): empieza por la pista. */}
                {group.tracks.map((t) => (
                  <button key={t.id} type="button" className="track-card" style={{ '--track': t.color } as CSSProperties} onClick={() => choose(t.id)}>
                    <TrackBadge track={t} />
                    <span className="track-card-body">
                      <span className="track-card-title">{t.name}</span>
                      <span className="muted small">{t.tagline}</span>
                      <span className="muted small">
                        {plural(t.worlds.reduce((n, w) => n + w.levels.length, 0), 'nivel', 'niveles')} · {plural(t.worlds.length, 'mundo')}
                      </span>
                    </span>
                  </button>
                ))}
              </AreaSection>
            ))}
          </div>
        </>
      ) : (
        <div className="card welcome-next">
          <p>
            <strong>{track.name}</strong>. ¿Cuánto quieres jugar al día?
          </p>
          <div className="tabs goal-tabs" role="group" aria-label="Meta diaria">
            {GOALS.map(([g, name]) => (
              <button
                key={g}
                type="button"
                className={progress.dailyGoal === g ? 'tab active' : 'tab'}
                aria-pressed={progress.dailyGoal === g}
                onClick={() => setProgress((p) => setDailyGoal(p, g, new Date()))}
              >
                {/* «Normal · 50 XP»: en el celular el nombre y la XP van en dos líneas (styles.css, .goal-tabs). */}
                <span>{name}</span> <span className="goal-sep">·</span> <span className="goal-xp">{g} XP</span>
              </button>
            ))}
          </div>
          <p className="muted small goal-note">Un nivel nuevo da unos 50 a 100 XP. Puedes cambiar la meta en tu perfil.</p>
          <div className="hero-actions">
            <button className="btn primary big" type="button" onClick={() => done(hrefFor({ name: 'level', trackId: track.id, levelId: track.worlds[0].levels[0].id }))}>
              Empezar desde cero
            </button>
            <button className="btn ghost big" type="button" onClick={() => done(hrefFor({ name: 'track', trackId: track.id }))}>
              Ya sé algo: ver el mapa y saltar con una prueba
            </button>
          </div>
          <button className="link-btn" type="button" onClick={() => setPicked(null)}>Elegir otra pista</button>
        </div>
      )}
    </section>
  );
}

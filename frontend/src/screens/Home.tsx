// El inicio: cómo vas hoy, por dónde seguir, el camino recomendado para hacerlas todas y todas las pistas, agrupadas
// por área.

import { useState, type CSSProperties, type ReactNode } from 'react';
import { groupByArea } from '../content/areas';
import { pathStages } from '../content/path';
import { currentStreak, dailyXp, dayOf, isCompleted, nextLevel, playerLevel, puzzleStats, trackStats } from '../core/game';
import type { TrackSummary } from '../core/types';
import { PUZZLE_CATALOG, PUZZLE_KIND_IDS } from '../puzzles/catalog';
import { hrefFor, useGame } from '../state';
import { Bolt, Flame, ProgressBar, Ring, TrackBadge } from '../ui/common';
import { Glyph } from '../ui/Icons';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { DailyCard } from './DailyCard';
import { RoadmapCard } from './RoadmapCard';
import { QuestsCard } from '../ui/Quests';

export function Home() {
  const { progress, tracks } = useGame();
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

  return (
    <main className="page">
      <section className={welcome ? 'hero hero-solo hero-welcome' : 'hero'}>
        <div className="hero-text">
          <h1>{fresh ? 'Aprende a programar jugando' : '¡Sigamos!'}</h1>
          <p className="muted">
            {fresh
              ? 'Elige una pista, lee una lección corta y supera sus retos. Cada nivel te da XP y estrellas; cada día que juegas suma a tu racha.'
              : `Rango ${lvl.level} · ${lvl.title}. ${today >= goal ? 'Ya cumpliste la meta de hoy: todo lo demás es extra.' : `Te faltan ${goal - today} XP para la meta de hoy.`}`}
          </p>
          <div className="hero-actions">
            {due > 0 && (
              <a className="btn primary big" href={hrefFor({ name: 'review' })}>
                Repasar: {plural(due, 'ejercicio')}
              </a>
            )}
            {resume && lastTrack && !welcome && (
              <a className={`btn big ${due > 0 ? 'ghost' : 'primary'}`} href={hrefFor({ name: 'level', trackId: lastTrack.id, levelId: resume.id })}>
                {/* Con comillas: los títulos de los jefes ya llevan dos puntos («Jefe: el primer día»). */}
                Continuar con «{resume.title}»
              </a>
            )}
          </div>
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
          </div>
        )}
      </section>

      {/* El reto del día y las misiones no van en la bienvenida: el primer paso de alguien nuevo es elegir pista. */}
      {!welcome && <DailyCard />}
      {!welcome && <QuestsCard />}
      {!welcome && <RoadmapCard />}
      {welcome ? <Welcome /> : <TrackGrid />}
      {tracks.length > 0 && tracks.every((t) => t.worlds.every((w) => w.levels.every((l) => isCompleted(progress, t.id, l.id)))) && (
        <p className="banner goal"><Glyph name="globe" /> Terminaste todas las pistas. Eres oficialmente políglota.</p>
      )}
    </main>
  );
}

/** Las pistas con su avance, agrupadas por área, y la práctica y los puzzles al final. */
function TrackGrid() {
  const { progress, tracks } = useGame();
  const puzzles = PUZZLE_KIND_IDS.map((k) => puzzleStats(progress, k, PUZZLE_CATALOG[k].map((p) => p.id))).reduce(
    (a, s) => ({ solved: a.solved + s.solved, total: a.total + s.total, stars: a.stars + s.stars }),
    { solved: 0, total: 0, stars: 0 },
  );
  const card = (t: TrackSummary) => {
    const s = trackStats(progress, t);
    const started = s.done > 0;
    const finished = s.done === s.total;
    return (
      <a key={t.id} className="track-card" href={hrefFor({ name: 'track', trackId: t.id })} style={{ '--track': t.color } as CSSProperties}>
        <TrackBadge track={t} />
        <span className="track-card-body">
          <span className="track-card-title">
            {t.name}
            {finished ? <span className="pill done">Terminada</span> : started ? <span className="pill">{Math.round((s.done / s.total) * 100)} %</span> : null}
          </span>
          <span className="muted small">{t.tagline}</span>
          <ProgressBar value={s.done} max={s.total} color={t.color} label={`Avance en ${t.name}`} />
          <span className="muted small">
            {plural(s.total, 'nivel', 'niveles')} · {plural(t.worlds.length, 'mundo')}{started ? ` · ${s.stars} ★` : ''}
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
      <AreaSection id="area-mas" title="Práctica y puzzles">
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
            {puzzles.solved > 0 && (
              <span className="muted small">
                {puzzles.solved} de {plural(puzzles.total, 'puzzle')} resueltos · {puzzles.stars} ★
              </span>
            )}
          </span>
        </a>
      </AreaSection>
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
    <section className="welcome" aria-labelledby="bienvenida">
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
                onClick={() => setProgress((p) => ({ ...p, dailyGoal: g }))}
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

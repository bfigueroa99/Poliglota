// El inicio: cómo vas hoy, por dónde seguir y todas las pistas.

import { useState, type CSSProperties } from 'react';
import { currentStreak, dailyXp, dayOf, isCompleted, nextLevel, playerLevel, trackStats } from '../core/game';
import { hrefFor, useGame } from '../state';
import { Bolt, Flame, ProgressBar, Ring, TrackBadge } from '../ui/common';
import { plural } from '../ui/plural';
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

  return (
    <main className="page">
      <section className="hero">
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
      </section>

      {welcome ? <Welcome /> : <QuestsCard />}

      <h2 className="section-title">{welcome ? 'Todas las pistas' : 'Pistas'}</h2>
      <div className="track-grid">
        {tracks.map((t) => {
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
        })}
        <a className="track-card dojo-card" href={hrefFor({ name: 'dojo' })}>
          <span className="track-badge" style={{ '--track': 'var(--accent)' } as CSSProperties} aria-hidden>⌨</span>
          <span className="track-card-body">
            <span className="track-card-title">Práctica</span>
            <span className="muted small">El repaso del día, práctica por pista, Vim y mecanografía libres, y JavaScript que corre de verdad.</span>
          </span>
        </a>
      </div>
      {tracks.length > 0 && tracks.every((t) => t.worlds.every((w) => w.levels.every((l) => isCompleted(progress, t.id, l.id)))) && (
        <p className="banner goal">Terminaste todas las pistas. Eres oficialmente políglota. 🌍</p>
      )}
    </main>
  );
}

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
  return (
    <section className="card welcome" aria-labelledby="bienvenida">
      <h2 id="bienvenida">¿Por dónde empiezas?</h2>
      {!track ? (
        <div className="welcome-tracks">
          {tracks.map((t) => (
            <button key={t.id} type="button" className="welcome-track" style={{ '--track': t.color } as CSSProperties} onClick={() => choose(t.id)}>
              <TrackBadge track={t} size={36} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="welcome-next">
          <p>
            <strong>{track.name}</strong>. ¿Cuánto quieres jugar al día?
          </p>
          <div className="tabs" role="group" aria-label="Meta diaria">
            {[20, 50, 100].map((g) => (
              <button
                key={g}
                type="button"
                className={progress.dailyGoal === g ? 'tab active' : 'tab'}
                aria-pressed={progress.dailyGoal === g}
                onClick={() => setProgress((p) => ({ ...p, dailyGoal: g }))}
              >
                {/* Los mismos nombres que en Ajustes, en el perfil. */}
                {g === 20 ? 'Relajada · 20 XP' : g === 50 ? 'Normal · 50 XP' : 'Seria · 100 XP'}
              </button>
            ))}
          </div>
          <p className="muted small">Un nivel nuevo da unos 50 a 100 XP. Puedes cambiar la meta en tu perfil.</p>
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

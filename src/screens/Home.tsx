// El inicio: cómo vas hoy, por dónde seguir y todas las pistas.

import type { CSSProperties } from 'react';
import { currentStreak, dailyXp, isCompleted, nextLevel, playerLevel, trackStats } from '../core/game';
import { hrefFor, useGame } from '../state';
import { Bolt, Flame, ProgressBar, Ring, TrackBadge } from '../ui/common';
import { plural } from '../ui/plural';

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
          {resume && lastTrack && (
            <a className="btn primary big" href={hrefFor({ name: 'level', trackId: lastTrack.id, levelId: resume.id })}>
              {fresh ? `Empezar con ${lastTrack.name}` : `Continuar: ${resume.title}`}
            </a>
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

      <h2 className="section-title">Pistas</h2>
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
                  {finished ? <span className="pill done">Completa</span> : started ? <span className="pill">{Math.round((s.done / s.total) * 100)}%</span> : null}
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
          <span className="track-badge" style={{ '--track': '#7c5cff' } as CSSProperties} aria-hidden>⌨</span>
          <span className="track-card-body">
            <span className="track-card-title">Práctica</span>
            <span className="muted small">Un editor Vim libre con chuleta y retos al azar de lo que ya desbloqueaste.</span>
          </span>
        </a>
      </div>
      {tracks.length > 0 && tracks.every((t) => t.worlds.every((w) => w.levels.every((l) => isCompleted(progress, t.id, l.id)))) && (
        <p className="banner goal">Terminaste todas las pistas. Eres oficialmente políglota. 🌍</p>
      )}
    </main>
  );
}

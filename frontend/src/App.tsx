import { useEffect } from 'react';
import { currentStreak, dailyXp, playerLevel } from './core/game';
import { boostsLeft } from './core/quests';
import { Dojo } from './screens/Dojo';
import { Guide } from './screens/Guide';
import { Home } from './screens/Home';
import { LevelPlayer } from './screens/LevelPlayer';
import { Profile } from './screens/Profile';
import { Ranking } from './screens/Ranking';
import { AheadSession, DailySession, PlacementSession, PracticeSession, ReviewSession } from './screens/Sessions';
import { TrackMap } from './screens/TrackMap';
import type { TrackSummary } from './core/types';
import { hrefFor, useGame, useRoute, type Route } from './state';
import { Bolt, Flame } from './ui/common';

const TITLES: Record<string, string> = {
  home: 'Inicio',
  track: 'Pista',
  level: 'Nivel',
  profile: 'Perfil',
  ranking: 'Ranking',
  dojo: 'Práctica',
  review: 'Repaso',
  practice: 'Práctica',
  placement: 'Prueba',
  legendary: 'Legendario',
  guide: 'Guía',
  daily: 'Reto del día',
  ahead: 'Repaso por adelantado',
};

/** El nombre de la pantalla para la pestaña: el de la pista o el nivel cuando se conoce, si no el genérico. */
function screenTitle(route: Route, tracks: TrackSummary[]): string {
  const generic = TITLES[route.name] ?? 'Inicio';
  if (!('trackId' in route)) return generic;
  const track = tracks.find((t) => t.id === route.trackId);
  if (!track) return generic;
  if (route.name === 'level') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'practice') return `Práctica de ${track.name}`;
  if (route.name === 'placement') return `Prueba · ${track.name}`;
  if (route.name === 'legendary') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `Legendario: ${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'guide') {
    const world = track.worlds[route.worldIndex];
    return world ? `Guía de ${world.title} · ${track.name}` : track.name;
  }
  return track.name;
}

export function App() {
  const route = useRoute();
  const { tracks } = useGame();
  const playing = ['level', 'legendary', 'review', 'practice', 'placement', 'daily', 'ahead'].includes(route.name);

  // El título de la pestaña nombra la pantalla. Va aparte del foco: cuando llega el índice de pistas del servidor
  // el título se actualiza, pero el foco no debe volver a saltar al encabezado.
  useEffect(() => {
    document.title = `${screenTitle(route, tracks)} · Políglota`;
  }, [route, tracks]);

  // Al cambiar de pantalla, el foco va a su encabezado, para que un lector de pantalla anuncie dónde se está (si
  // no, el foco queda perdido en el <body>). Salvo que la pantalla ya lo haya puesto donde se escribe (el editor
  // Vim, la mecanografía, una respuesta) o en el ejercicio: quitárselo haría que las primeras teclas no llegaran.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const h1 = document.querySelector<HTMLElement>('main h1');
      const active = document.activeElement;
      const placed = active instanceof HTMLElement && active.closest('main') && active.matches('textarea, input, .exercise, .exercise *');
      if (h1 && route.name !== 'home' && !placed) {
        h1.tabIndex = -1;
        h1.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [route]);
  return (
    <>
      {!playing && <TopBar active={route.name} />}
      {route.name === 'home' && <Home />}
      {route.name === 'track' && <TrackMap trackId={route.trackId} />}
      {route.name === 'level' && <LevelPlayer trackId={route.trackId} levelId={route.levelId} />}
      {route.name === 'legendary' && <LevelPlayer key="leyenda" trackId={route.trackId} levelId={route.levelId} legendary />}
      {route.name === 'guide' && <Guide trackId={route.trackId} worldIndex={route.worldIndex} />}
      {route.name === 'profile' && <Profile />}
      {route.name === 'ranking' && <Ranking />}
      {route.name === 'dojo' && <Dojo />}
      {route.name === 'review' && <ReviewSession />}
      {route.name === 'practice' && <PracticeSession trackId={route.trackId} />}
      {route.name === 'placement' && <PlacementSession trackId={route.trackId} worldIndex={route.worldIndex} />}
      {route.name === 'daily' && <DailySession />}
      {route.name === 'ahead' && <AheadSession />}
    </>
  );
}

function TopBar({ active }: { active: string }) {
  const { progress } = useGame();
  const now = new Date();
  const streak = currentStreak(progress, now);
  const lvl = playerLevel(progress.xp);
  const today = dailyXp(progress, now);
  const boost = boostsLeft(progress);
  return (
    <header className="topbar">
      <a className="brand" href={hrefFor({ name: 'home' })}>
        <span className="brand-mark" aria-hidden>{'{ }'}</span>
        Políglota
      </a>
      <nav className="topnav" aria-label="Principal">
        <a className={active === 'dojo' ? 'active' : ''} aria-current={active === 'dojo' ? 'page' : undefined} href={hrefFor({ name: 'dojo' })}>Práctica</a>
        <a className={active === 'ranking' ? 'active' : ''} aria-current={active === 'ranking' ? 'page' : undefined} href={hrefFor({ name: 'ranking' })}>Ranking</a>
        <a className={active === 'profile' ? 'active' : ''} aria-current={active === 'profile' ? 'page' : undefined} href={hrefFor({ name: 'profile' })}>Perfil</a>
      </nav>
      {/* En el inicio estos números ya están, más grandes: aquí sobrarían. */}
      {active !== 'home' && (
        <div className="chips">
          <span className={`chip ${streak > 0 ? 'chip-fire' : ''}`} title="Días seguidos jugando">
            <Flame lit={streak > 0} /> {streak}
            <span className="sr-only"> días de racha</span>
          </span>
          {boost > 0 && (
            <span className="chip chip-boost" title="XP doble por cumplir las tres misiones de un día">
              <span aria-hidden="true">×2 XP · {boost}</span>
              <span className="sr-only">XP doble en {boost === 1 ? 'la próxima partida' : `las ${boost} próximas partidas`}</span>
            </span>
          )}
          <span className={`chip ${today >= progress.dailyGoal ? 'chip-done' : ''}`} title="XP de hoy / meta diaria">
            <Bolt /> {today}/{progress.dailyGoal}
            <span className="sr-only"> XP de hoy, de la meta diaria</span>
          </span>
          <a className="chip chip-level" href={hrefFor({ name: 'profile' })} title={`${lvl.title}: ${progress.xp} XP`}>
            <span aria-hidden="true">R{lvl.level}</span>
            <span className="sr-only">Rango {lvl.level}, {lvl.title}</span>
          </a>
        </div>
      )}
    </header>
  );
}

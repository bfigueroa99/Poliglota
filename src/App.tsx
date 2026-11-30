import { currentStreak, dailyXp, playerLevel } from './core/game';
import { Dojo } from './screens/Dojo';
import { Home } from './screens/Home';
import { LevelPlayer } from './screens/LevelPlayer';
import { Profile } from './screens/Profile';
import { Ranking } from './screens/Ranking';
import { TrackMap } from './screens/TrackMap';
import { hrefFor, useGame, useRoute } from './state';
import { Bolt, Flame } from './ui/common';

export function App() {
  const route = useRoute();
  const playing = route.name === 'level';
  return (
    <>
      {!playing && <TopBar active={route.name} />}
      {route.name === 'home' && <Home />}
      {route.name === 'track' && <TrackMap trackId={route.trackId} />}
      {route.name === 'level' && <LevelPlayer trackId={route.trackId} levelId={route.levelId} />}
      {route.name === 'profile' && <Profile />}
      {route.name === 'ranking' && <Ranking />}
      {route.name === 'dojo' && <Dojo />}
    </>
  );
}

function TopBar({ active }: { active: string }) {
  const { progress } = useGame();
  const now = new Date();
  const streak = currentStreak(progress, now);
  const lvl = playerLevel(progress.xp);
  const today = dailyXp(progress, now);
  return (
    <header className="topbar">
      <a className="brand" href={hrefFor({ name: 'home' })}>
        <span className="brand-mark" aria-hidden>{'{ }'}</span>
        Políglota
      </a>
      <nav className="topnav" aria-label="Principal">
        <a className={active === 'dojo' ? 'active' : ''} href={hrefFor({ name: 'dojo' })}>Dojo</a>
        <a className={active === 'ranking' ? 'active' : ''} href={hrefFor({ name: 'ranking' })}>Ranking</a>
        <a className={active === 'profile' ? 'active' : ''} href={hrefFor({ name: 'profile' })}>Perfil</a>
      </nav>
      <div className="chips">
        <span className={`chip ${streak > 0 ? 'chip-fire' : ''}`} title="Días seguidos jugando">
          <Flame lit={streak > 0} /> {streak}
        </span>
        <span className={`chip ${today >= progress.dailyGoal ? 'chip-done' : ''}`} title="XP de hoy / meta diaria">
          <Bolt /> {today}/{progress.dailyGoal}
        </span>
        <a className="chip chip-level" href={hrefFor({ name: 'profile' })} title={`${lvl.title}: ${progress.xp} XP`}>
          Nv {lvl.level}
        </a>
      </div>
    </header>
  );
}

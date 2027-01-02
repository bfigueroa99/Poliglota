import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { coinBalance } from './core/coins';
import { currentStreak, dailyXp, dayOf, playerLevel } from './core/game';
import { codeArchiveDays, dayText } from './core/daily';
import { boostsLeft } from './core/quests';
import { Home } from './screens/Home';
import type { TrackSummary } from './core/types';
import { isPuzzleKindId, PUZZLE_CATALOG } from './puzzles/catalog';
import { WORKSHOP_LIST } from './workshops/list';
import { useDevice } from './pwa/device';
import { loading } from './pwa/loading';
import { hrefFor, useGame, useRoute, type Route } from './state';
import { tabTitle, terminalPath, useDesign } from './themes';
import { Bolt, Flame } from './ui/common';
import { DeviceNotice } from './ui/DeviceNotice';
import { FRIENDS_SECTION, focusMainContent, focusScreenTitle, focusSection, guideLevelSection } from './ui/focus';
import { LessonSearch } from './ui/LessonSearch';
import { Glyph } from './ui/Icons';
import { lazyModule } from './ui/lazyScreen';
import { LoadBoundary } from './ui/LoadBoundary';
import { Mascot } from './ui/Mascot';

// La sección Puzzles se baja al entrar: sus tipos (el simulador de Bash, el crucigrama, el laberinto, la carrera, el
// invernadero) con sus estilos sumaban un 20 % al JavaScript inicial, y no todos los juegan. Con el índice y la
// pantalla de un puzzle en el mismo pedazo, pasar de uno a otro no vuelve a cargar nada.
// Las demás pantallas también se bajan aparte (#544): en el JavaScript inicial queda el inicio, la primera que se ve. Con
// todas dentro, y con ellas el editor Vim, el inicial pesaba unos 320 KB comprimidos. Llegan apenas el navegador queda
// libre (main.tsx), así que abrir una casi nunca pasa por su «Cargando…».
const levelPlayer = lazyModule(() => import('./screens/LevelPlayer'));
const LevelPlayer = levelPlayer.pick('LevelPlayer');
const ChallengeResume = levelPlayer.pick('ChallengeResume');
const sessions = lazyModule(() => import('./screens/Sessions'));
const AheadSession = sessions.pick('AheadSession');
const DailySession = sessions.pick('DailySession');
const PlacementSession = sessions.pick('PlacementSession');
const PracticeSession = sessions.pick('PracticeSession');
const ReviewSession = sessions.pick('ReviewSession');
const certification = lazyModule(() => import('./screens/Certification'));
const CertificateView = certification.pick('CertificateView');
const Certification = certification.pick('Certification');
const ExamSession = certification.pick('ExamSession');
const VerifyCertificate = certification.pick('VerifyCertificate');
const TrackMap = lazyModule(() => import('./screens/TrackMap')).pick('TrackMap');
const Guide = lazyModule(() => import('./screens/Guide')).pick('Guide');
const Reference = lazyModule(() => import('./screens/Reference')).pick('Reference');
const Profile = lazyModule(() => import('./screens/Profile')).pick('Profile');
const Ranking = lazyModule(() => import('./screens/Ranking')).pick('Ranking');
const Dojo = lazyModule(() => import('./screens/Dojo')).pick('Dojo');
const Assignment = lazyModule(() => import('./screens/Assignment')).pick('Assignment');

const Puzzles = lazy(() => loading(import('./screens/Puzzles')).then((m) => ({ default: m.Puzzles })));
const PuzzlePlay = lazy(() => loading(import('./screens/PuzzlePlay')).then((m) => ({ default: m.PuzzlePlay })));
// Los talleres también: su contenido, el editor y el corredor de pruebas llegan al entrar a la sección.
const Workshops = lazy(() => loading(import('./screens/Workshops')).then((m) => ({ default: m.Workshops })));
const WorkshopPlay = lazy(() => loading(import('./screens/Workshops')).then((m) => ({ default: m.WorkshopPlay })));
const DailyCode = lazy(() => loading(import('./screens/DailyCode')).then((m) => ({ default: m.DailyCode })));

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
  daily: 'Reto del día',
  dailyCode: 'Reto de código',
  ahead: 'Repaso por adelantado',
  legendary: 'Legendario',
  challenge: 'Desafío',
  guide: 'Guía',
  reference: 'Hoja de referencia',
  puzzles: 'Puzzles',
  puzzle: 'Puzzle',
  workshops: 'Talleres',
  workshop: 'Taller',
  certification: 'Certificación',
  exam: 'Examen',
  certificate: 'Certificado',
  verify: 'Verificar un certificado',
  assignment: 'Tarea compartida',
};

const workshopTitle = (id: string) => WORKSHOP_LIST.find((w) => w.id === id)?.title;

/** El nombre de la pantalla para la pestaña: el de la pista o el nivel cuando se conoce, si no el genérico. */
function screenTitle(route: Route, tracks: TrackSummary[]): string {
  const generic = TITLES[route.name] ?? 'Inicio';
  if (route.name === 'puzzle') {
    const puzzle = isPuzzleKindId(route.kind) ? PUZZLE_CATALOG[route.kind].find((p) => p.id === route.puzzleId) : undefined;
    return puzzle ? `${puzzle.title} · Puzzles` : generic;
  }
  // El título de una tarea lo escribió quien mandó el enlace: no va en la pestaña, con la voz de la app (#414).
  if (route.name === 'workshop') return `${workshopTitle(route.workshopId) ?? generic} · Talleres`;
  if (route.name === 'dailyCode' && route.day && codeArchiveDays(dayOf(new Date())).includes(route.day)) return `${generic} del ${dayText(route.day)}`;
  if (!('trackId' in route)) return generic;
  const track = tracks.find((t) => t.id === route.trackId);
  if (!track) return generic;
  if (route.name === 'level') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'practice') return `Práctica de ${track.name}`;
  if (route.name === 'quick') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `Repaso rápido: ${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'placement') return `Prueba · ${track.name}`;
  if (route.name === 'legendary') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `Legendario: ${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'challenge') {
    const level = track.worlds.flatMap((w) => w.levels).find((l) => l.id === route.levelId);
    return level ? `Desafío: ${level.title} · ${track.name}` : track.name;
  }
  if (route.name === 'guide') {
    const world = track.worlds[route.worldIndex];
    return world ? `Guía de ${world.title} · ${track.name}` : track.name;
  }
  if (route.name === 'reference') {
    const world = track.worlds[route.worldIndex];
    return world ? `Hoja de referencia de ${world.title} · ${track.name}` : track.name;
  }
  if (route.name === 'certification') return `Certificación de ${track.name}`;
  if (route.name === 'exam') return `Examen de ${track.name}`;
  if (route.name === 'certificate') return `Certificado de ${track.name}`;
  return track.name;
}

export function App() {
  const route = useRoute();
  const { tracks } = useGame();
  const device = useDevice();
  const design = useDesign();
  const playing = ['level', 'legendary', 'challenge', 'review', 'practice', 'quick', 'placement', 'daily', 'dailyCode', 'ahead', 'puzzle', 'workshop', 'exam'].includes(route.name);

  // El título de la pestaña nombra la pantalla. Va aparte del foco: cuando llega el índice de pistas del servidor
  // el título se actualiza, pero el foco no debe volver a saltar al encabezado.
  useEffect(() => {
    document.title = tabTitle(screenTitle(route, tracks), design);
  }, [route, tracks, design]);

  return (
    <>
      {!playing && <TopBar active={route.name} here={hrefFor(route)} />}
      {!playing && <DeviceNotice device={device} />}
      {design === 'terminal' && <TerminalPrompt path={terminalPath(screenTitle(route, tracks))} command={playing ? './run' : 'ls -l'} />}
      <ScreenFrame route={route}>
      {route.name === 'home' && <Home />}
      {route.name === 'track' && <TrackMap trackId={route.trackId} />}
      {route.name === 'level' && <LevelPlayer trackId={route.trackId} levelId={route.levelId} />}
      {route.name === 'legendary' && <LevelPlayer key="leyenda" trackId={route.trackId} levelId={route.levelId} legendary />}
      {route.name === 'challenge' && <ChallengeResume key={`desafio--${route.trackId}--${route.levelId}`} trackId={route.trackId} levelId={route.levelId} />}
      {route.name === 'guide' && <Guide trackId={route.trackId} worldIndex={route.worldIndex} levelId={route.levelId} />}
      {route.name === 'reference' && <Reference trackId={route.trackId} worldIndex={route.worldIndex} />}
      {route.name === 'profile' && <Profile friendCode={route.friendCode} />}
      {route.name === 'ranking' && <Ranking />}
      {route.name === 'dojo' && <Dojo />}
      {route.name === 'review' && <ReviewSession />}
      {route.name === 'practice' && <PracticeSession key={`${route.trackId}--${route.worldIndex ?? ''}`} trackId={route.trackId} worldIndex={route.worldIndex} />}
      {route.name === 'quick' && <PracticeSession key={`repaso-rapido--${route.trackId}--${route.levelId}`} trackId={route.trackId} levelId={route.levelId} />}
      {route.name === 'placement' && <PlacementSession trackId={route.trackId} worldIndex={route.worldIndex} />}
      {route.name === 'daily' && <DailySession />}
      {route.name === 'ahead' && <AheadSession />}
      {(route.name === 'puzzles' || route.name === 'puzzle') && (
        <Suspense fallback={<LoadingSection text="Cargando los puzzles…" />}>
          {route.name === 'puzzles' ? <Puzzles /> : <PuzzlePlay kind={route.kind} puzzleId={route.puzzleId} />}
        </Suspense>
      )}
      {(route.name === 'workshops' || route.name === 'workshop') && (
        <Suspense fallback={<LoadingSection text="Cargando los talleres…" />}>
          {route.name === 'workshops' ? <Workshops /> : <WorkshopPlay workshopId={route.workshopId} />}
        </Suspense>
      )}
      {route.name === 'dailyCode' && (
        <Suspense fallback={<LoadingSection text="Cargando el reto de código…" />}>
          <DailyCode day={route.day} />
        </Suspense>
      )}
      {route.name === 'certification' && <Certification trackId={route.trackId} />}
      {route.name === 'exam' && <ExamSession trackId={route.trackId} />}
      {route.name === 'certificate' && <CertificateView trackId={route.trackId} />}
      {route.name === 'verify' && <VerifyCertificate code={route.code} />}
      {route.name === 'assignment' && <Assignment assignment={route.assignment} />}
      </ScreenFrame>
      {design === 'terminal' && !playing && <TerminalPrompt path={terminalPath(screenTitle(route, tracks))} />}
    </>
  );
}

/**
 * El marco de la pantalla de cada ruta: lo que no se pudo bajar (LoadBoundary), el «Cargando…» mientras llega y el
 * foco al cambiar de pantalla.
 *
 * Al cambiar de pantalla, el foco va a su encabezado (ui/focus.ts), salvo en el inicio; si la ruta pide una sección
 * (`#perfil-estilo`, `#perfil-tienda`, la guía abierta en un nivel), al título de esa sección, con la sección arriba de
 * la pantalla. Va dentro del Suspense de las pantallas: si la pantalla todavía no llegó, el efecto corre cuando llega,
 * con su encabezado ya dibujado, y no sobre el «Cargando…».
 */
export function ScreenFrame({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <LoadBoundary route={hrefFor(route)}>
      <Suspense fallback={<LoadingSection text="Cargando…" />}>
        <ScreenFocus route={route} />
        {children}
      </Suspense>
    </LoadBoundary>
  );
}

function ScreenFocus({ route }: { route: Route }) {
  useEffect(() => {
    if (route.name === 'home') return;
    const section =
      route.name === 'profile' ? (route.friendCode ? FRIENDS_SECTION : route.section) : route.name === 'guide' && route.levelId ? guideLevelSection(route.levelId) : undefined;
    const id = window.requestAnimationFrame(() => (section ? focusSection(section) : focusScreenTitle()));
    return () => window.cancelAnimationFrame(id);
  }, [route]);
  return null;
}

/**
 * La línea de comando del diseño «Terminal»: arriba, la que «imprimió» la pantalla; abajo, la que espera, con su cursor.
 * Es decoración: un lector de pantalla no la lee.
 */
function TerminalPrompt({ path, command }: { path: string; command?: string }) {
  return (
    <div className="term-prompt" aria-hidden="true">
      <span className="term-user">dev@local</span>:<span className="term-path">{path}</span>$ {command ?? <span className="term-cursor" />}
    </div>
  );
}

/** Mientras llega una pantalla o una sección que se carga aparte, la primera vez que se abre. */
function LoadingSection({ text }: { text: string }) {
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
 * El alto de la barra de arriba, en la variable --topbar-h de la página: el `scroll-padding-top` (styles.css) lo usa
 * para que lo que recibe el foco no quede debajo de ella. Casi siempre es una fila, pero los números del día pueden
 * bajar a una segunda (en el celular, con la XP doble y cifras largas).
 */
function useTopBarHeight() {
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    // jsdom no tiene ResizeObserver; ahí no hay diseño ni desplazamiento que cuidar.
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const update = () => root.style.setProperty('--topbar-h', `${el.offsetHeight}px`);
    // Ya, antes del primer cuadro: el foco de la pantalla nueva se mueve en ese cuadro, antes de que avise el observador.
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--topbar-h');
    };
  }, []);
  return bar;
}

const SHOP_HREF = hrefFor({ name: 'profile', section: 'tienda' });

/**
 * El saldo, tocado cuando ya se está en `#perfil-tienda`: el enlace no cambia la dirección, así que no hay
 * `hashchange` y no pasaría nada aunque el jugador se haya movido por la página. Se lleva igual a la tienda.
 */
function toShopAgain(e: MouseEvent<HTMLAnchorElement>) {
  if (window.location.hash !== SHOP_HREF) return;
  e.preventDefault();
  focusSection('tienda');
}

function skipToContent(e: MouseEvent<HTMLAnchorElement>) {
  e.preventDefault();
  focusMainContent();
}

/**
 * La barra de arriba: el logo (que lleva al inicio), el buscador y los números del día. No hay menú de secciones (pedido de
 * Benjamin, 2026-12-30): lo que se juega está en el camino, y las demás secciones, en las tarjetas del inicio.
 */
function TopBar({ active, here }: { active: string; here: string }) {
  const { progress, tracks } = useGame();
  const bar = useTopBarHeight();
  const now = new Date();
  const streak = currentStreak(progress, now);
  const lvl = playerLevel(progress.xp);
  const today = dailyXp(progress, now);
  const boost = boostsLeft(progress);
  const coins = coinBalance(progress, tracks);
  return (
    <header className="topbar" ref={bar}>
      {/* Lo primero que alcanza el Tab: se ve solo con el foco. No cambia la dirección (la ruta va en el #): su href es
          la pantalla actual, por si se abre en otra pestaña. */}
      <a className="skip-link" href={here} onClick={skipToContent}>
        Saltar al contenido
      </a>
      <a className="brand" aria-current={active === 'home' ? 'page' : undefined} href={hrefFor({ name: 'home' })}>
        <span className="brand-mark" aria-hidden>{'{ }'}</span>
        Políglota
      </a>
      <LessonSearch />
      {/* En el inicio estos números ya están, más grandes: aquí sobrarían. Queda la entrada al perfil (la cuenta y los
          ajustes), que en las demás pantallas es el rango. */}
      {active === 'home' ? (
        <a className="profile-link" href={hrefFor({ name: 'profile' })}>
          <Glyph name="badge" size={20} /> Perfil
        </a>
      ) : (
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
          {/* El saldo lleva a la tienda, que está en la vitrina del perfil. */}
          <a className="chip chip-coins" href={SHOP_HREF} title="Monedas: se gastan en la tienda de tu perfil" onClick={toShopAgain}>
            <Glyph name="coin" /> {coins}{' '}
            <span className="sr-only">{coins === 1 ? 'moneda' : 'monedas'}</span>
          </a>
          <a className="chip chip-level" aria-current={active === 'profile' ? 'page' : undefined} href={hrefFor({ name: 'profile' })} title={`Tu perfil · Rango ${lvl.level} · ${lvl.title}: ${progress.xp} XP`}>
            <span aria-hidden="true">R{lvl.level}</span>
            <span className="sr-only">Perfil: rango {lvl.level}, {lvl.title}</span>
          </a>
        </div>
      )}
    </header>
  );
}

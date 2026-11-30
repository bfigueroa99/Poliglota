// El estado de la app: el contenido, el progreso, la cuenta y la ruta.
// - Contenido: el que viene empaquetado con la app; si hay servidor, se reemplaza por el de la API (el que se
//   edita en el admin de Django).
// - Progreso: siempre en el navegador. Con una cuenta, además se fusiona con el del servidor al entrar y se sube
//   después de cada cambio, así se sincroniza entre dispositivos.
// - Ruta: en el hash de la URL, para que el build funcione como archivos estáticos en cualquier carpeta.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type User } from './api';
import { mergeProgress, type Progress } from './core/game';
import { loadProgress, saveProgress } from './core/storage';
import type { Track } from './core/types';
import { TRACKS } from './content';

/** `offline`: no hay servidor; `saving`/`saved`/`error`: estado de la última subida del progreso. */
export type SyncState = 'offline' | 'idle' | 'saving' | 'saved' | 'error';

interface GameState {
  progress: Progress;
  setProgress: (p: Progress | ((prev: Progress) => Progress)) => void;
  tracks: Track[];
  /** Si hay un backend respondiendo. */
  online: boolean;
  user: User | null;
  sync: SyncState;
  register: (username: string, password: string) => Promise<string[] | null>;
  login: (username: string, password: string) => Promise<string[] | null>;
  logout: () => Promise<void>;
}

const GameContext = createContext<GameState | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [tracks, setTracks] = useState<Track[]>(TRACKS);
  const [online, setOnline] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [sync, setSync] = useState<SyncState>('offline');
  // Lo último que se subió, para no repetir subidas iguales; y si ya se fusionó con el servidor.
  const lastSynced = useRef<string>('');
  const merged = useRef(false);

  useEffect(() => saveProgress(progress), [progress]);

  // Al entrar a la cuenta: trae el progreso del servidor, lo fusiona con el local y sube el resultado.
  const pullAndMerge = useCallback(async () => {
    const res = await api.getProgress();
    if (!res.ok) {
      setSync(res.offline ? 'offline' : 'error');
      return;
    }
    merged.current = true;
    setProgress((local) => (res.data.progress ? mergeProgress(local, res.data.progress) : local));
    lastSynced.current = '';
    setSync('idle');
  }, []);

  // Al abrir la app: ¿hay servidor? ¿hay sesión? Y el contenido de la API, si responde.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const me = await api.me();
      if (!alive || !me.ok) return;
      setOnline(true);
      setSync('idle');
      void api.csrf();
      if (me.data.user) {
        setUser(me.data.user);
        void pullAndMerge();
      }
      const t = await api.tracks();
      if (alive && t.ok && t.data.tracks.length > 0) setTracks(t.data.tracks);
    })();
    return () => {
      alive = false;
    };
  }, [pullAndMerge]);

  // Con sesión, cada cambio del progreso se sube (agrupando los cambios seguidos).
  useEffect(() => {
    if (!user || !merged.current) return;
    const json = JSON.stringify(progress);
    if (json === lastSynced.current) return;
    const timer = window.setTimeout(async () => {
      setSync('saving');
      const res = await api.putProgress(progress);
      if (res.ok) {
        lastSynced.current = json;
        setSync('saved');
      } else setSync(res.offline ? 'offline' : 'error');
    }, 800);
    return () => window.clearTimeout(timer);
  }, [progress, user]);

  const enter = useCallback(
    async (kind: 'register' | 'login', username: string, password: string): Promise<string[] | null> => {
      await api.csrf();
      const res = kind === 'register' ? await api.register(username, password) : await api.login(username, password);
      if (!res.ok) return res.offline ? ['No hay conexión con el servidor.'] : res.errors;
      setUser(res.data.user);
      await pullAndMerge();
      return null;
    },
    [pullAndMerge],
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    merged.current = false;
    lastSynced.current = '';
    setSync(online ? 'idle' : 'offline');
  }, [online]);

  const value = useMemo(
    () => ({
      progress,
      setProgress,
      tracks,
      online,
      user,
      sync,
      register: (u: string, p: string) => enter('register', u, p),
      login: (u: string, p: string) => enter('login', u, p),
      logout,
    }),
    [progress, tracks, online, user, sync, enter, logout],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameState {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame fuera de GameProvider');
  return ctx;
}

/** Una pista por id, del contenido vigente (el de la API si hay servidor). */
export function useTrack(id: string): Track | undefined {
  const { tracks } = useGame();
  return tracks.find((t) => t.id === id);
}

// ── Rutas ─────────────────────────────────────────────────────────────────────

export type Route =
  | { name: 'home' }
  | { name: 'track'; trackId: string }
  | { name: 'level'; trackId: string; levelId: string }
  | { name: 'profile' }
  | { name: 'ranking' }
  | { name: 'dojo' };

// Las rutas son nombres simples (letras, dígitos y guiones), que también viajan en el enlace de un artefacto:
// `#pista-rust`, `#nivel-rust--hola-mundo`, `#perfil`, `#ranking`, `#dojo`. Los ids no llevan `--` (lo revisa el validador).
export function parseRoute(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#\/?/, ''));
  if (h === 'perfil') return { name: 'profile' };
  if (h === 'dojo') return { name: 'dojo' };
  if (h === 'ranking') return { name: 'ranking' };
  if (h.startsWith('pista-') && h.length > 6) return { name: 'track', trackId: h.slice(6) };
  if (h.startsWith('nivel-')) {
    const rest = h.slice(6);
    const sep = rest.indexOf('--');
    if (sep > 0 && sep + 2 < rest.length) return { name: 'level', trackId: rest.slice(0, sep), levelId: rest.slice(sep + 2) };
  }
  return { name: 'home' };
}

export function hrefFor(r: Route): string {
  switch (r.name) {
    case 'track':
      return `#pista-${r.trackId}`;
    case 'level':
      return `#nivel-${r.trackId}--${r.levelId}`;
    case 'profile':
      return '#perfil';
    case 'dojo':
      return '#dojo';
    case 'ranking':
      return '#ranking';
    default:
      return '#';
  }
}

export function navigate(r: Route): void {
  window.location.hash = hrefFor(r);
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  const onChange = useCallback(() => {
    setHash(window.location.hash);
    window.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [onChange]);
  return useMemo(() => parseRoute(hash), [hash]);
}

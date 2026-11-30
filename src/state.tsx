// El estado de la app: el progreso (guardado en el navegador) y la ruta (en el hash de la URL, para que el
// build funcione como archivos estáticos en cualquier carpeta).

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Progress } from './core/game';
import { loadProgress, saveProgress } from './core/storage';
import type { Track } from './core/types';
import { TRACKS } from './content';

interface GameState {
  progress: Progress;
  setProgress: (p: Progress | ((prev: Progress) => Progress)) => void;
  tracks: Track[];
}

const GameContext = createContext<GameState | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  useEffect(() => saveProgress(progress), [progress]);
  const value = useMemo(() => ({ progress, setProgress, tracks: TRACKS }), [progress]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameState {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame fuera de GameProvider');
  return ctx;
}

// ── Rutas ─────────────────────────────────────────────────────────────────────

export type Route =
  | { name: 'home' }
  | { name: 'track'; trackId: string }
  | { name: 'level'; trackId: string; levelId: string }
  | { name: 'profile' }
  | { name: 'dojo' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'pista' && parts[1]) return { name: 'track', trackId: parts[1] };
  if (parts[0] === 'nivel' && parts[1] && parts[2]) return { name: 'level', trackId: parts[1], levelId: parts[2] };
  if (parts[0] === 'perfil') return { name: 'profile' };
  if (parts[0] === 'dojo') return { name: 'dojo' };
  return { name: 'home' };
}

export function hrefFor(r: Route): string {
  switch (r.name) {
    case 'track':
      return `#/pista/${encodeURIComponent(r.trackId)}`;
    case 'level':
      return `#/nivel/${encodeURIComponent(r.trackId)}/${encodeURIComponent(r.levelId)}`;
    case 'profile':
      return '#/perfil';
    case 'dojo':
      return '#/dojo';
    default:
      return '#/';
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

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

// Las rutas son nombres simples (letras, dígitos y guiones), que también viajan en el enlace de un artefacto:
// `#pista-rust`, `#nivel-rust--hola-mundo`, `#perfil`, `#dojo`. Los ids no llevan `--` (lo revisa el validador).
export function parseRoute(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#\/?/, ''));
  if (h === 'perfil') return { name: 'profile' };
  if (h === 'dojo') return { name: 'dojo' };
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

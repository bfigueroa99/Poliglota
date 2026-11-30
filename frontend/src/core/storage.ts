// El progreso se guarda en el navegador (localStorage). Puede no estar disponible (modo privado, vista previa):
// entonces el juego sigue andando, solo que no recuerda nada al recargar.

import { emptyProgress, type Progress } from './game';

const KEY = 'poliglota:progreso:v1';

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    return parseProgress(raw) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Sin almacenamiento: se juega igual.
  }
}

/** El progreso que otra pestaña acaba de guardar (un evento `storage`); null si el evento es de otra cosa. */
export function progressFromStorageEvent(e: Pick<StorageEvent, 'key' | 'newValue'>): Progress | null {
  if (e.key !== KEY || e.newValue === null) return null;
  return parseProgress(e.newValue);
}

/** Lee un progreso exportado. Completa lo que falte con los valores por omisión; null si no es un progreso. */
export function parseProgress(raw: string): Progress | null {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 1 || typeof data.xp !== 'number') return null;
    const base = emptyProgress();
    return {
      ...base,
      ...data,
      streak: { ...base.streak, ...data.streak },
      daily: { ...base.daily, ...data.daily },
      stats: { ...base.stats, ...data.stats },
      levels: typeof data.levels === 'object' && data.levels ? data.levels : {},
      achievements: typeof data.achievements === 'object' && data.achievements ? data.achievements : {},
    };
  } catch {
    return null;
  }
}

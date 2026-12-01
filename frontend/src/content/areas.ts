// Las secciones del inicio: las pistas se agrupan por área, en este orden, y dentro de cada una van en el de la app
// (`order.json`). El área de cada pista viene en su semilla (`area`); el backend tiene las mismas (`Area`).

import type { TrackArea } from '../core/types';

export const AREAS: readonly { id: TrackArea; title: string }[] = [
  { id: 'tools', title: 'Herramientas' },
  { id: 'languages', title: 'Lenguajes' },
  { id: 'computing', title: 'Ciencias de la computación' },
];

export const AREA_IDS: ReadonlySet<string> = new Set(AREAS.map((a) => a.id));

export interface AreaGroup<T> {
  area: TrackArea;
  title: string;
  tracks: T[];
}

/** Las pistas por sección, sin las secciones vacías. Una pista sin área va con los lenguajes. */
export function groupByArea<T extends { area?: TrackArea }>(tracks: readonly T[]): AreaGroup<T>[] {
  return AREAS.map(({ id, title }) => ({ area: id, title, tracks: tracks.filter((t) => (t.area ?? 'languages') === id) })).filter(
    (g) => g.tracks.length > 0,
  );
}

// El contenido vive en backend/content/seeds: una semilla JSON por pista, más order.json con el orden. Es lo
// que Django carga en la base de datos y lo que se edita en su admin (ver docs/CONTENIDO.md).
// La app trae empaquetado solo el índice (armado al compilar por el plugin de vite.config.ts) y carga cada
// pista completa la primera vez que hace falta: así el JavaScript inicial no crece con el contenido.

import type { Track, TrackSummary } from '../core/types';
import manifest from 'virtual:poliglota-manifest';

/** El índice de las pistas que vienen con la app, en orden. */
export const BUNDLED_TRACKS: TrackSummary[] = manifest;

const SEEDS = '../../../backend/content/seeds/';
const loaders = import.meta.glob<Track>('../../../backend/content/seeds/*.json', { import: 'default' });

/** La pista completa empaquetada con la app (un archivo aparte, que se baja recién al pedirla). */
export function loadBundledTrack(id: string): Promise<Track> | null {
  if (id === 'order') return null;
  const loader = loaders[`${SEEDS}${id}.json`];
  return loader ? loader() : null;
}

// El plugin de Vite que publica las páginas de pages.tsx junto a la app. En desarrollo no están: son para un buscador.

import type { Plugin } from 'vite';
import type { TrackSummary } from '../core/types';
import { sitePages } from './pages';

export function trackPages(tracks: () => TrackSummary[], origin: string): Plugin {
  return {
    name: 'poliglota-track-pages',
    apply: 'build',
    generateBundle(_options, bundle) {
      const font = (name: string) => Object.keys(bundle).find((file) => file.includes(name) && file.endsWith('.woff2'));
      const pages = sitePages(tracks(), { origin, fonts: { text: font('inter-latin-wght-normal'), display: font('bricolage-grotesque-latin-wght-normal') } });
      for (const [fileName, source] of Object.entries(pages)) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}

// El ícono de la pestaña es el emblema de Peuco. index.html lo lleva en línea, así que esta prueba lo ata al trazado
// que dibuja la app: si el emblema cambia, el ícono no se queda con la mascota de antes.

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PEUCO_EMBLEM } from './peuco-emblem';

const read = (path: string) => readFileSync(fileURLToPath(new NodeURL(path, import.meta.url)), 'utf8');

describe('el ícono de la pestaña', () => {
  const html = read('../../../index.html');
  const href = /<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/.exec(html)?.[1] ?? '';
  const svg = decodeURIComponent(href);

  it('es el emblema de Peuco, con el mismo trazado que dibuja la app', () => {
    expect(svg).toContain(`fill-rule='evenodd' d='${PEUCO_EMBLEM}'`);
  });

  it('va en la tinta de Atlas, la del modo claro y la del oscuro', () => {
    // Sin los bloques de alto contraste, que oscurecen o aclaran la tinta de la página: el ícono lleva la de siempre.
    const atlas = read('../../themes/atlas.css').replace(/^\s*:root\S*\[data-contrast='more'\][^{]*\{[^}]*\}/gm, '');
    const inks = [...atlas.matchAll(/--text: (#[0-9a-f]{6});/g)].map((m) => m[1]);
    expect(new Set(inks)).toEqual(new Set(['#202043', '#f6f5ff']));
    expect(svg).toContain('path{fill:#202043}');
    expect(svg).toContain('@media (prefers-color-scheme:dark){path{fill:#f6f5ff}}');
  });
});

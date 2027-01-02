// El presupuesto del JavaScript inicial (#544): qué cuenta, cuándo falla y que DISEÑO.md diga el mismo tope. El build
// de la puerta (`frontend: build`) lo aplica de verdad con initialBudget().

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { GZIP_LEVEL, INITIAL_JS_BUDGET_KB, initialFiles, initialReport, initialScripts, isPuzzleData } from './initial';

const HTML = `<!doctype html><html><head>
<script type="application/ld+json">{"@type":"WebSite"}</script>
<script type="module" crossorigin src="./assets/index-A1.js"></script>
<link rel="modulepreload" crossorigin href="./assets/rolldown-runtime-B2.js">
<link rel="modulepreload" crossorigin href="./assets/react-C3.js">
<link rel="stylesheet" crossorigin href="./assets/index-D4.css">
</head><body><div id="root"></div></body></html>`;

// Texto que se comprime mal, para llegar a un tamaño con gzip sin depender de cuánto comprime.
const noise = (bytes: number) => {
  let seed = 7;
  let out = '';
  while (out.length < bytes) {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    out += String.fromCharCode(33 + ((seed >>> 16) % 90));
  }
  return out;
};

describe('el JavaScript inicial', () => {
  it('es el script de entrada de index.html y los que anuncia con modulepreload; no el CSS ni los datos en línea', () => {
    expect(initialScripts(HTML)).toEqual(['assets/index-A1.js', 'assets/rolldown-runtime-B2.js', 'assets/react-C3.js']);
  });

  it('suma también lo que esos archivos importan de entrada, aunque falte su modulepreload, sin los import dinámicos', () => {
    const imports: Record<string, string[]> = {
      'assets/index-A1.js': ['assets/react-C3.js', 'assets/comun-F6.js'],
      'assets/comun-F6.js': ['assets/react-C3.js', 'assets/hondo-G7.js'],
      'assets/hondo-G7.js': ['assets/comun-F6.js'],
    };
    expect(initialFiles(HTML, (f) => imports[f])).toEqual(['assets/index-A1.js', 'assets/react-C3.js', 'assets/comun-F6.js', 'assets/hondo-G7.js', 'assets/rolldown-runtime-B2.js']);
  });

  it('suma lo comprimido de todos y no reclama si está bajo el tope', () => {
    const files = [
      { fileName: 'assets/index-A1.js', code: noise(20_000), moduleIds: ['/repo/frontend/src/App.tsx', '/repo/frontend/src/puzzles/catalog.ts', '/repo/frontend/src/puzzles/regex/list.ts'] },
      { fileName: 'assets/react-C3.js', code: noise(10_000), moduleIds: ['/repo/frontend/node_modules/react/index.js'] },
    ];
    const report = initialReport(files, 100);
    expect(report.gzipBytes).toBe(files.reduce((sum, f) => sum + gzipSync(f.code, { level: GZIP_LEVEL }).length, 0));
    expect(report.problems).toEqual([]);
  });

  it('falla si pasa del tope, y nombra los archivos del más pesado al más liviano', () => {
    const files = [
      { fileName: 'assets/index-A1.js', code: noise(50_000), moduleIds: [] },
      { fileName: 'assets/programa-E5.js', code: noise(150_000), moduleIds: [] },
    ];
    const total = initialReport(files).gzipBytes;
    expect(initialReport(files, Math.ceil(total / 1024)).problems).toEqual([]);
    const [problem] = initialReport(files, Math.floor(total / 1024)).problems;
    expect(problem).toMatch(/^el JavaScript inicial pesa \d+\.\d KB con gzip y el tope es \d+ KB \(assets\/programa-E5\.js .* assets\/index-A1\.js/);
  });

  it('falla si los datos de un puzzle (sus enunciados y soluciones) o su componente entran al inicial, aunque quepan', () => {
    const files = [
      {
        fileName: 'assets/programa-E5.js',
        code: 'x',
        moduleIds: ['/repo/frontend/src/puzzles/catalog.ts', '/repo/frontend/src/puzzles/regex/puzzles.ts', '/repo/frontend/src/puzzles/laberinto/Laberinto.tsx'],
      },
    ];
    expect(initialReport(files).problems).toEqual([
      'los datos de los puzzles entraron al JavaScript inicial (assets/programa-E5.js: src/puzzles/regex/puzzles.ts, assets/programa-E5.js: src/puzzles/laberinto/Laberinto.tsx): el catálogo usa la lista de cada tipo (list.ts)',
    ]);
  });

  it('el catálogo, las llaves y la lista de cada tipo sí pueden ir; los datos de cada tipo, no', () => {
    for (const ok of ['src/puzzles/catalog.ts', 'src/puzzles/gates.ts', 'src/puzzles/types.ts', 'src/puzzles/banco/list.ts']) expect(isPuzzleData(`/r/frontend/${ok}`), ok).toBe(false);
    for (const bad of ['src/puzzles/banco/katas.ts', 'src/puzzles/laberinto/data.ts', 'src/puzzles/tuberias/puzzles.ts', 'src\\puzzles\\regex\\puzzles.ts']) expect(isPuzzleData(`/r/frontend/${bad}`), bad).toBe(true);
  });

  it('docs/DISEÑO.md dice el mismo tope, y nginx.conf comprime con el nivel que se mide', () => {
    const design = readFileSync(join(process.cwd(), '..', 'docs', 'DISEÑO.md'), 'utf8');
    expect(design).toMatch(new RegExp(`tope\\s+de\\s+${INITIAL_JS_BUDGET_KB}\\s+KB`));
    // Y con el mismo nivel de gzip que nginx.conf, que es el que se mide.
    const nginx = readFileSync(join(process.cwd(), 'nginx.conf'), 'utf8');
    expect(/^\s*gzip_comp_level\s+(\d+);/m.exec(nginx)?.[1]).toBe(String(GZIP_LEVEL));
  });
});

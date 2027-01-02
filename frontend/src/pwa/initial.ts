// El presupuesto del JavaScript inicial (#544): lo que el navegador baja antes de mostrar el inicio (el script de
// index.html y todo lo que importa de entrada, que Vite anuncia con `modulepreload`), comprimido con gzip de nivel 6,
// el de nginx.conf. Creció de 115 KB a unos 365 sin que nada avisara, porque el catálogo de los puzzles traía los datos
// completos de cada tipo y todas las pantallas iban en el paquete principal. El build falla si se pasa del tope o si
// los datos de un puzzle vuelven al inicial. docs/DISEÑO.md, «Carga por pista», dice el tope (initial.test.ts exige
// que sea este) y lo medido el día del cambio, con el ritmo al que crece.

import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

/** El tope, en KB (1024 bytes) comprimidos con gzip de nivel 6. Subirlo lo decide una persona. */
export const INITIAL_JS_BUDGET_KB = 200;

/** El nivel de gzip de nginx.conf (`gzip_comp_level`): se mide lo que baja de verdad. */
export const GZIP_LEVEL = 6;

/** Los scripts que nombra index.html: el de entrada y los que anuncia con `modulepreload`, en orden. */
export function initialScripts(html: string): string[] {
  const clean = (href: string) => href.replace(/^\.\//, '');
  const scripts = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)].map((m) => clean(m[1]));
  const preloads = [...html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)].map((m) => clean(m[1]));
  return [...new Set([...scripts, ...preloads])];
}

/**
 * Lo que se baja al abrir: lo que nombra index.html y, por si falta algún `modulepreload`, todo lo que esos archivos
 * importan de entrada (`imports` del build, sin los import dinámicos), hasta el fondo.
 */
export function initialFiles(html: string, imports: (file: string) => readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const next of imports(file) ?? []) visit(next);
  };
  for (const file of initialScripts(html)) visit(file);
  return [...seen];
}

/** Un módulo que no puede entrar al inicial: los datos y los componentes de cada tipo de puzzle, fuera de su list.ts. */
export const isPuzzleData = (moduleId: string) => /[\\/]src[\\/]puzzles[\\/][^\\/]+[\\/]/.test(moduleId) && !/[\\/]list\.ts$/.test(moduleId);

export interface InitialFile {
  fileName: string;
  code: string;
  moduleIds: readonly string[];
}

export interface InitialReport {
  /** El total comprimido, en bytes. */
  gzipBytes: number;
  /** Lo que está mal, en una línea cada cosa; vacío si está en orden. */
  problems: string[];
}

export function initialReport(files: readonly InitialFile[], budgetKb = INITIAL_JS_BUDGET_KB): InitialReport {
  const sizes = files.map((f) => ({ name: f.fileName, gzip: gzipSync(f.code, { level: GZIP_LEVEL }).length }));
  const gzipBytes = sizes.reduce((sum, s) => sum + s.gzip, 0);
  const problems: string[] = [];
  const kb = (bytes: number) => (bytes / 1024).toFixed(1);
  if (gzipBytes > budgetKb * 1024) {
    const detail = [...sizes].sort((a, b) => b.gzip - a.gzip).map((s) => `${s.name} ${kb(s.gzip)} KB`).join(', ');
    problems.push(`el JavaScript inicial pesa ${kb(gzipBytes)} KB con gzip y el tope es ${budgetKb} KB (${detail})`);
  }
  const data = files.flatMap((f) => f.moduleIds.filter(isPuzzleData).map((id) => `${f.fileName}: ${id.replace(/^.*?[\\/]src[\\/]/, 'src/')}`));
  if (data.length > 0) problems.push(`los datos de los puzzles entraron al JavaScript inicial (${data.join(', ')}): el catálogo usa la lista de cada tipo (list.ts)`);
  return { gzipBytes, problems };
}

/** Revisa el build: lo que se baja al abrir, contra el tope. */
export function initialBudget(budgetKb = INITIAL_JS_BUDGET_KB): Plugin {
  return {
    name: 'poliglota-initial-budget',
    apply: 'build',
    writeBundle(_options, bundle) {
      const html = bundle['index.html'];
      // Sin index.html o sin scripts, no hay qué medir: eso es un error, no un presupuesto cumplido.
      if (!html || html.type !== 'asset') this.error('el build no trae index.html: no se puede medir el JavaScript inicial');
      const names = initialFiles(String(html.source), (name) => {
        const chunk = bundle[name];
        return chunk?.type === 'chunk' ? chunk.imports : undefined;
      });
      if (names.length === 0) this.error('index.html no baja ningún script: no se puede medir el JavaScript inicial');
      const files = names.map((name): InitialFile => {
        const chunk = bundle[name];
        if (!chunk || chunk.type !== 'chunk') this.error(`index.html baja ${name}, que no está en el build`);
        return { fileName: name, code: chunk.code, moduleIds: chunk.moduleIds };
      });
      const { gzipBytes, problems } = initialReport(files, budgetKb);
      if (problems.length > 0) this.error(`Presupuesto del JavaScript inicial: ${problems.join('; ')}`);
      this.info(`JavaScript inicial: ${(gzipBytes / 1024).toFixed(1)} KB con gzip (tope ${budgetKb} KB)`);
    },
  };
}

// El revisor de tipos de los talleres de TypeScript: el compilador de verdad, con sus mensajes en español. Sucrase solo
// quita los tipos, así que con él un `const tons: number = "doce"` corre como si nada, y quien aprende TypeScript no
// vería nunca un error de tipos.
//
// Pesa (el compilador, las bibliotecas de ES2022 y los mensajes): va en un archivo aparte que el worker de los programas
// baja la primera vez que alguien comprueba un taller de TypeScript (games.ts), y que la app no guarda al instalarse
// (pwa/build.ts). El nombre de este archivo es el de ese archivo del build.

import ts from 'typescript';
import messages from '../../node_modules/typescript/lib/es/diagnosticMessages.generated.json';
import type { TypeCheck } from './types';

const LIBS = import.meta.glob<string>(
  [
    '../../node_modules/typescript/lib/lib.es5.d.ts',
    '../../node_modules/typescript/lib/lib.decorators*.d.ts',
    '../../node_modules/typescript/lib/lib.es201*.d.ts',
    '../../node_modules/typescript/lib/lib.es202[012]*.d.ts',
    '!../../node_modules/typescript/lib/*.full.d.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
);

const PROGRAM = '/taller.ts';
const CONSOLE = '/consola.d.ts';
const FILES = new Map([
  // Lo que hay además de la biblioteca de JavaScript: la consola de los talleres (fakeConsole), y nada del navegador.
  [CONSOLE, 'declare const console: { log(...data: unknown[]): void; info(...data: unknown[]): void; warn(...data: unknown[]): void; error(...data: unknown[]): void };'],
  ...Object.entries(LIBS).map(([path, text]) => [`/lib/${path.split('/').pop()!}`, text] as const),
]);
const OPTIONS: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  noEmit: true,
  types: [],
  // El programa es un módulo, no un script global: un `const name` propio no choca con nada.
  moduleDetection: ts.ModuleDetectionKind.Force,
};

/** Las bibliotecas no cambian entre una corrida y otra: se leen una vez. */
const parsed = new Map<string, ts.SourceFile>();

// Es parte del compilador (así lee los mensajes `tsc --locale es`), pero no de sus tipos públicos.
(ts as unknown as { setLocalizedDiagnosticMessages(m: Record<string, string>): void }).setLocalizedDiagnosticMessages(messages);

function hostOf(code: string): ts.CompilerHost {
  return {
    fileExists: (file) => file === PROGRAM || FILES.has(file),
    readFile: (file) => (file === PROGRAM ? code : FILES.get(file)),
    getSourceFile(file, version) {
      if (file === PROGRAM) return ts.createSourceFile(file, code, version);
      const text = FILES.get(file);
      if (text === undefined) return undefined;
      const known = parsed.get(file) ?? ts.createSourceFile(file, text, version);
      parsed.set(file, known);
      return known;
    },
    getDefaultLibFileName: () => '/lib/lib.es2022.d.ts',
    getDefaultLibLocation: () => '/lib',
    writeFile() {},
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (file) => file,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  };
}

const explain = (kind: string, line: number, d: ts.Diagnostic) => {
  // Solo la primera frase: lo que sigue es el detalle de por qué, con más niveles cada vez.
  const text = typeof d.messageText === 'string' ? d.messageText : d.messageText.messageText;
  return `Línea ${line}: ${kind}: ${text}`;
};

/** Una línea que siempre da error: si no lo da, el programa apagó el revisor. */
const WITNESS = '{ const witness: number = ""; }';

/**
 * Revisa los tipos del programa y, además, de los fragmentos que pide el paso (`Inspect.types`): cada uno va después del
 * programa, en su propio bloque y en una sola línea, así todo se revisa de una vez y un error se sabe de quién es.
 */
export function checkTypes(code: string, snippets: readonly string[] = []): TypeCheck {
  // La sintaxis primero y sola: una llave sin cerrar se comería los fragmentos.
  const { parseDiagnostics } = ts.createSourceFile(PROGRAM, code, ts.ScriptTarget.ES2022) as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] };
  const lineOf = (text: string, at = 0) => text.slice(0, at).split('\n').length;
  if (parseDiagnostics.length > 0) {
    const first = parseDiagnostics[0];
    return { errors: [explain('error de sintaxis', lineOf(code, first.start), first)], snippets: snippets.map(() => false) };
  }
  // El `;` cierra una última línea sin punto y coma, que si no seguiría en el bloque.
  const own = code.split('\n').length;
  const whole = [code, ';', ...snippets.map((s) => `{ ${s.replace(/\s*\n\s*/g, ' ')} }`), WITNESS].join('\n');
  const program = ts.createProgram([PROGRAM, CONSOLE], OPTIONS, hostOf(whole));
  const file = program.getSourceFile(PROGRAM)!;
  const found = [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)].map((d) => ({ d, line: lineOf(whole, d.start) }));
  // Con `// @ts-nocheck` al comienzo el compilador calla entero, y cualquier tipo pasaría por bueno.
  if (!found.some((f) => f.line === own + 2 + snippets.length)) {
    return { errors: ['Línea 1: error de tipos: «// @ts-nocheck» apaga la revisión de tipos. Bórralo para comprobar el paso.'], snippets: snippets.map(() => false) };
  }
  return {
    errors: found.filter((f) => f.line <= own).map((f) => explain('error de tipos', f.line, f.d)),
    snippets: snippets.map((_, i) => !found.some((f) => f.line === own + 2 + i)),
  };
}

/** Lee las bibliotecas por adelantado: la primera revisión es la lenta, y no tiene por qué contar como del programa. */
export function warmUp(): void {
  checkTypes('');
}

/**
 * Lee un programa de JavaScript con JSX, sin revisar tipos ni correr nada: lo usa el lector de los talleres de React
 * (jsx-reader.ts). Va aquí para que los dos usen el mismo compilador, en el mismo archivo del build, y no se baje dos
 * veces. Devuelve el árbol o el primer error de sintaxis, con su línea y en español.
 */
export function parseJsx(code: string): { file: ts.SourceFile; error: string | null } {
  const file = ts.createSourceFile('/componente.jsx', code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JSX) as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] };
  const first = file.parseDiagnostics[0];
  if (!first) return { file, error: null };
  return { file, error: explain('error de sintaxis', code.slice(0, first.start ?? 0).split('\n').length, first) };
}

export { ts };

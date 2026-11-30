// El simulador contra GNU: cada caso de cases.ts tiene que dar, byte a byte, lo que bash y coreutils escribieron con
// LC_ALL=C (guardado en gnu.json por generate-gnu.mjs). Si un caso cambia, hay que volver a generar gnu.json.

import { describe, expect, it } from 'vitest';
import { CASE_FILE, SIM_CASES } from './cases';
import gnu from './gnu.json';
import { commandShell, fieldList, pipelineShell, posixToJs, runPipeline, shellQuote, splitLines } from './sim';

const stored = new Map(gnu.cases.map((c) => [c.name, c]));

describe('el simulador da lo mismo que GNU coreutils (LC_ALL=C)', () => {
  it('gnu.json tiene justo los casos de cases.ts: si no, hay que volver a generarlo', () => {
    expect(gnu.cases.map((c) => c.name)).toEqual(SIM_CASES.map((c) => c.name));
    expect(gnu.generatedWith.LC_ALL).toBe('C');
  });

  it.each(SIM_CASES.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const real = stored.get(c.name)!;
    // La línea que corrió GNU es la que el simulador escribe hoy: si cambió, gnu.json está viejo.
    expect(pipelineShell(CASE_FILE, c.pipeline)).toBe(real.shell);
    const outputs = runPipeline(c.input, c.pipeline);
    expect(outputs.at(-1) ?? c.input).toBe(real.output);
  });

  it('cubre todos los comandos y banderas', () => {
    const shells = SIM_CASES.flatMap((c) => c.pipeline.map(commandShell));
    const has = (re: RegExp) => shells.some((s) => re.test(s));
    for (const re of [
      /^grep -v /,
      /^grep -i /,
      /^grep -c /,
      /^grep -E /,
      /^sort -n$/,
      /^sort -r$/,
      /^sort -u$/,
      /^sort .*-t,/,
      /^sort .*-k\d,\d/,
      /^sort -k\d$/,
      /^uniq -c$/,
      /^head -n \d+$/,
      /^tail -n \d+$/,
      /^wc -l$/,
      /^cut -d. -f/,
      /^cut -d' ' -f/,
      /^tr '/,
      /^tr -d /,
      /^rev$/,
      /^nl$/,
      /^awk '\{print \$\d\}'$/,
    ]) {
      expect(has(re), String(re)).toBe(true);
    }
  });
});

describe('las piezas del simulador', () => {
  it('las líneas de un texto: la última cuenta aunque no tenga salto, y una vacía al final también', () => {
    expect(splitLines('')).toEqual([]);
    expect(splitLines('a\nb')).toEqual(['a', 'b']);
    expect(splitLines('a\nb\n')).toEqual(['a', 'b']);
    expect(splitLines('a\n\n')).toEqual(['a', '']);
  });

  it('traduce las expresiones de POSIX a JavaScript', () => {
    expect(posixToJs('a+b', false)).toBe('a\\+b');
    expect(posixToJs('a+b', true)).toBe('a+b');
    expect(posixToJs('a\\|b', false)).toBe('a|b');
    expect(posixToJs('*b', false)).toBe('\\*b');
    expect(posixToJs('a^b$c$', false)).toBe('a\\^b\\$c$');
    expect(posixToJs('[[:digit:]\\]', false)).toBe('[0-9\\\\]');
    expect(() => posixToJs('[abc', false)).toThrow();
  });

  it('lee las listas de campos de cut', () => {
    const f = fieldList('1,3-4,6-');
    expect([1, 2, 3, 4, 5, 6, 9].map(f)).toEqual([true, false, true, true, false, true, true]);
    expect(() => fieldList('0')).toThrow();
    expect(() => fieldList('3-1')).toThrow();
  });

  it('pone comillas solo donde hacen falta', () => {
    expect(shellQuote('404')).toBe('404');
    expect(shellQuote(',')).toBe(',');
    expect(shellQuote('^#')).toBe("'^#'");
    expect(shellQuote(' ')).toBe("' '");
    expect(shellQuote('-v')).toBe("'-v'");
    expect(shellQuote("it's")).toBe("'it'\\''s'");
    expect(pipelineShell('ventas.csv', [{ name: 'cut', delimiter: ' ', fields: '1' }, { name: 'sort', r: true, n: true }])).toBe(
      "cat ventas.csv | cut -d' ' -f1 | sort -rn",
    );
  });
});

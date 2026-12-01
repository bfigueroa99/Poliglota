// El corredor de las Transmisiones: un programa que lee su entrada (en `INPUT`, y en Python también por la entrada
// estándar) e imprime la respuesta, en los tres lenguajes del navegador.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../../test/python';
import { runScript } from './script';

const INPUT = '3\n4\n5';

describe('JavaScript y TypeScript', () => {
  it('la entrada está en INPUT y lo impreso queda en la salida', async () => {
    const out = await runScript('javascript', "const n = INPUT.split('\\n').map(Number);\nconsole.log(n.reduce((a, b) => a + b));", INPUT);
    expect(out).toEqual({ output: [{ kind: 'out', text: '12' }], error: null });
  });

  it('TypeScript quita los tipos', async () => {
    const out = await runScript('typescript', "const n: number[] = INPUT.split('\\n').map(Number);\nconsole.log(Math.max(...n));", INPUT, options);
    expect(out.output.map((l) => l.text)).toEqual(['5']);
  });

  it('un error dice su línea', async () => {
    const out = await runScript('javascript', 'console.log(1);\nnull.x;', INPUT);
    expect(out.output.map((l) => l.text)).toEqual(['1']);
    expect(out.error).toMatch(/^Línea 2: TypeError/);
  });
});

describe('Python', { timeout: 60_000 }, () => {
  it('la entrada está en INPUT', async () => {
    const out = await runScript('python', 'print(sum(int(x) for x in INPUT.splitlines()))', INPUT, options);
    expect(out).toEqual({ output: [{ kind: 'out', text: '12' }], error: null });
  });

  it('y también en la entrada estándar: input() lee una línea y sys.stdin el resto', async () => {
    const out = await runScript('python', 'import sys\nfirst = input()\nrest = sys.stdin.read().split()\nprint(first, rest)', INPUT, options);
    expect(out.error).toBeNull();
    expect(out.output.map((l) => l.text)).toEqual(["3 ['4', '5']"]);
  });

  it('una entrada grande llega entera, con sys.stdin.read() y con input() línea por línea', async () => {
    // Con 347 líneas (unos 8,7 KB), Pyodide cortaba en 8 KB lo que devolvía `stdin` de una vez.
    const big = Array.from({ length: 1000 }, (_, i) => `${i},${i * 7},${i * 13},12345,67890`).join('\n');
    const read = await runScript('python', 'import sys\ndata = sys.stdin.read()\nprint(len(data.splitlines()), len(data))', big, options);
    expect(read.output.map((l) => l.text)).toEqual([`1000 ${big.length + 1}`]);
    const lines = await runScript('python', 'n = 0\ntry:\n    while True:\n        input()\n        n += 1\nexcept EOFError:\n    pass\nprint(n)', big, options);
    expect(lines.output.map((l) => l.text)).toEqual(['1000']);
    // Y con letras de más de un byte.
    const accents = await runScript('python', 'import sys\nprint(sys.stdin.read().count("ñ"))', 'ñ'.repeat(5000), options);
    expect(accents.output.map((l) => l.text)).toEqual(['5000']);
  });

  it('cada corrida lee su entrada desde el comienzo', async () => {
    const code = 'import sys\nprint(len(sys.stdin.read().splitlines()))';
    expect((await runScript('python', code, INPUT, options)).output[0].text).toBe('3');
    expect((await runScript('python', code, 'a\nb', options)).output[0].text).toBe('2');
  });

  it('un error dice su línea', async () => {
    const out = await runScript('python', 'x = 1\nprint(INPUT[100])', INPUT, options);
    expect(out.error).toBe('Línea 2: IndexError: string index out of range');
  });
});

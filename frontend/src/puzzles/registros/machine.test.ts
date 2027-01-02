// La máquina de Registros. Primero, cada instrucción, los topes y cada mensaje de error, también con lo que escribiría
// alguien con mala intención o con un teclado raro: textos larguísimos, unicode que se parece a una `x`, etiquetas
// repetidas y saltos a etiquetas que no existen. Después, contra la referencia en Python: registros.casos.json trae
// 500 programas al azar (con semilla; casos_registros.py), bien escritos y rotos, y la máquina tiene que dar la misma
// salida, los mismos pasos, registros y memoria, y el mismo problema en la misma línea.

import { describe, expect, it } from 'vitest';
import casos from './registros.casos.json';
import { asmErrorText, assemble, describeStep, initialState, MAX_LINES, MAX_OUTPUT, MAX_SOURCE, MAX_STEPS, registersUsed, run, runErrorText, step, type AsmErrorCode, type Instr } from './machine';

interface Caso {
  source: string;
  input: number[];
  asm?: { code: string; line: number; token: string };
  out?: number[];
  steps?: number;
  read?: number;
  regs?: Record<string, number>;
  mem?: Record<string, number>;
  error?: { code: string; line: number; address?: number };
}
const C = (casos as unknown as { casos: Caso[] }).casos;

function prog(source: string): Instr[] {
  const a = assemble(source);
  if ('error' in a) throw new Error(`${source}: ${a.error.code} en la línea ${a.error.line}`);
  return a.program;
}
/** La salida, los pasos y el problema de correr un programa con una entrada. */
function runSource(source: string, input: number[] = []) {
  const r = run(prog(source), input);
  return { out: r.state.out, steps: r.state.steps, regs: r.state.regs, mem: r.state.mem, error: r.error };
}
function asm(source: string): { code: AsmErrorCode; line: number; token: string } | 'bien' {
  const a = assemble(source);
  return 'error' in a ? a.error : 'bien';
}

describe('cada instrucción', () => {
  it('li, add, sub y addi calculan en 32 bits con signo, y lo que pasa del máximo da la vuelta', () => {
    const r = runSource('li x5, 7\nli x6, -3\nadd x7, x5, x6\nsub x8, x6, x5\naddi x9, x5, -2048\nli x10, 2147483647\naddi x10, x10, 1\nsub x11, x0, x10');
    expect(r.regs.slice(5, 12)).toEqual([7, -3, 4, -10, -2041, -2147483648, -2147483648]);
    expect(r.steps).toBe(8);
  });

  it('x0 vale siempre 0: lo que se escribe ahí se pierde', () => {
    const r = runSource('li x0, 5\naddi x0, x0, 1\nin x0\nadd x5, x0, x0\nout x0', [9]);
    expect(r.regs[0]).toBe(0);
    expect(r.regs[5]).toBe(0);
    expect(r.out).toEqual([0]);
  });

  it('lw y sw van a desplazamiento(base), en palabras de 4 bytes: de 0 a 60', () => {
    const r = runSource('li x5, 11\nli x10, 8\nsw x5, 4(x10)\nlw x6, 12(x0)\nsw x6, -8(x10)\nlw x7, (x10)\nsw x5, 60(x0)', []);
    expect(r.regs.slice(5, 8)).toEqual([11, 11, 0]);
    expect(r.mem[3]).toBe(11);
    expect(r.mem[0]).toBe(11);
    expect(r.mem[15]).toBe(11);
    expect(r.error).toBeUndefined();
  });

  it('una dirección fuera de la memoria o que no es múltiplo de 4 detiene el programa en su línea', () => {
    expect(runSource('lw x5, 64(x0)').error).toEqual({ code: 'direccion', line: 1, address: 64 });
    expect(runSource('nop:\naddi x10, x0, -4\nsw x5, 0(x10)').error).toEqual({ code: 'direccion', line: 3, address: -4 });
    expect(runSource('lw x5, 2(x0)').error).toEqual({ code: 'alineada', line: 1, address: 2 });
    expect(runErrorText({ code: 'direccion', line: 3, address: -4 })).toBe('Línea 3: la dirección -4 está fuera de la memoria, que va de 0 a 60.');
    expect(runErrorText({ code: 'alineada', line: 1, address: 2 })).toBe(
      'Línea 1: la dirección 2 no es múltiplo de 4: cada palabra ocupa 4 bytes, así que `lw` y `sw` van a 0, 4, 8…',
    );
  });

  it('beq, bne y blt comparan dos registros (blt con signo); j salta siempre', () => {
    const src = (op: string) => `li x5, -1\nli x6, 1\n${op} x5, x6, si\nout x0\nj fin\nsi:\nout x6\nfin:`;
    expect(runSource(src('beq')).out).toEqual([0]);
    expect(runSource(src('bne')).out).toEqual([1]);
    expect(runSource(src('blt')).out).toEqual([1]);
    expect(runSource('li x5, 3\nli x6, 3\nbeq x5, x6, si\nout x0\nsi:\nout x5').out).toEqual([3]);
    expect(runSource('li x5, 3\nblt x5, x5, si\nout x0\nsi:').out).toEqual([0]);
  });

  it('in lee la entrada en orden; con la entrada vacía el programa termina ahí, y ese intento es un paso', () => {
    const r = runSource('otra:\nin x5\nout x5\nj otra', [4, -2]);
    expect(r.out).toEqual([4, -2]);
    expect(r.steps).toBe(3 * 2 + 1);
    expect(r.error).toBeUndefined();
    expect(runSource('in x5\nout x5\nout x5', []).out).toEqual([]);
  });

  it('el programa termina al pasar de su última instrucción, o al saltar a una etiqueta puesta al final', () => {
    expect(runSource('li x5, 2\nout x5').steps).toBe(2);
    expect(runSource('j fin\nout x0\nfin:').out).toEqual([]);
  });
});

describe('los topes', () => {
  it(`un ciclo que no termina se corta a los ${MAX_STEPS} pasos, con un mensaje claro`, () => {
    const r = runSource('# nada\notra:\n  j otra');
    expect(r.steps).toBe(MAX_STEPS);
    expect(r.error).toEqual({ code: 'pasos', line: 3 });
    expect(runErrorText(r.error!)).toBe('Línea 3: el programa llegó a 5.000 pasos sin terminar. ¿Hay un ciclo que no sale nunca?');
  });

  it(`uno que escribe sin fin se corta a los ${MAX_OUTPUT} números`, () => {
    const r = runSource('otra:\nout x5\nj otra');
    expect(r.out).toHaveLength(MAX_OUTPUT);
    expect(r.error).toEqual({ code: 'salida', line: 2 });
  });

  it(`el programa entero: ${MAX_SOURCE} caracteres y ${MAX_LINES} líneas; más no se lee`, () => {
    const ok = `in x5${' '.repeat(MAX_SOURCE - 5)}`;
    expect(asm(ok)).toBe('bien');
    expect(asm(`${ok} `)).toEqual({ code: 'largo-texto', line: 0, token: '' });
    // Un emoji son dos unidades, como en el campo del navegador.
    expect(asm(`in x5 #${'😀'.repeat(996)}`)).toBe('bien');
    expect(asm(`in x5 #${'😀'.repeat(997)}`)).toEqual({ code: 'largo-texto', line: 0, token: '' });
    expect(asm('in x5\n'.repeat(MAX_LINES - 1) + 'in x5')).toBe('bien');
    expect(asm('in x5\n'.repeat(MAX_LINES))).toEqual({ code: 'lineas', line: 0, token: '' });
    expect(asmErrorText({ code: 'lineas', line: 0, token: '' })).toBe('El programa pasa de 80 líneas.');
  });

  it('una palabra larguísima se muestra cortada en el error, sin partir un emoji', () => {
    const e = asm(`li x5, ${'9'.repeat(40)}`);
    expect(e).toEqual({ code: 'rango', line: 1, token: `${'9'.repeat(24)}…` });
    const emoji = asm(`${'😀'.repeat(30)} x5`);
    expect(emoji).toEqual({ code: 'instruccion', line: 1, token: `${'😀'.repeat(24)}…` });
  });
});

describe('lo que se escribe mal', () => {
  it('cada problema dice su línea y qué se escribió', () => {
    const cases: [string, ReturnType<typeof asm>][] = [
      ['', { code: 'vacio', line: 0, token: '' }],
      ['# solo un comentario\n   \nfin:', { code: 'vacio', line: 0, token: '' }],
      ['in x5\naddd x5, x6, x7', { code: 'instruccion', line: 2, token: 'addd' }],
      ['mul x5, x6, x7', { code: 'instruccion', line: 1, token: 'mul' }],
      ['add x5 x6 x7', { code: 'operandos', line: 1, token: 'add' }],
      ['add x5, x6,', { code: 'operandos', line: 1, token: 'add' }],
      ['in', { code: 'operandos', line: 1, token: 'in' }],
      ['out x5, x6', { code: 'operandos', line: 1, token: 'out' }],
      ['in x32', { code: 'registro', line: 1, token: 'x32' }],
      ['in x05', { code: 'registro', line: 1, token: 'x05' }],
      ['in t0', { code: 'registro', line: 1, token: 't0' }],
      ['li x5, 0x10', { code: 'numero', line: 1, token: '0x10' }],
      ['li x5, 1.5', { code: 'numero', line: 1, token: '1.5' }],
      ['addi x5, x5, 2048', { code: 'rango', line: 1, token: '2048' }],
      ['li x5, 2147483648', { code: 'rango', line: 1, token: '2147483648' }],
      ['li x5, 99999999999', { code: 'rango', line: 1, token: '99999999999' }],
      ['lw x5, x10', { code: 'memoria', line: 1, token: 'x10' }],
      ['lw x5, 4(x10', { code: 'memoria', line: 1, token: '4(x10' }],
      ['sw x5, 4096(x10)', { code: 'rango', line: 1, token: '4096' }],
      ['9x: in x5', { code: 'etiqueta', line: 1, token: '9x' }],
      ['x5: in x5', { code: 'etiqueta', line: 1, token: 'x5' }],
      ['j 5a', { code: 'etiqueta', line: 1, token: '5a' }],
      ['otra:\nin x5\notra:\nj otra', { code: 'etiqueta-repetida', line: 3, token: 'otra' }],
      ['in x5\nj fin\nbeq x5, x0, nada', { code: 'etiqueta-desconocida', line: 2, token: 'fin' }],
      ['j Fin\nfin:', { code: 'etiqueta-desconocida', line: 1, token: 'Fin' }],
    ];
    for (const [src, want] of cases) expect(asm(src), JSON.stringify(src)).toEqual(want);
    // Con ceros de más a la izquierda, un número chico sigue cabiendo.
    expect(asm('li x5, -00000000000000000001')).toBe('bien');
  });

  it('el primer problema, en el orden de las líneas, es el que se informa; las etiquetas sin poner, al final', () => {
    expect(asm('j nada\naddd x5')).toEqual({ code: 'instruccion', line: 2, token: 'addd' });
    expect(asm('a:\na:\nin x99')).toEqual({ code: 'etiqueta-repetida', line: 2, token: 'a' });
  });

  it('unicode que se parece a lo de siempre no pasa: una х cirílica, dígitos anchos, un espacio de ancho cero, İ', () => {
    expect(asm('in х5')).toMatchObject({ code: 'registro', token: 'х5' });
    expect(asm('in x５')).toMatchObject({ code: 'registro' });
    expect(asm('in x\u200b5')).toMatchObject({ code: 'registro' });
    expect(asm('İn x5')).toMatchObject({ code: 'instruccion', token: 'İn' });
    expect(asm('li x5, ٣')).toMatchObject({ code: 'numero' });
    expect(asm('in x5\u2028')).toMatchObject({ code: 'registro' });
  });

  it('tab, espacio duro, CRLF, mayúsculas y comentarios sí; las etiquetas distinguen mayúsculas', () => {
    const base = prog('otra:\n  in x5\n  out x5\n  j otra');
    for (const src of ['otra:\tIN X5\r\n\u00a0OUT\u00a0x5 # escribe\r\nJ otra', 'otra: in x5 # con: dos puntos, y comas\nout x5\nj otra', 'otra:in x5\nout   x5\nj    otra']) {
      expect(
        prog(src).map((i) => [i.op, i.rd, i.rs1, i.target]),
        JSON.stringify(src),
      ).toEqual(base.map((i) => [i.op, i.rd, i.rs1, i.target]));
    }
    expect(asm('Otra:\notra:\nj Otra')).toBe('bien');
    // Dos etiquetas en la misma línea marcan el mismo lugar.
    const two = prog('a: b: in x5\nj b\nj a');
    expect(two.map((i) => i.target)).toEqual([-1, 0, 0]);
  });

  it('cada mensaje se entiende solo y nombra lo escrito', () => {
    expect(asmErrorText({ code: 'instruccion', line: 2, token: 'addd' })).toBe(
      'Línea 2: `addd` no es una instrucción de este procesador. Tiene `li`, `add`, `sub`, `addi`, `lw`, `sw`, `beq`, `bne`, `blt`, `j`, `in`, `out`.',
    );
    expect(asmErrorText({ code: 'operandos', line: 1, token: 'add' })).toBe('Línea 1: `add` se escribe así: `add x5, x6, x7`, con los operandos separados por comas.');
    expect(asmErrorText({ code: 'etiqueta-desconocida', line: 2, token: 'fin' })).toBe('Línea 2: no hay ninguna etiqueta `fin`. Se pone así, al comienzo de una línea: `fin:`.');
    expect(asmErrorText({ code: 'etiqueta-repetida', line: 3, token: 'otra' })).toBe('Línea 3: la etiqueta `otra` ya estaba puesta más arriba: cada una marca un solo lugar.');
    expect(asmErrorText({ code: 'registro', line: 1, token: 'x32' })).toBe('Línea 1: `x32` no es un registro: van de `x0` a `x31`.');
    expect(asmErrorText({ code: 'vacio', line: 0, token: '' })).toBe('El programa no tiene ninguna instrucción.');
    // Una comilla invertida no cierra el código del mensaje.
    expect(asmErrorText({ code: 'registro', line: 1, token: '`x5' })).toBe("Línea 1: `'x5` no es un registro: van de `x0` a `x31`.");
  });
});

describe('paso a paso', () => {
  it('step no cambia el estado anterior, y describeStep dice qué hizo cada instrucción', () => {
    const p = prog('in x5\nsw x5, 4(x0)\nlw x6, 4(x0)\nbeq x5, x6, igual\nout x0\nigual:\nout x6\nin x7');
    const input = [9];
    let s = initialState();
    const said: string[] = [];
    while (!s.done) {
      const before = s;
      said.push(describeStep(p, input, before));
      const r = step(p, input, before);
      expect('error' in r).toBe(false);
      expect(before.steps).toBe(said.length - 1);
      s = r.state;
    }
    expect(said).toEqual([
      '`in x5`: x5 ← 9.',
      '`sw x5, 4(x0)`: la dirección 4 ← 9.',
      '`lw x6, 4(x0)`: x6 ← 9, de la dirección 4.',
      '`beq x5, x6, igual`: salta a igual.',
      '`out x6`: escribe 9.',
      '`in x7`: la entrada está vacía y el programa termina.',
    ]);
    expect(s.out).toEqual([9]);
    expect(s.steps).toBe(6);
    expect(registersUsed(p)).toEqual([0, 5, 6, 7]);
    // Un estado terminado no cambia más.
    expect(step(p, input, s)).toEqual({ state: s });
  });
});

describe('contra la referencia en Python', () => {
  it('los 500 casos dan la misma salida, pasos, registros, memoria y el mismo problema en la misma línea', () => {
    const seen = new Set<string>();
    for (const [k, c] of C.entries()) {
      const a = assemble(c.source);
      const label = `caso ${k}: ${JSON.stringify(c.source.slice(0, 80))}`;
      if (c.asm) {
        expect('error' in a ? a.error : 'bien', label).toEqual(c.asm);
        seen.add(c.asm.code);
        continue;
      }
      expect('error' in a ? a.error : 'bien', label).toBe('bien');
      if ('error' in a) continue;
      const r = run(a.program, c.input);
      const regs = Object.fromEntries(r.state.regs.flatMap((v, i) => (v ? [[String(i), v]] : [])));
      const mem = Object.fromEntries(r.state.mem.flatMap((v, i) => (v ? [[String(4 * i), v]] : [])));
      expect({ out: r.state.out, steps: r.state.steps, read: r.state.read, regs, mem, error: r.error }, label).toEqual({ out: c.out, steps: c.steps, read: c.read, regs: c.regs, mem: c.mem, error: c.error });
      seen.add(c.error?.code ?? 'corre');
    }
    // Cada problema aparece en los casos, y también muchos programas que corren hasta el final.
    expect([...seen].sort()).toEqual(
      ['alineada', 'corre', 'direccion', 'etiqueta', 'etiqueta-desconocida', 'etiqueta-repetida', 'instruccion', 'largo-texto', 'memoria', 'numero', 'operandos', 'pasos', 'rango', 'registro', 'salida', 'vacio'].sort(),
    );
    expect(C.filter((c) => !c.asm && !c.error).length).toBeGreaterThan(100);
  });
});

// La máquina de Registros: un procesador de juguete con un subconjunto del ensamblador tipo RISC-V de la pista
// Arquitectura del computador, más dos instrucciones propias para leer la entrada y escribir la salida. Sin DOM ni
// React: `assemble` lee el texto y `step` corre una instrucción. Las reglas son las del «Cómo se juega» (index.ts), y
// casos_registros.py, escrita aparte y de otra forma, las comprueba en cientos de programas al azar (machine.test.ts).
//
// - 32 registros de 32 bits con signo, de `x0` a `x31`; `x0` vale siempre 0 y lo que se escribe ahí se pierde.
// - Una memoria de 16 palabras de 4 bytes: direcciones 0, 4, … 60, todas en 0 al empezar.
// - `in` lee el siguiente número de la entrada; con la entrada vacía, el programa termina. `out` escribe en la salida.
// - El programa también termina al pasar de su última instrucción (o al saltar a una etiqueta puesta al final).
// - Un tope de pasos corta un ciclo que no termina, y otro de salida, uno que escribe sin fin. Lo que arma texto
//   también tiene tope: el programa entero, sus líneas y la salida.

/** Cuánto puede medir lo escrito, en caracteres y en líneas. */
export const MAX_SOURCE = 2000;
export const MAX_LINES = 80;
/** Instrucciones que corre una entrada antes de cortarla. */
export const MAX_STEPS = 5000;
/** Números que puede escribir en la salida. */
export const MAX_OUTPUT = 64;
/** Palabras de memoria: direcciones de 0 a 4 · (MEMORY_WORDS − 1). */
export const MEMORY_WORDS = 16;
export const REGISTERS = 32;

export const OPS = ['li', 'add', 'sub', 'addi', 'lw', 'sw', 'beq', 'bne', 'blt', 'j', 'in', 'out'] as const;
export type Op = (typeof OPS)[number];

/** Cómo se escribe cada instrucción: lo que dice el error cuando sobran o faltan operandos. */
export const FORMS: Readonly<Record<Op, string>> = {
  li: 'li x5, 7',
  add: 'add x5, x6, x7',
  sub: 'sub x5, x6, x7',
  addi: 'addi x5, x6, 1',
  lw: 'lw x5, 0(x10)',
  sw: 'sw x5, 0(x10)',
  beq: 'beq x5, x6, etiqueta',
  bne: 'bne x5, x6, etiqueta',
  blt: 'blt x5, x6, etiqueta',
  j: 'j etiqueta',
  in: 'in x5',
  out: 'out x5',
};

export interface Instr {
  op: Op;
  /** La línea del texto, desde 1. */
  line: number;
  /** La instrucción como la escribió el jugador, sin etiquetas ni comentario. */
  text: string;
  rd: number;
  rs1: number;
  rs2: number;
  imm: number;
  /** A qué instrucción salta (su índice; el largo del programa es «al final»), y con qué nombre. */
  target: number;
  label: string;
}

export type AsmErrorCode = 'largo-texto' | 'lineas' | 'vacio' | 'instruccion' | 'operandos' | 'registro' | 'numero' | 'rango' | 'memoria' | 'etiqueta' | 'etiqueta-repetida' | 'etiqueta-desconocida';

export interface AsmError {
  code: AsmErrorCode;
  /** La línea del problema, desde 1; 0 si es del programa entero. */
  line: number;
  /** Lo que se escribió mal (recortado), o la instrucción cuando faltan operandos. */
  token: string;
}

export type Assembled = { program: Instr[]; labels: Map<string, number> } | { error: AsmError };

// Solo estos separan palabras: el espacio, el tab y el espacio duro que pega un teléfono. Cualquier otro carácter es
// parte de lo escrito, y una palabra con uno raro no calza con nada.
const SPACES = /[\t\u00a0]/g;
const REGISTER = /^x([0-9]|[12][0-9]|3[01])$/;
// Cualquier cantidad de dígitos: uno que no cabe es un problema de rango, no de forma.
const NUMBER = /^[+-]?[0-9]+$/;
const LABEL = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MEMORY = /^([\s\S]*)\(([\s\S]*)\)$/;
const IMM12 = [-2048, 2047] as const;
const INT32 = [-(2 ** 31), 2 ** 31 - 1] as const;

/** Minúsculas solo en ASCII: `toLowerCase` cambia letras de otros alfabetos, y una `İ` no es una `i`. */
const asciiLower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
/** Lo que se muestra de una palabra en un error: corta (por caracteres, sin partir un emoji), para que una línea enorme no llene el aviso. */
const clip = (s: string) => {
  const chars = Array.from(s);
  return chars.length > 24 ? `${chars.slice(0, 24).join('')}…` : s;
};
/** Quita los espacios de los bordes: solo el espacio (los demás ya se cambiaron por él). `trim` quitaría también otros. */
const trim = (s: string) => s.replace(/^ +| +$/g, '');

const ARITY: Readonly<Record<Op, number>> = {
  li: 2,
  add: 3,
  sub: 3,
  addi: 3,
  lw: 2,
  sw: 2,
  beq: 3,
  bne: 3,
  blt: 3,
  j: 1,
  in: 1,
  out: 1,
};

class Fail extends Error {
  constructor(readonly error: AsmError) {
    super(error.code);
  }
}

function register(token: string, line: number): number {
  const m = REGISTER.exec(asciiLower(token));
  if (!m) throw new Fail({ code: 'registro', line, token: clip(token) });
  return Number(m[1]);
}

function number(token: string, line: number, [lo, hi]: readonly [number, number]): number {
  if (!NUMBER.test(token)) throw new Fail({ code: 'numero', line, token: clip(token) });
  const n = Number(token);
  if (n < lo || n > hi) throw new Fail({ code: 'rango', line, token: clip(token) });
  return n;
}

/** `8(x10)`, `(x10)` o `-4(x2)`: el desplazamiento y el registro base. */
function memory(token: string, line: number): [number, number] {
  const m = MEMORY.exec(token);
  if (!m) throw new Fail({ code: 'memoria', line, token: clip(token) });
  const off = trim(m[1]);
  return [off === '' ? 0 : number(off, line, IMM12), register(trim(m[2]), line)];
}

/** Lee el programa entero. El primer problema, en el orden de las líneas, es el que se informa. */
export function assemble(source: string): Assembled {
  // En unidades UTF-16, como el `maxLength` del campo.
  if (source.length > MAX_SOURCE) return { error: { code: 'largo-texto', line: 0, token: '' } };
  const lines = source.split('\n');
  if (lines.length > MAX_LINES) return { error: { code: 'lineas', line: 0, token: '' } };
  const program: Instr[] = [];
  const labels = new Map<string, number>();
  const uses: { name: string; line: number; instr: Instr }[] = [];
  try {
    for (const [k, raw] of lines.entries()) {
      const line = k + 1;
      let rest = raw.replace(/\r$/, '').replace(SPACES, ' ');
      const hash = rest.indexOf('#');
      if (hash >= 0) rest = rest.slice(0, hash);
      rest = trim(rest);
      // Las etiquetas del comienzo: la primera palabra, si trae `:`, es una etiqueta (y puede seguir otra).
      for (;;) {
        const word = rest.split(' ', 1)[0];
        const colon = word.indexOf(':');
        if (colon < 0) break;
        const name = word.slice(0, colon);
        if (!LABEL.test(name) || REGISTER.test(asciiLower(name))) throw new Fail({ code: 'etiqueta', line, token: clip(name) });
        if (labels.has(name))
          throw new Fail({
            code: 'etiqueta-repetida',
            line,
            token: clip(name),
          });
        labels.set(name, program.length);
        rest = trim(rest.slice(colon + 1));
      }
      if (rest === '') continue;
      const space = rest.indexOf(' ');
      const word = space < 0 ? rest : rest.slice(0, space);
      const op = asciiLower(word) as Op;
      if (!(OPS as readonly string[]).includes(op)) throw new Fail({ code: 'instruccion', line, token: clip(word) });
      const tail = space < 0 ? '' : trim(rest.slice(space + 1));
      const args = tail === '' ? [] : tail.split(',').map(trim);
      if (args.length !== ARITY[op] || args.some((a) => a === '')) throw new Fail({ code: 'operandos', line, token: op });
      const instr: Instr = {
        op,
        line,
        text: rest,
        rd: 0,
        rs1: 0,
        rs2: 0,
        imm: 0,
        target: -1,
        label: '',
      };
      const jump = (name: string) => {
        if (!LABEL.test(name)) throw new Fail({ code: 'etiqueta', line, token: clip(name) });
        instr.label = name;
        uses.push({ name, line, instr });
      };
      switch (op) {
        case 'li':
          instr.rd = register(args[0], line);
          instr.imm = number(args[1], line, INT32);
          break;
        case 'add':
        case 'sub':
          instr.rd = register(args[0], line);
          instr.rs1 = register(args[1], line);
          instr.rs2 = register(args[2], line);
          break;
        case 'addi':
          instr.rd = register(args[0], line);
          instr.rs1 = register(args[1], line);
          instr.imm = number(args[2], line, IMM12);
          break;
        case 'lw':
          instr.rd = register(args[0], line);
          [instr.imm, instr.rs1] = memory(args[1], line);
          break;
        case 'sw':
          instr.rs2 = register(args[0], line);
          [instr.imm, instr.rs1] = memory(args[1], line);
          break;
        case 'beq':
        case 'bne':
        case 'blt':
          instr.rs1 = register(args[0], line);
          instr.rs2 = register(args[1], line);
          jump(args[2]);
          break;
        case 'j':
          jump(args[0]);
          break;
        case 'in':
          instr.rd = register(args[0], line);
          break;
        case 'out':
          instr.rs1 = register(args[0], line);
          break;
      }
      program.push(instr);
    }
    for (const u of uses) {
      const target = labels.get(u.name);
      if (target === undefined)
        throw new Fail({
          code: 'etiqueta-desconocida',
          line: u.line,
          token: clip(u.name),
        });
      u.instr.target = target;
    }
  } catch (e) {
    if (e instanceof Fail) return { error: e.error };
    throw e;
  }
  if (program.length === 0) return { error: { code: 'vacio', line: 0, token: '' } };
  return { program, labels };
}

/** Lo que dice un problema al leer el programa, en mini-markdown. */
export function asmErrorText(e: AsmError): string {
  const at = e.line > 0 ? `Línea ${e.line}: ` : '';
  // Una comilla invertida en lo escrito cerraría el código del mensaje antes de tiempo.
  const t = `\`${e.token.replace(/`/g, "'")}\``;
  switch (e.code) {
    case 'largo-texto':
      return `El programa pasa de ${MAX_SOURCE} caracteres.`;
    case 'lineas':
      return `El programa pasa de ${MAX_LINES} líneas.`;
    case 'vacio':
      return 'El programa no tiene ninguna instrucción.';
    case 'instruccion':
      return `${at}${t} no es una instrucción de este procesador. Tiene ${OPS.map((o) => `\`${o}\``).join(', ')}.`;
    case 'operandos':
      return `${at}\`${e.token}\` se escribe así: \`${FORMS[e.token as Op]}\`, con los operandos separados por comas.`;
    case 'registro':
      return `${at}${t} no es un registro: van de \`x0\` a \`x31\`.`;
    case 'numero':
      return `${at}${t} no es un número entero, como \`7\` o \`-4\`.`;
    case 'rango':
      return `${at}${t} no cabe: \`addi\`, \`lw\` y \`sw\` llevan un número de -2048 a 2047, y \`li\`, uno de 32 bits con signo.`;
    case 'memoria':
      return `${at}${t} no es una dirección: se escribe como \`0(x10)\`, el desplazamiento y el registro base entre paréntesis.`;
    case 'etiqueta':
      return `${at}${t} no sirve de etiqueta: empieza con una letra o \`_\`, sigue con letras, dígitos o \`_\`, y no se llama como un registro.`;
    case 'etiqueta-repetida':
      return `${at}la etiqueta ${t} ya estaba puesta más arriba: cada una marca un solo lugar.`;
    case 'etiqueta-desconocida':
      return `${at}no hay ninguna etiqueta ${t}. Se pone así, al comienzo de una línea: \`${e.token}:\`.`;
  }
}

export interface State {
  /** La instrucción que sigue (su índice); el largo del programa es «terminó». */
  pc: number;
  regs: number[];
  mem: number[];
  /** Cuántos números de la entrada ya se leyeron. */
  read: number;
  out: number[];
  steps: number;
  done: boolean;
}

export type RunErrorCode = 'pasos' | 'salida' | 'direccion' | 'alineada';

export interface RunError {
  code: RunErrorCode;
  line: number;
  /** La dirección, en `direccion` y `alineada`. */
  address?: number;
}

export function initialState(): State {
  return {
    pc: 0,
    regs: Array<number>(REGISTERS).fill(0),
    mem: Array<number>(MEMORY_WORDS).fill(0),
    read: 0,
    out: [],
    steps: 0,
    done: false,
  };
}

/** Suma o resta de 32 bits con signo: lo que pasa del máximo da la vuelta, como en el procesador. */
const wrap = (n: number) => n | 0;

/**
 * Corre una instrucción y devuelve el estado siguiente (uno nuevo: el anterior no cambia), o el problema que la
 * detuvo. Un estado terminado no cambia más.
 */
export function step(program: readonly Instr[], input: readonly number[], s: State): { state: State } | { error: RunError; state: State } {
  if (s.done) return { state: s };
  if (s.pc >= program.length) return { state: { ...s, done: true } };
  const ins = program[s.pc];
  if (s.steps >= MAX_STEPS) return { error: { code: 'pasos', line: ins.line }, state: s };
  const regs = [...s.regs];
  const next: State = { ...s, regs, steps: s.steps + 1, pc: s.pc + 1 };
  const set = (r: number, v: number) => {
    if (r !== 0) regs[r] = wrap(v);
  };
  const address = (): number | RunError => {
    const a = s.regs[ins.rs1] + ins.imm;
    if (a < 0 || a > 4 * (MEMORY_WORDS - 1)) return { code: 'direccion', line: ins.line, address: a };
    if (a % 4 !== 0) return { code: 'alineada', line: ins.line, address: a };
    return a;
  };
  switch (ins.op) {
    case 'li':
      set(ins.rd, ins.imm);
      break;
    case 'add':
      set(ins.rd, s.regs[ins.rs1] + s.regs[ins.rs2]);
      break;
    case 'sub':
      set(ins.rd, s.regs[ins.rs1] - s.regs[ins.rs2]);
      break;
    case 'addi':
      set(ins.rd, s.regs[ins.rs1] + ins.imm);
      break;
    case 'lw': {
      const a = address();
      if (typeof a !== 'number') return { error: a, state: s };
      set(ins.rd, s.mem[a / 4]);
      break;
    }
    case 'sw': {
      const a = address();
      if (typeof a !== 'number') return { error: a, state: s };
      next.mem = [...s.mem];
      next.mem[a / 4] = s.regs[ins.rs2];
      break;
    }
    case 'beq':
      if (s.regs[ins.rs1] === s.regs[ins.rs2]) next.pc = ins.target;
      break;
    case 'bne':
      if (s.regs[ins.rs1] !== s.regs[ins.rs2]) next.pc = ins.target;
      break;
    case 'blt':
      if (s.regs[ins.rs1] < s.regs[ins.rs2]) next.pc = ins.target;
      break;
    case 'j':
      next.pc = ins.target;
      break;
    case 'in':
      // Con la entrada vacía, el programa termina ahí: ese intento cuenta como un paso.
      if (s.read >= input.length) return { state: { ...next, pc: s.pc, done: true } };
      set(ins.rd, input[s.read]);
      next.read = s.read + 1;
      break;
    case 'out':
      if (s.out.length >= MAX_OUTPUT) return { error: { code: 'salida', line: ins.line }, state: s };
      next.out = [...s.out, s.regs[ins.rs1]];
      break;
  }
  if (next.pc >= program.length) next.done = true;
  return { state: next };
}

export interface RunResult {
  state: State;
  error?: RunError;
}

/** Corre el programa entero con una entrada, hasta que termina o se detiene por un problema. */
export function run(program: readonly Instr[], input: readonly number[]): RunResult {
  let s = initialState();
  for (;;) {
    const r = step(program, input, s);
    if ('error' in r) return { state: r.state, error: r.error };
    s = r.state;
    if (s.done) return { state: s };
  }
}

/** Lo que dice un problema al correr, en mini-markdown. */
export function runErrorText(e: RunError): string {
  const at = `Línea ${e.line}: `;
  switch (e.code) {
    case 'pasos':
      return `${at}el programa llegó a ${MAX_STEPS.toLocaleString('es-CL')} pasos sin terminar. ¿Hay un ciclo que no sale nunca?`;
    case 'salida':
      return `${at}la salida ya tiene ${MAX_OUTPUT} números y esta instrucción escribiría otro: ningún puzzle pide tantos.`;
    case 'direccion':
      return `${at}la dirección ${e.address} está fuera de la memoria, que va de 0 a ${4 * (MEMORY_WORDS - 1)}.`;
    case 'alineada':
      return `${at}la dirección ${e.address} no es múltiplo de 4: cada palabra ocupa 4 bytes, así que \`lw\` y \`sw\` van a 0, 4, 8…`;
  }
}

/** Los registros que nombra el programa, en orden: los que vale la pena mostrar. */
export function registersUsed(program: readonly Instr[]): number[] {
  const used = new Set<number>();
  for (const i of program) {
    switch (i.op) {
      case 'li':
      case 'in':
        used.add(i.rd);
        break;
      case 'add':
      case 'sub':
        used.add(i.rd).add(i.rs1).add(i.rs2);
        break;
      case 'addi':
      case 'lw':
        used.add(i.rd).add(i.rs1);
        break;
      case 'sw':
        used.add(i.rs2).add(i.rs1);
        break;
      case 'beq':
      case 'bne':
      case 'blt':
        used.add(i.rs1).add(i.rs2);
        break;
      case 'out':
        used.add(i.rs1);
        break;
      case 'j':
        break;
    }
  }
  return [...used].sort((a, b) => a - b);
}

/** Lo que hizo una instrucción, en palabras: lo que anuncia «Un paso» y lo que se lee en la traza. */
export function describeStep(program: readonly Instr[], input: readonly number[], before: State): string {
  const ins = program[before.pc];
  const code = `\`${ins.text}\``;
  const r = before.regs;
  const jumps = ins.op === 'j' || (ins.op === 'beq' && r[ins.rs1] === r[ins.rs2]) || (ins.op === 'bne' && r[ins.rs1] !== r[ins.rs2]) || (ins.op === 'blt' && r[ins.rs1] < r[ins.rs2]);
  switch (ins.op) {
    case 'li':
      return `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : ins.imm}.`;
    case 'add':
      return `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : wrap(r[ins.rs1] + r[ins.rs2])}.`;
    case 'sub':
      return `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : wrap(r[ins.rs1] - r[ins.rs2])}.`;
    case 'addi':
      return `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : wrap(r[ins.rs1] + ins.imm)}.`;
    case 'lw':
      return `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : before.mem[(r[ins.rs1] + ins.imm) / 4]}, de la dirección ${r[ins.rs1] + ins.imm}.`;
    case 'sw':
      return `${code}: la dirección ${r[ins.rs1] + ins.imm} ← ${r[ins.rs2]}.`;
    case 'beq':
    case 'bne':
    case 'blt':
    case 'j':
      return jumps ? `${code}: salta a ${ins.label}.` : `${code}: no salta.`;
    case 'in':
      return before.read < input.length ? `${code}: x${ins.rd} ← ${ins.rd === 0 ? 0 : input[before.read]}.` : `${code}: la entrada está vacía y el programa termina.`;
    case 'out':
      return `${code}: escribe ${r[ins.rs1]}.`;
  }
}

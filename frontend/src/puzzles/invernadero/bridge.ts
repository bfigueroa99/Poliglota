// El puente: corre el programa del jugador en su computador, en cualquier lenguaje, y le hace de bot. Lo que el
// programa escribe en su salida estándar son órdenes (una por línea); lo que lee de su entrada estándar, las
// respuestas. Lo que escribe en su salida de errores pasa tal cual a la terminal, para que pueda depurar.
//
// Al terminar, el puente imprime un código de repetición (replay.ts) que se pega en el puzzle: el navegador vuelve
// a correr esas acciones en su propio simulador, así que no tiene que creerle al puente.
//
// Solo usa Node: se empaqueta en un archivo (`invernadero.mjs`, ver build-bridge.ts) que se descarga desde el puzzle.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { encodeReplay } from './replay';
import { Bay, GROW, type BayDef } from './sim';

export interface BridgeOptions {
  /** Cuánto se espera la próxima orden antes de cortar (el programa quizá espera algo que no llegó). */
  idleMs?: number;
  /** Cuánto se espera a que el programa se cierre después de terminar la corrida. */
  graceMs?: number;
  /** Dónde va la salida de errores del programa: a la terminal (en el puente de verdad) o a las pruebas. */
  stderr?: 'inherit' | ((text: string) => void);
}

export interface BridgeResult {
  bay: Bay;
  code: string;
  /** Por qué terminó, si no fue que el programa se cerró solo: para explicarlo en la terminal. */
  problem: string | null;
}

export function runBridge(puzzleId: string, def: BayDef, command: readonly string[], options: BridgeOptions = {}): Promise<BridgeResult> {
  const { idleMs = 10_000, graceMs = 3_000, stderr = 'inherit' } = options;
  const bay = new Bay(def);
  let problem: string | null = null;

  return new Promise((resolve, reject) => {
    const child = spawn(command[0], command.slice(1), {
      stdio: ['pipe', 'pipe', stderr === 'inherit' ? 'inherit' : 'pipe'],
      // Python guarda lo que escribe si la salida no es una terminal: así cada orden sale al tiro.
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      windowsHide: true,
    });
    // Con stdio en 'pipe', la entrada y la salida existen siempre.
    const stdin = child.stdin!;
    const stdout = child.stdout!;
    if (typeof stderr === 'function') child.stderr?.on('data', (chunk: Buffer) => stderr(chunk.toString()));
    // Si el programa se cierra mientras el puente le escribe, no es un error del puente.
    stdin.on('error', () => {});

    let idle: NodeJS.Timeout | undefined;
    let grace: NodeJS.Timeout | undefined;
    const stop = (why: string) => {
      problem ??= why;
      child.kill();
    };
    const armIdle = () => {
      clearTimeout(idle);
      idle = setTimeout(
        () => stop(`tu programa no mandó ninguna orden en ${idleMs / 1000} s. ¿Espera una respuesta que no llegó, o no vació la salida (flush) después de escribir?`),
        idleMs,
      );
    };
    armIdle();

    let afterEnd = 0;
    const lines = createInterface({ input: stdout });
    lines.on('line', (line) => {
      armIdle();
      const reply = bay.handle(line);
      stdin.write(`${reply}\n`);
      if (bay.status !== 'running' && !grace) {
        // La corrida terminó: el programa debería cerrarse al recibir «end». Si no, se corta.
        grace = setTimeout(() => stop('la corrida terminó y tu programa siguió abierto: ciérralo al recibir «end».'), graceMs);
      }
      if (reply === 'end' && ++afterEnd > 1000) stop('la corrida terminó y tu programa siguió mandando órdenes: ciérralo al recibir «end».');
    });

    child.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(idle);
      clearTimeout(grace);
      reject(new Error(err.code === 'ENOENT' ? `no encontré «${command[0]}». ¿Está instalado y en el PATH?` : err.message));
    });
    child.on('close', (exitCode, signal) => {
      clearTimeout(idle);
      clearTimeout(grace);
      if (!problem && exitCode && bay.status === 'running') problem = `tu programa terminó con el código ${exitCode}: mira el error más arriba.`;
      if (!problem && signal && bay.status === 'running') problem = `tu programa se cortó (${signal}).`;
      resolve({ bay, code: encodeReplay(puzzleId, bay.actions), problem });
    });
  });
}

/** La bahía en texto, para la terminal: `@` es el bot. Las mayúsculas son plantas maduras y `x`, plaga. */
export function drawBay(bay: Bay): string {
  const glyph = (x: number, y: number) => {
    if (x === bay.x && y === bay.y) return '@';
    const c = bay.at(x, y)!;
    if (c.floor === 'pillar') return '#';
    if (!c.crop) return c.floor === 'dark' ? ':' : '.';
    if (c.pest) return 'x';
    const letter = c.crop[0];
    return c.age >= GROW[c.crop] ? letter.toUpperCase() : letter;
  };
  const rows: string[] = [];
  for (let y = 0; y < bay.height; y++) rows.push(Array.from({ length: bay.width }, (_, x) => glyph(x, y)).join(' '));
  return rows.join('\n');
}

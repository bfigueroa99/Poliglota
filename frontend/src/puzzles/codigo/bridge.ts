// El puente: corre el programa del jugador en su computador, en cualquier lenguaje, y le hace de juego. Lo que el
// programa escribe en su salida estándar son órdenes (una por línea); lo que lee de su entrada estándar, las
// respuestas. Lo que escribe en su salida de errores pasa tal cual a la terminal, para que pueda depurar.
//
// Es común a los juegos de programar: cada uno pone su sesión (quién contesta las líneas) y arma con ella su
// resultado y su código para el puzzle (invernadero/bridge.ts, fabrica/bridge.ts). Solo usa Node.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export interface BridgeOptions {
  /** Cuánto se espera la próxima orden antes de cortar (el programa quizá espera algo que no llegó). */
  idleMs?: number;
  /** Cuánto se espera a que el programa se cierre después de terminar la corrida. */
  graceMs?: number;
  /** Dónde va la salida de errores del programa: a la terminal (en el puente de verdad) o a las pruebas. */
  stderr?: 'inherit' | ((text: string) => void);
}

/** Lo que contesta las líneas: el simulador del juego. */
export interface Session {
  handle(line: string): string;
  /** Si la corrida ya terminó (el programa debería cerrarse al recibir «end»). */
  finished(): boolean;
}

export function runProcess(session: Session, command: readonly string[], options: BridgeOptions = {}): Promise<{ problem: string | null }> {
  const { idleMs = 10_000, graceMs = 3_000, stderr = 'inherit' } = options;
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
      const reply = session.handle(line);
      stdin.write(`${reply}\n`);
      if (session.finished() && !grace) {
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
      if (!problem && exitCode && !session.finished()) problem = `tu programa terminó con el código ${exitCode}: mira el error más arriba.`;
      if (!problem && signal && !session.finished()) problem = `tu programa se cortó (${signal}).`;
      resolve({ problem });
    });
  });
}

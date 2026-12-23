// Lo que comparten las bibliotecas de los juegos de programar (el Invernadero, la Fábrica): cómo se corta un programa
// cuando el juego terminó y cómo se explica un error de escritura o que Python no cargue.

/** Se lanza cuando el juego ya no acepta órdenes (la corrida terminó): corta el programa sin que sea un error. */
export const RUN_ENDED = Symbol('fin de la corrida');

/** Un error del programa que el juego sabe explicar: una dirección o un nombre que no existen. */
export class BotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BotError';
  }
}

export function show(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

export const DIRECTIONS_HELP = '"north", "south", "east" o "west"';

/** Pide un texto: si falta o no es texto, el error dice qué faltaba. */
export function word(fn: string, value: unknown, what: string): string {
  if (typeof value !== 'string') throw new BotError(`${fn}: falta ${what}, entre comillas`);
  return value;
}

/** Pide un número entero. */
export function int(fn: string, value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new BotError(`${fn}: ${name} tiene que ser un número entero`);
  return value;
}

/** Por qué no cargó Python (Pyodide). Se guarda en el dispositivo la primera vez que se usa: sin red y sin eso, no hay cómo. */
export function pythonLoadError(err: unknown, online: boolean): string {
  if (!online) return 'Python se baja la primera vez que lo usas, y ahora no hay conexión. Prueba de nuevo cuando vuelva.';
  return `No pude cargar Python: ${err instanceof Error ? err.message : String(err)}`;
}

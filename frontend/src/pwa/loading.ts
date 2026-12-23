// Lo que se baja aparte y puede no llegar sin red (una pista, los puzzles, los talleres): su falla se marca, para que
// ui/LoadBoundary.tsx diga qué pasó en vez de tomarla por un error del programa.

export class LoadError extends Error {
  constructor(cause: unknown) {
    super('No se pudo cargar una parte de la app', { cause });
    this.name = 'LoadError';
  }
}

/** Marca como `LoadError` la falla de algo que se baja. */
export function loading<T>(part: Promise<T>): Promise<T> {
  return part.catch((cause) => {
    throw new LoadError(cause);
  });
}

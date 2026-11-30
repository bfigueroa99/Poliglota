// Corre el JavaScript de la zona de código, aislado de la página: un worker no ve el DOM ni el progreso. Va
// mandando cada línea de consola a medida que sale; la página corta el worker si tarda demasiado.

type Out = { kind: 'log' | 'error'; text: string } | { kind: 'done' } | { kind: 'fail'; text: string };

const send = (m: Out) => (self as unknown as Worker).postMessage(m);

function show(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

const fakeConsole = {
  log: (...args: unknown[]) => send({ kind: 'log', text: args.map(show).join(' ') }),
  info: (...args: unknown[]) => send({ kind: 'log', text: args.map(show).join(' ') }),
  warn: (...args: unknown[]) => send({ kind: 'error', text: args.map(show).join(' ') }),
  error: (...args: unknown[]) => send({ kind: 'error', text: args.map(show).join(' ') }),
};

self.onmessage = async (e: MessageEvent<string>) => {
  try {
    // El código corre como cuerpo de una función async: así se puede usar await arriba de todo.
    const run = new Function('console', `return (async () => {\n${e.data}\n})();`) as (c: typeof fakeConsole) => Promise<unknown>;
    await run(fakeConsole);
    send({ kind: 'done' });
  } catch (err) {
    send({ kind: 'fail', text: show(err) });
  }
};

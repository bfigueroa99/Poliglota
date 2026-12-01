// Lo común de las bibliotecas de Python de los juegos de programar: la misma en el navegador (Pyodide) y en los
// iniciadores del puente. Solo cambia cómo viaja una línea (`_send`): en el navegador es una función de JavaScript;
// afuera, la entrada y la salida estándar.

/** La base: `_ask` manda una línea y se cierra sin error cuando el juego responde «end». */
export const PYTHON_BASE = `
import sys as _sys


class BotError(Exception):
    pass


def _ask(line):
    reply = _send(line)
    if reply == "end":
        # La corrida terminó: el programa se cierra sin error.
        raise SystemExit(0)
    return reply


def _word(fn, value, what):
    if not isinstance(value, str):
        raise BotError(f"{fn}: falta {what}, entre comillas")
    return value


def _int(fn, value, name):
    if not isinstance(value, int) or isinstance(value, bool):
        raise BotError(f"{fn}: {name} tiene que ser un número entero")
    return value
`;

/** Afuera, con el puente: una línea por la salida estándar y la respuesta por la entrada estándar. */
export const PYTHON_STDIO = `
def _send(line):
    print(line, flush=True)
    reply = _sys.stdin.readline()
    if not reply:
        raise SystemExit(0)
    return reply.strip()
`;

/**
 * En el navegador: corre el programa como un archivo `programa.py`, con los nombres de la biblioteca a la vista, y si
 * falla devuelve el error con la línea del programa (sin las líneas de la biblioteca, que no le dicen nada al jugador).
 */
export function pythonBrowserRun(names: readonly string[]): string {
  return `
import traceback as _traceback

def __bot_run(source):
    namespace = {"__name__": "__main__"}
    for _name in ${JSON.stringify([...names, 'BotError'])}:
        namespace[_name] = globals()[_name]
    try:
        exec(compile(source, "programa.py", "exec"), namespace)
    except SystemExit:
        pass
    except BaseException as error:
        frames = [f for f in _traceback.extract_tb(error.__traceback__) if f.filename == "programa.py"]
        where = f"Línea {frames[-1].lineno}: " if frames else ""
        if isinstance(error, SyntaxError) and error.lineno:
            where = f"Línea {error.lineno}: "
        return where + "".join(_traceback.format_exception_only(type(error), error)).strip()
    return None
`;
}

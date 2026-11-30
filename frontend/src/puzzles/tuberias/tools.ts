// Lo que se puede hacer con cada herramienta de la caja: qué banderas tiene, cómo llega al agregarla y todas las
// formas en que el jugador la puede dejar (para las pruebas: que todas corran y que nadie le gane al par).

import type { Command, CommandName, ToolSpec } from './model';

/** Las banderas de cada comando, con una palabra que dice qué hacen (se ve junto a la bandera). */
export const FLAG_HINTS: Partial<Record<CommandName, Record<string, string>>> = {
  grep: { v: 'las que no', i: 'ignora mayúsculas', c: 'cuenta', E: 'extendida' },
  sort: { n: 'números', r: 'al revés', u: 'sin repetir' },
  uniq: { c: 'cuenta' },
};

/** Las banderas que el puzzle deja usar en esta herramienta (si no dice, todas). */
export function toolFlags(tool: ToolSpec): string[] {
  const all = Object.keys(FLAG_HINTS[tool.name] ?? {});
  return 'flags' in tool && tool.flags ? tool.flags : all;
}

/** ¿Está puesta esta bandera? Las banderas son propiedades del comando con el nombre de la letra. */
export function hasFlag(cmd: Command, flag: string): boolean {
  return (cmd as unknown as Record<string, unknown>)[flag] === true;
}

/** El comando con la bandera puesta o quitada. Quitada, no queda la propiedad: así la tubería se compara limpia. */
export function withFlag(cmd: Command, flag: string, on: boolean): Command {
  const next = { ...cmd } as unknown as Record<string, unknown>;
  if (on) next[flag] = true;
  else delete next[flag];
  return next as unknown as Command;
}

/** El comando recién agregado: sin banderas y con el primer valor de cada lista. */
export function defaultCommand(tool: ToolSpec): Command {
  switch (tool.name) {
    case 'grep':
      return { name: 'grep', pattern: tool.patterns[0] };
    case 'head':
    case 'tail':
      return { name: tool.name, lines: tool.counts[0] };
    case 'cut':
      return { name: 'cut', delimiter: tool.delimiters[0], fields: tool.fields[0] };
    case 'tr':
      return { name: 'tr', ...tool.forms[0] };
    case 'awk':
      return { name: 'awk', field: tool.fields[0] };
    default:
      return { name: tool.name };
  }
}

/** Todas las combinaciones de banderas, empezando por ninguna. */
function subsets(flags: string[]): string[][] {
  return flags.reduce<string[][]>((acc, f) => [...acc, ...acc.map((s) => [...s, f])], [[]]);
}

/** Cada forma en que el jugador puede dejar esta herramienta. */
export function allCommands(tool: ToolSpec): Command[] {
  const bases: Command[] = (() => {
    switch (tool.name) {
      case 'grep':
        return tool.patterns.map((pattern): Command => ({ name: 'grep', pattern }));
      case 'sort': {
        const keys = [undefined, ...(tool.keys ?? [])];
        const seps = [undefined, ...(tool.separators ?? [])];
        return keys.flatMap((key) =>
          seps.map((separator): Command => ({
            name: 'sort',
            ...(key !== undefined && { key }),
            ...(separator !== undefined && { separator }),
          })),
        );
      }
      case 'head':
      case 'tail':
        return tool.counts.map((lines): Command => ({ name: tool.name, lines }));
      case 'cut':
        return tool.delimiters.flatMap((delimiter) => tool.fields.map((fields): Command => ({ name: 'cut', delimiter, fields })));
      case 'tr':
        return tool.forms.map((form): Command => ({ name: 'tr', ...form }));
      case 'awk':
        return tool.fields.map((field): Command => ({ name: 'awk', field }));
      default:
        return [{ name: tool.name }];
    }
  })();
  const flagSets = subsets(toolFlags(tool));
  return bases.flatMap((base) => flagSets.map((set) => set.reduce((cmd, f) => withFlag(cmd, f, true), base)));
}

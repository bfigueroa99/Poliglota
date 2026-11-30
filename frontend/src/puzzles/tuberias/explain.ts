// Qué hace cada comando, en palabras. Se ve bajo cada paso mientras se arma (cambia al tocar una bandera) y en la
// explicación de la tubería resuelta: es lo didáctico de ver la salida de cada paso.

import { expandTrSet, type Command } from './sim';

/** Un carácter dicho para leer después de «por»: «,», «un espacio», «un salto de línea». */
function charName(ch: string): string {
  if (ch === '\n') return 'un salto de línea';
  if (ch === ' ') return 'un espacio';
  if (ch === '\t') return 'un tabulador';
  return `«${ch}»`;
}

/** Un carácter dicho para leer después de «cada»: «,», «espacio», «salto de línea». */
const charBare = (ch: string) => charName(ch).replace(/^un /, '');

/** Los campos de una lista de cut o de una clave de sort, dichos en palabras. */
function fieldsName(list: string): string {
  const parts = list.split(',').map((p) => {
    const m = /^(\d*)-(\d*)$/.exec(p);
    if (!m) return p;
    if (!m[2]) return `del ${m[1]} en adelante`;
    if (!m[1]) return `del 1 al ${m[2]}`;
    return `del ${m[1]} al ${m[2]}`;
  });
  const one = parts.length === 1 && /^\d+$/.test(parts[0]);
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
  return one ? `el campo ${joined}` : `los campos ${joined}`;
}

/** ¿El patrón es texto tal cual, sin nada que una regex lea distinto? */
const isPlain = (pattern: string) => /^[A-Za-z0-9 _,:@%=/'"-]+$/.test(pattern);

function grepText(c: Extract<Command, { name: 'grep' }>): string {
  const p = c.pattern;
  const no = c.v ? 'no ' : '';
  let where: string;
  const starts = /^\^([A-Za-z0-9 _,:@%=/#-]+)$/.exec(p);
  const ends = /^([A-Za-z0-9 _,:@%=/#-]+)\$$/.exec(p);
  if (starts) where = `que ${no}empiezan con \`${starts[1]}\``;
  else if (ends) where = `que ${no}terminan en \`${ends[1]}\``;
  else if (isPlain(p)) where = `donde ${no}aparece \`${p}\``;
  else where = `donde ${no}calza el patrón \`${p}\``;
  let text = `${c.c ? 'cuenta' : 'deja solo'} las líneas ${where}`;
  if (c.i) text += ', sin distinguir mayúsculas de minúsculas';
  if (p.includes('|')) text += c.E ? ' (con `-E`, la barra `|` quiere decir «o»)' : ' (sin `-E`, la barra `|` es un carácter más)';
  return text;
}

function sortText(c: Extract<Command, { name: 'sort' }>): string {
  let text = 'ordena las líneas';
  if (c.key !== undefined) {
    const [from, to] = c.key.split(',');
    text += to === undefined ? ` desde el campo ${from} hasta el final` : from === to ? ` por el campo ${from}` : ` por los campos del ${from} al ${to}`;
    text += c.separator !== undefined ? ` (campos separados por ${charName(c.separator)})` : ' (campos separados por espacios)';
  }
  const how = c.n
    ? `como números, ${c.r ? 'de mayor a menor' : 'de menor a mayor'}`
    : `alfabéticamente, ${c.r ? 'pero al revés' : 'carácter por carácter'}`;
  // Con la clave dicha entre paréntesis, el cómo va después de una coma.
  text += c.key !== undefined ? `, ${how}` : ` ${how}`;
  if (c.u) text += ', y deja una sola de cada repetida';
  return text;
}

/** Qué hace el comando, en una frase que empieza en minúscula (va después del comando). */
export function explain(c: Command): string {
  switch (c.name) {
    case 'grep':
      return grepText(c);
    case 'sort':
      return sortText(c);
    case 'uniq':
      return c.c
        ? 'junta en una las líneas repetidas que van seguidas, y antepone cuántas eran'
        : 'junta en una las líneas repetidas que van seguidas';
    case 'head':
      return c.lines === 1 ? 'deja solo la primera línea' : `deja las primeras ${c.lines} líneas`;
    case 'tail':
      return c.lines === 1 ? 'deja solo la última línea' : `deja las últimas ${c.lines} líneas`;
    case 'wc':
      return 'cuenta las líneas';
    case 'cut':
      return `corta cada línea en cada ${charBare(c.delimiter)} y deja ${fieldsName(c.fields)}`;
    case 'tr': {
      const set1 = expandTrSet(c.set1);
      if (c.d) return set1.length === 1 ? `borra cada ${charBare(set1[0])}` : `borra los caracteres de \`${c.set1}\``;
      const set2 = expandTrSet(c.set2 ?? '');
      if (set1.length === 1 && set2.length === 1) return `cambia cada ${charBare(set1[0])} por ${charName(set2[0])}`;
      if (set1.join('') === 'abcdefghijklmnopqrstuvwxyz' && set2.join('') === 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') return 'pasa las minúsculas a mayúsculas';
      if (set1.join('') === 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' && set2.join('') === 'abcdefghijklmnopqrstuvwxyz') return 'pasa las mayúsculas a minúsculas';
      return `cambia cada carácter de \`${c.set1}\` por el que le toca en \`${c.set2 ?? ''}\``;
    }
    case 'rev':
      return 'da vuelta cada línea, de atrás para adelante';
    case 'nl':
      return 'numera las líneas que no están vacías';
    case 'awk':
      return c.field === 0
        ? 'imprime cada línea entera'
        : `imprime la palabra ${c.field} de cada línea (awk separa por espacios, aunque vengan varios seguidos)`;
  }
}

/** Qué hace el `cat` del comienzo (el nombre del archivo ya está en el comando). */
export function explainCat(): string {
  return 'lee el archivo y lo pasa a la tubería';
}

// El motor de Permisos: un árbol chico de archivos y carpetas con dueño, grupo y modo, unos usuarios con sus grupos, y
// `chmod`, `chown` y `chgrp` como los de GNU coreutils en Linux, sin ACL, sin umask y sin setuid, setgid ni sticky.
// Nada corre de verdad: es un modelo puro, y sus pruebas (perms.test.ts) salen de correr lo mismo en Linux con
// usuarios de verdad. `root` no está en el modelo: quien escribe los comandos lo es, y a él los permisos no lo frenan.

/** Un archivo o una carpeta. La ruta va sin `/` al final y sin `./`: `privado`, `privado/notas.txt`. */
export interface Node {
  path: string;
  dir: boolean;
  owner: string;
  group: string;
  /** Los nueve bits de `rwxrwxrwx`, como número: 0o640 es `rw-r-----`. */
  mode: number;
}

export interface World {
  /** Cada usuario con sus grupos; el primero es el suyo (el de su nombre, casi siempre). */
  users: Readonly<Record<string, readonly string[]>>;
  /** Los grupos que existen: los de los usuarios y los que no tienen a nadie. */
  groups: readonly string[];
  nodes: readonly Node[];
}

/** Lo que una regla pide que alguien pueda (o no pueda) hacer. */
export type Action = 'leer' | 'escribir' | 'correr' | 'entrar' | 'listar' | 'crear' | 'borrar';

export interface Rule {
  user: string;
  action: Action;
  path: string;
  /** true: tiene que poder; false: no tiene que poder. */
  can: boolean;
}

/** Cómo se mira a un usuario frente a un archivo: como dueño, como alguien del grupo o como el resto. */
export type Who = 'u' | 'g' | 'o';

const SHIFT: Record<Who, number> = { u: 6, g: 3, o: 0 };
const BIT: Record<'r' | 'w' | 'x', number> = { r: 4, w: 2, x: 1 };

/** Lo que pide cada acción: sobre qué (el propio archivo o la carpeta que lo contiene) y qué letras. */
export const NEEDS: Readonly<Record<Action, { on: 'self' | 'parent'; perms: readonly ('r' | 'w' | 'x')[]; dir: boolean }>> = {
  leer: { on: 'self', perms: ['r'], dir: false },
  escribir: { on: 'self', perms: ['w'], dir: false },
  // Un script lo lee su intérprete: sin `r` no corre, aunque tenga `x`.
  correr: { on: 'self', perms: ['r', 'x'], dir: false },
  entrar: { on: 'self', perms: ['x'], dir: true },
  // `ls` a secas: los nombres salen de `r`. (`ls -l` pide además `x`, para mirar cada archivo.)
  listar: { on: 'self', perms: ['r'], dir: true },
  crear: { on: 'self', perms: ['w', 'x'], dir: true },
  // Borrar es cambiar la carpeta, no el archivo: los permisos del archivo no importan.
  borrar: { on: 'parent', perms: ['w', 'x'], dir: false },
};

export const parentOf = (path: string): string | null => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : null);

/** Las carpetas que hay que atravesar para llegar a `path`, de afuera hacia adentro (sin contarlo a él). */
export function ancestors(path: string): string[] {
  const parts = path.split('/');
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('/'));
}

export const nodeAt = (world: World, path: string): Node | undefined => world.nodes.find((n) => n.path === path);

/** Como quién se mira a `user` frente a `node`: dueño primero, después grupo, después el resto. Nunca se suman. */
export function whoIs(world: World, user: string, node: Node): Who {
  if (node.owner === user) return 'u';
  return (world.users[user] ?? []).includes(node.group) ? 'g' : 'o';
}

export const has = (node: Node, who: Who, perm: 'r' | 'w' | 'x'): boolean => (node.mode & (BIT[perm] << SHIFT[who])) !== 0;

/** `rwxr-x---`, y con `d` o `-` delante si se pide el tipo, como en `ls -l`. */
export function modeString(mode: number, dir?: boolean): string {
  const bits = (['u', 'g', 'o'] as const).map((who) => (['r', 'w', 'x'] as const).map((p) => ((mode & (BIT[p] << SHIFT[who])) !== 0 ? p : '-')).join('')).join('');
  return dir === undefined ? bits : `${dir ? 'd' : '-'}${bits}`;
}

/**
 * Lo mismo que `drwxr-x---`, en palabras, para un lector de pantalla: «carpeta; dueño lee, escribe, entra; grupo
 * lee, entra; resto nada».
 */
export function modeWords(mode: number, dir: boolean): string {
  const verbs = dir ? ['lee', 'escribe', 'entra'] : ['lee', 'escribe', 'ejecuta'];
  const part = (name: string, who: Who) => {
    const can = (['r', 'w', 'x'] as const).map((p, i) => ((mode & (BIT[p] << SHIFT[who])) !== 0 ? verbs[i] : null)).filter(Boolean);
    return `${name} ${can.length ? can.join(', ') : 'nada'}`;
  };
  return [dir ? 'carpeta' : 'archivo', part('dueño', 'u'), part('grupo', 'g'), part('resto', 'o')].join('; ');
}

export interface Verdict {
  /** Si `user` puede hacerlo. */
  ok: boolean;
  /** Por qué, en una frase en mini-markdown: «`bruno` es del grupo `equipo` de `informe.txt`, con `r--`.» */
  why: string;
}

const shown = (path: string, world: World) => (nodeAt(world, path)?.dir ? `${path}/` : path);

/** Las tres letras que le tocan a `who`: `r-x`. */
export const triplet = (node: Node, who: Who): string => modeString((node.mode >> SHIFT[who]) & 7).slice(6);

/** Si `user` puede hacer `action` sobre `path`, y por qué. */
export function check(world: World, user: string, action: Action, path: string): Verdict {
  const need = NEEDS[action];
  const target = need.on === 'parent' ? parentOf(path) : path;
  if (target === null) throw new Error(`«${action}» pide una carpeta que contenga a ${path}`);
  // Para llegar hay que atravesar, con `x`, cada carpeta de arriba.
  for (const dir of ancestors(target)) {
    const node = nodeAt(world, dir)!;
    const who = whoIs(world, user, node);
    if (!has(node, who, 'x')) {
      return { ok: false, why: `\`${user}\` no pasa por \`${dir}/\`: es ${whoText(node, who)}, con \`${triplet(node, who)}\`, sin \`x\`.` };
    }
  }
  const node = nodeAt(world, target)!;
  const who = whoIs(world, user, node);
  const missing = need.perms.filter((p) => !has(node, who, p));
  const as = `\`${user}\` es ${whoText(node, who)} de \`${shown(target, world)}\`, con \`${triplet(node, who)}\``;
  if (missing.length === 0) return { ok: true, why: `${as}.` };
  return { ok: false, why: `${as}: le falta \`${missing.join('')}\`.` };
}

function whoText(node: Node, who: Who): string {
  if (who === 'u') return 'el dueño';
  if (who === 'g') return `del grupo \`${node.group}\``;
  return `del resto (ni dueño ni del grupo \`${node.group}\`)`;
}

/** Cada regla, con si se cumple y por qué. */
export function evaluate(world: World, rules: readonly Rule[]): { rule: Rule; holds: boolean; why: string }[] {
  return rules.map((rule) => {
    const v = check(world, rule.user, rule.action, rule.path);
    return { rule, holds: v.ok === rule.can, why: v.why };
  });
}

/** Cómo se dice cada acción en una regla. */
const VERB: Record<Rule['action'], string> = {
  leer: 'lee',
  escribir: 'escribe en',
  correr: 'corre',
  entrar: 'entra en',
  listar: 've qué hay en',
  crear: 'crea archivos en',
  borrar: 'borra',
};

/** «`ana` lee `informe.txt`», «`carla` no entra en `privado/`». */
export function ruleText(rule: Rule, world: World): string {
  const dir = world.nodes.find((n) => n.path === rule.path)?.dir;
  return `\`${rule.user}\` ${rule.can ? '' : 'no '}${VERB[rule.action]} \`${rule.path}${dir ? '/' : ''}\``;
}

export const solved = (world: World, rules: readonly Rule[]): boolean => evaluate(world, rules).every((r) => r.holds);

// ───────────────────────────── los comandos ─────────────────────────────

export interface RunResult {
  ok: boolean;
  /** Lo que se le dice al jugador, en mini-markdown. */
  text: string;
  world: World;
  /** Si algo cambió: un comando que no cambia nada no cuenta. */
  changed: boolean;
}

const fail = (world: World, text: string): RunResult => ({ ok: false, text, world, changed: false });

/** Lo que hace un `chmod` con cada bit: ponerlo, quitarlo o dejarlo como estaba. */
export type ModeOp = (mode: number) => number;

const SPECIAL = 'setuid, setgid y el sticky bit no entran en este puzzle: solo `r`, `w` y `x`.';

/** Lee el modo de `chmod`: octal (`640`) o simbólico (`u+x`, `g-w,o=`). Devuelve la función o el error. */
export function parseMode(text: string): { op: ModeOp } | { error: string } {
  if (/^[0-7]+$/.test(text)) {
    const value = parseInt(text, 8);
    if (value > 0o7777) return { error: `\`${text}\` no es un modo: en octal son hasta cuatro cifras.` };
    if (value & 0o7000) return { error: `\`${text}\` trae una cuarta cifra que no es 0: ${SPECIAL}` };
    return { op: () => value };
  }
  if (/^\d+$/.test(text)) return { error: `\`${text}\` no es octal: cada cifra va de 0 a 7.` };
  const clauses = text.split(',');
  const steps: ModeOp[] = [];
  for (const clause of clauses) {
    const m = /^([ugoa]*)((?:[-+=][^-+=]*)+)$/.exec(clause);
    if (!m) return { error: `No entiendo \`${text}\`: se escribe como \`640\` o como \`u+x\`, \`g-w\`, \`o=\`.` };
    const special = /[st]/.exec(m[2]);
    if (special) {
      const what = special[0] === 's' ? 'setuid y setgid no entran' : 'el sticky bit no entra';
      return { error: `\`${m[2]}\` pide \`${special[0]}\`: ${what} en este puzzle; solo \`r\`, \`w\` y \`x\`.` };
    }
    if (m[1] === '') {
      return { error: `Di a quién: \`u\`, \`g\`, \`o\` o \`a\` antes del \`${m[2][0]}\`. Sin eso, \`chmod\` mira el umask, que este puzzle no tiene.` };
    }
    const who = new Set((m[1].includes('a') ? 'ugo' : m[1]).split('') as Who[]);
    const mask = [...who].reduce((acc, w) => acc | (7 << SHIFT[w]), 0);
    for (const [, sign, letters] of m[2].matchAll(/([-+=])([^-+=]*)/g)) {
      if (/X/.test(letters)) return { error: '`X` (mayúscula) no entra en este puzzle: usa `x`.' };
      if (/[ugo]/.test(letters)) return { error: `\`${sign}${letters}\` copia los permisos de otro; aquí se escriben las letras: \`r\`, \`w\` y \`x\`.` };
      if (!/^[rwx]*$/.test(letters)) return { error: `\`${letters}\` no son permisos: solo \`r\`, \`w\` y \`x\`.` };
      const bits = letters.split('').reduce((acc, p) => acc | BIT[p as 'r' | 'w' | 'x'], 0);
      const spread = [...who].reduce((acc, w) => acc | (bits << SHIFT[w]), 0);
      if (sign === '+') steps.push((mode) => mode | spread);
      else if (sign === '-') steps.push((mode) => mode & ~spread);
      else steps.push((mode) => (mode & ~mask) | spread);
    }
  }
  return { op: (mode) => steps.reduce((m2, step) => step(m2), mode) & 0o777 };
}

/** Las rutas que nombra un comando, con lo que hay dentro si va `-R`. */
function targets(world: World, names: readonly string[], recursive: boolean, cmd: string): { paths: string[] } | { error: string } {
  const paths: string[] = [];
  for (const raw of names) {
    const path = raw.replace(/^(\.\/)+/, '').replace(/\/+$/, '');
    const node = nodeAt(world, path);
    if (!node || raw.endsWith('/') && !node.dir) return { error: `${cmd}: no existe \`${raw}\`.` };
    paths.push(path);
    if (recursive && node.dir) for (const n of world.nodes) if (n.path.startsWith(`${path}/`)) paths.push(n.path);
  }
  return { paths: [...new Set(paths)] };
}

function apply(world: World, paths: readonly string[], change: (n: Node) => Node): { world: World; changed: string[] } {
  const set = new Set(paths);
  const changed: string[] = [];
  const nodes = world.nodes.map((n) => {
    if (!set.has(n.path)) return n;
    const next = change(n);
    if (next.mode !== n.mode || next.owner !== n.owner || next.group !== n.group) changed.push(n.path);
    return next;
  });
  return { world: { ...world, nodes }, changed };
}

/** `informe.txt` queda `-rw-r----- ana equipo`. */
const describe = (world: World, changed: readonly string[]): string => {
  if (changed.length === 0) return 'No cambió nada: ya estaba así.';
  const line = (p: string) => {
    const n = nodeAt(world, p)!;
    return `\`${shown(p, world)}\` queda \`${modeString(n.mode, n.dir)} ${n.owner} ${n.group}\``;
  };
  if (changed.length <= 3) return `${changed.map(line).join('; ')}.`;
  return `Cambiaron ${changed.length}: ${changed.slice(0, 2).map(line).join('; ')}, y ${changed.length - 2} más.`;
};

/** Corre una línea: `chmod`, `chown` o `chgrp`, con `-R` si se quiere y `sudo` delante si se quiere. */
export function run(world: World, line: string): RunResult {
  let words = line.trim().split(/\s+/).filter(Boolean);
  if (words[0] === 'sudo') words = words.slice(1);
  const [cmd, ...rest] = words;
  if (!cmd) return fail(world, 'Escribe un comando.');
  if (cmd !== 'chmod' && cmd !== 'chown' && cmd !== 'chgrp') {
    return fail(world, `Aquí solo hay \`chmod\`, \`chown\` y \`chgrp\`${cmd === 'ls' ? ': la lista de arriba ya es la de `ls -l`' : ''}.`);
  }
  let recursive = false;
  const args: string[] = [];
  for (const w of rest) {
    if (w === '-R' || w === '--recursive') recursive = true;
    // `-w`, `-x`… también son modos de chmod, no opciones.
    else if (w.startsWith('-') && !(cmd === 'chmod' && /^-[rwxst]+$/.test(w))) return fail(world, `${cmd}: la opción \`${w}\` no está en este puzzle; la que hay es \`-R\`.`);
    else args.push(w);
  }
  if (args.length < 2) return fail(world, `${cmd}: falta ${args.length === 0 ? (cmd === 'chmod' ? 'el modo y el archivo' : cmd === 'chown' ? 'el dueño y el archivo' : 'el grupo y el archivo') : 'el archivo'}.`);
  const [spec, ...names] = args;
  const found = targets(world, names, recursive, cmd);
  if ('error' in found) return fail(world, found.error);

  if (cmd === 'chmod') {
    const mode = parseMode(spec);
    if ('error' in mode) return fail(world, `chmod: ${mode.error}`);
    const out = apply(world, found.paths, (n) => ({ ...n, mode: mode.op(n.mode) }));
    return { ok: true, text: describe(out.world, out.changed), world: out.world, changed: out.changed.length > 0 };
  }

  let owner: string | null = null;
  let group: string | null = null;
  if (cmd === 'chgrp') group = spec;
  else if (spec.includes(':')) {
    const [u, g] = spec.split(':', 2);
    if (spec.split(':').length > 2) return fail(world, `chown: \`${spec}\` tiene dos veces \`:\`.`);
    if (u === '' && g === '') return fail(world, 'chown: falta el dueño o el grupo.');
    if (g === '') return fail(world, `chown: después de \`:\` va el grupo. \`${u}:\` a secas pone el grupo de \`${u}\`, pero aquí se escribe: \`${u}:grupo\`.`);
    owner = u === '' ? null : u;
    group = g;
  } else owner = spec;
  if (owner !== null && !(owner in world.users)) return fail(world, `${cmd}: no hay un usuario \`${owner}\`.`);
  if (group !== null && !world.groups.includes(group)) return fail(world, `${cmd}: no hay un grupo \`${group}\`.`);
  const out = apply(world, found.paths, (n) => ({ ...n, owner: owner ?? n.owner, group: group ?? n.group }));
  return { ok: true, text: describe(out.world, out.changed), world: out.world, changed: out.changed.length > 0 };
}

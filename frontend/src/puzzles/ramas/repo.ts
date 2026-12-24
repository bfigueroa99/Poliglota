// Un repositorio de Git en miniatura, para el puzzle Ramas: commits, ramas y HEAD, con los comandos que mueven el
// grafo. Puro: `run` recibe el estado y una línea, y devuelve el estado nuevo o por qué no se pudo, sin tocar el de
// antes. No hay archivos, así que tampoco conflictos: cada commit cambia lo suyo. Lo que hace cada comando está
// comparado con Git de verdad (git.json, que arma generate-git.mjs).

export interface Commit {
  /** `c1`, `c2`… en el orden en que se crearon; la copia que deja un rebase, el del original con un apóstrofo: `c3'`. */
  id: string;
  /** Ninguno el primero, uno los comunes y dos los de merge (el primero, el de la rama que recibe). */
  parents: readonly string[];
  /** De qué commit es copia (el original de todos), si lo dejó un rebase. */
  copyOf?: string;
}

export type Head = { branch: string } | { commit: string };

export interface Repo {
  /** En el orden en que se crearon: los padres van siempre antes. */
  commits: readonly Commit[];
  /** A qué commit apunta cada rama, en el orden en que se crearon. */
  branches: Readonly<Record<string, string>>;
  head: Head;
}

export type Outcome =
  | { ok: true; repo: Repo; text: string; /** `git branch` a secas solo mira: no cuenta como comando. */ changed: boolean }
  | { ok: false; text: string };

/** Un comando que no se pudo: su mensaje va a la terminal y el repositorio queda como estaba. */
class GitError extends Error {}
const fail = (text: string): never => {
  throw new GitError(text);
};

export const headCommit = (r: Repo): string => ('branch' in r.head ? r.branches[r.head.branch] : r.head.commit);
export const headBranch = (r: Repo): string | null => ('branch' in r.head ? r.head.branch : null);
const commitOf = (r: Repo, id: string): Commit => r.commits.find((c) => c.id === id)!;
const branchOf = (r: Repo, name: string): string | undefined => (Object.hasOwn(r.branches, name) ? r.branches[name] : undefined);

/** Un commit y todos los que tiene detrás. */
export function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>();
  const pending = [id];
  while (pending.length > 0) {
    const next = pending.pop()!;
    if (seen.has(next)) continue;
    seen.add(next);
    pending.push(...commitOf(r, next).parents);
  }
  return seen;
}

/** Los que se alcanzan desde una rama o desde HEAD: los demás quedaron atrás (el original de un rebase). */
export function reachable(r: Repo): Set<string> {
  return new Set([...Object.values(r.branches), headCommit(r)].flatMap((id) => [...ancestors(r, id)]));
}

// ── Nombres ──────────────────────────────────────────────────────────────────

/** Un commit por su nombre: una rama, `HEAD` o un id, con `~2`, `^` o `^2` detrás. */
function resolve(r: Repo, text: string): string {
  const m = /^([^~^]+)((?:~\d*|\^\d*)*)$/.exec(text);
  const base = m?.[1] ?? text;
  let id = base === 'HEAD' || base === '@' ? headCommit(r) : (branchOf(r, base) ?? r.commits.find((c) => c.id === base.toLowerCase())?.id);
  if (id === undefined) return fail(`No existe «${base}»: no es una rama ni un commit de este repositorio.`);
  for (const [, kind, digits] of (m?.[2] ?? '').matchAll(/([~^])(\d*)/g)) {
    const n = digits === '' ? 1 : Number(digits);
    // `~n`, n veces el primer padre; `^n`, el padre número n (los de merge tienen dos).
    if (kind === '^' && n > 0) id = commitOf(r, id).parents[n - 1];
    else for (let i = 0; i < (kind === '~' ? n : 0) && id !== undefined; i++) id = commitOf(r, id).parents[0];
    if (id === undefined) return fail(`«${text}» no existe: la historia no llega tan atrás.`);
  }
  return id;
}

function checkNewName(r: Repo, name: string): void {
  if (/^c\d+'*$/i.test(name)) fail(`«${name}» se confunde con el nombre de un commit: usa otro para la rama.`);
  if (name === 'HEAD' || !/^[\p{L}\d_][\p{L}\d_./-]*$/u.test(name) || /\.\.|\/\/|[./]$|\.lock$/.test(name)) fail(`«${name}» no sirve como nombre de rama.`);
  if (branchOf(r, name) !== undefined) fail(`Ya hay una rama «${name}».`);
}

function nextId(r: Repo): string {
  return `c${Math.max(...r.commits.map((c) => Number(/\d+/.exec(c.id)![0]))) + 1}`;
}

/** Mueve HEAD a un commit: con él va la rama en la que se está, si se está en una. */
function moveHead(r: Repo, to: string, commits = r.commits): Repo {
  if ('branch' in r.head) return { commits, branches: { ...r.branches, [r.head.branch]: to }, head: r.head };
  return { commits, branches: r.branches, head: { commit: to } };
}

const where = (r: Repo) => ('branch' in r.head ? `«${r.head.branch}»` : 'HEAD');

// ── Los comandos ─────────────────────────────────────────────────────────────

interface Args {
  flags: Set<string>;
  rest: string[];
}

function parseArgs(tokens: string[], known: readonly string[], command: string): Args {
  const flags = new Set<string>();
  const rest: string[] = [];
  for (const t of tokens) {
    if (t.startsWith('-') && t !== '-') {
      if (!known.includes(t)) fail(`Aquí \`git ${command}\` no tiene la opción «${t}».`);
      flags.add(t);
    } else rest.push(t);
  }
  return { flags, rest };
}

const one = (rest: string[], usage: string): string => (rest.length === 1 ? rest[0] : fail(rest.length === 0 ? `Falta algo: ${usage}.` : `Sobra algo: ${usage}.`));

type Done = { repo: Repo; text: string; changed?: boolean };

function commit(r: Repo, tokens: string[]): Done {
  const rest = [...tokens];
  while (rest.length > 0) {
    const t = rest.shift()!;
    if (t === '--amend') fail('Aquí no hay `--amend`: usa «Deshacer» para volver atrás.');
    else if (t === '-m' || t === '-am' || t === '--message') {
      if (rest.shift() === undefined) fail(`Falta el mensaje después de «${t}»: \`git commit -m "un mensaje"\`.`);
    } else if (t !== '-a' && t !== '--allow-empty' && !t.startsWith('--message=')) {
      fail(t.startsWith('-') ? `Aquí \`git commit\` no tiene la opción «${t}».` : `Sobra «${t}»: el mensaje va entre comillas después de \`-m\`.`);
    }
  }
  const id = nextId(r);
  return { repo: moveHead(r, id, [...r.commits, { id, parents: [headCommit(r)] }]), text: `Commit ${id} en ${where(r)}.` };
}

function branch(r: Repo, tokens: string[]): Done {
  const { flags, rest } = parseArgs(tokens, ['-d', '-D', '--delete'], 'branch');
  if (flags.size > 0) {
    const name = one(rest, '`git branch -d nombre`');
    const at = branchOf(r, name);
    if (at === undefined) return fail(`No hay una rama «${name}».`);
    if (headBranch(r) === name) fail(`No se puede borrar «${name}»: estás en ella.`);
    if (!flags.has('-D') && !ancestors(r, headCommit(r)).has(at)) {
      fail(`«${name}» tiene commits que no están en ${where(r)}: fusiónala antes, o bórrala igual con \`-D\`.`);
    }
    const { [name]: _, ...branches } = r.branches;
    return { repo: { ...r, branches }, text: `Se borró la rama «${name}» (estaba en ${at}).` };
  }
  if (rest.length === 0) {
    const names = Object.keys(r.branches).map((b) => (b === headBranch(r) ? `* ${b}` : `  ${b}`));
    return { repo: r, text: (headBranch(r) ? names : [`* (HEAD en ${headCommit(r)}, sin rama)`, ...names]).join('\n'), changed: false };
  }
  if (rest.length > 2) fail('Sobra algo: `git branch nombre` o `git branch nombre desde`.');
  checkNewName(r, rest[0]);
  const at = resolve(r, rest[1] ?? 'HEAD');
  return { repo: { ...r, branches: { ...r.branches, [rest[0]]: at } }, text: `Rama «${rest[0]}» creada en ${at}. Sigues en ${where(r)}.` };
}

function createAndSwitch(r: Repo, rest: string[], usage: string): Done {
  if (rest.length === 0 || rest.length > 2) fail(`Así se crea una rama y se pasa a ella: ${usage}.`);
  checkNewName(r, rest[0]);
  const at = resolve(r, rest[1] ?? 'HEAD');
  return { repo: { ...r, branches: { ...r.branches, [rest[0]]: at }, head: { branch: rest[0] } }, text: `Rama «${rest[0]}» creada en ${at}, y estás en ella.` };
}

function goTo(r: Repo, name: string): Done {
  if (headBranch(r) === name) return { repo: r, text: `Ya estabas en «${name}».`, changed: false };
  return { repo: { ...r, head: { branch: name } }, text: `Ahora estás en «${name}».` };
}

function detach(r: Repo, ref: string): Done {
  const at = resolve(r, ref);
  return { repo: { ...r, head: { commit: at } }, text: `HEAD quedó en ${at}, sin rama («detached HEAD»): un commit de aquí no lo guarda ninguna.` };
}

function switchTo(r: Repo, tokens: string[]): Done {
  const { flags, rest } = parseArgs(tokens, ['-c', '--create', '-d', '--detach'], 'switch');
  if (flags.has('-c') || flags.has('--create')) return createAndSwitch(r, rest, '`git switch -c nombre`');
  const name = one(rest, '`git switch rama`');
  if (flags.size > 0) return detach(r, name);
  if (branchOf(r, name) !== undefined) return goTo(r, name);
  const at = resolve(r, name);
  return fail(`\`git switch\` espera una rama, y «${name}» es un commit: para ir a ${at} sin rama, agrega \`--detach\`.`);
}

function checkout(r: Repo, tokens: string[]): Done {
  const { flags, rest } = parseArgs(tokens, ['-b', '--detach'], 'checkout');
  if (flags.has('-b')) return createAndSwitch(r, rest, '`git checkout -b nombre`');
  const name = one(rest, '`git checkout rama`');
  return !flags.has('--detach') && branchOf(r, name) !== undefined ? goTo(r, name) : detach(r, name);
}

function merge(r: Repo, tokens: string[]): Done {
  const { flags, rest } = parseArgs(tokens, ['--no-ff', '--ff', '--ff-only', '--no-edit'], 'merge');
  const name = one(rest, '`git merge rama`');
  const theirs = resolve(r, name);
  const ours = headCommit(r);
  if (ancestors(r, ours).has(theirs)) return { repo: r, text: `Ya está al día: ${where(r)} ya tiene todo lo de «${name}».`, changed: false };
  const forward = ancestors(r, theirs).has(ours);
  if (forward && !flags.has('--no-ff')) return { repo: moveHead(r, theirs), text: `Avance rápido (fast-forward): ${where(r)} pasó de ${ours} a ${theirs}.` };
  if (flags.has('--ff-only')) fail(`No se puede con avance rápido: ${where(r)} y «${name}» se separaron.`);
  const id = nextId(r);
  return { repo: moveHead(r, id, [...r.commits, { id, parents: [ours, theirs] }]), text: `Commit de merge ${id}: junta ${ours} y ${theirs}.` };
}

function rebase(r: Repo, tokens: string[]): Done {
  const { rest } = parseArgs(tokens, [], 'rebase');
  if (rest.length > 2) fail('Sobra algo: `git rebase base` o `git rebase base rama`.');
  if (rest.length === 0) fail('Falta algo: `git rebase base`.');
  const onto = resolve(r, rest[0]);
  // Con dos nombres, primero se pasa a la segunda.
  let from = r;
  if (rest[1] !== undefined) from = branchOf(r, rest[1]) !== undefined ? goTo(r, rest[1]).repo : detach(r, rest[1]).repo;
  const tip = headCommit(from);
  const theirs = ancestors(from, onto);
  const mine = ancestors(from, tip);
  if (theirs.has(tip)) {
    if (tip === onto) return { repo: from, text: `${where(from)} ya está al día.`, changed: from.head !== r.head };
    return { repo: moveHead(from, onto), text: `${where(from)} no tenía commits propios: avanzó a ${onto}.` };
  }
  const own = from.commits.filter((c) => mine.has(c.id) && !theirs.has(c.id));
  if (own.some((c) => c.parents.length > 1)) fail('Aquí no se puede hacer rebase de una historia con commits de merge.');
  // Git se salta lo que la base ya tiene copiado (el mismo cambio, con otro id).
  const already = new Set(from.commits.filter((c) => theirs.has(c.id) && !mine.has(c.id)).map((c) => c.copyOf ?? c.id));
  let commits = from.commits;
  let at = onto;
  const copied: string[] = [];
  const skipped: string[] = [];
  for (const c of own) {
    const original = c.copyOf ?? c.id;
    if (already.has(original)) {
      skipped.push(c.id);
      continue;
    }
    // El que ya estaba justo ahí se queda: no hace falta copiarlo.
    if (c.parents[0] === at) {
      at = c.id;
      continue;
    }
    let id = `${original}'`;
    while (commits.some((x) => x.id === id)) id += "'";
    commits = [...commits, { id, parents: [at], copyOf: original }];
    copied.push(id);
    at = id;
  }
  if (copied.length === 0 && at === tip) return { repo: from, text: `${where(from)} ya está al día.`, changed: from.head !== r.head };
  const skippedText = skipped.length > 0 ? ` Se saltó ${skipped.join(', ')}: la base ya tiene ese cambio.` : '';
  return { repo: moveHead(from, at, commits), text: `${where(from)} ahora sale de ${onto}${copied.length > 0 ? `, con ${copied.length === 1 ? 'la copia' : 'las copias'} ${copied.join(', ')}` : ''}.${skippedText}` };
}

const COMMANDS: Record<string, (r: Repo, tokens: string[]) => Done> = { commit, branch, switch: switchTo, checkout, merge, rebase };

/** Los que existen en Git y aquí no, con qué hacer en su lugar. */
const ELSEWHERE: Record<string, string> = {
  add: 'Aquí no hay archivos: cada `git commit` ya trae su cambio.',
  status: 'El grafo ya muestra dónde estás: HEAD.',
  log: 'El grafo de tu repositorio ya es el `git log --graph --all`.',
  reset: 'Aquí no hay `git reset`: para volver atrás, usa «Deshacer».',
  revert: 'Aquí no hay `git revert`: para volver atrás, usa «Deshacer».',
  'cherry-pick': 'Aquí no hay `git cherry-pick`: para copiar commits, usa `git rebase`.',
  push: 'Este repositorio no tiene remotos.',
  pull: 'Este repositorio no tiene remotos.',
  fetch: 'Este repositorio no tiene remotos.',
};

/** Parte una línea en palabras. Las comillas juntan un mensaje; el apóstrofo de `c3'` es parte del nombre. */
export function words(line: string): string[] {
  const parts = line.match(/c\d+'+[~^\d]*(?=\s|$)|--message=(?:"[^"]*"|'[^']*'|[^\s"']*)|"[^"]*"|'[^']*'|\S+/gi) ?? [];
  return parts.map((p) => {
    if (/^"[^"]*"$|^'[^']*'$/.test(p)) return p.slice(1, -1);
    if (/^["']/.test(p)) return fail('Falta cerrar las comillas.');
    return p;
  });
}

/** Ejecuta una línea. Si no se puede, el repositorio no cambia. */
export function run(repo: Repo, line: string): Outcome {
  try {
    const [git, name, ...rest] = words(line.trim().replace(/^\$\s*/, ''));
    if (git === undefined) return fail('Escribe un comando de Git.');
    if (git !== 'git') return fail(COMMANDS[git] ? `Los comandos empiezan con \`git\`: \`git ${git}\`.` : `«${git}» no es un comando de Git: empiezan con \`git\`.`);
    if (name === undefined) return fail('Falta el comando: `git commit`, `git switch`, `git merge`…');
    if (Object.hasOwn(ELSEWHERE, name)) return fail(ELSEWHERE[name]);
    if (!Object.hasOwn(COMMANDS, name)) return fail(`«git ${name}» no existe o no está en este puzzle. Los que hay: ${Object.keys(COMMANDS).join(', ')}.`);
    const done = COMMANDS[name](repo, rest);
    return { ok: true, changed: true, ...done };
  } catch (e) {
    if (e instanceof GitError) return { ok: false, text: e.message };
    throw e;
  }
}

// ── ¿Son el mismo grafo? ─────────────────────────────────────────────────────

/**
 * Compara dos repositorios por su forma: las mismas ramas, en el mismo lugar del mismo grafo. No importan los ids de los
 * commits nuevos ni en qué orden se crearon, ni lo que quedó sin rama. Los del comienzo (`fixed`) y las copias de un
 * rebase sí tienen que ser los mismos. `head: false` si solo falta HEAD.
 */
export function compare(mine: Repo, goal: Repo, fixed: ReadonlySet<string>): { graph: boolean; head: boolean } {
  const names = Object.keys(goal.branches);
  const same = names.length === Object.keys(mine.branches).length && names.every((b) => branchOf(mine, b) !== undefined);
  const graph = same && matches(names.map((b) => [mine.branches[b], goal.branches[b]]), new Map(), new Map());
  if (!graph) return { graph, head: false };
  const pairs = names.map((b): [string, string] => [mine.branches[b], goal.branches[b]]);
  // Con HEAD junto a las ramas: suelto en un commit, tiene que ser el mismo lugar del grafo.
  return { graph, head: headBranch(mine) === headBranch(goal) && matches([...pairs, [headCommit(mine), headCommit(goal)]], new Map(), new Map()) };

  /** Empareja commit con commit, uno a uno, bajando por los padres. Los de un merge se prueban en los dos órdenes. */
  function matches(pairs: [string, string][], to: Map<string, string>, from: Map<string, string>): boolean {
    const pending = [...pairs];
    while (pending.length > 0) {
      const [a, b] = pending.pop()!;
      if (to.has(a) || from.has(b)) {
        if (to.get(a) !== b || from.get(b) !== a) return false;
        continue;
      }
      const x = commitOf(mine, a);
      const y = commitOf(goal, b);
      if (x.parents.length !== y.parents.length || x.copyOf !== y.copyOf) return false;
      if ((fixed.has(a) || fixed.has(b)) && a !== b) return false;
      to.set(a, b);
      from.set(b, a);
      if (x.parents.length === 2) {
        const straight: [string, string][] = [[x.parents[0], y.parents[0]], [x.parents[1], y.parents[1]]];
        const crossed: [string, string][] = [[x.parents[0], y.parents[1]], [x.parents[1], y.parents[0]]];
        return matches([...pending, ...straight], new Map(to), new Map(from)) || matches([...pending, ...crossed], new Map(to), new Map(from));
      }
      if (x.parents.length === 1) pending.push([x.parents[0], y.parents[0]]);
    }
    return true;
  }
}

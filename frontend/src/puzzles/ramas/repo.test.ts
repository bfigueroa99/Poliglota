// El modelo del repositorio contra Git de verdad (git.json), y lo que Git no dice: los mensajes en español, que un error
// no toque nada y la comparación de dos grafos.

import { describe, expect, it } from 'vitest';
import fixture from './git.json';
import { ancestors, compare, headCommit, reachable, run, type Repo } from './repo';

export const START: Repo = { commits: [{ id: 'c1', parents: [] }, { id: 'c2', parents: ['c1'] }], branches: { main: 'c2' }, head: { branch: 'main' } };

/** Corre varios comandos que tienen que salir bien. */
function after(lines: string[], from: Repo = START): Repo {
  return lines.reduce((r, line) => {
    const out = run(r, line);
    if (!out.ok) throw new Error(`${line}: ${out.text}`);
    return out.repo;
  }, from);
}

const error = (line: string, from: Repo = START) => {
  const out = run(from, line);
  return out.ok ? `salió bien: ${out.text}` : out.text;
};

describe('hace lo que hace Git', () => {
  it.each(fixture.cases.map((c, i) => [i, c] as const))('secuencia %i', (_, c) => {
    let mine = START;
    for (const [line, ok] of c.steps as [string, boolean][]) {
      const out = run(mine, line);
      expect(out.ok, `${line}: ${out.text}\n${JSON.stringify(mine)}`).toBe(ok);
      if (out.ok) mine = out.repo;
    }
    const goal = c.repo as unknown as Repo;
    const fixed = new Set(goal.commits.filter((x) => !x.copyOf).map((x) => x.id));
    expect(compare(mine, goal, fixed), `${JSON.stringify(c.steps)}\n${JSON.stringify(mine)}\n${JSON.stringify(goal)}`).toEqual({ graph: true, head: true });
  });
});

describe('los mensajes', () => {
  it.each([
    ['', /Escribe un comando/],
    ['git', /Falta el comando/],
    ['switch main', /empiezan con `git`: `git switch`/],
    ['ls', /«ls» no es un comando de Git/],
    ['git comit', /«git comit» no existe o no está/],
    ['git constructor', /no existe o no está/],
    ['git reset --hard HEAD~1', /usa «Deshacer»/],
    ['git commit --amend', /usa «Deshacer»/],
    ['git commit -m', /Falta el mensaje/],
    ['git commit -m "sin cerrar', /Falta cerrar las comillas/],
    ['git commit -m"sin cerrar', /Falta cerrar las comillas/],
    ['git commit -m ""', /mensaje vacío/],
    ['git commit -am""', /mensaje vacío/],
    ['git commit --message=', /mensaje vacío/],
    ['git switch -', /rama anterior: escribe su nombre/],
    ['git checkout -', /rama anterior: escribe su nombre/],
    ['git merge -', /rama anterior: escribe su nombre/],
    ['git switch nueva -c', /Falta el nombre después de «-c»/],
    ['git checkout --detach -b nueva', /no van juntos/],
    ['git branch main/x', /choca con la rama «main»/],
    ['git commit arreglo', /Sobra «arreglo»/],
    ['git switch', /Falta algo/],
    ['git switch otra', /No existe «otra»/],
    ['git switch constructor', /No existe «constructor»/],
    ['git switch c1', /agrega `--detach`/],
    ['git switch -f main', /no tiene la opción «-f»/],
    ['git switch main~5', /la historia no llega tan atrás/],
    ['git branch c9', /se confunde con el nombre de un commit/],
    ['git branch mi/', /no sirve como nombre/],
    ['git branch main', /Ya hay una rama «main»/],
    ['git branch -d main', /estás en ella/],
    ['git merge', /Falta algo/],
    ['git rebase', /Falta algo/],
  ])('%s', (line, text) => {
    const before = JSON.stringify(START);
    expect(error(line)).toMatch(text);
    expect(JSON.stringify(START)).toBe(before);
  });

  it('acepta mensajes con espacios, `$` delante y los nombres de una copia', () => {
    expect(after(['$ git commit -m "un mensaje largo"', "git commit -m 'otro'", 'git commit --message="uno más"', 'git commit -m"pegado y largo"', "git commit -am'también así'", 'git commit -mcorto']).commits).toHaveLength(8);
    expect(after(['git switch -c a', 'git commit', 'git switch main', 'git merge --no-ff -m "junta a" a', 'git merge -m"otra vez" a']).commits).toHaveLength(4);
    const rebased = after(['git switch -c a', 'git commit', 'git switch main', 'git commit', 'git rebase main a', "git branch b c3'"]);
    expect(rebased.branches).toEqual({ main: 'c4', a: "c3'", b: "c3'" });
    expect(after(["git switch --detach c3'~1"], rebased).head).toEqual({ commit: 'c4' });
  });

  it('mirar o quedarse en el mismo lugar no cambia nada', () => {
    for (const line of ['git branch', 'git switch main', 'git checkout HEAD', 'git merge main', 'git rebase c1']) expect(run(START, line)).toMatchObject({ ok: true, changed: false });
    expect(run(START, 'git branch')).toMatchObject({ text: '* main' });
    expect(run(after(['git switch -c a', 'git commit']), 'git rebase c2 main')).toMatchObject({ ok: true, changed: true });
  });

  it('un rebase con commits de merge en medio no se hace: lo dice', () => {
    const merged = after(['git switch -c a', 'git commit', 'git switch main', 'git commit', 'git merge a', 'git branch b c1']);
    expect(error('git rebase b')).toMatch(/No existe «b»/);
    expect(error('git rebase b', merged)).toMatch(/commits de merge/);
  });
});

describe('comparar dos grafos', () => {
  const fixed = new Set(['c1', 'c2']);
  const goal = after(['git switch -c a', 'git commit', 'git switch main', 'git commit']);

  it('da lo mismo en qué orden se crearon y cómo se llaman los nuevos', () => {
    expect(compare(after(['git branch a', 'git commit', 'git switch a', 'git commit', 'git switch main']), goal, fixed)).toEqual({ graph: true, head: true });
  });

  it('solo falta HEAD', () => {
    expect(compare(after(['git switch a'], goal), goal, fixed)).toEqual({ graph: true, head: false });
    expect(compare(after(['git switch --detach main'], goal), goal, fixed)).toEqual({ graph: true, head: false });
  });

  it('dos ramas en el mismo commit no son dos ramas con un commit cada una', () => {
    expect(compare(after(['git commit', 'git branch a']), goal, fixed).graph).toBe(false);
  });

  it('una rama de más, una de menos y otra base no calzan', () => {
    expect(compare(after(['git branch b'], goal), goal, fixed).graph).toBe(false);
    expect(compare(after(['git commit']), goal, fixed).graph).toBe(false);
    expect(compare(after(['git switch -c a c1', 'git commit', 'git switch main', 'git commit']), goal, fixed).graph).toBe(false);
  });

  it('una copia no es un commit nuevo, y el orden de los padres de un merge da igual', () => {
    const rebased = after(['git rebase main a'], goal);
    expect(compare(after(['git commit', 'git switch -c a', 'git commit']), rebased, fixed).graph).toBe(false);
    const one = after(['git merge a', 'git branch -d a'], goal);
    const other = after(['git switch a', 'git merge main', 'git branch b', 'git switch b', 'git branch -d a', 'git branch -d main', 'git branch main', 'git switch main', 'git branch -d b'], goal);
    expect(compare(other, one, fixed)).toEqual({ graph: true, head: true });
  });

  it('lo que quedó sin rama no cuenta, y se sabe cuál es', () => {
    const rebased = after(['git rebase main a'], goal);
    expect([...reachable(rebased)].sort()).toEqual(['c1', 'c2', "c3'", 'c4']);
    expect(ancestors(rebased, headCommit(rebased)).has('c3')).toBe(false);
    expect(compare(rebased, { ...rebased, commits: rebased.commits.filter((c) => c.id !== 'c3') }, fixed)).toEqual({ graph: true, head: true });
  });
});

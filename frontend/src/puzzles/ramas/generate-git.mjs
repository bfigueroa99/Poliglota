// Arma git.json: secuencias de comandos corridas con Git de verdad, con el grafo que dejó cada una y si cada comando
// salió bien. repo.test.ts corre las mismas en repo.ts y compara. Son unas escritas a mano y otras al azar, con semilla
// fija. Para regenerarlo, desde frontend/: node src/puzzles/ramas/generate-git.mjs [cuántas al azar] [archivo] [semilla]

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HAND = [
  ['git commit', 'git switch -c a', 'git commit', 'git switch main', 'git merge a'],
  ['git switch -c a', 'git commit', 'git switch main', 'git merge --no-ff a', 'git branch -d a'],
  ['git switch -c a', 'git commit', 'git switch main', 'git commit', 'git merge --ff-only a', 'git merge a', 'git merge a'],
  ['git switch -c a', 'git commit', 'git commit', 'git switch main', 'git commit', 'git switch a', 'git rebase main', 'git switch main', 'git merge a'],
  // Una rama sobre otra: el segundo rebase se salta el commit que ya se copió.
  ['git switch -c a', 'git commit', 'git switch -c b', 'git commit', 'git switch main', 'git commit', 'git rebase main a', 'git rebase a b'],
  ['git branch a c1', 'git switch a', 'git commit', 'git branch -d main', 'git branch -D main', 'git branch -d a'],
  ['git checkout HEAD~1', 'git commit', 'git checkout -b a', 'git rebase main', 'git rebase main'],
  ['git switch c1', 'git switch --detach c1', 'git commit', 'git merge main', 'git branch a HEAD^2', 'git branch b HEAD^', 'git branch d HEAD~2'],
  ['git switch nada', 'git merge nada', 'git rebase nada', 'git branch main', 'git switch -c main', 'git branch -d nada', 'git branch x HEAD~9'],
  ['git switch -c a', 'git rebase main', 'git switch main', 'git commit', 'git rebase main a'],
  ['git switch -c a', 'git commit', 'git commit', 'git switch main', 'git commit', 'git rebase main a~1', 'git branch b'],
  // HEAD a secas en un checkout, `--detach` sin nombre y las opciones que se llevan la palabra que sigue.
  ['git checkout HEAD', 'git commit', 'git checkout @', 'git checkout HEAD', 'git commit', 'git switch main', 'git switch --detach', 'git switch main', 'git checkout --detach'],
  ['git branch a c1', 'git switch a -c b', 'git commit', 'git switch d -c', 'git checkout --detach -b d', 'git switch -d -c d', 'git checkout c1 -b d'],
  ['git branch x/y', 'git branch x', 'git branch x/y/z', 'git branch main/x', 'git branch arreglo#1', 'git branch fix+1 c1', 'git branch .x', 'git branch x/.y', 'git branch y.lock/z'],
  ['git switch -c a', 'git commit', 'git switch main', 'git merge --ff-only --no-ff -m junta a', 'git commit', 'git switch a', 'git commit', 'git merge --no-ff --ff-only main', 'git merge -mjunta --ff-only --ff main'],
  ['git switch -c a', 'git commit', 'git switch main', 'git merge --no-ff --ff a'],
];

// mulberry32: el mismo azar en cada corrida.
let state = Number(process.argv[4] ?? 20261224);
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const any = (list) => list[Math.floor(random() * list.length)];
const NAMES = ['main', 'a', 'b', 'd'];
const ref = () => any([...NAMES, 'main', 'HEAD~1', 'HEAD^', 'HEAD^2', 'c1', 'c2', 'a~1', 'main~1']);
const TEMPLATES = [
  () => 'git commit',
  () => 'git commit',
  () => 'git commit',
  () => `git switch -c ${any(NAMES)}`,
  () => `git switch -c ${any(NAMES)} ${ref()}`,
  () => `git switch ${any(NAMES)}`,
  () => `git switch ${any(NAMES)}`,
  () => `git switch ${ref()}`,
  () => `git checkout ${ref()}`,
  () => `git branch ${any(NAMES)} ${ref()}`,
  () => `git branch ${any(['-d', '-D'])} ${any(NAMES)}`,
  () => `git merge ${ref()}`,
  () => `git merge ${any(NAMES)}`,
  () => `git merge ${any(['--no-ff', '--ff-only'])} ${any(NAMES)}`,
  () => `git rebase ${ref()}`,
  () => `git rebase ${any(NAMES)}`,
  () => `git rebase ${any(NAMES)} ${any(NAMES)}`,
];

function play(sequence) {
  const dir = mkdtempSync(join(tmpdir(), 'ramas-'));
  let clock = 1_700_000_000;
  const env = () => ({ PATH: process.env.PATH, HOME: dir, GIT_CONFIG_NOSYSTEM: '1', GIT_EDITOR: 'true', GIT_AUTHOR_DATE: `${clock} +0000`, GIT_COMMITTER_DATE: `${clock} +0000` });
  const git = (...args) => execFileSync('git', args, { cwd: dir, env: env(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const attempt = (...args) => spawnSync('git', args, { cwd: dir, env: env(), stdio: 'ignore' }).status === 0;
  /** El nombre de cada commit en repo.ts, por su sha: c1, c2… en el orden en que aparecen; una copia no gasta número. */
  const names = new Map();
  const shas = new Map();
  let count = 0;
  const learn = (sha) => {
    if (names.has(sha)) return;
    const [subject, parents] = [git('log', '-1', '--format=%s', sha), git('log', '-1', '--format=%P', sha).split(' ').filter(Boolean)];
    if (parents.length < 2 && shas.has(subject)) names.set(sha, { copyOf: subject });
    else {
      const id = `c${++count}`;
      names.set(sha, { id });
      shas.set(id, sha);
    }
  };
  const commit = () => {
    writeFileSync(join(dir, `f${count + 1}`), 'x\n');
    git('add', '-A');
    git('commit', '-q', '-m', `c${count + 1}`);
    learn(git('rev-parse', 'HEAD'));
  };
  try {
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'x');
    git('config', 'user.email', 'x@example.invalid');
    git('config', 'advice.detachedHead', 'false');
    commit();
    clock += 60;
    commit();
    const steps = [];
    for (const next of sequence) {
      clock += 60;
      const line = typeof next === 'function' ? next() : next;
      const args = line
        .split(' ')
        .slice(1)
        .map((a) => a.replace(/^c\d+$/, (id) => shas.get(id) ?? id));
      if (args[0] === 'rebase') {
        // repo.ts no hace rebase de una historia con merges: esas se dejan fuera.
        const range = spawnSync('git', ['rev-list', '--merges', `${args[1]}..${args[2] ?? 'HEAD'}`], { cwd: dir, env: env(), encoding: 'utf8' });
        if (range.status === 0 && range.stdout.trim() !== '') continue;
      }
      let ok = true;
      if (args[0] === 'commit') commit();
      else ok = attempt(...args);
      if (args[0] === 'rebase' && !ok) attempt('rebase', '--abort');
      for (const sha of git('rev-list', '--topo-order', '--reverse', '--branches', 'HEAD').split('\n')) learn(sha);
      steps.push([line, ok]);
    }
    const reach = git('rev-list', '--topo-order', '--reverse', '--branches', 'HEAD').split('\n');
    // Las copias llevan cualquier nombre: se comparan por su original y su lugar.
    const id = (sha) => names.get(sha).id ?? `copia-${reach.indexOf(sha)}`;
    const commits = reach.map((sha) => ({ id: id(sha), parents: git('log', '-1', '--format=%P', sha).split(' ').filter(Boolean).map(id), ...(names.get(sha).copyOf ? { copyOf: names.get(sha).copyOf } : {}) }));
    const branches = Object.fromEntries(git('for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads').split('\n').filter(Boolean).map((l) => l.split(' ')).map(([b, sha]) => [b, id(sha)]));
    const at = spawnSync('git', ['symbolic-ref', '--short', '-q', 'HEAD'], { cwd: dir, env: env(), encoding: 'utf8' }).stdout.trim();
    return { steps, repo: { commits, branches, head: at ? { branch: at } : { commit: id(git('rev-parse', 'HEAD')) } } };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const howMany = Number(process.argv[2] ?? 40);
const cases = [...HAND, ...Array.from({ length: howMany }, () => Array.from({ length: 9 }, () => any(TEMPLATES)))].map(play);
const version = execFileSync('git', ['--version'], { encoding: 'utf8' }).trim();
const out = process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), 'git.json');
writeFileSync(out, `{\n  "version": ${JSON.stringify(version)},\n  "cases": [\n${cases.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`);

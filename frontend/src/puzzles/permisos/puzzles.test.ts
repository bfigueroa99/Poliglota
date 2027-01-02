// Los puzzles de Permisos: cada uno empieza sin cumplir sus reglas, la solución guardada las cumple con el par de
// comandos, y ninguna con menos lo logra: una búsqueda entre todos los caminos de un comando menos (`solvableIn`) no
// encuentra ninguno.

import { describe, expect, it } from 'vitest';
import { ancestors, has, NEEDS, nodeAt, parentOf, run, solved, whoIs, type Node, type World } from './perms';
import { PERMISOS, play, type PermisosDef } from './puzzles';

const POSITIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => 1 << i);

/**
 * Si algún camino de `k` comandos cumple las reglas. Para que la búsqueda quepa, un `chmod` sobre un solo archivo deja
 * su modo libre (cualquier modo se logra con uno en octal) y se resuelve al final: cada regla que pide poder exige unos
 * bits en 1, y las que piden no poder necesitan alguno en 0; poner en 0 todo lo que nadie exige es lo mejor para todas a
 * la vez. Un `chmod` sobre varios (con varios nombres o con `-R`) aplica la misma operación a cada bit de todos
 * (ponerlo, quitarlo o dejarlo), como el de verdad, y un `chown` o un `chgrp` les pone a todos el mismo dueño, el mismo
 * grupo o los dos. Solo se prueban los bits que alguna regla mira: los demás no cambian nada.
 */
function solvableIn(p: PermisosDef, k: number): boolean {
  const paths = p.world.nodes.map((n) => n.path);
  const users = Object.keys(p.world.users);
  const subsets = Array.from({ length: (1 << paths.length) - 1 }, (_, m) => paths.filter((_, i) => ((m + 1) >> i) & 1));
  const BITS = { r: 4, w: 2, x: 1 } as const;
  // Los bits que alguna regla puede mirar en cada archivo, para cualquier dueño y grupo.
  const relevant = new Map<string, number>(paths.map((path) => [path, 0]));
  for (const rule of p.rules) {
    const need = NEEDS[rule.action];
    const target = need.on === 'parent' ? parentOf(rule.path)! : rule.path;
    const mark = (path: string, perm: 'r' | 'w' | 'x') => relevant.set(path, relevant.get(path)! | (BITS[perm] * 0o111));
    for (const d of ancestors(target)) mark(d, 'x');
    for (const perm of need.perms) mark(target, perm);
  }

  const fits = (nodes: readonly Node[], free: ReadonlySet<string>): boolean => {
    const w: World = { ...p.world, nodes };
    const forced = new Set<string>();
    const needs = p.rules.map((rule) => {
      const need = NEEDS[rule.action];
      const target = need.on === 'parent' ? parentOf(rule.path)! : rule.path;
      const bits = [...ancestors(target).map((d) => [d, 'x'] as const), ...need.perms.map((perm) => [target, perm] as const)];
      return { rule, bits: bits.map(([path, perm]) => ({ path, perm, who: whoIs(w, rule.user, nodeAt(w, path)!) })) };
    });
    for (const { rule, bits } of needs) {
      if (!rule.can) continue;
      for (const b of bits) {
        if (free.has(b.path)) forced.add(`${b.path} ${b.who}${b.perm}`);
        else if (!has(nodeAt(w, b.path)!, b.who, b.perm)) return false;
      }
    }
    return needs.every(
      ({ rule, bits }) => rule.can || bits.some((b) => (free.has(b.path) ? !forced.has(`${b.path} ${b.who}${b.perm}`) : !has(nodeAt(w, b.path)!, b.who, b.perm))),
    );
  };

  /** Las operaciones de un `chmod` sobre varios: por cada bit que importa, ponerlo, quitarlo o (si difieren) dejarlo. */
  const ops = (nodes: readonly Node[]): { set: number; clear: number }[] => {
    let out = [{ set: 0, clear: 0 }];
    for (const bit of POSITIONS) {
      if (!nodes.some((n) => relevant.get(n.path)! & bit)) continue;
      const same = nodes.every((n) => (n.mode & bit) === (nodes[0].mode & bit));
      out = out.flatMap((o) => [{ set: o.set | bit, clear: o.clear }, { set: o.set, clear: o.clear | bit }, ...(same ? [] : [o])]);
    }
    return out;
  };

  const seen = new Map<string, number>();
  const search = (nodes: readonly Node[], free: ReadonlySet<string>, left: number): boolean => {
    const key = JSON.stringify([nodes.map((n) => [n.mode & relevant.get(n.path)!, n.owner, n.group]), [...free].sort()]);
    if ((seen.get(key) ?? -1) >= left) return false;
    seen.set(key, left);
    if (fits(nodes, free)) return true;
    if (left === 0) return false;
    for (const s of subsets) {
      if (s.length === 1) {
        if (!free.has(s[0]) && search(nodes, new Set([...free, s[0]]), left - 1)) return true;
      } else {
        for (const op of ops(nodes.filter((n) => s.includes(n.path)))) {
          const next = nodes.map((n) => (s.includes(n.path) ? { ...n, mode: (n.mode | op.set) & ~op.clear } : n));
          if (search(next, free, left - 1)) return true;
        }
      }
      const options = [
        ...users.map((owner) => ({ owner })),
        ...p.world.groups.map((group) => ({ group })),
        ...users.flatMap((owner) => p.world.groups.map((group) => ({ owner, group }))),
      ];
      for (const o of options) {
        const next = nodes.map((n) => (s.includes(n.path) ? { ...n, ...o } : n));
        if (next.some((n, i) => n.owner !== nodes[i].owner || n.group !== nodes[i].group) && search(next, free, left - 1)) return true;
      }
    }
    return false;
  };
  return search(p.world.nodes, new Set(), k);
}

describe('los puzzles de Permisos', () => {
  it('son ocho, de fácil a difícil, con ids únicos', () => {
    expect(PERMISOS).toHaveLength(8);
    expect(new Set(PERMISOS.map((p) => p.id)).size).toBe(8);
    const d = PERMISOS.map((p) => p.difficulty);
    expect([...d].sort()).toEqual(d);
  });

  it('cada regla nombra a un usuario y un archivo que existen, y su acción calza con lo que es', () => {
    for (const p of PERMISOS) {
      for (const r of p.rules) {
        expect(p.world.users[r.user], `${p.id}: ${r.user}`).toBeDefined();
        const n = nodeAt(p.world, r.path);
        expect(n, `${p.id}: ${r.path}`).toBeDefined();
        expect(n!.dir, `${p.id}: ${r.action} ${r.path}`).toBe(NEEDS[r.action].dir);
      }
      // Cada carpeta de arriba de un archivo está en el árbol, y cada usuario tiene su grupo propio primero.
      for (const n of p.world.nodes) for (const d of ancestors(n.path)) expect(nodeAt(p.world, d)?.dir, `${p.id}: ${d}`).toBe(true);
      for (const [user, groups] of Object.entries(p.world.users)) expect(groups[0], `${p.id}: ${user}`).toBe(user);
    }
  });

  it('ninguno empieza resuelto, y la solución guardada lo resuelve con comandos que cambian algo', () => {
    for (const p of PERMISOS) {
      expect(solved(p.world, p.rules), p.id).toBe(false);
      let w = p.world;
      for (const line of p.solution) {
        const out = run(w, line);
        expect(out, `${p.id}: ${line}`).toMatchObject({ ok: true, changed: true });
        w = out.world;
      }
      expect(solved(w, p.rules), p.id).toBe(true);
    }
  });

  it('el par es el mínimo: ningún camino con un comando menos cumple las reglas', () => {
    for (const p of PERMISOS) {
      expect(solvableIn(p, p.solution.length), p.id).toBe(true);
      expect(solvableIn(p, p.solution.length - 1), p.id).toBe(false);
    }
  });

  it('las formas que nombran las lecciones también resuelven', () => {
    const byId = (id: string) => PERMISOS.find((p) => p.id === id)!;
    const solves = (id: string, lines: string[]) => solved(play(lines, byId(id).world), byId(id).rules);
    expect(solves('solo-el-equipo', ['chmod o-r informe.txt'])).toBe(true);
    expect(solves('el-script-no-corre', ['chmod 744 copia.sh'])).toBe(true);
    expect(solves('el-sitio-de-luis', ['chown luis:ventas sitio sitio/index.html sitio/estilos.css'])).toBe(true);
    // Sin `-R` solo cambia la carpeta.
    expect(solves('el-sitio-de-luis', ['chown luis:ventas sitio'])).toBe(false);
    // `chmod 777` en la carpeta deja entrar a dani.
    expect(solves('carpeta-compartida', ['chgrp equipo compartido', 'chmod 777 compartido', 'chmod g-w compartido/plan.txt'])).toBe(false);
  });

  it('las trampas no resuelven: cumplir lo pedido dejando escribir, crear o borrar a quien no debe', () => {
    // Cada una cumplía las reglas de la primera versión con el par de comandos (revisión del Loop 343).
    const traps: Record<string, string[][]> = {
      'solo-el-equipo': [['chmod 642 informe.txt'], ['chmod 240 informe.txt']],
      'el-script-no-corre': [['chmod 746 copia.sh'], ['chmod 144 copia.sh']],
      'la-carpeta-cerrada': [['chmod 070 privado'], ['chown bruno privado'], ['chmod 714 privado']],
      'el-dueno-primero': [['chmod 242 bitacora.log']],
      'solo-ops': [
        ['chgrp ops deploy.sh', 'chmod 672 deploy.sh'],
        ['chgrp ops deploy.sh', 'chmod 256 deploy.sh'],
        ['chgrp ops deploy.sh', 'chmod 270 deploy.sh'],
      ],
      'el-sitio-de-luis': [['chown -R luis:ventas sitio', 'chmod -R g+w sitio']],
      'carpeta-compartida': [['chgrp equipo compartido', 'chmod 774 compartido', 'chmod 644 compartido/plan.txt']],
      'el-camino-entero': [
        ['chmod o+wx proyectos', 'chown gabi proyectos/web/index.html'],
        ['chmod 700 proyectos', 'chown gabi proyectos/web/index.html'],
      ],
    };
    for (const p of PERMISOS) {
      for (const lines of traps[p.id] ?? []) expect(solved(play(lines, p.world), p.rules), `${p.id}: ${lines.join('; ')}`).toBe(false);
    }
    expect(Object.keys(traps).sort()).toEqual(PERMISOS.map((p) => p.id).sort());
  });

  it('la lección de la carpeta compartida no miente: carla no escribe el plan, pero sí lo borra', () => {
    const p = PERMISOS.find((x) => x.id === 'carpeta-compartida')!;
    const end = play(p.solution, p.world);
    expect(solved(end, [{ user: 'carla', action: 'borrar', path: 'compartido/plan.txt', can: true }])).toBe(true);
  });
});

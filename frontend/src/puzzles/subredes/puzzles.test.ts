// Los puzzles de Subredes: la solución guardada cumple las metas, la red sin llenar no, cada uno dice a quién no le
// debe llegar nada, y una fuerza bruta busca trampas: configuraciones que cumplen todas las metas pero dejan la red
// distinta de la de referencia (alguien le llega a alguien que en la referencia no, o al revés). Prueba cada cambio de
// uno y de dos campos con muchos valores cercanos a los de la red (las direcciones de red y de broadcast, los vecinos,
// cada máscara de /1 a /30, las redes de cada dirección con varios prefijos), y miles de configuraciones al azar.

import { describe, expect, it } from 'vitest';
import { buildNet, cidr, editableFields, formatIPv4, networkOf, parseIPv4, reaches, talk, type Values } from './net';
import { evaluate, SUBREDES, type SubredesDef } from './puzzles';

/** Quién le llega a quién y quién se habla con quién, entre los que no son routers. */
function matrix(p: SubredesDef, values: Values): string {
  const net = buildNet(p, values);
  const ends = p.devices.filter((d) => d.kind !== 'router').map((d) => d.id);
  const out: string[] = [];
  for (const a of ends) for (const b of ends) if (a !== b) out.push(`${a}>${b}:${reaches(net, a, b)?.ok ? 1 : 0}${talk(net, a, b).ok ? 1 : 0}`);
  return out.join(' ');
}

/** Todas las direcciones que aparecen en el puzzle, fijas o de la solución. */
function addresses(p: SubredesDef): number[] {
  const texts = [
    ...p.devices.flatMap((d) => [...d.ifaces.map((i) => i.ip.value ?? ''), ...(d.routes ?? []).flatMap((r) => [r.via.value ?? '', (r.dest.value ?? '').split('/')[0]])]),
    ...Object.values(p.solution).map((v) => v.split('/')[0]),
  ];
  return [...new Set(texts.map(parseIPv4).filter((n): n is number => n !== null))];
}

/** Los valores que se prueban en cada campo: cerca de lo que hay en la red. */
function candidates(p: SubredesDef): Map<string, string[]> {
  const ips = new Set<string>();
  for (const a of addresses(p)) {
    for (const d of [-2, -1, 0, 1, 2, 64, -64, 256, -256]) if (a + d >= 0 && a + d < 2 ** 32) ips.add(formatIPv4(a + d));
    for (const pre of [24, 26, 28, 30]) {
      const n = networkOf(a, pre);
      ips.add(formatIPv4(n));
      ips.add(formatIPv4(n + 2 ** (32 - pre) - 1));
      ips.add(formatIPv4(n + 1));
    }
  }
  // Con uno o dos campos, cada dirección de cada /24 del puzzle: así la búsqueda los recorre enteros.
  if (editableFields(p).length <= 2) for (const a of addresses(p)) for (let h = 0; h < 256; h++) ips.add(formatIPv4(networkOf(a, 24) + h));
  const masks = Array.from({ length: 30 }, (_, k) => `/${k + 1}`);
  const dests = new Set<string>(['0.0.0.0/0']);
  for (const a of addresses(p)) for (const pre of [8, 12, 16, 20, 22, 23, 24, 25, 26, 28, 30]) dests.add(cidr(networkOf(a, pre), pre));
  const out = new Map<string, string[]>();
  for (const f of editableFields(p)) {
    const kind = f.key.split('.').pop();
    out.set(f.key, kind === 'mask' ? masks : kind === 'dest' ? [...dests] : [...ips]);
  }
  return out;
}

/** Un generador de números al azar con semilla: la prueba da lo mismo cada vez. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Busca configuraciones que cumplen las metas y dejan la red distinta de la de referencia: cada cambio de uno y de dos
 * campos con todos sus valores, todas las combinaciones si el puzzle tiene uno o dos campos, y 4000 al azar. De paso,
 * anota los campos que importan: los que con algún valor bien escrito (nada reservado ni repetido) rompen una meta.
 */
function search(p: SubredesDef) {
  const want = matrix(p, p.solution);
  const cands = candidates(p);
  const keys = [...cands.keys()];
  const traps: string[] = [];
  const matters = new Set<string>();
  // Las metas «no le llega nada» que fallan con alguna configuración bien escrita: una que nunca falla no prueba nada.
  const broken = new Set<number>();
  let solutions = 0;
  const check = (values: Values, changed?: string) => {
    const e = evaluate(p, values);
    if (changed && !e.solved && e.problems.length === 0) matters.add(changed);
    if (e.problems.length === 0) for (const [k, r] of e.results.entries()) if (r.goal.kind === 'silent' && !r.holds) broken.add(k);
    if (!e.solved) return;
    solutions++;
    const got = matrix(p, values);
    if (got !== want && traps.length < 5) traps.push(`${JSON.stringify(values)}\n  ${got}\n  ${want}`);
  };
  for (const k of keys) for (const v of cands.get(k)!) check({ ...p.solution, [k]: v }, k);
  for (let a = 0; a < keys.length; a++)
    for (let b = a + 1; b < keys.length; b++)
      for (const va of cands.get(keys[a])!) for (const vb of cands.get(keys[b])!) check({ ...p.solution, [keys[a]]: va, [keys[b]]: vb });
  const rand = rng(518 + p.id.length);
  for (let n = 0; n < 4000; n++) check(Object.fromEntries(keys.map((k) => [k, cands.get(k)![Math.floor(rand() * cands.get(k)!.length)]])));
  return { traps, solutions, matters, broken };
}

describe('los puzzles de Subredes', () => {
  it('la búsqueda de trampas sí las encuentra: sin lo que no debe pasar, una máscara más ancha también cumple', () => {
    // «La máscara que falta» sin su meta de «no le llega nada»: `/25` (o más ancha) también hace que `A` y `B` se hablen,
    // pero `A` le manda paquetes a `C`.
    const p = SUBREDES.find((x) => x.id === 'la-mascara-que-falta')!;
    const loose = { ...p, goals: p.goals.filter((g) => g.kind === 'talk') };
    const found = search(loose);
    expect(found.traps.length).toBeGreaterThan(0);
    expect(found.traps[0]).toContain('A>C:10');
  });

  it('son ocho, con ids únicos en kebab-case, de fácil a difícil dentro de cada llave', () => {
    expect(SUBREDES).toHaveLength(8);
    const ids = SUBREDES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  for (const p of SUBREDES) {
    describe(p.title, () => {
      it('la solución llena justo los campos del jugador y cumple todas las metas', () => {
        expect(Object.keys(p.solution).sort()).toEqual(editableFields(p).map((f) => f.key).sort());
        const e = evaluate(p, p.solution);
        expect(e.problems).toEqual([]);
        expect(e.results.filter((r) => !r.holds)).toEqual([]);
        expect(e.solved).toBe(true);
      });

      it('sin llenar no se resuelve, y dice qué falta', () => {
        const e = evaluate(p, {});
        expect(e.solved).toBe(false);
        expect(e.problems.map((x) => x.text).sort()).toEqual(editableFields(p).map((f) => `Falta llenar «${f.label}».`).sort());
      });

      it('dice quiénes se hablan y a quién no le debe llegar nada', () => {
        expect(p.goals.some((g) => g.kind === 'silent')).toBe(true);
        expect(p.goals.some((g) => g.kind === 'talk')).toBe(true);
      });

      it('no tiene trampas: todo lo que cumple las metas deja la red como la de referencia', () => {
        const found = search(p);
        expect(found.traps).toEqual([]);
        expect(found.solutions).toBeGreaterThan(0);
        expect([...found.matters].sort()).toEqual(editableFields(p).map((f) => f.key).sort());
        // Cada «no le llega nada» pone algo a prueba: alguna configuración alcanzable la rompe.
        const silent = p.goals.flatMap((g, k) => (g.kind === 'silent' ? [k] : []));
        expect(silent.filter((k) => !found.broken.has(k)).map((k) => `${p.goals[k].from}→${p.goals[k].to}`)).toEqual([]);
      });
    });
  }
});

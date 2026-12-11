import { describe, expect, it } from 'vitest';
import { mergeRepairs, parseRepair, REPAIR_MAX_MISSED, REPAIR_MIN, REPAIR_SESSIONS, repairOffer, stepRepair, type StreakRepair } from './streakRepair';

const lost = (count: number, lastDay: string, freezes = 0) => ({ streak: { count, best: count, lastDay }, freezes });

describe('oferta al recuperar progreso dañado', () => {
  it('una fecha previa inválida no impide abrir la pantalla ni ofrece recuperación', () => {
    expect(repairOffer({ streak: { count: 5, best: 5, lastDay: 'zzzz' } }, '2026-12-01')).toBeNull();
  });
});

describe('recuperar la racha', () => {
  it('se ofrece el día de la vuelta, si la racha valía algo y faltaron más días que los protectores, pero pocos', () => {
    // Faltó el 2: sin protectores, se cortó.
    expect(repairOffer(lost(12, '2026-12-01'), '2026-12-03')).toEqual({ day: '2026-12-03', count: 12, lastDay: '2026-12-01', sessions: 0 });
    // Faltaron tres días (el máximo).
    expect(repairOffer(lost(12, '2026-11-29'), '2026-12-03')).not.toBeNull();
    expect(REPAIR_MAX_MISSED).toBe(3);
    // Cuatro ya no.
    expect(repairOffer(lost(12, '2026-11-28'), '2026-12-03')).toBeNull();
    // Sigue viva (jugó ayer u hoy) o la cubren los protectores: no hay nada que recuperar.
    expect(repairOffer(lost(12, '2026-12-02'), '2026-12-03')).toBeNull();
    expect(repairOffer(lost(12, '2026-12-03'), '2026-12-03')).toBeNull();
    expect(repairOffer(lost(12, '2026-11-30', 2), '2026-12-03')).toBeNull();
    // Con un protector y tres días perdidos, el protector no alcanza: se puede recuperar.
    expect(repairOffer(lost(12, '2026-11-29', 1), '2026-12-03')).not.toBeNull();
    // Una racha corta, o ninguna, no.
    expect(repairOffer(lost(REPAIR_MIN - 1, '2026-12-01'), '2026-12-03')).toBeNull();
    expect(repairOffer({ streak: { count: 0, best: 0, lastDay: null } }, '2026-12-03')).toBeNull();
  });

  it('se recupera con la tercera partida del día: la racha de antes más hoy, y los días perdidos quedan recuperados', () => {
    expect(REPAIR_SESSIONS).toBe(3);
    const today = '2026-12-03';
    const broken = { count: 1, best: 12, lastDay: today };
    const first = stepRepair(repairOffer(lost(12, '2026-11-30'), today), broken, today);
    expect(first).toEqual({ offer: { day: today, count: 12, lastDay: '2026-11-30', sessions: 1 }, streak: broken, repaired: [] });
    const second = stepRepair(first.offer!, broken, today);
    expect(second.offer?.sessions).toBe(2);
    const third = stepRepair(second.offer!, broken, today);
    expect(third).toEqual({ offer: undefined, streak: { count: 13, best: 13, lastDay: today }, repaired: ['2026-12-01', '2026-12-02'] });
    // La mejor no baja.
    expect(stepRepair(second.offer!, { count: 1, best: 40, lastDay: today }, today).streak.best).toBe(40);
    // Sin oferta, nada cambia.
    expect(stepRepair(null, broken, today)).toEqual({ offer: undefined, streak: broken, repaired: [] });
  });

  it('la guardada vale solo su día y mientras la racha de hoy sea la nueva', () => {
    const saved: StreakRepair = { day: '2026-12-03', count: 12, lastDay: '2026-11-30', sessions: 2 };
    expect(repairOffer({ streak: { count: 1, best: 12, lastDay: '2026-12-03' }, streakRepair: saved }, '2026-12-03')).toBe(saved);
    // Al día siguiente ya no: la oferta dura el día de la vuelta.
    expect(repairOffer({ streak: { count: 1, best: 12, lastDay: '2026-12-03' }, streakRepair: saved }, '2026-12-04')).toBeNull();
    // Otro dispositivo ya la recuperó: la racha fusionada es la de antes más hoy.
    expect(repairOffer({ streak: { count: 13, best: 13, lastDay: '2026-12-03' }, streakRepair: saved }, '2026-12-03')).toBeNull();
  });

  it('de dos dispositivos, la del día más reciente o la que lleva más partidas', () => {
    const a: StreakRepair = { day: '2026-12-03', count: 12, lastDay: '2026-11-30', sessions: 1 };
    const b: StreakRepair = { ...a, sessions: 2 };
    const old: StreakRepair = { ...a, day: '2026-11-01', sessions: 2 };
    expect(mergeRepairs(a, b)).toBe(b);
    expect(mergeRepairs(old, a)).toBe(a);
    expect(mergeRepairs(undefined, a)).toBe(a);
    expect(mergeRepairs(undefined, undefined)).toBeUndefined();
  });

  it('al leer, lo que el servidor rechazaría se lee como ninguna', () => {
    const good = { day: '2026-12-03', count: 12, lastDay: '2026-11-30', sessions: 1 };
    expect(parseRepair(good)).toEqual(good);
    for (const bad of [null, [], 'x', { ...good, day: '2026-02-30' }, { ...good, count: 0 }, { ...good, count: 1.5 }, { ...good, sessions: 4 }, { ...good, gems: 1 }]) {
      expect(parseRepair(bad)).toBeUndefined();
    }
  });
});

// La lógica de la carrera, sin DOM: dónde va el fantasma, quién va adelante, cómo terminó y las estrellas.

import { describe, expect, it } from 'vitest';
import { typingStats } from '../../core/typing';
import {
  CLOSE_LOSS,
  fmtMargin,
  fmtPct,
  fmtSeconds,
  ghostFinishMs,
  ghostPos,
  ghostWpm,
  leader,
  leadOf,
  leadText,
  msPerChar,
  outcomeDetail,
  outcomeTitle,
  raceElapsed,
  raceKey,
  raceOutcome,
  raceStars,
  startRace,
  type Ghost,
  type RaceState,
} from './race';

/** Escribe `keys` (carácter y momento, en ms del reloj) sobre `text` desde una carrera nueva. */
function play(text: string, keys: [string, number][]): RaceState {
  return keys.reduce((race, [ch, t]) => raceKey(race, text, ch, t), startRace());
}

/** El texto entero sin errores, una tecla cada `every` ms, empezando en el instante `t0`. */
function clean(text: string, every: number, t0 = 1000): RaceState {
  return play(text, [...text].map((ch, i) => [ch, t0 + i * every]));
}

describe('el fantasma rival, a ritmo fijo', () => {
  const rival: Ghost = { kind: 'rival', wpm: 25 };

  it('escribe un carácter cada 60000 / (PPM × 5) ms y llega en largo × ese tiempo', () => {
    expect(msPerChar(25)).toBe(480);
    expect(msPerChar(50)).toBe(240);
    expect(ghostFinishMs(rival, 100)).toBe(48000);
  });

  it('está quieto hasta la largada y después avanza con el reloj, sin pasarse de la meta', () => {
    expect(ghostPos(rival, 100, null)).toBe(0);
    expect(ghostPos(rival, 100, 0)).toBe(0);
    expect(ghostPos(rival, 100, 479)).toBe(0);
    expect(ghostPos(rival, 100, 480)).toBe(1);
    expect(ghostPos(rival, 100, 4800)).toBe(10);
    expect(ghostPos(rival, 100, 48000)).toBe(100);
    expect(ghostPos(rival, 100, 999999)).toBe(100);
  });

  it('sus PPM son las que mide la mecanografía: le gana quien escribe más rápido que su ritmo', () => {
    const text = 'a'.repeat(50);
    const rival50: Ghost = { kind: 'rival', wpm: 50 };
    // Una tecla cada 230 ms es un poco más que 50 PPM; cada 250, un poco menos.
    const fast = raceOutcome(clean(text, 230).typing, ghostFinishMs(rival50, text.length));
    const slow = raceOutcome(clean(text, 250).typing, ghostFinishMs(rival50, text.length));
    expect(fast.wpm).toBeGreaterThan(50);
    expect(fast.won).toBe(true);
    expect(slow.wpm).toBeLessThan(50);
    expect(slow.won).toBe(false);
    expect(ghostWpm(rival50, text.length)).toBe(50);
  });
});

describe('el fantasma de una carrera grabada', () => {
  const record: Ghost = { kind: 'record', times: [0, 100, 250, 250, 400] };

  it('avanza en los tiempos que se grabaron, tecla por tecla', () => {
    expect(ghostPos(record, 5, null)).toBe(0);
    expect(ghostPos(record, 5, -1)).toBe(0);
    expect(ghostPos(record, 5, 0)).toBe(1);
    expect(ghostPos(record, 5, 99)).toBe(1);
    expect(ghostPos(record, 5, 100)).toBe(2);
    expect(ghostPos(record, 5, 249)).toBe(2);
    // Dos teclas en el mismo milisegundo avanzan juntas.
    expect(ghostPos(record, 5, 250)).toBe(4);
    expect(ghostPos(record, 5, 400)).toBe(5);
    expect(ghostPos(record, 5, 10000)).toBe(5);
  });

  it('llega en su último tiempo, con las PPM de esa carrera', () => {
    expect(ghostFinishMs(record, 5)).toBe(400);
    const run = { kind: 'record', times: Array.from({ length: 50 }, (_, i) => (i + 1) * 240) } as const;
    expect(ghostWpm(run, 50)).toBe(50);
  });

  it('reproduce la carrera que se grabó: la misma carrera, a la par todo el camino', () => {
    const text = 'hola mundo';
    const keys: [string, number][] = [
      ['h', 5000], ['x', 5100], ['o', 5300], ['l', 5450], ['a', 5900], [' ', 6000],
      ['m', 6200], ['u', 6300], ['n', 6500], ['d', 6600], ['o', 6750],
    ];
    const race = play(text, keys);
    const ghost: Ghost = { kind: 'record', times: race.times };
    expect(race.times).toEqual([0, 300, 450, 900, 1000, 1200, 1300, 1500, 1600, 1750]);
    for (const t of [0, 299, 300, 899, 1200, 1750]) {
      const sofar = play(text, keys.filter(([, at]) => at - 5000 <= t));
      expect(ghostPos(ghost, text.length, t)).toBe(sofar.typing.pos);
    }
    expect(ghostFinishMs(ghost, text.length)).toBe(typingStats(race.typing, 0).elapsedMs);
  });
});

describe('la carrera de quien tipea', () => {
  it('el reloj larga con la primera tecla, aunque sea un error, y una tecla equivocada no avanza', () => {
    const race = play('ab', [['x', 2000], ['a', 2300], ['b', 2500]]);
    expect(race.typing.startedAt).toBe(2000);
    expect(race.typing.errors).toBe(1);
    expect(race.times).toEqual([300, 500]);
    expect(race.typing.finishedAt).toBe(2500);
  });

  it('anota los tiempos en ms enteros desde la largada, solo de las teclas correctas', () => {
    const race = play('abc', [['a', 10.4], ['b', 110.9], ['b', 150], ['c', 300.2]]);
    expect(race.times).toEqual([0, 101, 290]);
  });

  it('el tiempo corre hasta la meta y ahí se queda', () => {
    expect(raceElapsed(startRace(), 5000)).toBeNull();
    const half = play('abc', [['a', 1000], ['b', 1400]]);
    expect(raceElapsed(half, 3000)).toBe(2000);
    const done = play('abc', [['a', 1000], ['b', 1400], ['c', 1700]]);
    expect(raceElapsed(done, 9000)).toBe(700);
  });

  it('después de la meta, una tecla más no cambia nada', () => {
    const done = play('ab', [['a', 0], ['b', 100]]);
    expect(raceKey(done, 'ab', 'c', 200)).toBe(done);
  });
});

describe('quién va adelante', () => {
  it('cuenta la ventaja en caracteres', () => {
    expect(leadOf(10, 7)).toBe(3);
    expect(leadOf(4, 6)).toBe(-2);
    expect(leader(3)).toBe('player');
    expect(leader(-2)).toBe('ghost');
    expect(leader(0)).toBe('tie');
  });

  it('la dice con palabras, en singular y en plural', () => {
    expect(leadText(3)).toBe('Vas 3 caracteres adelante del fantasma');
    expect(leadText(1)).toBe('Vas 1 carácter adelante del fantasma');
    expect(leadText(-1)).toBe('El fantasma va 1 carácter adelante');
    expect(leadText(-4)).toBe('El fantasma va 4 caracteres adelante');
    expect(leadText(0)).toBe('Vas parejo con el fantasma');
  });
});

describe('las estrellas', () => {
  it('tres si le gana con 95 % o más; dos si le gana con menos o pierde por poco; una por terminar', () => {
    expect(raceStars(true, false, 1)).toBe(3);
    expect(raceStars(true, false, 0.95)).toBe(3);
    expect(raceStars(true, false, 0.94)).toBe(2);
    expect(raceStars(false, true, 1)).toBe(2);
    expect(raceStars(false, true, 0.5)).toBe(2);
    expect(raceStars(false, false, 1)).toBe(1);
  });

  it('perder por poco es llegar a menos de un 10 % del tiempo del fantasma', () => {
    const text = 'a'.repeat(11);
    // Sin errores, diez intervalos de 100 ms: llega a los 1000 ms.
    const race = clean(text, 100).typing;
    expect(raceOutcome(race, 2000)).toMatchObject({ won: true, marginMs: 1000, stars: 3 });
    expect(CLOSE_LOSS).toBe(0.1);
    expect(raceOutcome(race, 950)).toMatchObject({ won: false, close: true, stars: 2, marginMs: 50 });
    expect(raceOutcome(race, 900)).toMatchObject({ won: false, close: false, stars: 1, marginMs: 100 });
    // Un empate no es ganarle, pero es perder por poco.
    expect(raceOutcome(race, 1000)).toMatchObject({ won: false, close: true, marginMs: 0, stars: 2 });
  });

  it('ganarle con muchos errores da dos', () => {
    const text = 'abcdefghij';
    const keys: [string, number][] = [];
    let t = 0;
    for (const ch of text) {
      keys.push(['x', (t += 50)], [ch, (t += 50)]);
    }
    const race = play(text, keys).typing;
    const o = raceOutcome(race, 60000);
    expect(o.accuracy).toBe(0.5);
    expect(o).toMatchObject({ won: true, stars: 2 });
  });
});

describe('el resultado con palabras', () => {
  it('formatea segundos y porcentajes como se escriben en español', () => {
    expect(fmtSeconds(2345)).toBe('2,3 s');
    expect(fmtSeconds(0)).toBe('0,0 s');
    expect(fmtSeconds(61049)).toBe('61,0 s');
    expect(fmtPct(1)).toBe('100 %');
    expect(fmtPct(0.29)).toBe('29 %');
    // Hacia abajo: 94,7 % no puede verse como el 95 % de las tres estrellas.
    expect(fmtPct(0.947)).toBe('94 %');
    // Una diferencia que no llega a una décima no se dice «0,0 s».
    expect(fmtMargin(45)).toBe('menos de una décima');
    expect(fmtMargin(60)).toBe('0,1 s');
    expect(fmtMargin(0)).toBe('0,0 s');
  });

  it('dice quién ganó y por cuánto', () => {
    const won = { won: true, marginMs: 2300, close: false, stars: 3, wpm: 41.2, accuracy: 0.97, elapsedMs: 20000 } as const;
    expect(outcomeTitle(won)).toBe('¡Le ganaste al fantasma por 2,3 s!');
    expect(outcomeDetail(won)).toBe('41 PPM y 97 %: le ganaste al fantasma por 2,3 s');
    const lost = { ...won, won: false, marginMs: 1200, stars: 2 } as const;
    expect(outcomeTitle(lost)).toBe('El fantasma te ganó por 1,2 s');
    expect(outcomeDetail(lost)).toBe('41 PPM y 97 %: el fantasma ganó por 1,2 s');
    expect(outcomeTitle({ won: false, marginMs: 0 })).toBe('Empate: llegaste justo con el fantasma');
    expect(outcomeTitle({ won: true, marginMs: 30 })).toBe('¡Le ganaste al fantasma por menos de una décima!');
  });
});

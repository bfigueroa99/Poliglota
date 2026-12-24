// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSavedPlay, closePlay, isPlayClosed, kindOf, loadSavedPlay, parseSavedPlay, RESUME_HOURS, saveSavedPlay, type SavedPlay } from './resume';

const NOW = Date.UTC(2026, 11, 23, 12);
const HOUR = 60 * 60 * 1000;

function play(patch: Partial<SavedPlay> = {}): SavedPlay {
  return {
    version: 1,
    id: 'abc12345xyz',
    savedAt: NOW,
    trackId: 'vim',
    levelId: 'moverse',
    title: 'Moverse',
    items: [{ key: 'vim/moverse/a' }, { key: 'vim/moverse/b', hard: true }, { key: 'vim/otro/c', review: true }],
    queue: [1, 2, 0],
    turn: { index: 1, attempt: 2, hint: true, gaveUp: false },
    hearts: 2,
    solved: 1,
    mistakes: 1,
    overPar: 0,
    underPar: 0,
    belowGoal: 0,
    combo: 0,
    maxCombo: 1,
    streak: 0,
    attempts: 2,
    elapsedMs: 40_000,
    costly: [0, 1],
    firstTry: [],
    seen: [0],
    solvedSet: [0],
    ...patch,
  };
}

const raw = (p: unknown) => JSON.stringify(p);

describe('la partida guardada', () => {
  beforeEach(() => localStorage.clear());

  it('se lee tal como se guardó', () => {
    expect(parseSavedPlay(raw(play()), NOW + HOUR)).toEqual(play());
  });

  it(`vence a las ${RESUME_HOURS} h`, () => {
    expect(parseSavedPlay(raw(play()), NOW + RESUME_HOURS * HOUR)).not.toBeNull();
    expect(parseSavedPlay(raw(play()), NOW + RESUME_HOURS * HOUR + 1)).toBeNull();
  });

  it('una que no cuadra consigo misma no se lee', () => {
    // El ejercicio en curso tiene que ser el primero de la cola, y todo índice tiene que existir.
    expect(parseSavedPlay(raw(play({ queue: [2, 1] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(play({ queue: [1, 7] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(play({ costly: [3] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(play({ hearts: -1 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(play({ items: [] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(play({ trackId: '../x' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...play(), version: 2 }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...play(), id: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay('{', NOW)).toBeNull();
  });

  it('lleva lo que va del texto de mecanografía en curso, y uno que no cuadra deja la partida sin leer', () => {
    const typing = { text: '4-1abc', pos: 2, keystrokes: 3, errors: 1, elapsedMs: 900, keys: { h: { hits: 1, misses: 1, ms: 0, timed: 0 }, o: { hits: 1, misses: 0, ms: 300, timed: 1 } }, spaces: {}, intervals: [300] };
    const withTyping = play({ turn: { index: 1, attempt: 2, hint: false, gaveUp: false, typing } });
    expect(parseSavedPlay(raw(withTyping), NOW)).toEqual(withTyping);
    expect(parseSavedPlay(raw(play({ turn: { index: 1, attempt: 2, hint: false, gaveUp: false, typing: { ...typing, errors: 0 } } })), NOW)).toBeNull();
  });

  it('con la cola vacía solo falta cerrarla', () => {
    expect(parseSavedPlay(raw(play({ queue: [] })), NOW)?.queue).toEqual([]);
  });

  it('se guarda, se lee y se borra; la vencida se borra al leerla', () => {
    saveSavedPlay(play());
    expect(loadSavedPlay(NOW)).toEqual(play());
    clearSavedPlay();
    expect(loadSavedPlay(NOW)).toBeNull();

    saveSavedPlay(play());
    expect(loadSavedPlay(NOW + 25 * HOUR)).toBeNull();
    expect(localStorage.getItem('poliglota:partida:v1')).toBeNull();
  });

  it('se cierra una sola vez: la cerrada no se vuelve a guardar ni a leer, y otra partida no se borra', () => {
    saveSavedPlay(play());
    expect(closePlay('abc12345xyz', NOW)).toBe(true);
    expect(loadSavedPlay(NOW)).toBeNull();
    // Otra pestaña con la misma partida: no le toca cerrarla, y su paso siguiente no la recrea.
    expect(closePlay('abc12345xyz', NOW)).toBe(false);
    saveSavedPlay(play());
    expect(loadSavedPlay(NOW)).toBeNull();
    // Después de 24 h, la marca vence (la partida guardada vence antes).
    expect(isPlayClosed('abc12345xyz', NOW + 25 * HOUR)).toBe(false);

    saveSavedPlay(play({ id: 'otra12345' }));
    clearSavedPlay('abc12345xyz');
    expect(loadSavedPlay(NOW)?.id).toBe('otra12345');
  });
});

describe('la partida guardada del repaso y del reto del día', () => {
  const session = (patch: Partial<SavedPlay> = {}): SavedPlay => {
    const { trackId: _t, levelId: _l, ...rest } = play();
    return { ...rest, kind: 'review', day: '2026-12-23', title: 'Repaso del día', ...patch };
  };
  const daily = (patch: Partial<SavedPlay> = {}) =>
    session({
      kind: 'daily',
      title: 'Reto del día',
      vimKeys: [[0, 7]],
      typing: [[1, { wpm: 41.5, accuracy: 0.96, elapsedMs: 9000 }]],
      helped: [1],
      ...patch,
    });

  it('se leen tal como se guardaron, con su día', () => {
    expect(parseSavedPlay(raw(session()), NOW)).toEqual(session());
    expect(kindOf(session())).toBe('review');
    expect(parseSavedPlay(raw(daily()), NOW)).toEqual(daily());
    expect(kindOf(daily())).toBe('daily');
    // La de un nivel, como se guardaba antes: sin `kind`.
    expect(kindOf(play())).toBe('level');
    // Lo que el reto no tiene todavía, vacío.
    expect(parseSavedPlay(raw(session({ kind: 'daily' })), NOW)).toMatchObject({ vimKeys: [], typing: [], helped: [] });
  });

  it('un nivel lleva su pista y su nivel; el repaso y el reto, su día y nada más', () => {
    expect(parseSavedPlay(raw({ ...session(), trackId: 'vim' }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...session(), day: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(session({ day: '23-12-2026' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...play(), day: '2026-12-23' }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...play(), levelId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...session(), kind: 'practice' }), NOW)).toBeNull();
  });

  it('lo del reto solo va en el reto, y tiene que cuadrar', () => {
    expect(parseSavedPlay(raw({ ...session(), vimKeys: [[0, 7]] }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...play(), helped: [] }), NOW)).toBeNull();
    // Un índice que no existe, repetido o unos números imposibles.
    expect(parseSavedPlay(raw(daily({ vimKeys: [[5, 7]] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(daily({ vimKeys: [[0, 7], [0, 8]] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(daily({ vimKeys: [[0, -1]] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(daily({ helped: [1, 1] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(daily({ typing: [[1, { wpm: 40, accuracy: 1.5, elapsedMs: 9000 }]] })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(daily({ typing: [[1, { wpm: -1, accuracy: 1, elapsedMs: 9000 }]] })), NOW)).toBeNull();
    // Vim sin la solución vista se guarda con sus teclas; con ella, null.
    expect(parseSavedPlay(raw(daily({ vimKeys: [[0, null]] })), NOW)?.vimKeys).toEqual([[0, null]]);
  });
});

describe('la partida guardada de la prueba para saltar un mundo', () => {
  const placement = (patch: Partial<SavedPlay> = {}): SavedPlay => {
    const { levelId: _l, ...rest } = play();
    return { ...rest, kind: 'placement', trackId: 'vim', worldIndex: 2, title: 'Prueba para saltar «Buscar»', hearts: 1, ...patch };
  };

  it('se lee tal como se guardó, con su pista y su mundo', () => {
    expect(parseSavedPlay(raw(placement()), NOW)).toEqual(placement());
    expect(kindOf(placement())).toBe('placement');
    expect(parseSavedPlay(raw(placement({ worldIndex: 0 })), NOW)?.worldIndex).toBe(0);
  });

  it('lleva su pista y su mundo, y nada más', () => {
    expect(parseSavedPlay(raw({ ...placement(), worldIndex: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(placement({ worldIndex: -1 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(placement({ worldIndex: 1.5 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...placement(), trackId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(placement({ levelId: 'jefe' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(placement({ day: '2026-12-23' })), NOW)).toBeNull();
    // El mundo es solo de la prueba.
    expect(parseSavedPlay(raw(play({ worldIndex: 2 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...placement(), kind: 'review', trackId: undefined, day: '2026-12-23' }), NOW)).toBeNull();
  });
});

describe('la partida guardada del modo legendario', () => {
  const legendary = (patch: Partial<SavedPlay> = {}): SavedPlay => play({ kind: 'legendary', hearts: 1, mistakes: 0, costly: [], ...patch });

  it('se lee tal como se guardó, con su pista y su nivel, y no se confunde con la del nivel', () => {
    expect(parseSavedPlay(raw(legendary()), NOW)).toEqual(legendary());
    expect(kindOf(legendary())).toBe('legendary');
    expect(kindOf(play())).toBe('level');
  });

  it('lleva su pista y su nivel, y nada más', () => {
    expect(parseSavedPlay(raw({ ...legendary(), levelId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...legendary(), trackId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(legendary({ levelId: 'No Kebab' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(legendary({ worldIndex: 0 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(legendary({ day: '2026-12-23' })), NOW)).toBeNull();
  });
});

describe('la partida guardada de la práctica', () => {
  const practice = (patch: Partial<SavedPlay> = {}): SavedPlay => {
    const { levelId: _l, ...rest } = play();
    return { ...rest, kind: 'practice', trackId: 'vim', title: 'Práctica de Vim', hearts: 0, ...patch };
  };

  it('se lee tal como se guardó: la de la pista, la de un mundo y el repaso rápido de un nivel', () => {
    expect(parseSavedPlay(raw(practice()), NOW)).toEqual(practice());
    expect(kindOf(practice())).toBe('practice');
    expect(parseSavedPlay(raw(practice({ worldIndex: 0 })), NOW)).toEqual(practice({ worldIndex: 0 }));
    expect(parseSavedPlay(raw(practice({ levelId: 'moverse' })), NOW)).toEqual(practice({ levelId: 'moverse' }));
  });

  it('lleva su pista y, a lo más, su mundo o su nivel: no los dos, ni un día', () => {
    expect(parseSavedPlay(raw({ ...practice(), trackId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(practice({ worldIndex: 0, levelId: 'moverse' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(practice({ worldIndex: -1 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(practice({ worldIndex: 1000 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(practice({ levelId: '../x' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(practice({ day: '2026-12-23' })), NOW)).toBeNull();
    // Lo del reto del día no va en ella.
    expect(parseSavedPlay(raw(practice({ helped: [] })), NOW)).toBeNull();
  });
});

describe('la partida guardada de repasar por adelantado', () => {
  const ahead = (patch: Partial<SavedPlay> = {}): SavedPlay => {
    const { trackId: _t, levelId: _l, ...rest } = play();
    return { ...rest, kind: 'ahead', day: '2026-12-23', title: 'Repaso por adelantado', hearts: 0, ...patch };
  };

  it('se lee tal como se guardó, con su día y nada más', () => {
    expect(parseSavedPlay(raw(ahead()), NOW)).toEqual(ahead());
    expect(kindOf(ahead())).toBe('ahead');
    expect(parseSavedPlay(raw({ ...ahead(), day: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(ahead({ trackId: 'vim' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(ahead({ worldIndex: 0 })), NOW)).toBeNull();
  });
});

describe('la partida guardada del desafío de una ronda limpia', () => {
  const challenge = (patch: Partial<SavedPlay> = {}): SavedPlay =>
    play({ kind: 'challenge', title: 'Desafío: Moverse', hearts: 0, items: [{ key: 'vim/moverse/a', hard: true }, { key: 'vim/otro/c', hard: true, review: true }], queue: [1, 0], turn: { index: 1, attempt: 1, hint: false, gaveUp: false }, costly: [0], seen: [0], solvedSet: [0], ...patch });

  it('se lee tal como se guardó, con la pista y el nivel que lo ofreció, y no se confunde con la del nivel', () => {
    expect(parseSavedPlay(raw(challenge()), NOW)).toEqual(challenge());
    expect(kindOf(challenge())).toBe('challenge');
  });

  it('lleva su pista y su nivel, y nada más', () => {
    expect(parseSavedPlay(raw({ ...challenge(), levelId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw({ ...challenge(), trackId: undefined }), NOW)).toBeNull();
    expect(parseSavedPlay(raw(challenge({ levelId: '../x' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(challenge({ worldIndex: 0 })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(challenge({ day: '2026-12-23' })), NOW)).toBeNull();
    expect(parseSavedPlay(raw(challenge({ helped: [] })), NOW)).toBeNull();
  });
});

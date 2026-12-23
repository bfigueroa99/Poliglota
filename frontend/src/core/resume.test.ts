// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSavedPlay, closePlay, isPlayClosed, loadSavedPlay, parseSavedPlay, RESUME_HOURS, saveSavedPlay, type SavedPlay } from './resume';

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

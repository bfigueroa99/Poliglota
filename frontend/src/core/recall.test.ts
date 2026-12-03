import { describe, expect, it } from 'vitest';
import { answerRecall, pickRecallCards, RECALL_SIZE, recallable, startRecall } from './recall';
import type { ChoiceExercise, Exercise } from './types';

const choice = (prompt: string, answer = 'dd', extra: Partial<ChoiceExercise> = {}): ChoiceExercise => ({
  kind: 'choice',
  prompt,
  explain: '.',
  options: [answer, 'otra cosa'],
  answer: 0,
  ...extra,
});

describe('qué pregunta sirve de tarjeta', () => {
  it('una de opciones que se responde sin ellas, con una respuesta corta', () => {
    expect(recallable(choice('¿Qué borra la línea entera?'))).toBe(true);
    expect(recallable(choice('¿Qué imprime?', '2 Ana', { code: 'print(2, "Ana")' }))).toBe(true);
  });

  it('no las que se responden mirando las opciones', () => {
    for (const prompt of [
      '¿Cuál de estas líneas compila?',
      '¿Cuál de las tres es más rápida?',
      'Elige la opción correcta.',
      '¿Cuál es falsa?',
      '¿Qué llamada no compila?',
      '¿Qué versión es más rápida?',
      '¿Cuál es más legible?',
    ]) {
      expect(recallable(choice(prompt)), prompt).toBe(false);
    }
  });

  it('no las de respuesta relativa a las otras, larga o de varias líneas', () => {
    expect(recallable(choice('¿Compila?', 'Sí'))).toBe(false);
    expect(recallable(choice('¿Qué pasa?', 'Ninguna de las anteriores'))).toBe(false);
    expect(recallable(choice('¿Qué pasa?', 'a'.repeat(61)))).toBe(false);
    expect(recallable(choice('¿Qué imprime?', '1\n2'))).toBe(false);
  });

  it('solo las de opciones', () => {
    const input: Exercise = { kind: 'input', prompt: '¿Qué borra la línea?', explain: '.', answers: ['dd'] };
    expect(recallable(input)).toBe(false);
  });
});

describe('las tarjetas de una ronda', () => {
  const items = [
    { key: 'a', exercise: choice('¿Qué borra la línea entera?') },
    { key: 'b', exercise: choice('¿Cuál de estas compila?') },
    { key: 'c', exercise: choice('¿Qué copia la línea?', 'yy') },
    { key: 'a', exercise: choice('¿Qué borra la línea entera?') },
    { key: 'd', exercise: choice('¿Qué pega debajo?', 'p') },
    { key: 'e', exercise: choice('¿Qué deshace?', 'u') },
  ];

  it('las primeras que sirven, en el orden en que se jugaron y sin repetir', () => {
    expect(pickRecallCards(items).map((c) => c.key)).toEqual(['a', 'c', 'd']);
    expect(RECALL_SIZE).toBe(3);
  });

  it('con una sola que sirva, ninguna: una tarjeta no es una tanda', () => {
    expect(pickRecallCards(items.slice(0, 2))).toEqual([]);
  });
});

describe('una tanda de tarjetas', () => {
  it('la sabida sale; la que no, vuelve al final una vez y queda entre las que costaron', () => {
    let s = startRecall(3);
    expect(s.queue).toEqual([0, 1, 2]);
    s = answerRecall(s, true);
    s = answerRecall(s, false);
    expect(s).toEqual({ queue: [2, 1], missed: [1] });
    s = answerRecall(s, true);
    // La segunda vez tampoco sale: se termina igual, sin volver otra vez.
    s = answerRecall(s, false);
    expect(s).toEqual({ queue: [], missed: [1] });
    expect(answerRecall(s, true)).toBe(s);
  });

  it('sabida la segunda vez, sale, pero cuenta entre las que costaron', () => {
    let s = answerRecall(startRecall(2), false);
    s = answerRecall(s, true);
    s = answerRecall(s, true);
    expect(s).toEqual({ queue: [], missed: [0] });
  });
});

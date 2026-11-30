// Auditoría de flujos: lo que pasa cuando varias reglas se encadenan. Cada prueba sigue una secuencia de cambios
// del progreso (jugar sin conexión y fusionar con el servidor, por ejemplo) y revisa el estado final.

import { describe, expect, it } from 'vitest';
import { applySession, emptyProgress, mergeProgress, type Progress } from './game';
import { mergeReview, scheduleReview, type ReviewItem } from './review';
import type { Track } from './types';

const ex = { kind: 'choice' as const, prompt: '¿?', explain: '.', options: ['a', 'b'], answer: 0 };
const track: Track = {
  id: 't',
  name: 'T',
  glyph: 'T',
  color: '#000000',
  tagline: '',
  syntax: 'plain',
  worlds: [{ id: 'w1', title: 'W1', description: '', levels: [{ id: 'a', title: 'A', lesson: '', exercises: [ex] }] }],
};

const day = (s: string) => new Date(`${s}T12:00:00`);
const sessionOf = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `t/a/0000000${i}`, correct: true, trackId: 't' }));

describe('fusionar con el servidor después de jugar sin conexión', () => {
  it('un protector de racha gastado sin conexión no vuelve al fusionar', () => {
    // Lo último que subió al servidor: siete días seguidos, con el protector ganado.
    const server: Progress = { ...emptyProgress(), streak: { count: 7, best: 7, lastDay: '2026-11-07' }, freezes: 1 };
    // Sin conexión: falta el 8 y se juega el 9; el protector cubre el día perdido.
    const local = applySession(server, sessionOf(5), 'practice', [track], day('2026-11-09')).progress;
    expect(local.freezes).toBe(0);
    expect(local.streak.count).toBe(8);

    expect(mergeProgress(local, server).freezes).toBe(0);
    expect(mergeProgress(server, local).freezes).toBe(0);
  });

  it('lo repasado sin conexión no vuelve a tocar hoy, y un error no se borra', () => {
    const server: Record<string, ReviewItem> = {
      bien: { box: 1, due: '2026-11-01', misses: 1 },
      mal: { box: 3, due: '2026-11-01', misses: 0 },
    };
    // El repaso del 1, sin conexión: `bien` se acierta (sube a la caja 2) y `mal` se falla (vuelve a la 1).
    let local = scheduleReview(server, 'bien', true, '2026-11-01');
    local = scheduleReview(local, 'mal', false, '2026-11-01');
    expect(local).toEqual({ bien: { box: 2, due: '2026-11-04', misses: 1 }, mal: { box: 1, due: '2026-11-02', misses: 1 } });

    // El servidor quedó atrás: fusionar no deshace el repaso, en ningún orden.
    expect(mergeReview(local, server)).toEqual(local);
    expect(mergeReview(server, local)).toEqual(local);
  });
});

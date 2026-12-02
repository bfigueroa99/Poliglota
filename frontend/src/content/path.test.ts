import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from './index';
import { EXTRA_STAGE, PATH, pathStages } from './path';

const t = (id: string) => ({ id });

describe('el camino recomendado', () => {
  it('nombra cada pista de la app una vez, y nada más', () => {
    const ids = PATH.flatMap((s) => s.tracks);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(BUNDLED_TRACKS.map((x) => x.id).sort());
  });

  it('cada etapa tiene su id, su título, por qué va ahí y al menos una pista', () => {
    expect(new Set(PATH.map((s) => s.id)).size).toBe(PATH.length);
    for (const stage of PATH) {
      expect(stage.title).not.toBe('');
      expect(stage.why).toMatch(/\.$/);
      expect(stage.tracks.length).toBeGreaterThan(0);
    }
  });

  // Lo que una pista supone tiene que venir antes: sus ejemplos están escritos en ese lenguaje.
  it('cada pista va después de la que usa en sus ejemplos', () => {
    const at = (id: string) => PATH.flatMap((s) => s.tracks).indexOf(id);
    const before: [string, string][] = [
      ['python', 'algoritmos'],
      ['python', 'matematicas'],
      ['python', 'aprendizaje-automatico'],
      ['typescript', 'ingenieria-de-software'],
      ['javascript', 'desarrollo-web'],
      ['sql', 'bases-de-datos'],
      ['c', 'sistemas-operativos'],
      ['c', 'sistemas-embebidos'],
      ['bash', 'redes'],
      ['go', 'sistemas-distribuidos'],
      ['redes', 'seguridad'],
    ];
    for (const [first, then] of before) expect({ first, then, ok: at(first) < at(then) }).toEqual({ first, then, ok: true });
  });
});

describe('pathStages', () => {
  it('reparte las pistas por etapa, en el orden del camino y no en el de la app', () => {
    const stages = pathStages([t('rust'), t('vim'), t('python'), t('mecanografia')]);
    expect(stages.map((s) => [s.id, s.tracks.map((x) => x.id)])).toEqual([
      ['herramientas', ['mecanografia', 'vim']],
      ['programar', ['python']],
      ['maquina', ['rust']],
    ]);
  });

  it('omite las pistas que no están cargadas y las etapas que quedan vacías', () => {
    expect(pathStages([t('sql')]).map((s) => s.id)).toEqual(['datos']);
    expect(pathStages([])).toEqual([]);
  });

  it('una pista que el camino no nombra (una nueva del servidor) va al final, en su orden', () => {
    const stages = pathStages([t('nueva'), t('vim'), t('otra')]);
    expect(stages.map((s) => [s.id, s.tracks.map((x) => x.id)])).toEqual([
      ['herramientas', ['vim']],
      [EXTRA_STAGE.id, ['nueva', 'otra']],
    ]);
  });
});

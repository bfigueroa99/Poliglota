import { describe, expect, it } from 'vitest';
import type { TrackArea } from '../core/types';
import { AREAS, groupByArea } from './areas';

const t = (id: string, area?: TrackArea) => ({ id, ...(area ? { area } : {}) });

describe('groupByArea', () => {
  it('ordena las secciones como AREAS y, dentro de cada una, deja el orden de la app', () => {
    const groups = groupByArea([t('rust', 'languages'), t('vim', 'tools'), t('redes', 'computing'), t('go', 'languages'), t('ia', 'tools')]);
    expect(groups.map((g) => g.area)).toEqual(['tools', 'languages', 'computing']);
    expect(groups.map((g) => g.tracks.map((x) => x.id))).toEqual([['vim', 'ia'], ['rust', 'go'], ['redes']]);
    expect(groups.map((g) => g.title)).toEqual(AREAS.map((a) => a.title));
  });

  it('omite las secciones vacías', () => {
    expect(groupByArea([t('rust', 'languages')]).map((g) => g.area)).toEqual(['languages']);
    expect(groupByArea([])).toEqual([]);
  });

  it('una pista sin área (un índice guardado de antes) va con los lenguajes', () => {
    expect(groupByArea([t('vieja'), t('vim', 'tools')]).map((g) => [g.area, g.tracks.map((x) => x.id)])).toEqual([
      ['tools', ['vim']],
      ['languages', ['vieja']],
    ]);
  });
});

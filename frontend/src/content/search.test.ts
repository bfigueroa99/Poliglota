// El buscador de lecciones (#239): el índice que arma el build y lo que encuentra. Primero con pistas de prueba, que
// dicen la regla; después con el índice de verdad (`virtual:poliglota-search`, el mismo plugin del build).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import index from 'virtual:poliglota-search';
import type { Level, Track } from '../core/types';
import { BUNDLED_TRACKS } from './index';
import { buildSearchIndex, loadSearchIndex, normalize, queryTerms, searchLessons, type SearchIndex, type SearchLevel } from './search';

const level = (id: string, title: string, lesson: string): Level => ({ id, title, lesson, exercises: [] });

const TRACKS: Track[] = [
  {
    id: 'vim',
    name: 'Vim',
    glyph: 'V',
    color: '#000000',
    tagline: '',
    syntax: 'plain',
    worlds: [
      { id: 'm1', title: 'Moverse', description: '', levels: [level('modos', 'Los modos', 'Con [[i]] entras a insertar y con [[Esc]] sales. [[G]] baja al final.')] },
      {
        id: 'm2',
        title: 'Editar',
        description: '',
        levels: [
          level('objetos', 'Objetos de texto', 'Con `ciw` cambias la palabra entera.\n\n```\nciw   cambia la palabra\n```'),
          level('sustituir', 'Sustituir', '`:s/viejo/nuevo/` cambia la primera en la línea.\n\n```\n:%s/a/b/g   en todo el archivo\n```'),
        ],
      },
    ],
  },
  {
    id: 'cpp',
    name: 'C++',
    glyph: 'C',
    color: '#000000',
    tagline: '',
    syntax: 'plain',
    worlds: [
      {
        id: 'base',
        title: 'Lo básico',
        description: '',
        levels: [
          level('funciones', 'Funciones', 'Una función recibe parámetros. El código de un closure captura variables.'),
          level('closures', 'Closures y lambdas', 'Un closure es una función que recuerda su entorno. Así se escribe código corto.'),
        ],
      },
    ],
  },
];

const built = loadSearchIndex(buildSearchIndex(TRACKS));
const titles = new Map(TRACKS.flatMap((t) => t.worlds.flatMap((w) => w.levels.map((l) => [`${t.id}/${l.id}`, l.title] as const))));
const titleOf = (l: SearchLevel) => titles.get(`${l.trackId}/${l.levelId}`) ?? '';
const find = (query: string, idx: SearchIndex = built) => searchLessons(idx, query, titleOf).map((l) => `${l.trackId}/${l.levelId}`);

describe('el buscador de lecciones (#239)', () => {
  it('sin tildes ni mayúsculas: «codigo», «CÓDIGO» y «código» encuentran lo mismo', () => {
    expect(normalize('Código ÑANDÚ')).toBe('codigo nandu');
    expect(find('codigo')).toEqual(['cpp/funciones', 'cpp/closures']);
    expect(find('CÓDIGO')).toEqual(find('codigo'));
    expect(find('código')).toEqual(find('codigo'));
  });

  it('los comandos se encuentran tal cual: `ciw` y `:s`, que no es la palabra «s»', () => {
    expect(find('ciw')).toEqual(['vim/objetos']);
    expect(find(':s')).toEqual(['vim/sustituir']);
    expect(find(':%s')).toEqual(['vim/sustituir']);
    expect(find(':s/viejo')).toEqual(['vim/sustituir']);
    // El nombre de la pista también, con sus signos.
    expect(find('c++')).toEqual(['cpp/funciones', 'cpp/closures']);
    expect(find(':x')).toEqual([]);
  });

  it('una palabra se encuentra por su comienzo; una letra sola, solo entera', () => {
    expect(find('sustit')).toEqual(['vim/sustituir']);
    expect(find('g')).toEqual(['vim/modos', 'vim/sustituir']);
    expect(find('ent')).toEqual(['vim/modos', 'vim/objetos', 'cpp/closures']);
  });

  it('todas las palabras tienen que estar, y las que no dicen nada no cuentan: «qué era un closure»', () => {
    expect(queryTerms('qué era un closure')).toEqual(['closure']);
    expect(find('qué era un closure')).toEqual(find('closure'));
    expect(find('closure entorno')).toEqual(['cpp/closures']);
    expect(find('closure vim')).toEqual([]);
    expect(find('   ')).toEqual([]);
  });

  it('primero los niveles que lo nombran en el título, después en el orden de las pistas', () => {
    expect(find('closure')).toEqual(['cpp/closures', 'cpp/funciones']);
  });

  it('el índice va y vuelve: cada nivel con su pista y su mundo, aunque la palabra lleve «:»', () => {
    const data = buildSearchIndex(TRACKS);
    expect(data.levels).toEqual([
      ['vim', 0, 'modos'],
      ['vim', 1, 'objetos'],
      ['vim', 1, 'sustituir'],
      ['cpp', 0, 'funciones'],
      ['cpp', 0, 'closures'],
    ]);
    const loaded = loadSearchIndex(data);
    expect(loaded.terms.get(':s/viejo/nuevo/')).toEqual([2]);
    expect(loaded.terms.get('closure')).toEqual([3, 4]);
    // Las palabras que no dicen nada no se guardan.
    expect(loaded.terms.has('de')).toBe(false);
  });
});

describe('el índice del build', () => {
  const real = loadSearchIndex(index);
  const SEEDS = new URL('../../../backend/content/seeds/', import.meta.url);
  const realTitle = new Map(BUNDLED_TRACKS.flatMap((t) => t.worlds.flatMap((w) => w.levels.map((l) => [`${t.id}/${l.id}`, l.title] as const))));
  const findReal = (query: string) => searchLessons(real, query, (l) => realTitle.get(`${l.trackId}/${l.levelId}`) ?? '').map((l) => `${l.trackId}/${l.levelId}`);

  it('trae cada nivel de cada pista, con el mundo en que está', () => {
    const expected = BUNDLED_TRACKS.flatMap((t) => t.worlds.flatMap((w, wi) => w.levels.map((l) => [t.id, wi, l.id])));
    expect(index.levels).toEqual(expected);
  });

  it('encuentra lo que el issue pide: `ciw`, `:s`, «closure» y «codigo» sin tilde', () => {
    expect(findReal('ciw')).toContain('vim/objetos-palabra');
    expect(findReal(':s')).toContain('vim/linea-de-comandos');
    expect(findReal('closure')).toContain('javascript/funciones-y-closures');
    expect(findReal('codigo')).toContain('mecanografia/lineas-de-codigo');
  });

  it('se queda chico: menos de 400 kB sin comprimir (era de 303 kB al crearlo, con 577 niveles)', () => {
    const order = JSON.parse(readFileSync(new URL('order.json', SEEDS), 'utf8')) as string[];
    expect(order.length).toBe(BUNDLED_TRACKS.length);
    expect(JSON.stringify(index).length).toBeLessThan(400_000);
  });
});

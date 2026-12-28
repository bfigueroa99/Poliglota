// @vitest-environment jsdom
// El mini-markdown de `Inline` lee un `*` como cursiva y un `**` como negrita. Un `*` de código escrito sin comillas
// invertidas (una regex como a*b*, una cuenta como 7*7, un puntero como *s) abre o cierra una cursiva sin que
// nadie la pidiera, y el jugador ve «ab» o «77». Esta prueba pasa cada texto que la app dibuja con `Inline` por el
// mismo componente y falla si una cursiva o una negrita queda pegada a una letra, un número o un paréntesis: en
// español el énfasis va entre espacios o puntuación, y lo pegado es casi siempre código que se perdió.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Track } from '../core/types';
import { Inline, parseBlocks } from './Markdown';

const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));

/** Los textos de una pista que pasan por `Inline` (o por `Markdown`, que lo usa en cada bloque que no es código). */
function inlineTexts(track: Track): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  const add = (where: string, text: string | undefined) => {
    if (typeof text !== 'string') return;
    for (const b of parseBlocks(text)) {
      if (b.kind === 'code') continue;
      for (const t of b.kind === 'ul' ? b.items : [b.text]) out.push({ where, text: t });
    }
  };
  for (const w of track.worlds) {
    add(`${w.id}/description`, w.description);
    for (const l of w.levels) {
      add(`${l.id}/lesson`, l.lesson);
      l.demo?.steps.forEach((s, i) => add(`${l.id}/demo/${i}`, s.say));
      l.exercises.forEach((ex, i) => {
        const at = `${l.id}/${i}`;
        add(`${at}/prompt`, ex.prompt);
        add(`${at}/explain`, ex.explain);
        add(`${at}/hint`, ex.hint);
        if ('feedback' in ex && ex.feedback) for (const [k, v] of Object.entries(ex.feedback)) add(`${at}/feedback/${k}`, v);
        if ('lineFeedback' in ex && ex.lineFeedback) for (const [k, v] of Object.entries(ex.lineFeedback)) add(`${at}/lineFeedback/${k}`, v);
        if ('options' in ex) ex.options.forEach((o, j) => add(`${at}/options/${j}`, o));
        if ('pairs' in ex) ex.pairs.forEach(([a, b], j) => (add(`${at}/pairs/${j}`, a), add(`${at}/pairs/${j}`, b)));
      });
    }
  }
  return out;
}

const GLUED_BEFORE = /[\p{L}\p{N})\]]$/u;
const GLUED_AFTER = /^[\p{L}\p{N}([]/u;

/** Las cursivas y negritas que `Inline` dibujó pegadas a una letra, un número o un paréntesis, con su vecino. */
function gluedEmphasis(text: string): string[] {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(<Inline text={text} />);
  const found: string[] = [];
  for (const el of root.querySelectorAll('em, strong')) {
    const before = el.previousSibling?.textContent ?? '';
    const after = el.nextSibling?.textContent ?? '';
    if (GLUED_BEFORE.test(before) || GLUED_AFTER.test(after)) found.push(`${before.slice(-8)}[${el.textContent}]${after.slice(0, 8)}`);
  }
  return found;
}

describe('el mini-markdown no se come el código del contenido', () => {
  it('la regla ve los casos que se dibujaban mal y deja pasar el énfasis de verdad', () => {
    expect(gluedEmphasis('a*b*')).toHaveLength(1);
    expect(gluedEmphasis('regular (a*b*, par)')).toHaveLength(1);
    expect(gluedEmphasis('7*7 es 49 y 8*8 es 64')).toHaveLength(1);
    expect(gluedEmphasis('(E0596, *cannot borrow `*s` as mutable*)')).toHaveLength(1);
    expect(gluedEmphasis('¿Cuál **no** es regular? Un *autómata* (*pila*).')).toEqual([]);
    expect(gluedEmphasis('`a*b*` y `*p`')).toEqual([]);
  });

  for (const id of order) {
    it(id, () => {
      const track: Track = JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
      const bad = inlineTexts(track).flatMap(({ where, text }) => gluedEmphasis(text).map((g) => `${where}: ${g}`));
      expect(bad).toEqual([]);
    });
  }
});


/**
 * El nombre que oye un lector de pantalla: el texto dibujado, con los espacios juntados en uno (así arma el nombre
 * accesible de un botón el navegador). «hola mundo» y «hola    mundo» se ven distintas y suenan igual.
 */
function spokenName(text: string): string {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(<Inline text={text} />);
  return (root.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('dos opciones de un ejercicio no suenan igual', () => {
  it('la regla junta los espacios como el lector', () => {
    expect(spokenName('hola    mundo')).toBe(spokenName('hola mundo'));
    expect(spokenName('hola    mundo, con los cuatro espacios')).not.toBe(spokenName('hola mundo'));
  });

  for (const id of order) {
    it(id, () => {
      const track: Track = JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
      const same: string[] = [];
      for (const w of track.worlds)
        for (const l of w.levels)
          l.exercises.forEach((ex, i) => {
            if (!('options' in ex)) return;
            const names = ex.options.map(spokenName);
            if (new Set(names).size < names.length) same.push(`${l.id}/${i}: ${ex.options.map((o) => JSON.stringify(o)).join(' · ')}`);
          });
      expect(same).toEqual([]);
    });
  }
});

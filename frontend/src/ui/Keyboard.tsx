// Un teclado en pantalla, Español de Latinoamérica o de España (#238), con cada tecla pintada según el dedo que la pulsa.
// Marca la tecla que sigue (y Shift o la tilde si hacen falta), para aprender a tipear sin mirar las manos.

import { createContext, memo, useContext, useId, type CSSProperties } from 'react';
import { DEFAULT_LAYOUT, type KeyboardLayout } from '../core/keyboardLayout';
import type { KeyHeat, KeyHeatLevel } from '../core/typing';

export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th';

export const FINGER_NAME: Record<Finger, string> = {
  lp: 'meñique izquierdo',
  lr: 'anular izquierdo',
  lm: 'medio izquierdo',
  li: 'índice izquierdo',
  ri: 'índice derecho',
  rm: 'medio derecho',
  rr: 'anular derecho',
  rp: 'meñique derecho',
  th: 'pulgar',
};

interface KeyDef {
  /** Lo que escribe la tecla sola, con Shift y con AltGr. */
  base: string;
  shift?: string;
  altgr?: string;
  finger: Finger;
  /** Ancho relativo (1 = una tecla normal). */
  w?: number;
  /** Las teclas con relieve para ubicar los índices sin mirar. */
  bump?: boolean;
}

const k = (base: string, finger: Finger, shift?: string, altgr?: string, extra: Partial<KeyDef> = {}): KeyDef => ({
  base,
  shift,
  altgr,
  finger,
  ...extra,
});

const LATAM: KeyDef[][] = [
  [
    k('|', 'lp', '°', '¬'), k('1', 'lp', '!'), k('2', 'lr', '"'), k('3', 'lm', '#'), k('4', 'li', '$'), k('5', 'li', '%'),
    k('6', 'ri', '&'), k('7', 'ri', '/'), k('8', 'rm', '('), k('9', 'rr', ')'), k('0', 'rp', '='), k("'", 'rp', '?', '\\'),
    k('¿', 'rp', '¡'), k('Borrar', 'rp', undefined, undefined, { w: 1.8 }),
  ],
  [
    k('Tab', 'lp', undefined, undefined, { w: 1.4 }), k('q', 'lp', 'Q', '@'), k('w', 'lr', 'W'), k('e', 'lm', 'E'), k('r', 'li', 'R'),
    k('t', 'li', 'T'), k('y', 'ri', 'Y'), k('u', 'ri', 'U'), k('i', 'rm', 'I'), k('o', 'rr', 'O'), k('p', 'rp', 'P'),
    k('´', 'rp', '¨'), k('+', 'rp', '*', '~'), k('Enter', 'rp', undefined, undefined, { w: 1.4 }),
  ],
  [
    k('Bloq Mayús', 'lp', undefined, undefined, { w: 1.7 }), k('a', 'lp', 'A'), k('s', 'lr', 'S'), k('d', 'lm', 'D'),
    k('f', 'li', 'F', undefined, { bump: true }), k('g', 'li', 'G'), k('h', 'ri', 'H'), k('j', 'ri', 'J', undefined, { bump: true }),
    k('k', 'rm', 'K'), k('l', 'rr', 'L'), k('ñ', 'rp', 'Ñ'), k('{', 'rp', '[', '^'), k('}', 'rp', ']', '`'),
  ],
  [
    k('Mayús', 'lp', undefined, undefined, { w: 1.3 }), k('<', 'lp', '>'), k('z', 'lp', 'Z'), k('x', 'lr', 'X'), k('c', 'lm', 'C'),
    k('v', 'li', 'V'), k('b', 'li', 'B'), k('n', 'ri', 'N'), k('m', 'ri', 'M'), k(',', 'rm', ';'), k('.', 'rr', ':'),
    k('-', 'rp', '_'), k('Mayús', 'rp', undefined, undefined, { w: 2.3 }),
  ],
  [k('AltGr', 'th', undefined, undefined, { w: 1.6 }), k('Espacio', 'th', undefined, undefined, { w: 7 }), k('AltGr', 'th', undefined, undefined, { w: 1.6 })],
];

// España: la ç y la tilde a la derecha de la Ñ, el ` y el ^ a la derecha de la P, la @ con AltGr + 2 y las llaves y
// corchetes con AltGr. Las mismas posiciones y los mismos dedos que la latinoamericana: cambia lo que lleva cada tecla.
// En Windows, la ~ (AltGr + 4) es tecla muerta, como ` y ^: espera otra tecla. El teclado no marca las muertas (solo
// arma la tilde y la diéresis con ACCENTS): hoy ningún texto de mecanografía ni de la carrera las pide sueltas.
const ES: KeyDef[][] = [
  [
    k('º', 'lp', 'ª', '\\'), k('1', 'lp', '!', '|'), k('2', 'lr', '"', '@'), k('3', 'lm', '·', '#'), k('4', 'li', '$', '~'),
    k('5', 'li', '%'), k('6', 'ri', '&', '¬'), k('7', 'ri', '/'), k('8', 'rm', '('), k('9', 'rr', ')'), k('0', 'rp', '='),
    k("'", 'rp', '?'), k('¡', 'rp', '¿'), k('Borrar', 'rp', undefined, undefined, { w: 1.8 }),
  ],
  [
    k('Tab', 'lp', undefined, undefined, { w: 1.4 }), k('q', 'lp', 'Q'), k('w', 'lr', 'W'), k('e', 'lm', 'E', '€'), k('r', 'li', 'R'),
    k('t', 'li', 'T'), k('y', 'ri', 'Y'), k('u', 'ri', 'U'), k('i', 'rm', 'I'), k('o', 'rr', 'O'), k('p', 'rp', 'P'),
    k('`', 'rp', '^', '['), k('+', 'rp', '*', ']'), k('Enter', 'rp', undefined, undefined, { w: 1.4 }),
  ],
  [
    k('Bloq Mayús', 'lp', undefined, undefined, { w: 1.7 }), k('a', 'lp', 'A'), k('s', 'lr', 'S'), k('d', 'lm', 'D'),
    k('f', 'li', 'F', undefined, { bump: true }), k('g', 'li', 'G'), k('h', 'ri', 'H'), k('j', 'ri', 'J', undefined, { bump: true }),
    k('k', 'rm', 'K'), k('l', 'rr', 'L'), k('ñ', 'rp', 'Ñ'), k('´', 'rp', '¨', '{'), k('ç', 'rp', 'Ç', '}'),
  ],
  [
    k('Mayús', 'lp', undefined, undefined, { w: 1.3 }), k('<', 'lp', '>'), k('z', 'lp', 'Z'), k('x', 'lr', 'X'), k('c', 'lm', 'C'),
    k('v', 'li', 'V'), k('b', 'li', 'B'), k('n', 'ri', 'N'), k('m', 'ri', 'M'), k(',', 'rm', ';'), k('.', 'rr', ':'),
    k('-', 'rp', '_'), k('Mayús', 'rp', undefined, undefined, { w: 2.3 }),
  ],
  [k('AltGr', 'th', undefined, undefined, { w: 1.6 }), k('Espacio', 'th', undefined, undefined, { w: 7 }), k('AltGr', 'th', undefined, undefined, { w: 1.6 })],
];

const LAYOUTS: Record<KeyboardLayout, KeyDef[][]> = { latam: LATAM, es: ES };

/**
 * La distribución que dibuja el teclado: la que eligió el jugador (la pone `GameProvider`, desde el progreso). Fuera
 * de él, como en una prueba suelta, la latinoamericana, la de antes de poder elegir.
 */
export const KeyboardLayoutContext = createContext<KeyboardLayout>(DEFAULT_LAYOUT);

const ACCENTS: Record<string, [string, string]> = {
  á: ['´', 'a'], é: ['´', 'e'], í: ['´', 'i'], ó: ['´', 'o'], ú: ['´', 'u'],
  Á: ['´', 'A'], É: ['´', 'E'], Í: ['´', 'I'], Ó: ['´', 'O'], Ú: ['´', 'U'],
  ü: ['¨', 'u'], Ü: ['¨', 'U'],
};

export interface KeyPlan {
  /** Las teclas a pulsar, en orden (la tilde va antes que la vocal). */
  keys: { key: KeyDef; shift: boolean; altgr: boolean }[];
  finger: Finger | null;
}

function findKey(ch: string, rows: KeyDef[][]): { key: KeyDef; shift: boolean; altgr: boolean } | null {
  if (ch === ' ') return { key: rows[4][1], shift: false, altgr: false };
  if (ch === '\n') return { key: rows[1][13], shift: false, altgr: false };
  for (const row of rows) {
    for (const key of row) {
      if (key.base === ch && key.base.length === 1) return { key, shift: false, altgr: false };
      if (key.shift === ch) return { key, shift: true, altgr: false };
      if (key.altgr === ch) return { key, shift: false, altgr: true };
    }
  }
  return null;
}

/** Cómo se escribe un carácter en un teclado: qué teclas, con qué dedo. */
export function planFor(ch: string | undefined, layout: KeyboardLayout = DEFAULT_LAYOUT): KeyPlan {
  if (ch === undefined) return { keys: [], finger: null };
  const accent = ACCENTS[ch];
  const parts = accent ? accent : [ch];
  const rows = LAYOUTS[layout];
  const keys = parts.map((p) => findKey(p, rows)).filter((x): x is NonNullable<typeof x> => x !== null);
  const last = keys[keys.length - 1];
  return { keys, finger: last ? last.key.finger : null };
}

const isLeft = (f: Finger) => f.startsWith('l');

/** Lo que dice la tecla dibujada: las letras en mayúscula, como en un teclado de verdad. */
const keyLabel = (key: KeyDef) => (key.base.length === 1 && key.base >= 'a' && key.base <= 'z' ? key.base.toUpperCase() : key.base === 'ñ' ? 'Ñ' : key.base === 'ç' ? 'Ç' : key.base);

// Memorizado: sus props son dos textos, y el reloj de la mecanografía re-renderiza al padre cuatro veces por
// segundo sin que cambie la tecla que sigue.
export const Keyboard = memo(function Keyboard({ next, hintId, weak }: { next: string | undefined; hintId?: string; weak?: readonly string[] }) {
  const layout = useContext(KeyboardLayoutContext);
  const rows = LAYOUTS[layout];
  const plan = planFor(next, layout);
  // Las teclas débiles van rayadas: un patrón, no un color, y la leyenda de abajo las nombra con texto.
  const weakKeys = new Set((weak ?? []).map((ch) => planFor(ch, layout).keys.at(-1)?.key).filter((k): k is KeyDef => k !== undefined));
  const main = plan.keys[plan.keys.length - 1];
  const needShift = plan.keys.some((p) => p.shift);
  const needAltGr = plan.keys.some((p) => p.altgr);
  // Shift con la mano contraria a la de la tecla, como se enseña en mecanografía.
  const shiftSide = main && isLeft(main.key.finger) ? 'right' : 'left';
  const highlighted = new Set(plan.keys.map((p) => p.key));
  // Primero el dedo y después los modificadores, con su lado: «Mayús + anular derecho» sumaba una tecla y un dedo,
  // y no decía cuál Mayús, que el teclado sí marca.
  const finger = plan.finger ? FINGER_NAME[plan.finger] : '';
  const mods = [needShift ? `Mayús ${shiftSide === 'left' ? 'izquierda' : 'derecha'}` : '', needAltGr ? 'AltGr' : ''].filter(Boolean).join(' y ');
  const dead = plan.keys.length > 1 ? `Primero la ${plan.keys[0].shift ? 'diéresis' : 'tilde'}, luego la letra · ` : '';
  const hint = `${dead}${finger.charAt(0).toUpperCase()}${finger.slice(1)}${mods ? `, con ${mods}` : ''}`;

  return (
    <div className="keyboard">
      {rows.map((row, r) => (
        <div key={r} className="kb-row" aria-hidden="true">
          {row.map((key, i) => {
            let on = highlighted.has(key);
            if (key.base === 'Mayús' && needShift) on = (i === 0 ? 'left' : 'right') === shiftSide;
            if (key.base === 'AltGr' && needAltGr) on = i === 2;
            const label = keyLabel(key);
            return (
              <span
                key={i}
                className={`kb-key f-${key.finger} ${on ? 'on' : ''} ${key.bump ? 'bump' : ''} ${weakKeys.has(key) ? 'weak' : ''}`}
                style={{ '--w': key.w ?? 1 } as CSSProperties}
              >
                {key.shift && key.base.length === 1 && !/[a-zñç]/.test(key.base) && <span className="kb-shift">{key.shift}</span>}
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      ))}
      <p className="kb-hint" id={hintId}>
        {next === undefined
          ? '¡Listo!'
          : plan.finger
            ? hint
            : 'Esta tecla no está en el teclado de la pantalla'}
      </p>
      {weak && weak.length > 0 && <p className="kb-legend">Con rayas en el teclado: tus teclas débiles ({weak.join(', ')}).</p>}
    </div>
  );
});

const HEAT_RANK: Record<KeyHeatLevel, number> = { miss: 0, slow: 1, ok: 2 };

const keyList = (items: readonly KeyHeat[], detail: (h: KeyHeat) => string) =>
  items.map((h, i) => (
    <span key={h.key}>
      {i > 0 && ', '}
      <kbd className="weak-key">{h.key === ' ' ? 'Espacio' : h.key === '\n' ? 'Enter' : h.key}</kbd> {detail(h)}
    </span>
  ));

/**
 * El resultado de un texto de mecanografía, tecla por tecla (issue #177): el teclado de la pantalla con cada tecla
 * según cómo le fue en ese texto, y debajo lo mismo en texto, con la consistencia del ritmo. Las teclas dibujadas son
 * decoración (`aria-hidden`): la lista dice todo lo que muestran, y el estado de cada tecla no depende solo del color
 * (los errores llevan una cruz y borde grueso; las lentas, rayas y borde rayado; las que no salieron, borde de puntos
 * y sin relleno).
 */
export function KeyHeatmap({ heat, consistency }: { heat: readonly KeyHeat[]; consistency: number | null }) {
  const titleId = useId();
  const layout = useContext(KeyboardLayoutContext);
  // Varios caracteres van a la misma tecla (a, A, á): gana el peor.
  const levels = new Map<KeyDef, KeyHeatLevel>();
  for (const h of heat) {
    const key = planFor(h.key, layout).keys.at(-1)?.key;
    if (!key) continue;
    const prev = levels.get(key);
    if (prev === undefined || HEAT_RANK[h.level] < HEAT_RANK[prev]) levels.set(key, h.level);
  }
  const misses = heat.filter((h) => h.level === 'miss');
  const slow = heat.filter((h) => h.level === 'slow');
  // Se cuentan teclas del teclado, no caracteres: a, A y á son una. Las que no están en él cuentan una cada una.
  const offBoard = heat.filter((h) => h.level === 'ok' && !planFor(h.key, layout).keys.at(-1)).length;
  const ok = [...levels.values()].filter((l) => l === 'ok').length + offBoard;

  return (
    <figure className="key-heatmap" aria-labelledby={titleId}>
      <figcaption id={titleId}>Tus teclas en este texto</figcaption>
      <div className="kb-map" aria-hidden="true">
        {LAYOUTS[layout].map((row, r) => (
          <div key={r} className="kb-row">
            {row.map((key, i) => {
              const level = levels.get(key);
              return (
                <span key={i} className={`kb-key heat-${level ?? 'none'}`} style={{ '--w': key.w ?? 1 } as CSSProperties}>
                  <span>{keyLabel(key)}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="heat-legend">
        <li>
          <strong>Consistencia: {consistency === null ? 'sin medir' : `${Math.round(consistency * 100)} %`}</strong>.{' '}
          {consistency === null
            ? 'Hace falta un texto más largo para saber qué tan parejo fue tu ritmo.'
            : 'Qué tan parejo fue tu ritmo de una tecla a otra: 100 % es el mismo tiempo en todas.'}
        </li>
        {misses.length > 0 && (
          <li>
            <span className="heat-swatch heat-miss" aria-hidden="true" />
            Con errores: {keyList(misses, (h) => (h.misses === 1 ? '1 vez' : `${h.misses} veces`))}.
          </li>
        )}
        {slow.length > 0 && (
          <li>
            <span className="heat-swatch heat-slow" aria-hidden="true" />
            Lentas para tu ritmo en este texto: {keyList(slow, (h) => `${Math.round(h.meanMs ?? 0)} ms`)}.
          </li>
        )}
        {ok > 0 && (
          <li>
            <span className="heat-swatch heat-ok" aria-hidden="true" />
            {misses.length + slow.length === 0
              ? 'Todas sin errores y a buen ritmo.'
              : `Sin errores ni lentitud: ${ok === 1 ? 'otra tecla' : `las otras ${ok} teclas`}.`}
          </li>
        )}
        <li>
          <span className="heat-swatch heat-none" aria-hidden="true" />
          Apagadas: las teclas que no salieron en este texto.
        </li>
      </ul>
    </figure>
  );
}

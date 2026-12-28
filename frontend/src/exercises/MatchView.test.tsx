// @vitest-environment jsdom
// Emparejar (#439) jugado como lo juega alguien con el teclado: Tab entra a las columnas, las flechas las recorren,
// Enter o Espacio eligen un texto y después su pareja. Con un par cruzado cuesta una vida, dice cuáles iban juntos
// y el ejercicio vuelve sin las uniones; con todos bien, pasa.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { MatchExercise } from '../core/types';
import { Player, type PlaySpec } from '../screens/Player';
import { axeViolations, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { matchColumns } from './views';

const parejas: MatchExercise = {
  kind: 'match',
  prompt: 'Une cada comando con lo que hace.',
  explain: '`git add` prepara, `git commit` guarda y `git status` muestra.',
  pairs: [
    ['`git add`', 'prepara los cambios'],
    ['`git commit`', 'guarda una versión'],
    ['`git status`', 'muestra qué cambió'],
  ],
};

function spec(): PlaySpec {
  return {
    mode: 'level',
    title: 'Primeros commits',
    color: '#f05032',
    items: [{ exercise: parejas, key: 'git/primeros-commits/emparejar', trackId: 'git', levelId: 'primeros-commits', syntax: 'bash' }],
    hearts: 3,
    backHref: '#pista-git',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### Commits\n\n`git add` y después `git commit`.', syntax: 'bash', trackName: 'Git', glyph: 'Gi' },
    level: { trackId: 'git', levelId: 'primeros-commits', boss: false },
  };
}

async function start() {
  seedProgress();
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec()} />);
  await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
  return user;
}

const column = (side: 'izquierda' | 'derecha') => screen.getByRole('group', { name: side === 'izquierda' ? 'Primera lista' : 'Segunda lista' });
const items = (side: 'izquierda' | 'derecha') => within(column(side)).getAllByRole('button');
/** El aviso de las uniones, que lee el lector de pantalla. */
const said = () => document.querySelector('.match [role="status"]');
const plain = (text: string) => text.replace(/`/g, '');
/** Lo que dice un botón, sin el número de su unión ni lo que solo oye el lector de pantalla. */
const shown = (b: Element | null) => (b?.querySelector('.option-text')?.textContent ?? '');

/** Lleva el foco con las flechas, desde donde esté en las columnas, hasta el texto pedido. */
async function arrowTo(user: ReturnType<typeof userEvent.setup>, side: 'izquierda' | 'derecha', text: string) {
  const here = document.activeElement as HTMLElement;
  const inLeft = items('izquierda').includes(here as HTMLButtonElement);
  const row = (inLeft ? items('izquierda') : items('derecha')).indexOf(here as HTMLButtonElement);
  expect(row).toBeGreaterThanOrEqual(0);
  if (inLeft !== (side === 'izquierda')) await user.keyboard(side === 'izquierda' ? '{ArrowLeft}' : '{ArrowRight}');
  const target = items(side).findIndex((b) => shown(b) === plain(text));
  for (let r = row; r !== target; r += target > r ? 1 : -1) await user.keyboard(target > row ? '{ArrowDown}' : '{ArrowUp}');
  expect(shown(document.activeElement)).toBe(plain(text));
}

/** Tab hasta el botón pedido (lo que haría alguien sin mouse). */
async function tabTo(user: ReturnType<typeof userEvent.setup>, name: string) {
  for (let i = 0; i < 20 && document.activeElement !== screen.getByRole('button', { name }); i++) await user.tab();
  expect(screen.getByRole('button', { name })).toHaveFocus();
}

describe('emparejar', () => {
  it('las dos columnas nunca quedan en el mismo orden: cada pareja a la altura de la suya se adivinaría', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const n of [3, 4, 5]) {
        const { left, right } = matchColumns(n, seed);
        expect([...left].sort()).toEqual([...right].sort());
        expect(right).not.toEqual(left);
      }
    }
  });

  it('con las semillas del reproductor, la altura de un texto no dice dónde está su pareja', () => {
    // Las semillas que usa Player.tsx (ExerciseBody): pequeñas y seguidas, de un turno al siguiente.
    const seeds = Array.from({ length: 60 }, (_, index) => [0, 1, 2].map((attempt) => index * 7919 + attempt * 104729 + 1)).flat();
    for (const n of [3, 4, 5]) {
      let same = 0;
      const patterns = new Map<string, number>();
      for (const seed of seeds) {
        const { left, right } = matchColumns(n, seed);
        // Dónde quedó la pareja de cada fila: el patrón que un jugador podría aprender.
        const pattern = left.map((pair) => right.indexOf(pair)).join('');
        patterns.set(pattern, (patterns.get(pattern) ?? 0) + 1);
        same += left.filter((pair, row) => right[row] === pair).length;
      }
      const rate = same / (seeds.length * n);
      expect([n, rate < 1.5 / n]).toEqual([n, true]);
      expect([n, Math.max(...patterns.values()) / seeds.length < 0.35]).toEqual([n, true]);
    }
  });

  it('con un par cruzado cuesta una vida, dice cuáles iban juntos y vuelve; con todos bien, pasa', async () => {
    const user = await start();
    expect(screen.getByText('Empareja')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: parejas.prompt })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    expect(await axeViolations()).toEqual([]);

    // Desde la consigna, Tab entra a la columna izquierda.
    await user.tab();
    expect(items('izquierda')[0]).toHaveFocus();
    const [add, commit, status] = parejas.pairs;
    // Cruzados: `git add` con lo que hace `git commit`, y al revés.
    await arrowTo(user, 'izquierda', add[0]);
    await user.keyboard('{Enter}');
    expect(document.activeElement).toHaveAttribute('aria-pressed', 'true');
    await arrowTo(user, 'derecha', commit[1]);
    await user.keyboard('{Enter}');
    expect(within(column('izquierda')).getByRole('button', { name: /^git add, unido con «guarda una versión»$/ })).toBeInTheDocument();
    expect(said()).toHaveTextContent('«git add» unido con «guarda una versión». 1 de 3 unidos.');
    // Empezar por la derecha también une.
    await arrowTo(user, 'derecha', add[1]);
    await user.keyboard(' ');
    await arrowTo(user, 'izquierda', commit[0]);
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    await arrowTo(user, 'izquierda', status[0]);
    await user.keyboard('{Enter}');
    await arrowTo(user, 'derecha', status[1]);
    await user.keyboard('{Enter}');
    expect(await axeViolations()).toEqual([]);

    // Enter hace lo mismo que tocar, también con todo unido: suelta el último par, y se vuelve a unir.
    await user.keyboard('{Enter}');
    expect(said()).toHaveTextContent('«muestra qué cambió» suelto. 2 de 3 unidos.');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    await arrowTo(user, 'izquierda', status[0]);
    await user.keyboard('{Enter}');
    expect(said()).toHaveTextContent('«git status» unido con «muestra qué cambió». 3 de 3 unidos.');
    // Se comprueba con «Comprobar», como al ordenar líneas.
    await tabTo(user, 'Comprobar');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Continuar' });
    expect(next).toHaveAccessibleDescription(/^Casi: algún par no va así/);
    expect(next).toHaveAccessibleDescription(/Respuesta correcta: git add : prepara los cambios git commit : guarda una versión git status : muestra qué cambió/);
    expect(within(column('izquierda')).getByRole('button', { name: /^git add, unido con «guarda una versión»\s?\(tu respuesta, incorrecta\)$/ })).toBeDisabled();
    expect(within(column('izquierda')).getByRole('button', { name: /^git status, unido con «muestra qué cambió»\s?\(correcta\)$/ })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // Vuelve sin las uniones de antes.
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    expect(items('izquierda').every((b) => !/unido/.test(b.textContent ?? '') && !b.querySelector('.match-tag'))).toBe(true);
    await user.tab();
    for (const [a, b] of parejas.pairs) {
      await arrowTo(user, 'izquierda', a);
      await user.keyboard('{Enter}');
      await arrowTo(user, 'derecha', b);
      await user.keyboard('{Enter}');
    }
    // Con todo unido, Espacio sigue soltando: el último par vuelve a quedar por unir, y se une otra vez.
    const [lastLeft, lastRight] = parejas.pairs[parejas.pairs.length - 1];
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    await arrowTo(user, 'izquierda', lastLeft);
    await user.keyboard(' ');
    expect(within(column('derecha')).getByRole('button', { name: new RegExp(`^${lastRight}, unido`) })).toBeInTheDocument();
    // También se llega a «Comprobar» con Tab.
    await tabTo(user, 'Comprobar');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAccessibleDescription(/git add prepara/);
    expect(screen.queryByText('Respuesta correcta:')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Enter}');
    expect(savedProgress().levels['git/primeros-commits']).toMatchObject({ completions: 1 });
  });

  it('tocar un texto ya unido lo suelta y lo deja elegido, para unirlo con otro', async () => {
    const user = await start();
    const [add, commit] = parejas.pairs;
    const left = (t: string) => within(column('izquierda')).getByRole('button', { name: new RegExp(`^${plain(t)}`) });
    const right = (t: string) => within(column('derecha')).getByRole('button', { name: new RegExp(`^${t}`) });
    await user.click(left(add[0]));
    await user.click(right(commit[1]));
    expect(left(add[0])).toHaveAccessibleName('git add, unido con «guarda una versión»');
    expect(right(commit[1])).toHaveAccessibleName('guarda una versión, unido con «git add»');
    // Suelto: ya no está unido, queda elegido, y su pareja de antes queda libre.
    await user.click(left(add[0]));
    expect(left(add[0])).toHaveAccessibleName('git add');
    expect(left(add[0])).toHaveAttribute('aria-pressed', 'true');
    expect(right(commit[1])).toHaveAccessibleName('guarda una versión');
    await user.click(right(add[1]));
    expect(left(add[0])).toHaveAccessibleName('git add, unido con «prepara los cambios»');
    // Unir con uno que ya tenía pareja se la quita a la otra.
    await user.click(left(commit[0]));
    await user.click(right(add[1]));
    expect(left(commit[0])).toHaveAccessibleName('git commit, unido con «prepara los cambios»');
    expect(left(add[0])).toHaveAccessibleName('git add');
    // Tocar dos veces el mismo lo deja de elegir.
    await user.click(left(add[0]));
    await user.click(left(add[0]));
    expect(left(add[0])).toHaveAttribute('aria-pressed', 'false');
  });
});

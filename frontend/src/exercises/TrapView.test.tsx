// @vitest-environment jsdom
// La trampa jugada como la juega alguien: elegir lo que va en el hueco, ver el código con esa elección, comprobar y
// leer en la consola qué hizo el código y cómo terminó Peuco. Un error cuesta una vida y la trampa vuelve al final.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { TrapExercise } from '../core/types';
import { Player, type PlaySpec } from '../screens/Player';
import { axeViolations, renderWithGame, savedProgress, seedProgress } from '../test/utils';

const trampa: TrapExercise = {
  kind: 'trap',
  prompt: 'El puente tiene los tramos del 1 al 10. ¿Qué rango va en el hueco?',
  explain: '`a..b` no incluye `b`; `a..=b` sí.',
  hint: 'Un rango con `..` deja afuera el último número.',
  scene: 'puente',
  code: 'for tramo in ___ {\n    puente.extender(tramo);\n}',
  options: ['1..10', '1..=10', '0..10'],
  answer: 1,
  outputs: ['tramos 1 a 9: falta el 10', 'tramos 1 a 10: el puente llega al otro lado', 'tramos 0 a 9: falta el 10'],
  feedback: { '0': '`1..10` recorre del 1 al 9.' },
};

function spec(): PlaySpec {
  return {
    mode: 'level',
    title: 'Bucles',
    color: '#ce422b',
    items: [{ exercise: trampa, key: 'rust/bucles/trampa', trackId: 'rust', levelId: 'bucles', syntax: 'rust' }],
    hearts: 3,
    backHref: '#pista-rust',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### Rangos\n\n`0..3` no incluye el 3.', syntax: 'rust', trackName: 'Rust', glyph: 'Rs' },
    level: { trackId: 'rust', levelId: 'bucles', boss: false },
  };
}

async function start(patch: Parameters<typeof seedProgress>[0] = {}) {
  seedProgress(patch);
  const user = userEvent.setup();
  renderWithGame(<Player spec={spec()} />);
  await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
  return user;
}

const options = () => screen.getByRole('group', { name: trampa.prompt });
const code = () => document.querySelector('.trap pre.code-block') as HTMLElement;
const consoleText = () => (document.querySelector('.trap-console') as HTMLElement).textContent ?? '';

describe('una trampa', () => {
  it('el código muestra el hueco hasta que se elige, y después lo elegido en su lugar', async () => {
    const user = await start();
    expect(screen.getByText('Salva a Peuco')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: trampa.prompt })).toHaveFocus();
    expect(code()).toHaveTextContent('for tramo in ___ {');
    expect(consoleText()).toContain('Peuco espera tu código.');
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeDisabled();
    expect(await axeViolations()).toEqual([]);

    await user.click(within(options()).getByRole('button', { name: '1..10' }));
    expect(code()).toHaveTextContent('for tramo in 1..10 {');
    expect(consoleText()).toContain('Listo para correr');
    // Cambiar de idea cambia el código.
    await user.click(within(options()).getByRole('button', { name: '0..10' }));
    expect(code()).toHaveTextContent('for tramo in 0..10 {');
  });

  it('con la opción equivocada, la consola dice qué hizo el código, cuesta una vida y la trampa vuelve', async () => {
    const user = await start();
    await user.click(within(options()).getByRole('button', { name: '1..10' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));

    // La consola de la escena: la salida de esa opción, con ✗ y con palabras, y cómo terminó Peuco.
    expect(consoleText()).toContain('Falló: tramos 1 a 9: falta el 10');
    expect(consoleText()).toContain('El puente no llegó al otro lado y Peuco cayó al fondo.');
    expect(screen.getByText(/recorre del 1 al 9\./)).toHaveTextContent('1..10 recorre del 1 al 9.');
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    // El botón para seguir lo cuenta todo a quien usa lector de pantalla: qué corrió Peuco y la respuesta correcta.
    const next = screen.getByRole('button', { name: 'Continuar' });
    expect(next).toHaveAccessibleDescription(/Peuco corrió tu código: tramos 1 a 9: falta el 10\. El puente no llegó/);
    expect(next).toHaveAccessibleDescription(/Respuesta correcta: 1\.\.=10/);
    expect(within(options()).getByRole('button', { name: /^1\.\.=10/ })).toHaveAccessibleName(/\(correcta\)$/);
    expect(await axeViolations()).toEqual([]);

    // Vuelve al final de la cola, sin la elección anterior; ahora se elige con su número, como en una pregunta.
    await user.click(next);
    expect(code()).toHaveTextContent('for tramo in ___ {');
    const right = within(options()).getAllByRole('button').findIndex((b) => b.textContent?.includes('1..=10'));
    await user.keyboard(String(right + 1));
    expect(code()).toHaveTextContent('for tramo in 1..=10 {');
    await user.keyboard('{Enter}');
    expect(consoleText()).toContain('Funcionó: tramos 1 a 10: el puente llega al otro lado');
    expect(consoleText()).toContain('El puente llegó al otro lado y Peuco cruzó.');
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(savedProgress().levels['rust/bucles']).toMatchObject({ stars: 2, completions: 1 });
  });

  it('Peuco es el de la historia de la trampa: la escena lo dibuja sin el accesorio del jugador y lo nombra', async () => {
    // Las semillas nombran a Peuco en las consignas, el código y la consola de las trampas («Peuco avanza sin
    // puente»). La escena lo dibuja a él, sin el gorro que el jugador le puso, para que nada tape la escena.
    const user = await start({
      purchases: { gorro: { at: '2026-11-30T12:00:00.000Z', price: 60 } },
      look: { theme: 'atlas', mascot: 'peuco', medal: null, accessory: 'gorro' },
    });
    expect(screen.getByText('Salva a Peuco')).toBeInTheDocument();
    const scene = document.querySelector('.trap-svg') as SVGElement;
    expect(scene.querySelector('.mascot-peuco')).not.toBeNull();
    expect(scene.querySelector('.mascot-accessory')).toBeNull();
    expect(consoleText()).toContain('Peuco espera tu código.');

    await user.click(within(options()).getByRole('button', { name: '1..=10' }));
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(consoleText()).toContain('El puente llegó al otro lado y Peuco cruzó.');
    expect((document.querySelector('.trap-svg') as SVGElement).querySelector('.mascot-peuco.is-celebrando')).not.toBeNull();
    expect(await axeViolations()).toEqual([]);
  });
});

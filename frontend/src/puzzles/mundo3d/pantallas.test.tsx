// @vitest-environment jsdom
// Los cuatro puzzles con la vista 3D, como los ve alguien cuyo navegador tiene WebGPU. El motor es falso (jsdom no
// tiene GPU): anota cada escena que recibe, y la prueba juega con teclas de verdad y mira que la escena siga a la
// partida. La descripción en palabras es la misma que la del tablero en 2D, y no se repite.

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame, typed } from '../../test/utils';
import { describeFactory } from '../fabrica/Board';
import { Fabrica } from '../fabrica/Fabrica';
import { FABRICA } from '../fabrica/puzzles';
import { Factory } from '../fabrica/sim';
import { GhostRace } from '../fantasma/GhostRace';
import { ERROR } from '../fantasma/escena3d';
import type { GhostPuzzle } from '../fantasma/puzzles';
import { describeBay } from '../invernadero/Board';
import { Invernadero } from '../invernadero/Invernadero';
import { INVERNADERO } from '../invernadero/puzzles';
import { Bay } from '../invernadero/sim';
import { laberinto } from '../laberinto/index';
import type { LaberintoDef } from '../laberinto/logic';
import type { Escena } from './escena';
import type { Motor } from './motor';

const motores = vi.hoisted(() => ({ hechos: [] as Motor[] }));

vi.mock('./soporte', async (original) => ({
  ...(await original<typeof import('./soporte')>()),
  hayWebGPU: () => true,
  hayAdaptador: () => Promise.resolve(true),
  movimientoReducido: () => false,
}));

vi.mock('./motor', () => ({
  crearMotor: async () => {
    const m = { poner: vi.fn(), orbitar: vi.fn(), acercar: vi.fn(), centrar: vi.fn(), destruir: vi.fn() } as unknown as Motor;
    motores.hechos.push(m);
    return m;
  },
}));

beforeEach(() => {
  motores.hechos = [];
});

/** La última escena que recibió el motor que está vivo. */
function ultima(): Escena {
  const vivo = motores.hechos.filter((m) => !(m.destruir as ReturnType<typeof vi.fn>).mock.calls.length).at(-1)!;
  const llamadas = (vivo.poner as ReturnType<typeof vi.fn>).mock.calls;
  return llamadas[llamadas.length - 1][0] as Escena;
}

const pieza = (clave: string) => ultima().piezas.find((p) => p.clave === clave);

async function mundoListo() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Acercar la cámara' })).toBeEnabled());
}

describe('los puzzles en 3D', () => {
  it('el Laberinto: el mundo va arriba del editor, y el cursor 3D se mueve con las teclas', async () => {
    const def: LaberintoDef = {
      id: 'prueba-3d',
      title: 'Prueba',
      difficulty: 1,
      tip: 'Recoge la moneda.',
      rows: [' *S'],
      cursor: [0, 0],
      allowed: ['h', 'l'],
      par: 2,
      solution: 'll',
    };
    const user = userEvent.setup();
    renderWithGame(
      <main>
        <laberinto.Component puzzle={def} onSolved={() => {}} />
      </main>,
    );
    await mundoListo();
    const antes = pieza('cursor')!.pos[0];
    await user.click(screen.getByRole('textbox', { name: /Laberinto Vim/ }));
    await user.keyboard('l');
    await waitFor(() => expect(pieza('cursor')!.pos[0]).toBeGreaterThan(antes));
    // El editor sigue siendo el tablero: el mundo 3D es decorativo para un lector de pantalla.
    expect(screen.getByRole('textbox', { name: /Laberinto Vim/ })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('el Invernadero: la bahía en 3D lleva la descripción del tablero, una sola vez', async () => {
    const def = INVERNADERO[0];
    renderWithGame(
      <main>
        <Invernadero puzzle={def} onSolved={() => {}} />
      </main>,
    );
    const descripcion = describeBay(new Bay(def));
    expect(await screen.findAllByRole('img', { name: descripcion })).toHaveLength(1);
    await mundoListo();
    expect(pieza('bot-cuerpo')).toBeDefined();
    expect(await axeViolations()).toEqual([]);
    // En 2D vuelve el tablero de siempre, con la misma descripción.
    await userEvent.setup().click(screen.getByRole('button', { name: 'Ver en 2D' }));
    expect(screen.getAllByRole('img', { name: descripcion })).toHaveLength(1);
  });

  it('la Fábrica: la cubierta en 3D lleva la descripción del tablero', async () => {
    const def = FABRICA[0];
    renderWithGame(
      <main>
        <Fabrica puzzle={def} onSolved={() => {}} />
      </main>,
    );
    expect(await screen.findAllByRole('img', { name: describeFactory(new Factory(def)) })).toHaveLength(1);
    await mundoListo();
    expect(ultima().piezas.some((p) => p.clave.endsWith('-fuente'))).toBe(true);
    expect(ultima().piezas.some((p) => p.clave.endsWith('-bodega'))).toBe(true);
    expect(await axeViolations()).toEqual([]);
  });

  it('la carrera del fantasma: cada letra bien escrita se pone verde en la pista', async () => {
    const corto: GhostPuzzle = { id: 'prueba-3d', title: 'Prueba', difficulty: 1, rivalWpm: 25, text: 'hola' };
    const user = userEvent.setup();
    renderWithGame(
      <main>
        <GhostRace puzzle={corto} onSolved={() => {}} />
      </main>,
    );
    await mundoListo();
    expect(pieza('baldosa-0')!.color).toBe('vim-blue');
    await user.keyboard(typed('h'));
    await waitFor(() => expect(pieza('baldosa-0')!.color).toBe('vim-green'));
    expect(pieza('baldosa-1')!.color).toBe('vim-blue');
    await user.keyboard(typed('x'));
    await waitFor(() => expect(pieza('baldosa-1')!.color).toBe(ERROR));
    expect(await axeViolations()).toEqual([]);
  });
});

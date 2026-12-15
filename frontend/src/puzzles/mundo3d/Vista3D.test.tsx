// @vitest-environment jsdom
// La vista 3D vista por el jugador. jsdom no tiene WebGPU, así que el motor es uno falso (vi.mock) que anota lo que
// le piden; lo que se prueba es la pantalla: cuándo se ofrece el 3D, el botón para volver al 2D (y que se recuerde),
// los botones de la cámara y qué pasa si el motor no arranca.

import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../test/utils';
import type { Escena } from './escena';
import type { Motor } from './motor';
import { Vista3D } from './Vista3D';

const gpu = vi.hoisted(() => ({ api: false, adaptador: false }));
const motores = vi.hoisted(() => ({ hechos: [] as Motor[], falla: false }));

vi.mock('./soporte', async (original) => ({
  ...(await original<typeof import('./soporte')>()),
  hayWebGPU: () => gpu.api,
  hayAdaptador: () => Promise.resolve(gpu.adaptador),
  movimientoReducido: () => false,
}));

vi.mock('./motor', () => ({
  crearMotor: vi.fn(async () => {
    if (motores.falla) throw new Error('sin dispositivo');
    const m = {
      adaptador: 'falso',
      timestamps: false,
      poner: vi.fn(),
      orbitar: vi.fn(),
      acercar: vi.fn(),
      centrar: vi.fn(),
      destruir: vi.fn(),
    } as unknown as Motor;
    motores.hechos.push(m);
    return m;
  }),
}));

const escena = (n: number): Escena => ({ ancho: 3, fondo: 3, piezas: [{ clave: `p${n}`, malla: 'caja', pos: [0, 0, 0], color: 'vim-blue' }] });
const plano = <div role="img" aria-label="El tablero en 2D" />;

/** Dentro de un `<main>`, como en la app: axe pide que todo esté en una región. */
function montar(ui: ReactElement) {
  const r = render(<main>{ui}</main>);
  return { ...r, rerender: (otro: ReactElement) => r.rerender(<main>{otro}</main>) };
}

beforeEach(() => {
  gpu.api = true;
  gpu.adaptador = true;
  motores.hechos = [];
  motores.falla = false;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Vista3D', () => {
  it('sin WebGPU el puzzle se ve como siempre: el tablero en 2D y nada que elegir', async () => {
    gpu.api = false;
    montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    expect(screen.getByRole('img', { name: 'El tablero en 2D' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ver en/ })).not.toBeInTheDocument();
  });

  it('con la API pero sin adaptador tampoco ofrece el 3D', async () => {
    gpu.adaptador = false;
    montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    await act(async () => {});
    expect(screen.getByRole('img', { name: 'El tablero en 2D' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ver en/ })).not.toBeInTheDocument();
  });

  it('con WebGPU muestra el mundo con la misma descripción y le pasa cada escena nueva al motor', async () => {
    const { rerender } = montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    expect(await screen.findByRole('img', { name: 'El tablero en 3D' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'El tablero en 2D' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Acercar la cámara' })).toBeEnabled());
    const [m] = motores.hechos;
    expect(m.poner).toHaveBeenLastCalledWith(escena(1));
    rerender(<Vista3D escena={escena(2)} etiqueta="El tablero en 3D" plano={plano} />);
    expect(m.poner).toHaveBeenLastCalledWith(escena(2));
    expect(await axeViolations()).toEqual([]);
  });

  it('la cámara se maneja con botones', async () => {
    const user = userEvent.setup();
    montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    const camara = await screen.findByRole('group', { name: 'Cámara del mundo 3D' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Acercar la cámara' })).toBeEnabled());
    const [m] = motores.hechos;
    await user.click(screen.getByRole('button', { name: 'Girar la cámara a la izquierda' }));
    expect(m.orbitar).toHaveBeenCalledWith(0.35, 0);
    await user.click(screen.getByRole('button', { name: 'Alejar la cámara' }));
    expect(m.acercar).toHaveBeenCalledWith(1 / 1.2);
    await user.click(screen.getByRole('button', { name: 'Volver la cámara al comienzo' }));
    expect(m.centrar).toHaveBeenCalled();
    expect(camara).toBeInTheDocument();
  });

  it('un clic en la cámara no le quita el foco al puzzle', async () => {
    const user = userEvent.setup();
    montar(
      <>
        <textarea aria-label="El puzzle" />
        <Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />
      </>,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Acercar la cámara' })).toBeEnabled());
    await user.click(screen.getByRole('textbox', { name: 'El puzzle' }));
    await user.click(screen.getByRole('button', { name: 'Acercar la cámara' }));
    expect(motores.hechos[0].acercar).toHaveBeenCalledWith(1.2);
    expect(screen.getByRole('textbox', { name: 'El puzzle' })).toHaveFocus();
  });

  it('se puede volver al 2D, y la próxima vez empieza en 2D', async () => {
    const user = userEvent.setup();
    const { unmount } = montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Acercar la cámara' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Ver en 2D' }));
    expect(screen.getByRole('img', { name: 'El tablero en 2D' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Cámara del mundo 3D' })).not.toBeInTheDocument();
    expect(motores.hechos[0].destruir).toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
    unmount();

    montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    expect(await screen.findByRole('button', { name: 'Ver en 3D' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'El tablero en 2D' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver en 3D' }));
    expect(await screen.findByRole('img', { name: 'El tablero en 3D' })).toBeInTheDocument();
  });

  it('si el motor no arranca, avisa y deja el tablero en 2D', async () => {
    motores.falla = true;
    montar(<Vista3D escena={escena(1)} etiqueta="El tablero en 3D" plano={plano} />);
    expect(await screen.findByRole('status')).toHaveTextContent('No se pudo abrir la vista 3D en este navegador: se ve en 2D.');
    expect(screen.getByRole('img', { name: 'El tablero en 2D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver en 3D' })).toBeInTheDocument();
  });

  it('sin descripción el mundo es decorativo: un lector de pantalla no lo encuentra', async () => {
    montar(<Vista3D escena={escena(1)} plano={null} />);
    await screen.findByRole('group', { name: 'Cámara del mundo 3D' });
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

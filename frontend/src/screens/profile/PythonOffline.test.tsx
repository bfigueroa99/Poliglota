// @vitest-environment jsdom
// Guardar Python en el dispositivo desde los ajustes del perfil (issue #412): el botón, el avance, el aviso al terminar
// o al fallar, quitarlo, y el aviso sin conexión que pasa Python a «Funciona». El worker de verdad se prueba en
// pwa/worker.test.ts y en Chromium en e2e/estatico/sinconexion.e2e.ts; aquí un worker de mentira contesta por el puerto.

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askPython, PYTHON_STALL_MS, resetDevice, startOffline, useDevice } from '../../pwa/device';
import type { PythonReply, PythonRequest } from '../../pwa/worker';
import { axeViolations, renderApp, renderWithGame, seedProgress } from '../../test/utils';
import { DeviceNotice } from '../../ui/DeviceNotice';
import { PYTHON_STORAGE_NOTE } from './PythonOffline';

const TOTAL = 13_530_536;

/** El worker a cargo: anota lo que le piden y contesta cuando la prueba quiere, por el puerto de cada pedido. */
class FakeWorker {
  readonly asked: PythonRequest['action'][] = [];
  private port: MessagePort | null = null;
  postMessage(request: PythonRequest, [port]: MessagePort[]) {
    this.asked.push(request.action);
    this.port = port;
  }
  async reply(...replies: PythonReply[]) {
    const port = this.port!;
    for (const r of replies) port.postMessage(r);
    // Los mensajes de un MessageChannel llegan en otra tarea. Con `setImmediate`, que las pruebas no falsean: así se
    // puede contestar también con el reloj falso.
    for (let i = 0; i < 5; i++) await act(() => new Promise((r) => setImmediate(r)));
  }
}

/** `navigator.serviceWorker` con un worker ya a cargo. */
async function withWorker(): Promise<FakeWorker> {
  const worker = new FakeWorker();
  const container = Object.assign(new EventTarget(), {
    register: vi.fn(async () => ({ update: async () => {} })),
    ready: Promise.resolve({ active: worker }),
  });
  startOffline(container as unknown as ServiceWorkerContainer);
  await waitFor(() => expect(worker.asked).toEqual(['status']));
  return worker;
}

const saveButton = () => screen.getByRole('button', { name: 'Guardar Python para usarlo sin conexión' });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // Cada prueba parte como una página recién abierta: sin worker, sin puertos abiertos ni plazos corriendo.
  resetDevice();
});

describe('Python sin conexión, en los ajustes del perfil', () => {
  it('sin service worker (http, un navegador viejo) no aparece: no habría dónde guardarlo', () => {
    seedProgress();
    renderApp('#perfil');
    expect(screen.getByRole('heading', { name: 'Ajustes' })).toBeInTheDocument();
    expect(screen.queryByText(/Python sin conexión/)).not.toBeInTheDocument();
  });

  it('dice cuánto ocupa, muestra el avance y avisa cuando quedó guardado, con el foco en el mismo botón', async () => {
    seedProgress();
    const worker = await withWorker();
    const user = userEvent.setup();
    renderApp('#perfil');
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    expect(screen.getByText('(ocupa 13,5 MB)')).toBeInTheDocument();
    // Lo que no depende de la app: que el navegador lo conserve, y que en iPhone Safari y la app instalada no lo compartan.
    expect(screen.getByText(PYTHON_STORAGE_NOTE)).toBeInTheDocument();
    // Antes de «Tus datos»: la nota de lo que no se cobra sigue pegada a sus botones.
    const exportar = screen.getByRole('button', { name: 'Exportar' });
    expect(saveButton().compareDocumentPosition(exportar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Nada se baja solo: hasta que se toca, el worker solo contestó si estaba guardado.
    expect(worker.asked).toEqual(['status']);

    const button = saveButton();
    await user.click(button);
    expect(worker.asked).toEqual(['status', 'save']);
    await worker.reply({ type: 'progress', done: 0, total: TOTAL }, { type: 'progress', done: 9_597_892, total: TOTAL });
    expect(screen.getByRole('progressbar', { name: 'Avance al guardar Python' })).toHaveAttribute('value', '9597892');
    expect(screen.getByText('Guardando Python: 9,6 de 13,5 MB.')).toHaveAttribute('role', 'status');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    // Otro toque mientras guarda no pide nada más.
    await user.click(button);
    expect(worker.asked).toEqual(['status', 'save']);
    expect(await axeViolations()).toEqual([]);

    await worker.reply({ type: 'progress', done: TOTAL, total: TOTAL }, { type: 'state', state: 'saved', total: TOTAL });
    expect(screen.queryByRole('progressbar', { name: 'Avance al guardar Python' })).not.toBeInTheDocument();
    expect(screen.getByText(/^Python está guardado en este dispositivo/)).toHaveTextContent('funciona sin conexión en los puzzles y en los talleres');
    expect(button).toHaveAccessibleName('Quitar Python del dispositivo');
    expect(button).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.click(button);
    expect(worker.asked).toEqual(['status', 'save', 'remove']);
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    expect(screen.getByText('Python se quitó de este dispositivo.')).toHaveAttribute('role', 'status');
    expect(saveButton()).toBe(button);
  });

  it('si no se pudo (sin red, sin espacio), lo dice y se puede volver a intentar', async () => {
    seedProgress();
    const worker = await withWorker();
    const user = userEvent.setup();
    renderApp('#perfil');
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    await user.click(saveButton());
    await worker.reply({ type: 'progress', done: 0, total: TOTAL }, { type: 'failed', total: TOTAL });
    expect(screen.getByText(/^No se pudo guardar Python entero/)).toHaveTextContent('Lo que alcanzó a bajar queda guardado.');
    expect(saveButton()).not.toHaveAttribute('aria-disabled', 'true');
    expect(await axeViolations()).toEqual([]);
    await user.click(saveButton());
    expect(worker.asked).toEqual(['status', 'save', 'save']);
    await worker.reply({ type: 'state', state: 'saved', total: TOTAL });
    expect(screen.getByText(/^Python está guardado/)).toBeInTheDocument();
  });

  it('un guardado que termina sin Python guardado (otra pestaña lo quitó a la vez) no queda mudo: dice que no se pudo', async () => {
    seedProgress();
    const worker = await withWorker();
    const user = userEvent.setup();
    renderApp('#perfil');
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    await user.click(saveButton());
    await worker.reply({ type: 'progress', done: TOTAL, total: TOTAL }, { type: 'state', state: 'missing', total: TOTAL });
    expect(screen.getByText(/^No se pudo guardar Python entero/)).toHaveAttribute('role', 'status');
    expect(saveButton()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('el plazo cuenta desde el último aviso: una descarga lenta que sigue avisando no se da por perdida', async () => {
    seedProgress();
    const worker = await withWorker();
    renderApp('#perfil');
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => saveButton().click());
    // Tres avisos, cada uno a 3/4 del plazo del anterior: en total pasa más que el plazo, y sigue guardando.
    for (const done of [1_000_000, 2_000_000, 3_000_000]) {
      act(() => void vi.advanceTimersByTime((PYTHON_STALL_MS * 3) / 4));
      await worker.reply({ type: 'progress', done, total: TOTAL });
    }
    expect(screen.getByText('Guardando Python: 3 de 13,5 MB.')).toBeInTheDocument();
    await worker.reply({ type: 'state', state: 'saved', total: TOTAL });
  });

  it(`si el worker deja de contestar a medio guardar, a los ${PYTHON_STALL_MS / 60_000} minutos dice que no se pudo`, async () => {
    seedProgress();
    const worker = await withWorker();
    renderApp('#perfil');
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => saveButton().click());
    expect(screen.getByText(/^Guardando Python/)).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(PYTHON_STALL_MS));
    expect(screen.getByText(/^No se pudo guardar Python entero/)).toBeInTheDocument();
  });
});

describe('el aviso sin conexión', () => {
  function Notice() {
    return <DeviceNotice device={{ ...useDevice(), offline: true }} />;
  }

  it('con Python guardado, lo pone entre lo que funciona; sin guardar, dice dónde se guarda', async () => {
    const worker = await withWorker();
    const user = userEvent.setup();
    renderWithGame(<Notice />);
    await worker.reply({ type: 'state', state: 'missing', total: TOTAL });
    await user.click(screen.getByText('Qué funciona y qué no'));
    expect(screen.getByText(/^Solo si ya lo usaste/).closest('li')).toHaveTextContent('Solo si ya lo usaste con conexión, o lo guardaste en Perfil › Ajustes: Python');
    expect(screen.getByText(/^Funciona:/).closest('li')).not.toHaveTextContent('Python');

    // Guardado después (desde el perfil, o de tanto usarlo): la próxima vez que la página pregunta, ya está.
    act(() => askPython('status'));
    await worker.reply({ type: 'state', state: 'saved', total: TOTAL });
    expect(screen.getByText(/^Funciona:/).closest('li')).toHaveTextContent('los talleres y los exámenes; también Python, en los puzzles y en los talleres.');
    expect(screen.queryByText(/^Solo si ya lo usaste/)).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

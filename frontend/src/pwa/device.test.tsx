// @vitest-environment jsdom
// Lo que la app le dice al jugador de su conexión y de su versión (issue #169): sin red, qué funciona y qué no; con una
// versión nueva publicada, un aviso que no interrumpe la partida. Y el registro del service worker.

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, network, renderApp, renderWithGame, seedProgress } from '../test/utils';
import { DeviceNotice } from '../ui/DeviceNotice';
import { LoadBoundary } from '../ui/LoadBoundary';
import { startOffline, UPDATE_CHECK_MS, useDevice } from './device';
import { LoadError } from './loading';

/** Corta o devuelve la red, como la ve la página: `navigator.onLine` y su evento. */
function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
}

afterEach(() => {
  setOnline(true);
  vi.restoreAllMocks();
});

const working = { offline: false, saved: true, outdated: false, python: { state: 'unknown', done: 0, total: 0 } } as const;
const notice = () => screen.queryByText(/^Estás sin conexión/);

describe('sin conexión', () => {
  it('dice que se puede seguir jugando, dónde queda el progreso y qué funciona y qué no', async () => {
    renderWithGame(<DeviceNotice device={{ ...working, offline: true }} />);
    expect(notice()).toHaveTextContent('Estás sin conexión, pero puedes seguir jugando.');
    expect(screen.getByText(/Tu progreso queda guardado en este dispositivo\.$/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByText('Qué funciona y qué no'));
    expect(screen.getByText(/^Funciona:/).closest('li')).toHaveTextContent(/lecciones.*práctica.*puzzles.*talleres.*exámenes/);
    expect(screen.getByText(/^Solo si ya lo usaste/).closest('li')).toHaveTextContent('Python');
    expect(screen.getByText(/^Espera a la conexión:/).closest('li')).toHaveTextContent(/ranking.*cuenta.*certificado/);
    expect(await axeViolations()).toEqual([]);
  });

  it('a quien tiene cuenta le dice que lo jugado se le suma al volver la conexión', () => {
    localStorage.setItem('poliglota:cuenta:v1', 'ana');
    renderWithGame(<DeviceNotice device={{ ...working, offline: true }} />);
    expect(screen.getByText(/se suma a la cuenta de ana cuando vuelva la conexión/)).toBeInTheDocument();
  });

  it('si la app no alcanzó a guardarse, no promete que todo funciona', () => {
    renderWithGame(<DeviceNotice device={{ ...working, offline: true, saved: false }} />);
    expect(notice()).toHaveTextContent('Estás sin conexión y la app no alcanzó a guardarse entera en este dispositivo.');
    expect(screen.getByText(/Lo que ya abriste funciona; lo demás puede no cargar/)).toBeInTheDocument();
    expect(screen.queryByText('Qué funciona y qué no')).not.toBeInTheDocument();
  });

  it('en la app aparece al cortarse la red y se va al volver; en plena partida no se mete', async () => {
    seedProgress();
    renderApp();
    await screen.findByRole('heading', { level: 1 });
    expect(notice()).toBeNull();
    setOnline(false);
    expect(notice()).toBeInTheDocument();
    act(() => void (window.location.hash = '#nivel-vim--sobrevivir'));
    await waitFor(() => expect(notice()).toBeNull());
    act(() => void (window.location.hash = '#ranking'));
    await waitFor(() => expect(notice()).toBeInTheDocument());
    setOnline(true);
    expect(notice()).toBeNull();
  });

  it('en el inicio no repite el aviso de la cuenta: lo dice uno solo', async () => {
    seedProgress();
    localStorage.setItem('poliglota:cuenta:v1', 'ana');
    setOnline(false);
    renderApp();
    await waitFor(() => expect(network.calls.some((c) => c.path === 'auth/me/')).toBe(true));
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(screen.getAllByText(/se suma a la cuenta de ana/)).toHaveLength(1);
  });
});

describe('una versión nueva', () => {
  it('se avisa con un botón para actualizar; nada se recarga solo', async () => {
    renderWithGame(<DeviceNotice device={{ ...working, outdated: true }} />);
    expect(screen.getByText(/^Hay una versión nueva de Políglota\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con todo al día no dice nada', () => {
    const { container } = renderWithGame(<DeviceNotice device={working} />);
    expect(container).toHaveTextContent('');
  });
});

/** `navigator.serviceWorker`, lo que usa la app: registrar, saber cuándo está listo y recibir mensajes. */
class FakeContainer extends EventTarget {
  update = vi.fn(async () => {});
  register = vi.fn(async (_url: string | URL) => ({ update: this.update }));
  becomeReady: () => void = () => {};
  ready = new Promise<void>((r) => (this.becomeReady = r));
  announce(files: string[]) {
    act(() => void this.dispatchEvent(new MessageEvent('message', { data: { type: 'poliglota:version', files } })));
  }
}

function Status() {
  const { saved, outdated } = useDevice();
  return <p data-testid="estado">{`${saved ? 'guardada' : 'sin guardar'}, ${outdated ? 'vieja' : 'al día'}`}</p>;
}

describe('el service worker en la página', () => {
  const script = (src: string) => {
    document.head.innerHTML = `<script type="module" src="${src}"></script>`;
  };
  afterEach(() => {
    document.head.innerHTML = '';
  });

  it('se registra junto a la app, y al quedar listo se sabe que está guardada', async () => {
    script('./assets/index-1.js');
    const container = new FakeContainer();
    render(<Status />);
    startOffline(container as unknown as ServiceWorkerContainer);
    await waitFor(() => expect(container.register).toHaveBeenCalledTimes(1));
    expect(String(container.register.mock.calls[0][0])).toBe(new URL('sw.js', document.baseURI).href);
    expect(screen.getByTestId('estado')).toHaveTextContent('sin guardar, al día');
    container.becomeReady();
    await waitFor(() => expect(screen.getByTestId('estado')).toHaveTextContent('guardada, al día'));
    // La versión que toma el control es la de esta misma página: no hay nada que actualizar.
    container.announce(['./', 'assets/index-1.js', 'assets/rust-1.js']);
    expect(screen.getByTestId('estado')).toHaveTextContent('al día');
    // Otra versión, sin el programa de esta página: quedó vieja.
    container.announce(['./', 'assets/index-2.js', 'assets/rust-1.js']);
    expect(screen.getByTestId('estado')).toHaveTextContent('vieja');
  });

  it('una app que queda abierta por días pregunta si hay una versión nueva al volver a ella, a lo más una vez por hora', async () => {
    script('./assets/index-1.js');
    const container = new FakeContainer();
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    startOffline(container as unknown as ServiceWorkerContainer);
    await waitFor(() => expect(container.register).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 0)));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(container.update).not.toHaveBeenCalled();
    now.mockReturnValue(1_000_000 + UPDATE_CHECK_MS);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('hashchange'));
    expect(container.update).toHaveBeenCalledTimes(1);
  });

  it('donde no hay service workers (http, un marco aislado, un navegador viejo) la app sigue igual', async () => {
    expect(() => startOffline(undefined)).not.toThrow();
    // En un iframe aislado, leer `navigator.serviceWorker` lanza SecurityError.
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, get: () => { throw new DOMException('aislado', 'SecurityError'); } });
    expect(() => startOffline()).not.toThrow();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    const refused = new FakeContainer();
    refused.register.mockRejectedValue(new TypeError('sin permiso'));
    startOffline(refused as unknown as ServiceWorkerContainer);
    await waitFor(() => expect(refused.register).toHaveBeenCalled());
  });
});

describe('una parte de la app que no se pudo cargar', () => {
  const Broken = ({ error }: { error: Error }): never => {
    throw error;
  };

  it('sin conexión, dice por qué y no ofrece recargar (se quedaría sin nada)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setOnline(false);
    renderWithGame(<LoadBoundary route="#puzzles"><Broken error={new LoadError('x')} /></LoadBoundary>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Estás sin conexión y esta parte no está guardada en este dispositivo/);
    expect(within(alert).queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    setOnline(true);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('al ir a otra pantalla se quita', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<LoadBoundary route="#puzzles"><Broken error={new LoadError('x')} /></LoadBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    rerender(<LoadBoundary route="#ranking"><p>otra</p></LoadBoundary>);
    expect(screen.getByText('otra')).toBeInTheDocument();
  });

  it('un error del programa no se disfraza de problema de red', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<LoadBoundary route="#"><Broken error={new Error('bug')} /></LoadBoundary>)).toThrow('bug');
  });
});

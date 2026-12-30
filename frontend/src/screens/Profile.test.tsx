// @vitest-environment jsdom
// Los datos del perfil: importar y borrar piden confirmación en la página, y nada cambia hasta confirmar.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { emptyProgress } from '../core/game';
import { fullProgress } from '../test/fullProgress';
import { axeViolations, FRIENDS_ROUTE, network, renderApp, savedProgress, seedProgress } from '../test/utils';
import { FREE_NOTE } from '../ui/common';

describe('los datos del perfil', () => {
  it('bajo «Tus datos» dice que es gratis, sin anuncios, sin esperar y que el progreso se exporta (issue #164)', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(FREE_NOTE);
    const exportar = screen.getByRole('button', { name: 'Exportar' });
    expect(exportar.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // La confirmación de borrar queda pegada a su botón: la nota va después, no entre los dos.
    await user.click(screen.getByRole('button', { name: 'Borrar progreso' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Borrar progreso' });
    expect(confirm.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });

  it('borrar pregunta antes; «No, conservarlo» no borra y devuelve el foco al botón', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const borrar = screen.getByRole('button', { name: 'Borrar progreso' });
    await user.click(borrar);

    const confirm = screen.getByRole('alertdialog', { name: 'Borrar progreso' });
    expect(confirm).toHaveAccessibleDescription('¿Borrar todo tu progreso? No se puede deshacer.');
    expect(screen.getByRole('button', { name: 'No, conservarlo' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'No, conservarlo' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(borrar).toHaveFocus();
    expect(savedProgress().xp).toBe(300);
  });

  it('Esc también cancela', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.click(screen.getByRole('button', { name: 'Borrar progreso' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(savedProgress().xp).toBe(300);
  });

  it('importar muestra lo que trae el archivo y lo aplica al confirmar', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const file = new File([JSON.stringify({ ...emptyProgress(), xp: 900, onboarded: true })], 'progreso.json', { type: 'application/json' });
    // El selector de archivos está oculto detrás del botón «Importar».
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file);

    const confirm = await screen.findByRole('alertdialog', { name: 'Importar progreso' });
    expect(confirm).toHaveAccessibleDescription(/900 XP, 0 niveles/);
    await user.click(screen.getByRole('button', { name: 'Sí, reemplazar' }));
    expect(screen.getByText('Progreso importado.')).toHaveAttribute('role', 'status');
    expect(savedProgress().xp).toBe(900);
  });

  it('lo que trae el archivo y ya cumple un logro se anota solo', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    // Un progreso exportado antes de que existiera «Mil XP»: tiene la XP, no el logro.
    const file = new File([JSON.stringify({ ...emptyProgress(), xp: 1500, onboarded: true })], 'progreso.json', { type: 'application/json' });
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file);
    await user.click(await screen.findByRole('button', { name: 'Sí, reemplazar' }));
    expect(savedProgress().xp).toBe(1500);
    expect(savedProgress().achievements).toHaveProperty('xp-1000');
  });

  it('lo exportado, borrado e importado de nuevo vuelve igual, campo por campo (issue #166)', async () => {
    const full = fullProgress();
    seedProgress(full);
    // El archivo que baja «Exportar»: el Blob que el enlace de descarga apunta.
    let exported: Blob | null = null;
    vi.stubGlobal('URL', Object.assign(Object.create(URL), {
      createObjectURL: (blob: Blob) => {
        exported = blob;
        return 'blob:progreso';
      },
      revokeObjectURL: () => {},
    }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.click(screen.getByRole('button', { name: 'Exportar' }));
    expect(exported).not.toBeNull();
    const text = await exported!.text();
    click.mockRestore();

    await user.click(screen.getByRole('button', { name: 'Borrar progreso' }));
    await user.click(screen.getByRole('button', { name: 'Sí, borrar todo' }));
    expect(savedProgress().xp).toBe(0);

    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File([text], 'progreso.json', { type: 'application/json' }));
    await user.click(await screen.findByRole('button', { name: 'Sí, reemplazar' }));
    expect(savedProgress()).toEqual(full);
  });

  it('un archivo que no es un progreso se rechaza sin preguntar', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File(['hola'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByText('Ese archivo no es un progreso de Políglota. Elige el .json que descargaste con «Exportar».')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(savedProgress().xp).toBe(10);
  });
});

describe('el diseño', () => {
  it('se elige en Ajustes, se guarda en este navegador sin tocar el progreso y cambia la pestaña', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const design = screen.getByRole('combobox', { name: 'Diseño' });
    const mode = screen.getByRole('combobox', { name: 'Modo' });
    expect(design).toHaveValue('classic');

    await user.selectOptions(design, 'Terminal');
    expect(document.documentElement.dataset.design).toBe('terminal');
    expect(localStorage.getItem('poliglota:diseno:v1')).toBe('terminal');
    expect(document.title).toBe('bash: ~/perfil');
    expect(mode).toBeDisabled();
    expect(mode).toHaveValue('dark');
    expect(savedProgress().xp).toBe(300);
    expect(await axeViolations()).toEqual([]);

    await user.selectOptions(design, 'Clásico');
    expect(document.documentElement.dataset.design).toBeUndefined();
    expect(document.title).toBe('Perfil · Políglota');
    expect(mode).toBeEnabled();
    expect(mode).toHaveValue('auto');
  });
});

describe('los ajustes de lectura (#237)', () => {
  it('el tamaño del texto y reducir movimiento se eligen en Ajustes, se guardan y se ponen en la página', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const size = screen.getByRole('combobox', { name: 'Tamaño del texto' });
    const motion = screen.getByRole('combobox', { name: 'Reducir movimiento' });
    expect(size).toHaveValue('normal');
    expect(motion).toHaveValue('auto');
    expect(within(motion).getByRole('option', { name: 'Según el sistema' })).toBeInTheDocument();

    await user.selectOptions(size, 'Muy grande');
    expect(document.documentElement.dataset.textSize).toBe('xlarge');
    await user.selectOptions(motion, 'Sí');
    expect(document.documentElement.dataset.motion).toBe('reduce');
    expect(savedProgress().reading).toMatchObject({ size: 'xlarge', motion: 'reduce' });
    expect(await axeViolations()).toEqual([]);

    await user.selectOptions(motion, 'No');
    expect(document.documentElement.dataset.motion).toBe('full');
    await user.selectOptions(size, 'Normal');
    expect(document.documentElement.dataset.textSize).toBeUndefined();
    expect(savedProgress().reading).toMatchObject({ size: 'normal', motion: 'full' });
  });

  it('el alto contraste se elige en Ajustes, se guarda y se pone en la página', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const contrast = screen.getByRole('combobox', { name: 'Alto contraste' });
    expect(contrast).toHaveValue('auto');
    expect(document.documentElement.dataset.contrast).toBe('normal');
    await user.selectOptions(contrast, 'Sí');
    expect(document.documentElement.dataset.contrast).toBe('more');
    expect(savedProgress().reading).toMatchObject({ size: 'normal', contrast: 'more' });
    expect(await axeViolations()).toEqual([]);
  });

  it('lo guardado se pone en la página al abrir la app, antes de entrar a Ajustes', () => {
    seedProgress({ reading: { size: 'large', motion: 'reduce', at: '2026-12-23T12:00:00.000Z' } });
    renderApp('');
    expect(document.documentElement.dataset.textSize).toBe('large');
    expect(document.documentElement.dataset.motion).toBe('reduce');
  });
});

describe('la tarjeta de la cuenta', () => {
  const routes = (status: number, json: unknown) => ({
    'GET auth/me/': () => ({ status: 200, json: { user: null } }),
    'GET csrf/': () => ({ status: 204 }),
    ...FRIENDS_ROUTE,
    'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
    'POST auth/register/': () => ({ status, json }),
    'POST auth/login/': () => ({ status, json }),
  });

  // Que el botón no suelte el foco mientras espera lo prueba la e2e (e2e/django/cuenta.e2e.ts): jsdom no lo suelta.
  it.each(['Crear cuenta', 'Entrar'])('«%s» rechazado: el aviso lee los errores como una lista', async (name) => {
    seedProgress();
    network.routes = routes(400, { errors: { username: ['Ya existe un usuario con ese nombre.'], password: ['Esta contraseña es demasiado común.'] } });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    const button = screen.getByRole('button', { name });
    button.focus();
    await user.keyboard('{Enter}');

    const alert = await screen.findByRole('alert');
    const items = within(within(alert).getByRole('list')).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['Ya existe un usuario con ese nombre.', 'Esta contraseña es demasiado común.']);
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['Entrar', 'auth/login/'],
    ['Crear cuenta', 'auth/register/'],
  ])('mientras espera al servidor, «%s» no manda otra vez lo mismo', async (name, path) => {
    seedProgress();
    network.routes = routes(400, { errors: { __all__: ['Usuario o contraseña incorrectos.'] } });
    // La respuesta no llega hasta soltarla: así se puede apretar el botón otra vez mientras espera.
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).endsWith(path)) await gate;
      return fetchStub(input, init);
    });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    const button = screen.getByRole('button', { name });
    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    await user.click(button);
    release();

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.');
    expect(network.calls.filter((c) => c.path === path)).toHaveLength(1);
    expect(button).toHaveAttribute('aria-disabled', 'false');
  });

  it.each([
    ['Entrar', 'auth/login/', 'Entrando…'],
    ['Crear cuenta', 'auth/register/', 'Creando la cuenta…'],
  ])('mientras espera al servidor, «%s» lo dice en un aviso de estado', async (name, path, waiting) => {
    seedProgress();
    network.routes = routes(400, { errors: { __all__: ['Usuario o contraseña incorrectos.'] } });
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).endsWith(path)) await gate;
      return fetchStub(input, init);
    });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    const card = screen.getByRole('heading', { level: 2, name: 'Cuenta' }).closest('section')!;
    // El aviso ya está en la página antes de esperar: un lector anuncia lo que cambia en una región que ya existía.
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent('');
    await user.click(screen.getByRole('button', { name }));
    expect(status).toHaveTextContent(waiting);
    expect(await axeViolations()).toEqual([]);
    release();

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.');
    expect(status).toHaveTextContent('');
  });

  it.each([
    ['Entrar', 'POST auth/login/'],
    ['Crear cuenta', 'POST auth/register/'],
  ])('«%s» con éxito deja el foco en la sesión iniciada, que el lector lee', async (name, route) => {
    seedProgress();
    network.routes = { ...routes(400, {}), [route]: () => ({ status: 200, json: { user: { username: 'ana' } } }) };
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    const button = screen.getByRole('button', { name });
    button.focus();
    await user.keyboard('{Enter}');

    // El formulario se desmonta: sin esto, el foco caería al <body> y nada diría que la sesión empezó.
    const session = await screen.findByText(/Sesión iniciada como/);
    expect(session).toHaveTextContent('Sesión iniciada como ana');
    expect(session).toHaveFocus();
    // El Tab siguiente sigue desde la tarjeta: llega a «Cerrar sesión».
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('una sesión que ya estaba al abrir el perfil no se lleva el foco del título', async () => {
    seedProgress();
    network.routes = { ...routes(400, {}), 'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }), 'GET progress/': () => ({ status: 200, json: { progress: null } }) };
    // La sesión llega después de que el título de la pantalla tomó el foco, como en un navegador con red lenta.
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).endsWith('auth/me/')) await gate;
      return fetchStub(input, init);
    });
    renderApp('#perfil');
    const title = screen.getByRole('heading', { level: 1 });
    await waitFor(() => expect(title).toHaveFocus());
    release();
    const session = await screen.findByText(/Sesión iniciada como/);
    expect(session).not.toHaveFocus();
    expect(title).toHaveFocus();
  });

  it('«Cerrar sesión» deja el foco en el título de la tarjeta, y el Tab siguiente llega a «Usuario»', async () => {
    seedProgress();
    network.routes = {
      ...routes(400, {}),
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET progress/': () => ({ status: 200, json: { progress: null } }),
      'POST auth/logout/': () => ({ status: 200, json: { user: null } }),
    };
    const user = userEvent.setup();
    renderApp('#perfil');
    const button = await screen.findByRole('button', { name: 'Cerrar sesión' });
    // Al cargar, la app ya pidió el token: cuenta lo que pide desde aquí.
    await waitFor(() => expect(network.calls.some((c) => c.path === 'csrf/')).toBe(true));
    const before = network.calls.length;
    // Qué texto trae la región de estado al aparecer: si nace con «Sesión cerrada.», el lector no lo anuncia.
    const born: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLElement) n.querySelectorAll('[role=status]').forEach((el) => born.push(el.textContent ?? ''));
        });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    button.focus();
    await user.keyboard('{Enter}');

    // El token CSRF fresco antes del POST, como al entrar: con uno vencido, el servidor no cerraría la sesión.
    await waitFor(() => expect(network.calls.some((c) => c.path === 'auth/logout/')).toBe(true));
    expect(network.calls.slice(before).map((c) => `${c.method} ${c.path}`).slice(0, 2)).toEqual(['GET csrf/', 'POST auth/logout/']);
    // El botón se desmonta con la sesión: sin esto, el foco caería al <body> y el Tab siguiente empezaría desde arriba.
    const heading = screen.getByRole('heading', { level: 2, name: 'Cuenta' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(within(heading.closest('section')!).getByRole('status')).toHaveTextContent('Sesión cerrada.');
    observer.disconnect();
    expect(born).toEqual(['']);
    await user.tab();
    expect(screen.getByLabelText('Usuario')).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['el servidor lo rechaza', 403, 'Falta el token de seguridad (CSRF) o venció. Recarga la página e inténtalo de nuevo.'],
    ['no hay conexión', 0, 'No se pudo hablar con el servidor: la sesión sigue abierta. Prueba de nuevo en un rato.'],
  ])('si %s, «Cerrar sesión» no la da por cerrada y lo dice', async (_caso, status, message) => {
    seedProgress();
    network.routes = {
      ...routes(400, {}),
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET progress/': () => ({ status: 200, json: { progress: null } }),
      'POST auth/logout/': () => ({ status: 403, json: { error: message } }),
    };
    if (status === 0) {
      // Sin red solo para cerrar sesión: el resto de la página ya cargó.
      const fetchStub = globalThis.fetch;
      vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
        if (String(input).endsWith('auth/logout/')) throw new TypeError('Failed to fetch');
        return fetchStub(input, init);
      });
    }
    const user = userEvent.setup();
    renderApp('#perfil');
    const button = await screen.findByRole('button', { name: 'Cerrar sesión' });
    button.focus();
    await user.keyboard('{Enter}');

    // La cookie sigue en el servidor: si la app la diera por cerrada, al recargar volvería a entrar sola.
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByText(/Sesión iniciada como/)).toHaveTextContent('Sesión iniciada como ana');
    expect(button).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('mientras cierra la sesión, la tarjeta dice «Cerrando sesión…» y un segundo Enter no envía otra vez', async () => {
    seedProgress();
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    network.routes = {
      ...routes(400, {}),
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET progress/': () => ({ status: 200, json: { progress: null } }),
      'POST auth/logout/': () => ({ status: 200, json: { user: null } }),
    };
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const response = fetchStub(input, init);
      if (String(input).endsWith('auth/logout/')) await gate;
      return response;
    });
    const user = userEvent.setup();
    renderApp('#perfil');
    const button = await screen.findByRole('button', { name: 'Cerrar sesión' });
    const status = within(button.closest('section')!).getByRole('status');
    expect(status).toHaveTextContent('');
    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Cerrando sesión…'));
    await user.keyboard('{Enter}');
    expect(await axeViolations()).toEqual([]);
    release();

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Cuenta' })).toHaveFocus());
    expect(network.calls.filter((c) => c.path === 'auth/logout/')).toHaveLength(1);
  });

  it('si el jugador ya movió el foco mientras se fusionaba el progreso, entrar no se lo quita', async () => {
    seedProgress();
    network.routes = { ...routes(400, {}), 'POST auth/login/': () => ({ status: 200, json: { user: { username: 'ana' } } }) };
    // El progreso del servidor no llega hasta soltarlo: mientras, el formulario ya se desmontó.
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).endsWith('progress/')) await gate;
      return fetchStub(input, init);
    });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.keyboard('{Enter}');
    await screen.findByText(/Sesión iniciada como/);
    await user.tab();
    const moved = document.activeElement;
    expect(moved).not.toBe(document.body);
    release();
    await waitFor(() => expect(network.calls.some((c) => c.path === 'progress/')).toBe(true));
    await new Promise((r) => setTimeout(r, 50));
    expect(document.activeElement).toBe(moved);
  });
});

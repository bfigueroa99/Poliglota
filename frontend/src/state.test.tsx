// @vitest-environment jsdom
// Auditoría de flujos del estado: la cuenta y la sincronización del progreso con el servidor.

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { loadBundledTrack } from './content';
import { dayOf, emptyProgress, type Progress } from './core/game';
import { exerciseKey } from './core/review';
import { fullProgress } from './test/fullProgress';
import { network, renderApp, savedProgress, seedProgress } from './test/utils';

/**
 * Como en una red de verdad, el progreso del servidor tarda en llegar: React alcanza a dibujar la sesión antes.
 * (El servidor falso de las pruebas responde en el mismo turno, y eso esconde las carreras con el render.)
 */
function slowProgressGet() {
  const fetchStub = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    if (String(input).endsWith('progress/') && (init?.method ?? 'GET') === 'GET') await new Promise((r) => setTimeout(r, 50));
    return fetchStub(input, init);
  });
}

describe('sincronizar con el servidor', () => {
  it('crear una cuenta sube el progreso que ya había en el navegador, aunque no se juegue nada después', async () => {
    seedProgress({ xp: 40 });
    let uploaded: { xp: number } | null = null;
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'POST auth/register/': () => ({ status: 201, json: { user: { username: 'ana' } } }),
      // Una cuenta nueva no tiene progreso guardado.
      'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
      'PUT progress/': (body) => {
        uploaded = (body as { progress: { xp: number } }).progress;
        return { status: 200, json: { progress: uploaded, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    slowProgressGet();
    const user = userEvent.setup();
    renderApp('#perfil');

    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByText(/Sesión iniciada como/)).toHaveTextContent('Sesión iniciada como ana');
    await waitFor(() => expect(uploaded?.xp).toBe(40), { timeout: 3000 });
    expect(screen.getByText('guardado en el servidor')).toBeInTheDocument();
    expect(network.unhandled).toEqual([]);
  });

  it('el repaso abierto antes de que llegue el progreso del servidor muestra lo que trae la fusión', async () => {
    const vim = (await loadBundledTrack('vim'))!;
    const level = vim.worlds[0].levels[0];
    const key = exerciseKey('vim', level.id, level.exercises[0]);
    // En este navegador no hay nada para repasar; en la cuenta, un ejercicio para hoy (de otro dispositivo).
    seedProgress();
    const stored = { ...emptyProgress(), onboarded: true, review: { [key]: { box: 1, due: dayOf(new Date()), misses: 1 } } };
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET tracks/vim/': () => ({ status: 404, json: { error: 'No existe.' } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: '2026-11-29T12:00:00Z' } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: '2026-11-30T12:00:00Z' } }),
    };
    slowProgressGet();
    renderApp('#repaso');
    expect(await screen.findByText('Nada que repasar hoy')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: 'Repaso del día' }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('Nada que repasar hoy')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 1 ejercicios');
  });

  it('si traer el progreso al entrar falla, se reintenta con el próximo cambio, como dice el perfil', async () => {
    seedProgress({ xp: 40 });
    const stored = { ...emptyProgress(), onboarded: true, xp: 500 };
    let gets = 0;
    let uploaded: { xp: number } | null = null;
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'POST auth/login/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      // La primera vez el servidor falla; después responde.
      'GET progress/': () => (++gets === 1 ? { status: 500, json: { error: 'Algo falló.' } } : { status: 200, json: { progress: stored, updated_at: '2026-11-29T12:00:00Z' } }),
      'PUT progress/': (body) => {
        uploaded = (body as { progress: { xp: number } }).progress;
        return { status: 200, json: { progress: uploaded, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    slowProgressGet();
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('no se pudo guardar; se reintenta con el próximo cambio')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Meta diaria'), '100');
    await waitFor(() => expect(uploaded?.xp).toBe(500), { timeout: 3000 });
    expect(savedProgress()).toMatchObject({ xp: 500, dailyGoal: 100 });
    expect(screen.getByText('guardado en el servidor')).toBeInTheDocument();
  });
});

describe('lo jugado sin cuenta, al entrar a una (issue #166)', () => {
  // Una cuenta nueva (sin progreso) o una que ya tenía algo menor: lo del navegador se conserva entero, campo por campo,
  // en el navegador y en lo que se sube.
  it.each([
    { kind: 'register', button: 'Crear cuenta', stored: null },
    { kind: 'login', button: 'Entrar', stored: { ...emptyProgress(), onboarded: true, xp: 100 } },
  ])('con «$button», nada de lo jugado antes se pierde', async ({ kind, button, stored }) => {
    const full = fullProgress();
    seedProgress(full);
    let uploaded: Progress | null = null;
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      [`POST auth/${kind}/`]: () => ({ status: kind === 'register' ? 201 : 200, json: { user: { username: 'ana' } } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: stored ? '2026-11-29T12:00:00Z' : null } }),
      'PUT progress/': (body) => {
        uploaded = (body as { progress: Progress }).progress;
        return { status: 200, json: { progress: uploaded, updated_at: '2026-12-22T12:00:00Z' } };
      },
    };
    slowProgressGet();
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.click(screen.getByRole('button', { name: button }));

    await waitFor(() => expect(uploaded).not.toBeNull(), { timeout: 3000 });
    expect(uploaded).toEqual(full);
    expect(savedProgress()).toEqual(full);
    expect(network.unhandled).toEqual([]);
  });
});

describe('lo guardado antes de que el servidor revisara las fechas', () => {
  it('una fecha que hoy rechazaría se olvida al fusionar, y lo que sube vuelve a guardarse', async () => {
    seedProgress({ xp: 40 });
    // Una fila guardada cuando el servidor aceptaba cualquier texto en estas fechas.
    const stored = { ...emptyProgress(), onboarded: true, xp: 500, streak: { count: 3, best: 3, lastDay: 'zzzz' }, daily: { day: 'mañana', xp: 9 }, achievements: { jefe: 'pronto' } };
    let uploaded: Progress | null = null;
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'POST auth/login/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: '2026-11-29T12:00:00Z' } }),
      'PUT progress/': (body) => {
        uploaded = (body as { progress: Progress }).progress;
        return { status: 200, json: { progress: uploaded, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    slowProgressGet();
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await user.selectOptions(await screen.findByLabelText('Meta diaria'), '100');

    await waitFor(() => expect(uploaded?.xp).toBe(500), { timeout: 3000 });
    expect(uploaded!.streak.lastDay).toBeNull();
    expect(uploaded!.daily).toEqual({ day: '', xp: 0 });
    expect(uploaded!.achievements).not.toHaveProperty('jefe');
  });
});

describe('lo que el progreso ya ganó', () => {
  it('lo que trae la fusión con el servidor y ya cumple un logro se anota solo, y se sube', async () => {
    // En este navegador, nada; en la cuenta, 1500 XP de un dispositivo con una versión de antes del logro «Mil XP».
    seedProgress();
    const stored = { ...emptyProgress(), onboarded: true, xp: 1500 };
    const uploads: Progress[] = [];
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: '2026-11-29T12:00:00Z' } }),
      'PUT progress/': (body) => {
        uploads.push((body as { progress: Progress }).progress);
        return { status: 200, json: { progress: (body as { progress: Progress }).progress, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    renderApp('#perfil');
    await waitFor(() => expect(uploads.at(-1)?.achievements).toHaveProperty('xp-1000'), { timeout: 3000 });
    expect(savedProgress().achievements).toHaveProperty('xp-1000');
  });
});

describe('lo que el servidor no guardó', () => {
  it('una compra que no alcanzó se adopta tal como quedó, y el progreso se sigue guardando', async () => {
    // La corona comprada en este navegador, pero el servidor calcula menos monedas (otro contenido, otro precio): lo
    // guarda sin la compra y sin el accesorio. Antes respondía 400, y cada guardado siguiente también.
    seedProgress({
      xp: 40,
      monthly: { '2026-11': { quests: 30 } },
      purchases: { corona: { at: '2026-11-30T12:00:00.000Z', price: 120 } },
      look: { theme: 'atlas', mascot: 'peuco', medal: null, accessory: 'corona' },
    });
    const uploads: Progress[] = [];
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
      'PUT progress/': (body) => {
        const sent = (body as { progress: Progress }).progress;
        uploads.push(sent);
        const { purchases: _dropped, ...saved } = sent;
        return { status: 200, json: { progress: { ...saved, look: saved.look && { ...saved.look, accessory: null } }, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    const user = userEvent.setup();
    renderApp('#perfil');
    await waitFor(() => expect(savedProgress().purchases).toBeUndefined(), { timeout: 3000 });
    expect(savedProgress().look?.accessory).toBeNull();

    // El guardado siguiente ya no la trae: el navegador y el servidor quedaron de acuerdo.
    await user.selectOptions(screen.getByLabelText('Meta diaria'), '100');
    await waitFor(() => expect(uploads.at(-1)?.dailyGoal).toBe(100), { timeout: 3000 });
    expect(uploads.at(-1)).not.toHaveProperty('purchases');
    expect(uploads.at(-1)?.look?.accessory).toBeNull();
    expect(screen.getByText('guardado en el servidor')).toBeInTheDocument();
    expect(network.unhandled).toEqual([]);
  });
});

describe('la app abierta en dos pestañas', () => {
  it('lo que otra pestaña importa no se pisa con el próximo cambio de esta', async () => {
    seedProgress({ xp: 40 });
    const user = userEvent.setup();
    renderApp('#perfil');
    expect(await screen.findByLabelText('Meta diaria')).toHaveValue('50');

    // En otra pestaña se importa un progreso: el navegador lo guarda y avisa a esta con un evento `storage`.
    const imported = JSON.stringify({ ...emptyProgress(), onboarded: true, xp: 900 });
    const before = localStorage.getItem('poliglota:progreso:v1');
    localStorage.setItem('poliglota:progreso:v1', imported);
    window.dispatchEvent(new StorageEvent('storage', { key: 'poliglota:progreso:v1', oldValue: before, newValue: imported, storageArea: localStorage }));

    // Aquí se cambia la meta: lo importado sigue.
    await user.selectOptions(screen.getByLabelText('Meta diaria'), '100');
    expect(savedProgress().dailyGoal).toBe(100);
    expect(savedProgress().xp).toBe(900);
  });
});

describe('al volver la conexión, sin cerrar la app (#169)', () => {
  const session = (server: { progress: Progress | null }, uploads: Progress[]) => ({
    'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
    'GET csrf/': () => ({ status: 204 }),
    'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
    'GET progress/': () => ({ status: 200, json: { progress: server.progress, updated_at: null } }),
    'PUT progress/': (body: unknown) => {
      server.progress = (body as { progress: Progress }).progress;
      uploads.push(server.progress);
      return { status: 200, json: { progress: server.progress, updated_at: '2026-12-22T12:00:00Z' } };
    },
  });

  it('abierta sin red, entra a la cuenta y sube lo que se jugó', async () => {
    seedProgress({ xp: 70 });
    localStorage.setItem('poliglota:cuenta:v1', 'ana');
    renderApp('#perfil');
    expect(await screen.findByText(/se suma a la cuenta de/)).toBeInTheDocument();
    const uploads: Progress[] = [];
    network.routes = session({ progress: null }, uploads);
    window.dispatchEvent(new Event('online'));
    expect(await screen.findByText(/Sesión iniciada como/)).toHaveTextContent('ana');
    await waitFor(() => expect(uploads.at(-1)?.xp).toBe(70), { timeout: 3000 });
    expect(network.unhandled).toEqual([]);
  });

  it('con la sesión abierta, trae lo que jugó otro dispositivo antes de subir lo suyo: nadie pierde nada', async () => {
    const played = (levelId: string) => ({ [`vim/${levelId}`]: { stars: 3, completions: 1, firstAt: '2026-12-20T12:00:00.000Z', lastAt: '2026-12-20T12:00:00.000Z' } });
    seedProgress({ xp: 40 });
    const uploads: Progress[] = [];
    const server = { progress: null as Progress | null };
    network.routes = session(server, uploads);
    renderApp('#perfil');
    await waitFor(() => expect(uploads.length).toBeGreaterThan(0), { timeout: 3000 });
    // Se corta la red. Mientras tanto, otro dispositivo sube un nivel.
    server.progress = { ...uploads.at(-1)!, xp: 90, levels: played('sobrevivir') as Progress['levels'] };
    uploads.length = 0;
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(savedProgress().xp).toBe(90), { timeout: 3000 });
    expect(Object.keys(savedProgress().levels)).toEqual(['vim/sobrevivir']);
    // Si algo se subió, ya traía lo del otro dispositivo.
    await act(() => new Promise((r) => setTimeout(r, 1000)));
    for (const p of uploads) expect(Object.keys(p.levels)).toEqual(['vim/sobrevivir']);
  });
});

// @vitest-environment jsdom
// El cliente de la API: qué cuenta como «no hay servidor» y qué como un problema que el servidor explicó.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';

const answer = (status: number, body: string, type: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': type } })));

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = 'csrftoken=; max-age=0';
});

describe('lo que contesta el servidor', () => {
  it('un 404 en JSON es del servidor, y su motivo llega a la pantalla', async () => {
    answer(404, '{"error":"El servidor no conoce esta dirección."}', 'application/json');
    expect(await api.friends()).toMatchObject({ ok: false, offline: false, status: 404, errors: ['El servidor no conoce esta dirección.'] });
  });

  it('un 404 en HTML es de un hosting sin API: como si no hubiera servidor', async () => {
    answer(404, '<h1>Not Found</h1>', 'text/html');
    expect(await api.friends()).toEqual({ ok: false, offline: true });
  });
});

describe('el token de seguridad', () => {
  const sent = () => (vi.mocked(fetch).mock.calls[0][1]!.headers as Record<string, string>)['X-CSRFToken'];

  it('va en la cabecera, decodificado', async () => {
    document.cookie = 'csrftoken=a%20b';
    answer(200, '{"user":null}', 'application/json');
    await api.logout();
    expect(sent()).toBe('a b');
  });

  it('una cookie con un `%` suelto no se lee como estar sin red: la petición sale igual', async () => {
    document.cookie = 'csrftoken=abc%';
    answer(200, '{"user":null}', 'application/json');
    expect(await api.logout()).toEqual({ ok: true, data: { user: null } });
    expect(sent()).toBe('abc%');
  });
});

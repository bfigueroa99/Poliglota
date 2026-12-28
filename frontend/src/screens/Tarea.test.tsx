// @vitest-environment jsdom
// La tarea por enlace (#414), desde los dos lados: quien la arma en la guía de un mundo y quien la abre y ve lo que le
// falta con su propio progreso. Lo que trae el enlace es texto de cualquiera: se muestra como texto, nunca como HTML.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { axeViolations, renderApp, seedProgress } from '../test/utils';

const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
const [modos, hjkl, insertar] = vim.worlds[0].levels;
const otherWorld = vim.worlds[1].levels[0];

const record = (stars: number, mastery = 2) => ({ stars, completions: 1, mastery, firstAt: '2026-12-01T10:00:00.000Z', lastAt: '2026-12-01T10:00:00.000Z' });

describe('armar una tarea en la guía de un mundo', () => {
  it('marca los niveles, le pone título y copia el enlace, que abre la tarea', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#guia-vim--0');
    await screen.findByRole('heading', { level: 1, name: vim.worlds[0].title });
    await user.click(screen.getByText('Armar una tarea con estos niveles'));
    // Por omisión van todos los niveles del mundo, con su título.
    const title = await screen.findByRole('textbox', { name: 'Título de la tarea' });
    expect(title).toHaveValue(vim.worlds[0].title);
    await user.clear(title);
    await user.type(title, 'Para el lunes');
    const levels = screen.getByRole('group', { name: 'Niveles' });
    for (const l of vim.worlds[0].levels.slice(2)) await user.click(within(levels).getByRole('checkbox', { name: l.title }));
    await user.click(screen.getByRole('button', { name: 'Copiar el enlace' }));
    const link = await navigator.clipboard.readText();
    expect(link.endsWith(`#tarea-vim/${modos.id},vim/${hjkl.id}--Para%20el%20lunes`)).toBe(true);
    expect(await screen.findByText('Enlace copiado al portapapeles.')).toBeInTheDocument();
    // Cambiar la tarea después de copiar: el botón vuelve a ofrecer copiar, porque lo copiado ya no es lo que se ve.
    await user.type(title, '!');
    expect(screen.getByRole('button', { name: 'Copiar el enlace' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('link', { name: 'Ver la tarea como la verá quien la reciba' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tarea compartida' })).toBeInTheDocument();
    expect(screen.getByText('Para el lunes!')).toBeInTheDocument();
  });

  it('sin niveles marcados no hay enlace que copiar', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#guia-vim--0');
    await screen.findByRole('heading', { level: 1, name: vim.worlds[0].title });
    await user.click(screen.getByText('Armar una tarea con estos niveles'));
    for (const l of vim.worlds[0].levels) await user.click(await screen.findByRole('checkbox', { name: l.title }));
    expect(screen.getByRole('status')).toHaveTextContent('Marca al menos un nivel para armar el enlace.');
    expect(screen.queryByRole('button', { name: 'Copiar el enlace' })).not.toBeInTheDocument();
  });
});

describe('abrir una tarea', () => {
  it('muestra cada nivel con su estado en el progreso de quien la abre, y el botón para jugar el que sigue', async () => {
    seedProgress({ levels: { [`vim/${modos.id}`]: record(3) } });
    renderApp(`#tarea-vim/${modos.id},vim/${hjkl.id},vim/${insertar.id},vim/ya-no-existe--Primeros%20pasos`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Tarea compartida' })).toBeInTheDocument();
    expect(screen.getByText('1 de 3 niveles jugados · 3 de 9 estrellas')).toBeInTheDocument();
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(within(items[0]).getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(items[0]).toHaveTextContent('Jugado');
    expect(items[1]).toHaveTextContent('Sin jugar');
    expect(items[2]).toHaveTextContent(`bloqueado: termina «${hjkl.title}» para abrirlo`);
    // Uno bloqueado no lleva enlace: el nivel diría que está bloqueado.
    expect(within(items[2]).queryByRole('link')).not.toBeInTheDocument();
    expect(items[3]).toHaveTextContent('Nivel que ya no está');
    expect(screen.getByRole('link', { name: `Jugar «${hjkl.title}»` })).toHaveAttribute('href', `#nivel-vim--${hjkl.id}`);
    expect(screen.queryByRole('button', { name: 'Copiar el resumen' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('terminada, ofrece un resumen para copiar, sin nombre', async () => {
    seedProgress({ levels: { [`vim/${modos.id}`]: record(3), [`vim/${hjkl.id}`]: record(2, 1) } });
    renderApp(`#tarea-vim/${modos.id},vim/${hjkl.id}--Bucles`);
    expect(await screen.findByText('¡Terminaste la tarea! Copia el resumen para mandárselo a quien te la dio.')).toBeInTheDocument();
    expect(screen.getByText('2 de 2 niveles jugados · 5 de 6 estrellas')).toBeInTheDocument();
    expect(screen.getByText('Tarea «Bucles»: 2 de 2, 5 estrellas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar el resumen' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('si lo que falta está bloqueado, lleva al mapa de la pista en vez de a un nivel cerrado', async () => {
    seedProgress();
    renderApp(`#tarea-vim/${otherWorld.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Tarea compartida' })).toBeInTheDocument();
    // Un solo nivel: en singular.
    expect(screen.getByText('0 de 1 nivel jugado · 0 de 3 estrellas')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Jugar/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir el mapa de Vim' })).toHaveAttribute('href', '#pista-vim');
  });

  it('un título con HTML se muestra como texto, y uno largo se corta', async () => {
    seedProgress();
    const evil = `<img src=x onerror="alert(1)">${'a'.repeat(100)}`;
    renderApp(`#tarea-vim/${modos.id}--${encodeURIComponent(evil)}`);
    await screen.findByRole('heading', { level: 1, name: 'Tarea compartida' });
    const quote = document.querySelector('main blockquote')!;
    expect(quote.textContent?.startsWith('<img src=x onerror="alert(1)">')).toBe(true);
    expect(quote.textContent?.endsWith('…')).toBe(true);
    expect([...(quote.textContent ?? '')]).toHaveLength(60);
    expect(document.querySelector('main img')).toBeNull();
  });

  it('el título es de quien mandó el enlace: va citado y con su autor, nunca como título de la app ni de la pestaña', async () => {
    seedProgress();
    const phishing = 'Tu cuenta fue suspendida: entra a evil.com/login';
    renderApp(`#tarea-vim/${modos.id}--${encodeURIComponent(phishing)}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Tarea compartida' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: phishing })).not.toBeInTheDocument();
    const quote = screen.getByText(phishing);
    expect(quote.closest('blockquote')).not.toBeNull();
    expect(quote.closest('figure')).toHaveTextContent('Título escrito por quien te mandó el enlace.');
    // No es un enlace: es texto.
    expect(screen.queryByRole('link', { name: /evil\.com/ })).not.toBeInTheDocument();
    expect(document.title).toBe('Tarea compartida · Políglota');
    expect(await axeViolations()).toEqual([]);
  });

  it('un enlace sin niveles que sirvan lo dice, sin romperse', async () => {
    seedProgress();
    renderApp('#tarea-%%,javascript:alert(1)');
    expect(await screen.findByText('Esta tarea no trae niveles: puede que el enlace llegara cortado. Pide que te lo manden otra vez.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

// @vitest-environment jsdom
// La hoja de referencia de un mundo (#443): se llega desde el mapa y desde la guía, muestra por nivel su título, su código
// y sus consejos (sin la prosa de la lección), y «Imprimir» abre la impresión del navegador.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import { parseBlocks } from '../ui/Markdown';
import { axeViolations, renderApp, seedProgress } from '../test/utils';
import { ReferenceLevel } from './Reference';

const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;

afterEach(() => vi.restoreAllMocks());

describe('la hoja de referencia de un mundo', () => {
  it('muestra los títulos de sus niveles con su código y sus consejos, sin la prosa, e imprime', async () => {
    seedProgress();
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    const world = (await loadBundledTrack('python')!).worlds[0];
    renderApp('#referencia-python--0');
    expect(await screen.findByRole('heading', { level: 1, name: world.title })).toBeInTheDocument();
    expect(document.title).toBe(`Hoja de referencia de ${world.title} · Python · Políglota`);
    const levels = screen.getAllByRole('region');
    expect(levels.map((s) => within(s).getByRole('heading', { level: 2 }).textContent)).toEqual(world.levels.map((l) => l.title));
    for (const [i, level] of world.levels.entries()) {
      const blocks = parseBlocks(level.lesson);
      const codes = blocks.filter((b) => b.kind === 'code');
      expect(levels[i].querySelectorAll('pre.code-block')).toHaveLength(codes.length);
      for (const code of codes) expect(levels[i]).toHaveTextContent(code.code.split('\n')[0].trim());
      expect(within(levels[i]).queryAllByText('Consejo')).toHaveLength(blocks.filter((b) => b.kind === 'tip').length);
      // La prosa de la lección queda en la guía.
      const prose = blocks.flatMap((b) => (b.kind === 'p' && /^[^`*[]{30}/.test(b.text) ? [b.text.slice(0, 30)] : []));
      expect(prose.length).toBeGreaterThan(0);
      for (const text of prose) expect(levels[i]).not.toHaveTextContent(text);
    }
    expect(screen.getByRole('link', { name: 'Leer la guía del mundo' })).toHaveAttribute('href', '#guia-python--0');
    await user.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('en Vim, los comandos de las listas y las teclas de un consejo se ven como teclas', async () => {
    seedProgress();
    renderApp('#referencia-vim--0');
    await screen.findByRole('heading', { level: 1, name: vim.worlds[0].title });
    const [first, hjkl] = screen.getAllByRole('region');
    expect(within(first).getByText('Esc').tagName).toBe('KBD');
    // «h j k l» no trae un bloque de código: sus comandos están en una lista de la lección.
    expect(hjkl.querySelectorAll('pre')).toHaveLength(0);
    for (const key of ['h', 'j', 'k', 'l']) expect(within(hjkl).getAllByText(key, { selector: 'kbd' }).length).toBeGreaterThan(0);
  });

  it('un nivel sin código, comandos ni consejos lo dice en vez de quedar vacío', () => {
    render(<ReferenceLevel entry={{ id: 'postura', title: 'Postura', items: [] }} syntax="plain" />);
    const level = screen.getByRole('region', { name: 'Postura' });
    expect(level).toHaveTextContent('Sin código ni consejos: este nivel se lee en la guía.');
  });

  it('se llega desde el mapa de la pista y desde la guía del mundo', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#pista-python');
    const world = python.worlds[1];
    await user.click(await screen.findByRole('link', { name: `Hoja de referencia de «${world.title}»` }));
    expect(window.location.hash).toBe('#referencia-python--1');
    expect(await screen.findByRole('heading', { level: 1, name: world.title })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Leer la guía del mundo' }));
    expect(await screen.findByRole('heading', { level: 1, name: world.title })).toBeInTheDocument();
    expect(window.location.hash).toBe('#guia-python--1');
    await user.click(screen.getByRole('link', { name: /^Hoja de referencia/ }));
    expect(window.location.hash).toBe('#referencia-python--1');
  });

  it('un enlace a un mundo que no existe lo dice y lleva al mapa', async () => {
    seedProgress();
    renderApp('#referencia-python--99');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré esa hoja de referencia' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al mapa' })).toHaveAttribute('href', '#pista-python');
  });
});

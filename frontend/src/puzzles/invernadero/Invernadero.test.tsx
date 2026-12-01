// @vitest-environment jsdom
// El Invernadero jugado como lo juega alguien: escribir el programa, correrlo, ver la reproducción paso a paso, leer
// los errores y los avisos en la consola, cambiar de lenguaje sin perder el borrador, y el camino de «Otro lenguaje»
// (el puente y el código de repetición). En jsdom no hay workers: JavaScript y TypeScript corren en el mismo hilo,
// con la misma función que usa el worker (run.ts). Con axe.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Invernadero } from './Invernadero';
import { INVERNADERO, type InvernaderoDef } from './puzzles';
import { encodeReplay } from './replay';
import { Bay } from './sim';

const row = INVERNADERO[0];

function setup(puzzle: InvernaderoDef = row) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  // En la app va dentro del <main> de la pantalla del puzzle (PuzzlePlay.tsx).
  renderWithGame(
    <main>
      <Invernadero puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const editor = (lang = 'JavaScript') => screen.getByRole('textbox', { name: `Tu programa · ${lang}` });
const value = (lang?: string) => (editor(lang) as HTMLTextAreaElement).value;
const consoleText = () => within(screen.getByRole('region', { name: 'Consola' })).getByText((_, el) => el?.tagName === 'PRE').textContent ?? '';

async function write(user: ReturnType<typeof userEvent.setup>, code: string, lang?: string) {
  const box = editor(lang);
  await user.clear(box);
  await user.click(box);
  await user.paste(code);
}

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('el Invernadero', () => {
  it('muestra la historia, la meta, la bahía en palabras y el programa inicial; pasa axe', async () => {
    setup();
    expect(screen.getByText(row.story)).toBeInTheDocument();
    const brief = screen.getByRole('list', { name: 'El puzzle' });
    expect(brief).toHaveTextContent('Meta 5 lechugas');
    expect(brief).toHaveTextContent('Par 10');
    expect(screen.getByRole('img', { name: 'Bahía de 6 por 1, el bot está en x 0, y 0, 5 plantas maduras, 0 creciendo.' })).toBeInTheDocument();
    expect(value()).toContain('Primera fila · Meta: 5 lechugas · Batería: 30 · Par: 10');
    expect(screen.getByRole('progressbar', { name: 'Batería que queda' })).toHaveAttribute('aria-valuenow', '30');
    expect(await axeViolations()).toEqual([]);
  });

  it('corre el programa, reproduce al instante y avisa las estrellas', async () => {
    const { user, onSolved } = setup();
    await write(user, row.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    expect(await screen.findByText('¡Meta cumplida! Gastaste 10 de batería (par 10).')).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '10 de batería (par 10)' });
    expect(screen.getByRole('status')).toHaveTextContent('¡Meta cumplida! Gastaste 10 de batería (par 10). 3 de 3 estrellas.');
    expect(screen.getByText('5 / 5')).toBeInTheDocument();
  });

  it('se puede pausar y avanzar de a una acción', async () => {
    const { user, onSolved } = setup();
    await write(user, row.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Lenta');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await user.click(await screen.findByRole('button', { name: 'Pausa' }));
    const battery = screen.getByRole('progressbar', { name: 'Batería que queda' });
    const before = Number(battery.getAttribute('aria-valuenow'));
    await user.click(screen.getByRole('button', { name: 'Un paso' }));
    expect(battery).toHaveAttribute('aria-valuenow', String(before - 1));
    expect(onSolved).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Al final' }));
    expect(battery).toHaveAttribute('aria-valuenow', '20');
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '10 de batería (par 10)' });
  });

  it('explica el error del programa con su línea, y cuenta los choques', async () => {
    const { user, onSolved } = setup();
    await write(user, "move('west');\nmove('east');\nharvest();\nmove('arriba');");
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await waitFor(() => expect(consoleText()).toContain('Tu programa terminó sin cumplir la meta'));
    const text = consoleText();
    expect(text).toContain('Línea 4: move: no conozco la dirección "arriba". Usa "north", "south", "east" o "west".');
    expect(text).toContain('Acción 1: hacia el oeste desde (0, 0) hay el borde de la bahía; el bot no se movió.');
    expect(text).toContain('llevas 1 de 5 lechugas. Batería usada: 3 de 30.');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('cada lenguaje guarda su borrador, también al volver a la página', async () => {
    const { user } = setup();
    await write(user, "// mi versión\nmove('east');");
    await user.click(screen.getByRole('radio', { name: 'Python' }));
    expect(value('Python')).toContain('move("east")');
    await user.click(screen.getByRole('radio', { name: 'JavaScript' }));
    expect(editor()).toHaveValue("// mi versión\nmove('east');");
    await user.click(screen.getByRole('button', { name: 'Volver al inicial' }));
    expect(value()).toContain('Primera fila · Meta');
  });

  it('TypeScript corre con sus tipos', async () => {
    const { user, onSolved } = setup();
    await user.click(screen.getByRole('radio', { name: 'TypeScript' }));
    await write(user, "const go = (d: 'east'): boolean => move(d) as boolean;\nfor (let i: number = 0; i < 5; i++) { go('east'); harvest(); }", 'TypeScript');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await waitFor(() => expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '10 de batería (par 10)' }));
  });

  it('Tab indenta, Enter mantiene la sangría y Esc deja salir del editor con Tab', async () => {
    const { user } = setup();
    await write(user, '');
    await user.type(editor(), 'for (;;) {{');
    await user.keyboard('{Enter}');
    await user.keyboard('x');
    expect(editor()).toHaveValue('for (;;) {\n  x');
    await user.keyboard('{Tab}');
    expect(editor()).toHaveValue('for (;;) {\n  x  ');
    expect(editor()).toHaveFocus();
    await user.keyboard('{Escape}{Tab}');
    expect(editor()).not.toHaveFocus();
  });
});

describe('otro lenguaje', () => {
  it('explica el puente, da el iniciador y el comando, y pasa axe', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    const panel = screen.getByRole('region', { name: 'Cualquier lenguaje, en tu computador' });
    expect(within(panel).getByRole('link', { name: 'Descargar invernadero.mjs' })).toHaveAttribute('href', 'invernadero.mjs');
    expect(panel).toHaveTextContent('node invernadero.mjs primera-fila -- python3 bot.py');
    await user.selectOptions(within(panel).getByRole('combobox', { name: /Toma un iniciador/ }), 'Rust');
    expect(panel).toHaveTextContent('rustc -O bot.rs');
    expect(panel).toHaveTextContent('node invernadero.mjs primera-fila -- ./bot');
    expect(await axeViolations()).toEqual([]);
  });

  it('reproduce un código del puente y lo cuenta como resuelto', async () => {
    const { user, onSolved } = setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    const bay = new Bay(row);
    for (let i = 0; i < 5; i++) {
      bay.handle('move east');
      bay.handle('harvest');
    }
    const box = screen.getByRole('textbox', { name: /Pega el código/ });
    await user.click(box);
    // Partido en líneas, como queda al copiarlo de una terminal angosta.
    await user.paste(encodeReplay(row.id, bay.actions).replace(/(.{8})/g, '$1\n'));
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(await screen.findByText('¡Meta cumplida! Gastaste 10 de batería (par 10).')).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '10 de batería (par 10)' });
  });

  it('rechaza un código de otro puzzle o cortado, y dice por qué', async () => {
    const { user, onSolved } = setup();
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    const box = screen.getByRole('textbox', { name: /Pega el código/ });
    await user.click(box);
    await user.paste('inv1.bandeja-completa.1.H');
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ese código es del puzzle «bandeja-completa», no de este («primera-fila»).');
    await user.clear(box);
    await user.paste('inv1.primera-fila.10.EHEH');
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(screen.getByRole('alert')).toHaveTextContent('dice 10 acciones y trae 4: ¿se cortó al copiarlo?');
    expect(onSolved).not.toHaveBeenCalled();
  });
});

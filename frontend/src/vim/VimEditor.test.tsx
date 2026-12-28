// @vitest-environment jsdom
// El editor en pantalla y sus marcas de casillas (`marks`), que usa el Laberinto Vim para dibujar paredes y monedas.
// Son opcionales: sin ellas, el buffer se dibuja igual que antes, y con ellas el texto y el cursor no cambian.

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axeViolations } from '../test/utils';
import { VimEditor, type CellMark } from './VimEditor';

/** Los tramos de la línea `row` del buffer: su clase y su texto. */
function runs(container: HTMLElement, row = 0): [string, string][] {
  const line = container.querySelectorAll('.vim-line')[row];
  return [...line.querySelectorAll('.vim-text > span')].map((s) => [s.className, s.textContent ?? '']);
}

describe('las marcas del editor', () => {
  it('sin marcas, el buffer se dibuja como siempre: el cursor solo y el resto en un tramo', () => {
    const { container } = render(<VimEditor start="hola mundo" />);
    expect(runs(container)).toEqual([
      ['ch cur', 'h'],
      ['ch', 'ola mundo'],
    ]);
    expect(container.querySelector('.vim-text span:not([class])')).toBeNull();
  });

  it('agregan su clase a esas casillas y juntan las vecinas iguales, sin tocar el texto ni la descripción', () => {
    const marks: CellMark[] = [
      { pos: [0, 5], className: 'x-mark' },
      { pos: [0, 6], className: 'x-mark' },
      { pos: [0, 0], className: 'x-start' },
      { pos: [1, 1], className: 'x-otra' },
    ];
    const { container } = render(<VimEditor start={'hola mundo\nchau'} marks={marks} />);
    expect(runs(container, 0)).toEqual([
      ['ch cur x-start', 'h'],
      ['ch', 'ola '],
      ['ch x-mark', 'mu'],
      ['ch', 'ndo'],
    ]);
    expect(runs(container, 1)).toEqual([
      ['ch', 'c'],
      ['ch x-otra', 'h'],
      ['ch', 'au'],
    ]);
    expect(screen.getByRole('textbox', { name: /Editor Vim/ })).toHaveAccessibleDescription(
      /línea 1: hola mundo; línea 2: chau/,
    );
  });

  it('dos marcas en la misma casilla suman sus clases', () => {
    const { container } = render(
      <VimEditor
        start="ab"
        marks={[
          { pos: [0, 1], className: 'x-una' },
          { pos: [0, 1], className: 'x-otra' },
        ]}
      />,
    );
    expect(runs(container)).toEqual([
      ['ch cur', 'a'],
      ['ch x-una x-otra', 'b'],
    ]);
  });

  it('siguen al cursor y se actualizan cuando cambian', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(
      <VimEditor start="hola mundo" marks={[{ pos: [0, 5], className: 'x-mark' }]} />,
    );
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('w');
    expect(runs(container)).toEqual([
      ['ch', 'hola '],
      ['ch cur x-mark', 'm'],
      ['ch', 'undo'],
    ]);

    rerender(<VimEditor start="hola mundo" marks={[{ pos: [0, 0], className: 'x-nueva' }]} />);
    expect(runs(container)).toEqual([
      ['ch x-nueva', 'h'],
      ['ch', 'ola '],
      ['ch cur', 'm'],
      ['ch', 'undo'],
    ]);

    rerender(<VimEditor start="hola mundo" />);
    expect(runs(container)).toEqual([
      ['ch', 'hola '],
      ['ch cur', 'm'],
      ['ch', 'undo'],
    ]);
  });
});

describe('la selección visual en pantalla', () => {
  it('dibuja el salto de línea seleccionado como una celda más, con el cursor encima después de `$`', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'ab\ncd\nef'} />);
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('v$');
    expect(runs(container, 0)).toEqual([
      ['ch sel', 'ab'],
      ['ch cur sel', ' '],
    ]);
    // Bajando, el salto de la línea de arriba queda adentro y el cursor sigue sobre el de la nueva.
    await user.keyboard('j');
    expect(runs(container, 0)).toEqual([['ch sel', 'ab ']]);
    expect(runs(container, 1)).toEqual([
      ['ch sel', 'cd'],
      ['ch cur sel', ' '],
    ]);
    expect(runs(container, 2)).toEqual([['ch', 'ef']]);
    // Al salir, el cursor vuelve al último carácter y la celda de más desaparece.
    await user.keyboard('{Escape}');
    expect(runs(container, 1)).toEqual([
      ['ch', 'c'],
      ['ch cur', 'd'],
    ]);
  });
});

describe('lo que no mide una columna', () => {
  it('después de un emoji, el cursor, la selección, la meta y las marcas caen en su carácter', async () => {
    const user = userEvent.setup();
    const marks: CellMark[] = [{ pos: [0, 5], className: 'x-mark' }];
    const { container } = render(<VimEditor start="a👋bcde" marks={marks} targetCursor={[0, 6]} />);
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('ll');
    expect(runs(container)).toEqual([
      ['ch', 'a👋'],
      ['ch cur', 'b'],
      ['ch', 'c'],
      ['ch x-mark', 'd'],
      ['ch goal', 'e'],
    ]);
    await user.keyboard('hvl');
    expect(runs(container).slice(0, 4)).toEqual([
      ['ch', 'a'],
      ['ch sel', '👋'],
      ['ch cur sel', 'b'],
      ['ch', 'c'],
    ]);
    // Escribiendo al final, el cursor va en una celda más, y no en dos.
    await user.keyboard('{Escape}A');
    expect(runs(container).at(-1)).toEqual(['ch cur-bar', ' ']);
    expect(container.querySelector('.vim-text')?.textContent).toBe('a👋bcde ');
  });

  it('un tab llega hasta el próximo múltiplo de ocho, como en Vim', () => {
    const { container } = render(<VimEditor start={'\tuno\nab\tdos'} />);
    const text = [...container.querySelectorAll('.vim-text')].map((t) => t.textContent);
    expect(text).toEqual(['        uno', 'ab      dos']);
  });
});

describe('el bloque visual en pantalla', () => {
  it('Ctrl+v muestra V-BLOQUE y pinta solo las columnas del bloque en cada línea', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'abcd\nx\nefgh'} />);
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('l{Control>}v{/Control}jjl');
    expect(screen.getByText('V-BLOQUE')).toBeInTheDocument();
    expect(runs(container, 0)).toEqual([
      ['ch', 'a'],
      ['ch sel', 'bc'],
      ['ch', 'd'],
    ]);
    // Una línea que no llega al bloque no se pinta.
    expect(runs(container, 1)).toEqual([['ch', 'x']]);
    expect(runs(container, 2)).toEqual([
      ['ch', 'e'],
      ['ch sel', 'f'],
      ['ch cur sel', 'g'],
      ['ch', 'h'],
    ]);
    expect(await axeViolations(container)).toEqual([]);
    await user.keyboard('d');
    expect(container.querySelector('.vim-text')?.textContent).toBe('ad');
    expect(screen.getByText('NORMAL')).toBeInTheDocument();
  });

  it('con un tab, pinta lo que está en las mismas columnas de la pantalla (#207)', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'abcdefghij\nabc\n\tx'} />);
    await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
    await user.keyboard('ll{Control>}v{/Control}ljj');
    const selected = [0, 1, 2].map((r) => runs(container, r).filter(([c]) => c.includes('sel')).map(([, t]) => t).join(''));
    expect(selected).toEqual(['abcdefgh', 'abc', '        ']);
  });

  it('escribiendo texto o un comando, Ctrl+v no es de Vim: el navegador puede pegar', async () => {
    const user = userEvent.setup();
    render(<VimEditor start="ab" />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    await user.keyboard('i');
    const insert = new KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(insert);
    expect(insert.defaultPrevented).toBe(false);
    expect(screen.getByText('INSERTAR')).toBeInTheDocument();
    await user.keyboard('{Escape}:');
    const cmdline = new KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(cmdline);
    expect(cmdline.defaultPrevented).toBe(false);
    expect(screen.getByText('COMANDO')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    const normal = new KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(normal);
    expect(normal.defaultPrevented).toBe(true);
  });
});

describe('Ctrl+o escribiendo (#199)', () => {
  it('corre un comando de normal, muestra (INSERTAR) mientras tanto y vuelve a escribir; en la línea de comandos es del navegador', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start="abc def" />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    await user.keyboard(':');
    const cmdline = new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(cmdline);
    expect(cmdline.defaultPrevented).toBe(false);
    await user.keyboard('{Escape}ifoo');
    await user.keyboard('{Control>}o{/Control}');
    expect(screen.getByText('(INSERTAR)')).toBeInTheDocument();
    // Los paréntesis no se oyen: el lector de pantalla dice que es normal por un comando.
    expect(await screen.findByText(/Modo normal por un comando; vuelve a INSERTAR/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await user.keyboard('x');
    expect(screen.getByText('INSERTAR')).toBeInTheDocument();
    await user.keyboard('bar{Escape}');
    expect(container.querySelector('.vim-text')?.textContent).toBe('foobarbc def');
    expect(screen.getByText('NORMAL')).toBeInTheDocument();
    // Escribiendo, el navegador no recibe Ctrl+o (abriría un archivo).
    await user.keyboard('a');
    const insert = new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(insert);
    expect(insert.defaultPrevented).toBe(true);
  });
});

describe('la línea de comandos (#207)', () => {
  it('flecha arriba trae el comando anterior, se corrige en medio y Ctrl+p no abre la impresión', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'uno\nuno'} />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    await user.keyboard(':s/uno/dos{Enter}j:{ArrowUp}{ArrowLeft}{ArrowLeft}');
    expect(container.querySelector('.vim-cmdline')?.textContent).toBe(':s/uno/dos');
    expect(container.querySelector('.cmd-under')?.textContent).toBe('o');
    expect(await screen.findByText(/Comando: :s\/uno\/dos, cursor en «o»/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await user.keyboard('i{Enter}');
    expect(container.querySelectorAll('.vim-text')[1]?.textContent).toBe('dios');
    const press = () => {
      const e = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true });
      editor.dispatchEvent(e);
      return e.defaultPrevented;
    };
    // Mientras espera el registro se ve `"` en el cursor, como en Vim, y se oye.
    await user.keyboard(':a{Control>}r{/Control}');
    expect(container.querySelector('.vim-cmdline')?.textContent).toBe(':a"');
    expect(await screen.findByText(/Falta el nombre del registro/)).toBeInTheDocument();
    await user.keyboard('{Escape}{Escape}');
    // En normal, Ctrl+p es del navegador.
    expect(press()).toBe(false);
    await user.keyboard(':');
    expect(press()).toBe(true);
  });
});

describe('volver por los saltos (#207)', () => {
  it('Ctrl+o vuelve a donde estaba antes del salto, Ctrl+i adelanta y Tab sigue saliendo del editor', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'uno\ndos\ntres'} />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    await user.keyboard('jG{Control>}o{/Control}x');
    const lines = () => [...container.querySelectorAll('.vim-text')].map((l) => l.textContent?.trim());
    expect(lines()).toEqual(['uno', 'os', 'tres']);
    await user.keyboard('{Control>}i{/Control}x');
    expect(lines()).toEqual(['uno', 'os', 'res']);
    // Con Shift son atajos del navegador.
    for (const key of ['I', 'O']) {
      const shifted = new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
      editor.dispatchEvent(shifted);
      expect(shifted.defaultPrevented).toBe(false);
    }
    // Escribiendo, Ctrl+i queda para el navegador.
    await user.keyboard('i');
    const insert = new KeyboardEvent('keydown', { key: 'i', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(insert);
    expect(insert.defaultPrevented).toBe(false);
    await user.keyboard('{Escape}');
    await user.tab();
    expect(editor).not.toHaveFocus();
  });
});

describe('Ctrl con una letra que en Vim es otra tecla (#207)', () => {
  it('escribiendo, Ctrl+d y Ctrl+e son de Vim; en normal, y con Shift, del navegador', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start={'    uno\ndos'} cursor={[0, 4]} locked={false} />);
    const editor = screen.getByRole('textbox');
    await user.click(editor);
    const send = (key: string, shiftKey = false) => {
      const e = new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey, bubbles: true, cancelable: true });
      act(() => void editor.dispatchEvent(e));
      return e.defaultPrevented;
    };
    for (const key of ['d', 'e', 't', 'y']) expect(send(key)).toBe(false);
    await user.keyboard('i');
    for (const key of ['D', 'E', 'T', 'Y']) expect(send(key, true)).toBe(false);
    expect(send('d')).toBe(true);
    expect(send('e')).toBe(true);
    expect([...container.querySelectorAll('.vim-text')].map((l) => l.textContent?.trim())).toEqual(['duno', 'dos']);
  });

  it('Ctrl+m y Ctrl+j parten la línea, Ctrl+h borra hacia atrás, y con Shift son del navegador', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start="hola" />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    const lines = () => [...container.querySelectorAll('.vim-text')].map((l) => l.textContent?.trim());
    await user.keyboard('iab{Control>}h{/Control}{Control>}m{/Control}c{Control>}j{/Control}d{Escape}');
    expect(lines()).toEqual(['a', 'c', 'dhola']);
    for (const key of ['H', 'J', 'M']) {
      const shifted = new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
      editor.dispatchEvent(shifted);
      expect(shifted.defaultPrevented).toBe(false);
    }
    expect(lines()).toEqual(['a', 'c', 'dhola']);
  });
});

describe('una macro pegada como texto (#207)', () => {
  it('el Esc se ve `^[` con su color, ocupa dos columnas y el lector de pantalla lo nombra', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start="uno" autoFocus />);
    await user.keyboard('qaA!{Escape}qo{Escape}"ap');
    expect(runs(container, 1)).toEqual([
      ['ch', 'A!'],
      ['ch cur ctl', '^['],
    ]);
    expect(await screen.findByText(/Línea 2: A!\^\[/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('el modo reemplazar en pantalla', () => {
  it('muestra REEMPLAZAR, pisa con el cursor de bloque y Tab se queda en el editor hasta salir con Esc', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start="hola mundo" />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    await user.click(editor);
    await user.keyboard('Rxy');
    expect(screen.getByText('REEMPLAZAR')).toBeInTheDocument();
    expect(screen.getByText('Esc y luego Tab para salir del editor')).toBeInTheDocument();
    // El cursor de bloque marca la letra que se va a pisar.
    expect(runs(container)).toEqual([
      ['ch', 'xy'],
      ['ch cur', 'l'],
      ['ch', 'a mundo'],
    ]);
    // Tab es de Vim mientras se escribe: pisa la letra del cursor con la sangría y el foco no se va.
    await user.keyboard('{Tab}');
    expect(editor).toHaveFocus();
    expect(container.querySelector('.vim-text')?.textContent).toBe('xy    a mundo');
    expect(await axeViolations(container)).toEqual([]);
    await user.keyboard('{Escape}');
    expect(screen.getByText('NORMAL')).toBeInTheDocument();
    await user.keyboard('{Tab}');
    expect(editor).not.toHaveFocus();
  });
});

describe('`:s///c` en pantalla (#207)', () => {
  it('la barra pregunta en cada coincidencia, el lector de pantalla lo oye y las teclas responden', async () => {
    const user = userEvent.setup();
    const { container } = render(<VimEditor start="uno dos uno" />);
    const editor = screen.getByRole('textbox', { name: /Editor Vim/ });
    editor.focus();
    await user.keyboard(':s/uno/tres/gc{Enter}');
    const ask = '¿Cambio «uno» por «tres»? y: sí · n: no · a: todas · l: esta y fin · q: fin';
    expect(container.querySelector('.vim-msg')).toHaveTextContent(ask);
    expect(await axeViolations(container)).toEqual([]);
    await user.keyboard('n');
    expect(container.querySelector('.vim-msg')).toHaveTextContent(ask);
    expect(runs(container)).toEqual([
      ['ch', 'uno dos '],
      ['ch cur', 'u'],
      ['ch', 'no'],
    ]);
    await waitFor(() => expect(container.querySelector('[aria-live="polite"].sr-only')).toHaveTextContent(ask));
    await user.keyboard('y');
    expect(container.querySelector('.vim-text')).toHaveTextContent('uno dos tres');
    expect(container.querySelector('.vim-msg')).not.toHaveTextContent('¿Cambio');
  });
});
